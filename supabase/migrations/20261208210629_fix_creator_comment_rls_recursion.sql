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
  select auth.uid() is not null
    and p_content_id is not null
    and p_parent_id is not null
    and exists (
      select 1
      from public.creator_content_comments parent
      where parent.id = p_parent_id
        and parent.content_id = p_content_id
        and parent.parent_id is null
    );
$$;

revoke all on function private.creator_comment_parent_is_valid(uuid, uuid)
  from public, anon, authenticated;
grant execute on function private.creator_comment_parent_is_valid(uuid, uuid)
  to authenticated;

drop policy if exists creator_content_comments_insert
  on public.creator_content_comments;

create policy creator_content_comments_insert
on public.creator_content_comments
for insert
to authenticated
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
        or
        (
          creator_content_comments.parent_id is not null
          and c.owner_id = (select auth.uid())
          and private.creator_comment_parent_is_valid(
            creator_content_comments.content_id,
            creator_content_comments.parent_id
          )
        )
      )
  )
);
;
