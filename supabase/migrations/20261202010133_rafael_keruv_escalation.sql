begin;

-- KÉRUV enforces the Founder-approved Rafael three-strike policy.
-- All non-Founder accounts are eligible, including staff; high-severity threats stay in human review.
create or replace function private.keruv_apply_rafael_escalation(
  p_target_user_id uuid,
  p_channel_id uuid,
  p_source_message_id uuid,
  p_category text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_founder_id uuid;
  v_warning_count integer := 0;
  v_duration_minutes integer;
  v_expires_at timestamptz;
  v_reason text;
  v_handle text;
  v_mention text;
  v_category_label text;
  v_duration_label text;
  v_description text;
  v_existing private.community_member_restrictions%rowtype;
  v_applied_expires_at timestamptz;
begin
  if p_target_user_id is null or p_channel_id is null or p_source_message_id is null
     or p_category not in ('personal_attack','sexual_harassment','harassment','hate_speech') then
    return jsonb_build_object('applied', false, 'reason', 'invalid_signal');
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_target_user_id::text, 0)
  );

  select owner_control.founder_user_id
    into v_founder_id
  from private.community_founder_control owner_control
  where owner_control.singleton = true
  limit 1;

  if v_founder_id is null or p_target_user_id = v_founder_id then
    return jsonb_build_object('applied', false, 'reason', 'founder_exempt');
  end if;

  select count(*)::integer
    into v_warning_count
  from private.community_guardian_warning_events event
  where event.user_id = p_target_user_id
    and event.created_at >= clock_timestamp() - interval '30 days'
    and event.severity <> 'high';

  if v_warning_count < 3 then
    return jsonb_build_object('applied', false, 'reason', 'below_threshold', 'warning_count', v_warning_count);
  end if;

  v_duration_minutes := case
    when v_warning_count = 3 then 10
    when v_warning_count = 4 then 60
    else 1440
  end;
  v_expires_at := clock_timestamp() + make_interval(mins => v_duration_minutes);

  select restriction.*
    into v_existing
  from private.community_member_restrictions restriction
  where restriction.user_id = p_target_user_id
  for update;

  if found and v_existing.revoked_at is null and (
       v_existing.restriction_type in ('ban','kick')
       or (v_existing.restriction_type = 'timeout' and v_existing.expires_at > clock_timestamp())
     ) then
    return jsonb_build_object('applied', false, 'reason', 'already_restricted',
      'expires_at', v_existing.expires_at);
  end if;

  if not exists (select 1 from public.profiles profile where profile.id = p_target_user_id) then
    return jsonb_build_object('applied', false, 'reason', 'profile_missing');
  end if;

  v_category_label := case p_category
    when 'sexual_harassment' then 'acoso sexual o spam sexual'
    when 'harassment' then 'hostigamiento'
    when 'hate_speech' then 'conducta discriminatoria'
    else 'ataques personales'
  end;
  v_duration_label := case
    when v_duration_minutes = 10 then '10 minutos'
    when v_duration_minutes = 60 then '1 hora'
    else '24 horas'
  end;
  v_reason := left(
    'KÉRUV: silencio automático tras ' || v_warning_count::text
      || ' infracciones moderadas verificadas en 30 días (' || v_category_label || ').',
    450
  );

  select coalesce(nullif(btrim(member_profile.account_name), ''), 'miembro')
    into v_handle
  from public.community_member_profiles member_profile
  where member_profile.user_id = p_target_user_id
  limit 1;
  v_handle := left(replace(replace(replace(replace(replace(
    coalesce(v_handle, 'miembro'), '{', ''), '}', ''), '|', ''), chr(10), ''), chr(13), ''), 80);
  if v_handle = '' then v_handle := 'miembro'; end if;
  v_mention := '@{' || p_target_user_id::text || '|' || v_handle || '}';

  insert into private.community_member_restrictions (
    user_id, restriction_type, reason, issued_by, issued_at, expires_at,
    revoked_by, revoked_at, revocation_reason
  )
  values (
    p_target_user_id, 'timeout', v_reason, v_founder_id, clock_timestamp(), v_expires_at,
    null, null, null
  )
  on conflict (user_id) do update
  set restriction_type = 'timeout',
      reason = excluded.reason,
      issued_by = excluded.issued_by,
      issued_at = excluded.issued_at,
      expires_at = excluded.expires_at,
      revoked_by = null,
      revoked_at = null,
      revocation_reason = null
  where private.community_member_restrictions.revoked_at is not null
     or (private.community_member_restrictions.restriction_type = 'timeout'
         and private.community_member_restrictions.expires_at <= clock_timestamp())
  returning expires_at into v_applied_expires_at;

  if v_applied_expires_at is null then
    return jsonb_build_object('applied', false, 'reason', 'restriction_race');
  end if;
  v_expires_at := v_applied_expires_at;

  insert into private.community_security_audit (
    actor_user_id, target_user_id, action_key, reason, details
  )
  values (
    v_founder_id,
    p_target_user_id,
    'member_timed_out',
    v_reason,
    jsonb_build_object(
      'actor_type', 'automated_guardian',
      'automated', true,
      'automated_by', 'keruv',
      'policy', 'rafael_three_strikes_30_days',
      'warning_count', v_warning_count,
      'duration_minutes', v_duration_minutes,
      'expires_at', v_expires_at,
      'channel_id', p_channel_id,
      'source_message_id', p_source_message_id,
      'category', p_category,
      'authorized_by', 'community_founder'
    )
  );

  v_description := v_mention || ': KÉRUV tomó el caso tras '
    || v_warning_count::text || ' infracciones verificadas en los últimos 30 días. '
    || 'Se aplicó un silencio temporal de ' || v_duration_label
    || '. Durante ese periodo no podrás enviar mensajes ni reaccionar en PeakScore Community. '
    || 'La medida vence automáticamente; no es un baneo.';

  insert into public.community_bot_messages (
    channel_id, bot_key, command_key, body, metadata
  )
  values (
    p_channel_id,
    'keruv',
    'automatic_timeout',
    v_description,
    jsonb_build_object(
      'tone', 'warning',
      'title', 'Silencio temporal aplicado',
      'description', v_description,
      'target_user_id', p_target_user_id::text,
      'expires_at', v_expires_at,
      'duration_minutes', v_duration_minutes,
      'fields', jsonb_build_array(
        jsonb_build_object('label', 'Miembro', 'value', '@' || v_handle),
        jsonb_build_object('label', 'Motivo', 'value', v_category_label),
        jsonb_build_object('label', 'Infracciones · 30 días', 'value', v_warning_count::text),
        jsonb_build_object('label', 'Duración', 'value', v_duration_label),
        jsonb_build_object('label', 'Vence (UTC)', 'value', to_char(v_expires_at at time zone 'UTC', 'YYYY-MM-DD HH24:MI'))
      ),
      'footer', 'KÉRUV · Acción automática autorizada por Founder · Se levanta al vencer el plazo'
    )
  );

  return jsonb_build_object(
    'applied', true,
    'warning_count', v_warning_count,
    'duration_minutes', v_duration_minutes,
    'expires_at', v_expires_at
  );
