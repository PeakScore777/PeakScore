begin;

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
      select 1 from pg_catalog.pg_trigger trigger_row
      join pg_catalog.pg_class table_row on table_row.oid = trigger_row.tgrelid
      join pg_catalog.pg_namespace schema_row on schema_row.oid = table_row.relnamespace
      where schema_row.nspname = 'public' and table_row.relname = 'community_messages'
        and trigger_row.tgname = 'community_messages_rate_limit'
        and not trigger_row.tgisinternal and trigger_row.tgenabled <> 'D'
    ),
    'external_link_guard_active', position('keruv_text_has_external_link' in v_guard_definition) > 0,
    'suspicious_link_guard_active', position('keruv_text_has_suspicious_link' in v_guard_definition) > 0,
    'mass_mention_guard_active', position('v_unique_mentions' in v_guard_definition) > 0
      and position('KERUV_MASS_MENTION' in v_guard_definition) > 0,
    'duplicate_guard_active', position('v_duplicate_key' in v_guard_definition) > 0
      and position('12 seconds' in v_guard_definition) > 0,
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
    )
  );
end;
$function$;

revoke all on function public.get_keruv_security_status() from public, anon;
grant execute on function public.get_keruv_security_status() to authenticated;

comment on function public.get_keruv_security_status() is
  'Founder-only KÉRUV status. Each guard flag checks the active trigger or function definition, not merely the existence of a helper.';

commit;
;
