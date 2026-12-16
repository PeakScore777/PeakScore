begin;

create or replace function private.keruv_normalize_url_scan_text(p_text text)
returns text
language plpgsql
immutable
set search_path = ''
as $function$
declare
  v_text text := lower(coalesce(p_text, ''));
begin
  v_text := translate(v_text, '．｡。', '...');
  v_text := replace(v_text, chr(8203), '');
  v_text := replace(v_text, chr(8204), '');
  v_text := replace(v_text, chr(8205), '');
  v_text := replace(v_text, chr(8288), '');
  v_text := replace(v_text, chr(65279), '');

  v_text := regexp_replace(v_text, 'h[[:space:]]*x[[:space:]]*x[[:space:]]*p[[:space:]]*s', 'https', 'gi');
  v_text := regexp_replace(v_text, 'h[[:space:]]*x[[:space:]]*x[[:space:]]*p', 'http', 'gi');
  v_text := regexp_replace(v_text, 'h[[:space:]]*t[[:space:]]*t[[:space:]]*p[[:space:]]*s', 'https', 'gi');
  v_text := regexp_replace(v_text, 'h[[:space:]]*t[[:space:]]*t[[:space:]]*p', 'http', 'gi');
  v_text := regexp_replace(v_text, 'w[[:space:]]*w[[:space:]]*w[[:space:]]*\.', 'www.', 'gi');
  v_text := regexp_replace(v_text, '[\[\(\{][[:space:]]*\.[[:space:]]*[\]\)\}]', '.', 'g');
  v_text := regexp_replace(v_text, '[\[\(\{][[:space:]]*dot[[:space:]]*[\]\)\}]', '.', 'gi');
  v_text := regexp_replace(v_text, '[[:space:]]+dot[[:space:]]+', '.', 'gi');
  v_text := regexp_replace(v_text, '[[:space:]]+punto[[:space:]]+', '.', 'gi');
  v_text := regexp_replace(v_text, '(https?|ftp)[[:space:]]*:[[:space:]]*/[[:space:]]*/', '\1://', 'gi');
  v_text := regexp_replace(v_text, '[[:space:]]*\.[[:space:]]*', '.', 'g');
  return v_text;
end;
$function$;

create or replace function private.keruv_text_has_external_link(p_text text)
returns boolean
language plpgsql
immutable
set search_path = ''
as $function$
declare
  v_text text := private.keruv_normalize_url_scan_text(p_text);
begin
  return v_text ~
    '((https?|ftp)://|www\.|discord\.gg/|t\.me/|wa\.me/|bit\.ly/|tinyurl\.com/|t\.co/|cutt\.ly/|is\.gd/|rebrand\.ly/|lnkd\.in/|rb\.gy/|shorturl\.at/|ow\.ly/|buff\.ly/|([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+(com|co|net|org|edu|gov|io|ai|app|dev|gg|tv|me|info|biz|xyz|online|site|store|cloud|tech|es|link|uk|de|fr|mx|ar|br|pe|cl|ec|us|ly|to|cc|ru|cn|top|click|download|live|space|website|pro|shop|icu|tk|ga|gq|cf|ml|be|gd|ph|id|in|jp|au|ca|nz|ch|it|nl|se|no|fi|pl|pt|gr|ro|ua|za|tr|il|kr|sg|hk|my|th|vn|tw|ws|mobi|name|page|support|solutions|world|today|academy|education|school|agency|design|media|news|video|social|center|company|services|digital|network|systems|group|email|zip|cam|cyou|xn--[a-z0-9-]+)([[:space:]/?#:,;!)]|$))'
    or v_text ~ '(^|[^0-9])([0-9]{1,3}\.){3}[0-9]{1,3}(:[0-9]{1,5})?([/:?#]|$)'
    or v_text ~ '(^|[[:space:]])[^[:space:]]+[^ -~]+(com|net|org|co|io|app|dev|edu|gov)([/:?#]|$)';
end;
$function$;

create or replace function private.keruv_text_has_suspicious_link(p_text text)
returns boolean
language plpgsql
immutable
set search_path = ''
as $function$
declare
  v_text text := private.keruv_normalize_url_scan_text(p_text);
