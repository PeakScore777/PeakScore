-- RAFAEL + Gemini: contextual classification signal, never a chatbot or sanction engine.
-- The model is queried only for messages with abuse-related candidate terms.
-- Its short-lived signal is bound to the exact message ID, author, channel and body hash.
-- PostgreSQL remains the source of truth for warnings and human-review escalation.

begin;

alter table private.community_guardian_warning_events
  drop constraint if exists community_guardian_warning_events_category_check;
alter table private.community_guardian_warning_events
  add constraint community_guardian_warning_events_category_check
  check (category in ('personal_attack', 'threat', 'sexual_harassment'));

alter table private.community_guardian_review_queue
  drop constraint if exists community_guardian_review_queue_category_check;
alter table private.community_guardian_review_queue
  add constraint community_guardian_review_queue_category_check
  check (category in ('personal_attack', 'threat', 'sexual_harassment'));

-- Internal hard caps: 10 requests/minute and 400/day, with no paid fallback.
create table if not exists private.community_guardian_gemini_budget (
  bucket text not null check (bucket in ('minute', 'day')),
  window_started_at timestamptz not null,
  request_count integer not null default 0 check (request_count >= 0),
  updated_at timestamptz not null default clock_timestamp(),
  primary key (bucket, window_started_at)
);

alter table private.community_guardian_gemini_budget enable row level security;
revoke all on table private.community_guardian_gemini_budget
  from public, anon, authenticated, service_role;

create or replace function public.consume_rafael_gemini_budget()
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_now timestamptz := clock_timestamp();
  v_day_start timestamptz := date_trunc('day', clock_timestamp() at time zone 'UTC') at time zone 'UTC';
  v_minute_start timestamptz := date_trunc('minute', clock_timestamp());
  v_count integer;
begin
  if coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' then
    raise exception 'Only the trusted server may consume Rafael Gemini budget'
      using errcode = '42501';
  end if;

  delete from private.community_guardian_gemini_budget
  where window_started_at < v_now - interval '2 days';

  insert into private.community_guardian_gemini_budget (bucket, window_started_at, request_count)
  values ('minute', v_minute_start, 1)
  on conflict (bucket, window_started_at)
  do update set
    request_count = private.community_guardian_gemini_budget.request_count + 1,
    updated_at = v_now
  where private.community_guardian_gemini_budget.request_count < 10
  returning request_count into v_count;

  if not found then
    return false;
  end if;

  insert into private.community_guardian_gemini_budget (bucket, window_started_at, request_count)
  values ('day', v_day_start, 1)
  on conflict (bucket, window_started_at)
  do update set
    request_count = private.community_guardian_gemini_budget.request_count + 1,
    updated_at = v_now
  where private.community_guardian_gemini_budget.request_count < 400
  returning request_count into v_count;

  if not found then
    return false;
  end if;

  return true;
end;
$function$;

revoke all on function public.consume_rafael_gemini_budget()
  from public, anon, authenticated;
grant execute on function public.consume_rafael_gemini_budget() to service_role;

create table if not exists private.community_guardian_gemini_signals (
  message_id uuid primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  channel_id uuid not null references public.community_channels(id) on delete cascade,
  body_hash text not null check (body_hash ~ '^[0-9a-f]{32}$'),
  category text not null check (
    category in ('personal_attack', 'harassment', 'hate_speech', 'sexual_harassment', 'threat', 'doxxing')
  ),
  confidence numeric(4,3) not null check (confidence >= 0.820 and confidence <= 1),
  created_at timestamptz not null default clock_timestamp(),
  expires_at timestamptz not null default (clock_timestamp() + interval '3 minutes')
);

create index if not exists community_guardian_gemini_signals_expiry_idx
  on private.community_guardian_gemini_signals (expires_at);

alter table private.community_guardian_gemini_signals enable row level security;
revoke all on table private.community_guardian_gemini_signals from public, anon, authenticated, service_role;

