-- Founder-only KÉRUV command to clear the currently selected community text channel.
-- Message-dependent records (reactions, replies, comments, polls and votes) follow
-- their existing foreign-key cascade/set-null rules. Attachments are returned to
-- the server route for removal from the private Storage bucket.

begin;

create or replace function public.keruv_clean_community_channel_chat(p_channel_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_actor uuid := auth.uid();
  v_messages_deleted integer := 0;
  v_bot_messages_deleted integer := 0;
  v_attachment_paths text[] := array[]::text[];
  v_bot_message public.community_bot_messages%rowtype;
  v_body text;
  v_metadata jsonb;
begin
  if v_actor is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  if not private.is_community_founder() then
    raise exception 'Only the Founder can clean a community chat' using errcode = '42501';
  end if;

  if p_channel_id is null then
    raise exception 'A valid channel is required' using errcode = '22023';
  end if;

  perform 1
  from public.community_channels channel
  where channel.id = p_channel_id;

  if not found then
    raise exception 'Community channel not found' using errcode = '22023';
  end if;

  select coalesce(
    array_agg(message.attachment_path) filter (where message.attachment_path is not null),
    array[]::text[]
  )
  into v_attachment_paths
  from public.community_messages message
  where message.channel_id = p_channel_id;

  delete from public.community_messages
  where channel_id = p_channel_id;
  get diagnostics v_messages_deleted = row_count;

  delete from public.community_bot_messages
  where channel_id = p_channel_id;
  get diagnostics v_bot_messages_deleted = row_count;

  v_body := format(
    'KÉRUV limpió este chat. Se eliminaron %s mensajes y %s avisos anteriores. El canal y sus integrantes permanecen intactos.',
    v_messages_deleted,
    v_bot_messages_deleted
  );

  v_metadata := jsonb_build_object(
    'tone', 'success',
    'title', 'Chat limpiado',
    'description', 'Se eliminó el historial de mensajes de este canal. No se modificaron el canal, sus integrantes ni sus permisos.',
    'fields', jsonb_build_array(
      jsonb_build_object('label', 'Mensajes del chat', 'value', v_messages_deleted::text),
      jsonb_build_object('label', 'Mensajes anteriores de KÉRUV', 'value', v_bot_messages_deleted::text)
    ),
    'footer', 'Acción ejecutada y registrada por KÉRUV'
  );

  insert into public.community_bot_messages (
    channel_id,
    bot_key,
    command_key,
    body,
    metadata
  )
  values (
    p_channel_id,
    'keruv',
    'founder_clean_chat',
    v_body,
    v_metadata
  )
  returning * into v_bot_message;

  insert into private.community_security_audit (
    actor_user_id,
    action_key,
    reason,
    details
  )
  values (
    v_actor,
    'keruv_clean_chat',
    'Founder ejecutó /keruv clean chat',
    jsonb_build_object(
      'channel_id', p_channel_id,
      'messages_deleted', v_messages_deleted,
      'bot_messages_deleted', v_bot_messages_deleted,
      'attachments_to_remove', cardinality(v_attachment_paths)
    )
  );

  return jsonb_build_object(
    'messages_deleted', v_messages_deleted,
    'bot_messages_deleted', v_bot_messages_deleted,
    'attachment_paths', to_jsonb(v_attachment_paths),
    'message', to_jsonb(v_bot_message)
  );
end;
$function$;

revoke all on function public.keruv_clean_community_channel_chat(uuid)
  from public, anon;
grant execute on function public.keruv_clean_community_channel_chat(uuid)
  to authenticated;

comment on function public.keruv_clean_community_channel_chat(uuid) is
  'Atomically clears all member and KÉRUV messages from one community channel. Founder-only, audited, and leaves the channel and memberships intact.';

commit;
