-- Remove the retired Founder Tech demo nameplate from every migrated environment.
-- It was never purchased or equipped in the active project; remove dependent
-- rows defensively so this cleanup remains deterministic on older deployments.

begin;

delete from public.user_profile_cosmetic_equipment
where cosmetic_id = 'plate-founder-tech';

delete from public.user_profile_cosmetics
where cosmetic_id = 'plate-founder-tech';

delete from public.community_profile_cosmetics
where id = 'plate-founder-tech'
  and category = 'nameplate';

commit;;
