-- One verified rating per student and published course/video.
-- Completion is tracked server-side per chapter; client-side ended events alone
-- are never sufficient to submit a rating.

alter table public.profiles
  add column if not exists creator_rating_avg numeric(4,2) not null default 0,
  add column if not exists creator_rating_count integer not null default 0,
  add column if not exists creator_rating_students_count integer not null default 0,
  add column if not exists creator_rating_videos_count integer not null default 0,
  add column if not exists creator_is_verified boolean not null default false,
  add column if not exists creator_verified_at timestamptz;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_creator_rating_avg_check'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_creator_rating_avg_check
      check (creator_rating_avg between 0 and 5);
  end if;
  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_creator_rating_counts_check'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_creator_rating_counts_check
      check (
        creator_rating_count >= 0
        and creator_rating_students_count >= 0
        and creator_rating_videos_count >= 0
      );
  end if;
end;
$$;

create table if not exists private.creator_content_rating_sessions (
  session_id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  content_id uuid not null references public.creator_contents(id) on delete cascade,
  created_at timestamptz not null default clock_timestamp(),
  last_activity_at timestamptz not null default clock_timestamp(),
  completed_at timestamptz
);
create index if not exists creator_rating_sessions_user_content_created_idx
  on private.creator_content_rating_sessions (user_id, content_id, created_at desc);
create index if not exists creator_rating_sessions_content_completed_idx
  on private.creator_content_rating_sessions (content_id, completed_at desc);

create table if not exists private.creator_content_rating_chapter_progress (
  session_id uuid not null references private.creator_content_rating_sessions(session_id) on delete cascade,
  chapter_id uuid not null references public.creator_content_chapters(id) on delete cascade,
  last_heartbeat_at timestamptz not null,
  last_position_seconds numeric(12,3) not null check (last_position_seconds >= 0 and last_position_seconds <= 21600),
  duration_seconds numeric(12,3) not null check (duration_seconds > 0 and duration_seconds <= 21600),
  verified_seconds numeric(12,3) not null default 0 check (verified_seconds >= 0 and verified_seconds <= 21600),
  completed_at timestamptz,
  primary key (session_id, chapter_id)
);
alter table private.creator_content_rating_sessions enable row level security;
alter table private.creator_content_rating_chapter_progress enable row level security;
revoke all on private.creator_content_rating_sessions from public, anon, authenticated;
revoke all on private.creator_content_rating_chapter_progress from public, anon, authenticated;
grant usage on schema private to authenticated;

create table if not exists public.creator_content_ratings (
  id uuid primary key default gen_random_uuid(),
  content_id uuid not null references public.creator_contents(id) on delete cascade,
  creator_id uuid not null references public.profiles(id) on delete cascade,
  student_id uuid not null references auth.users(id) on delete cascade,
  playback_session_id uuid not null unique,
  rating smallint not null check (rating between 1 and 5),
  suggestion text not null default '' check (char_length(suggestion) <= 250),
  created_at timestamptz not null default now(),
  constraint creator_content_ratings_one_per_student_video unique (content_id, student_id),
  constraint creator_content_ratings_no_self_review check (creator_id <> student_id)
);
create index if not exists creator_content_ratings_creator_created_idx
  on public.creator_content_ratings (creator_id, created_at desc);
create index if not exists creator_content_ratings_content_created_idx
  on public.creator_content_ratings (content_id, created_at desc);

alter table public.creator_content_ratings enable row level security;
revoke all on public.creator_content_ratings from public, anon;
revoke insert, update, delete, truncate, references, trigger
  on public.creator_content_ratings from authenticated;
grant select on public.creator_content_ratings to authenticated;
drop policy if exists creator_content_ratings_student_or_creator_read
  on public.creator_content_ratings;
create policy creator_content_ratings_student_or_creator_read
on public.creator_content_ratings for select to authenticated
using (student_id = (select auth.uid()) or creator_id = (select auth.uid()));

create or replace function private.refresh_creator_rating_summary()
returns trigger language plpgsql security definer set search_path = ''
as $function$
declare
  v_count integer;
  v_students integer;
  v_videos integer;
  v_average numeric(4,2);
  v_verified boolean;
