create table if not exists public.creator_content_reactions (
  content_id uuid not null references public.creator_contents(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  reaction text not null check (reaction in ('like','dislike')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (content_id, user_id)
);

create index if not exists creator_content_reactions_content_idx
  on public.creator_content_reactions (content_id, reaction);

alter table public.creator_content_reactions enable row level security;
revoke all on public.creator_content_reactions from public, anon;
grant select, insert, update, delete on public.creator_content_reactions to authenticated;

drop policy if exists creator_content_reactions_read_self on public.creator_content_reactions;
create policy creator_content_reactions_read_self
on public.creator_content_reactions for select to authenticated
using (user_id = (select auth.uid()));

drop policy if exists creator_content_reactions_insert on public.creator_content_reactions;
create policy creator_content_reactions_insert
on public.creator_content_reactions for insert to authenticated
with check (
  user_id = (select auth.uid())
  and exists (
    select 1 from public.creator_contents c
    where c.id = creator_content_reactions.content_id
      and c.owner_id <> (select auth.uid())
      and c.publication_status = 'published'
      and c.access_type = 'free'
      and c.visibility in ('public','unlisted')
  )
);

drop policy if exists creator_content_reactions_update_self on public.creator_content_reactions;
create policy creator_content_reactions_update_self
on public.creator_content_reactions for update to authenticated
using (user_id = (select auth.uid()))
with check (
  user_id = (select auth.uid())
  and exists (
    select 1 from public.creator_contents c
    where c.id = creator_content_reactions.content_id
      and c.publication_status = 'published'
      and c.access_type = 'free'
      and c.visibility in ('public','unlisted')
  )
);

drop policy if exists creator_content_reactions_delete_self on public.creator_content_reactions;
create policy creator_content_reactions_delete_self
on public.creator_content_reactions for delete to authenticated
using (user_id = (select auth.uid()));

create table if not exists public.creator_creator_follows (
  creator_id uuid not null references auth.users(id) on delete cascade,
  follower_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (creator_id, follower_id),
  constraint creator_creator_follows_not_self check (creator_id <> follower_id)
);

create index if not exists creator_creator_follows_creator_idx
  on public.creator_creator_follows (creator_id);

alter table public.creator_creator_follows enable row level security;
revoke all on public.creator_creator_follows from public, anon;
grant select, insert, delete on public.creator_creator_follows to authenticated;

drop policy if exists creator_creator_follows_read_self on public.creator_creator_follows;
create policy creator_creator_follows_read_self
on public.creator_creator_follows for select to authenticated
using (follower_id = (select auth.uid()));

drop policy if exists creator_creator_follows_insert on public.creator_creator_follows;
create policy creator_creator_follows_insert
on public.creator_creator_follows for insert to authenticated
with check (
  follower_id = (select auth.uid())
  and creator_id <> (select auth.uid())
  and exists (
    select 1 from public.creator_contents c
    where c.owner_id = creator_creator_follows.creator_id
      and c.publication_status = 'published'
      and c.access_type = 'free'
      and c.visibility in ('public','unlisted')
  )
);

drop policy if exists creator_creator_follows_delete_self on public.creator_creator_follows;
create policy creator_creator_follows_delete_self
on public.creator_creator_follows for delete to authenticated
using (follower_id = (select auth.uid()));

create or replace function public.get_creator_content_engagement(p_content_id uuid)
returns table (
  like_count bigint,
  dislike_count bigint,
  viewer_reaction text,
  follower_count bigint,
  is_following boolean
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
    exists(select 1 from public.creator_creator_follows f where f.creator_id = v_owner and f.follower_id = v_user);
end;
$$;

revoke all on function public.get_creator_content_engagement(uuid) from public, anon;
grant execute on function public.get_creator_content_engagement(uuid) to authenticated;
;
