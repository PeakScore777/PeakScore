-- Count a completed Creator video regardless of how short its media duration is.
-- The media must still reach its actual end and pass server-side playback verification.

do $migration$
declare
  v_complete_definition text;
begin
  v_complete_definition := pg_catalog.pg_get_functiondef(
    'private.creator_complete_content_view_session(uuid,numeric,numeric)'::regprocedure
  );

  if position('p_duration_seconds < 0.4' in v_complete_definition) = 0 then
    if position('p_duration_seconds <= 0' in v_complete_definition) > 0 then
      return;
    end if;
    raise exception 'Expected 0.4-second minimum not found; migration stopped.';
  end if;

  v_complete_definition := replace(
    v_complete_definition,
    'p_duration_seconds < 0.4',
    'p_duration_seconds <= 0'
  );

  if position('p_duration_seconds <= 0' in v_complete_definition) = 0
     or position('p_duration_seconds < 0.4' in v_complete_definition) > 0
     or position('p_position_seconds < p_duration_seconds - 0.15' in v_complete_definition) = 0
     or position('v_verified < (p_duration_seconds / 2.25)' in v_complete_definition) = 0 then
    raise exception 'Completion validation was not safely updated.';
  end if;

  execute v_complete_definition;

  comment on function private.creator_complete_content_view_session(uuid, numeric, numeric) is
    'Counts one verified completed playback per account/video/day for public or unlisted free Creator videos, independent of media duration. Requires the native media end position and server-verified advancing playback.';
end;
$migration$;
