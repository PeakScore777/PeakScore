-- Keep private Presence working only for current global Community members.
-- Notify a member's active client when membership or role changes can invalidate
-- an already-open PreICFES channel subscription.

begin;

drop policy if exists community_presence_read_global_members on realtime.messages;
create policy community_presence_read_global_members
  on realtime.messages
  for select
  to authenticated
  using (
    extension = 'presence'
    and (select realtime.topic()) = 'community-presence'
    and private.is_community_enabled()
    and private.has_space_permission(
      '00000000-0000-4000-8000-000000000001'::uuid,
      'view_channels'
    )
  );

drop policy if exists community_presence_write_global_members on realtime.messages;
create policy community_presence_write_global_members
  on realtime.messages
  for insert
  to authenticated
  with check (
    extension = 'presence'
    and (select realtime.topic()) = 'community-presence'
    and private.is_community_enabled()
    and private.has_space_permission(
      '00000000-0000-4000-8000-000000000001'::uuid,
      'view_channels'
    )
  );

comment on policy community_presence_read_global_members on realtime.messages is
  'Only authenticated members with current global view_channels access may read the global Community Presence topic.';
comment on policy community_presence_write_global_members on realtime.messages is
  'Only authenticated members with current global view_channels access may publish to the global Community Presence topic.';

alter table public.community_space_access_events
  add column if not exists change_type text not null default 'restriction';

do $constraint$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.community_space_access_events'::regclass
      and conname = 'community_space_access_events_change_type_check'
  ) then
    alter table public.community_space_access_events
      add constraint community_space_access_events_change_type_check
      check (change_type in ('restriction','membership','role'));
  end if;
end
$constraint$;

create or replace function private.publish_community_space_membership_access_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if tg_op = 'DELETE' then
    insert into public.community_space_access_events (user_id, space_id, change_type)
    values (old.user_id, old.space_id, 'membership');
    return old;
  end if;

  if tg_op = 'UPDATE' then
    if old.user_id is not distinct from new.user_id
       and old.space_id is not distinct from new.space_id
       and old.invited_by is not distinct from new.invited_by then
      return new;
    end if;
    if old.user_id is distinct from new.user_id
       or old.space_id is distinct from new.space_id then
      insert into public.community_space_access_events (user_id, space_id, change_type)
      values (old.user_id, old.space_id, 'membership');
    end if;
  end if;

  insert into public.community_space_access_events (user_id, space_id, change_type)
  values (new.user_id, new.space_id, 'membership');
  return new;
end;
$function$;

revoke all on function private.publish_community_space_membership_access_event() from public, anon, authenticated;
drop trigger if exists community_space_membership_access_event on public.community_space_members;
create trigger community_space_membership_access_event
  after insert or update or delete on public.community_space_members
  for each row execute function private.publish_community_space_membership_access_event();

create or replace function private.publish_community_space_role_access_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if tg_op = 'DELETE' then
    insert into public.community_space_access_events (user_id, space_id, change_type)
    values (old.user_id, old.space_id, 'role');
    return old;
  end if;

  if tg_op = 'UPDATE' then
    if old.user_id is not distinct from new.user_id
       and old.space_id is not distinct from new.space_id
       and old.role_key is not distinct from new.role_key then
      return new;
    end if;
    if old.user_id is distinct from new.user_id
       or old.space_id is distinct from new.space_id then
      insert into public.community_space_access_events (user_id, space_id, change_type)
      values (old.user_id, old.space_id, 'role');
    end if;
  end if;

  insert into public.community_space_access_events (user_id, space_id, change_type)
  values (new.user_id, new.space_id, 'role');
  return new;
end;
$function$;

revoke all on function private.publish_community_space_role_access_event() from public, anon, authenticated;
drop trigger if exists community_space_role_access_event on public.community_space_member_roles;
create trigger community_space_role_access_event
  after insert or update or delete on public.community_space_member_roles
  for each row execute function private.publish_community_space_role_access_event();

commit;;
