
grant usage on schema private to authenticated;

create or replace function private.reserve_creator_content_upload(p_asset_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_asset public.creator_content_assets%rowtype;
  v_reserved bigint;
  v_expired record;
  v_actual_size bigint;
begin
  if v_user is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;

  for v_expired in
    select a.id, a.file_size_bytes, a.object_path
    from public.creator_content_assets a
    where a.upload_status = 'reserved'
      and a.reservation_expires_at < pg_catalog.now()
    for update skip locked
  loop
    select nullif(o.metadata->>'size', '')::bigint
      into v_actual_size
    from storage.objects o
    where o.bucket_id = 'creator-content'
      and o.name = v_expired.object_path;

    if v_actual_size is not null then
      update private.creator_storage_budget
        set reserved_bytes = greatest(0, reserved_bytes - v_expired.file_size_bytes),
            used_bytes = used_bytes + v_actual_size,
            updated_at = pg_catalog.now()
        where id = 1;
      update public.creator_content_assets
        set upload_status = 'uploaded',
            uploaded_at = pg_catalog.now(),
            reservation_expires_at = null
        where id = v_expired.id;
    else
      update private.creator_storage_budget
        set reserved_bytes = greatest(0, reserved_bytes - v_expired.file_size_bytes),
            updated_at = pg_catalog.now()
        where id = 1;
      update public.creator_content_assets
        set upload_status = 'awaiting_upload',
            reservation_expires_at = null
        where id = v_expired.id;
    end if;
  end loop;

  select *
    into v_asset
  from public.creator_content_assets a
  where a.id = p_asset_id
    and a.owner_id = v_user
    and a.upload_status = 'awaiting_upload'
  for update;

  if not found then
    raise exception 'upload_asset_not_available' using errcode = 'P0002';
  end if;

  update private.creator_storage_budget
    set reserved_bytes = reserved_bytes + v_asset.file_size_bytes,
        updated_at = pg_catalog.now()
  where id = 1
    and used_bytes + reserved_bytes + v_asset.file_size_bytes <= max_bytes
  returning reserved_bytes into v_reserved;

  if not found then
    raise exception 'creator_storage_budget_exceeded' using errcode = '54000';
  end if;

  update public.creator_content_assets
    set upload_status = 'reserved',
        reservation_expires_at = pg_catalog.now() + interval '2 hours'
    where id = v_asset.id;

  return pg_catalog.jsonb_build_object(
    'asset_id', v_asset.id,
    'reserved_bytes', v_reserved,
    'file_size_bytes', v_asset.file_size_bytes
  );
end;
$$;

create or replace function private.complete_creator_content_upload(p_asset_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_asset public.creator_content_assets%rowtype;
  v_actual_size bigint;
begin
  if v_user is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;

  select *
    into v_asset
  from public.creator_content_assets a
  where a.id = p_asset_id
    and a.owner_id = v_user
  for update;

  if not found then
    raise exception 'upload_asset_not_found' using errcode = 'P0002';
  end if;

  if v_asset.upload_status = 'uploaded' then
    return pg_catalog.jsonb_build_object('asset_id', v_asset.id, 'status', 'uploaded');
  end if;

  if v_asset.upload_status <> 'reserved' then
    raise exception 'upload_not_reserved' using errcode = '22023';
  end if;

  select nullif(o.metadata->>'size', '')::bigint
    into v_actual_size
  from storage.objects o
  where o.bucket_id = 'creator-content'
    and o.name = v_asset.object_path;

  if v_actual_size is null or v_actual_size <> v_asset.file_size_bytes then
    raise exception 'uploaded_file_size_mismatch' using errcode = '22000';
  end if;

  update private.creator_storage_budget
    set reserved_bytes = greatest(0, reserved_bytes - v_asset.file_size_bytes),
        used_bytes = used_bytes + v_actual_size,
        updated_at = pg_catalog.now()
  where id = 1;

  update public.creator_content_assets
    set upload_status = 'uploaded',
        uploaded_at = pg_catalog.now(),
        reservation_expires_at = null
  where id = v_asset.id;

  return pg_catalog.jsonb_build_object(
    'asset_id', v_asset.id,
    'status', 'uploaded',
    'file_size_bytes', v_actual_size
  );
end;
$$;

create or replace function private.submit_creator_content(p_content_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_content public.creator_contents%rowtype;
  v_creator_name text;
  v_status text;
  v_expected_asset_type text;
begin
  if v_user is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;

  select *
    into v_content
  from public.creator_contents c
  where c.id = p_content_id
    and c.owner_id = v_user
  for update;

  if not found or v_content.publication_status <> 'draft' then
    raise exception 'creator_content_not_draft' using errcode = 'P0002';
  end if;

  v_expected_asset_type := case
    when v_content.content_type = 'course' then 'course_video'
    else 'material_file'
  end;

  if not exists (
    select 1 from public.creator_content_assets a
    where a.content_id = v_content.id
      and a.owner_id = v_user
      and a.asset_type = v_expected_asset_type
      and a.upload_status = 'uploaded'
  ) then
    raise exception 'creator_content_file_not_uploaded' using errcode = '22023';
  end if;

  if exists (
    select 1 from public.creator_content_assets a
    where a.content_id = v_content.id
      and a.owner_id = v_user
      and a.upload_status <> 'uploaded'
  ) then
    raise exception 'creator_content_has_incomplete_uploads' using errcode = '22023';
  end if;

  if v_content.content_type = 'course' and not exists (
    select 1
    from public.creator_content_chapters ch
    join public.creator_content_assets a on a.id = ch.asset_id
    where ch.content_id = v_content.id
      and ch.owner_id = v_user
      and a.upload_status = 'uploaded'
      and a.asset_type = 'course_video'
  ) then
    raise exception 'creator_course_requires_uploaded_chapter' using errcode = '22023';
  end if;

  select coalesce(nullif(pg_catalog.btrim(p.full_name), ''), 'Profesor PeakScore')
    into v_creator_name
  from public.profiles p
  where p.id = v_user;

  v_creator_name := coalesce(v_creator_name, 'Profesor PeakScore');
  v_status := case when v_content.access_type = 'free' then 'published' else 'pending_review' end;

  update public.creator_contents
    set creator_name = v_creator_name,
        publication_status = v_status,
        published_at = case when v_status = 'published' then pg_catalog.now() else null end,
        updated_at = pg_catalog.now()
  where id = v_content.id;

  return pg_catalog.jsonb_build_object(
    'content_id', v_content.id,
    'publication_status', v_status,
    'access_type', v_content.access_type
  );
end;
$$;

revoke all on function private.reserve_creator_content_upload(uuid) from public, anon, authenticated;
revoke all on function private.complete_creator_content_upload(uuid) from public, anon, authenticated;
revoke all on function private.submit_creator_content(uuid) from public, anon, authenticated;

grant execute on function private.reserve_creator_content_upload(uuid) to authenticated;
grant execute on function private.complete_creator_content_upload(uuid) to authenticated;
grant execute on function private.submit_creator_content(uuid) to authenticated;

create or replace function public.reserve_creator_content_upload(p_asset_id uuid)
returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select private.reserve_creator_content_upload(p_asset_id);
$$;

create or replace function public.complete_creator_content_upload(p_asset_id uuid)
returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select private.complete_creator_content_upload(p_asset_id);
$$;

create or replace function public.submit_creator_content(p_content_id uuid)
returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select private.submit_creator_content(p_content_id);
$$;

revoke all on function public.reserve_creator_content_upload(uuid) from public, anon;
revoke all on function public.complete_creator_content_upload(uuid) from public, anon;
revoke all on function public.submit_creator_content(uuid) from public, anon;

grant execute on function public.reserve_creator_content_upload(uuid) to authenticated;
grant execute on function public.complete_creator_content_upload(uuid) to authenticated;
grant execute on function public.submit_creator_content(uuid) to authenticated;
;
