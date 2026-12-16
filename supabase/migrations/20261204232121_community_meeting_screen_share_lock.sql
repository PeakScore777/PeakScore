alter table public.community_meeting_sessions
  add column if not exists screen_share_user_id uuid references public.profiles(id) on delete set null,
  add column if not exists screen_share_claimed_at timestamptz;

create index if not exists community_meeting_sessions_screen_share_owner_idx
  on public.community_meeting_sessions(screen_share_user_id)
  where screen_share_user_id is not null;

comment on column public.community_meeting_sessions.screen_share_user_id is
  'Server-owned reservation for the single active screen share in this meeting session.';
comment on column public.community_meeting_sessions.screen_share_claimed_at is
  'Timestamp used to safely reclaim abandoned screen-share reservations after checking LiveKit.';;
