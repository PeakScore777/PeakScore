-- Founder polls for PeakScore Community.
create table if not exists public.community_message_polls (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null unique references public.community_messages(id) on delete cascade,
  channel_id uuid not null references public.community_channels(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete restrict,
  options jsonb not null check (
    jsonb_typeof(options) = 'array'
    and jsonb_array_length(options) between 2 and 10
  ),
  expires_at timestamptz not null,
  allow_multiple boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists community_message_polls_channel_created_idx
  on public.community_message_polls(channel_id, created_at desc);

create table if not exists public.community_message_poll_votes (
  poll_id uuid not null references public.community_message_polls(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  option_index integer not null check (option_index >= 0 and option_index < 10),
  created_at timestamptz not null default now(),
  primary key (poll_id, user_id, option_index)
);

create index if not exists community_message_poll_votes_poll_idx
  on public.community_message_poll_votes(poll_id, option_index);

alter table public.community_message_polls enable row level security;
alter table public.community_message_poll_votes enable row level security;

revoke all on public.community_message_polls from anon, authenticated;
revoke all on public.community_message_poll_votes from anon, authenticated;
grant select, insert on public.community_message_polls to authenticated;
grant select, insert, delete on public.community_message_poll_votes to authenticated;

drop policy if exists community_message_polls_select_visible on public.community_message_polls;
create policy community_message_polls_select_visible
  on public.community_message_polls
  for select to authenticated
  using (
    exists (
      select 1
      from public.community_messages message
      where message.id = message_id
    )
  );

drop policy if exists community_message_polls_insert_founder on public.community_message_polls;
create policy community_message_polls_insert_founder
  on public.community_message_polls
  for insert to authenticated
  with check (
    author_id = (select auth.uid())
    and private.is_current_user_community_founder()
    and exists (
      select 1
      from public.community_messages message
      where message.id = message_id
        and message.channel_id = channel_id
        and message.author_id = (select auth.uid())
    )
  );

drop policy if exists community_message_poll_votes_select_visible on public.community_message_poll_votes;
create policy community_message_poll_votes_select_visible
  on public.community_message_poll_votes
  for select to authenticated
  using (
    exists (
      select 1
      from public.community_message_polls poll
      where poll.id = poll_id
    )
  );

drop policy if exists community_message_poll_votes_insert_self on public.community_message_poll_votes;
create policy community_message_poll_votes_insert_self
  on public.community_message_poll_votes
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1
      from public.community_message_polls poll
      where poll.id = poll_id
        and poll.expires_at > now()
        and option_index < jsonb_array_length(poll.options)
    )
  );

drop policy if exists community_message_poll_votes_delete_self on public.community_message_poll_votes;
create policy community_message_poll_votes_delete_self
  on public.community_message_poll_votes
  for delete to authenticated
  using (user_id = (select auth.uid()));

comment on table public.community_message_polls is
  'Polls published by the configured PeakScore Community Founder.';
comment on table public.community_message_poll_votes is
  'Authenticated community members votes on visible active polls.';
