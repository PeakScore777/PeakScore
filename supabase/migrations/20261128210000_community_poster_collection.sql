-- Shared animated profile-banner collection.
-- Authenticated community members can browse and apply posters.
-- Only platform profiles with role='admin' can publish or remove catalogue assets.

begin;

create table if not exists public.community_poster_collection (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  file_path text not null unique,
  content_type text not null,
  file_size_bytes integer not null,
  is_active boolean not null default true,
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  constraint community_poster_collection_title_check
    check (char_length(btrim(title)) between 2 and 36),
  constraint community_poster_collection_content_type_check
    check (
      (content_type = 'video/mp4' and file_path ~ '^[0-9a-f-]{36}[.](mp4)$')
      or
      (content_type = 'video/webm' and file_path ~ '^[0-9a-f-]{36}[.](webm)$')
    ),
  constraint community_poster_collection_size_check
    check (file_size_bytes between 1 and 20971520)
);

create index if not exists community_poster_collection_active_created_idx
  on public.community_poster_collection (created_at desc)
  where is_active = true;

alter table public.community_poster_collection enable row level security;

revoke all on public.community_poster_collection from anon, authenticated;
grant select, insert, update, delete on public.community_poster_collection to authenticated;

drop policy if exists community_poster_collection_read_active on public.community_poster_collection;
create policy community_poster_collection_read_active
  on public.community_poster_collection
  for select to authenticated
  using (
    is_active = true
    or exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'admin'
    )
  );

drop policy if exists community_poster_collection_admin_insert on public.community_poster_collection;
create policy community_poster_collection_admin_insert
  on public.community_poster_collection
  for insert to authenticated
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'admin'
    )
  );

drop policy if exists community_poster_collection_admin_update on public.community_poster_collection;
create policy community_poster_collection_admin_update
  on public.community_poster_collection
  for update to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'admin'
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'admin'
    )
  );

drop policy if exists community_poster_collection_admin_delete on public.community_poster_collection;
create policy community_poster_collection_admin_delete
  on public.community_poster_collection
  for delete to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'admin'
    )
  );

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'community-poster-collection',
  'community-poster-collection',
  true,
  20971520,
  array['video/mp4', 'video/webm']
)
on conflict (id) do update set
  public = true,
  file_size_limit = 20971520,
  allowed_mime_types = array['video/mp4', 'video/webm'];

drop policy if exists community_poster_collection_admin_upload on storage.objects;
create policy community_poster_collection_admin_upload
  on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'community-poster-collection'
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'admin'
    )
  );

drop policy if exists community_poster_collection_admin_delete on storage.objects;
create policy community_poster_collection_admin_delete
  on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'community-poster-collection'
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'admin'
    )
  );

update storage.buckets
set file_size_limit = 20971520,
    allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'video/mp4', 'video/webm']
where id = 'community-profile-banners';

alter table public.community_member_profiles
  drop constraint if exists community_member_profiles_banner_path_check;

alter table public.community_member_profiles
  add constraint community_member_profiles_banner_path_check
  check (
    banner_path is null
    or (
      banner_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}[.](png|jpg|webp|gif|mp4|webm)$'
      and split_part(banner_path, '/', 1) = user_id::text
    )
  );

comment on table public.community_poster_collection is
  'Shared animated profile-banner catalogue. Authenticated members can browse; platform admins can publish and remove items.';

commit;
