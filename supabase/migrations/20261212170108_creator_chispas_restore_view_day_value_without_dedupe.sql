-- Preserve the Colombia calendar date on each view row after removing
-- the per-account/per-day deduplication logic.

do $migration$
declare
  v_definition text;
begin
  v_definition := pg_catalog.pg_get_functiondef(
    'private.creator_heartbeat_content_view_session(uuid,numeric)'::regprocedure
  );

  if position('  insert into public.creator_content_views (id, content_id, viewer_id, viewed_at, view_day)' in v_definition) = 0 then
    raise exception 'Could not locate the view insert; migration stopped.';
  end if;

  if position('v_today := (v_now at time zone ''America/Bogota'')::date;' in v_definition) > 0 then
    raise exception 'View-day assignment already exists; migration stopped.';
  end if;

  v_definition := replace(
    v_definition,
    '  insert into public.creator_content_views (id, content_id, viewer_id, viewed_at, view_day)',
    '  v_today := (v_now at time zone ''America/Bogota'')::date;' || E'\n\n  insert into public.creator_content_views (id, content_id, viewer_id, viewed_at, view_day)'
  );

  if position('v_today := (v_now at time zone ''America/Bogota'')::date;' in v_definition) = 0 then
    raise exception 'View-day assignment was not inserted; migration stopped.';
  end if;

  execute v_definition || ';';
end;
$migration$;