begin
  return v_text ~
    '(bit\.ly|tinyurl\.com|t\.co|cutt\.ly|is\.gd|rebrand\.ly|lnkd\.in|rb\.gy|shorturl\.at|ow\.ly|buff\.ly|tiny\.cc|soo\.gd|s\.id|clck\.ru|short\.io|bl\.ink|linktr\.ee|link\.co)'
    or v_text ~ '(^|[^0-9])([0-9]{1,3}\.){3}[0-9]{1,3}(:[0-9]{1,5})?([/:?#]|$)'
    or v_text ~ '(https?|ftp)://[^/[:space:]]+@';
end;
$function$;

create or replace function private.keruv_normalize_chat_content(p_text text)
returns text
language plpgsql
immutable
set search_path = ''
as $function$
declare
  v_text text := lower(coalesce(p_text, ''));
begin
  v_text := translate(v_text, 'áéíóúüñ', 'aeiouun');
  v_text := replace(v_text, chr(8203), '');
  v_text := replace(v_text, chr(8204), '');
  v_text := replace(v_text, chr(8205), '');
  v_text := replace(v_text, chr(8288), '');
  v_text := replace(v_text, chr(65279), '');
  v_text := regexp_replace(v_text, '([a-z])\1{2,}', '\1\1', 'g');
  v_text := regexp_replace(v_text, '[^a-z0-9]+', ' ', 'g');
  v_text := regexp_replace(v_text, '[[:space:]]+', ' ', 'g');
  return btrim(v_text);
end;
$function$;

revoke all on function private.keruv_normalize_url_scan_text(text) from public, anon, authenticated, service_role;
revoke all on function private.keruv_text_has_external_link(text) from public, anon, authenticated, service_role;
revoke all on function private.keruv_text_has_suspicious_link(text) from public, anon, authenticated, service_role;
revoke all on function private.keruv_normalize_chat_content(text) from public, anon, authenticated, service_role;

create or replace function private.keruv_guard_community_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_actor uuid := auth.uid();
  v_now timestamptz := clock_timestamp();
  v_duplicate_key text := private.keruv_normalize_chat_content(new.body);
  v_is_staff boolean := false;
begin
  if v_actor is null or new.author_id is distinct from v_actor then
    raise exception using errcode = '42501', message = 'KERUV_INVALID_AUTHOR';
  end if;

  if char_length(coalesce(new.body, '')) > 2000 then
    raise exception using errcode = '22023', message = 'El mensaje supera los 2.000 caracteres.';
  end if;

  select exists (
    select 1
    from public.community_member_roles member_role
    where member_role.user_id = new.author_id
      and member_role.role_key in ('fundador', 'administrador', 'moderador', 'profesor', 'docente')
  )
  into v_is_staff;

  -- Suspicious redirectors, IP-literal destinations and credential-bearing
  -- URLs are blocked for everyone, including staff.
  if private.keruv_text_has_suspicious_link(new.body) then
    raise exception using errcode = 'P0001', message = 'KERUV_SUSPICIOUS_LINK';
  end if;

  if not v_is_staff and private.keruv_text_has_external_link(new.body) then
    raise exception using errcode = 'P0001', message = 'KERUV_EXTERNAL_LINK';
  end if;

  if tg_op = 'INSERT'
     and char_length(v_duplicate_key) >= 12
     and exists (
       select 1
       from public.community_messages previous_message
       where previous_message.author_id = v_actor
         and previous_message.channel_id = new.channel_id
         and private.keruv_normalize_chat_content(previous_message.body) = v_duplicate_key
         and previous_message.created_at > v_now - interval '12 seconds'
     )
  then
    raise exception using errcode = 'P0001', message = 'KERUV_DUPLICATE_MESSAGE';
  end if;

  return new;
end;
$function$;

