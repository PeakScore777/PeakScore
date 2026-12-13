-- Allow verified completed playback to count when the viewer is also the
-- owner of a standard Creator video. This is still one account/video/day,
-- and the view is only inserted by the completion RPC after full playback.

do $migration$
declare
  v_start_definition text;
  v_heartbeat_definition text;
  v_complete_definition text;
begin
  v_start_definition := pg_catalog.pg_get_functiondef(
    'private.creator_start_content_view_session(uuid)'::regprocedure
  );
  v_heartbeat_definition := pg_catalog.pg_get_functiondef(
    'private.creator_heartbeat_content_view_session(uuid,numeric)'::regprocedure
  );
  v_complete_definition := pg_catalog.pg_get_functiondef(
    'private.creator_complete_content_view_session(uuid,numeric,numeric)'::regprocedure
  );

  if position('v_owner = v_user and not coalesce(v_is_short, false)' in v_start_definition) = 0
     or position('v_owner = v_user and not coalesce(v_is_short, false)' in v_heartbeat_definition) = 0
     or position('v_owner = v_user and not coalesce(v_is_short, false)' in v_complete_definition) = 0 then
    raise exception 'Expected creator self-view exclusions were not found in all three functions.';
  end if;

  v_start_definition := pg_catalog.regexp_replace(
    v_start_definition,
    'if v_owner = v_user and not coalesce\(v_is_short, false\) then[[:space:]]+return null;[[:space:]]+end if;',
    '-- Owner playback is eligible too; it still requires fully verified playback at completion.',
    'g'
  );

  v_heartbeat_definition := replace(
    v_heartbeat_definition,
    'if not found or (v_owner = v_user and not coalesce(v_is_short, false)) then',
    'if not found then'
  );

  v_complete_definition := replace(
    v_complete_definition,
    'if not found or (v_owner = v_user and not coalesce(v_is_short, false)) then',
    'if not found then'
  );

  if position('v_owner = v_user and not coalesce(v_is_short, false)' in v_start_definition) > 0
     or position('v_owner = v_user and not coalesce(v_is_short, false)' in v_heartbeat_definition) > 0
     or position('v_owner = v_user and not coalesce(v_is_short, false)' in v_complete_definition) > 0 then
    raise exception 'A creator self-view exclusion remains after transformation.';
  end if;

  execute v_start_definition;
  execute v_heartbeat_definition;
  execute v_complete_definition;

  comment on function private.creator_start_content_view_session(uuid) is
    'Starts server-verified sessions for public or unlisted free Creator videos. Owner and non-owner playback are both eligible; views are counted only after completed playback.';
  comment on function private.creator_heartbeat_content_view_session(uuid, numeric) is
    'Accumulates server-verified advancing playback for public or unlisted free Creator videos without counting a view.';
  comment on function private.creator_complete_content_view_session(uuid, numeric, numeric) is
    'Counts one verified completed playback per account/video/day for public or unlisted free Creator videos, including owner playback.';
end;
$migration$;
