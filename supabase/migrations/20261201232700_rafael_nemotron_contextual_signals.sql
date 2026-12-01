-- RAFAEL + Nemotron: contextual classification signal, never a chatbot or sanction engine.
-- The model is queried only for messages with abuse-related candidate terms.
-- Its short-lived signal is bound to the exact message ID, author, channel and body hash.
-- PostgreSQL remains the source of truth for warnings and human-review escalation.

begin;

create table if not exists private.community_guardian_ai_signals (
  message_id uuid primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  channel_id uuid not null references public.community_channels(id) on delete cascade,
  body_hash text not null check (body_hash ~ '^[0-9a-f]{32}$'),
  category text not null check (
    category in ('personal_attack', 'harassment', 'hate_speech', 'sexual_harassment', 'threat', 'doxxing')
  ),
  confidence numeric(4,3) not null check (confidence >= 0.920 and confidence <= 1),
  created_at timestamptz not null default clock_timestamp(),
  expires_at timestamptz not null default (clock_timestamp() + interval '3 minutes')
);

create index if not exists community_guardian_ai_signals_expiry_idx
  on private.community_guardian_ai_signals (expires_at);

alter table private.community_guardian_ai_signals enable row level security;
revoke all on table private.community_guardian_ai_signals from public, anon, authenticated, service_role;
grant select, insert, delete on table private.community_guardian_ai_signals to service_role;

create or replace function public.register_rafael_ai_signal(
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
    raise exception 'Only the trusted server may register a Rafael AI signal'
      using errcode = '42501';
  end if;

  if p_message_id is null or p_user_id is null or p_channel_id is null
     or p_body_hash is null or p_body_hash !~ '^[0-9a-f]{32}$'
     or p_category is null
     or p_category not in ('personal_attack', 'harassment', 'hate_speech', 'sexual_harassment', 'threat', 'doxxing')
     or p_confidence is null or p_confidence < 0.920 or p_confidence > 1
  then
    raise exception 'Invalid Rafael AI signal'
      using errcode = '22023';
  end if;

  delete from private.community_guardian_ai_signals
  where expires_at <= clock_timestamp();

  insert into private.community_guardian_ai_signals (
    message_id, user_id, channel_id, body_hash, category, confidence
  )
  values (
    p_message_id, p_user_id, p_channel_id, p_body_hash, p_category, p_confidence
  )
  on conflict (message_id) do nothing;

  return found;
end;
$function$;

revoke all on function public.register_rafael_ai_signal(uuid, uuid, uuid, text, text, numeric)
  from public, anon, authenticated;
grant execute on function public.register_rafael_ai_signal(uuid, uuid, uuid, text, text, numeric)
  to service_role;

create or replace function private.rafael_apply_nemotron_signal()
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
  -- The original chat message is already stored before Next.js runs Nemotron.
  select message.*
    into v_message
  from public.community_messages message
  where message.id = new.message_id
    and message.author_id = new.user_id
    and message.channel_id = new.channel_id
    and md5(message.body) = new.body_hash
  limit 1;

  -- Consume the signal even if the original message no longer matches.
  delete from private.community_guardian_ai_signals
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

  -- Preserve the existing two-category audit schema. Detailed AI category is
  -- retained only as a human-readable reason in the public warning metadata.
  v_category := case
    when new.category in ('threat', 'doxxing') then 'threat'
    else 'personal_attack'
  end;
  v_severity := case when v_category = 'threat' then 'high' else 'moderate' end;
  v_label := case new.category
    when 'personal_attack' then 'Ataque personal dirigido'
    when 'harassment' then 'Acoso u hostigamiento'
    when 'hate_speech' then 'Ataque discriminatorio'
    when 'sexual_harassment' then 'Acoso sexual'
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
      || ': RAFAEL detectó una conducta que puede afectar a otro miembro. Evita los ataques personales, el acoso y las expresiones discriminatorias. Si continúa, el equipo de moderación podrá revisar el caso.';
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

revoke all on function private.rafael_apply_nemotron_signal()
  from public, anon, authenticated, service_role;

drop trigger if exists community_messages_rafael_ai_signal_guard
  on public.community_messages;
drop trigger if exists community_guardian_ai_signal_process
  on private.community_guardian_ai_signals;

-- Process only after the message has been sent; this trigger is fast and the
-- expensive classifier never blocks the sender's request.
create trigger community_guardian_ai_signal_process
after insert on private.community_guardian_ai_signals
for each row
execute function private.rafael_apply_nemotron_signal();

comment on table private.community_guardian_ai_signals is
  'Short-lived, server-only Nemotron classification signals bound to message ID, author, channel and MD5 body hash. Contains no message body and expires after three minutes.';
comment on function private.rafael_apply_nemotron_signal() is
  'Consumes high-confidence Nemotron signals for flagged candidate messages. Emits standard Rafael chat warnings and human-review cases only; never replies conversationally or applies sanctions.';

commit;
