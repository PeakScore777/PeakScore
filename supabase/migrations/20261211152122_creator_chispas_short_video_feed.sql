alter table public.creator_contents
  add column if not exists is_short boolean not null default false;

grant insert (is_short) on public.creator_contents to authenticated;

create index if not exists creator_contents_public_chispas_feed_idx
  on public.creator_contents (published_at desc, created_at desc)
  where is_short = true
    and content_type = 'course'
    and publication_status = 'published'
    and access_type = 'free'
    and visibility = 'public';

create table if not exists public.creator_short_video_saves (
  content_id uuid not null references public.creator_contents(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (content_id, user_id)
);

create index if not exists creator_short_video_saves_user_created_idx
  on public.creator_short_video_saves (user_id, created_at desc);

alter table public.creator_short_video_saves enable row level security;
revoke all on public.creator_short_video_saves from public, anon, authenticated;
grant select, insert, delete on public.creator_short_video_saves to authenticated;

drop policy if exists creator_short_video_saves_read_self on public.creator_short_video_saves;
create policy creator_short_video_saves_read_self
  on public.creator_short_video_saves
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists creator_short_video_saves_insert_self on public.creator_short_video_saves;
create policy creator_short_video_saves_insert_self
  on public.creator_short_video_saves
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1
      from public.creator_contents content
      where content.id = creator_short_video_saves.content_id
        and content.is_short = true
        and content.content_type = 'course'
        and content.publication_status = 'published'
        and content.access_type = 'free'
        and content.visibility = 'public'
    )
  );

drop policy if exists creator_short_video_saves_delete_self on public.creator_short_video_saves;
create policy creator_short_video_saves_delete_self
  on public.creator_short_video_saves
  for delete to authenticated
  using (user_id = (select auth.uid()));

create or replace function private.submit_creator_short_video(p_content_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user uuid := auth.uid();
  v_content public.creator_contents%rowtype;
  v_creator_name text;
begin
  if v_user is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;

  select *
    into v_content
  from public.creator_contents content
  where content.id = p_content_id
    and content.owner_id = v_user
    and content.is_short = true
    and content.content_type = 'course'
  for update;

  if not found or v_content.publication_status <> 'draft' then
    raise exception 'creator_short_not_draft' using errcode = 'P0002';
  end if;

  if v_content.access_type <> 'free' or v_content.visibility <> 'public' then
    raise exception 'creator_short_must_be_free_and_public' using errcode = '22023';
  end if;

  if not exists (
    select 1
    from public.creator_content_assets asset
    where asset.content_id = v_content.id
      and asset.owner_id = v_user
      and asset.asset_type = 'course_video'
      and asset.upload_status = 'uploaded'
      and asset.mime_type in ('video/mp4', 'video/webm')
  ) then
    raise exception 'creator_short_video_not_uploaded' using errcode = '22023';
  end if;

  if not exists (
    select 1
    from public.creator_content_assets asset
    where asset.content_id = v_content.id
      and asset.owner_id = v_user
      and asset.asset_type = 'thumbnail'
      and asset.upload_status = 'uploaded'
      and asset.mime_type in ('image/jpeg', 'image/png', 'image/webp')
  ) then
    raise exception 'creator_short_thumbnail_not_uploaded' using errcode = '22023';
  end if;

  if exists (
    select 1
    from public.creator_content_assets asset
    where asset.content_id = v_content.id
      and asset.owner_id = v_user
      and asset.upload_status <> 'uploaded'
  ) then
    raise exception 'creator_short_has_incomplete_uploads' using errcode = '22023';
  end if;

  if not exists (
    select 1
    from public.creator_content_chapters chapter
    join public.creator_content_assets asset on asset.id = chapter.asset_id
    where chapter.content_id = v_content.id
      and chapter.owner_id = v_user
      and asset.owner_id = v_user
      and asset.asset_type = 'course_video'
      and asset.upload_status = 'uploaded'
  ) then
    raise exception 'creator_short_requires_video_chapter' using errcode = '22023';
  end if;

  select coalesce(nullif(pg_catalog.btrim(profile.full_name), ''), 'Profesor PeakScore')
    into v_creator_name
  from public.profiles profile
  where profile.id = v_user;

  update public.creator_contents
    set creator_name = coalesce(v_creator_name, 'Profesor PeakScore'),
        publication_status = 'pending_review',
        published_at = null,
        updated_at = pg_catalog.now()
  where id = v_content.id;

  return pg_catalog.jsonb_build_object(
    'content_id', v_content.id,
    'publication_status', 'pending_review',
    'access_type', 'free',
    'visibility', 'public'
  );
end;
$function$;

revoke all on function private.submit_creator_short_video(uuid) from public, anon, authenticated;
grant execute on function private.submit_creator_short_video(uuid) to authenticated;

create or replace function public.submit_creator_short_video(p_content_id uuid)
returns jsonb
language sql
security invoker
set search_path = ''
as $function$
  select private.submit_creator_short_video(p_content_id);
$function$;

revoke all on function public.submit_creator_short_video(uuid) from public, anon;
grant execute on function public.submit_creator_short_video(uuid) to authenticated;

comment on column public.creator_contents.is_short is
  'True for Chispas vertical microvideos. These course records do not appear in standard lesson feeds.';
