-- Count each separately verified Chispas playback session, including repeat
-- loops and repeat views from the same account. There is no daily dedupe or
-- daily count cap for Chispas. Other Creator content keeps its existing rules.

do $migration$
declare
  v_start_definition text;
  v_heartbeat_definition text;
begin
  v_start_definition := pg_catalog.pg_get_functiondef(
    'private.creator_start_content_view_session(uuid)'::regprocedure
  );
  v_heartbeat_definition := pg_catalog.pg_get_functiondef(
    'private.creator_heartbeat_content_view_session(uuid,numeric)'::regprocedure
  );

  if position('One view per account/content per Colombia calendar day.' in v_start_definition) = 0
     or position('v_recent_sessions >= 12' in v_start_definition) = 0
     or position('v_daily_views >= 200' in v_heartbeat_definition) = 0
     or position('on conflict (content_id, viewer_id, view_day) do nothing' in v_heartbeat_definition) = 0 then
    raise exception 'Unexpected playback view functions. Migration stopped without modifying them.';
  end if;

  v_start_definition := pg_catalog.regexp_replace(
    v_start_definition,
    '(?s)  -- One view per account/content per Colombia calendar day\..*?  -- Serialize session creation for this account to prevent parallel rate-limit bypass\.',
    '  -- Every verified playback cycle can create its own view.' || E'\n  -- Serialize session creation for this account to prevent parallel rate-limit bypass.',
    'g'
  );

  v_start_definition := replace(
    v_start_definition,
    'v_recent_sessions >= 12',
    'v_recent_sessions >= 1200'
  );

  v_heartbeat_definition := replace(
    v_heartbeat_definition,
    'v_elapsed < (case when coalesce(v_is_short, false) then 2 else 8 end)',
    'v_elapsed < (case when coalesce(v_is_short, false) then 0.75 else 8 end)'
  );
  v_heartbeat_definition := replace(
    v_heartbeat_definition,
    'then 3 else 30 end',
    'then 1 else 30 end'
  );
  v_heartbeat_definition := pg_catalog.regexp_replace(
    v_heartbeat_definition,
    '(?s)  -- Serialize the per-user daily cap across multiple sessions/tabs\..*?  insert into public\.creator_content_views',
    '  insert into public.creator_content_views',
    'g'
  );
  v_heartbeat_definition := replace(
    v_heartbeat_definition,
    'on conflict (content_id, viewer_id, view_day) do nothing',
    ''
  );

  if position('One view per account/content per Colombia calendar day.' in v_start_definition) > 0
     or position('v_recent_sessions >= 1200' in v_start_definition) = 0
     or position('v_daily_views >= 200' in v_heartbeat_definition) > 0
     or position('on conflict (content_id, viewer_id, view_day) do nothing' in v_heartbeat_definition) > 0
     or position('then 1 else 30 end' in v_heartbeat_definition) = 0
     or position('then 0.75 else 8 end' in v_heartbeat_definition) = 0 then
    raise exception 'A view-deduplication or daily-cap rule remains. Migration stopped.';
  end if;

  drop index if exists public.creator_content_views_content_viewer_day_uidx;

  execute v_start_definition || ';';
  execute v_heartbeat_definition || ';';

  comment on function private.creator_start_content_view_session(uuid) is
    'Starts a separate authenticated playback session for each Chispa loop. Repeated views by the same viewer are allowed; normal Creator content owner previews remain excluded.';
  comment on function private.creator_heartbeat_content_view_session(uuid, numeric) is
    'Counts one Chispa view per verified playback session after 1 verified second. No per-viewer daily cap or dedupe. Normal Creator content keeps the 30-second threshold.';
end;
$migration$;
