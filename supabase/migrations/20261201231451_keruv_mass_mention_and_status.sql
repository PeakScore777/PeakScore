begin;

-- KÉRUV: cap unique direct member mentions per message to reduce ping raids.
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
      '@\{([0-9a-f-]{36})\|[^}]{1,80}\}',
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
    'suspicious_link_guard_active', exists (
      select 1 from pg_catalog.pg_proc proc
      join pg_catalog.pg_namespace schema_row on schema_row.oid = proc.pronamespace
      where schema_row.nspname = 'private'
        and proc.proname = 'keruv_text_has_suspicious_link'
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
    ),
    'mass_mention_guard_active', exists (
      select 1 from pg_catalog.pg_proc proc
      join pg_catalog.pg_namespace schema_row on schema_row.oid = proc.pronamespace
      where schema_row.nspname = 'private'
        and proc.proname = 'keruv_guard_community_message'
    )
  );
end;
$function$;

revoke all on function private.keruv_guard_community_message() from public, anon, authenticated, service_role;
revoke all on function public.get_keruv_security_status() from public, anon;
grant execute on function public.get_keruv_security_status() to authenticated;

comment on function private.keruv_guard_community_message() is
  'KÉRUV blocks external/suspicious links, >5 distinct direct mentions for regular members, and normalized same-channel duplicate posts within 12 seconds.';

commit;
;