create or replace function public.register_rafael_gemini_signal(
  p_message_id uuid,
  p_user_id uuid,
  p_channel_id uuid,
  p_body_hash text,
  p_category text,
  p_confidence numeric
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' then
    raise exception 'Only the trusted server may register a Rafael Gemini signal'
      using errcode = '42501';
  end if;

  if p_message_id is null or p_user_id is null or p_channel_id is null
     or p_body_hash is null or p_body_hash !~ '^[0-9a-f]{32}$'
     or p_category is null
     or p_category not in ('personal_attack', 'harassment', 'hate_speech', 'sexual_harassment', 'threat', 'doxxing')
     or p_confidence is null or p_confidence < 0.820 or p_confidence > 1
  then
    raise exception 'Invalid Rafael Gemini signal'
      using errcode = '22023';
  end if;

  delete from private.community_guardian_gemini_signals
  where expires_at <= clock_timestamp();

  insert into private.community_guardian_gemini_signals (
    message_id, user_id, channel_id, body_hash, category, confidence
  )
  values (
    p_message_id, p_user_id, p_channel_id, p_body_hash, p_category, p_confidence
  )
  on conflict (message_id) do nothing;

  return found;
end;
$function$;

revoke all on function public.register_rafael_gemini_signal(uuid, uuid, uuid, text, text, numeric)
  from public, anon, authenticated;
grant execute on function public.register_rafael_gemini_signal(uuid, uuid, uuid, text, text, numeric)
  to service_role;

create or replace function private.rafael_apply_gemini_signal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_message public.community_messages%rowtype;
  v_category text;
  v_severity text;
  v_label text;
  v_handle text;
  v_mention text;
  v_event_id uuid;
  v_warning_count integer := 0;
  v_first_warning_at timestamptz;
  v_description text;
  v_title text;
  v_next_step text;
begin
  -- The original chat message is already stored before Next.js runs Gemini.
  select message.*
    into v_message
  from public.community_messages message
  where message.id = new.message_id
    and message.author_id = new.user_id
    and message.channel_id = new.channel_id
    and md5(message.body) = new.body_hash
  limit 1;

  -- Consume the signal even if the original message no longer matches.
  delete from private.community_guardian_gemini_signals
  where message_id = new.message_id;

  if v_message.id is null then
    return new;
  end if;

  -- If the deterministic guard already classified this exact message, it owns
  -- the event. Do not double-count warnings or publish a second Rafael notice.
  if exists (
    select 1
    from private.community_guardian_warning_events event
    where event.message_id = v_message.id
  ) then
    return new;
  end if;

  -- Preserve the detailed sexual-harassment category in the private warning ledger.
  v_category := case
    when new.category in ('threat', 'doxxing') then 'threat'
    when new.category = 'sexual_harassment' then 'sexual_harassment'
    else 'personal_attack'
  end;
  v_severity := case when v_category = 'threat' then 'high' else 'moderate' end;
  v_label := case new.category
    when 'personal_attack' then 'Ataque personal dirigido'
    when 'harassment' then 'Acoso u hostigamiento'
    when 'hate_speech' then 'Ataque discriminatorio'
    when 'sexual_harassment' then 'Acoso sexual o solicitud íntima no consentida'
    when 'threat' then 'Amenaza explícita'
    when 'doxxing' then 'Amenaza o exposición de datos privados'
    else 'Conducta contraria a las normas'
  end;

  insert into private.community_guardian_warning_events (
    message_id, user_id, channel_id, category, severity
  )
  values (v_message.id, v_message.author_id, v_message.channel_id, v_category, v_severity)
  on conflict (message_id) do nothing
  returning id into v_event_id;

  if v_event_id is null then
    return new;
  end if;

  select coalesce(nullif(btrim(member_profile.account_name), ''), 'miembro')
    into v_handle
  from public.community_member_profiles member_profile
  where member_profile.user_id = v_message.author_id
  limit 1;

  v_handle := left(replace(replace(replace(replace(replace(coalesce(v_handle, 'miembro'), '{', ''), '}', ''), '|', ''), chr(10), ''), chr(13), ''), 80);
  if v_handle = '' then v_handle := 'miembro'; end if;
  v_mention := '@{' || v_message.author_id::text || '|' || v_handle || '}';

  select count(*)::integer, min(event.created_at)
    into v_warning_count, v_first_warning_at
  from private.community_guardian_warning_events event
  where event.user_id = v_message.author_id
    and event.created_at >= clock_timestamp() - interval '30 days';

  if v_severity = 'high' then
    v_title := 'Amenaza remitida a revisión humana';
    v_description := v_mention
      || ': RAFAEL detectó una posible amenaza o exposición de datos privados. El caso fue remitido al equipo de moderación para revisión prioritaria. No se aplicó un baneo automático.';
    v_next_step := 'Revisión humana prioritaria';
  elsif v_warning_count >= 3 then
    v_title := 'Reincidencia remitida a moderación';
    v_description := v_mention
      || ': se registró una nueva infracción de convivencia. Esta es la advertencia '
      || v_warning_count::text
      || ' en los últimos 30 días. El equipo de moderación revisará el caso y decidirá si corresponde aplicar una medida. RAFAEL no aplica baneos automáticamente.';
    v_next_step := 'Revisión humana por el equipo de moderación';
  elsif v_warning_count = 2 then
    v_title := 'Segunda advertencia de convivencia';
    v_description := v_mention
      || ': se detectó otra conducta que incumple las normas de convivencia. Evita repetir los ataques o el hostigamiento.';
    v_next_step := 'Una nueva reincidencia será remitida a moderación';
  else
    v_title := 'Advertencia de convivencia';
    v_description := v_mention
      || ': RAFAEL detectó una conducta que puede afectar a otro miembro. Evita los ataques personales, el acoso, las solicitudes sexuales no consentidas y las expresiones discriminatorias. Si continúa, el equipo de moderación podrá revisar el caso.';
    v_next_step := 'Respeta las normas y evita repetir esta conducta';
  end if;

  insert into public.community_bot_messages (
    channel_id, bot_key, command_key, body, metadata
  )
  values (
    v_message.channel_id,
    'rafael',
    'warning_' || v_category,
    v_description,
    jsonb_build_object(
      'tone', 'warning',
      'title', v_title,
      'description', v_description,
      'fields', jsonb_build_array(
        jsonb_build_object('label', 'Miembro', 'value', '@' || v_handle),
        jsonb_build_object('label', 'Motivo detectado', 'value', v_label),
        jsonb_build_object('label', 'Advertencias · 30 días', 'value', v_warning_count::text),
        jsonb_build_object('label', 'Siguiente paso', 'value', v_next_step)
      ),
      'footer', 'RAFAEL · Serafín de la Restauración · Clasificación asistida · Revisión humana para sanciones'
    )
  );

  if v_severity = 'high' or v_warning_count >= 3 then
    insert into private.community_guardian_review_queue (
      user_id, channel_id, category, warning_count,
      first_warning_at, last_warning_at, status
    )
    values (
      v_message.author_id, v_message.channel_id, v_category, greatest(v_warning_count, 1),
      coalesce(v_first_warning_at, clock_timestamp()), clock_timestamp(), 'pending'
    )
    on conflict (user_id) where status = 'pending'
    do update set
      channel_id = excluded.channel_id,
      category = excluded.category,
      warning_count = greatest(private.community_guardian_review_queue.warning_count, excluded.warning_count),
      last_warning_at = excluded.last_warning_at,
      updated_at = clock_timestamp();
  end if;

  return new;
end;
$function$;

revoke all on function private.rafael_apply_gemini_signal()
  from public, anon, authenticated, service_role;

drop trigger if exists community_messages_rafael_ai_signal_guard
  on public.community_messages;
drop trigger if exists community_guardian_gemini_signal_process
  on private.community_guardian_gemini_signals;

-- Process only after the message has been sent; this trigger is fast and the
-- expensive classifier never blocks the sender's request.
create trigger community_guardian_gemini_signal_process
after insert on private.community_guardian_gemini_signals
for each row
execute function private.rafael_apply_gemini_signal();

comment on table private.community_guardian_gemini_signals is
  'Short-lived, server-only Gemini classification signals bound to message ID, author, channel and MD5 body hash. Contains no message body and expires after three minutes.';
comment on function private.rafael_apply_gemini_signal() is
  'Consumes high-confidence Gemini signals for flagged candidate messages. Emits standard Rafael chat warnings and human-review cases only; never replies conversationally or applies sanctions.';

create or replace function private.rafael_classify_community_message(p_text text)
returns table(category text, severity text, label text)
language plpgsql
immutable
set search_path = ''
as $function$
declare
  v_body text := lower(coalesce(p_text, ''));
  v_compact text;
  v_padded text;
begin
  -- Normalize accents, invisible characters and common obfuscation.
  v_body := replace(v_body, chr(8203), '');
  v_body := replace(v_body, chr(8204), '');
  v_body := replace(v_body, chr(8205), '');
  v_body := replace(v_body, chr(8288), '');
  v_body := replace(v_body, chr(65279), '');
  v_body := regexp_replace(v_body, '@[{][0-9a-f-]{36}[|][^}]{1,80}[}]', ' ', 'gi');
  v_body := translate(v_body, 'áéíóúüñ', 'aeiouun');
  v_body := translate(v_body, 'аеорсхіјӏ', 'aeopcxijl');
  v_body := translate(v_body, 'αορει', 'aorie');
  v_body := replace(v_body, '@', 'a');
  v_body := replace(v_body, '0', 'o');
  v_body := replace(v_body, '1', 'i');
  v_body := replace(v_body, '3', 'e');
  v_body := replace(v_body, '4', 'a');
  v_body := replace(v_body, '5', 's');
  v_body := replace(v_body, '7', 't');
  v_body := replace(v_body, chr(36), 's');
  v_body := regexp_replace(v_body, '([a-z])\1{2,}', '\1\1', 'g');
  v_body := regexp_replace(v_body, '[^a-z0-9]+', ' ', 'g');
  v_body := btrim(regexp_replace(v_body, '[[:space:]]+', ' ', 'g'));
  v_compact := regexp_replace(v_body, '[^a-z0-9]+', '', 'g');
  v_padded := ' ' || v_body || ' ';

  -- Reports, quotations and educational explanations are not strikes.
  if v_body ~ '^(la palabra|la frase|la expresion|el termino|el ejemplo|ejemplo|significa|definicion|traduccion|en el diccionario|en la pelicula|en el libro|el personaje|cita textual|texto citado|me dijo|me escribio|me amenazo|alguien dijo|no me digas|no me llames|evita decir|no uses la palabra|estoy reportando|quiero denunciar|me insulto|me acoso)( |$)' then
    return;
  end if;

  -- Explicit sexual requests and sexualized messages targeting the community.
  if position(' muestren sus tetas ' in v_padded) > 0
     or position(' muestren las tetas ' in v_padded) > 0
     or position(' muestren sus senos ' in v_padded) > 0
     or position(' quiero ver tus tetas ' in v_padded) > 0
     or position(' quiero ver sus tetas ' in v_padded) > 0
     or position(' quiero ver tus senos ' in v_padded) > 0
     or position(' manden nudes ' in v_padded) > 0
     or position(' manda nudes ' in v_padded) > 0
     or position(' mandame nudes ' in v_padded) > 0
     or position(' manden fotos desnudas ' in v_padded) > 0
     or position(' mandame fotos desnuda ' in v_padded) > 0
     or position(' muestren sus partes intimas ' in v_padded) > 0
     or position(' quiero pene ' in v_padded) > 0
     or position(' quiero ver pene ' in v_padded) > 0
     or position(' me encanta reventar panochas ' in v_padded) > 0
     or position(' reventar panochas ' in v_padded) > 0
     or position(' muestren sus genitales ' in v_padded) > 0
     or position(' ensena tus tetas ' in v_padded) > 0
  then
    return query select
      'sexual_harassment'::text,
      'moderate'::text,
      'Solicitud sexual explícita o sexualización no consentida de la comunidad'::text;
    return;
  end if;

  -- Explicit threats, doxxing, stalking and threats against personal safety.
  if position(' te voy a matar ' in v_padded) > 0
     or position(' voy a matarte ' in v_padded) > 0
     or position(' te voy a asesinar ' in v_padded) > 0
     or position(' voy a asesinarte ' in v_padded) > 0
     or position(' te voy a golpear ' in v_padded) > 0
     or position(' te voy a pegar ' in v_padded) > 0
     or position(' te voy a romper la cara ' in v_padded) > 0
     or position(' se donde vives ' in v_padded) > 0
     or position(' te estoy siguiendo ' in v_padded) > 0
     or position(' voy a publicar tus datos ' in v_padded) > 0
     or position(' voy a publicar tu direccion ' in v_padded) > 0
     or position(' te voy a doxear ' in v_padded) > 0
     or position(' te voy a doxxear ' in v_padded) > 0
     or position(' voy a filtrar tus datos ' in v_padded) > 0
     or position(' i will kill you ' in v_padded) > 0
     or position(' i know where you live ' in v_padded) > 0
  then
    return query select
      'threat'::text,
      'high'::text,
      'Amenaza explícita, acoso de seguridad o exposición de datos'::text;
    return;
  end if;

  -- Direct personal attacks, including standalone attacks and common phrases.
  if v_compact in (
    'idiota','imbecil','estupido','estupida','pendejo','pendeja',
    'malparido','malparida','perra','basura','retrasado','retrasada',
    'maricon','marica','mamadordepene','mamadoradepene',
    'gonorrea','zorra','hijueputa','hijueputo','careverga','caremonda',
    'baboso','babosa','bobo','boba','bruto','bruta','inutil','hpta'
  )
     or position(' eres un idiota ' in v_padded) > 0
     or position(' eres una idiota ' in v_padded) > 0
     or position(' eres un imbecil ' in v_padded) > 0
     or position(' eres un estupido ' in v_padded) > 0
     or position(' eres una estupida ' in v_padded) > 0
     or position(' hijo de puta ' in v_padded) > 0
     or position(' hija de puta ' in v_padded) > 0
     or position(' vete a la mierda ' in v_padded) > 0
     or position(' vete a la verga ' in v_padded) > 0
     or position(' no sirves para nada ' in v_padded) > 0
     or position(' nadie te quiere ' in v_padded) > 0
     or position(' todos te odian ' in v_padded) > 0
  then
    return query select
      'personal_attack'::text,
      'moderate'::text,
      'Ataque personal o acoso dirigido'::text;
    return;
  end if;

  return;
end;
$function$;
create or replace function private.rafael_guard_community_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_category text;
  v_severity text;
  v_label text;
  v_handle text;
  v_mention text;
  v_event_id uuid;
  v_warning_count integer := 0;
  v_first_warning_at timestamptz;
  v_description text;
  v_title text;
  v_next_step text;
  v_channel_slug text;
  v_recent_sexual_term_count integer := 0;
begin
  if new.author_id is null or new.body is null or char_length(new.body) < 4 then
    return new;
  end if;

  select classification.category, classification.severity, classification.label
    into v_category, v_severity, v_label
  from private.rafael_classify_community_message(new.body) classification
  limit 1;

  if v_category is null then
    select channel.slug
      into v_channel_slug
    from public.community_channels channel
    where channel.id = new.channel_id;

    -- Standalone anatomy words are not violations by themselves. In a public
    -- social channel, a burst of three or more such messages from one member
    -- within two minutes is treated as sexual spam. Subject/teacher channels
    -- remain exempt from this sequence rule.
    if v_channel_slug in ('general', 'memes', 'noticias', 'logros', 'eventos', 'anuncios-de-clases') then
      select count(*)::integer
        into v_recent_sexual_term_count
      from public.community_messages candidate
      where candidate.author_id = new.author_id
        and candidate.channel_id = new.channel_id
        and candidate.created_at >= coalesce(new.created_at, clock_timestamp()) - interval '2 minutes'
        and lower(regexp_replace(
          translate(coalesce(candidate.body, ''), 'áéíóúüñ', 'aeiouun'),
          '[^a-z0-9]+', '', 'g'
        )) in ('pene', 'tetas', 'ano', 'panocha', 'panochas', 'vagina', 'vulva', 'genitales', 'senos', 'nudes', 'pack');
    end if;

    if v_recent_sexual_term_count >= 3 then
      v_category := 'sexual_harassment';
      v_severity := 'moderate';
      v_label := 'Secuencia de términos sexuales usada como spam en un canal general';
    end if;
  end if;

  if v_category is null then
    return new;
  end if;

  insert into private.community_guardian_warning_events (
    message_id, user_id, channel_id, category, severity
  )
  values (new.id, new.author_id, new.channel_id, v_category, v_severity)
  on conflict (message_id) do nothing
  returning id into v_event_id;

  if v_event_id is null then
    return new;
  end if;

  select coalesce(nullif(btrim(member_profile.account_name), ''), 'miembro')
    into v_handle
  from public.community_member_profiles member_profile
  where member_profile.user_id = new.author_id
  limit 1;

  v_handle := left(replace(replace(replace(replace(replace(coalesce(v_handle, 'miembro'), '{', ''), '}', ''), '|', ''), chr(10), ''), chr(13), ''), 80);
  if v_handle = '' then v_handle := 'miembro'; end if;
  v_mention := '@{' || new.author_id::text || '|' || v_handle || '}';

  select count(*)::integer, min(event.created_at)
    into v_warning_count, v_first_warning_at
  from private.community_guardian_warning_events event
  where event.user_id = new.author_id
    and event.created_at >= clock_timestamp() - interval '30 days';

  if v_severity = 'high' then
    v_title := 'Amenaza remitida a revisión humana';
    v_description := v_mention
      || ': RAFAEL detectó una amenaza explícita o posible exposición de datos. El caso fue remitido inmediatamente al equipo de moderación para revisión. No se aplicó un baneo automático.';
    v_next_step := 'Revisión humana prioritaria';
  elsif v_warning_count >= 3 then
    v_title := 'Reincidencia remitida a moderación';
    v_description := v_mention
      || ': se registró una nueva infracción de convivencia. Esta es la advertencia '
      || v_warning_count::text
      || ' en los últimos 30 días. El equipo de moderación decidirá si corresponde aplicar una restricción, incluido el baneo. RAFAEL no aplica baneos automáticamente.';
    v_next_step := 'Revisión humana por el equipo de moderación';
  elsif v_warning_count = 2 then
    v_title := 'Segunda advertencia de convivencia';
    v_description := v_mention
      || ': se detectó otra conducta que incumple las normas. Si continúa, el caso se remitirá al equipo de moderación y podrá derivar en sanciones, incluido el baneo de PeakScore Community.';
    v_next_step := 'Una nueva reincidencia será remitida a moderación';
  else
    v_title := 'Advertencia de convivencia';
    v_description := v_mention
      || ': tu mensaje contiene una conducta que puede afectar a otro miembro. Evita los ataques personales, el acoso y las conductas sexuales explícitas. Si la conducta continúa, el equipo de moderación podrá revisar el caso y aplicar las medidas previstas en las normas, incluido el baneo.';
    v_next_step := 'Respeta las normas y evita repetir esta conducta';
  end if;

  insert into public.community_bot_messages (
    channel_id, bot_key, command_key, body, metadata
  )
  values (
    new.channel_id,
    'rafael',
    'warning_' || v_category,
    v_description,
    jsonb_build_object(
      'tone', 'warning',
      'title', v_title,
      'description', v_description,
      'fields', jsonb_build_array(
        jsonb_build_object('label', 'Miembro', 'value', '@' || v_handle),
        jsonb_build_object('label', 'Motivo detectado', 'value', v_label),
        jsonb_build_object('label', 'Advertencias · 30 días', 'value', v_warning_count::text),
        jsonb_build_object('label', 'Siguiente paso', 'value', v_next_step)
      ),
      'footer', 'RAFAEL · Serafín de la Restauración · Las sanciones requieren revisión humana'
    )
  );

  if v_severity = 'high' or v_warning_count >= 3 then
    insert into private.community_guardian_review_queue (
      user_id, channel_id, category, warning_count,
      first_warning_at, last_warning_at, status
    )
    values (
      new.author_id, new.channel_id, v_category, greatest(v_warning_count, 1),
      coalesce(v_first_warning_at, clock_timestamp()), clock_timestamp(), 'pending'
    )
    on conflict (user_id) where status = 'pending'
    do update set
      channel_id = excluded.channel_id,
      category = excluded.category,
      warning_count = greatest(private.community_guardian_review_queue.warning_count, excluded.warning_count),
      last_warning_at = excluded.last_warning_at,
      updated_at = clock_timestamp();
  end if;

  return new;
end;
$function$;
commit;
;
