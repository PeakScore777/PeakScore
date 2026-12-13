-- Count every fully verified completed playback for any eligible account.
-- Remove the old 200-views-per-day cutoff. Session creation remains rate-limited
-- (1200 sessions / 5 minutes / account), and video completion still requires
-- the native end position plus server-verified advancing playback.

do $migration$
declare
  v_complete_definition text;
  v_old_block text;
  v_new_block text;
begin
  v_complete_definition := pg_catalog.pg_get_functiondef(
    'private.creator_complete_content_view_session(uuid,numeric,numeric)'::regprocedure
  );

  v_old_block :=
    'if not coalesce(v_is_short, false) then' || E'\n' ||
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
    '  end if;';

  v_new_block :=
    'if not coalesce(v_is_short, false) then' || E'\n' ||
    '    -- Keep view insertion serialized per account without imposing a daily view cap.' || E'\n' ||
    '    perform pg_catalog.pg_advisory_xact_lock(' || E'\n' ||
    '      pg_catalog.hashtextextended(v_user::text, 742913)' || E'\n' ||
    '    );' || E'\n' ||
    '  end if;';

  if position(v_old_block in v_complete_definition) = 0 then
    if position('v_daily_views >= 200' in v_complete_definition) = 0
       and position('daily_limit_reached' in v_complete_definition) = 0 then
      return;
    end if;
    raise exception 'Could not locate exact daily view cap block.';
  end if;

  v_complete_definition := replace(v_complete_definition, v_old_block, v_new_block);
  v_complete_definition := replace(v_complete_definition, '  v_daily_views integer;' || E'\n', '');

  if position('v_daily_views' in v_complete_definition) > 0
     or position('daily_limit_reached' in v_complete_definition) > 0
     or position('>= 200' in v_complete_definition) > 0
     or position('pg_advisory_xact_lock' in v_complete_definition) = 0 then
    raise exception 'Daily cap removal verification failed.';
  end if;

  execute v_complete_definition;

  comment on function private.creator_complete_content_view_session(uuid, numeric, numeric) is
    'Counts every server-verified completed playback by any eligible account for public or unlisted free Creator videos, independent of video duration. No fixed daily view cap. Per-account session creation remains rate limited and playback completion is verified.';
end;
$migration$;
