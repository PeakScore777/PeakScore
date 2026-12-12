-- Let Chispas verify short views close to the 3-second threshold.
-- Normal Creator content retains the original 8-second heartbeat cadence.

do $migration$
declare
  v_definition text;
begin
  v_definition := pg_catalog.pg_get_functiondef(
    'private.creator_heartbeat_content_view_session(uuid,numeric)'::regprocedure
  );

  if position('if v_elapsed < 8 then' in v_definition) = 0
     or position('v_is_short boolean;' in v_definition) = 0 then
    raise exception 'Unexpected heartbeat definition; migration stopped.';
  end if;

  v_definition := replace(
    v_definition,
    'if v_elapsed < 8 then',
    'if v_elapsed < (case when coalesce(v_is_short, false) then 2 else 8 end) then'
  );

  if position('if v_elapsed < (case when coalesce(v_is_short, false) then 2 else 8 end) then' in v_definition) = 0 then
    raise exception 'Could not safely configure the Chispas heartbeat interval.';
  end if;

  execute v_definition || ';';

  comment on function private.creator_heartbeat_content_view_session(uuid, numeric) is
    'Credits server-verified playback. Chispas uses a 2-second minimum heartbeat and 3 verified seconds to count; normal Creator content keeps its 8-second heartbeat, 30-second threshold and owner-view exclusion.';
end;
$migration$;
