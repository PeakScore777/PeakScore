-- Allow the content owner and the PeakScore platform administrator to preview
-- published Premium source files without purchasing a channel subscription.
-- Ordinary students and delegated Community administrators remain blocked.

begin;

create policy creator_assets_read_platform_admin_premium_preview
on public.creator_content_assets
for select
to authenticated
using (
  private.is_platform_admin()
  and exists (
    select 1
    from public.creator_contents c
    where c.id = creator_content_assets.content_id
      and c.access_type = 'premium'
      and c.publication_status = 'published'
      and c.visibility in ('public', 'unlisted')
      and c.content_type in ('course', 'material')
  )
);

create policy creator_chapters_read_platform_admin_premium_preview
on public.creator_content_chapters
for select
to authenticated
using (
  private.is_platform_admin()
  and exists (
    select 1
    from public.creator_contents c
    where c.id = creator_content_chapters.content_id
      and c.content_type = 'course'
      and c.access_type = 'premium'
      and c.publication_status = 'published'
      and c.visibility in ('public', 'unlisted')
  )
);

create policy creator_content_read_platform_admin_premium_preview
on storage.objects
for select
to authenticated
using (
  bucket_id = 'creator-content'
  and private.is_platform_admin()
  and exists (
    select 1
    from public.creator_content_assets a
    join public.creator_contents c on c.id = a.content_id
    where a.object_path = storage.objects.name
      and a.bucket_id = 'creator-content'
      and a.upload_status = 'uploaded'
      and c.access_type = 'premium'
      and c.publication_status = 'published'
      and c.visibility in ('public', 'unlisted')
      and c.content_type in ('course', 'material')
  )
);

comment on policy creator_assets_read_platform_admin_premium_preview
  on public.creator_content_assets is
  'PeakScore platform admin may inspect metadata for published public or unlisted Premium content; regular students remain locked.';

comment on policy creator_chapters_read_platform_admin_premium_preview
  on public.creator_content_chapters is
  'PeakScore platform admin may inspect chapters for published public or unlisted Premium courses.';

comment on policy creator_content_read_platform_admin_premium_preview
  on storage.objects is
  'Only the immutable PeakScore platform admin gains source-file preview access to published public or unlisted Premium creator content; ordinary users and delegated Community administrators remain locked.';

commit;
