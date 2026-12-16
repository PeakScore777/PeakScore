-- Notify connected clients when the visible community roster changes,
-- without exposing the moderated member, actor, or reason in Realtime payloads.

begin;

create table if not exists public.community_roster_events (
  id uuid primary key default gen_random_uuid(),
  event_key text not null default 'directory_changed'
    check (event_key = 'directory_changed'),
  created_at timestamptz not null default clock_timestamp()
);

alter table public.community_roster_events enable row level security;
revoke all on public.community_roster_events from public, anon, authenticated;
grant select on public.community_roster_events to authenticated;

drop policy if exists community_roster_events_read_active_members
  on public.community_roster_events;
create policy community_roster_events_read_active_members
  on public.community_roster_events
  for select
  to authenticated
  using (
    private.is_community_enabled()
    and not private.is_community_kicked()
  );

create or replace function private.publish_community_member_roster_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_changed boolean := false;
begin
  if tg_op = 'INSERT' then
    v_changed := new.restriction_type in ('ban','kick') and new.revoked_at is null;
  elsif tg_op = 'UPDATE' then
    v_changed := (
      old.restriction_type in ('ban','kick')
      and old.revoked_at is null
      and new.revoked_at is not null
    ) or (
      new.restriction_type in ('ban','kick')
      and new.revoked_at is null
      and (
        old.restriction_type is distinct from new.restriction_type
        or old.revoked_at is distinct from new.revoked_at
      )
    );
  end if;

  if v_changed then
    insert into public.community_roster_events(event_key)
    values ('directory_changed');
  end if;

  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$function$;

revoke all on function private.publish_community_member_roster_event()
  from public, anon, authenticated, service_role;

drop trigger if exists community_member_restrictions_roster_event
  on private.community_member_restrictions;
create trigger community_member_restrictions_roster_event
after insert or update of restriction_type, revoked_at
on private.community_member_restrictions
for each row
execute function private.publish_community_member_roster_event();

do $publication$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname='supabase_realtime'
      and schemaname='public'
      and tablename='community_roster_events'
  ) then
    alter publication supabase_realtime add table public.community_roster_events;
  end if;
end
$publication$;

commit;
;
