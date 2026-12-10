-- Allow larger PDFs in Creator documents while keeping other material formats at 15 MiB.
-- The private creator-content bucket already supports 45 MiB objects for video uploads.
alter table public.creator_content_assets
  drop constraint if exists creator_assets_size_limit;

alter table public.creator_content_assets
  add constraint creator_assets_size_limit check (
    (asset_type = 'course_video' and file_size_bytes <= 500000000)
    or (
      asset_type = 'material_file'
      and (
        (mime_type = 'application/pdf' and file_size_bytes <= 31457280)
        or (mime_type <> 'application/pdf' and file_size_bytes <= 15728640)
      )
    )
    or (asset_type = 'thumbnail' and file_size_bytes <= 2097152)
  );

-- Keep the bucket limit at least 30 MiB without lowering its existing video allowance.
update storage.buckets
set file_size_limit = greatest(coalesce(file_size_limit, 0), 31457280)
where id = 'creator-content';
