begin;

create or replace function private.keruv_extract_split_word_prefix(p_text text)
returns text
language plpgsql
immutable
set search_path = ''
as $function$
declare
  v_text text := private.keruv_normalize_vulgarity_text(p_text);
begin
  if v_text ~ '(^| )vibra$' then return 'vibra'; end if;
  if v_text ~ '(^| )ne$' then return 'ne'; end if;
  if v_text ~ '(^| )no$' then return 'no'; end if;
  if v_text ~ '(^| )set$' then return 'set'; end if;
  if v_text ~ '(^| )cho$' then return 'cho'; end if;
  if v_text ~ '(^| )compa$' then return 'compa'; end if;
  if v_text ~ '(^| )lo co$' then return 'lo co'; end if;
  return null;
end;
$function$;

revoke all on function private.keruv_extract_split_word_prefix(text)
  from public, anon, authenticated, service_role;


create or replace function private.keruv_text_has_recent_multilingual_vulgarity(
  p_author_id uuid,
  p_channel_id uuid,
  p_body text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_recent text := '';
  v_context text;
begin
  select coalesce(string_agg(recent.body, ' ' order by recent.created_at), '')
    into v_recent
  from (
    select recent_item.body, recent_item.created_at
    from (
      select candidate.body, candidate.created_at
      from public.community_messages candidate
      where candidate.author_id = p_author_id
        and candidate.channel_id = p_channel_id
        and candidate.created_at >= clock_timestamp() - interval '35 seconds'
      union all
      select blocked.normalized_body as body, blocked.created_at
      from private.community_keruv_blocked_message_context blocked
      where blocked.author_id = p_author_id
        and blocked.channel_id = p_channel_id
        and blocked.created_at >= clock_timestamp() - interval '35 seconds'
    ) recent_item
    order by recent_item.created_at desc
    limit 5
  ) recent;

  v_context := private.keruv_normalize_vulgarity_text(
    coalesce(v_recent, '') || ' ' || coalesce(p_body, '')
  );

  return private.keruv_text_has_multilingual_vulgarity(v_context);
end;
$function$;

revoke all on function private.keruv_text_has_recent_multilingual_vulgarity(uuid,uuid,text)
  from public, anon, authenticated;
grant execute on function private.keruv_text_has_recent_multilingual_vulgarity(uuid,uuid,text)
  to service_role;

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

comment on function private.keruv_extract_split_word_prefix(text) is
  'Returns only explicitly recognized incomplete wordplay prefixes; KÉRUV stores these short fragments, not full blocked messages, for 35-second evasion checks.';

commit;
;
