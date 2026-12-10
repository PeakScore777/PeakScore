-- Allow a creator to delete only their own publication through an audited,
-- owner-checked RPC. Binary objects must first be removed through the Storage API.

drop policy if exists creator_content_delete_owner on storage.objects;
create policy creator_content_delete_owner
on storage.objects for delete to authenticated
using (
  bucket_id = 'creator-content'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1
    from public.creator_content_assets a
    where a.object_path = storage.objects.name
      and a.owner_id = (select auth.uid())
  )
);

drop policy if exists creator_public_thumbnail_delete_owner on storage.objects;
create policy creator_public_thumbnail_delete_owner
on storage.objects for delete to authenticated
using (
  bucket_id = 'creator-public-thumbnails'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1
    from public.creator_content_assets a
    where a.asset_type = 'thumbnail'
      and a.object_path = storage.objects.name
      and a.owner_id = (select auth.uid())
  )
);

create or replace function private.delete_creator_content(p_content_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_used_bytes bigint := 0;
  v_reserved_bytes bigint := 0;
begin
  if v_user is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;

  if p_content_id is null then
    raise exception 'content_id_required' using errcode = '22023';
  end if;

  perform 1
  from public.creator_contents c
  where c.id = p_content_id
    and c.owner_id = v_user
  for update;

  if not found then
    raise exception 'creator_content_not_found_or_not_owned'
      using errcode = '42501';
  end if;

  select
    coalesce(sum(a.file_size_bytes) filter (where a.upload_status = 'uploaded'), 0),
    coalesce(sum(a.file_size_bytes) filter (where a.upload_status = 'reserved'), 0)
  into v_used_bytes, v_reserved_bytes
  from public.creator_content_assets a
  where a.content_id = p_content_id
    and a.owner_id = v_user;

  -- Chapter rows reference assets with ON DELETE RESTRICT, so remove them
  -- explicitly before deleting the parent publication and cascading assets.
  delete from public.creator_content_chapters ch
  where ch.content_id = p_content_id
    and ch.owner_id = v_user;

  update private.creator_storage_budget
  set used_bytes = greatest(0, used_bytes - v_used_bytes),
      reserved_bytes = greatest(0, reserved_bytes - v_reserved_bytes),
      updated_at = clock_timestamp()
  where id = 1;

  delete from public.creator_contents c
  where c.id = p_content_id
    and c.owner_id = v_user;

  if not found then
    raise exception 'creator_content_delete_failed' using errcode = 'P0001';
  end if;

  return pg_catalog.jsonb_build_object(
    'deleted', true,
    'content_id', p_content_id,
    'released_bytes', v_used_bytes + v_reserved_bytes
  );
end;
$$;

revoke all on function private.delete_creator_content(uuid) from public, anon, authenticated;
grant execute on function private.delete_creator_content(uuid) to authenticated;

create or replace function public.delete_creator_content(p_content_id uuid)
returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select private.delete_creator_content(p_content_id);
$$;

revoke all on function public.delete_creator_content(uuid) from public, anon;
grant execute on function public.delete_creator_content(uuid) to authenticated;
;
