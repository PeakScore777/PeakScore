begin;

create or replace function private.keruv_text_has_external_link(p_text text)
returns boolean
language plpgsql
immutable
set search_path = ''
as $function$
declare
  v_text text := private.keruv_normalize_url_scan_text(p_text);
begin
  v_text := replace(v_text, 'hxxp', 'http');
  v_text := replace(v_text, '[.]', '.');
  v_text := replace(v_text, '(.)', '.');

  return
    -- Explicit URL schemes, including messaging, contact and application links.
    v_text ~ '((https?|ftp|mailto|tel|tg|discord|whatsapp|signal|steam|intent):[/\\]{0,2}|www\.)'
    -- Any public hostname/TLD, not only a hand-maintained list of extensions.
    or v_text ~ '(^|[^a-z0-9_-])([a-z0-9-]+\.)+[a-z]{2,63}([/:?#,;!)]|$)'
    -- IP-address links and common private-contact addresses.
    or v_text ~ '(^|[^0-9])([0-9]{1,3}\.){3}[0-9]{1,3}(:[0-9]{1,5})?([/:?#]|$)'
    or v_text ~ '(^|[^a-z0-9._%+-])[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,63}([^a-z]|$)'
    -- Popular invite/messaging short domains without a scheme.
    or v_text ~ '(discord\.gg/|t\.me/|wa\.me/|chat\.whatsapp\.com/|bit\.ly/|tinyurl\.com/|t\.co/|cutt\.ly/|is\.gd/|rebrand\.ly/|lnkd\.in/|rb\.gy/|shorturl\.at/|ow\.ly/|buff\.ly/)';
end;
$function$;

revoke all on function private.keruv_text_has_external_link(text)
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

  if private.keruv_text_has_external_link(coalesce(new.body, '') || ' ' || coalesce(new.attachment_alt, '')) then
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
create or replace function private.keruv_guard_phone_number()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_text text := lower(coalesce(new.body, '') || ' ' || coalesce(new.attachment_alt, ''));
begin
  v_text := replace(v_text, chr(8203), '');
  v_text := replace(v_text, chr(8204), '');
  v_text := replace(v_text, chr(8205), '');
  v_text := replace(v_text, chr(8288), '');
  v_text := replace(v_text, chr(65279), '');
  v_text := translate(v_text, '０１２３４５６７８９', '0123456789');
  v_text := translate(v_text, '٠١٢٣٤٥٦٧٨٩', '0123456789');

  -- Colombian mobile and fixed lines, including optional +57 / 0057.
  if v_text ~ '(^|[^0-9])(([+]|00)57[[:space:].()/-]*)?3([[:space:].()/-]*[0-9]){9}([^0-9]|$)'
     or v_text ~ '(^|[^0-9])(([+]|00)57[[:space:].()/-]*)?60[1245678]([[:space:].()/-]*[0-9]){7}([^0-9]|$)' then
    raise exception using errcode = 'P0001', message = 'KERUV_PHONE_NUMBER';
  end if;

  -- International numbers with country prefix.
  if v_text ~ '(^|[^0-9])([+]|00)[0-9]{1,3}([[:space:].()/-]*[0-9]){7,14}([^0-9]|$)' then
    raise exception using errcode = 'P0001', message = 'KERUV_PHONE_NUMBER';
  end if;

  -- Unprefixed 10-15 digit phone numbers from any country, including
  -- spaces, dots, parentheses and hyphens. Years and short numeric answers
  -- are intentionally not treated as contact numbers.
  if v_text ~ '(^|[^0-9])[0-9]([[:space:].()/-]*[0-9]){9,14}([^0-9]|$)' then
    raise exception using errcode = 'P0001', message = 'KERUV_PHONE_NUMBER';
  end if;

  -- Shorter local numbers are blocked when the message identifies them as
  -- contact details (WhatsApp, phone, cellphone, call/text, contact, etc.).
  if v_text ~ '(whatsapp|wa\.me|wsp|telefono|tel[eé]fono|phone|celular|cel|llamame|llam[aá]me|contacto|numero|n[uú]mero|call me|text me)[^0-9]{0,20}[0-9]([[:space:].()/-]*[0-9]){6,8}([^0-9]|$)'
     or v_text ~ '(^|[^0-9])[0-9]([[:space:].()/-]*[0-9]){6,8}[^[:alnum:]]{0,10}(whatsapp|wsp|telefono|tel[eé]fono|phone|celular|cel|contacto|numero|n[uú]mero)' then
    raise exception using errcode = 'P0001', message = 'KERUV_PHONE_NUMBER';
  end if;

  return new;
end;
$function$;

revoke all on function private.keruv_guard_phone_number()
  from public, anon, authenticated, service_role;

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
    'adult_content_guard_active', position('keruv_text_has_adult_link' in v_guard_definition) > 0
      and position('KERUV_ADULT_CONTENT' in v_guard_definition) > 0,
    'gemini_budget_guard_installed', to_regprocedure('public.consume_keruv_gemini_budget()') is not null,
    'external_link_guard_active', position('keruv_text_has_external_link' in v_guard_definition) > 0,
    'external_links_blocked_for_all_roles', position('if private.keruv_text_has_external_link(coalesce(new.body' in v_guard_definition) > 0
      and position('if not v_is_staff and private.keruv_text_has_external_link' in v_guard_definition) = 0,
    'attachment_alt_link_guard_active', position('coalesce(new.attachment_alt' in v_guard_definition) > 0,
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
$function$
;

comment on function private.keruv_text_has_external_link(text) is
  'Detects any external URL, domain, IP, messaging invite, application URL or email address for KÉRUV chat link policy.';
comment on function private.keruv_guard_phone_number() is
  'Blocks Colombian, international and unprefixed 10-15 digit phone numbers in message body or attachment alt text, plus shorter numbers explicitly identified as contact details.';

commit;
;
