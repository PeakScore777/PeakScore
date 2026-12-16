begin;
alter table private.community_guardian_warning_events
  drop constraint if exists community_guardian_warning_events_category_check;
alter table private.community_guardian_warning_events
  add constraint community_guardian_warning_events_category_check
  check (category in (
    'personal_attack','threat','sexual_harassment','harassment','hate_speech',
    'vulgarity','illegal_activity','link_sharing','private_information'
  ));

alter table private.community_guardian_review_queue
  drop constraint if exists community_guardian_review_queue_category_check;
alter table private.community_guardian_review_queue
  add constraint community_guardian_review_queue_category_check
  check (category in (
    'personal_attack','threat','sexual_harassment','harassment','hate_speech',
    'vulgarity','illegal_activity','link_sharing','private_information'
  ));

CREATE OR REPLACE FUNCTION private.keruv_record_blocked_attempt(p_user_id uuid, p_channel_id uuid, p_message_id uuid, p_category text, p_label text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
  v_severity text := case when p_category = 'threat' then 'high' else 'moderate' end;
begin
  if p_user_id is null or p_channel_id is null or p_message_id is null
     or p_category not in ('personal_attack','threat','sexual_harassment','harassment','hate_speech','vulgarity','illegal_activity','link_sharing','private_information') then
    return jsonb_build_object('recorded', false, 'reason', 'invalid_attempt');
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_user_id::text, 0)
  );

  insert into private.community_guardian_warning_events (
    message_id, user_id, channel_id, category, severity
  )
  values (p_message_id, p_user_id, p_channel_id, p_category, v_severity)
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
    when 'threat' then 'amenaza o riesgo de seguridad'
    when 'harassment' then 'hostigamiento o acoso'
    when 'hate_speech' then 'discurso de odio o ataque discriminatorio'
    when 'sexual_harassment' then 'contenido sexual explícito o insinuación no consentida'
    when 'vulgarity' then 'grosería, insulto o doble sentido ofensivo'
    when 'link_sharing' then 'publicación de enlaces externos no permitidos'
    when 'private_information' then 'publicación de números o datos de contacto'
    when 'illegal_activity' then 'actividad ilícita'
    else coalesce(nullif(btrim(p_label), ''), 'conducta contraria a las normas')
  end;

  if v_severity <> 'high' and v_warning_count >= 3 then
    v_escalation := private.keruv_apply_rafael_escalation(
      p_user_id, p_channel_id, p_message_id, p_category
    );
    v_timeout_applied := coalesce((v_escalation ->> 'applied')::boolean, false);
    v_duration := nullif(v_escalation ->> 'duration_minutes', '')::integer;
  end if;

  if v_severity = 'high' then
    insert into private.community_guardian_review_queue (
      user_id, channel_id, category, warning_count,
      first_warning_at, last_warning_at, status
    )
    values (
      p_user_id, p_channel_id, p_category, 1,
      clock_timestamp(), clock_timestamp(), 'pending'
    )
    on conflict (user_id) where status = 'pending'
    do update set
      channel_id = excluded.channel_id,
      category = excluded.category,
      warning_count = greatest(private.community_guardian_review_queue.warning_count, 1),
      last_warning_at = excluded.last_warning_at,
      updated_at = clock_timestamp();
  end if;

  if v_severity = 'high' then
    v_title := 'RAFAEL · Amenaza remitida a revisión humana';
    v_description := v_mention || ': KÉRUV detuvo el mensaje por una posible amenaza o riesgo de seguridad. '
      || 'RAFAEL remitió el caso a revisión humana prioritaria. No se aplicó un silencio automático.';
  elsif v_timeout_applied then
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
$function$
;
commit;;
