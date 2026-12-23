-- The server-only PvP claim RPC uses this internal ownership predicate.
grant execute on function private.avatar_owns_offer(uuid, text) to service_role;

-- Cover the offer foreign key for maintenance and history lookups.
create index if not exists el_pvp_pase_reclamos_offer_id_idx
  on public.el_pvp_pase_reclamos (offer_id);