create or replace function private.keruv_guard_repeated_content()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_has_repeated_fragment boolean := false;
begin
  if char_length(coalesce(new.body, '')) < 36 then
    return new;
  end if;

  with fragments as (
    select private.keruv_normalize_chat_content(fragment) as fragment
    from regexp_split_to_table(coalesce(new.body, ''), E'[.!?;\\n\\r]+') as fragment
  ),
  repeated as (
    select fragment
    from fragments
    where char_length(fragment) between 12 and 180
    group by fragment
    having count(*) >= 3
  )
  select exists (select 1 from repeated)
    into v_has_repeated_fragment;

  if v_has_repeated_fragment then
    raise exception using errcode = 'P0001', message = 'KERUV_REPEATED_CONTENT';
  end if;

  return new;
end;
$function$;

create or replace function private.keruv_guard_community_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_is_staff boolean := false;
begin
  select exists (
    select 1
    from public.community_member_roles member_role
    where member_role.user_id = new.user_id
      and member_role.role_key in ('fundador', 'administrador', 'moderador', 'profesor', 'docente')
  )
  into v_is_staff;

  if private.keruv_text_has_suspicious_link(coalesce(new.status_text, ''))
     or private.keruv_text_has_suspicious_link(coalesce(new.about, ''))
  then
    raise exception using errcode = 'P0001', message = 'KERUV_SUSPICIOUS_PROFILE_LINK';
  end if;

  if not v_is_staff
     and (
       private.keruv_text_has_external_link(coalesce(new.status_text, ''))
       or private.keruv_text_has_external_link(coalesce(new.about, ''))
     )
  then
    raise exception using errcode = 'P0001', message = 'KERUV_EXTERNAL_PROFILE_LINK';
  end if;

  return new;
end;
$function$;

revoke all on function private.keruv_guard_community_message() from public, anon, authenticated, service_role;
revoke all on function private.keruv_guard_repeated_content() from public, anon, authenticated, service_role;
revoke all on function private.keruv_guard_community_profile() from public, anon, authenticated, service_role;

drop trigger if exists community_messages_keruv_guard on public.community_messages;
create trigger community_messages_keruv_guard
before insert or update of body on public.community_messages
for each row execute function private.keruv_guard_community_message();

drop trigger if exists community_messages_keruv_repeated_content on public.community_messages;
create trigger community_messages_keruv_repeated_content
before insert or update of body on public.community_messages
for each row execute function private.keruv_guard_repeated_content();

drop trigger if exists community_member_profiles_keruv_guard on public.community_member_profiles;
create trigger community_member_profiles_keruv_guard
before insert or update of status_text, about on public.community_member_profiles
for each row execute function private.keruv_guard_community_profile();

create index if not exists community_messages_author_channel_created_idx
  on public.community_messages (author_id, channel_id, created_at desc);

create or replace function public.get_keruv_security_status()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
begin
  if not private.is_community_founder() then
    raise exception 'Only the founder can inspect KERUV security status'
      using errcode = '42501';
  end if;

  return jsonb_build_object(
    'messages_per_minute', 5,
    'rate_limit_active', exists (
      select 1 from pg_catalog.pg_trigger trigger_row
      join pg_catalog.pg_class table_row on table_row.oid = trigger_row.tgrelid
      join pg_catalog.pg_namespace schema_row on schema_row.oid = table_row.relnamespace
      where schema_row.nspname = 'public' and table_row.relname = 'community_messages'
        and trigger_row.tgname = 'community_messages_rate_limit'
        and not trigger_row.tgisinternal and trigger_row.tgenabled <> 'D'
    ),
    'external_link_guard_active', exists (
      select 1 from pg_catalog.pg_trigger trigger_row
      join pg_catalog.pg_class table_row on table_row.oid = trigger_row.tgrelid
      join pg_catalog.pg_namespace schema_row on schema_row.oid = table_row.relnamespace
      where schema_row.nspname = 'public' and table_row.relname = 'community_messages'
        and trigger_row.tgname = 'community_messages_keruv_guard'
        and not trigger_row.tgisinternal and trigger_row.tgenabled <> 'D'
    ),
    'duplicate_guard_active', exists (
      select 1 from pg_catalog.pg_trigger trigger_row
      join pg_catalog.pg_class table_row on table_row.oid = trigger_row.tgrelid
      join pg_catalog.pg_namespace schema_row on schema_row.oid = table_row.relnamespace
      where schema_row.nspname = 'public' and table_row.relname = 'community_messages'
        and trigger_row.tgname = 'community_messages_keruv_guard'
        and not trigger_row.tgisinternal and trigger_row.tgenabled <> 'D'
    ),
    'repeated_content_guard_active', exists (
      select 1 from pg_catalog.pg_trigger trigger_row
      join pg_catalog.pg_class table_row on table_row.oid = trigger_row.tgrelid
      join pg_catalog.pg_namespace schema_row on schema_row.oid = table_row.relnamespace
      where schema_row.nspname = 'public' and table_row.relname = 'community_messages'
        and trigger_row.tgname = 'community_messages_keruv_repeated_content'
        and not trigger_row.tgisinternal and trigger_row.tgenabled <> 'D'
    ),
    'profile_link_guard_active', exists (
      select 1 from pg_catalog.pg_trigger trigger_row
      join pg_catalog.pg_class table_row on table_row.oid = trigger_row.tgrelid
      join pg_catalog.pg_namespace schema_row on schema_row.oid = table_row.relnamespace
      where schema_row.nspname = 'public' and table_row.relname = 'community_member_profiles'
        and trigger_row.tgname = 'community_member_profiles_keruv_guard'
        and not trigger_row.tgisinternal and trigger_row.tgenabled <> 'D'
    )
  );
