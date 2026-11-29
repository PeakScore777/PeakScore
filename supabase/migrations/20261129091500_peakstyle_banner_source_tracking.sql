-- Track which collection banner is currently mounted on a member profile.
-- This makes the collection selection idempotent instead of comparing copied
-- storage paths on every click.
alter table public.community_member_profiles
  add column if not exists banner_poster_id uuid;

do $migration$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'community_member_profiles_banner_poster_id_fkey'
      and conrelid = 'public.community_member_profiles'::regclass
  ) then
    alter table public.community_member_profiles
      add constraint community_member_profiles_banner_poster_id_fkey
      foreign key (banner_poster_id)
      references public.community_poster_collection(id)
      on delete set null;
  end if;
end;
$migration$;

create or replace function public.clear_stale_banner_poster_source()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  -- If a profile banner is changed outside the collection-apply endpoint,
  -- drop the source identity so the UI does not report a stale "In use" item.
  if new.banner_path is distinct from old.banner_path
     and new.banner_poster_id is not distinct from old.banner_poster_id then
    new.banner_poster_id := null;
  end if;
  return new;
end;
$function$;

drop trigger if exists community_member_profiles_clear_banner_poster_source
  on public.community_member_profiles;

create trigger community_member_profiles_clear_banner_poster_source
before update of banner_path on public.community_member_profiles
for each row execute function public.clear_stale_banner_poster_source();

-- Backfill source IDs for already-applied collection banners by matching the
-- exact copied object size and ETag. No Storage files are modified.
update public.community_member_profiles as profile
set banner_poster_id = poster.id
from public.community_poster_collection as poster
join storage.objects as source_object
  on source_object.bucket_id = 'community-poster-collection'
 and source_object.name = poster.file_path
where poster.is_active = true
  and profile.banner_path is not null
  and profile.banner_poster_id is null
  and source_object.metadata->>'eTag' = (
    select profile_object.metadata->>'eTag'
    from storage.objects as profile_object
    where profile_object.bucket_id = 'community-profile-banners'
      and profile_object.name = profile.banner_path
    limit 1
  )
  and source_object.metadata->>'size' = (
    select profile_object.metadata->>'size'
    from storage.objects as profile_object
    where profile_object.bucket_id = 'community-profile-banners'
      and profile_object.name = profile.banner_path
    limit 1
  );
