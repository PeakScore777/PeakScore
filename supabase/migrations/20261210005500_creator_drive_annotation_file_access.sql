-- Keep annotations isolated by viewer while respecting the same file-level
-- access decision used by the PDF endpoint, including documents shared from
-- the Drive root (where folder_id is null).

alter table public.creator_drive_file_annotations enable row level security;

drop policy if exists creator_drive_file_annotations_read_own_accessible
  on public.creator_drive_file_annotations;
create policy creator_drive_file_annotations_read_own_accessible
on public.creator_drive_file_annotations for select to authenticated
using (
  viewer_id = (select auth.uid())
  and private.creator_drive_can_access_file(file_id, (select auth.uid()))
);

drop policy if exists creator_drive_file_annotations_insert_own_accessible
  on public.creator_drive_file_annotations;
create policy creator_drive_file_annotations_insert_own_accessible
on public.creator_drive_file_annotations for insert to authenticated
with check (
  viewer_id = (select auth.uid())
  and private.creator_drive_can_access_file(file_id, (select auth.uid()))
);

drop policy if exists creator_drive_file_annotations_update_own_accessible
  on public.creator_drive_file_annotations;
create policy creator_drive_file_annotations_update_own_accessible
on public.creator_drive_file_annotations for update to authenticated
using (
  viewer_id = (select auth.uid())
  and private.creator_drive_can_access_file(file_id, (select auth.uid()))
)
with check (
  viewer_id = (select auth.uid())
  and private.creator_drive_can_access_file(file_id, (select auth.uid()))
);

drop policy if exists creator_drive_file_annotations_delete_own_accessible
  on public.creator_drive_file_annotations;
create policy creator_drive_file_annotations_delete_own_accessible
on public.creator_drive_file_annotations for delete to authenticated
using (
  viewer_id = (select auth.uid())
  and private.creator_drive_can_access_file(file_id, (select auth.uid()))
);
