grant usage on schema private to authenticated;

drop policy if exists creator_comment_reactions_no_direct_access
  on public.creator_content_comment_reactions;
create policy creator_comment_reactions_no_direct_access
on public.creator_content_comment_reactions
for all
to authenticated
using (false)
with check (false);

create or replace function private.get_creator_content_comment_reaction_stats(
  p_comment_ids uuid[]
)
returns table (
  comment_id uuid,
  like_count bigint,
  dislike_count bigint,
  viewer_reaction text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;
  if coalesce(cardinality(p_comment_ids), 0) > 500 then
    raise exception 'too_many_comment_ids' using errcode = '22023';
  end if;

  return query
  select
    comment.id,
    count(reaction.user_id) filter (where reaction.reaction = 'like'),
    count(reaction.user_id) filter (where reaction.reaction = 'dislike'),
    (
      select mine.reaction
      from public.creator_content_comment_reactions mine
      where mine.comment_id = comment.id
        and mine.user_id = auth.uid()
      limit 1
    )
  from public.creator_content_comments comment
  join public.creator_contents content on content.id = comment.content_id
  left join public.creator_content_comment_reactions reaction
    on reaction.comment_id = comment.id
  where comment.id = any(coalesce(p_comment_ids, array[]::uuid[]))
    and comment.is_hidden = false
    and content.publication_status = 'published'
    and content.access_type = 'free'
    and content.visibility in ('public', 'unlisted')
  group by comment.id;
end;
$$;

create or replace function public.get_creator_content_comment_reaction_stats(
  p_comment_ids uuid[]
)
returns table (
  comment_id uuid,
  like_count bigint,
  dislike_count bigint,
  viewer_reaction text
)
language sql
stable
security invoker
set search_path = ''
as $$
  select * from private.get_creator_content_comment_reaction_stats(p_comment_ids);
$$;

create or replace function private.toggle_creator_content_comment_reaction(
  p_comment_id uuid,
  p_reaction text
)
returns table (
  like_count bigint,
  dislike_count bigint,
  viewer_reaction text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_current text;
begin
  if auth.uid() is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;
  if p_reaction is not null and p_reaction not in ('like', 'dislike') then
    raise exception 'invalid_reaction' using errcode = '22023';
  end if;
  if not exists (
    select 1
    from public.creator_content_comments comment
    join public.creator_contents content on content.id = comment.content_id
    where comment.id = p_comment_id
      and comment.is_hidden = false
      and content.publication_status = 'published'
      and content.access_type = 'free'
      and content.visibility in ('public', 'unlisted')
  ) then
    raise exception 'comment_not_available' using errcode = '42501';
  end if;

  select reaction.reaction into v_current
  from public.creator_content_comment_reactions reaction
  where reaction.comment_id = p_comment_id
    and reaction.user_id = auth.uid();

  if p_reaction is null or p_reaction = v_current then
    delete from public.creator_content_comment_reactions
    where comment_id = p_comment_id and user_id = auth.uid();
  else
    insert into public.creator_content_comment_reactions(comment_id, user_id, reaction, updated_at)
    values (p_comment_id, auth.uid(), p_reaction, now())
    on conflict (comment_id, user_id)
    do update set reaction = excluded.reaction, updated_at = now();
  end if;

  return query
  select
    count(*) filter (where reaction = 'like'),
    count(*) filter (where reaction = 'dislike'),
    (
      select mine.reaction
      from public.creator_content_comment_reactions mine
      where mine.comment_id = p_comment_id and mine.user_id = auth.uid()
    )
  from public.creator_content_comment_reactions
  where comment_id = p_comment_id;
end;
$$;

create or replace function public.toggle_creator_content_comment_reaction(
  p_comment_id uuid,
  p_reaction text
)
returns table (
  like_count bigint,
  dislike_count bigint,
  viewer_reaction text
)
language sql
security invoker
set search_path = ''
as $$
  select * from private.toggle_creator_content_comment_reaction(p_comment_id, p_reaction);
$$;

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
begin
  if auth.uid() is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;
  if char_length(v_body) < 1 or char_length(v_body) > 2000 then
    raise exception 'comment_body_invalid' using errcode = '23514';
  end if;

  update public.creator_content_comments comment
  set body = v_body, updated_at = clock_timestamp()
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

create or replace function public.edit_creator_content_comment(
  p_comment_id uuid,
  p_body text
)
returns text
language sql
security invoker
set search_path = ''
as $$
  select private.edit_creator_content_comment(p_comment_id, p_body);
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
    where content_id = v_content_id and is_pinned = true and id <> p_comment_id;
  end if;

  update public.creator_content_comments
  set is_pinned = p_pinned, updated_at = clock_timestamp()
  where id = p_comment_id;

  return p_pinned;
end;
$$;

create or replace function public.set_creator_content_comment_pinned(
  p_comment_id uuid,
  p_pinned boolean
)
returns boolean
language sql
security invoker
set search_path = ''
as $$
  select private.set_creator_content_comment_pinned(p_comment_id, p_pinned);
$$;

revoke all on function private.get_creator_content_comment_reaction_stats(uuid[])
  from public, anon;
revoke all on function private.toggle_creator_content_comment_reaction(uuid, text)
  from public, anon;
revoke all on function private.edit_creator_content_comment(uuid, text)
  from public, anon;
revoke all on function private.set_creator_content_comment_pinned(uuid, boolean)
  from public, anon;

grant execute on function private.get_creator_content_comment_reaction_stats(uuid[])
  to authenticated;
grant execute on function private.toggle_creator_content_comment_reaction(uuid, text)
  to authenticated;
grant execute on function private.edit_creator_content_comment(uuid, text)
  to authenticated;
grant execute on function private.set_creator_content_comment_pinned(uuid, boolean)
  to authenticated;

revoke all on function public.get_creator_content_comment_reaction_stats(uuid[])
  from public, anon;
revoke all on function public.toggle_creator_content_comment_reaction(uuid, text)
  from public, anon;
revoke all on function public.edit_creator_content_comment(uuid, text)
  from public, anon;
revoke all on function public.set_creator_content_comment_pinned(uuid, boolean)
  from public, anon;

grant execute on function public.get_creator_content_comment_reaction_stats(uuid[])
  to authenticated;
grant execute on function public.toggle_creator_content_comment_reaction(uuid, text)
  to authenticated;
grant execute on function public.edit_creator_content_comment(uuid, text)
  to authenticated;
grant execute on function public.set_creator_content_comment_pinned(uuid, boolean)
  to authenticated;
;
