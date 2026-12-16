create or replace function private.get_creator_content_engagement(p_content_id uuid)
returns table (
  like_count bigint,
  dislike_count bigint,
  viewer_reaction text,
  follower_count bigint,
  is_following boolean,
  view_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_owner uuid;
begin
  if v_user is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;

  select c.owner_id into v_owner
  from public.creator_contents c
  where c.id = p_content_id
    and (
      c.owner_id = v_user
      or (
        c.publication_status = 'published'
        and c.access_type = 'free'
        and c.visibility in ('public','unlisted')
      )
    );

  if not found then
    raise exception 'creator_content_not_visible' using errcode = '42501';
  end if;

  return query
  select
    (select count(*) from public.creator_content_reactions r where r.content_id = p_content_id and r.reaction = 'like'),
    (select count(*) from public.creator_content_reactions r where r.content_id = p_content_id and r.reaction = 'dislike'),
    (select r.reaction from public.creator_content_reactions r where r.content_id = p_content_id and r.user_id = v_user),
    (select count(*) from public.creator_creator_follows f where f.creator_id = v_owner),
    exists(select 1 from public.creator_creator_follows f where f.creator_id = v_owner and f.follower_id = v_user),
    (select count(*) from public.creator_content_views v where v.content_id = p_content_id);
end;
$$;

revoke all on function private.get_creator_content_engagement(uuid) from public, anon, authenticated;
grant execute on function private.get_creator_content_engagement(uuid) to authenticated;

drop function if exists public.get_creator_content_engagement(uuid);
create function public.get_creator_content_engagement(p_content_id uuid)
returns table (
  like_count bigint,
  dislike_count bigint,
  viewer_reaction text,
  follower_count bigint,
  is_following boolean,
  view_count bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
  select * from private.get_creator_content_engagement(p_content_id);
$$;

revoke all on function public.get_creator_content_engagement(uuid) from public, anon;
grant execute on function public.get_creator_content_engagement(uuid) to authenticated;
;
