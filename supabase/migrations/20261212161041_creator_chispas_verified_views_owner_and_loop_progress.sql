-- Chispas count a genuine short-video view after 3 verified playback seconds.
-- Creator self-views are included for Chispas only. Standard Creator content
-- retains the 30-second threshold and continues excluding the owner's own plays.
--
-- Preserve the existing private SECURITY DEFINER implementations (including
-- their grants, fixed search_path, rate limits, daily dedupe and verified-time
-- accounting) and narrowly update the owner/short-video branches.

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

  if position('v_owner uuid;' in v_start_definition) = 0
     or position('A creator''s own plays never count as public views.' in v_start_definition) = 0 then
    raise exception 'Unexpected creator_start_content_view_session definition; migration stopped.';
  end if;

  v_start_definition := replace(
    v_start_definition,
    'v_owner uuid;',
    'v_owner uuid;' || E'\n  v_is_short boolean;'
  );
  v_start_definition := pg_catalog.regexp_replace(
    v_start_definition,
    'select c\.owner_id[[:space:]]+into v_owner',
    'select c.owner_id, c.is_short' || E'\n    into v_owner, v_is_short',
    'g'
  );
  v_start_definition := pg_catalog.regexp_replace(
    v_start_definition,
    '-- A creator''s own plays never count as public views\.[[:space:]]*if v_owner = v_user then',
    '-- Creator plays count only for Chispas; normal Creator content remains excluded.' || E'\n  if v_owner = v_user and not coalesce(v_is_short, false) then',
    'g'
  );

  if position('v_is_short boolean;' in v_start_definition) = 0
     or position('into v_owner, v_is_short' in v_start_definition) = 0
     or position('v_owner = v_user and not coalesce(v_is_short, false)' in v_start_definition) = 0 then
    raise exception 'Could not safely transform creator_start_content_view_session.';
  end if;

  v_heartbeat_definition := replace(
    v_heartbeat_definition,
    'v_owner uuid;',
    'v_owner uuid;' || E'\n  v_is_short boolean;'
  );
  v_heartbeat_definition := pg_catalog.regexp_replace(
    v_heartbeat_definition,
    'select c\.owner_id[[:space:]]+into v_owner',
    'select c.owner_id, c.is_short' || E'\n    into v_owner, v_is_short',
    'g'
  );
  v_heartbeat_definition := replace(
    v_heartbeat_definition,
    'if not found or v_owner = v_user then',
    'if not found or (v_owner = v_user and not coalesce(v_is_short, false)) then'
  );
  v_heartbeat_definition := replace(
    v_heartbeat_definition,
    'v_verified := least(30, v_session.verified_seconds + v_credit);',
    'v_verified := least((case when coalesce(v_is_short, false) then 3 else 30 end), v_session.verified_seconds + v_credit);'
  );
  v_heartbeat_definition := replace(
    v_heartbeat_definition,
    'if v_verified < 30 then',
    'if v_verified < (case when coalesce(v_is_short, false) then 3 else 30 end) then'
  );

  if position('v_is_short boolean;' in v_heartbeat_definition) = 0
     or position('into v_owner, v_is_short' in v_heartbeat_definition) = 0
     or position('v_owner = v_user and not coalesce(v_is_short, false)' in v_heartbeat_definition) = 0
     or position('then 3 else 30 end' in v_heartbeat_definition) = 0 then
    raise exception 'Could not safely transform creator_heartbeat_content_view_session.';
  end if;

  execute v_start_definition || ';';
  execute v_heartbeat_definition || ';';

  comment on function private.creator_start_content_view_session(uuid) is
    'Starts verified playback sessions. Creator self-views are allowed only for public Chispas; normal Creator content remains excluded.';
  comment on function private.creator_heartbeat_content_view_session(uuid, numeric) is
    'Credits server-verified playback. Public Chispas count after 3 verified seconds, including owner views; normal Creator content keeps the 30-second threshold and excludes owner views.';
end;
$migration$;