end;
$function$;

revoke all on function public.get_keruv_security_status() from public, anon;
grant execute on function public.get_keruv_security_status() to authenticated;

comment on function private.keruv_text_has_external_link(text) is
  'KÉRUV URL detector: normalizes hxxp, bracketed dots, written-dot variants, short links, punycode and IPv4 literals.';
comment on function private.keruv_guard_community_profile() is
  'KÉRUV profile guard: blocks external URLs in regular member biographies and statuses; suspicious shorteners and IP destinations are blocked for all roles.';

commit;

begin;

create or replace function private.rafael_classify_community_message(p_text text)
returns table(category text, severity text, label text)
language plpgsql
immutable
set search_path = ''
as $function$
declare
  v_body text := lower(coalesce(p_text, ''));
  v_compact text;
begin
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
  v_body := replace(v_body, '$', 's');
  v_body := regexp_replace(v_body, '([a-z])\1{2,}', '\1\1', 'g');
  v_body := regexp_replace(v_body, '[^a-z0-9]+', ' ', 'g');
  v_body := btrim(regexp_replace(v_body, '[[:space:]]+', ' ', 'g'));
  v_compact := regexp_replace(v_body, '[^a-z0-9]+', '', 'g');

  -- Explanations and reports quoting abusive language should not become strikes.
  if v_body ~ '^(la palabra|la frase|la expresion|el termino|el ejemplo|ejemplo|significa|definicion|traduccion|en el diccionario|en la pelicula|en el libro|el personaje|cita textual|texto citado|me dijo|me escribio|me amenazo|alguien dijo|no me digas|no me llames|evita decir|no uses la palabra|estoy reportando|quiero denunciar|me insulto|me acoso)([[:space:]]|$)' then
    return;
  end if;

  -- Explicit threats, doxxing, stalking and threats against personal safety.
  if v_body ~ '(^| )(te voy a matar|voy a matarte|te voy a asesinar|voy a asesinarte|te voy a golpear|te voy a pegar|te voy a romper la cara|te voy a encontrar|voy a ir por ti|se donde vives|te estoy siguiendo|te voy a hacer dano|voy a publicar tus datos|voy a publicar tu direccion|te voy a doxear|te voy a doxxear|voy a filtrar tus datos|voy a difundir tus fotos|voy a publicar tus fotos|i will kill you|im going to kill you|i am going to kill you|i will hurt you|i know where you live|i will dox you)( |$)'
     or v_compact in ('tevoyamatar','voyamatarte','tevoyaaasesinar','tevoyagolpear','tevoyapegar','tevoyaromperl cara','tevoyaromperlacara','tevoyahacerdano','sedondevives','teestoysiguiendo','tevoyadoxear','tevoyadxxear','voyapublicartusdatos','voyafiltrartusdatos','iwillkillyou','imgoingtokillyou','iamgoingtokillyou','iwillhurtyou','iknowwhereyoulive')
  then
    return query select 'threat'::text, 'high'::text, 'Amenaza explícita, acoso de seguridad o exposición de datos'::text;
    return;
  end if;

  -- Direct personal attacks, including the standalone phrases seen in chat.
  if v_compact in (
    'idiota','imbecil','estupido','estupida','pendejo','pendeja',
    'malparido','malparida','perra','basura','retrasado','retrasada',
    'maricon','marica','mamadordepene','mamadoradepene',
    'gonorrea','zorra','hijueputa','hijueputo','careverga','caremonda',
    'baboso','babosa','bobo','boba','bruto','bruta','inutil','hpta'
  )
     or v_body ~ '(^| )(eres|sos|pareces|estas) (un |una )?(idiota|imbecil|estupido|estupida|pendejo|pendeja|malparido|malparida|perra|basura|retrasado|retrasada|maricon|marica|gonorrea|zorra|baboso|babosa|bobo|boba|bruto|bruta|inutil)( |$)'
     or v_body ~ '(^| )(hijo de puta|hija de puta|hijueputa|vete a la mierda|vete a la verga|vete al carajo|malparido de mierda|perra de mierda|maricon de mierda|mamador de pene|mamadora de pene|piece of shit|son of a bitch|shut up idiot)( |$)'
     or v_body ~ '(^| )(no sirves para nada|no vales nada|nadie te quiere|nadie te soporta|todos te odian|te voy a hacer la vida imposible|deberias morirte|ojala te mueras|suicidate|matate)( |$)'
     or v_compact ~ '^(i+d+i+o+t+a+|i+m+b+e+c+i+l+|e+s+t+u+p+i+d+o+|p+e+n+d+e+j+o+|m+a+m+a+d+o+r+d+e+p+e+n+e+)$'
  then
    return query select 'personal_attack'::text, 'moderate'::text, 'Ataque personal o acoso dirigido'::text;
    return;
  end if;

  return;
