-- Record Founder resolution of MIGUEL incidents in the private security audit.
begin;

alter table private.community_security_audit
  drop constraint if exists community_security_audit_action_key_check;

alter table private.community_security_audit
  add constraint community_security_audit_action_key_check
  check (action_key in (
    'founder_role_assigned',
    'founder_role_revoked',
    'member_kicked',
    'member_timed_out',
    'member_restriction_cleared',
    'security_incident_resolved'
  ));

create or replace function public.resolve_miguel_security_incident(
  p_incident_id uuid,
  p_resolution text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_resolution text := btrim(coalesce(p_resolution, ''));
  v_resolved_id uuid;
begin
  if not private.is_platform_admin() then
    raise exception 'Only the platform owner can resolve MIGUEL incidents'
      using errcode = '42501';
  end if;

  if p_incident_id is null
     or char_length(v_resolution) < 3
     or char_length(v_resolution) > 500 then
    raise exception 'Invalid MIGUEL incident or resolution'
      using errcode = '22023';
  end if;

  update private.community_miguel_incidents
  set status = 'resolved',
      resolved_at = clock_timestamp(),
      resolved_by = auth.uid(),
      resolution = v_resolution
  where id = p_incident_id
    and status = 'active'
  returning id into v_resolved_id;

  if v_resolved_id is null then
    return false;
  end if;

  insert into private.community_security_audit (
    actor_user_id, target_user_id, action_key, reason, details
  )
  values (
    auth.uid(),
    null,
    'security_incident_resolved',
    v_resolution,
    jsonb_build_object(
      'incident_id', v_resolved_id,
      'guardian', 'miguel',
      'incident_key', 'join_raid',
      'status', 'resolved'
    )
  );

  return true;
end;
$function$;

revoke all on function public.resolve_miguel_security_incident(uuid, text)
  from public, anon;
grant execute on function public.resolve_miguel_security_incident(uuid, text)
  to authenticated;

comment on function public.resolve_miguel_security_incident(uuid, text) is
  'Founder-only incident resolution. Closes MIGUEL incident and writes a private security audit event with the resolution note in the same transaction.';

commit;
