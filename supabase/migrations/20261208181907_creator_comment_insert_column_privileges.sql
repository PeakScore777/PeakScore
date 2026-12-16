revoke insert on public.creator_content_comments from authenticated;
grant insert (content_id, user_id, parent_id, body) on public.creator_content_comments to authenticated;
;
