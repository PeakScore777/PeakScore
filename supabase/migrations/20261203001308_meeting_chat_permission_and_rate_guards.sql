begin;

-- Preserve the same @everyone privilege boundary as regular community chat.
create or replace function public.can_use_community_meeting_everyone(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select p_user_id is not null
    and (
      exists (
        select 1
        from private.community_founder_control founder_control
        where founder_control.singleton = true
          and founder_control.founder_user_id = p_user_id
      )
      or exists (
        select 1
        from public.community_member_roles member_role
        where member_role.user_id = p_user_id
          and member_role.role_key = 'administrador'
      )
    );
$function$;

revoke all on function public.can_use_community_meeting_everyone(uuid)
  from public, anon, authenticated;
grant execute on function public.can_use_community_meeting_everyone(uuid)
  to service_role;


-- Reuse the exact per-user, per-minute message bucket used by community_messages.
-- A meeting post consumes the same 12-message allowance as a text-channel post.
create or replace function public.consume_community_meeting_message_rate_limit(p_user_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_window_start timestamptz;
  v_count integer;
begin
  if coalesce(nullif(auth.jwt() ->> 'role', ''),
              nullif(current_setting('request.jwt.claim.role', true), ''),
              '') <> 'service_role' then
    raise exception 'Only the trusted server may consume meeting chat rate limits'
      using errcode = '42501';
  end if;

  if p_user_id is null then
    raise exception 'Invalid meeting chat rate limit user' using errcode = '22023';
  end if;

  v_window_start := to_timestamp(
    floor(extract(epoch from clock_timestamp()) / 60) * 60
  );

  insert into private.community_rate_limits (
    user_id, action_key, window_start, action_count
  )
  values (p_user_id, 'message', v_window_start, 1)
  on conflict (user_id, action_key)
  do update set
    action_count = case
      when private.community_rate_limits.window_start = excluded.window_start
        then private.community_rate_limits.action_count + 1
      else 1
    end,
    window_start = excluded.window_start
  returning action_count into v_count;

  return v_count <= 12;
end;
$function$;

revoke all on function public.consume_community_meeting_message_rate_limit(uuid)
  from public, anon, authenticated;
grant execute on function public.consume_community_meeting_message_rate_limit(uuid)
  to service_role;

commit;
;
