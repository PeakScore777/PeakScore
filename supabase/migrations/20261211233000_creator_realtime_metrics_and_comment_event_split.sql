-- Broadcast comment row changes separately from comment reactions.
-- This lets clients refresh the list for inserts/edits/deletes and only refresh
-- compact reaction aggregates when a heart changes.
create or replace function private.broadcast_creator_comment_reaction_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_comment_id uuid;
  v_content_id uuid;
begin
  v_comment_id := case when tg_op = 'DELETE' then old.comment_id else new.comment_id end;

  select c.content_id into v_content_id
  from public.creator_content_comments c
  where c.id = v_comment_id;

  if v_content_id is not null then
    perform realtime.send(
      jsonb_build_object('content_id', v_content_id),
      'comment_reactions_updated',
      'creator-content-comments:' || v_content_id::text,
      true
    );
  end if;

  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$function$;

revoke all on function private.broadcast_creator_comment_reaction_change()
  from public, anon, authenticated;
