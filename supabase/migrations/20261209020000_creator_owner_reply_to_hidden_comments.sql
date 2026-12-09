-- Allow the creator to reply to a comment they have hidden for moderation.
-- Replies remain hidden from viewers because the parent comment is still hidden;
-- normal viewers cannot use this exception to reply to hidden comments.

create or replace function private.creator_comment_parent_is_valid(
  p_content_id uuid,
  p_parent_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  with recursive ancestry as (
    select c.id, c.parent_id, c.is_hidden, 0 as depth
    from public.creator_content_comments c
    where c.id = p_parent_id
      and c.content_id = p_content_id

    union all

    select parent.id, parent.parent_id, parent.is_hidden, ancestry.depth + 1
    from public.creator_content_comments parent
    join ancestry on parent.id = ancestry.parent_id
    where ancestry.depth < 4
  )
  select
    exists (
      select 1
      from ancestry
      where id = p_parent_id
        and (
          is_hidden = false
          or exists (
            select 1
            from public.creator_contents content
            where content.id = p_content_id
              and content.owner_id = auth.uid()
          )
        )
    )
    and coalesce((select max(depth) from ancestry), 99) < 3;
$$;

revoke all on function private.creator_comment_parent_is_valid(uuid, uuid)
  from public, anon, authenticated;
grant execute on function private.creator_comment_parent_is_valid(uuid, uuid)
  to authenticated;
