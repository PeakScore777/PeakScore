begin;

create or replace function public.can_send_community_meeting_message(p_channel_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select auth.uid() is not null
    and p_channel_id is not null
    and exists (
      select 1
      from public.community_channels channel
      where channel.id = p_channel_id
        and channel.channel_type in ('voice', 'stage')
        and not channel.is_archived
        and not channel.is_read_only
        and private.is_community_enabled()
        and not private.is_community_kicked()
        and private.has_space_permission(channel.space_id, 'view_channels')
        and private.has_space_permission(channel.space_id, 'send_messages')
        and (
          not channel.is_private
          or private.can_view_private_community_channel(channel.space_id)
        )
    );
$function$;

revoke all on function public.can_send_community_meeting_message(uuid)
  from public, anon;
grant execute on function public.can_send_community_meeting_message(uuid)
  to authenticated;

comment on function public.can_send_community_meeting_message(uuid) is
  'Server-verified send permission for meeting chat. Requires authenticated membership, active voice/stage channel, non-read-only channel, view/send permissions and private-channel access.';

commit;
;
