-- PeakScore Sentinel: notify only the affected member when their community
-- access restriction changes. This avoids polling and exposes no actor, reason,
-- IP address, email, or details to other members.

begin;

create table if not exists public.community_access_status_events (
  user_id uuid primary key references auth.users(id) on delete cascade,
  event_version bigint not null default 1 check (event_version >= 1),
  changed_at timestamptz not null default clock_timestamp()
);

alter table public.community_access_status_events enable row level security;
revoke all on public.community_access_status_events from public, anon, authenticated;
grant select on public.community_access_status_events to authenticated;

drop policy if exists community_access_status_events_read_self
  on public.community_access_status_events;
create policy community_access_status_events_read_self
  on public.community_access_status_events
  for select
  to authenticated
  using (user_id = (select auth.uid()));

create or replace function private.publish_community_access_status_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  insert into public.community_access_status_events(user_id, event_version, changed_at)
  values (new.user_id, 1, clock_timestamp())
  on conflict (user_id) do update
    set event_version = public.community_access_status_events.event_version + 1,
        changed_at = excluded.changed_at;
  return new;
end;
$function$;

revoke all on function private.publish_community_access_status_event()
  from public, anon, authenticated, service_role;

drop trigger if exists community_member_access_status_event
  on private.community_member_restrictions;
create trigger community_member_access_status_event
after insert or update of restriction_type, revoked_at, expires_at, issued_at
on private.community_member_restrictions
for each row
execute function private.publish_community_access_status_event();

do $publication$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'community_access_status_events'
  ) then
    alter publication supabase_realtime add table public.community_access_status_events;
  end if;
end
$publication$;

commit;
