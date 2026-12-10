-- Remove a public thumbnail when its publication is no longer eligible.
-- Storage operations are performed inside PostgreSQL to keep access controlled.
create or replace function private.sync_creator_public_thumbnail_visibility()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old_visible boolean := false;
  v_new_visible boolean := false;
begin
  if tg_op = 'UPDATE' then
    v_old_visible := old.publication_status = 'published'
      and old.access_type = 'free'
      and old.visibility = 'public';
    v_new_visible := new.publication_status = 'published'
      and new.access_type = 'free'
      and new.visibility = 'public';

    if v_old_visible and not v_new_visible then
      delete from storage.objects o
      using public.creator_content_assets a
      where o.bucket_id = 'creator-public-thumbnails'
        and o.name = a.object_path
        and a.content_id = old.id
        and a.owner_id = old.owner_id
        and a.asset_type = 'thumbnail';
    end if;
  elsif tg_op = 'DELETE' then
    delete from storage.objects o
    using public.creator_content_assets a
    where o.bucket_id = 'creator-public-thumbnails'
      and o.name = a.object_path
      and a.content_id = old.id
      and a.owner_id = old.owner_id
      and a.asset_type = 'thumbnail';
  end if;

  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

revoke all on function private.sync_creator_public_thumbnail_visibility() from public, anon, authenticated;

drop trigger if exists creator_public_thumbnail_visibility_sync on public.creator_contents;
create trigger creator_public_thumbnail_visibility_sync
after update of publication_status, access_type, visibility or delete
on public.creator_contents
for each row
execute function private.sync_creator_public_thumbnail_visibility();

-- When a thumbnail is removed during replacement/pruning, remove its CDN copy too.
create or replace function private.sync_creator_public_thumbnail_asset_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.asset_type = 'thumbnail' then
    delete from storage.objects
    where bucket_id = 'creator-public-thumbnails'
      and name = old.object_path;
  end if;
  return old;
end;
$$;

revoke all on function private.sync_creator_public_thumbnail_asset_delete() from public, anon, authenticated;

drop trigger if exists creator_public_thumbnail_asset_delete_sync on public.creator_content_assets;
create trigger creator_public_thumbnail_asset_delete_sync
after delete on public.creator_content_assets
for each row
execute function private.sync_creator_public_thumbnail_asset_delete();
;
