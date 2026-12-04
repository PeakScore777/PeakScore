-- Private Realtime invalidation for PreICFES space restrictions and membership changes.
-- This event contains identifiers/version only; actor, reason and other evidence stay private.

begin;

create table if not exists public.community_space_access_events (
  user_id uuid not null references public.profiles(id) on delete cascade,
  space_id uuid not null references public.community_spaces(id) on delete cascade,
  event_version bigint not null default 1 check (event_version >= 1),
  changed_at timestamptz not null default clock_timestamp(),
  primary key (user_id, space_id)
);

alter table public.community_space_access_events enable row level security;
revoke all on public.community_space_access_events from public, anon, authenticated, service_role;
grant select on public.community_space_access_events to authenticated;

drop policy if exists community_space_access_events_read_self on public.community_space_access_events;
create policy community_space_access_events_read_self
  on public.community_space_access_events
  for select to authenticated
  using (user_id = (select auth.uid()));

create or replace function private.record_community_space_access_event(p_user_id uuid, p_space_id uuid)
returns void
language sql
security definer
set search_path = ''
as $function$
  insert into public.community_space_access_events(user_id, space_id, event_version, changed_at)
  values (p_user_id, p_space_id, 1, clock_timestamp())
  on conflict (user_id, space_id) do update
    set event_version = public.community_space_access_events.event_version + 1,
        changed_at = excluded.changed_at;
$function$;

revoke all on function private.record_community_space_access_event(uuid, uuid)
  from public, anon, authenticated, service_role;

create or replace function private.publish_community_space_restriction_access_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  perform private.record_community_space_access_event(new.user_id, new.space_id);
  return new;
end;
$function$;

revoke all on function private.publish_community_space_restriction_access_event()
  from public, anon, authenticated, service_role;

drop trigger if exists community_space_restriction_access_event on private.community_space_restrictions;
create trigger community_space_restriction_access_event
after insert or update of restriction_type, revoked_at, expires_at, issued_at
on private.community_space_restrictions
for each row
execute function private.publish_community_space_restriction_access_event();

create or replace function private.publish_community_space_membership_access_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if tg_op = 'DELETE' then
    perform private.record_community_space_access_event(old.user_id, old.space_id);
    return old;
  end if;
  perform private.record_community_space_access_event(new.user_id, new.space_id);
  return new;
end;
$function$;

revoke all on function private.publish_community_space_membership_access_event()
  from public, anon, authenticated, service_role;

drop trigger if exists community_space_membership_access_event on public.community_space_members;
create trigger community_space_membership_access_event
after insert or delete on public.community_space_members
for each row
execute function private.publish_community_space_membership_access_event();

create or replace function private.publish_community_space_role_access_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if tg_op = 'INSERT' then
    perform private.record_community_space_access_event(new.user_id, new.space_id);
    return new;
  elsif tg_op = 'UPDATE' then
    if (old.user_id, old.space_id) is distinct from (new.user_id, new.space_id) then
      perform private.record_community_space_access_event(old.user_id, old.space_id);
    end if;
    perform private.record_community_space_access_event(new.user_id, new.space_id);
    return new;
  else
    perform private.record_community_space_access_event(old.user_id, old.space_id);
    return old;
  end if;
end;
$function$;

revoke all on function private.publish_community_space_role_access_event()
  from public, anon, authenticated, service_role;

drop trigger if exists community_space_role_access_event on public.community_space_member_roles;
create trigger community_space_role_access_event
after insert or update of user_id, space_id, role_key or delete
on public.community_space_member_roles
for each row
execute function private.publish_community_space_role_access_event();

create or replace function public.get_my_community_space_access_status(p_space_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_restriction record;
  v_accessible boolean;
  v_timed_out boolean;
begin
  if auth.uid() is null or p_space_id is null then
    raise exception 'Invalid space access status request' using errcode = '22023';
  end if;

  v_accessible := private.can_access_community_space(p_space_id);
  v_timed_out := private.is_space_timed_out(p_space_id);

  select restriction.restriction_type, restriction.reason, restriction.issued_at, restriction.expires_at
    into v_restriction
  from private.community_space_restrictions restriction
  where restriction.space_id = p_space_id
    and restriction.user_id = auth.uid()
    and restriction.revoked_at is null
    and (restriction.restriction_type = 'kick'
      or (restriction.restriction_type = 'timeout' and restriction.expires_at > clock_timestamp()))
  limit 1;

  return jsonb_build_object(
    'accessible', v_accessible,
    'blocked', not v_accessible,
    'timed_out', v_timed_out,
    'restriction_type', case when found then v_restriction.restriction_type else null end,
    'reason', case when found then v_restriction.reason else null end,
    'issued_at', case when found then v_restriction.issued_at else null end,
    'expires_at', case when found then v_restriction.expires_at else null end
  );
end;
$function$;

revoke all on function public.get_my_community_space_access_status(uuid) from public, anon;
grant execute on function public.get_my_community_space_access_status(uuid) to authenticated;

do $publication$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'community_space_access_events'
  ) then
    alter publication supabase_realtime add table public.community_space_access_events;
  end if;
end
$publication$;

commit;
