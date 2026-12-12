do $migration$
declare
  v_heartbeat_definition text;
begin
  v_heartbeat_definition := pg_catalog.pg_get_functiondef(
    'private.creator_heartbeat_content_view_session(uuid,numeric)'::regprocedure
  );

  if position('v_verified := least((case when coalesce(v_is_short, false) then 1 else 30 end)' in v_heartbeat_definition) = 0
     or position('if v_verified < (case when coalesce(v_is_short, false) then 1 else 30 end) then' in v_heartbeat_definition) = 0 then
    raise exception 'Unexpected current Chispas heartbeat. Migration stopped.';
  end if;

  v_heartbeat_definition := replace(
    v_heartbeat_definition,
    'v_verified := least((case when coalesce(v_is_short, false) then 1 else 30 end), v_session.verified_seconds + v_credit);',
    'v_verified := least((case when coalesce(v_is_short, false) then 600 else 30 end), v_session.verified_seconds + v_credit);'
  );

  v_heartbeat_definition := replace(
    v_heartbeat_definition,
    '  if v_verified < (case when coalesce(v_is_short, false) then 1 else 30 end) then',
    '  if coalesce(v_is_short, false) then' || E'\n' ||
    '    return pg_catalog.jsonb_build_object(' || E'\n' ||
    '      ''counted_now'', false,' || E'\n' ||
    '      ''awaiting_completion'', true,' || E'\n' ||
    '      ''verified_seconds'', v_verified' || E'\n' ||
    '    );' || E'\n' ||
    '  end if;' || E'\n\n' ||
    '  if v_verified < 30 then'
  );

  if position('then 600 else 30 end' in v_heartbeat_definition) = 0
     or position('awaiting_completion' in v_heartbeat_definition) = 0
     or position('if v_verified < 30 then' in v_heartbeat_definition) = 0 then
    raise exception 'Could not safely switch Chispas heartbeats to accumulate-only mode.';
  end if;

  execute v_heartbeat_definition || ';';
end;
$migration$;

