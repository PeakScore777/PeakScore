-- KÉRUV message hardening + Discord-style bot message stream.
-- Repeated sentence floods are rejected in PostgreSQL, including when a user
-- packs the same sentence several times into one otherwise valid message.
-- Bot outputs live in a separate table: no fake auth.users/profiles records and
-- no ability for authenticated clients to impersonate a bot.

begin;

create or replace function private.keruv_guard_repeated_content()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_body text := lower(coalesce(new.body, ''));
  v_has_repeated_fragment boolean := false;
begin
  if char_length(v_body) < 48 then
    return new;
  end if;

  v_body := replace(v_body, chr(8203), '');
  v_body := replace(v_body, chr(8204), '');
  v_body := replace(v_body, chr(8205), '');
  v_body := replace(v_body, chr(8288), '');
  v_body := replace(v_body, chr(65279), '');
  v_body := regexp_replace(v_body, '[[:space:]]+', ' ', 'g');

  with fragments as (
    select btrim(regexp_replace(fragment, '[[:space:]]+', ' ', 'g')) as fragment
    from regexp_split_to_table(v_body, E'[.!?;\\n\\r]+') as fragment
  ),
  repeated as (
    select fragment
    from fragments
    where char_length(fragment) between 12 and 180
    group by fragment
    having count(*) >= 3
  )
  select exists (select 1 from repeated)
    into v_has_repeated_fragment;

  if v_has_repeated_fragment then
    raise exception using
      errcode = 'P0001',
      message = 'KERUV_REPEATED_CONTENT';
  end if;

  return new;
end;
$function$;

revoke all on function private.keruv_guard_repeated_content()
  from public, anon, authenticated, service_role;

drop trigger if exists community_messages_keruv_repeated_content on public.community_messages;
create trigger community_messages_keruv_repeated_content
before insert or update of body
on public.community_messages
for each row
execute function private.keruv_guard_repeated_content();

comment on function private.keruv_guard_repeated_content() is
  'KÉRUV blocks repeated 12-180 character sentence fragments appearing three or more times in a single message.';

create table if not exists public.community_bot_messages (
  id uuid primary key default gen_random_uuid(),
  channel_id uuid not null references public.community_channels(id) on delete cascade,
  bot_key text not null check (bot_key in ('keruv')),
  command_key text,
  body text not null,
  created_at timestamptz not null default clock_timestamp(),
  constraint community_bot_messages_body_length
    check (char_length(btrim(body)) between 1 and 2000),
  constraint community_bot_messages_command_key_length
    check (command_key is null or char_length(command_key) between 1 and 40)
);

create index if not exists community_bot_messages_channel_created_idx
  on public.community_bot_messages (channel_id, created_at desc, id desc);

alter table public.community_bot_messages enable row level security;
revoke all on public.community_bot_messages from public, anon, authenticated;
grant select on public.community_bot_messages to authenticated;
grant insert, select on public.community_bot_messages to service_role;

drop policy if exists community_bot_messages_read_scoped on public.community_bot_messages;
create policy community_bot_messages_read_scoped
  on public.community_bot_messages
  for select to authenticated
  using (
    private.is_community_enabled()
    and not private.is_community_kicked()
    and exists (
      select 1
      from public.community_channels channel
      where channel.id = community_bot_messages.channel_id
        and channel.is_archived = false
        and (
          channel.is_private = false
          or private.is_community_founder()
          or exists (
            select 1
            from public.community_member_roles member_role
            where member_role.user_id = auth.uid()
              and member_role.role_key in ('administrador', 'moderador', 'profesor', 'docente')
          )
        )
    )
  );

do $publication$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'community_bot_messages'
  ) then
    alter publication supabase_realtime add table public.community_bot_messages;
  end if;
end
$publication$;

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
      where schema_row.nspname = 'public'
        and table_row.relname = 'community_messages'
        and trigger_row.tgname = 'community_messages_rate_limit'
        and not trigger_row.tgisinternal
        and trigger_row.tgenabled <> 'D'
    ),
    'external_link_guard_active', exists (
      select 1 from pg_catalog.pg_trigger trigger_row
      join pg_catalog.pg_class table_row on table_row.oid = trigger_row.tgrelid
      join pg_catalog.pg_namespace schema_row on schema_row.oid = table_row.relnamespace
      where schema_row.nspname = 'public'
        and table_row.relname = 'community_messages'
        and trigger_row.tgname = 'community_messages_keruv_guard'
        and not trigger_row.tgisinternal
        and trigger_row.tgenabled <> 'D'
    ),
    'duplicate_guard_active', exists (
      select 1 from pg_catalog.pg_trigger trigger_row
      join pg_catalog.pg_class table_row on table_row.oid = trigger_row.tgrelid
      join pg_catalog.pg_namespace schema_row on schema_row.oid = table_row.relnamespace
      where schema_row.nspname = 'public'
        and table_row.relname = 'community_messages'
        and trigger_row.tgname = 'community_messages_keruv_guard'
        and not trigger_row.tgisinternal
        and trigger_row.tgenabled <> 'D'
    ),
    'repeated_content_guard_active', exists (
      select 1 from pg_catalog.pg_trigger trigger_row
      join pg_catalog.pg_class table_row on table_row.oid = trigger_row.tgrelid
      join pg_catalog.pg_namespace schema_row on schema_row.oid = table_row.relnamespace
      where schema_row.nspname = 'public'
        and table_row.relname = 'community_messages'
        and trigger_row.tgname = 'community_messages_keruv_repeated_content'
        and not trigger_row.tgisinternal
        and trigger_row.tgenabled <> 'D'
    )
  );
end;
$function$;

revoke all on function public.get_keruv_security_status() from public, anon;
grant execute on function public.get_keruv_security_status() to authenticated;

commit;
;
