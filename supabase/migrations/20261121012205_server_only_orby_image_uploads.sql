-- Prevent browser clients from bypassing the Orby image sanitizer by writing directly to Storage.
-- POST uploads now pass through app/api/orby/images and use the server-only service client.
-- Per-user SELECT and DELETE policies remain in place for signed reads and user-owned deletion.
drop policy if exists "Users upload their own Orby image objects" on storage.objects;;
