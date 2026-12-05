-- Only Founder, administrators, moderators and professors may attach images in Community chat.
-- UI visibility is backed by the upload endpoint and restrictive message RLS.

begin;

create or replace function public.can_attach_community_files(p_channel_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select p_channel_id is not null
    and not private.is_community_timed_out()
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
        and (
          private.is_community_founder()
          or exists (
            select 1
            from public.community_member_roles assignment
            where assignment.user_id = (select auth.uid())
              and assignment.role_key in ('administrador', 'moderador', 'profesor')
          )
        )
    );
$function$;

revoke all on function public.can_attach_community_files(uuid)
  from public, anon, authenticated;
grant execute on function public.can_attach_community_files(uuid)
  to authenticated;

drop policy if exists community_message_attachment_staff_only on public.community_messages;
create policy community_message_attachment_staff_only
  on public.community_messages
  as restrictive
  for insert
  to authenticated
  with check (
    attachment_path is null
    or public.can_attach_community_files(channel_id)
  );

comment on function public.can_attach_community_files(uuid) is
  'Only Founder, administrators, moderators and professors with channel access and attach_files capability may upload Community chat images.';
comment on policy community_message_attachment_staff_only on public.community_messages is
  'Restricts every attachment-backed message to Founder, administrators, moderators and professors, including direct PostgREST inserts.';

commit;
