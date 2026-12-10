-- Restrict the teacher's private Drive to PDF files only.
-- Existing Office documents remain readable/downloadable; this policy and
-- the NOT VALID constraint prevent any new non-PDF records from being added.

alter table public.creator_drive_files
  drop constraint if exists creator_drive_files_mime_type_check;

alter table public.creator_drive_files
  add constraint creator_drive_files_pdf_only_check
  check (mime_type = 'application/pdf')
  not valid;

drop policy if exists creator_drive_files_insert_owner on public.creator_drive_files;
create policy creator_drive_files_insert_owner
on public.creator_drive_files for insert to authenticated
with check (
  owner_id = (select auth.uid())
  and upload_status = 'awaiting_upload'
  and reservation_expires_at is null
  and uploaded_at is null
  and mime_type = 'application/pdf'
  and pg_catalog.right(pg_catalog.lower(original_filename), 4) = '.pdf'
  and (folder_id is null or exists (
    select 1
    from public.creator_drive_folders f
    where f.id = creator_drive_files.folder_id
      and f.owner_id = (select auth.uid())
  ))
);

update storage.buckets
set allowed_mime_types = array['application/pdf']::text[]
where id = 'creator-drive';
;
