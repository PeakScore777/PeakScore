-- The view policy allows every fully verified completed playback to count.
-- There is a per-account daily rate cap, but no one-view-per-video/day unique key.
-- Existing data contains legitimate repeated views, so do not add an ON CONFLICT
-- clause that depends on a nonexistent uniqueness constraint.

do $migration$
declare
  v_complete_definition text;
begin
  v_complete_definition := pg_catalog.pg_get_functiondef(
    'private.creator_complete_content_view_session(uuid,numeric,numeric)'::regprocedure
  );

  if position('on conflict (content_id, viewer_id, view_day) do nothing' in v_complete_definition) = 0 then
    if position('insert into public.creator_content_views' in v_complete_definition) > 0
       and position('returning id into v_inserted_view_id' in v_complete_definition) > 0 then
      return;
    end if;
    raise exception 'Expected conflicting ON CONFLICT clause not found.';
  end if;

  v_complete_definition := replace(
    v_complete_definition,
    '  on conflict (content_id, viewer_id, view_day) do nothing' || E'\n',
    ''
  );

  if position('on conflict (content_id, viewer_id, view_day) do nothing' in v_complete_definition) > 0
     or position('returning id into v_inserted_view_id' in v_complete_definition) = 0 then
    raise exception 'Could not safely remove the invalid ON CONFLICT clause.';
  end if;

  execute v_complete_definition;

  comment on function private.creator_complete_content_view_session(uuid, numeric, numeric) is
    'Counts each verified completed playback for public or unlisted free Creator videos, independent of duration. Multiple completed views by the same account are allowed; a per-account daily cap still applies.';
end;
$migration$;
