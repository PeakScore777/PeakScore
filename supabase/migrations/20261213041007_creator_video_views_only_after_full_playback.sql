-- Creator video views are counted only after the player reaches the actual end.
-- Heartbeats accumulate plausible playback; the completion RPC inserts the view.
-- Creator self-views stay excluded for standard videos, and the daily cap remains 200.

alter table private.creator_content_view_sessions
  drop constraint if exists creator_content_view_sessions_verified_seconds_check;

alter table private.creator_content_view_sessions
  add constraint creator_content_view_sessions_verified_seconds_check
  check (verified_seconds >= 0 and verified_seconds <= 86400);

do $migration$
declare
  v_heartbeat_definition text;
  v_complete_definition text;
begin
  v_heartbeat_definition := pg_catalog.pg_get_functiondef(
    'private.creator_heartbeat_content_view_session(uuid,numeric)'::regprocedure
  );

  if position(
    'v_verified := least((case when coalesce(v_is_short, false) then 600 else 30 end), v_session.verified_seconds + v_credit);'
    in v_heartbeat_definition
  ) = 0
  or position('  if coalesce(v_is_short, false) then' in v_heartbeat_definition) = 0 then
    raise exception 'Unexpected heartbeat function; migration stopped.';
  end if;

  v_heartbeat_definition := replace(
    v_heartbeat_definition,
    'v_verified := least((case when coalesce(v_is_short, false) then 600 else 30 end), v_session.verified_seconds + v_credit);',
    'v_verified := least(86400, v_session.verified_seconds + v_credit);'
  );

  v_heartbeat_definition := pg_catalog.regexp_replace(
    v_heartbeat_definition,
    '  if coalesce\(v_is_short, false\) then.*end;\r?\n\$function\$\r?\n$',
    '  return pg_catalog.jsonb_build_object(' || E'\n' ||
    '    ''counted_now'', false,' || E'\n' ||
    '    ''awaiting_completion'', true,' || E'\n' ||
    '    ''verified_seconds'', v_verified' || E'\n' ||
    '  );' || E'\n' ||
    'end;' || E'\n' ||
    '$function$',
    'n'
  );

  if position('awaiting_completion' in v_heartbeat_definition) = 0
     or position('-- Serialize the per-user daily cap' in v_heartbeat_definition) > 0 then
    raise exception 'Could not switch all video heartbeats to accumulate-only mode.';
  end if;

  execute v_heartbeat_definition;

  v_complete_definition := pg_catalog.pg_get_functiondef(
    'private.creator_complete_content_view_session(uuid,numeric,numeric)'::regprocedure
  );

  if position('p_duration_seconds > 600' in v_complete_definition) = 0
     or position('p_position_seconds > 600' in v_complete_definition) = 0
     or position('if not found or not coalesce(v_is_short, false) then' in v_complete_definition) = 0
     or position('v_verified := least(600, v_session.verified_seconds + v_credit);' in v_complete_definition) = 0 then
    raise exception 'Unexpected completion function; migration stopped.';
  end if;

  v_complete_definition := replace(v_complete_definition, 'p_duration_seconds > 600', 'p_duration_seconds > 86400');
  v_complete_definition := replace(v_complete_definition, 'p_position_seconds > 600', 'p_position_seconds > 86400');
  v_complete_definition := replace(
    v_complete_definition,
    'if not found or not coalesce(v_is_short, false) then',
    'if not found or (v_owner = v_user and not coalesce(v_is_short, false)) then'
  );
  v_complete_definition := replace(
    v_complete_definition,
    'v_verified := least(600, v_session.verified_seconds + v_credit);',
    'v_verified := least(86400, v_session.verified_seconds + v_credit);'
  );
  v_complete_definition := replace(
    v_complete_definition,
    '  v_today date;',
    '  v_today date;' || E'\n  v_daily_views integer;'
  );

  v_complete_definition := replace(
    v_complete_definition,
    '  v_today := (v_now at time zone ''America/Bogota'')::date;' || E'\n\n  insert into public.creator_content_views',
    '  v_today := (v_now at time zone ''America/Bogota'')::date;' || E'\n\n' ||
    '  if not coalesce(v_is_short, false) then' || E'\n' ||
    '    perform pg_catalog.pg_advisory_xact_lock(' || E'\n' ||
    '      pg_catalog.hashtextextended(v_user::text, 742913)' || E'\n' ||
    '    );' || E'\n\n' ||
    '    select count(*)::integer' || E'\n' ||
    '      into v_daily_views' || E'\n' ||
    '    from public.creator_content_views v' || E'\n' ||
    '    where v.viewer_id = v_user' || E'\n' ||
    '      and v.view_day = v_today;' || E'\n\n' ||
    '    if v_daily_views >= 200 then' || E'\n' ||
    '      update private.creator_content_view_sessions s' || E'\n' ||
    '        set counted_at = v_now,' || E'\n' ||
    '            last_heartbeat_at = v_now,' || E'\n' ||
    '            last_position_seconds = p_position_seconds,' || E'\n' ||
    '            verified_seconds = v_verified' || E'\n' ||
    '      where s.session_id = p_session_id;' || E'\n\n' ||
    '      return pg_catalog.jsonb_build_object(' || E'\n' ||
    '        ''counted_now'', false,' || E'\n' ||
    '        ''daily_limit_reached'', true,' || E'\n' ||
    '        ''view_count'', v_view_count,' || E'\n' ||
    '        ''verified_seconds'', v_verified' || E'\n' ||
    '      );' || E'\n' ||
    '    end if;' || E'\n' ||
    '  end if;' || E'\n\n' ||
    '  insert into public.creator_content_views'
  );

  v_complete_definition := replace(
    v_complete_definition,
    '  )' || E'\n' ||
    '  returning id into v_inserted_view_id;',
    '  )' || E'\n' ||
    '  on conflict (content_id, viewer_id, view_day) do nothing' || E'\n' ||
    '  returning id into v_inserted_view_id;'
  );

  if position('v_daily_views integer;' in v_complete_definition) = 0
     or position('v_daily_views >= 200' in v_complete_definition) = 0
     or position('on conflict (content_id, viewer_id, view_day) do nothing' in v_complete_definition) = 0
     or position('p_duration_seconds > 86400' in v_complete_definition) = 0 then
    raise exception 'Could not safely transform the completion function.';
  end if;

  execute v_complete_definition;

  comment on function private.creator_heartbeat_content_view_session(uuid, numeric) is
    'Accumulates server-verified playback for public Creator videos without counting a view. A view is inserted only after the media reaches its end and completion is verified.';

  comment on function private.creator_complete_content_view_session(uuid, numeric, numeric) is
    'Counts one public Creator video view only after playback reaches the actual media end and server-verified advancing playback covers the completed duration.';
end;
$migration$;
