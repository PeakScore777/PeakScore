-- Separate PeakScore platform authority from delegated community administration.
-- Platform authority is anchored to the immutable private singleton.
-- Community administrators are regular members with only delegated moderation powers.

begin;

-- On a fresh database, initialize the platform owner only when exactly one
-- profile is marked as the platform admin. Never replace an existing owner.
insert into private.community_founder_control (singleton, founder_user_id)
select true, profile.id
from public.profiles profile
where profile.role = 'admin'
  and (select count(*) from public.profiles where role = 'admin') = 1
on conflict (singleton) do nothing;

comment on table private.community_founder_control is
  'Immutable PeakScore platform-admin identity. Separate from community_member_roles, which stores delegated community roles.';

-- Platform Admin: one immutable owner identity, independent of community role assignments.
create or replace function private.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select auth.uid() is not null and exists (
    select 1
    from private.community_founder_control owner_control
    where owner_control.singleton = true
      and owner_control.founder_user_id = auth.uid()
  );
$function$;

-- Community Admin: a normal member who has explicitly received the
-- administrator role in PeakScore Community. It does not imply platform access.
create or replace function private.is_community_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select auth.uid() is not null and exists (
    select 1
    from public.community_member_roles assignment
    where assignment.user_id = auth.uid()
      and assignment.role_key = 'administrador'
  );
$function$;

-- Moderation is the only privilege shared by the two authority levels.
create or replace function private.can_manage_community()
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select private.is_platform_admin() or private.is_community_admin();
$function$;

-- Backwards-compatible name for existing Founder-only community management
-- functions. Founder now explicitly means the platform owner, never a delegated admin.
create or replace function private.is_community_founder()
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select private.is_platform_admin();
$function$;

revoke all on function private.is_platform_admin() from public, anon, authenticated, service_role;
revoke all on function private.is_community_admin() from public, anon, authenticated, service_role;
revoke all on function private.can_manage_community() from public, anon, authenticated, service_role;
revoke all on function private.is_community_founder() from public, anon, authenticated, service_role;
grant execute on function private.is_platform_admin() to authenticated;
grant execute on function private.is_community_admin() to authenticated;
grant execute on function private.can_manage_community() to authenticated;
grant execute on function private.is_community_founder() to authenticated;

-- Safe client-side check: returns only the caller's own platform-admin status.
create or replace function public.is_current_platform_admin()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $function$
  select private.is_platform_admin();
$function$;

revoke all on function public.is_current_platform_admin() from public, anon;
grant execute on function public.is_current_platform_admin() to authenticated;

-- @everyone is available to platform owner and delegated Community Admins,
-- but not to members, moderators, teachers or other community roles.
create or replace function private.guard_community_everyone_mention_permission()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if new.body ~* '(^|[^[:alnum:]_])@everyone([^[:alnum:]_]|$)'
     and not private.can_manage_community() then
    raise exception 'Only the platform admin or a community administrator can use @everyone'
      using errcode = '42501';
  end if;
  return new;
end;
$function$;

-- Both authority levels can moderate ordinary members. A delegated Community
-- Admin cannot moderate Founder, other admins, moderators, teachers or professors.
-- Platform Admin can manage community staff while the immutable platform owner remains protected.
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

  if p_action is null or p_action not in ('kick', 'timeout') then
    raise exception 'Unsupported moderation action' using errcode = '42501';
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
      and protected_role.role_key in (
        'fundador', 'administrador', 'moderador', 'profesor', 'docente'
      )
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

  if p_action = 'kick' then
    if p_duration_minutes is not null then
      raise exception 'Kick does not accept a duration' using errcode = '22023';
    end if;
    v_expires_at := null;
  elsif p_action = 'timeout' then
    if p_duration_minutes is null or p_duration_minutes < 1 or p_duration_minutes > 40320 then
      raise exception 'Timeout must last between 1 minute and 28 days' using errcode = '22023';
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
    case when p_action = 'kick' then 'member_kicked' else 'member_timed_out' end,
    v_reason,
    jsonb_build_object('duration_minutes', p_duration_minutes, 'expires_at', v_expires_at)
  );

  return v_expires_at;
end;
$function$;

revoke all on function public.moderate_community_member(uuid, text, text, integer) from public, anon;
grant execute on function public.moderate_community_member(uuid, text, text, integer) to authenticated;

commit;
;
