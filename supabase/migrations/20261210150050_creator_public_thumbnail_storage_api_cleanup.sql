-- Storage's protect_delete trigger rejects direct DELETE statements against
-- storage.objects, including empty matches. All binary cleanup is handled via
-- the Storage API by the Creator client before metadata deletion or access changes.

drop trigger if exists creator_public_thumbnail_visibility_sync
  on public.creator_contents;

drop trigger if exists creator_public_thumbnail_asset_delete_sync
  on public.creator_content_assets;

drop function if exists private.sync_creator_public_thumbnail_visibility();
drop function if exists private.sync_creator_public_thumbnail_asset_delete();

comment on table public.creator_content_assets is
  'Creator media metadata. Binary objects are deleted only through the Supabase Storage API.';