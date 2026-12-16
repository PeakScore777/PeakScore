-- Public RPC wrappers do not need SECURITY DEFINER.
-- They call narrowly scoped private SECURITY DEFINER helpers that enforce auth.uid().
alter function public.creator_drive_can_download(uuid) security invoker;
alter function public.creator_drive_downloadable_files(uuid[]) security invoker;
;
