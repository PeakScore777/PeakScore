create index if not exists creator_content_chapters_owner_idx
  on public.creator_content_chapters (owner_id);

create index if not exists creator_content_reactions_user_idx
  on public.creator_content_reactions (user_id);

create index if not exists creator_content_views_viewer_idx
  on public.creator_content_views (viewer_id);

create index if not exists creator_creator_follows_follower_idx
  on public.creator_creator_follows (follower_id);
;