end;
$function$;

revoke all on function private.keruv_apply_rafael_escalation(uuid,uuid,uuid,text)
  from public, anon, authenticated, service_role;


CREATE OR REPLACE FUNCTION private.rafael_guard_community_message()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
  v_keruv_result jsonb;
  v_keruv_applied boolean := false;
  v_keruv_duration integer;
  v_keruv_expires_at timestamptz;
begin
  if new.author_id is null or new.body is null then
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

  if v_severity <> 'high' and v_warning_count >= 3 then
    v_keruv_result := private.keruv_apply_rafael_escalation(new.author_id, new.channel_id, new.id, v_category);
    v_keruv_applied := coalesce((v_keruv_result ->> 'applied')::boolean, false);
    v_keruv_duration := nullif(v_keruv_result ->> 'duration_minutes', '')::integer;
    v_keruv_expires_at := nullif(v_keruv_result ->> 'expires_at', '')::timestamptz;
  end if;

  if v_severity = 'high' then
    v_title := 'Amenaza remitida a revisión humana';
    v_description := v_mention
      || ': RAFAEL detectó una amenaza explícita o posible exposición de datos. El caso fue remitido inmediatamente al equipo de moderación para revisión. No se aplicó un baneo automático.';
    v_next_step := 'Revisión humana prioritaria';
  elsif v_keruv_applied then
    v_title := 'Escalada a KÉRUV · Silencio temporal';
    v_description := v_mention
      || ': RAFAEL confirmó la reincidencia y entregó el caso a KÉRUV. Se aplicó un silencio temporal de '
      || v_keruv_duration::text
      || ' minutos. La medida se levantará automáticamente al vencer el plazo; no es un baneo.';
    v_next_step := 'KÉRUV aplicó silencio por ' || v_keruv_duration::text || ' minutos';
  elsif v_warning_count >= 3 then
    v_title := 'Reincidencia remitida a revisión humana';
    v_description := v_mention
      || ': esta es la advertencia '
      || v_warning_count::text
      || ' en los últimos 30 días. El caso se remitió a revisión humana; no se aplicó un silencio automático.';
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

