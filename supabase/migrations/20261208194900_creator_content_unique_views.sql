create table if not exists public.creator_content_views (
  content_id uuid not null references public.creator_contents(id) on delete cascade,
  viewer_id uuid not null references auth.users(id) on delete cascade,
  viewed_at timestamptz not null default now(),
  constraint creator_content_views_pkey primary key (content_id, viewer_id)
);

create index if not exists creator_content_views_content_idx
  on public.creator_content_views (content_id);

alter table public.creator_content_views enable row level security;
revoke all on public.creator_content_views from public, anon;
grant select, insert on public.creator_content_views to authenticated;

drop policy if exists creator_content_views_read on public.creator_content_views;
create policy creator_content_views_read
on public.creator_content_views for select to authenticated
using (
  exists (
    select 1
    from public.creator_contents c
    where c.id = creator_content_views.content_id
      and (
        c.owner_id = (select auth.uid())
        or (
          c.publication_status = 'published'
          and c.access_type = 'free'
          and c.visibility in ('public', 'unlisted')
        )
      )
  )
);

drop policy if exists creator_content_views_insert on public.creator_content_views;
create policy creator_content_views_insert
on public.creator_content_views for insert to authenticated
with check (
  viewer_id = (select auth.uid())
  and exists (
    select 1
    from public.creator_contents c
    where c.id = creator_content_views.content_id
      and c.owner_id <> (select auth.uid())
      and c.publication_status = 'published'
      and c.access_type = 'free'
      and c.visibility in ('public', 'unlisted')
  )
);
;
