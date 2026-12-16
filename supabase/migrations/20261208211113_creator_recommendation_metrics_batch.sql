create or replace function private.get_creator_content_public_metrics(
  p_content_ids uuid[]
)
returns table (
  content_id uuid,
  view_count bigint,
  like_count bigint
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

  if coalesce(cardinality(p_content_ids), 0) > 20 then
    raise exception 'too_many_content_ids' using errcode = '22023';
  end if;

  return query
  select
    c.id,
    (select count(*) from public.creator_content_views v where v.content_id = c.id),
    (select count(*) from public.creator_content_reactions r where r.content_id = c.id and r.reaction = 'like')
  from public.creator_contents c
  where c.id = any(coalesce(p_content_ids, array[]::uuid[]))
    and c.publication_status = 'published'
    and c.access_type = 'free'
    and c.visibility = 'public';
end;
$$;

revoke all on function private.get_creator_content_public_metrics(uuid[])
  from public, anon, authenticated;
grant execute on function private.get_creator_content_public_metrics(uuid[])
  to authenticated;

create or replace function public.get_creator_content_public_metrics(
  p_content_ids uuid[]
)
returns table (
  content_id uuid,
  view_count bigint,
  like_count bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
  select * from private.get_creator_content_public_metrics(p_content_ids);
$$;

revoke all on function public.get_creator_content_public_metrics(uuid[])
  from public, anon;
grant execute on function public.get_creator_content_public_metrics(uuid[])
  to authenticated;
;
