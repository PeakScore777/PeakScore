begin;

-- The review queue is written by the SECURITY DEFINER trigger and accessed
-- by the authenticated Founder only through guarded RPCs. No API key role
-- needs direct table access, including service_role.
revoke all on table private.community_guardian_review_queue
  from public, anon, authenticated, service_role;

revoke all on table private.community_guardian_warning_events
  from public, anon, authenticated, service_role;

comment on table private.community_guardian_review_queue is
  'Private Rafael review queue. No API role has direct table privileges; Founder access is exclusively through guarded review RPCs.';
comment on table private.community_guardian_warning_events is
  'Private minimal Rafael warning ledger. No API role has direct table privileges; maintained by the internal guardian trigger.';

commit;
;
