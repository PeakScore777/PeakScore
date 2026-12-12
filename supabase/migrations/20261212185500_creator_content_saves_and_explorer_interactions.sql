create table if not exists public.creator_content_saves (
  content_id uuid not null references public.creator_contents(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (content_id, user_id)
);

create index if not exists creator_content_saves_user_created_idx
  on public.creator_content_saves (user_id, created_at desc);

alter table public.creator_content_saves enable row level security;
revoke all on public.creator_content_saves from public, anon;
grant select, insert, delete on public.creator_content_saves to authenticated;

drop policy if exists creator_content_saves_read_self on public.creator_content_saves;
create policy creator_content_saves_read_self
on public.creator_content_saves
for select to authenticated
using (user_id = (select auth.uid()));

drop policy if exists creator_content_saves_insert on public.creator_content_saves;
create policy creator_content_saves_insert
on public.creator_content_saves
for insert to authenticated
with check (
  user_id = (select auth.uid())
  and exists (
    select 1
    from public.creator_contents content
    where content.id = creator_content_saves.content_id
      and content.content_type = 'course'
      and coalesce(content.is_short, false) = false
      and content.publication_status = 'published'
      and content.access_type = 'free'
      and content.visibility in ('public', 'unlisted')
  )
);

drop policy if exists creator_content_saves_delete_self on public.creator_content_saves;
create policy creator_content_saves_delete_self
on public.creator_content_saves
for delete to authenticated
using (user_id = (select auth.uid()));

create or replace function public.get_creator_explorer_card_interactions(
  p_content_ids uuid[]
)
returns table (
  content_id uuid,
  comment_count bigint,
  viewer_reaction text,
  is_saved boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;

  if coalesce(cardinality(p_content_ids), 0) > 48 then
    raise exception 'too_many_explorer_content_ids' using errcode = '22023';
  end if;

  return query
  with requested as materialized (
    select content.id
    from public.creator_contents content
    where content.id = any(coalesce(p_content_ids, array[]::uuid[]))
      and content.content_type = 'course'
      and coalesce(content.is_short, false) = false
      and content.publication_status = 'published'
      and content.access_type = 'free'
      and content.visibility = 'public'
  ),
  comment_stats as (
    select comment.content_id, count(*)::bigint as comment_count
    from public.creator_content_comments comment
    join requested on requested.id = comment.content_id
    where comment.is_hidden = false
    group by comment.content_id
  )
  select
    requested.id,
    coalesce(comment_stats.comment_count, 0::bigint),
    (
      select reaction.reaction
      from public.creator_content_reactions reaction
      where reaction.content_id = requested.id
        and reaction.user_id = v_user
      limit 1
    ),
    exists (
      select 1
      from public.creator_content_saves saved
      where saved.content_id = requested.id
        and saved.user_id = v_user
    )
  from requested
  left join comment_stats on comment_stats.content_id = requested.id;
end;
$function$;

revoke all on function public.get_creator_explorer_card_interactions(uuid[]) from public, anon;
grant execute on function public.get_creator_explorer_card_interactions(uuid[]) to authenticated;

comment on function public.get_creator_explorer_card_interactions(uuid[]) is
  'Returns comment counts, the authenticated viewer reaction, and saved state for up to 48 published free non-Chispa Explorer videos.';