begin
  select count(*)::integer,
         count(distinct r.student_id)::integer,
         count(distinct r.content_id)::integer,
         coalesce(round(avg(r.rating)::numeric, 2), 0)::numeric(4,2)
  into v_count, v_students, v_videos, v_average
  from public.creator_content_ratings r
  where r.creator_id = new.creator_id;

  v_verified := v_average >= 4.5
    and v_count >= 120
    and v_students >= 80
    and v_videos >= 20;

  update public.profiles p
  set creator_rating_avg = v_average,
      creator_rating_count = v_count,
      creator_rating_students_count = v_students,
      creator_rating_videos_count = v_videos,
      creator_is_verified = v_verified,
      creator_verified_at = case
        when v_verified then coalesce(p.creator_verified_at, clock_timestamp())
        else null
      end
  where p.id = new.creator_id;
  return new;
end;
$function$;
revoke all on function private.refresh_creator_rating_summary() from public, anon, authenticated;
drop trigger if exists creator_content_ratings_refresh_summary on public.creator_content_ratings;
create trigger creator_content_ratings_refresh_summary
after insert on public.creator_content_ratings
for each row execute function private.refresh_creator_rating_summary();

create or replace function private.start_creator_content_rating_session(p_content_id uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $function$
declare
  v_user uuid := auth.uid();
  v_owner uuid;
  v_content_type text;
  v_access_type text;
  v_visibility text;
  v_publication_status text;
  v_session_id uuid;
begin
  if v_user is null then raise exception 'authentication_required' using errcode = '28000'; end if;
  if coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'permanent_account_required' using errcode = '42501';
  end if;
  if p_content_id is null then raise exception 'content_id_required' using errcode = '22023'; end if;

  select c.owner_id, c.content_type, c.access_type, c.visibility, c.publication_status
  into v_owner, v_content_type, v_access_type, v_visibility, v_publication_status
  from public.creator_contents c where c.id = p_content_id;

  if not found or v_content_type <> 'course' or v_publication_status <> 'published'
     or v_visibility not in ('public', 'unlisted') then
    raise exception 'creator_video_not_rateable' using errcode = '42501';
  end if;
  if v_owner = v_user then raise exception 'creator_cannot_rate_own_content' using errcode = '42501'; end if;
  -- Channel-level Premium entitlements are not connected yet. Do not permit reviews
  -- for gated Premium content until the viewer has a verified channel entitlement.
  if v_access_type <> 'free' then
    raise exception 'creator_premium_channel_entitlement_not_connected' using errcode = '42501';
  end if;
  if exists (
    select 1 from public.creator_content_ratings r
    where r.content_id = p_content_id and r.student_id = v_user
  ) then return pg_catalog.jsonb_build_object('already_rated', true); end if;

  select s.session_id into v_session_id
  from private.creator_content_rating_sessions s
  where s.user_id = v_user and s.content_id = p_content_id
    and s.created_at >= clock_timestamp() - interval '7 days'
  order by s.created_at desc limit 1;

  if v_session_id is null then
    insert into private.creator_content_rating_sessions (user_id, content_id)
    values (v_user, p_content_id) returning session_id into v_session_id;
  end if;

  return pg_catalog.jsonb_build_object('already_rated', false, 'session_id', v_session_id);
end;
$function$;

create or replace function private.heartbeat_creator_content_rating_session(
  p_session_id uuid, p_chapter_id uuid, p_position_seconds numeric,
  p_duration_seconds numeric, p_is_ended boolean default false
)
returns jsonb language plpgsql security definer set search_path = ''
as $function$
declare
  v_user uuid := auth.uid();
  v_session private.creator_content_rating_sessions%rowtype;
  v_progress private.creator_content_rating_chapter_progress%rowtype;
  v_now timestamptz := clock_timestamp();
  v_elapsed numeric(12,3);
  v_position_delta numeric(12,3);
  v_credit numeric(12,3);
  v_verified numeric(12,3);
  v_completed boolean;
begin
  if v_user is null then raise exception 'authentication_required' using errcode = '28000'; end if;
  if coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'permanent_account_required' using errcode = '42501';
  end if;
  if p_session_id is null or p_chapter_id is null
     or p_position_seconds is null or p_duration_seconds is null
     or p_position_seconds < 0 or p_position_seconds > 21600
     or p_duration_seconds <= 0 or p_duration_seconds > 21600 then
    raise exception 'invalid_creator_rating_progress' using errcode = '22023';
  end if;

  select s.* into v_session from private.creator_content_rating_sessions s
  where s.session_id = p_session_id and s.user_id = v_user for update;
  if not found or v_session.created_at < v_now - interval '7 days' then
    raise exception 'creator_rating_session_not_found' using errcode = '42501';
  end if;
  if v_session.completed_at is not null then
    return pg_catalog.jsonb_build_object('session_completed', true);
  end if;
  if not exists (
    select 1
    from public.creator_content_chapters ch
    join public.creator_contents c on c.id = ch.content_id
    where ch.id = p_chapter_id and ch.content_id = v_session.content_id
      and c.content_type = 'course' and c.publication_status = 'published'
      and c.access_type = 'free' and c.visibility in ('public', 'unlisted')
      and c.owner_id <> v_user
  ) then
    raise exception 'creator_rating_chapter_not_available' using errcode = '42501';
  end if;

  select p.* into v_progress from private.creator_content_rating_chapter_progress p
  where p.session_id = p_session_id and p.chapter_id = p_chapter_id for update;

  if not found then
    if p_is_ended then
      v_elapsed := extract(epoch from (v_now - v_session.created_at));
      v_position_delta := p_position_seconds;
      if v_elapsed >= 1 and v_elapsed <= 35
         and p_position_seconds >= p_duration_seconds - greatest(3, p_duration_seconds * 0.03)
         and v_position_delta <= (v_elapsed * 2.5 + 4) then
        v_credit := least(v_elapsed, v_position_delta, 15);
        v_verified := v_credit;
        v_completed := v_verified >= greatest(5, p_duration_seconds * 0.80);
      else
        v_credit := 0; v_verified := 0; v_completed := false;
      end if;
      insert into private.creator_content_rating_chapter_progress (
        session_id, chapter_id, last_heartbeat_at, last_position_seconds,
        duration_seconds, verified_seconds, completed_at
      ) values (
        p_session_id, p_chapter_id, v_now, p_position_seconds, p_duration_seconds,
        v_verified, case when v_completed then v_now else null end
      );
      update private.creator_content_rating_sessions set last_activity_at = v_now where session_id = p_session_id;
      return pg_catalog.jsonb_build_object('completed', v_completed, 'verified_seconds', v_verified);
    end if;
    insert into private.creator_content_rating_chapter_progress (
      session_id, chapter_id, last_heartbeat_at, last_position_seconds, duration_seconds, verified_seconds
    ) values (p_session_id, p_chapter_id, v_now, p_position_seconds, p_duration_seconds, 0);
    update private.creator_content_rating_sessions set last_activity_at = v_now where session_id = p_session_id;
    return pg_catalog.jsonb_build_object('completed', false, 'verified_seconds', 0);
  end if;

  if abs(v_progress.duration_seconds - p_duration_seconds) > greatest(3, v_progress.duration_seconds * 0.02) then
    update private.creator_content_rating_chapter_progress
    set last_heartbeat_at = v_now, last_position_seconds = p_position_seconds
    where session_id = p_session_id and chapter_id = p_chapter_id;
    return pg_catalog.jsonb_build_object('completed', false, 'duration_changed', true);
  end if;

  v_elapsed := extract(epoch from (v_now - v_progress.last_heartbeat_at));
  v_position_delta := p_position_seconds - v_progress.last_position_seconds;
  if (v_elapsed < 7 and not p_is_ended) or v_elapsed <= 0 then
    return pg_catalog.jsonb_build_object('completed', v_progress.completed_at is not null,
      'verified_seconds', v_progress.verified_seconds);
  end if;

  if v_elapsed > 45 or v_position_delta <= 0
     or v_position_delta > (v_elapsed * 2.5 + 4)
     or (not p_is_ended and v_position_delta < v_elapsed * 0.20) then
    update private.creator_content_rating_chapter_progress
    set last_heartbeat_at = v_now, last_position_seconds = p_position_seconds
    where session_id = p_session_id and chapter_id = p_chapter_id;
    update private.creator_content_rating_sessions set last_activity_at = v_now where session_id = p_session_id;
    return pg_catalog.jsonb_build_object('completed', v_progress.completed_at is not null,
      'verified_seconds', v_progress.verified_seconds, 'progress_rebased', true);
  end if;

  if p_is_ended and p_position_seconds < p_duration_seconds - greatest(3, p_duration_seconds * 0.03) then
    update private.creator_content_rating_chapter_progress
    set last_heartbeat_at = v_now, last_position_seconds = p_position_seconds
    where session_id = p_session_id and chapter_id = p_chapter_id;
    return pg_catalog.jsonb_build_object('completed', v_progress.completed_at is not null);
  end if;

  v_credit := least(v_elapsed, v_position_delta, 15);
  v_verified := least(v_progress.duration_seconds, v_progress.verified_seconds + v_credit);
  v_completed := v_verified >= greatest(5, v_progress.duration_seconds * 0.80)
    and p_position_seconds >= v_progress.duration_seconds - greatest(3, v_progress.duration_seconds * 0.03);

  update private.creator_content_rating_chapter_progress
  set last_heartbeat_at = v_now, last_position_seconds = p_position_seconds,
      verified_seconds = v_verified,
      completed_at = case when v_completed then coalesce(completed_at, v_now) else completed_at end
  where session_id = p_session_id and chapter_id = p_chapter_id;
  update private.creator_content_rating_sessions set last_activity_at = v_now where session_id = p_session_id;
  return pg_catalog.jsonb_build_object('completed', v_completed, 'verified_seconds', v_verified);
end;
$function$;

create or replace function private.complete_creator_content_rating_session(p_session_id uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $function$
declare
  v_user uuid := auth.uid();
  v_session private.creator_content_rating_sessions%rowtype;
  v_total_chapters integer;
  v_completed_chapters integer;
begin
  if v_user is null then raise exception 'authentication_required' using errcode = '28000'; end if;
  if coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'permanent_account_required' using errcode = '42501';
  end if;
  select s.* into v_session from private.creator_content_rating_sessions s
  where s.session_id = p_session_id and s.user_id = v_user for update;
  if not found or v_session.created_at < clock_timestamp() - interval '7 days' then
    raise exception 'creator_rating_session_not_found' using errcode = '42501';
  end if;
  if exists (
    select 1 from public.creator_content_ratings r
    where r.content_id = v_session.content_id and r.student_id = v_user
  ) then return pg_catalog.jsonb_build_object('eligible', false, 'already_rated', true); end if;

  select count(*)::integer into v_total_chapters
  from public.creator_content_chapters ch where ch.content_id = v_session.content_id;
  select count(*)::integer into v_completed_chapters
  from private.creator_content_rating_chapter_progress p
  join public.creator_content_chapters ch on ch.id = p.chapter_id
  where p.session_id = p_session_id and ch.content_id = v_session.content_id
    and p.completed_at is not null;

  if v_total_chapters = 0 or v_completed_chapters < v_total_chapters then
    return pg_catalog.jsonb_build_object('eligible', false,
      'completed_chapters', v_completed_chapters, 'total_chapters', v_total_chapters);
  end if;

  update private.creator_content_rating_sessions
  set completed_at = coalesce(completed_at, clock_timestamp()), last_activity_at = clock_timestamp()
  where session_id = p_session_id;
  return pg_catalog.jsonb_build_object('eligible', true, 'already_rated', false, 'session_id', p_session_id);
end;
$function$;

create or replace function private.submit_creator_content_rating(
  p_session_id uuid, p_rating smallint, p_suggestion text default ''
)
returns jsonb language plpgsql security definer set search_path = ''
as $function$
declare
  v_user uuid := auth.uid();
  v_session private.creator_content_rating_sessions%rowtype;
  v_owner uuid;
  v_rating_id uuid;
  v_suggestion text := pg_catalog.btrim(coalesce(p_suggestion, ''));
  v_profile public.profiles%rowtype;
begin
  if v_user is null then raise exception 'authentication_required' using errcode = '28000'; end if;
  if coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'permanent_account_required' using errcode = '42501';
  end if;
  if p_rating is null or p_rating not between 1 and 5 then
    raise exception 'creator_rating_must_be_between_1_and_5' using errcode = '22023';
  end if;
  if pg_catalog.char_length(v_suggestion) > 250 then
    raise exception 'creator_rating_suggestion_too_long' using errcode = '22023';
  end if;

  select s.* into v_session from private.creator_content_rating_sessions s
  where s.session_id = p_session_id and s.user_id = v_user
    and s.completed_at is not null and s.created_at >= clock_timestamp() - interval '7 days'
  for update;
  if not found then raise exception 'creator_rating_requires_completed_video' using errcode = '42501'; end if;

  select c.owner_id into v_owner
  from public.creator_contents c
  where c.id = v_session.content_id and c.content_type = 'course'
    and c.publication_status = 'published' and c.access_type = 'free'
    and c.visibility in ('public', 'unlisted');
  if not found or v_owner = v_user then raise exception 'creator_video_not_rateable' using errcode = '42501'; end if;

  insert into public.creator_content_ratings (
    content_id, creator_id, student_id, playback_session_id, rating, suggestion
  ) values (v_session.content_id, v_owner, v_user, p_session_id, p_rating, v_suggestion)
  on conflict (content_id, student_id) do nothing returning id into v_rating_id;

  if v_rating_id is null then
    return pg_catalog.jsonb_build_object('saved', false, 'already_rated', true);
  end if;

  select * into v_profile from public.profiles p where p.id = v_owner;
  return pg_catalog.jsonb_build_object(
    'saved', true, 'already_rated', false,
    'creator_rating_avg', v_profile.creator_rating_avg,
    'creator_rating_count', v_profile.creator_rating_count,
    'creator_rating_students_count', v_profile.creator_rating_students_count,
    'creator_rating_videos_count', v_profile.creator_rating_videos_count,
    'creator_is_verified', v_profile.creator_is_verified
  );
end;
$function$;

create or replace function private.get_creator_rating_summary(p_creator_id uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $function$
declare v_profile public.profiles%rowtype;
begin
  if auth.uid() is null then raise exception 'authentication_required' using errcode = '28000'; end if;
  select * into v_profile from public.profiles p where p.id = p_creator_id;
  if not found then return null; end if;
  return pg_catalog.jsonb_build_object(
    'rating_avg', v_profile.creator_rating_avg,
    'rating_count', v_profile.creator_rating_count,
    'students_count', v_profile.creator_rating_students_count,
    'videos_count', v_profile.creator_rating_videos_count,
    'is_verified', v_profile.creator_is_verified
  );
end;
$function$;

revoke all on function private.start_creator_content_rating_session(uuid) from public, anon, authenticated;
revoke all on function private.heartbeat_creator_content_rating_session(uuid, uuid, numeric, numeric, boolean) from public, anon, authenticated;
revoke all on function private.complete_creator_content_rating_session(uuid) from public, anon, authenticated;
revoke all on function private.submit_creator_content_rating(uuid, smallint, text) from public, anon, authenticated;
revoke all on function private.get_creator_rating_summary(uuid) from public, anon, authenticated;
grant execute on function private.start_creator_content_rating_session(uuid) to authenticated;
grant execute on function private.heartbeat_creator_content_rating_session(uuid, uuid, numeric, numeric, boolean) to authenticated;
grant execute on function private.complete_creator_content_rating_session(uuid) to authenticated;
grant execute on function private.submit_creator_content_rating(uuid, smallint, text) to authenticated;
grant execute on function private.get_creator_rating_summary(uuid) to authenticated;

create or replace function public.start_creator_content_rating_session(p_content_id uuid)
returns jsonb language sql security invoker set search_path = ''
as $function$ select private.start_creator_content_rating_session(p_content_id); $function$;

create or replace function public.heartbeat_creator_content_rating_session(
  p_session_id uuid, p_chapter_id uuid, p_position_seconds numeric,
  p_duration_seconds numeric, p_is_ended boolean default false
)
returns jsonb language sql security invoker set search_path = ''
as $function$
  select private.heartbeat_creator_content_rating_session(
    p_session_id, p_chapter_id, p_position_seconds, p_duration_seconds, p_is_ended
  );
$function$;

create or replace function public.complete_creator_content_rating_session(p_session_id uuid)
returns jsonb language sql security invoker set search_path = ''
as $function$ select private.complete_creator_content_rating_session(p_session_id); $function$;

create or replace function public.submit_creator_content_rating(
  p_session_id uuid, p_rating smallint, p_suggestion text default ''
)
returns jsonb language sql security invoker set search_path = ''
as $function$ select private.submit_creator_content_rating(p_session_id, p_rating, p_suggestion); $function$;

create or replace function public.get_creator_rating_summary(p_creator_id uuid)
returns jsonb language sql stable security invoker set search_path = ''
as $function$ select private.get_creator_rating_summary(p_creator_id); $function$;

revoke all on function public.start_creator_content_rating_session(uuid) from public, anon;
revoke all on function public.heartbeat_creator_content_rating_session(uuid, uuid, numeric, numeric, boolean) from public, anon;
revoke all on function public.complete_creator_content_rating_session(uuid) from public, anon;
revoke all on function public.submit_creator_content_rating(uuid, smallint, text) from public, anon;
revoke all on function public.get_creator_rating_summary(uuid) from public, anon;
grant execute on function public.start_creator_content_rating_session(uuid) to authenticated;
grant execute on function public.heartbeat_creator_content_rating_session(uuid, uuid, numeric, numeric, boolean) to authenticated;
grant execute on function public.complete_creator_content_rating_session(uuid) to authenticated;
grant execute on function public.submit_creator_content_rating(uuid, smallint, text) to authenticated;
grant execute on function public.get_creator_rating_summary(uuid) to authenticated;

comment on table public.creator_content_ratings is
  'One student rating per published Creator course/video, submitted only after a server-verified full course playback.';
comment on column public.profiles.creator_is_verified is
  'Automatically true only with average >= 4.5, at least 120 valid ratings, 80 distinct students, and 20 distinct rated videos.';
