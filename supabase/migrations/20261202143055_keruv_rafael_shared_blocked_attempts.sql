begin;

alter table private.community_guardian_warning_events
  drop constraint if exists community_guardian_warning_events_category_check;
alter table private.community_guardian_warning_events
  add constraint community_guardian_warning_events_category_check
  check (category in (
    'personal_attack','threat','sexual_harassment','vulgarity','illegal_activity',
    'link_sharing','private_information'
  ));

CREATE OR REPLACE FUNCTION private.keruv_apply_rafael_escalation(p_target_user_id uuid, p_channel_id uuid, p_source_message_id uuid, p_category text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
     or p_category not in ('personal_attack','sexual_harassment','harassment','hate_speech','vulgarity','illegal_activity','link_sharing','private_information') then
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
    when 'vulgarity' then 'lenguaje vulgar u obsceno'
    when 'illegal_activity' then 'promoción de actividad ilícita'
    when 'link_sharing' then 'publicación de enlaces externos no permitidos'
    when 'private_information' then 'exposición de números o datos de contacto'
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
$function$
;

create or replace function private.keruv_record_blocked_attempt(
  p_user_id uuid,
  p_channel_id uuid,
  p_message_id uuid,
  p_category text,
  p_label text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_event_id uuid;
  v_warning_count integer := 0;
  v_first_warning_at timestamptz;
  v_handle text;
  v_mention text;
  v_escalation jsonb := '{}'::jsonb;
  v_timeout_applied boolean := false;
  v_duration integer;
  v_description text;
  v_category_label text;
  v_title text;
begin
  if p_user_id is null or p_channel_id is null or p_message_id is null
     or p_category not in ('personal_attack','sexual_harassment','vulgarity','illegal_activity','link_sharing','private_information') then
    return jsonb_build_object('recorded', false, 'reason', 'invalid_attempt');
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_user_id::text, 0)
  );

  insert into private.community_guardian_warning_events (
    message_id, user_id, channel_id, category, severity
  )
  values (p_message_id, p_user_id, p_channel_id, p_category, 'moderate')
  on conflict (message_id) do nothing
  returning id into v_event_id;

  if v_event_id is null then
    return jsonb_build_object('recorded', false, 'reason', 'duplicate_attempt');
  end if;

  select count(*)::integer, min(event.created_at)
    into v_warning_count, v_first_warning_at
  from private.community_guardian_warning_events event
  where event.user_id = p_user_id
    and event.created_at >= clock_timestamp() - interval '30 days'
    and event.severity <> 'high';

  select coalesce(nullif(btrim(profile.account_name), ''), 'miembro')
    into v_handle
  from public.community_member_profiles profile
  where profile.user_id = p_user_id
  limit 1;

  v_handle := left(replace(replace(replace(replace(replace(
    coalesce(v_handle, 'miembro'), '{', ''), '}', ''), '|', ''), chr(10), ''), chr(13), ''), 80);
  if v_handle = '' then v_handle := 'miembro'; end if;
  v_mention := '@{' || p_user_id::text || '|' || v_handle || '}';

  v_category_label := case p_category
    when 'sexual_harassment' then 'contenido sexual explícito o insinuación no consentida'
    when 'vulgarity' then 'grosería, insulto o doble sentido ofensivo'
    when 'link_sharing' then 'publicación de enlaces externos no permitidos'
    when 'private_information' then 'publicación de números o datos de contacto'
    when 'illegal_activity' then 'actividad ilícita'
    else coalesce(nullif(btrim(p_label), ''), 'conducta contraria a las normas')
  end;

  if v_warning_count >= 3 then
    v_escalation := private.keruv_apply_rafael_escalation(
      p_user_id, p_channel_id, p_message_id, p_category
    );
    v_timeout_applied := coalesce((v_escalation ->> 'applied')::boolean, false);
    v_duration := nullif(v_escalation ->> 'duration_minutes', '')::integer;
  end if;

  if v_timeout_applied then
    v_title := 'RAFAEL · Reincidencia confirmada · KÉRUV aplicó silencio';
    v_description := v_mention || ': RAFAEL registró la infracción y KÉRUV bloqueó el intento. '
      || 'Al acumular ' || v_warning_count::text || ' infracciones moderadas en 30 días, '
      || 'se aplicó un silencio temporal de ' || coalesce(v_duration::text, '10')
      || ' minutos. La medida vence automáticamente.';
  else
    v_title := case when v_warning_count = 1 then 'Primera advertencia de convivencia'
      when v_warning_count = 2 then 'Segunda advertencia de convivencia'
      else 'Reincidencia remitida a KÉRUV'
    end;
    v_description := v_mention || ': KÉRUV detuvo la publicación y RAFAEL registró '
      || 'la advertencia ' || v_warning_count::text || ' de los últimos 30 días por '
      || v_category_label || '. Mantén el canal libre de enlaces externos, datos privados, '
      || 'groserías, acoso y dobles sentidos ofensivos.';
  end if;

  insert into public.community_bot_messages (
    channel_id, bot_key, command_key, body, metadata
  )
  values (
    p_channel_id,
    'rafael',
    'warning_' || p_category,
    v_description,
    jsonb_build_object(
      'tone', 'warning',
      'title', v_title,
      'description', v_description,
      'target_user_id', p_user_id::text,
      'source_message_id', p_message_id::text,
      'category', p_category,
      'warning_count', v_warning_count,
      'fields', jsonb_build_array(
        jsonb_build_object('label', 'Miembro', 'value', '@' || v_handle),
        jsonb_build_object('label', 'Motivo', 'value', v_category_label),
        jsonb_build_object('label', 'Advertencias · 30 días', 'value', v_warning_count::text),
        jsonb_build_object('label', 'Siguiente paso', 'value',
          case when v_timeout_applied then 'KÉRUV aplicó silencio temporal'
            when v_warning_count >= 3 then 'Caso remitido a revisión humana'
            else 'No repetir la conducta'
          end)
      ),
      'footer', 'RAFAEL · Registro compartido con KÉRUV · La publicación fue detenida antes de llegar al chat'
    )
  );

  return jsonb_build_object(
    'recorded', true,
    'warning_count', v_warning_count,
    'timeout_applied', v_timeout_applied,
    'duration_minutes', v_duration,
    'expires_at', v_escalation -> 'expires_at'
  );
