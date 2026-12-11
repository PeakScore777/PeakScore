-- Keep edit metadata separate from moderation/pin metadata.
alter table public.creator_content_comments
  add column if not exists edited_at timestamptz;

-- Preserve the previous "edited" label for comments whose updated_at was
-- changed by editing rather than by a pin operation. Old pinned rows are
-- intentionally excluded because earlier versions also changed updated_at
-- when pinning and those two events cannot be distinguished reliably.
update public.creator_content_comments
set edited_at = updated_at
where edited_at is null
  and updated_at > created_at
  and is_pinned = false;

-- Enforce the 500-character cap in the database as well as the UI.
drop policy if exists creator_content_comments_insert
  on public.creator_content_comments;

create policy creator_content_comments_insert
on public.creator_content_comments
for insert
to authenticated
with check (
  user_id = (select auth.uid())
  and char_length(btrim(body)) between 1 and 500
  and exists (
    select 1
    from public.creator_contents content
    where content.id = creator_content_comments.content_id
      and content.publication_status = 'published'
      and content.access_type = 'free'
      and content.visibility in ('public', 'unlisted')
      and (
        creator_content_comments.parent_id is null
        or private.creator_comment_parent_is_valid(
          creator_content_comments.content_id,
          creator_content_comments.parent_id
        )
      )
  )
);

create or replace function private.edit_creator_content_comment(
  p_comment_id uuid,
  p_body text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_body text := btrim(coalesce(p_body, ''));
  v_edited_at timestamptz := clock_timestamp();
begin
  if auth.uid() is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;
  if char_length(v_body) < 1 or char_length(v_body) > 500 then
    raise exception 'comment_body_invalid' using errcode = '23514';
  end if;

  update public.creator_content_comments comment
  set body = v_body,
      updated_at = v_edited_at,
      edited_at = v_edited_at
  where comment.id = p_comment_id
    and comment.user_id = auth.uid()
    and comment.is_hidden = false
    and exists (
      select 1
      from public.creator_contents content
      where content.id = comment.content_id
        and content.publication_status = 'published'
        and content.access_type = 'free'
        and content.visibility in ('public', 'unlisted')
    )
  returning comment.body into v_body;

  if not found then
    raise exception 'comment_edit_not_allowed' using errcode = '42501';
  end if;

  return v_body;
end;
$$;

create or replace function private.set_creator_content_comment_pinned(
  p_comment_id uuid,
  p_pinned boolean
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_content_id uuid;
  v_parent_id uuid;
begin
  if auth.uid() is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;

  select comment.content_id, comment.parent_id
  into v_content_id, v_parent_id
  from public.creator_content_comments comment
  join public.creator_contents content on content.id = comment.content_id
  where comment.id = p_comment_id
    and comment.is_hidden = false
    and content.owner_id = auth.uid()
    and content.publication_status = 'published'
    and content.access_type = 'free'
    and content.visibility in ('public', 'unlisted');

  if not found then
    raise exception 'comment_pin_not_allowed' using errcode = '42501';
  end if;

  if v_parent_id is not null then
    raise exception 'only_root_comments_can_be_pinned' using errcode = '22023';
  end if;

  if p_pinned then
    update public.creator_content_comments
    set is_pinned = false
    where content_id = v_content_id
      and is_pinned = true
      and id <> p_comment_id;
  end if;

  -- Pinning is not an edit: deliberately leave updated_at and edited_at alone.
  update public.creator_content_comments
  set is_pinned = p_pinned
  where id = p_comment_id;

  -- Notify every viewer subscribed to this video's private comment channel.
  -- Clients reload the ordered rows, so the newly pinned comment moves to top.
  perform realtime.send(
    jsonb_build_object('content_id', v_content_id, 'comment_id', p_comment_id, 'is_pinned', p_pinned),
    'comments_updated',
    'creator-content-comments:' || v_content_id::text,
    true
  );

  return p_pinned;
end;
$$;

revoke all on function private.edit_creator_content_comment(uuid, text)
  from public, anon;
revoke all on function private.set_creator_content_comment_pinned(uuid, boolean)
  from public, anon;

grant execute on function private.edit_creator_content_comment(uuid, text)
  to authenticated;
grant execute on function private.set_creator_content_comment_pinned(uuid, boolean)
  to authenticated;
