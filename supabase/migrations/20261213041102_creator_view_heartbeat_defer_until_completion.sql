-- Remove the legacy 30-second view insertion branch from the heartbeat.
-- All content types must wait for creator_complete_content_view_session.

do $migration$
declare
  v_heartbeat_definition text;
  v_start integer;
  v_function_end integer;
begin
  v_heartbeat_definition := pg_catalog.pg_get_functiondef(
    'private.creator_heartbeat_content_view_session(uuid,numeric)'::regprocedure
  );

  v_start := position('if coalesce(v_is_short, false) then' in v_heartbeat_definition);
  if v_start = 0 then
    if position('awaiting_completion' in v_heartbeat_definition) > 0
       and position('insert into public.creator_content_views' in v_heartbeat_definition) = 0 then
      return;
    end if;
    raise exception 'Could not locate the old heartbeat counting branch.';
  end if;

  v_function_end := v_start + position('$function$' in pg_catalog.substr(v_heartbeat_definition, v_start)) - 1;
  if v_function_end < v_start then
    raise exception 'Could not locate the heartbeat function terminator.';
  end if;

  if position('v_verified := least(86400, v_session.verified_seconds + v_credit);' in v_heartbeat_definition) = 0 then
    raise exception 'Playback credit cap was not expanded; migration stopped.';
  end if;

  v_heartbeat_definition :=
    pg_catalog.left(v_heartbeat_definition, v_start - 1)
    || '  return pg_catalog.jsonb_build_object(' || E'\n'
    || '    ''counted_now'', false,' || E'\n'
    || '    ''awaiting_completion'', true,' || E'\n'
    || '    ''verified_seconds'', v_verified' || E'\n'
    || '  );' || E'\n'
    || 'end;' || E'\n'
    || pg_catalog.substr(v_heartbeat_definition, v_function_end);

  if position('awaiting_completion' in v_heartbeat_definition) = 0
     or position('insert into public.creator_content_views' in v_heartbeat_definition) > 0
     or position('if v_verified < 30 then' in v_heartbeat_definition) > 0
     or position('if coalesce(v_is_short, false) then' in v_heartbeat_definition) > 0 then
    raise exception 'Heartbeat function still contains a view insertion path.';
  end if;

  execute v_heartbeat_definition;

  comment on function private.creator_heartbeat_content_view_session(uuid, numeric) is
    'Accumulates server-verified playback for all public Creator videos without counting a view. A view is inserted only by the completion function after the media reaches its end.';
end;
$migration$;
