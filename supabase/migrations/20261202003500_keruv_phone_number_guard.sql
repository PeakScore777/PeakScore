begin;

-- KÉRUV prevents private contact numbers from being posted in message text
-- or image alt text. The trigger runs on INSERT and UPDATE, so edits cannot
-- bypass the same rule. It intentionally applies to every community role.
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

  -- Colombian mobile numbers: 10 digits beginning with 3, including
  -- common spacing, punctuation and optional +57 / 0057 prefix.
  if v_text ~ '(^|[^0-9])((\+|00)57[[:space:].()/-]*)?3([[:space:].()/-]*[0-9]){9}([^0-9]|$)'
     or v_text ~ '(^|[^0-9])((\+|00)57[[:space:].()/-]*)?60[1245678]([[:space:].()/-]*[0-9]){7}([^0-9]|$)' then
    raise exception using
      errcode = 'P0001',
      message = 'KERUV_PHONE_NUMBER';
  end if;

  -- International numbers: require an explicit + or 00 country prefix and
  -- 8-13 national digits. Short codes and ordinary 6-7 digit math values pass.
  if v_text ~ '(^|[^0-9])(\+|00)[0-9]{1,3}([[:space:].()/-]*[0-9]){8,13}([^0-9]|$)' then
    raise exception using
      errcode = 'P0001',
      message = 'KERUV_PHONE_NUMBER';
  end if;

  return new;
end;
$function$;

revoke all on function private.keruv_guard_phone_number()
  from public, anon, authenticated, service_role;

drop trigger if exists community_messages_keruv_phone_guard on public.community_messages;
create trigger community_messages_keruv_phone_guard
before insert or update of body, attachment_alt
on public.community_messages
for each row
execute function private.keruv_guard_phone_number();

comment on function private.keruv_guard_phone_number() is
  'KÉRUV blocks Colombian mobile and explicitly country-prefixed international phone numbers in community message bodies and image alt text, including edits.';

create or replace function public.get_keruv_security_status()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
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

revoke all on function public.get_keruv_security_status() from public, anon;
grant execute on function public.get_keruv_security_status() to authenticated;

comment on function public.get_keruv_security_status() is
  'Founder-only KÉRUV status. Each guard flag checks the active trigger or function definition, including the phone-number guard.';

commit;
