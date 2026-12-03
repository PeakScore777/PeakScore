begin;

-- Meeting chat uses a separate message table, so it does not inherit the
-- community_messages triggers. This classifier mirrors the social-channel
-- sexual-term and three-message burst rules without flagging academic context.
create or replace function private.rafael_classify_community_meeting_message(
  p_text text,
  p_is_social_channel boolean,
  p_recent_bodies text[]
)
returns table(category text, severity text, label text, cleanup_sexual_burst boolean)
language plpgsql
immutable
set search_path = ''
as $function$
declare
  v_category text;
  v_severity text;
  v_label text;
  v_body text := coalesce(p_text, '');
  v_normalized text;
  v_is_educational boolean := false;
  v_has_sexual_term boolean := false;
  v_recent_sexual_term_count integer := 0;
begin
  select classification.category, classification.severity, classification.label
    into v_category, v_severity, v_label
  from private.rafael_classify_community_message(v_body) classification
  limit 1;

  if v_category is not null then
    return query select v_category, v_severity, v_label, false;
    return;
  end if;

  if not coalesce(p_is_social_channel, false) then
    return;
  end if;

  v_normalized := btrim(regexp_replace(
    lower(regexp_replace(
      translate(v_body, 'áéíóúüñ', 'aeiouun'),
      '[^a-z0-9]+', ' ', 'g'
    )),
    '[[:space:]]+', ' ', 'g'
  ));
  v_is_educational := v_normalized ~
    '(^| )(clase|tarea|biologia|anatomia|salud|estudio|investigacion|examen|docente|profesor)( |$)';

  if not v_is_educational then
    if v_normalized in (
      'culo','culos','verga','vergas','pija','pijas','chimba','chimbas',
      'monda','mondas','panocha','panochas','mierda','carajo','puta',
      'puto','putas','putos','hpta','hdp','fuck','fucking','shit',
      'bitch','whore','asshole','gonorrea','hijueputa'
    ) then
      return query select
        'vulgarity'::text,
        'moderate'::text,
        'Expresión vulgar u obscena aislada en un canal social'::text,
        false;
      return;
    elsif v_normalized in (
      'pene','penes','vagina','vaginas','vulva','vulvas','genitales',
      'senos','teta','tetas','ano','nudes','pack','packs','porno','pornografia'
    ) then
      return query select
        'sexual_harassment'::text,
        'moderate'::text,
        'Término sexual explícito aislado fuera de contexto educativo'::text,
        false;
      return;
    end if;
  end if;

  if not v_is_educational then
    select exists (
      select 1
      from regexp_split_to_table(v_normalized, '[[:space:]]+') as current_token(token)
      where current_token.token in (
        'sexo','sexual','pene','tetas','culo','culos','culero','culera','monda','mondas',
        'ano','verga','pija','chimba','panocha','panochas',
        'vagina','vaginas','vulva','vulvas','genitales','senos','nudes','pack',
        'desnudo','desnudos','porno','pornografia','anal','oral'
      )
    ) into v_has_sexual_term;

    if v_has_sexual_term then
      select count(*)::integer
        into v_recent_sexual_term_count
      from unnest(coalesce(p_recent_bodies, array[]::text[])) as recent(body)
      where btrim(regexp_replace(
          lower(regexp_replace(
            translate(coalesce(recent.body, ''), 'áéíóúüñ', 'aeiouun'),
            '[^a-z0-9]+', ' ', 'g'
          )),
          '[[:space:]]+', ' ', 'g'
        )) !~ '(^| )(clase|tarea|biologia|anatomia|salud|estudio|investigacion|examen|docente|profesor)( |$)'
        and exists (
          select 1
          from regexp_split_to_table(
            btrim(regexp_replace(
              lower(regexp_replace(
                translate(coalesce(recent.body, ''), 'áéíóúüñ', 'aeiouun'),
                '[^a-z0-9]+', ' ', 'g'
              )),
              '[[:space:]]+', ' ', 'g'
            )),
            '[[:space:]]+'
          ) as prior_token(token)
          where prior_token.token in (
            'sexo','sexual','pene','tetas','culo','culos','culero','culera','monda','mondas',
            'ano','verga','pija','chimba','panocha','panochas',
            'vagina','vaginas','vulva','vulvas','genitales','senos','nudes','pack',
            'desnudo','desnudos','porno','pornografia','anal','oral'
          )
        );

      if v_recent_sexual_term_count + 1 >= 3 then
        return query select
          'sexual_harassment'::text,
          'moderate'::text,
          'Secuencia de tres o más mensajes con contenido sexual explícito en un chat social'::text,
          true;
        return;
      end if;
    end if;
  end if;

  return;
