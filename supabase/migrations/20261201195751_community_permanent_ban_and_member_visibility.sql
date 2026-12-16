-- Permanent PeakScore Community bans:
-- * distinct "ban" restriction (separate from kick and timeout)
-- * hide banned/kicked profiles from every community member roster via RLS
-- * block their community access and return a private self-status for the ban screen
-- * only the immutable PeakScore platform admin may issue permanent bans

begin;

alter table private.community_member_restrictions
  drop constraint if exists community_member_restrictions_restriction_type_check,
  drop constraint if exists community_member_restriction_expiry_check;

alter table private.community_member_restrictions
  add constraint community_member_restrictions_restriction_type_check
    check (restriction_type in ('kick','ban','timeout')),
  add constraint community_member_restriction_expiry_check
    check (
      (restriction_type in ('kick','ban') and expires_at is null)
      or (restriction_type = 'timeout' and expires_at is not null)
    );

create or replace function private.is_community_member_blocked(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select p_user_id is not null and exists (
    select 1
    from private.community_member_restrictions restriction
    where restriction.user_id = p_user_id
      and restriction.restriction_type in ('kick','ban')
      and restriction.revoked_at is null
      and (restriction.expires_at is null or restriction.expires_at > clock_timestamp())
  );
$function$;

revoke all on function private.is_community_member_blocked(uuid) from public, anon, authenticated, service_role;
grant execute on function private.is_community_member_blocked(uuid) to authenticated;

create or replace function private.is_community_kicked()
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select auth.uid() is not null
    and not private.is_community_founder()
    and private.is_community_member_blocked(auth.uid());
$function$;

revoke all on function private.is_community_kicked() from public, anon, authenticated, service_role;
grant execute on function private.is_community_kicked() to authenticated;

-- A member can still read their own profile so the restriction state remains
-- recoverable, but other members cannot discover banned/kicked users in rosters
-- or open their profile cards.
drop policy if exists community_member_profiles_read_authenticated
  on public.community_member_profiles;

create policy community_member_profiles_read_authenticated
  on public.community_member_profiles
  for select
  to authenticated
  using (
    (select auth.uid()) is not null
    and (
      user_id = (select auth.uid())
      or not private.is_community_member_blocked(user_id)
    )
  );

-- Safe, self-only status endpoint. No caller can ask about another user.
create or replace function public.get_my_community_access_status()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_restriction record;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  if private.is_platform_admin() then
    return jsonb_build_object(
      'blocked', false,
      'restriction_type', null,
      'reason', null,
      'issued_at', null,
      'expires_at', null
    );
  end if;

  select restriction_type, reason, issued_at, expires_at
    into v_restriction
  from private.community_member_restrictions
  where user_id = v_user_id
    and revoked_at is null
    and (
      restriction_type in ('kick','ban')
      or (restriction_type = 'timeout' and expires_at > clock_timestamp())
    )
  order by issued_at desc
  limit 1;

  if not found then
    return jsonb_build_object(
      'blocked', false,
      'restriction_type', null,
      'reason', null,
      'issued_at', null,
      'expires_at', null
    );
  end if;

  return jsonb_build_object(
    'blocked', v_restriction.restriction_type in ('kick','ban'),
    'restriction_type', v_restriction.restriction_type,
    'reason', v_restriction.reason,
    'issued_at', v_restriction.issued_at,
    'expires_at', v_restriction.expires_at
  );
end;
$function$;

revoke all on function public.get_my_community_access_status() from public, anon;
grant execute on function public.get_my_community_access_status() to authenticated;

-- Community moderators may kick or timeout. Only the platform owner can ban
-- permanently. Both kick and ban block Community entry until a Founder restores access.
create or replace function public.moderate_community_member(
  p_target_user_id uuid,
  p_action text,
  p_reason text default '',
  p_duration_minutes integer default null
)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_actor uuid := auth.uid();
  v_reason text := btrim(coalesce(p_reason, ''));
  v_expires_at timestamptz;
  v_is_platform_admin boolean := private.is_platform_admin();
begin
  if v_actor is null or not private.can_manage_community() then
    raise exception 'Only the platform admin or a community administrator can moderate members'
      using errcode = '42501';
  end if;

  if p_target_user_id is null or p_target_user_id = v_actor then
    raise exception 'Invalid moderation target' using errcode = '22023';
  end if;

  if p_action is null or p_action not in ('ban','kick','timeout') then
    raise exception 'Unsupported moderation action' using errcode = '42501';
  end if;

  if p_action = 'ban' and not v_is_platform_admin then
    raise exception 'Only the PeakScore platform admin can issue a permanent community ban'
      using errcode = '42501';
  end if;

  if exists (
    select 1
    from private.community_founder_control owner_control
    where owner_control.singleton = true
      and owner_control.founder_user_id = p_target_user_id
  ) then
    raise exception 'The platform admin cannot be moderated'
      using errcode = '42501';
  end if;

  if not v_is_platform_admin and exists (
    select 1
    from public.community_member_roles protected_role
    where protected_role.user_id = p_target_user_id
      and protected_role.role_key in ('fundador','administrador','moderador','profesor','docente')
  ) then
    raise exception 'Community administrators can only moderate ordinary members'
      using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.profiles profile where profile.id = p_target_user_id
  ) then
    raise exception 'Target profile not found' using errcode = '22023';
  end if;

  if char_length(v_reason) < 3 or char_length(v_reason) > 500 then
    raise exception 'A moderation reason between 3 and 500 characters is required'
      using errcode = '22023';
  end if;

  if p_action in ('ban','kick') then
    if p_duration_minutes is not null then
      raise exception 'Permanent ban or kick does not accept a duration'
        using errcode = '22023';
    end if;
    v_expires_at := null;
  else
    if p_duration_minutes is null or p_duration_minutes < 1 or p_duration_minutes > 40320 then
      raise exception 'Timeout must last between 1 minute and 28 days'
        using errcode = '22023';
    end if;
    v_expires_at := clock_timestamp() + make_interval(mins => p_duration_minutes);
  end if;

  insert into private.community_member_restrictions
    (user_id, restriction_type, reason, issued_by, issued_at, expires_at, revoked_by, revoked_at, revocation_reason)
  values
    (p_target_user_id, p_action, v_reason, v_actor, clock_timestamp(), v_expires_at, null, null, null)
  on conflict (user_id) do update
  set restriction_type = excluded.restriction_type,
      reason = excluded.reason,
      issued_by = excluded.issued_by,
      issued_at = excluded.issued_at,
      expires_at = excluded.expires_at,
      revoked_by = null,
      revoked_at = null,
      revocation_reason = null;

  insert into private.community_security_audit
    (actor_user_id, target_user_id, action_key, reason, details)
  values (
    v_actor,
    p_target_user_id,
    case
      when p_action = 'ban' then 'member_banned'
      when p_action = 'kick' then 'member_kicked'
      else 'member_timed_out'
    end,
    v_reason,
    jsonb_build_object(
      'restriction_type', p_action,
      'duration_minutes', p_duration_minutes,
      'expires_at', v_expires_at
    )
  );

  return v_expires_at;
end;
$function$;

revoke all on function public.moderate_community_member(uuid,text,text,integer) from public, anon;
grant execute on function public.moderate_community_member(uuid,text,text,integer) to authenticated;

commit;
;