CREATE OR REPLACE FUNCTION private.rafael_apply_gemini_signal()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
  v_keruv_result jsonb;
  v_keruv_applied boolean := false;
  v_keruv_duration integer;
  v_keruv_expires_at timestamptz;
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

  if v_severity <> 'high' and v_warning_count >= 3 then
    v_keruv_result := private.keruv_apply_rafael_escalation(
      v_message.author_id, v_message.channel_id, v_message.id, v_category
    );
    v_keruv_applied := coalesce((v_keruv_result ->> 'applied')::boolean, false);
    v_keruv_duration := nullif(v_keruv_result ->> 'duration_minutes', '')::integer;
    v_keruv_expires_at := nullif(v_keruv_result ->> 'expires_at', '')::timestamptz;
  end if;

  if v_severity = 'high' then
    v_title := 'Amenaza remitida a revisión humana';
    v_description := v_mention
      || ': RAFAEL detectó una posible amenaza o exposición de datos privados. El caso fue remitido al equipo de moderación para revisión prioritaria. No se aplicó un baneo automático.';
    v_next_step := 'Revisión humana prioritaria';
  elsif v_keruv_applied then
    v_title := 'Escalada a KÉRUV · Silencio temporal';
    v_description := v_mention
      || ': RAFAEL confirmó la reincidencia y entregó el caso a KÉRUV. Se aplicó un silencio temporal de '
      || v_keruv_duration::text
      || ' minutos. La medida se levantará automáticamente al vencer el plazo; no es un baneo.';
    v_next_step := 'KÉRUV aplicó silencio por ' || v_keruv_duration::text || ' minutos';
  elsif v_warning_count >= 3 then
    v_title := 'Reincidencia remitida a revisión humana';
    v_description := v_mention
      || ': esta es la advertencia '
      || v_warning_count::text
      || ' en los últimos 30 días. El caso se remitió a revisión humana; no se aplicó un silencio automático.';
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

