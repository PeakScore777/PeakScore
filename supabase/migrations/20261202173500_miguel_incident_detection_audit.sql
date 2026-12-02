-- Add an append-only central audit entry when MIGUEL opens a new incident.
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
    'security_incident_detected',
    'security_incident_resolved'
  ));

create or replace function private.audit_miguel_incident_detection()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_founder_id uuid;
begin
  select founder.founder_user_id
    into v_founder_id
  from private.community_founder_control founder
  where founder.singleton = true
  limit 1;

  if v_founder_id is null then
    raise exception 'MIGUEL incident audit requires the configured Founder'
      using errcode = '23502';
  end if;

  insert into private.community_security_audit (
    actor_user_id, target_user_id, action_key, reason, details
  )
  values (
    v_founder_id,
    null,
    'security_incident_detected',
    'MIGUEL abrió un incidente de seguridad por una ráfaga de altas recientes.',
    jsonb_build_object(
      'incident_id', new.id,
      'guardian', 'miguel',
      'incident_key', new.incident_key,
      'severity', new.severity,
      'observed_count', new.observed_count,
      'threshold_count', new.threshold_count,
      'window_seconds', new.window_seconds,
      'started_at', new.started_at,
      'expires_at', new.expires_at,
      'automated', true,
      'automated_by', 'miguel',
      'evidence', new.evidence
    )
  );

  return new;
end;
$function$;

revoke all on function private.audit_miguel_incident_detection()
  from public, anon, authenticated, service_role;

drop trigger if exists community_miguel_incident_audit_insert
  on private.community_miguel_incidents;
create trigger community_miguel_incident_audit_insert
after insert on private.community_miguel_incidents
for each row
execute function private.audit_miguel_incident_detection();

comment on function private.audit_miguel_incident_detection() is
  'Writes a Founder-attributed, append-only audit record whenever MIGUEL opens a new security incident. Only IDs, timestamps and non-message detection metadata are recorded.';

commit;
