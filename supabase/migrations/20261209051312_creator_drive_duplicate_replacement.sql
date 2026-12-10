-- Reserve a new PDF upload while excluding the replaced row from the
-- teacher's storage quota. The old storage object remains untouched until the
-- replacement upload has been completed successfully by the client.

create or replace function private.reserve_creator_drive_replacement(
  p_file_id uuid,
  p_replace_file_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user uuid := auth.uid();
  v_new_file public.creator_drive_files%rowtype;
  v_old_file public.creator_drive_files%rowtype;
  v_used_bytes bigint;
begin
  if v_user is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;

  if p_file_id is null or p_replace_file_id is null or p_file_id = p_replace_file_id then
    raise exception 'drive_replacement_invalid' using errcode = '22023';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_user::text, 0));

  update public.creator_drive_files
  set upload_status = 'awaiting_upload',
      reservation_expires_at = null
  where owner_id = v_user
    and upload_status = 'reserved'
    and reservation_expires_at < pg_catalog.now();

  select *
  into v_new_file
  from public.creator_drive_files
  where id = p_file_id
    and owner_id = v_user
    and upload_status = 'awaiting_upload'
    and mime_type = 'application/pdf'
  for update;

  if not found then
    raise exception 'drive_new_file_not_available' using errcode = 'P0002';
  end if;

  select *
  into v_old_file
  from public.creator_drive_files
  where id = p_replace_file_id
    and owner_id = v_user
    and upload_status = 'uploaded'
  for update;

  if not found then
    raise exception 'drive_replacement_target_not_found' using errcode = 'P0002';
  end if;

  if v_old_file.folder_id is distinct from v_new_file.folder_id
     or pg_catalog.lower(v_old_file.original_filename) <> pg_catalog.lower(v_new_file.original_filename) then
    raise exception 'drive_replacement_target_mismatch' using errcode = '22023';
  end if;

  if v_new_file.folder_id is not null and not exists (
    select 1
    from public.creator_drive_folders f
    where f.id = v_new_file.folder_id
      and f.owner_id = v_user
  ) then
    raise exception 'drive_folder_not_owned' using errcode = '42501';
  end if;

  select coalesce(sum(file_size_bytes), 0)
  into v_used_bytes
  from public.creator_drive_files
  where owner_id = v_user
    and upload_status in ('reserved', 'uploaded')
    and id <> v_old_file.id;

  if v_used_bytes + v_new_file.file_size_bytes > 104857600 then
    raise exception 'creator_drive_storage_quota_exceeded' using errcode = '54000';
  end if;

  update public.creator_drive_files
  set upload_status = 'reserved',
      reservation_expires_at = pg_catalog.now() + interval '2 hours'
  where id = v_new_file.id;

  return pg_catalog.jsonb_build_object(
    'file_id', v_new_file.id,
    'replaced_file_id', v_old_file.id,
    'replaced_object_path', v_old_file.object_path,
    'reserved_bytes', v_used_bytes + v_new_file.file_size_bytes,
    'file_size_bytes', v_new_file.file_size_bytes
  );
end;
$function$;

revoke all on function private.reserve_creator_drive_replacement(uuid, uuid)
  from public, anon, authenticated;
grant execute on function private.reserve_creator_drive_replacement(uuid, uuid)
  to authenticated;

create or replace function public.reserve_creator_drive_replacement(
  p_file_id uuid,
  p_replace_file_id uuid
)
returns jsonb
language sql
security invoker
set search_path = ''
as $function$
  select private.reserve_creator_drive_replacement(p_file_id, p_replace_file_id);
$function$;

revoke all on function public.reserve_creator_drive_replacement(uuid, uuid)
  from public, anon;
grant execute on function public.reserve_creator_drive_replacement(uuid, uuid)
  to authenticated;
;
