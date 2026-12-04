-- Use the immutable Founder singleton for high-privilege PeakStyle operations.
-- The service-role RPC receives an actor ID explicitly, so compare that ID to
-- the private singleton rather than trusting mutable public profile metadata.

begin;

create or replace function public.admin_remove_community_nameplate(
  p_cosmetic_id text,
  p_actor_user_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := p_actor_user_id;
  v_metadata jsonb;
  v_storage_path text;
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' or v_user_id is null then
    raise exception 'Not authorized' using errcode = '42501';
  end if;

  if not exists (
    select 1
    from private.community_founder_control founder
    where founder.singleton = true
      and founder.founder_user_id = v_user_id
  ) then
    raise exception 'Only the immutable platform Founder may remove nameplates'
      using errcode = '42501';
  end if;

  if p_cosmetic_id is null
     or char_length(p_cosmetic_id) > 64
     or p_cosmetic_id !~ '^(nameplate-[0-9a-f-]{36}|plate-[a-z0-9][a-z0-9-]{1,62})$' then
    raise exception 'Invalid nameplate id' using errcode = '22023';
  end if;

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

  delete from public.user_profile_cosmetic_equipment
  where cosmetic_id = p_cosmetic_id
    and slot = 'nameplate';

  delete from public.user_profile_cosmetics
  where cosmetic_id = p_cosmetic_id;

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

commit;