create or replace function private.creator_complete_content_view_session(
  p_session_id uuid,
  p_duration_seconds numeric,
  p_position_seconds numeric
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user uuid := auth.uid();
  v_session private.creator_content_view_sessions%rowtype;
  v_owner uuid;
  v_is_short boolean;
  v_now timestamptz := clock_timestamp();
  v_elapsed numeric(12,3);
  v_position_delta numeric(12,3);
  v_credit numeric(12,3);
  v_verified numeric(12,3);
  v_today date;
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
     or p_duration_seconds is null
     or p_position_seconds is null
     or p_duration_seconds < 0.4
     or p_duration_seconds > 600
     or p_position_seconds < 0
     or p_position_seconds > 600 then
    raise exception 'invalid_playback_completion' using errcode = '22023';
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

  select count(*)::bigint
    into v_view_count
  from public.creator_content_views v
  where v.content_id = v_session.content_id;

  if v_session.counted_at is not null then
    return pg_catalog.jsonb_build_object(
      'counted_now', false,
      'already_counted', true,
      'view_count', v_view_count,
      'verified_seconds', v_session.verified_seconds
    );
  end if;

  if v_session.created_at < v_now - interval '6 hours' then
    delete from private.creator_content_view_sessions s
    where s.session_id = p_session_id;

    return pg_catalog.jsonb_build_object(
      'counted_now', false,
      'expired', true,
      'view_count', v_view_count
    );
  end if;

  select c.owner_id, c.is_short
    into v_owner, v_is_short
  from public.creator_contents c
  where c.id = v_session.content_id
    and c.publication_status = 'published'
    and c.access_type = 'free'
    and c.visibility in ('public', 'unlisted');

  if not found or not coalesce(v_is_short, false) then
    return pg_catalog.jsonb_build_object(
      'counted_now', false,
      'invalid_content', true,
      'view_count', v_view_count
    );
  end if;

  -- The ended event must report the actual end of the media timeline.
  if p_position_seconds < p_duration_seconds - 0.15
     or p_position_seconds > p_duration_seconds + 0.25 then
    return pg_catalog.jsonb_build_object(
      'counted_now', false,
      'video_not_finished', true,
      'verified_seconds', v_session.verified_seconds,
      'view_count', v_view_count
    );
  end if;

  v_elapsed := extract(epoch from (v_now - v_session.last_heartbeat_at));
  v_position_delta := p_position_seconds - v_session.last_position_seconds;

  -- A long background gap or an impossible final jump cannot complete a view.
  if v_elapsed > 30
     or v_position_delta < 0
     or v_position_delta > (v_elapsed * 2.25 + 3) then
    return pg_catalog.jsonb_build_object(
      'counted_now', false,
      'playback_not_verified', true,
      'verified_seconds', v_session.verified_seconds,
      'view_count', v_view_count
    );
  end if;

  -- Credit only the final server-observed interval. Heartbeats have already
  -- credited all preceding advancing playback intervals.
  v_credit := least(greatest(v_elapsed, 0), v_position_delta, 15);
  v_verified := least(600, v_session.verified_seconds + v_credit);

  -- The advancing heartbeat verifier accepts playback up to 2.25x speed.
  -- Require enough server-verified elapsed time for the entire finished clip.
  if v_verified < (p_duration_seconds / 2.25) then
    update private.creator_content_view_sessions s
      set last_heartbeat_at = v_now,
          last_position_seconds = p_position_seconds,
          verified_seconds = v_verified
    where s.session_id = p_session_id;

    return pg_catalog.jsonb_build_object(
      'counted_now', false,
      'video_not_fully_verified', true,
      'verified_seconds', v_verified,
      'required_seconds', p_duration_seconds / 2.25,
      'view_count', v_view_count
    );
  end if;

  v_today := (v_now at time zone 'America/Bogota')::date;

  insert into public.creator_content_views (id, content_id, viewer_id, viewed_at, view_day)
  values (
    pg_catalog.gen_random_uuid(),
    v_session.content_id,
    v_user,
    v_now,
    v_today
  )
  returning id into v_inserted_view_id;

  update private.creator_content_view_sessions s
    set counted_at = v_now,
        last_heartbeat_at = v_now,
        last_position_seconds = p_position_seconds,
        verified_seconds = v_verified
  where s.session_id = p_session_id;

  select count(*)::bigint
    into v_view_count
  from public.creator_content_views v
  where v.content_id = v_session.content_id;

  return pg_catalog.jsonb_build_object(
    'counted_now', v_inserted_view_id is not null,
    'already_counted', v_inserted_view_id is null,
    'view_count', v_view_count,
    'verified_seconds', v_verified
  );
end;
$function$;

revoke all on function private.creator_complete_content_view_session(uuid, numeric, numeric) from public, anon;
grant execute on function private.creator_complete_content_view_session(uuid, numeric, numeric) to authenticated;

create or replace function public.complete_creator_content_view_session(
  p_session_id uuid,
  p_duration_seconds numeric,
  p_position_seconds numeric
)
returns jsonb
language sql
security invoker
set search_path = ''
as $function$
  select private.creator_complete_content_view_session(
    p_session_id,
    p_duration_seconds,
    p_position_seconds
  );
$function$;

revoke all on function public.complete_creator_content_view_session(uuid, numeric, numeric) from public, anon;
grant execute on function public.complete_creator_content_view_session(uuid, numeric, numeric) to authenticated;

comment on function private.creator_heartbeat_content_view_session(uuid, numeric) is
  'Accumulates server-verified playback for Chispas without counting a view. A Chispa view is inserted only by creator_complete_content_view_session after the media reaches its end.';
comment on function private.creator_complete_content_view_session(uuid, numeric, numeric) is
  'Counts exactly one view for a public Chispa only after an ended event reports the media end and server-verified advancing playback covers the completed duration.';