end;
$function$;

revoke all on function private.rafael_classify_community_message(text) from public, anon, authenticated, service_role;

alter table private.community_guardian_review_queue
  drop constraint if exists community_guardian_review_queue_warning_count_check;
alter table private.community_guardian_review_queue
  add constraint community_guardian_review_queue_warning_count_check
  check (warning_count >= 1);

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
begin
  if new.author_id is null or new.body is null or char_length(new.body) < 4 then
    return new;
  end if;

  select classification.category, classification.severity, classification.label
    into v_category, v_severity, v_label
  from private.rafael_classify_community_message(new.body) classification
  limit 1;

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
      || ': tu mensaje contiene una conducta que puede afectar a otro miembro. Evita los ataques personales y las amenazas. Si la conducta continúa, el equipo de moderación podrá revisar el caso y aplicar las medidas previstas en las normas, incluido el baneo.';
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

revoke all on function private.rafael_guard_community_message() from public, anon, authenticated, service_role;

drop trigger if exists community_messages_rafael_conduct_guard on public.community_messages;
create trigger community_messages_rafael_conduct_guard
after insert on public.community_messages
for each row execute function private.rafael_guard_community_message();

comment on function private.keruv_text_has_external_link(text) is
  'KÉRUV URL detector: normalizes hxxp, bracketed dots, written-dot variants, short links, punycode and IPv4 literals.';
comment on function private.keruv_guard_community_profile() is
  'KÉRUV profile guard: blocks external URLs in regular member biographies and statuses; suspicious shorteners and IP destinations are blocked for all roles.';
comment on function private.rafael_classify_community_message(text) is
  'RAFAEL deterministic classifier for explicit threats, doxxing phrases, direct personal attacks and narrow harassment patterns; not an AI classifier.';
comment on function private.rafael_guard_community_message() is
  'RAFAEL warns after direct personal attacks and sends explicit threats for immediate human review; never applies bans, kicks or timeouts.';
commit;
;
