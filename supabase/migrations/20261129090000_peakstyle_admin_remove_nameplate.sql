-- Admin-only removal for animated community nameplates.
-- Keep the catalogue row as an inactive tombstone because the private
-- PeakCoin purchase ledger intentionally references community_profile_cosmetics.
create or replace function public.admin_remove_community_nameplate(p_cosmetic_id text, p_actor_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := p_actor_user_id;
  v_role text;
  v_metadata jsonb;
  v_storage_path text;
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' or v_user_id is null then
    raise exception 'Not authorized' using errcode = '42501';
  end if;

  select profile.role into v_role
  from public.profiles as profile
  where profile.id = v_user_id;

  if coalesce(v_role, '') <> 'admin' then
    raise exception 'Only administrators may remove nameplates' using errcode = '42501';
  end if;

  if p_cosmetic_id is null
     or char_length(p_cosmetic_id) > 64
     or p_cosmetic_id !~ '^(nameplate-[0-9a-f-]{36}|plate-[a-z0-9][a-z0-9-]{1,62})

  select cosmetic.metadata
    into v_metadata
  from public.community_profile_cosmetics as cosmetic
  where cosmetic.id = p_cosmetic_id
    and cosmetic.category = 'nameplate'
    and cosmetic.is_active = true
  for update;

  if not found then
    return jsonb_build_object('removed', false, 'storagePath', null);
  end if;

  v_storage_path := v_metadata ->> 'storagePath';

  -- SECURITY DEFINER is required: browser and service-role table writes are
  -- intentionally revoked by the PeakStyle migration.
  delete from public.user_profile_cosmetic_equipment
  where cosmetic_id = p_cosmetic_id
    and slot = 'nameplate';

  delete from public.user_profile_cosmetics
  where cosmetic_id = p_cosmetic_id;

  -- Preserve the catalogue row so purchase-ledger foreign keys remain valid.
  update public.community_profile_cosmetics
  set is_active = false,
      updated_at = now()
  where id = p_cosmetic_id
    and category = 'nameplate';

  return jsonb_build_object(
    'removed', true,
    'storagePath', v_storage_path
  );
end;
$function$;

revoke all on function public.admin_remove_community_nameplate(text, uuid)
  from public, anon, authenticated, service_role;
grant execute on function public.admin_remove_community_nameplate(text, uuid)
  to service_role;
 then
    raise exception 'Invalid nameplate id' using errcode = '22023';
  end if;

  select cosmetic.metadata
    into v_metadata
  from public.community_profile_cosmetics as cosmetic
  where cosmetic.id = p_cosmetic_id
    and cosmetic.category = 'nameplate'
  for update;

  if not found then
    return jsonb_build_object('removed', false, 'storagePath', null);
  end if;

  v_storage_path := v_metadata ->> 'storagePath';

  -- SECURITY DEFINER is required: browser and service-role table writes are
  -- intentionally revoked by the PeakStyle migration.
  delete from public.user_profile_cosmetic_equipment
  where cosmetic_id = p_cosmetic_id
    and slot = 'nameplate';

  delete from public.user_profile_cosmetics
  where cosmetic_id = p_cosmetic_id;

  -- Preserve the catalogue row so purchase-ledger foreign keys remain valid.
  update public.community_profile_cosmetics
  set is_active = false,
      updated_at = now()
  where id = p_cosmetic_id
    and category = 'nameplate';

  return jsonb_build_object(
    'removed', true,
    'storagePath', v_storage_path
  );
end;
$function$;

revoke all on function public.admin_remove_community_nameplate(text, uuid)
  from public, anon, authenticated, service_role;
grant execute on function public.admin_remove_community_nameplate(text, uuid)
  to service_role;
