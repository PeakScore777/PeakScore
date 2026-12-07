-- Prevent deleting a draft row without also removing its private Storage object
-- and reconciling the creator storage budget. A dedicated cleanup RPC can be added later.
revoke delete on table public.creator_contents from authenticated;
