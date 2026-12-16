-- Restore the per-user access event streams already consumed by the Community client.
-- The payloads contain only IDs and timestamps; RLS exposes each row only to its owner.

begin;

create table if not exists public.community_access_status_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default clock_timestamp()
);
create index if not exists community_access_status_events_user_created_idx
  on public.community_access_status_events (user_id, created_at desc);
alter table public.community_access_status_events enable row level security;
revoke all on table public.community_access_status_events from public, anon, authenticated;
grant select on table public.community_access_status_events to authenticated;
drop policy if exists community_access_status_events_read_own on public.community_access_status_events;
create policy community_access_status_events_read_own
  on public.community_access_status_events
  for select
  to authenticated
  using (user_id = (select auth.uid()));

create table if not exists public.community_space_access_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  space_id uuid not null references public.community_spaces(id) on delete cascade,
  created_at timestamptz not null default clock_timestamp()
);
create index if not exists community_space_access_events_user_space_created_idx
  on public.community_space_access_events (user_id, space_id, created_at desc);
alter table public.community_space_access_events enable row level security;
revoke all on table public.community_space_access_events from public, anon, authenticated;
grant select on table public.community_space_access_events to authenticated;
drop policy if exists community_space_access_events_read_own on public.community_space_access_events;
create policy community_space_access_events_read_own
  on public.community_space_access_events
  for select
  to authenticated
  using (user_id = (select auth.uid()));

create or replace function public.get_my_community_space_access_status(p_space_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_space_type text;
  v_space_enabled boolean;
  v_accessible boolean;
  v_restriction record;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  if p_space_id is null then
    raise exception 'A PreICFES space is required' using errcode = '22023';
  end if;

  select space.space_type, space.is_enabled
    into v_space_type, v_space_enabled
  from public.community_spaces space
  where space.id = p_space_id;

  if not found or v_space_type is distinct from 'preicfes' then
    raise exception 'PreICFES space not found' using errcode = '22023';
  end if;

  v_accessible := v_space_enabled and private.can_access_community_space(p_space_id);

  select restriction.restriction_type, restriction.reason,
         restriction.issued_at, restriction.expires_at
    into v_restriction
  from private.community_space_restrictions restriction
  where restriction.space_id = p_space_id
    and restriction.user_id = v_user_id
    and restriction.revoked_at is null
    and (
      restriction.restriction_type = 'kick'
      or (restriction.restriction_type = 'timeout' and restriction.expires_at > clock_timestamp())
    )
  order by restriction.issued_at desc
  limit 1;

  if found then
    return jsonb_build_object(
      'accessible', v_accessible and v_restriction.restriction_type <> 'kick',
      'blocked', v_restriction.restriction_type = 'kick',
      'timed_out', v_restriction.restriction_type = 'timeout',
      'restriction_type', v_restriction.restriction_type,
      'reason', v_restriction.reason,
      'issued_at', v_restriction.issued_at,
      'expires_at', v_restriction.expires_at
    );
  end if;

  return jsonb_build_object(
    'accessible', coalesce(v_accessible, false),
    'blocked', false,
    'timed_out', false,
    'restriction_type', null,
    'reason', null,
    'issued_at', null,
    'expires_at', null
  );
end;
$function$;

revoke all on function public.get_my_community_space_access_status(uuid) from public, anon;
grant execute on function public.get_my_community_space_access_status(uuid) to authenticated;
comment on function public.get_my_community_space_access_status(uuid) is
  'Returns only the calling member access and active kick/timeout state for one PreICFES space.';

create or replace function private.publish_community_access_status_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if tg_op = 'DELETE' then
    insert into public.community_access_status_events (user_id)
    values (old.user_id);
    return old;
  end if;

  if tg_op = 'UPDATE' then
    if old.user_id is not distinct from new.user_id
       and old.restriction_type is not distinct from new.restriction_type
       and old.reason is not distinct from new.reason
       and old.expires_at is not distinct from new.expires_at
       and old.revoked_at is not distinct from new.revoked_at
       and old.revoked_by is not distinct from new.revoked_by then
      return new;
    end if;
    if old.user_id is distinct from new.user_id then
      insert into public.community_access_status_events (user_id)
      values (old.user_id);
    end if;
  end if;

  insert into public.community_access_status_events (user_id)
  values (new.user_id);
  return new;
end;
$function$;

revoke all on function private.publish_community_access_status_event() from public, anon, authenticated;
drop trigger if exists community_member_access_status_event on private.community_member_restrictions;
create trigger community_member_access_status_event
  after insert or update or delete on private.community_member_restrictions
  for each row execute function private.publish_community_access_status_event();

create or replace function private.publish_community_space_access_status_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if tg_op = 'DELETE' then
    insert into public.community_space_access_events (user_id, space_id)
    values (old.user_id, old.space_id);
    return old;
  end if;

  if tg_op = 'UPDATE' then
    if old.user_id is not distinct from new.user_id
       and old.space_id is not distinct from new.space_id
       and old.restriction_type is not distinct from new.restriction_type
       and old.reason is not distinct from new.reason
       and old.expires_at is not distinct from new.expires_at
       and old.revoked_at is not distinct from new.revoked_at
       and old.revoked_by is not distinct from new.revoked_by then
      return new;
    end if;
    if old.user_id is distinct from new.user_id
       or old.space_id is distinct from new.space_id then
      insert into public.community_space_access_events (user_id, space_id)
      values (old.user_id, old.space_id);
    end if;
  end if;

  insert into public.community_space_access_events (user_id, space_id)
  values (new.user_id, new.space_id);
  return new;
end;
$function$;

revoke all on function private.publish_community_space_access_status_event() from public, anon, authenticated;
drop trigger if exists community_space_access_status_event on private.community_space_restrictions;
create trigger community_space_access_status_event
  after insert or update or delete on private.community_space_restrictions
  for each row execute function private.publish_community_space_access_status_event();

do $publication$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'community_access_status_events'
  ) then
    alter publication supabase_realtime add table public.community_access_status_events;
  end if;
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

comment on table public.community_access_status_events is
  'Private per-member notification stream for global community access changes; only the affected account can read its events.';
comment on table public.community_space_access_events is
  'Private per-member notification stream for PreICFES access changes; only the affected account can read its events.';

commit;;
