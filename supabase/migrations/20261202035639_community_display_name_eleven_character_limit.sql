-- Community display names are limited to eleven characters.
-- Normalize existing rows before validating the updated invariant.
update public.community_member_profiles
set display_name = left(btrim(display_name), 11)
where char_length(btrim(display_name)) > 11;

alter table public.community_member_profiles
  drop constraint if exists community_member_profiles_display_name_length;

alter table public.community_member_profiles
  add constraint community_member_profiles_display_name_length
  check (char_length(btrim(display_name)) between 2 and 11);

-- Keep new accounts created by the auth trigger inside the same invariant.
create or replace function public.handle_new_community_member_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_display_name text;
begin
  v_display_name := left(btrim(coalesce(
    nullif(new.raw_user_meta_data ->> 'full_name', ''),
    nullif(new.raw_user_meta_data ->> 'name', ''),
    nullif(new.raw_user_meta_data ->> 'user_name', ''),
    'Miembro'
  )), 11);

  if char_length(v_display_name) < 2 then
    v_display_name := 'Miembro';
  end if;

  insert into public.community_member_profiles (user_id, display_name)
  values (new.id, v_display_name)
  on conflict (user_id) do nothing;

  return new;
end;
$function$;

revoke all on function public.handle_new_community_member_profile()
  from public, anon, authenticated;;
