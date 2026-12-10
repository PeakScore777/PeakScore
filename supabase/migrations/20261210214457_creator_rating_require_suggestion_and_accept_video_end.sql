alter table public.creator_content_ratings
  drop constraint if exists creator_content_ratings_suggestion_nonempty;
alter table public.creator_content_ratings
  add constraint creator_content_ratings_suggestion_nonempty
  check (char_length(pg_catalog.btrim(suggestion)) between 1 and 250);

create or replace function private.heartbeat_creator_content_rating_session(
  p_session_id uuid,
  p_chapter_id uuid,
  p_position_seconds numeric,
  p_duration_seconds numeric,
  p_is_ended boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = ''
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
  if v_user is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;
  if coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'permanent_account_required' using errcode = '42501';
  end if;
  if p_session_id is null or p_chapter_id is null
     or p_position_seconds is null or p_duration_seconds is null
     or p_position_seconds < 0 or p_position_seconds > 21600
     or p_duration_seconds <= 0 or p_duration_seconds > 21600 then
    raise exception 'invalid_creator_rating_progress' using errcode = '22023';
  end if;

  select s.* into v_session
  from private.creator_content_rating_sessions s
  where s.session_id = p_session_id and s.user_id = v_user
  for update;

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
    where ch.id = p_chapter_id
      and ch.content_id = v_session.content_id
      and c.content_type = 'course'
      and c.publication_status = 'published'
      and c.access_type = 'free'
      and c.visibility in ('public', 'unlisted')
      and c.owner_id <> v_user
  ) then
    raise exception 'creator_rating_chapter_not_available' using errcode = '42501';
  end if;

  -- A native media "ended" event is the end-of-video signal. Mark that chapter
  -- complete when the playhead is within the final 3 seconds / 3% of duration.
  -- This handles browsers that skip or batch intermediate timeupdate events.
  if p_is_ended
     and p_position_seconds >= p_duration_seconds - greatest(3, p_duration_seconds * 0.03) then
    insert into private.creator_content_rating_chapter_progress (
      session_id,
      chapter_id,
      last_heartbeat_at,
      last_position_seconds,
      duration_seconds,
      verified_seconds,
      completed_at
    ) values (
      p_session_id,
      p_chapter_id,
      v_now,
      p_position_seconds,
      p_duration_seconds,
      p_duration_seconds,
      v_now
    )
    on conflict (session_id, chapter_id)
    do update set
      last_heartbeat_at = excluded.last_heartbeat_at,
      last_position_seconds = excluded.last_position_seconds,
      duration_seconds = excluded.duration_seconds,
      verified_seconds = greatest(
        private.creator_content_rating_chapter_progress.verified_seconds,
        excluded.verified_seconds
      ),
      completed_at = coalesce(
        private.creator_content_rating_chapter_progress.completed_at,
        excluded.completed_at
      );

    update private.creator_content_rating_sessions
    set last_activity_at = v_now
    where session_id = p_session_id;

    return pg_catalog.jsonb_build_object(
      'completed', true,
      'verified_seconds', p_duration_seconds,
      'completion_source', 'media_ended'
    );
  end if;

  select p.* into v_progress
  from private.creator_content_rating_chapter_progress p
  where p.session_id = p_session_id and p.chapter_id = p_chapter_id
  for update;

  if not found then
    insert into private.creator_content_rating_chapter_progress (
      session_id, chapter_id, last_heartbeat_at, last_position_seconds,
      duration_seconds, verified_seconds
    ) values (
      p_session_id, p_chapter_id, v_now, p_position_seconds,
      p_duration_seconds, 0
    );
    update private.creator_content_rating_sessions
    set last_activity_at = v_now
    where session_id = p_session_id;
    return pg_catalog.jsonb_build_object('completed', false, 'verified_seconds', 0);
  end if;

  if abs(v_progress.duration_seconds - p_duration_seconds) > greatest(3, v_progress.duration_seconds * 0.02) then
    update private.creator_content_rating_chapter_progress
    set last_heartbeat_at = v_now,
        last_position_seconds = p_position_seconds
    where session_id = p_session_id and chapter_id = p_chapter_id;
    return pg_catalog.jsonb_build_object('completed', false, 'duration_changed', true);
  end if;

  v_elapsed := extract(epoch from (v_now - v_progress.last_heartbeat_at));
  v_position_delta := p_position_seconds - v_progress.last_position_seconds;

  if (v_elapsed < 7 and not p_is_ended) or v_elapsed <= 0 then
    return pg_catalog.jsonb_build_object(
      'completed', v_progress.completed_at is not null,
      'verified_seconds', v_progress.verified_seconds
    );
  end if;

  if v_elapsed > 45
     or v_position_delta <= 0
     or v_position_delta > (v_elapsed * 2.5 + 4)
     or (not p_is_ended and v_position_delta < v_elapsed * 0.20) then
    update private.creator_content_rating_chapter_progress
    set last_heartbeat_at = v_now,
        last_position_seconds = p_position_seconds
    where session_id = p_session_id and chapter_id = p_chapter_id;
    update private.creator_content_rating_sessions
    set last_activity_at = v_now
    where session_id = p_session_id;
    return pg_catalog.jsonb_build_object(
      'completed', v_progress.completed_at is not null,
      'verified_seconds', v_progress.verified_seconds,
      'progress_rebased', true
    );
  end if;

  v_credit := least(v_elapsed, v_position_delta, 15);
  v_verified := least(v_progress.duration_seconds, v_progress.verified_seconds + v_credit);
  v_completed := v_verified >= greatest(5, v_progress.duration_seconds * 0.80)
    and p_position_seconds >= v_progress.duration_seconds - greatest(3, v_progress.duration_seconds * 0.03);

  update private.creator_content_rating_chapter_progress
  set last_heartbeat_at = v_now,
      last_position_seconds = p_position_seconds,
      verified_seconds = v_verified,
      completed_at = case when v_completed then coalesce(completed_at, v_now) else completed_at end
  where session_id = p_session_id and chapter_id = p_chapter_id;

  update private.creator_content_rating_sessions
  set last_activity_at = v_now
  where session_id = p_session_id;

  return pg_catalog.jsonb_build_object(
    'completed', v_completed,
    'verified_seconds', v_verified
  );
end;
$function$;

revoke all on function private.heartbeat_creator_content_rating_session(uuid, uuid, numeric, numeric, boolean)
  from public, anon, authenticated;
grant execute on function private.heartbeat_creator_content_rating_session(uuid, uuid, numeric, numeric, boolean)
  to authenticated;
