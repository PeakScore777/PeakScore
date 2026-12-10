-- Public, cache-friendly thumbnails are isolated from private creator media.
-- Never make the creator-content bucket public: it contains source videos/files.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'creator-public-thumbnails',
  'creator-public-thumbnails',
  true,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp']::text[]
)
on conflict (id) do update
set name = excluded.name,
    public = true,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

-- Authenticated creators may upload thumbnails only into their own
-- content-scoped path. The row must already exist and be owned by the caller.
drop policy if exists creator_public_thumbnail_upload_owner on storage.objects;
create policy creator_public_thumbnail_upload_owner
on storage.objects for insert to authenticated
with check (
  bucket_id = 'creator-public-thumbnails'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1
    from public.creator_content_assets a
    join public.creator_contents c on c.id = a.content_id
    where a.asset_type = 'thumbnail'
      and a.object_path = name
      and a.owner_id = (select auth.uid())
      and a.upload_status = 'uploaded'
      and c.owner_id = (select auth.uid())
      and c.publication_status = 'published'
      and c.access_type = 'free'
      and c.visibility = 'public'
  )
);

-- Replacement upload is allowed only to the original owner and existing
-- thumbnail path. Storage upsert uses UPDATE on objects.
drop policy if exists creator_public_thumbnail_update_owner on storage.objects;
create policy creator_public_thumbnail_update_owner
on storage.objects for update to authenticated
using (
  bucket_id = 'creator-public-thumbnails'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1
    from public.creator_content_assets a
    join public.creator_contents c on c.id = a.content_id
    where a.asset_type = 'thumbnail'
      and a.object_path = name
      and a.owner_id = (select auth.uid())
      and a.upload_status = 'uploaded'
      and c.owner_id = (select auth.uid())
      and c.publication_status = 'published'
      and c.access_type = 'free'
      and c.visibility = 'public'
  )
)
with check (
  bucket_id = 'creator-public-thumbnails'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1
    from public.creator_content_assets a
    join public.creator_contents c on c.id = a.content_id
    where a.asset_type = 'thumbnail'
      and a.object_path = name
      and a.owner_id = (select auth.uid())
      and a.upload_status = 'uploaded'
      and c.owner_id = (select auth.uid())
      and c.publication_status = 'published'
      and c.access_type = 'free'
      and c.visibility = 'public'
  )
);

-- Only thumbnails belonging to public, published, free content are publicly
-- addressable. Premium, scheduled, unlisted and private media stay inaccessible.
drop policy if exists creator_public_thumbnail_read_published on storage.objects;
create policy creator_public_thumbnail_read_published
on storage.objects for select to public
using (
  bucket_id = 'creator-public-thumbnails'
  and exists (
    select 1
    from public.creator_content_assets a
    join public.creator_contents c on c.id = a.content_id
    where a.asset_type = 'thumbnail'
      and a.object_path = storage.objects.name
      and a.upload_status = 'uploaded'
      and c.publication_status = 'published'
      and c.access_type = 'free'
      and c.visibility = 'public'
  )
);
;
