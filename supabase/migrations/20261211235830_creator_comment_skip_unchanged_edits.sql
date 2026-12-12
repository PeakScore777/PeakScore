-- Saving a comment without changing its text must not set edited_at.
-- Lock the owned row before comparing so a concurrent edit cannot be mistaken
-- for a no-op and the comparison/update are atomic.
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
  v_existing_body text;
  v_edited_at timestamptz := clock_timestamp();
begin
  if auth.uid() is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;

  if char_length(v_body) < 1 or char_length(v_body) > 500 then
    raise exception 'comment_body_invalid' using errcode = '23514';
  end if;

  select comment.body
  into v_existing_body
  from public.creator_content_comments comment
  join public.creator_contents content on content.id = comment.content_id
  where comment.id = p_comment_id
    and comment.user_id = auth.uid()
    and comment.is_hidden = false
    and content.publication_status = 'published'
    and content.access_type = 'free'
    and content.visibility in ('public', 'unlisted')
  for update of comment;

  if not found then
    raise exception 'comment_edit_not_allowed' using errcode = '42501';
  end if;

  -- Identical text is not an edit: preserve both timestamps.
  if v_existing_body is not distinct from v_body then
    return v_existing_body;
  end if;

  update public.creator_content_comments comment
  set body = v_body,
      updated_at = v_edited_at,
      edited_at = v_edited_at
  where comment.id = p_comment_id
    and comment.user_id = auth.uid()
    and comment.is_hidden = false
  returning comment.body into v_body;

  if not found then
    raise exception 'comment_edit_not_allowed' using errcode = '42501';
  end if;

  return v_body;
end;
$$;

revoke all on function private.edit_creator_content_comment(uuid, text)
  from public, anon;
grant execute on function private.edit_creator_content_comment(uuid, text)
  to authenticated;
