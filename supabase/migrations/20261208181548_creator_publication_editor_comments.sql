-- Creator publication editing, comment moderation, and thumbnail replacement.
-- Metadata edits remain scoped to the owning teacher; publication state and
-- Premium approval are intentionally not writable from the client.

grant update (title, description, subject, course_name, material_type, material_topic, visibility)
  on public.creator_contents to authenticated;

drop policy if exists creator_contents_update_draft on public.creator_contents;
drop policy if exists creator_contents_update_owner on public.creator_contents;
create policy creator_contents_update_owner
on public.creator_contents for update to authenticated
using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()));

-- Existing uploads remain draft-only. A published owner may add only a new
-- thumbnail asset; course videos and learning materials cannot be replaced
-- through this metadata editor.
drop policy if exists creator_assets_insert_draft on public.creator_content_assets;
drop policy if exists creator_assets_insert_owner_draft_or_thumbnail on public.creator_content_assets;
create policy creator_assets_insert_owner_draft_or_thumbnail
on public.creator_content_assets for insert to authenticated
with check (
  owner_id = (select auth.uid())
  and upload_status = 'awaiting_upload'
  and reservation_expires_at is null
  and uploaded_at is null
  and exists (
    select 1
    from public.creator_contents c
    where c.id = creator_content_assets.content_id
      and c.owner_id = (select auth.uid())
      and (
        (
          c.publication_status = 'draft'
          and (
            (c.content_type = 'course' and asset_type in ('course_video', 'thumbnail'))
            or (c.content_type = 'material' and asset_type in ('material_file', 'thumbnail'))
          )
        )
        or asset_type = 'thumbnail'
      )
  )
);

create table if not exists public.creator_content_comments (
  id uuid primary key default gen_random_uuid(),
  content_id uuid not null references public.creator_contents(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  parent_id uuid references public.creator_content_comments(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  is_hidden boolean not null default false,
  creator_hearted boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists creator_content_comments_content_created_idx
  on public.creator_content_comments (content_id, created_at desc)
  where parent_id is null;

create index if not exists creator_content_comments_parent_created_idx
  on public.creator_content_comments (parent_id, created_at asc)
  where parent_id is not null;

create index if not exists creator_content_comments_user_created_idx
  on public.creator_content_comments (user_id, created_at desc);

alter table public.creator_content_comments enable row level security;
revoke all on public.creator_content_comments from public, anon, authenticated;
grant select, delete on public.creator_content_comments to authenticated;
grant insert (content_id, user_id, parent_id, body) on public.creator_content_comments to authenticated;
grant update (is_hidden, creator_hearted, updated_at) on public.creator_content_comments to authenticated;

drop policy if exists creator_content_comments_read on public.creator_content_comments;
create policy creator_content_comments_read
on public.creator_content_comments for select to authenticated
using (
  exists (
    select 1
    from public.creator_contents c
    where c.id = creator_content_comments.content_id
      and (
        c.owner_id = (select auth.uid())
        or (
          c.publication_status = 'published'
          and c.access_type = 'free'
          and c.visibility in ('public', 'unlisted')
          and creator_content_comments.is_hidden = false
        )
      )
  )
);

drop policy if exists creator_content_comments_insert on public.creator_content_comments;
create policy creator_content_comments_insert
on public.creator_content_comments for insert to authenticated
with check (
  user_id = (select auth.uid())
  and char_length(btrim(body)) between 1 and 2000
  and exists (
    select 1
    from public.creator_contents c
    where c.id = creator_content_comments.content_id
      and (
        (
          creator_content_comments.parent_id is null
          and c.publication_status = 'published'
          and c.access_type = 'free'
          and c.visibility in ('public', 'unlisted')
        )
        or (
          creator_content_comments.parent_id is not null
          and c.owner_id = (select auth.uid())
          and exists (
            select 1
            from public.creator_content_comments parent
            where parent.id = creator_content_comments.parent_id
              and parent.content_id = creator_content_comments.content_id
              and parent.parent_id is null
          )
        )
      )
  )
);

drop policy if exists creator_content_comments_update_owner on public.creator_content_comments;
create policy creator_content_comments_update_owner
on public.creator_content_comments for update to authenticated
using (
  exists (
    select 1
    from public.creator_contents c
    where c.id = creator_content_comments.content_id
      and c.owner_id = (select auth.uid())
  )
)
with check (
  exists (
    select 1
    from public.creator_contents c
    where c.id = creator_content_comments.content_id
      and c.owner_id = (select auth.uid())
  )
);

drop policy if exists creator_content_comments_delete_author_or_owner on public.creator_content_comments;
create policy creator_content_comments_delete_author_or_owner
on public.creator_content_comments for delete to authenticated
using (
  user_id = (select auth.uid())
  or exists (
    select 1
    from public.creator_contents c
    where c.id = creator_content_comments.content_id
      and c.owner_id = (select auth.uid())
  )
);

-- Keep the storage budget accurate when a teacher replaces an old thumbnail.
create or replace function public.prune_creator_content_thumbnails(
  p_content_id uuid,
  p_keep_asset_id uuid
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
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
grant execute on function public.prune_creator_content_thumbnails(uuid, uuid) to authenticated;

comment on table public.creator_content_comments is
  'Authenticated student comments and teacher replies for Creator Studio content. Hidden comments remain visible to the content owner for moderation.';
