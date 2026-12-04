-- Founder-only settings snapshot for the PeakScore community moderation center.
-- Reads private moderation and security audit rows without exposing either table to clients.

begin;

create or replace function public.get_community_founder_moderation_snapshot(p_limit integer default 80)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_limit integer := greatest(1, least(coalesce(p_limit, 80), 200));
begin
  if auth.uid() is null or not private.is_platform_admin() then
    raise exception 'Only the PeakScore founder can read community moderation history'
      using errcode = '42501';
  end if;

  return jsonb_build_object(
    'restrictions',
    coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', restriction.id,
          'user_id', restriction.user_id,
          'display_name', coalesce(target_profile.display_name, 'Miembro'),
          'restriction_type', restriction.restriction_type,
          'reason', restriction.reason,
          'issued_at', restriction.issued_at,
          'expires_at', restriction.expires_at,
          'revoked_at', restriction.revoked_at,
          'revocation_reason', restriction.revocation_reason,
          'is_active', restriction.revoked_at is null and (
            restriction.restriction_type in ('ban','kick')
            or restriction.expires_at > clock_timestamp()
          )
        )
        order by restriction.issued_at desc
      )
      from (
        select *
        from private.community_member_restrictions
        order by issued_at desc
        limit v_limit
      ) restriction
      left join public.community_member_profiles target_profile
        on target_profile.user_id = restriction.user_id
    ), '[]'::jsonb),
    'audit',
    coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', audit_event.id,
          'action_key', audit_event.action_key,
          'reason', audit_event.reason,
          'details', audit_event.details,
          'created_at', audit_event.created_at,
          'actor_display_name', coalesce(actor_profile.display_name, 'Sistema'),
          'target_display_name', coalesce(target_profile.display_name, '—')
        )
        order by audit_event.created_at desc
      )
      from (
        select *
        from private.community_security_audit
        order by created_at desc
        limit v_limit
      ) audit_event
      left join public.community_member_profiles actor_profile
        on actor_profile.user_id = audit_event.actor_user_id
      left join public.community_member_profiles target_profile
        on target_profile.user_id = audit_event.target_user_id
    ), '[]'::jsonb)
  );
end;
$function$;

revoke all on function public.get_community_founder_moderation_snapshot(integer)
  from public, anon;
grant execute on function public.get_community_founder_moderation_snapshot(integer)
  to authenticated;

comment on function public.get_community_founder_moderation_snapshot(integer) is
  'Founder-only snapshot of recent community restrictions and security audit events. Never exposes the private source tables directly.';

commit;