CREATE OR REPLACE FUNCTION public.get_keruv_security_status()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_guard_definition text := pg_catalog.pg_get_functiondef('private.keruv_guard_community_message()'::regprocedure);
begin
  if not private.is_community_founder() then
    raise exception 'Only the founder can inspect KERUV security status'
      using errcode = '42501';
  end if;

  return jsonb_build_object(
    'messages_per_minute', 5,
    'rate_limit_active', exists (
      select 1
      from pg_catalog.pg_trigger trigger_row
      join pg_catalog.pg_class table_row on table_row.oid = trigger_row.tgrelid
      join pg_catalog.pg_namespace schema_row on schema_row.oid = table_row.relnamespace
      where schema_row.nspname = 'public'
        and table_row.relname = 'community_messages'
        and trigger_row.tgname = 'community_messages_rate_limit'
        and not trigger_row.tgisinternal
        and trigger_row.tgenabled <> 'D'
    ),
    'external_link_guard_active', position('keruv_text_has_external_link' in v_guard_definition) > 0,
    'suspicious_link_guard_active', position('keruv_text_has_suspicious_link' in v_guard_definition) > 0,
    'mass_mention_guard_active', position('v_unique_mentions' in v_guard_definition) > 0
      and position('KERUV_MASS_MENTION' in v_guard_definition) > 0,
    'duplicate_guard_active', position('v_duplicate_key' in v_guard_definition) > 0
      and position('12 seconds' in v_guard_definition) > 0,
    'repeated_content_guard_active', exists (
      select 1
      from pg_catalog.pg_trigger trigger_row
      join pg_catalog.pg_class table_row on table_row.oid = trigger_row.tgrelid
      join pg_catalog.pg_namespace schema_row on schema_row.oid = table_row.relnamespace
      where schema_row.nspname = 'public'
        and table_row.relname = 'community_messages'
        and trigger_row.tgname = 'community_messages_keruv_repeated_content'
        and not trigger_row.tgisinternal
        and trigger_row.tgenabled <> 'D'
    ),
    'phone_number_guard_active', exists (
      select 1
      from pg_catalog.pg_trigger trigger_row
      join pg_catalog.pg_class table_row on table_row.oid = trigger_row.tgrelid
      join pg_catalog.pg_namespace schema_row on schema_row.oid = table_row.relnamespace
      where schema_row.nspname = 'public'
        and table_row.relname = 'community_messages'
        and trigger_row.tgname = 'community_messages_keruv_phone_guard'
        and not trigger_row.tgisinternal
        and trigger_row.tgenabled <> 'D'
    ),
    'rafael_auto_escalation_active', (
      to_regprocedure('private.keruv_apply_rafael_escalation(uuid,uuid,uuid,text)') is not null
      and exists (
        select 1 from pg_catalog.pg_trigger trigger_row
        join pg_catalog.pg_class table_row on table_row.oid = trigger_row.tgrelid
        join pg_catalog.pg_namespace schema_row on schema_row.oid = table_row.relnamespace
        where schema_row.nspname = 'public'
          and table_row.relname = 'community_messages'
          and trigger_row.tgname = 'community_messages_rafael_conduct_guard'
          and not trigger_row.tgisinternal
          and trigger_row.tgenabled <> 'D'
      )
    ),
    'rafael_auto_timeout_threshold', 3,
    'rafael_auto_timeout_policy', jsonb_build_object(
      '3', '10 minutos',
      '4', '1 hora',
      '5+', '24 horas'
    ),
    'profile_link_guard_active', exists (
      select 1
      from pg_catalog.pg_trigger trigger_row
      join pg_catalog.pg_class table_row on table_row.oid = trigger_row.tgrelid
      join pg_catalog.pg_namespace schema_row on schema_row.oid = table_row.relnamespace
      where schema_row.nspname = 'public'
        and table_row.relname = 'community_member_profiles'
        and trigger_row.tgname = 'community_member_profiles_keruv_guard'
        and not trigger_row.tgisinternal
        and trigger_row.tgenabled <> 'D'
    )
  );
end;
$function$;


revoke all on function private.rafael_guard_community_message() from public, anon, authenticated, service_role;
revoke all on function private.rafael_apply_gemini_signal() from public, anon, authenticated, service_role;
revoke all on function public.get_keruv_security_status() from public, anon;
grant execute on function public.get_keruv_security_status() to authenticated;

comment on function private.keruv_apply_rafael_escalation(uuid,uuid,uuid,text) is
  'Founder-authorized automatic timeout escalation: three moderate Rafael warnings in 30 days. Exempts Founder, keeps high-severity threats in human review, and writes a separate KÉRUV audit/message record.';
comment on function private.rafael_guard_community_message() is
  'RAFAEL writes normal chat warnings; after three moderate verified violations in 30 days it delegates a temporary timeout to KÉRUV. Threats remain in immediate human review.';
comment on function private.rafael_apply_gemini_signal() is
  'Gemini contextual signals enter the same Rafael warning ledger and KÉRUV three-strike timeout pipeline; threats remain in human review.';
comment on function public.get_keruv_security_status() is
  'Founder-only KÉRUV security status, including the phone guard and Rafael-to-KÉRUV automatic timeout escalation policy.';

do $backfill$
declare
  v_member record;
begin
  -- Apply the new rule to already accumulated, validated moderate strikes.
  -- The helper skips the Founder and any member with an active restriction.
  for v_member in
    select
      event.user_id,
      (array_agg(event.channel_id order by event.created_at desc))[1] as channel_id,
      (array_agg(event.message_id order by event.created_at desc))[1] as message_id,
      (array_agg(event.category order by event.created_at desc))[1] as category
    from private.community_guardian_warning_events event
    where event.created_at >= clock_timestamp() - interval '30 days'
      and event.severity <> 'high'
    group by event.user_id
    having count(*) >= 3
  loop
    perform private.keruv_apply_rafael_escalation(
      v_member.user_id,
      v_member.channel_id,
      v_member.message_id,
      v_member.category
    );
  end loop;
end;
$backfill$;

commit;
;
