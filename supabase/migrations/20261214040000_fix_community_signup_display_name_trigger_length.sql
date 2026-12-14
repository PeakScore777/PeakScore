-- Keep community display names within the explicit eleven-character invariant.
-- The registered full name remains stored in public.profiles.full_name and
-- account_name remains independently generated from the registered name.
-- The account-handle trigger previously attempted to insert 32 characters
-- into community_member_profiles.display_name, causing auth.users signup to
-- fail with community_member_profiles_display_name_length (2..11).

create or replace function public.handle_new_community_member_account_name()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_candidate text;
  v_base_handle text;
  v_account_name text;
  v_display_name text;
  v_user_suffix text;
begin
  v_candidate := coalesce(
    nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(btrim(new.raw_user_meta_data ->> 'name'), ''),
    nullif(btrim(new.raw_user_meta_data ->> 'user_name'), ''),
    nullif(btrim(new.raw_user_meta_data ->> 'preferred_username'), ''),
    nullif(btrim(new.raw_user_meta_data ->> 'username'), ''),
    nullif(btrim(new.raw_user_meta_data ->> 'nickname'), ''),
    'Miembro'
  );

  v_base_handle := left(
    coalesce(
      nullif(
        trim(both '-' from regexp_replace(
          translate(v_candidate, 'áéíóúüñÁÉÍÓÚÜÑ', 'aeiouunAEIOUUN'),
          '[^A-Za-z0-9]+',
          '-',
          'g'
        )),
        ''
      ),
      'Miembro'
    ),
    24
  );

  v_user_suffix := right(replace(new.id::text, '-', ''), 6);
  v_account_name := v_base_handle;
  v_display_name := left(v_candidate, 11);

  perform pg_advisory_xact_lock(hashtext(lower(v_base_handle)));

  if exists (
    select 1
    from public.community_member_profiles as existing
    where lower(existing.account_name) = lower(v_account_name)
      and existing.user_id <> new.id
  ) then
    v_account_name := v_base_handle || '-' || v_user_suffix;
  end if;

  if exists (
    select 1
    from public.community_member_profiles as existing
    where lower(existing.account_name) = lower(v_account_name)
      and existing.user_id <> new.id
  ) then
    v_account_name := left(v_base_handle, 18) || '-' ||
      right(replace(new.id::text, '-', ''), 12);
  end if;

  insert into public.community_member_profiles (user_id, display_name, account_name)
  values (new.id, coalesce(nullif(v_display_name, ''), 'Miembro'), v_account_name)
  on conflict (user_id) do update
    set account_name = coalesce(
      nullif(btrim(public.community_member_profiles.account_name), ''),
      excluded.account_name
    );

  return new;
end;
$function$;

revoke all on function public.handle_new_community_member_account_name()
  from public, anon, authenticated;
