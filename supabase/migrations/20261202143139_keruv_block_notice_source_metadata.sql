begin;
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
        channel_id, bot_key, command_key, body, metadata
      ) values (
        new.channel_id,
        'keruv',
        'protection_adult_content',
        case when v_adult_link
          then 'KÉRUV bloqueó un enlace de contenido pornográfico o para adultos antes de publicarse.'
          else 'KÉRUV bloqueó una solicitud explícita de contenido pornográfico o imágenes íntimas antes de publicarse.'
        end,
        jsonb_build_object('source_message_id', new.id::text, 'target_user_id', new.author_id::text, 'category', 'sexual_harassment')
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
        channel_id, bot_key, command_key, body, metadata
      ) values (
        new.channel_id,
        'keruv',
        'protection_vulgarity',
        'KÉRUV bloqueó una grosería, insulto o juego de palabras ofensivo. Mantén un lenguaje respetuoso en todos los idiomas.',
        jsonb_build_object('source_message_id', new.id::text, 'target_user_id', new.author_id::text, 'category', 'vulgarity')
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
commit;;
