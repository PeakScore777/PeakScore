-- Keep annotations private per viewer while honoring the exact per-file
-- access policy used by Creator Drive, including documents shared at Drive root.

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
