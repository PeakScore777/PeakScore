-- Students can record a rendered view but cannot read aggregate view totals.
-- Only the file owner receives the count from the tracking RPC.

create or replace function public.record_creator_drive_file_view(p_file_id uuid)
returns bigint
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user uuid := auth.uid();
  v_owner uuid;
  v_folder uuid;
  v_count bigint := 0;
begin
  if v_user is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;

  if p_file_id is null then
    raise exception 'drive_file_not_found' using errcode = 'P0002';
  end if;

  select f.owner_id, f.folder_id
    into v_owner, v_folder
  from public.creator_drive_files f
  where f.id = p_file_id
    and f.upload_status = 'uploaded'
    and f.mime_type = 'application/pdf';

  if not found then
    raise exception 'drive_file_not_found' using errcode = 'P0002';
  end if;

  if v_owner <> v_user then
    if v_folder is null
      or not private.creator_drive_can_access_folder(v_folder, v_user) then
      raise exception 'drive_file_access_denied' using errcode = '42501';
    end if;

    insert into private.creator_drive_file_views (
      file_id, viewer_id, first_viewed_at, last_viewed_at, view_count
    )
    values (p_file_id, v_user, pg_catalog.now(), pg_catalog.now(), 1)
    on conflict (file_id, viewer_id) do update
    set view_count = private.creator_drive_file_views.view_count
          + case
              when private.creator_drive_file_views.last_viewed_at
                < pg_catalog.now() - interval '30 minutes'
              then 1
              else 0
            end,
        last_viewed_at = case
          when private.creator_drive_file_views.last_viewed_at
            < pg_catalog.now() - interval '30 minutes'
          then pg_catalog.now()
          else private.creator_drive_file_views.last_viewed_at
        end;

    -- Student clients receive no aggregate metric.
    return 0;
  end if;

  select coalesce(pg_catalog.sum(v.view_count), 0)::bigint
    into v_count
  from private.creator_drive_file_views v
  where v.file_id = p_file_id;

  return v_count;
end;
$function$;

revoke all on function public.record_creator_drive_file_view(uuid) from public, anon, authenticated;
grant execute on function public.record_creator_drive_file_view(uuid) to authenticated;
;
