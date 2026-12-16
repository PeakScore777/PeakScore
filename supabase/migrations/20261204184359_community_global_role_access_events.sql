-- Notify each affected member when their global Community role set changes.
-- The event table is already private, self-readable and published to Realtime.
-- This is a client refresh signal; it does not forcibly close hostile sockets.

begin;

alter table public.community_access_status_events
  add column if not exists change_type text not null default 'restriction';

do $constraint$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.community_access_status_events'::regclass
      and conname = 'community_access_status_events_change_type_check'
  ) then
    alter table public.community_access_status_events
      add constraint community_access_status_events_change_type_check
      check (change_type in ('restriction', 'role'));
  end if;
end
$constraint$;

create or replace function private.publish_community_global_role_access_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if tg_op = 'DELETE' then
    insert into public.community_access_status_events (user_id, change_type)
    values (old.user_id, 'role');
    return old;
  end if;

  if tg_op = 'UPDATE' then
    if old.user_id is not distinct from new.user_id
       and old.role_key is not distinct from new.role_key then
      return new;
    end if;

    if old.user_id is distinct from new.user_id then
      insert into public.community_access_status_events (user_id, change_type)
      values (old.user_id, 'role');
    end if;
  end if;

  insert into public.community_access_status_events (user_id, change_type)
  values (new.user_id, 'role');
  return new;
end;
$function$;

revoke all on function private.publish_community_global_role_access_event()
  from public, anon, authenticated;

drop trigger if exists community_global_role_access_event on public.community_member_roles;
create trigger community_global_role_access_event
  after insert or update or delete on public.community_member_roles
  for each row execute function private.publish_community_global_role_access_event();

comment on function private.publish_community_global_role_access_event() is
  'Emits a self-only Realtime access event after global Community role assignment changes; client refresh only, not server-side socket revocation.';

commit;
;
