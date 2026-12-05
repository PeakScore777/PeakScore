-- Staff-only publishing for announcements, memes and events.
-- The teacher room is private at the database layer, not merely hidden in the UI.

begin;

create or replace function private.can_write_community_channel(p_channel_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select auth.uid() is not null
    and exists (
      select 1
      from public.community_channels channel
      join public.community_spaces space
        on space.id = channel.space_id
      where channel.id = p_channel_id
        and channel.is_archived = false
        and private.can_access_community_space(channel.space_id)
        and private.has_space_permission(channel.space_id, 'send_messages')
        and (
          (
            space.space_type = 'global'
            and lower(channel.slug) = any(array[
              'anuncios',
              'announcements',
              'community-updates',
              'noticias',
              'anuncios-de-clases',
              'memes',
              'eventos'
            ]::text[])
            and (
              private.is_community_founder()
              or exists (
                select 1
                from public.community_member_roles assignment
                where assignment.user_id = auth.uid()
                  and assignment.role_key in ('administrador', 'moderador')
              )
            )
          )
          or (
            channel.is_read_only = false
            and not (
              space.space_type = 'global'
              and lower(channel.slug) = any(array[
                'anuncios',
                'announcements',
                'community-updates',
                'noticias',
                'anuncios-de-clases',
                'memes',
                'eventos'
              ]::text[])
            )
          )
        )
    );
$function$;

revoke all on function private.can_write_community_channel(uuid)
  from public, anon, authenticated, service_role;
grant usage on schema private to authenticated;
grant execute on function private.can_write_community_channel(uuid)
  to authenticated;

comment on function private.can_write_community_channel(uuid) is
  'Allows ordinary channel posting unless read-only; global announcements/news, memes and events are writable only by Founder, administrators and moderators.';

-- The target channel rule is enforced by RLS for both normal text messages
-- and attachment-backed messages. Existing restrictive space/attachment
-- ownership policies remain in force.
drop policy if exists community_messages_insert_as_self on public.community_messages;
create policy community_messages_insert_as_self
  on public.community_messages
  for insert to authenticated
  with check (
    author_id = (select auth.uid())
    and private.can_write_community_channel(channel_id)
    and (
      attachment_path is null
      or exists (
        select 1
        from public.community_channels channel
        where channel.id = community_messages.channel_id
          and private.has_space_permission(channel.space_id, 'attach_files')
      )
    )
    and exists (
      select 1
      from public.community_channels channel
      where channel.id = community_messages.channel_id
        and private.can_access_community_space(channel.space_id)
        and (
          channel.is_private = false
          or private.can_view_private_community_channel(channel.space_id)
        )
    )
    and (
      reply_to_message_id is null
      or exists (
        select 1
        from public.community_messages parent
        where parent.id = community_messages.reply_to_message_id
          and parent.channel_id = community_messages.channel_id
      )
    )
  );

-- Edits follow exactly the same channel-level authorization as new messages.
create or replace function public.edit_community_message(
  p_message_id uuid,
  p_body text
)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_edited_at timestamptz;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  if p_message_id is null or p_body is null
     or char_length(btrim(p_body)) < 1
     or char_length(btrim(p_body)) > 2000 then
    raise exception 'Message body must contain between 1 and 2000 characters'
      using errcode = '22023';
  end if;

  update public.community_messages message
  set body = btrim(p_body),
      edited_at = clock_timestamp()
  where message.id = p_message_id
    and message.author_id = v_user_id
    and private.is_community_enabled()
    and private.can_write_community_channel(message.channel_id)
    and exists (
      select 1
      from public.community_channels channel
      where channel.id = message.channel_id
        and channel.is_archived = false
        and private.can_access_community_space(channel.space_id)
        and (
          channel.is_private = false
          or private.can_view_private_community_channel(channel.space_id)
        )
    )
  returning message.edited_at into v_edited_at;

  if v_edited_at is null then
    raise exception 'Message not found or editing is not allowed'
      using errcode = '42501';
  end if;
  return v_edited_at;
end;
$function$;

revoke all on function public.edit_community_message(uuid,text)
  from public, anon, authenticated;
grant execute on function public.edit_community_message(uuid,text)
  to authenticated;

-- The upload endpoint performs this server-side permission check before
-- storing an image; disallowed users cannot leave orphaned uploads behind.
create or replace function public.can_attach_community_files(p_channel_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select p_channel_id is not null
    and private.can_write_community_channel(p_channel_id)
    and exists (
      select 1
      from public.community_channels channel
      where channel.id = p_channel_id
        and not channel.is_archived
        and private.has_space_permission(channel.space_id, 'attach_files')
        and (
          channel.is_private = false
          or private.can_view_private_community_channel(channel.space_id)
        )
    );
$function$;

revoke all on function public.can_attach_community_files(uuid)
  from public, anon, authenticated;
grant execute on function public.can_attach_community_files(uuid)
  to authenticated;

-- Keep the legacy comment endpoint aligned with channel send permissions.
drop policy if exists community_comments_insert_as_self on public.community_message_comments;
create policy community_comments_insert_as_self
  on public.community_message_comments
  for insert to authenticated
  with check (
    author_id = (select auth.uid())
    and exists (
      select 1
      from public.community_messages message
      join public.community_channels channel on channel.id = message.channel_id
      where message.id = community_message_comments.message_id
        and channel.is_archived = false
        and private.can_write_community_channel(channel.id)
        and (
          channel.is_private = false
          or private.can_view_private_community_channel(channel.space_id)
        )
    )
    and (
      parent_comment_id is null
      or exists (
        select 1
        from public.community_message_comments parent
        where parent.id = community_message_comments.parent_comment_id
          and parent.message_id = community_message_comments.message_id
          and parent.parent_comment_id is null
      )
    )
  );

-- This update is intentionally scoped to the global community. The existing
-- RLS policy exposes the room only to Founder, administrators, moderators and
-- professors; regular members are excluded from both channel and message reads.
update public.community_channels channel
set is_private = true
from public.community_spaces space
where space.id = channel.space_id
  and space.space_type = 'global'
  and channel.slug = 'sala-de-profesores'
  and channel.is_archived = false;

commit;
