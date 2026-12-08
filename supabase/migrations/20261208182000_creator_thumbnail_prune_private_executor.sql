create or replace function private.prune_creator_content_thumbnails(
  p_content_id uuid,
  p_keep_asset_id uuid
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$declare
  v_user uuid := auth.uid();
  v_paths text[];
  v_bytes bigint;
  v_removed integer;
begin
  if v_user is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;

  perform 1
  from public.creator_contents c
  where c.id = p_content_id
    and c.owner_id = v_user
  for update;

  if not found then
    raise exception 'creator_content_not_owned' using errcode = '42501';
  end if;

  select
    coalesce(array_agg(a.object_path), array[]::text[]),
    coalesce(sum(a.file_size_bytes), 0)
  into v_paths, v_bytes
  from public.creator_content_assets a
  where a.content_id = p_content_id
    and a.owner_id = v_user
    and a.asset_type = 'thumbnail'
    and a.upload_status = 'uploaded'
    and a.id <> p_keep_asset_id;

  if cardinality(v_paths) = 0 then
    return 0;
  end if;

  delete from storage.objects
  where bucket_id = 'creator-content'
    and name = any(v_paths);

  delete from public.creator_content_assets a
  where a.content_id = p_content_id
    and a.owner_id = v_user
    and a.asset_type = 'thumbnail'
    and a.upload_status = 'uploaded'
    and a.id <> p_keep_asset_id;

  get diagnostics v_removed = row_count;

  update private.creator_storage_budget
  set used_bytes = greatest(0, used_bytes - v_bytes),
      updated_at = pg_catalog.now()
  where id = 1;

  return v_removed;
end;
$$;

revoke all on function public.prune_creator_content_thumbnails(uuid, uuid) from public, anon;
grant execute on function public.prune_creator_content_thumbnails(uuid, uuid) to authenticated;$$;

revoke all on function private.prune_creator_content_thumbnails(uuid, uuid) from public, anon;
grant execute on function private.prune_creator_content_thumbnails(uuid, uuid) to authenticated;

create or replace function public.prune_creator_content_thumbnails(
  p_content_id uuid,
  p_keep_asset_id uuid
)
returns integer
language sql
security invoker
set search_path = ''
as $$ select private.prune_creator_content_thumbnails(p_content_id, p_keep_asset_id); $$;

revoke all on function public.prune_creator_content_thumbnails(uuid, uuid) from public, anon;
grant execute on function public.prune_creator_content_thumbnails(uuid, uuid) to authenticated;
