-- Animated nameplate uploads for the existing PeakStyle cosmetic inventory.
-- Uploads are performed only by the authenticated server API using service_role.

begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'community-profile-nameplates',
  'community-profile-nameplates',
  true,
  8388608,
  array['video/mp4', 'video/webm']::text[]
)
on conflict (id) do update set
  public = true,
  file_size_limit = 8388608,
  allowed_mime_types = array['video/mp4', 'video/webm']::text[];

-- The service-role API is the only writer for admin-uploaded nameplate rows.
grant usage on schema public to service_role;
grant select, insert, update, delete
  on table public.community_profile_cosmetics
  to service_role;
grant select
  on table public.user_profile_cosmetics, public.user_profile_cosmetic_equipment
  to service_role;

comment on table public.community_profile_cosmetics is
  'PeakStyle profile cosmetics, including static and animated nameplates uploaded through the protected admin API.';

commit;
;
