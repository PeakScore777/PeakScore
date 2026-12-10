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
      profile_bio = v_bio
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
;
