-- Give Creator channel descriptions their own 280-character field.
-- Community continues using profiles.profile_bio with its original 160-character limit.

alter table public.profiles
  add column if not exists creator_profile_bio text not null default '';

update public.profiles
set creator_profile_bio = coalesce(profile_bio, '')
where creator_profile_bio = ''
  and coalesce(profile_bio, '') <> '';

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.profiles'::regclass
      and conname = 'profiles_creator_profile_bio_length'
  ) then
    alter table public.profiles
      add constraint profiles_creator_profile_bio_length
      check (char_length(creator_profile_bio) <= 280);
  end if;
end;
$$;

create or replace function public.update_my_creator_profile(
  p_full_name text,
  p_profile_bio text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user uuid := auth.uid();
  v_name text := pg_catalog.btrim(coalesce(p_full_name, ''));
  v_bio text := pg_catalog.btrim(coalesce(p_profile_bio, ''));
  v_profile_updated boolean := false;
begin
  if v_user is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;

  if pg_catalog.char_length(v_name) not between 2 and 60 then
    raise exception 'creator_name_length_invalid' using errcode = '22023';
  end if;

  if pg_catalog.char_length(v_bio) > 280 then
    raise exception 'creator_bio_too_long' using errcode = '22023';
  end if;

  update public.profiles
  set full_name = v_name,
      creator_profile_bio = v_bio
  where id = v_user;
  v_profile_updated := found;

  if not v_profile_updated then
    return false;
  end if;

  update public.creator_contents
  set creator_name = v_name,
      updated_at = pg_catalog.now()
  where owner_id = v_user;

  return true;
end;
$function$;

revoke all on function public.update_my_creator_profile(text, text) from public, anon;
grant execute on function public.update_my_creator_profile(text, text) to authenticated;

create or replace function private.get_public_creator_channel_profile(p_creator_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_profile jsonb;
begin
  if auth.uid() is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;

  if p_creator_id is null then
    return null;
  end if;

  if not exists (
    select 1
    from public.creator_contents c
    where c.owner_id = p_creator_id
      and c.publication_status = 'published'
      and c.visibility in ('public', 'unlisted')
  ) then
    return null;
  end if;

  select pg_catalog.jsonb_build_object(
    'id', p.id,
    'full_name', p.full_name,
    'avatar_url', p.avatar_url,
    'profile_banner_url', p.profile_banner_url,
    'profile_bio', p.creator_profile_bio,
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
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $function$
  select private.get_public_creator_channel_profile(p_creator_id);
$function$;

revoke all on function public.get_public_creator_channel_profile(uuid) from public, anon;
grant execute on function public.get_public_creator_channel_profile(uuid) to authenticated;
