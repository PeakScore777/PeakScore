create or replace function public.get_creator_explorer_card_metadata(
  p_content_ids uuid[]
)
returns table (
  content_id uuid,
  owner_id uuid,
  creator_name text,
  creator_handle text,
  avatar_url text,
  view_count bigint,
  like_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $function$
begin
  if auth.uid() is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;

  if coalesce(cardinality(p_content_ids), 0) > 48 then
    raise exception 'too_many_explorer_content_ids' using errcode = '22023';
  end if;

  return query
  select
    c.id,
    c.owner_id,
    coalesce(
      nullif(btrim(p.full_name), ''),
      nullif(btrim(cmp.display_name), ''),
      nullif(btrim(c.creator_name), ''),
      'Profesor PeakScore'
    )::text,
    nullif(regexp_replace(coalesce(cmp.account_name, ''), '^@+', ''), '')::text,
    coalesce(nullif(btrim(p.avatar_url), ''), '/avatars/default-user.webp')::text,
    coalesce((
      select count(*)::bigint
      from public.creator_content_views v
      where v.content_id = c.id
    ), 0::bigint),
    coalesce((
      select count(*)::bigint
      from public.creator_content_reactions r
      where r.content_id = c.id
        and r.reaction = 'like'
    ), 0::bigint)
  from public.creator_contents c
  left join public.profiles p on p.id = c.owner_id
  left join public.community_member_profiles cmp on cmp.user_id = c.owner_id
  where c.id = any(coalesce(p_content_ids, array[]::uuid[]))
    and c.content_type = 'course'
    and coalesce(c.is_short, false) = false
    and c.publication_status = 'published'
    and c.access_type = 'free'
    and c.visibility = 'public'
  order by c.published_at desc nulls last, c.id;
end;
$function$;

revoke all on function public.get_creator_explorer_card_metadata(uuid[]) from public, anon;
grant execute on function public.get_creator_explorer_card_metadata(uuid[]) to authenticated;

comment on function public.get_creator_explorer_card_metadata(uuid[]) is
  'Returns public creator identity and aggregate views/likes for published free non-Chispa Explorer videos. Limited to 48 content ids per request.';
