-- Database can hold 500 MiB creator video records after Storage caps are raised.
-- The private bucket remains at its existing Free-safe 45 MiB cap until the project is upgraded/configured.
alter table public.creator_content_assets
  drop constraint if exists creator_assets_size_limit;

alter table public.creator_content_assets
  add constraint creator_assets_size_limit check (
    (asset_type = 'course_video' and file_size_bytes <= 500000000)
    or (asset_type = 'material_file' and file_size_bytes <= 15728640)
    or (asset_type = 'thumbnail' and file_size_bytes <= 2097152)
  );

-- Reserve at most 700 MiB for Creator while Supabase Free has 1 GiB of total storage.
update private.creator_storage_budget
set max_bytes = greatest(max_bytes, 734003200),
    updated_at = now()
where id = 1;