end;
$function$;

revoke all on function private.rafael_classify_community_meeting_message(text,boolean,text[])
  from public, anon, authenticated, service_role;


-- One deterministic pre-publication gate for meetings. It mirrors the KÉRUV
-- and RAFAEL guards used by community_messages while recording into the same
-- shared three-strike ledger.
create or replace function public.moderate_community_meeting_message(
  p_session_id uuid,
  p_message_id uuid,
  p_user_id uuid,
  p_body text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_channel_id uuid;
  v_channel_slug text;
  v_category text;
  v_severity text;
  v_label text;
  v_cleanup_sexual_burst boolean := false;
  v_result jsonb;
  v_recent_bodies text[] := array[]::text[];
  v_context text := '';
  v_normalized text;
  v_phone_text text;
  v_is_phone boolean := false;
  v_is_staff boolean := false;
  v_unique_mentions integer := 0;
begin
  if coalesce(nullif(auth.jwt() ->> 'role', ''),
              nullif(current_setting('request.jwt.claim.role', true), ''),
              '') <> 'service_role' then
    raise exception 'Only the trusted server can moderate meeting messages'
      using errcode = '42501';
  end if;

  if p_session_id is null or p_message_id is null or p_user_id is null
     or p_body is null or char_length(btrim(p_body)) not between 1 and 2000 then
    raise exception 'Invalid meeting moderation payload' using errcode = '22023';
  end if;

  select meeting.channel_id, channel.slug
    into v_channel_id, v_channel_slug
  from public.community_meeting_sessions meeting
  join public.community_channels channel on channel.id = meeting.channel_id
  where meeting.id = p_session_id
    and meeting.ended_at is null
    and channel.channel_type in ('voice','stage')
    and not channel.is_archived
  limit 1;

  if v_channel_id is null then
    raise exception 'Meeting session is no longer active' using errcode = 'P0002';
  end if;

  select coalesce(array_agg(recent.body order by recent.created_at asc), array[]::text[])
    into v_recent_bodies
  from (
    select message.body, message.created_at
    from public.community_meeting_messages message
    where message.session_id = p_session_id
      and message.channel_id = v_channel_id
      and message.author_id = p_user_id
      and message.created_at >= clock_timestamp() - interval '2 minutes'
    order by message.created_at desc, message.id desc
    limit 10
  ) recent;

  select exists (
    select 1
    from public.community_member_roles member_role
    where member_role.user_id = p_user_id
      and member_role.role_key in ('fundador','administrador','moderador','profesor','docente')
  ) into v_is_staff;

  -- KÉRUV: adult links and explicit requests are blocked in every channel.
  if private.keruv_text_has_adult_link(p_body) then
    v_category := 'sexual_harassment';
    v_label := 'Enlace a un sitio pornográfico o para adultos';
  elsif private.keruv_text_has_explicit_adult_request(p_body) then
    v_category := 'sexual_harassment';
    v_label := 'Solicitud explícita de contenido pornográfico o imágenes íntimas';
  end if;

  -- KÉRUV: multilingual profanity uses the same recent-author context window
  -- as the regular channel guard, adapted to the meeting's private message table.
  if v_category is null then
    select concat_ws(' ',
      coalesce((
        select string_agg(recent.body, ' ' order by recent.created_at asc)
        from (
          select message.body, message.created_at
          from public.community_meeting_messages message
          where message.session_id = p_session_id
            and message.channel_id = v_channel_id
            and message.author_id = p_user_id
            and message.created_at >= clock_timestamp() - interval '35 seconds'
          order by message.created_at desc, message.id desc
          limit 10
        ) recent
      ), ''),
      coalesce((
        select string_agg(blocked.normalized_body, ' ' order by blocked.created_at asc)
        from private.community_keruv_blocked_message_context blocked
        where blocked.author_id = p_user_id
          and blocked.channel_id = v_channel_id
          and blocked.created_at >= clock_timestamp() - interval '35 seconds'
      ), ''),
      p_body
    ) into v_context;

    if private.keruv_text_has_multilingual_vulgarity(v_context) then
      v_category := 'vulgarity';
      v_label := 'Grosería, insulto o doble sentido ofensivo';
    end if;
  end if;

  -- KÉRUV: preserve the normal-channel staff exception for mass mentions.
  if v_category is null and not v_is_staff then
    select count(distinct mention[1])::integer
      into v_unique_mentions
    from regexp_matches(
      coalesce(p_body, ''),
      '@\{([0-9a-f-]{36})\|[^}]{1,80}\}',
      'gi'
    ) as mention;
    if v_unique_mentions > 5 then
      v_category := 'personal_attack';
      v_label := 'Mención masiva no autorizada';
    end if;
  end if;

  -- KÉRUV: do not allow suspicious redirectors, public URLs or email addresses
  -- to bypass the normal community channel link policy inside a meeting.
  if v_category is null and private.keruv_text_has_suspicious_link(p_body) then
    v_category := 'link_sharing';
    v_label := 'Enlace sospechoso o acortado';
  elsif v_category is null and private.keruv_text_has_external_link(p_body) then
    v_category := 'link_sharing';
    v_label := 'Enlace externo no permitido';
  end if;

  -- KÉRUV: duplicate submissions are treated as repeated disruptive content.
  v_normalized := private.keruv_normalize_chat_content(p_body);
  if v_category is null
     and char_length(v_normalized) >= 12
     and exists (
       select 1
       from public.community_meeting_messages previous_message
       where previous_message.author_id = p_user_id
         and previous_message.session_id = p_session_id
         and previous_message.channel_id = v_channel_id
         and private.keruv_normalize_chat_content(previous_message.body) = v_normalized
         and previous_message.created_at > clock_timestamp() - interval '12 seconds'
     ) then
    v_category := 'personal_attack';
    v_label := 'Mensaje duplicado enviado repetidamente';
  end if;

  -- KÉRUV: mirror the existing repeated-fragment rule (three copies in a
  -- message of at least 36 characters).
  if v_category is null and char_length(coalesce(p_body, '')) >= 36 and exists (
    with fragments as (
      select private.keruv_normalize_chat_content(fragment) as fragment
      from regexp_split_to_table(coalesce(p_body, ''), E'[.!?;\\n\\r]+') as fragment
    )
    select 1 from fragments
    where char_length(fragment) between 12 and 180
    group by fragment
    having count(*) >= 3
  ) then
    v_category := 'personal_attack';
    v_label := 'Contenido repetido varias veces en un mismo mensaje';
  end if;

  -- KÉRUV: phone/contact data protection, using the same regional patterns
  -- as the normal community channel phone guard.
  if v_category is null then
    v_phone_text := lower(coalesce(p_body, ''));
    v_phone_text := replace(v_phone_text, chr(8203), '');
    v_phone_text := replace(v_phone_text, chr(8204), '');
    v_phone_text := replace(v_phone_text, chr(8205), '');
    v_phone_text := replace(v_phone_text, chr(8288), '');
    v_phone_text := replace(v_phone_text, chr(65279), '');
    v_phone_text := translate(v_phone_text, '０１２３４５６７８９', '0123456789');
    v_phone_text := translate(v_phone_text, '٠١٢٣٤٥٦٧٨٩', '0123456789');

    v_is_phone :=
      v_phone_text ~ '(^|[^0-9])(([+]|00)57[[:space:].()/-]*)?3([[:space:].()/-]*[0-9]){9}([^0-9]|$)'
      or v_phone_text ~ '(^|[^0-9])(([+]|00)57[[:space:].()/-]*)?60[1245678]([[:space:].()/-]*[0-9]){7}([^0-9]|$)'
      or v_phone_text ~ '(^|[^0-9])([+]|00)[0-9]{1,3}([[:space:].()/-]*[0-9]){7,14}([^0-9]|$)'
      or v_phone_text ~ '(^|[^0-9])[0-9]([[:space:].()/-]*[0-9]){9,14}([^0-9]|$)'
      or v_phone_text ~ '(whatsapp|wa\.me|wsp|telefono|tel[eé]fono|phone|celular|cel|llamame|llam[aá]me|contacto|numero|n[uú]mero|call me|text me)[^0-9]{0,20}[0-9]([[:space:].()/-]*[0-9]){6,8}([^0-9]|$)'
      or v_phone_text ~ '(^|[^0-9])[0-9]([[:space:].()/-]*[0-9]){6,8}[^[:alnum:]]{0,10}(whatsapp|wsp|telefono|tel[eé]fono|phone|celular|cel|contacto|numero|n[uú]mero)';

    if v_is_phone then
      v_category := 'private_information';
      v_label := 'Número de teléfono o dato de contacto privado';
    end if;
  end if;

  -- RAFAEL: contextual personal attacks, threats and channel-scoped sexual
  -- term rules, including the repeated-message burst cleanup.
  if v_category is null then
    select classification.category, classification.severity,
           classification.label, classification.cleanup_sexual_burst
      into v_category, v_severity, v_label, v_cleanup_sexual_burst
    from private.rafael_classify_community_meeting_message(
      p_body,
      coalesce(v_channel_slug in ('general','memes','noticias','logros','eventos','anuncios-de-clases'), false),
      v_recent_bodies
    ) classification
    limit 1;
  end if;

  if v_category is null then
    return jsonb_build_object('blocked', false);
  end if;

  if v_severity is null then
    v_severity := case when v_category = 'threat' then 'high' else 'moderate' end;
  end if;

  if v_cleanup_sexual_burst then
    -- Remove only the offending author's recent sexual messages in this
    -- meeting; unrelated chat messages are preserved.
    delete from public.community_meeting_messages candidate
    where candidate.session_id = p_session_id
      and candidate.channel_id = v_channel_id
      and candidate.author_id = p_user_id
      and candidate.created_at >= clock_timestamp() - interval '2 minutes'
      and lower(regexp_replace(
        translate(coalesce(candidate.body, ''), 'áéíóúüñ', 'aeiouun'),
        '[^a-z0-9]+', ' ', 'g'
      )) !~ '(^| )(clase|tarea|biologia|anatomia|salud|estudio|investigacion|examen|docente|profesor)( |$)'
      and exists (
        select 1
        from regexp_split_to_table(
          lower(regexp_replace(
            translate(coalesce(candidate.body, ''), 'áéíóúüñ', 'aeiouun'),
            '[^a-z0-9]+', ' ', 'g'
          )),
          '[[:space:]]+'
        ) as candidate_token(token)
        where candidate_token.token in (
          'sexo','sexual','pene','tetas','culo','culos','culero','culera','monda','mondas',
          'ano','verga','pija','chimba','panocha','panochas',
          'vagina','vaginas','vulva','vulvas','genitales','senos','nudes','pack',
          'desnudo','desnudos','porno','pornografia','anal','oral'
        )
      );
  end if;

  v_result := private.keruv_record_blocked_attempt(
    p_user_id,
    v_channel_id,
    p_message_id,
    case
      when v_category in ('threat','doxxing') then 'threat'
      when v_category in ('adult_content','sexual_harassment') then 'sexual_harassment'
      when v_category = 'dangerous_link' then 'link_sharing'
      when v_category = 'scam' then 'illegal_activity'
      else v_category
    end,
    coalesce(nullif(v_label, ''), 'Conducta contraria a las normas de PeakScore Community')
  );

  return jsonb_build_object(
    'blocked', true,
    'category', v_category,
    'severity', v_severity,
    'recorded', coalesce((v_result ->> 'recorded')::boolean, false),
    'warning_count', nullif(v_result ->> 'warning_count', '')::integer,
    'warning_limit', 3,
    'timeout_applied', coalesce((v_result ->> 'timeout_applied')::boolean, false),
    'duration_minutes', nullif(v_result ->> 'duration_minutes', '')::integer,
    'expires_at', v_result -> 'expires_at'
  );
end;
$function$;

revoke all on function public.moderate_community_meeting_message(uuid,uuid,uuid,text)
  from public, anon, authenticated;
grant execute on function public.moderate_community_meeting_message(uuid,uuid,uuid,text)
  to service_role;

comment on function public.moderate_community_meeting_message(uuid,uuid,uuid,text) is
  'Meeting chat pre-publication gate. Mirrors normal community KÉRUV/RAFAEL content, link, privacy, repetition, contextual and strike policies.';

commit;
