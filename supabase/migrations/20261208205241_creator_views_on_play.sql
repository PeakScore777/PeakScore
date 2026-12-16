drop policy if exists creator_content_views_insert on public.creator_content_views;

create policy creator_content_views_insert
on public.creator_content_views for insert to authenticated
with check (
  viewer_id = (select auth.uid())
  and exists (
    select 1
    from public.creator_contents c
    where c.id = creator_content_views.content_id
      and c.publication_status = 'published'
      and c.access_type = 'free'
      and c.visibility in ('public', 'unlisted')
  )
);
;
