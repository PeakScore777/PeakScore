
create or replace function private.broadcast_creator_content_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_content_id uuid;
  v_creator_id uuid;
  v_view_count bigint;
begin
  if tg_table_name = 'creator_creator_follows' then
    v_creator_id := case when tg_op = 'DELETE' then old.creator_id else new.creator_id end;

    perform realtime.send(
      jsonb_build_object('creator_id', v_creator_id),
      'followers_updated',
      'creator-channel:' || v_creator_id::text,
      false
    );

    perform realtime.send(
      jsonb_build_object('creator_id', v_creator_id),
      'channel_stats_updated',
      'creator-channel:' || v_creator_id::text,
      false
    );

    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;

  v_content_id := case when tg_op = 'DELETE' then old.content_id else new.content_id end;

  select c.owner_id
  into v_creator_id
  from public.creator_contents c
  where c.id = v_content_id;

  if tg_table_name = 'creator_content_reactions' then
    perform realtime.send(
      jsonb_build_object('content_id', v_content_id),
      'engagement_updated',
      'creator-content:' || v_content_id::text,
      false
    );

    if v_creator_id is not null then
      perform realtime.send(
        jsonb_build_object('creator_id', v_creator_id),
        'channel_stats_updated',
        'creator-channel:' || v_creator_id::text,
        false
      );
    end if;

  elsif tg_table_name = 'creator_content_views' then
    select count(*)::bigint
    into v_view_count
    from public.creator_content_views v
    where v.content_id = v_content_id;

    perform realtime.send(
      jsonb_build_object('content_id', v_content_id, 'view_count', v_view_count),
      'view_count_updated',
      'creator-content:' || v_content_id::text,
      false
    );

    if v_creator_id is not null then
      perform realtime.send(
        jsonb_build_object('content_id', v_content_id, 'view_count', v_view_count),
        'channel_content_view_updated',
        'creator-channel:' || v_creator_id::text,
        false
      );

      perform realtime.send(
        jsonb_build_object('creator_id', v_creator_id),
        'channel_stats_updated',
        'creator-channel:' || v_creator_id::text,
        false
      );
    end if;

  elsif tg_table_name = 'creator_content_comments' then
    perform realtime.send(
      jsonb_build_object('content_id', v_content_id),
      'comments_updated',
      'creator-content:' || v_content_id::text,
      false
    );
  end if;

  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$function$;

revoke all on function private.broadcast_creator_content_change()
  from public, anon, authenticated;

drop trigger if exists creator_content_reactions_broadcast
  on public.creator_content_reactions;
create trigger creator_content_reactions_broadcast
after insert or update or delete on public.creator_content_reactions
for each row execute function private.broadcast_creator_content_change();

drop trigger if exists creator_content_views_broadcast
  on public.creator_content_views;
create trigger creator_content_views_broadcast
after insert or delete on public.creator_content_views
for each row execute function private.broadcast_creator_content_change();

drop trigger if exists creator_creator_follows_broadcast
  on public.creator_creator_follows;
create trigger creator_creator_follows_broadcast
after insert or delete on public.creator_creator_follows
for each row execute function private.broadcast_creator_content_change();

drop trigger if exists creator_content_comments_broadcast
  on public.creator_content_comments;
create trigger creator_content_comments_broadcast
after insert or update or delete on public.creator_content_comments
for each row execute function private.broadcast_creator_content_change();