end;
$function$;

revoke all on function private.keruv_record_blocked_attempt(uuid,uuid,uuid,text,text)
  from public, anon, authenticated, service_role;


CREATE OR REPLACE FUNCTION private.keruv_guard_community_message()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_actor uuid := auth.uid();
  v_now timestamptz := clock_timestamp();
  v_duplicate_key text := private.keruv_normalize_chat_content(new.body);
  v_is_staff boolean := false;
  v_unique_mentions integer := 0;
  v_adult_link boolean := false;
  v_explicit_adult_request boolean := false;
  v_multilingual_vulgarity boolean := false;
  v_split_fragment text := null;
begin
  if v_actor is null or new.author_id is distinct from v_actor then
    raise exception using errcode = '42501', message = 'KERUV_INVALID_AUTHOR';
  end if;

  if char_length(coalesce(new.body, '')) > 2000 then
    raise exception using errcode = '22023', message = 'El mensaje supera los 2.000 caracteres.';
  end if;

  -- Adult sites and explicit porn requests are blocked for all roles.
  -- KÉRUV writes a normal chat notice in the same transaction and suppresses
  -- the user's row, so the protection is visible without an API deployment.
  v_adult_link := private.keruv_text_has_adult_link(new.body);
  v_explicit_adult_request := private.keruv_text_has_explicit_adult_request(new.body);

  if v_adult_link or v_explicit_adult_request then
    if tg_op = 'INSERT' then
      perform private.keruv_record_blocked_attempt(
        new.author_id, new.channel_id, new.id, 'sexual_harassment',
        case when v_adult_link then 'Enlace adulto' else 'Solicitud explícita de contenido íntimo' end
      );
    end if;
    if tg_op = 'INSERT' and not exists (
      select 1
      from public.community_bot_messages notice
      where notice.channel_id = new.channel_id
        and notice.bot_key = 'keruv'
        and notice.command_key = 'protection_adult_content'
        and notice.created_at > v_now - interval '15 seconds'
    ) then
      insert into public.community_bot_messages (
        channel_id, bot_key, command_key, body
      ) values (
        new.channel_id,
        'keruv',
        'protection_adult_content',
        case when v_adult_link
          then 'KÉRUV bloqueó un enlace de contenido pornográfico o para adultos antes de publicarse.'
          else 'KÉRUV bloqueó una solicitud explícita de contenido pornográfico o imágenes íntimas antes de publicarse.'
        end
      );
    end if;
    return null;
  end if;

  v_multilingual_vulgarity := private.keruv_text_has_recent_multilingual_vulgarity(
    new.author_id,
    new.channel_id,
    new.body
  );

  if v_multilingual_vulgarity then
    if tg_op = 'INSERT' then
      perform private.keruv_record_blocked_attempt(
        new.author_id, new.channel_id, new.id, 'vulgarity', 'Grosería o doble sentido ofensivo'
      );
      v_split_fragment := private.keruv_extract_split_word_prefix(new.body);
      if v_split_fragment is not null then
        insert into private.community_keruv_blocked_message_context (
          author_id, channel_id, normalized_body, created_at
        ) values (
          new.author_id,
          new.channel_id,
          v_split_fragment,
          v_now
        );
      end if;

      delete from private.community_keruv_blocked_message_context
      where created_at < v_now - interval '2 minutes';
    end if;

    if tg_op = 'INSERT' and not exists (
      select 1
      from public.community_bot_messages notice
      where notice.channel_id = new.channel_id
        and notice.bot_key = 'keruv'
        and notice.command_key = 'protection_vulgarity'
        and notice.created_at > v_now - interval '15 seconds'
    ) then
      insert into public.community_bot_messages (
        channel_id, bot_key, command_key, body
      ) values (
        new.channel_id,
        'keruv',
        'protection_vulgarity',
        'KÉRUV bloqueó una grosería, insulto o juego de palabras ofensivo. Mantén un lenguaje respetuoso en todos los idiomas.'
      );
    end if;
    return null;
  end if;

  select exists (
    select 1
    from public.community_member_roles member_role
    where member_role.user_id = new.author_id
      and member_role.role_key in ('fundador', 'administrador', 'moderador', 'profesor', 'docente')
  )
  into v_is_staff;

  if not v_is_staff then
    select count(distinct mention[1])::integer
      into v_unique_mentions
    from regexp_matches(
      coalesce(new.body, ''),
      '@\\{([0-9a-f-]{36})\\|[^}]{1,80}\\}',
      'gi'
    ) as mention;

    if v_unique_mentions > 5 then
      raise exception using errcode = 'P0001', message = 'KERUV_MASS_MENTION';
    end if;
  end if;

  if private.keruv_text_has_suspicious_link(coalesce(new.body, '') || ' ' || coalesce(new.attachment_alt, '')) then
    if tg_op = 'INSERT' then
      perform private.keruv_record_blocked_attempt(
        new.author_id, new.channel_id, new.id, 'link_sharing', 'Enlace sospechoso o acortado'
      );
      if not exists (
        select 1 from public.community_bot_messages notice
        where notice.channel_id = new.channel_id
          and notice.bot_key = 'keruv'
          and notice.command_key = 'protection_suspicious_link'
          and notice.created_at > v_now - interval '15 seconds'
      ) then
        insert into public.community_bot_messages (
          channel_id, bot_key, command_key, body, metadata
        ) values (
          new.channel_id, 'keruv', 'protection_suspicious_link',
          'KÉRUV bloqueó un enlace sospechoso o acortado antes de publicarlo.',
          jsonb_build_object('source_message_id', new.id::text, 'target_user_id', new.author_id::text, 'category', 'link_sharing')
        );
      end if;
      return null;
    end if;
    raise exception using errcode = 'P0001', message = 'KERUV_SUSPICIOUS_LINK';
  end if;

  if private.keruv_text_has_external_link(coalesce(new.body, '') || ' ' || coalesce(new.attachment_alt, '')) then
    if tg_op = 'INSERT' then
      perform private.keruv_record_blocked_attempt(
        new.author_id, new.channel_id, new.id, 'link_sharing', 'Enlace externo no permitido'
      );
      if not exists (
        select 1 from public.community_bot_messages notice
        where notice.channel_id = new.channel_id
          and notice.bot_key = 'keruv'
          and notice.command_key = 'protection_external_link'
          and notice.created_at > v_now - interval '15 seconds'
      ) then
        insert into public.community_bot_messages (
          channel_id, bot_key, command_key, body, metadata
        ) values (
          new.channel_id, 'keruv', 'protection_external_link',
          'KÉRUV bloqueó el enlace: no se permiten enlaces externos en los canales de la comunidad.',
          jsonb_build_object('source_message_id', new.id::text, 'target_user_id', new.author_id::text, 'category', 'link_sharing')
        );
      end if;
      return null;
    end if;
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
$function$
;

