create or replace function private.get_public_creator_channel_profile(p_creator_id uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $function$
declare v_profile jsonb;
begin
  if auth.uid() is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;
  if p_creator_id is null then return null; end if;

  if not exists (
    select 1 from public.creator_contents c
    where c.owner_id = p_creator_id
      and c.publication_status = 'published'
      and c.visibility in ('public', 'unlisted')
  ) then return null; end if;

  select pg_catalog.jsonb_build_object(
    'id', p.id,
    'full_name', p.full_name,
    'avatar_url', p.avatar_url,
    'profile_banner_url', p.profile_banner_url,
    'profile_bio', p.profile_bio,
    'creator_rating_avg', p.creator_rating_avg,
    'creator_rating_count', p.creator_rating_count,
    'creator_is_verified', p.creator_is_verified,
    'account_name', cmp.account_name,
    'display_name', cmp.display_name
  )
  into v_profile
  from public.profiles p
  left join public.community_member_profiles cmp on cmp.user_id = p.id
  where p.id = p_creator_id;
  return v_profile;
end;
$function$;

revoke all on function private.get_public_creator_channel_profile(uuid) from public, anon, authenticated;
grant execute on function private.get_public_creator_channel_profile(uuid) to authenticated;

create or replace function public.get_public_creator_channel_profile(p_creator_id uuid)
returns jsonb language sql stable security invoker set search_path = ''
as $function$
  select private.get_public_creator_channel_profile(p_creator_id);
$function$;

revoke all on function public.get_public_creator_channel_profile(uuid) from public, anon;
grant execute on function public.get_public_creator_channel_profile(uuid) to authenticated;
