-- Verify creator-content views server-side instead of trusting a client-side Play event.
-- A view is counted after at least 30 seconds of plausible, advancing playback.
-- Each authenticated account can contribute at most one view per content per
-- calendar day in America/Bogota. The creator's own plays are excluded.

alter table public.creator_content_views
  add column if not exists id uuid;

update public.creator_content_views
set id = gen_random_uuid()
where id is null;

alter table public.creator_content_views
  alter column id set default gen_random_uuid(),
  alter column id set not null;

alter table public.creator_content_views
  add column if not exists view_day date;

update public.creator_content_views
set view_day = (viewed_at at time zone 'America/Bogota')::date
where view_day is null;

alter table public.creator_content_views
  alter column view_day set default ((now() at time zone 'America/Bogota')::date),
  alter column view_day set not null;

alter table public.creator_content_views
  drop constraint if exists creator_content_views_pkey;

alter table public.creator_content_views
  add constraint creator_content_views_pkey primary key (id);

create unique index if not exists creator_content_views_content_viewer_day_uidx
  on public.creator_content_views (content_id, viewer_id, view_day);

create index if not exists creator_content_views_content_day_idx
  on public.creator_content_views (content_id, view_day desc);

-- The browser must not be able to manufacture a view row directly.
drop policy if exists creator_content_views_insert on public.creator_content_views;

revoke insert, update, delete, truncate, references, trigger
  on table public.creator_content_views
  from public, anon, authenticated;

grant select on table public.creator_content_views to authenticated;

create table if not exists private.creator_content_view_sessions (
  session_id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  content_id uuid not null references public.creator_contents(id) on delete cascade,
  created_at timestamptz not null default clock_timestamp(),
  last_heartbeat_at timestamptz not null default clock_timestamp(),
  last_position_seconds numeric(12,3) not null default 0
    check (last_position_seconds >= 0 and last_position_seconds <= 86400),
  verified_seconds numeric(8,2) not null default 0
    check (verified_seconds >= 0 and verified_seconds <= 30),
  counted_at timestamptz
);

create index if not exists creator_content_view_sessions_user_created_idx
  on private.creator_content_view_sessions (user_id, created_at desc);

create index if not exists creator_content_view_sessions_created_idx
  on private.creator_content_view_sessions (created_at);

alter table private.creator_content_view_sessions enable row level security;
revoke all on table private.creator_content_view_sessions from public, anon, authenticated;
grant usage on schema private to authenticated;

-- Private implementation: caller identity comes only from the signed Supabase JWT.
create or replace function private.creator_start_content_view_session(p_content_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_owner uuid;
  v_today date;
  v_recent_sessions integer;
  v_session_id uuid;
  v_now timestamptz := clock_timestamp();
begin
  if v_user is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;

  if coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'permanent_account_required' using errcode = '42501';
  end if;

  if p_content_id is null then
    raise exception 'content_id_required' using errcode = '22023';
  end if;

  select c.owner_id
    into v_owner
  from public.creator_contents c
  where c.id = p_content_id
    and c.publication_status = 'published'
    and c.access_type = 'free'
    and c.visibility in ('public', 'unlisted');

  if not found then
    raise exception 'creator_content_not_visible' using errcode = '42501';
  end if;

  -- A creator's own plays never count as public views.
  if v_owner = v_user then
    return null;
  end if;

  v_today := (v_now at time zone 'America/Bogota')::date;

  -- One view per account/content per Colombia calendar day.
  if exists (
    select 1
    from public.creator_content_views v
    where v.content_id = p_content_id
      and v.viewer_id = v_user
      and v.view_day = v_today
  ) then
    return null;
  end if;

  -- Serialize session creation for this account to prevent parallel rate-limit bypass.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_user::text, 742913)
  );

  delete from private.creator_content_view_sessions s
  where s.created_at < v_now - interval '48 hours';

  select count(*)::integer
    into v_recent_sessions
  from private.creator_content_view_sessions s
  where s.user_id = v_user
    and s.created_at >= v_now - interval '5 minutes';

  if v_recent_sessions >= 12 then
    raise exception 'playback_session_rate_limited' using errcode = 'P0001';
  end if;

  insert into private.creator_content_view_sessions (user_id, content_id)
  values (v_user, p_content_id)
  returning session_id into v_session_id;

  return v_session_id;
end;
$$;