CREATE OR REPLACE FUNCTION private.keruv_guard_phone_number()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_text text := lower(coalesce(new.body, '') || ' ' || coalesce(new.attachment_alt, ''));
  v_is_phone boolean := false;
begin
  v_text := replace(v_text, chr(8203), '');
  v_text := replace(v_text, chr(8204), '');
  v_text := replace(v_text, chr(8205), '');
  v_text := replace(v_text, chr(8288), '');
  v_text := replace(v_text, chr(65279), '');
  v_text := translate(v_text, '０１２３４５６７８９', '0123456789');
  v_text := translate(v_text, '٠١٢٣٤٥٦٧٨٩', '0123456789');

  v_is_phone :=
    v_text ~ '(^|[^0-9])(([+]|00)57[[:space:].()/-]*)?3([[:space:].()/-]*[0-9]){9}([^0-9]|$)'
    or v_text ~ '(^|[^0-9])(([+]|00)57[[:space:].()/-]*)?60[1245678]([[:space:].()/-]*[0-9]){7}([^0-9]|$)'
    or v_text ~ '(^|[^0-9])([+]|00)[0-9]{1,3}([[:space:].()/-]*[0-9]){7,14}([^0-9]|$)'
    or v_text ~ '(^|[^0-9])[0-9]([[:space:].()/-]*[0-9]){9,14}([^0-9]|$)'
    or v_text ~ '(whatsapp|wa\.me|wsp|telefono|tel[eé]fono|phone|celular|cel|llamame|llam[aá]me|contacto|numero|n[uú]mero|call me|text me)[^0-9]{0,20}[0-9]([[:space:].()/-]*[0-9]){6,8}([^0-9]|$)'
    or v_text ~ '(^|[^0-9])[0-9]([[:space:].()/-]*[0-9]){6,8}[^[:alnum:]]{0,10}(whatsapp|wsp|telefono|tel[eé]fono|phone|celular|cel|contacto|numero|n[uú]mero)';

  if v_is_phone then
    if tg_op = 'INSERT' then
      perform private.keruv_record_blocked_attempt(
        new.author_id, new.channel_id, new.id, 'private_information', 'Número de contacto'
      );
      if not exists (
        select 1 from public.community_bot_messages notice
        where notice.channel_id = new.channel_id
          and notice.bot_key = 'keruv'
          and notice.command_key = 'protection_phone_number'
          and notice.created_at > clock_timestamp() - interval '15 seconds'
      ) then
        insert into public.community_bot_messages (
          channel_id, bot_key, command_key, body, metadata
        ) values (
          new.channel_id, 'keruv', 'protection_phone_number',
          'KÉRUV bloqueó un número telefónico o dato de contacto privado para proteger a la comunidad.',
          jsonb_build_object('source_message_id', new.id::text, 'target_user_id', new.author_id::text, 'category', 'private_information')
        );
      end if;
      return null;
    end if;

    raise exception using errcode = 'P0001', message = 'KERUV_PHONE_NUMBER';
  end if;

  return new;
end;
$function$;

revoke all on function private.keruv_guard_phone_number()
  from public, anon, authenticated, service_role;


create or replace function public.register_keruv_blocked_attempt(
  p_user_id uuid,
  p_channel_id uuid,
  p_message_id uuid,
  p_category text,
  p_label text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' then
    raise exception 'Only the trusted server may register a KÉRUV blocked attempt'
      using errcode = '42501';
  end if;

  return private.keruv_record_blocked_attempt(
    p_user_id, p_channel_id, p_message_id, p_category, p_label
  );
end;
$function$;

revoke all on function public.register_keruv_blocked_attempt(uuid,uuid,uuid,text,text)
  from public, anon, authenticated;
grant execute on function public.register_keruv_blocked_attempt(uuid,uuid,uuid,text,text)
  to service_role;


comment on function private.keruv_record_blocked_attempt(uuid,uuid,uuid,text,text) is
  'Shared KÉRUV/RAFAEL moderation ledger for pre-publication blocks. Repeated blocked attempts count toward the existing 3-strike timeout policy; message IDs are unique attempts and are not required to exist in community_messages.';

commit;
;
