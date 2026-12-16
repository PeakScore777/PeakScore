begin;

create or replace function private.keruv_text_has_explicit_adult_request(p_text text)
returns boolean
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
  v_text := translate(v_text, '．｡。', '...');
  v_text := regexp_replace(v_text, '[^a-z0-9]+', ' ', 'g');
  v_text := btrim(regexp_replace(v_text, '[[:space:]]+', ' ', 'g'));

  return v_text ~
    '(^| )(envien|manden|pasen|compartan|suban|quiero|muestren|pongan|envia|mandame|pasa|pasame|comparte)( [a-z0-9]+){0,3} (porno|pornografia|nudes?|packs?|desnudos?|fotos? intimas?)( |$)';
end;
$function$;

revoke all on function private.keruv_text_has_explicit_adult_request(text)
  from public, anon, authenticated, service_role;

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
  v_unique_mentions integer := 0;
begin
  if v_actor is null or new.author_id is distinct from v_actor then
    raise exception using errcode = '42501', message = 'KERUV_INVALID_AUTHOR';
  end if;

  if char_length(coalesce(new.body, '')) > 2000 then
    raise exception using errcode = '22023', message = 'El mensaje supera los 2.000 caracteres.';
  end if;

  -- Block adult sites and explicit requests for intimate/pornographic content
  -- for every role, including Founder, before the staff link exception.
  if private.keruv_text_has_adult_link(new.body) then
    raise exception using errcode = 'P0001', message = 'KERUV_ADULT_CONTENT';
  end if;

  if private.keruv_text_has_explicit_adult_request(new.body) then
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
        'KÉRUV bloqueó una solicitud explícita de contenido pornográfico o imágenes íntimas antes de publicarse.'
      );
    end if;

    -- Suppress the user's row instead of raising: the KÉRUV notice above
    -- commits normally, while the attempted message never enters the timeline.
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

commit;
;
