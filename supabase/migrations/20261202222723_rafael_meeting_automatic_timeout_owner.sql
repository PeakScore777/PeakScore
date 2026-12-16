-- Meetings reused the shared three-strike ledger but its session migration
-- reintroduced the earlier KÉRUV-authored timeout notice. Restore RAFAEL as the
-- automation owner so the target can read the scoped automatic_timeout notice.
begin;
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
    'RAFAEL: silencio temporal automático tras ' || v_warning_count::text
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
      'automated_by', 'rafael',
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

  v_description := v_mention || ': RAFAEL aplicó el silencio tras '
    || v_warning_count::text || ' infracciones verificadas en los últimos 30 días. '
    || 'Se aplicó un silencio temporal de ' || v_duration_label
    || '. Durante ese periodo no podrás enviar mensajes ni reaccionar en PeakScore Community. '
    || 'La medida vence automáticamente; no es un baneo.';

  insert into public.community_bot_messages (
    channel_id, bot_key, command_key, body, metadata
  )
  values (
    p_channel_id,
    'rafael',
    'automatic_timeout',
    v_description,
    jsonb_build_object(
      'tone', 'warning',
      'title', 'RAFAEL · Silencio temporal aplicado',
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
      'footer', 'RAFAEL · Silencio automático autorizado por Founder · Se levanta al vencer el plazo'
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
commit;
;
