-- Superseded before production rollout by
-- 20261204180555_community_presence_and_space_permission_revocation.sql.
-- The connected production migration ledger does not contain this version.
-- Keep this migration as a no-op so future db push runs cannot add a second,
-- broader permissive Presence policy beside the final global-space policy.

begin;
commit;