-- Accept progress only when the media position advances at a plausible rate
-- relative to server-measured elapsed time. A seek, pause, tab suspension, or
-- large heartbeat gap resets the baseline and earns no watch credit.
create or replace function private.creator_heartbeat_content_view_session(
  p_session_id uuid,
  p_position_seconds numeric
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_session private.creator_content_view_sessions%rowtype;
  v_owner uuid;
  v_now timestamptz := clock_timestamp();
  v_today date;
  v_elapsed numeric(12,3);
  v_position_delta numeric(12,3);
  v_credit numeric(12,3);
  v_verified numeric(8,2);
  v_daily_views integer;
  v_inserted_view_id uuid;
  v_view_count bigint;
begin
  if v_user is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;

  if coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'permanent_account_required' using errcode = '42501';
  end if;

  if p_session_id is null
     or p_position_seconds is null
     or p_position_seconds < 0
     or p_position_seconds > 86400 then
    raise exception 'invalid_playback_progress' using errcode = '22023';
  end if;

  select s.*
    into v_session
  from private.creator_content_view_sessions s
  where s.session_id = p_session_id
    and s.user_id = v_user
  for update;

  if not found then
    raise exception 'playback_session_not_found' using errcode = '42501';
  end if;

  if v_session.counted_at is not null then
    select count(*) into v_view_count
    from public.creator_content_views v
    where v.content_id = v_session.content_id;

    return pg_catalog.jsonb_build_object(
      'counted_now', false,
      'already_counted', true,
      'verified_seconds', v_session.verified_seconds,
      'view_count', v_view_count
    );
  end if;

  if v_session.created_at < v_now - interval '6 hours' then
    delete from private.creator_content_view_sessions s
    where s.session_id = p_session_id;

    return pg_catalog.jsonb_build_object(
      'expired', true,
      'counted_now', false,
      'verified_seconds', 0
    );
  end if;

  select c.owner_id
    into v_owner
  from public.creator_contents c
  where c.id = v_session.content_id
    and c.publication_status = 'published'
    and c.access_type = 'free'
    and c.visibility in ('public', 'unlisted');

  if not found or v_owner = v_user then
    delete from private.creator_content_view_sessions s
    where s.session_id = p_session_id;

    return pg_catalog.jsonb_build_object(
      'invalid_content', true,
      'counted_now', false,
      'verified_seconds', v_session.verified_seconds
    );
  end if;

  v_elapsed := extract(epoch from (v_now - v_session.last_heartbeat_at));
  v_position_delta := p_position_seconds - v_session.last_position_seconds;

  -- Ignore rapid client polling. Do not move the server baseline on this path.
  if v_elapsed < 8 then
    return pg_catalog.jsonb_build_object(
      'counted_now', false,
      'verified_seconds', v_session.verified_seconds
    );
  end if;

  -- More than 30 seconds without a heartbeat is treated as a paused/background
  -- interval. Rebase but award no credit for the gap.
  if v_elapsed > 30 then
    update private.creator_content_view_sessions s
      set last_heartbeat_at = v_now,
          last_position_seconds = p_position_seconds
    where s.session_id = p_session_id;

    return pg_catalog.jsonb_build_object(
      'counted_now', false,
      'verified_seconds', v_session.verified_seconds
    );
  end if;

  -- Reject non-advancing positions, seeks, and impossible playback jumps.
  -- The lower bound allows 0.25x playback; the upper bound allows 2x playback
  -- plus a small allowance for browser timing jitter.
  if v_position_delta < (v_elapsed * 0.20)
     or v_position_delta > (v_elapsed * 2.25 + 3) then
    update private.creator_content_view_sessions s
      set last_heartbeat_at = v_now,
          last_position_seconds = p_position_seconds
    where s.session_id = p_session_id;

    return pg_catalog.jsonb_build_object(
      'counted_now', false,
      'verified_seconds', v_session.verified_seconds
    );
  end if;

  -- Never credit more than server elapsed time or 15 seconds in one heartbeat.
  v_credit := least(v_elapsed, v_position_delta, 15);
  v_verified := least(30, v_session.verified_seconds + v_credit);

  update private.creator_content_view_sessions s
    set last_heartbeat_at = v_now,
        last_position_seconds = p_position_seconds,
        verified_seconds = v_verified
  where s.session_id = p_session_id;

  if v_verified < 30 then
    return pg_catalog.jsonb_build_object(
      'counted_now', false,
      'verified_seconds', v_verified
    );
  end if;

  -- Serialize the per-user daily cap across multiple sessions/tabs.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_user::text, 742913)
  );

  v_today := (v_now at time zone 'America/Bogota')::date;

  select count(*)::integer
    into v_daily_views
  from public.creator_content_views v
  where v.viewer_id = v_user
    and v.view_day = v_today;

  if v_daily_views >= 200 then
    update private.creator_content_view_sessions s
      set counted_at = v_now
    where s.session_id = p_session_id;

    return pg_catalog.jsonb_build_object(
      'counted_now', false,
      'daily_limit_reached', true,
      'verified_seconds', v_verified,
      'view_count', (select count(*) from public.creator_content_views v where v.content_id = v_session.content_id)
    );
  end if;

  insert into public.creator_content_views (id, content_id, viewer_id, viewed_at, view_day)
  values (
    gen_random_uuid(),
    v_session.content_id,
    v_user,
    v_now,
    v_today
  )
  on conflict (content_id, viewer_id, view_day) do nothing
  returning id into v_inserted_view_id;

  update private.creator_content_view_sessions s
    set counted_at = v_now
  where s.session_id = p_session_id;

  select count(*) into v_view_count
  from public.creator_content_views v
  where v.content_id = v_session.content_id;

  return pg_catalog.jsonb_build_object(
    'counted_now', v_inserted_view_id is not null,
    'already_counted', v_inserted_view_id is null,
    'verified_seconds', v_verified,
    'view_count', v_view_count
  );
end;
$$;

revoke all on function private.creator_start_content_view_session(uuid) from public, anon, authenticated;
revoke all on function private.creator_heartbeat_content_view_session(uuid, numeric) from public, anon, authenticated;

grant execute on function private.creator_start_content_view_session(uuid) to authenticated;
grant execute on function private.creator_heartbeat_content_view_session(uuid, numeric) to authenticated;

-- Public RPC wrappers are SECURITY INVOKER. The private functions perform the
-- privileged writes and independently validate auth.uid() on every call.
create or replace function public.start_creator_content_view_session(p_content_id uuid)
returns uuid
language sql
security invoker
set search_path = ''
as $$
  select private.creator_start_content_view_session(p_content_id);
$$;

create or replace function public.heartbeat_creator_content_view_session(
  p_session_id uuid,
  p_position_seconds numeric
)
returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select private.creator_heartbeat_content_view_session(p_session_id, p_position_seconds);
$$;

revoke all on function public.start_creator_content_view_session(uuid) from public, anon;
revoke all on function public.heartbeat_creator_content_view_session(uuid, numeric) from public, anon;

grant execute on function public.start_creator_content_view_session(uuid) to authenticated;
grant execute on function public.heartbeat_creator_content_view_session(uuid, numeric) to authenticated;
