begin;

-- Rate-limit accounting and insertion share one database transaction and one
-- Supabase request. This preserves the existing 12/minute bucket while
-- avoiding a separate RPC round-trip before every message insert.
create or replace function public.create_community_meeting_message(
  p_session_id uuid,
  p_channel_id uuid,
  p_message_id uuid,
  p_user_id uuid,
  p_body text
)
returns table(
  rate_limit_allowed boolean,
  message_id uuid,
  message_session_id uuid,
  message_channel_id uuid,
  message_author_id uuid,
  message_body text,
  message_created_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_rate_limit_allowed boolean;
  v_session_channel_id uuid;
  v_message public.community_meeting_messages%rowtype;
begin
  if coalesce(nullif(auth.jwt() ->> 'role', ''),
              nullif(current_setting('request.jwt.claim.role', true), ''),
              '') <> 'service_role' then
    raise exception 'Only the trusted server may create meeting chat messages'
      using errcode = '42501';
  end if;

  if p_session_id is null or p_channel_id is null or p_message_id is null
     or p_user_id is null or p_body is null
     or char_length(btrim(p_body)) not between 1 and 2000 then
    raise exception 'Invalid meeting chat message payload' using errcode = '22023';
  end if;

  select meeting.channel_id
    into v_session_channel_id
  from public.community_meeting_sessions meeting
  where meeting.id = p_session_id
    and meeting.ended_at is null
  limit 1;

  if v_session_channel_id is null or v_session_channel_id <> p_channel_id then
    raise exception 'Meeting session is no longer active' using errcode = 'P0002';
  end if;

  v_rate_limit_allowed := public.consume_community_meeting_message_rate_limit(p_user_id);
  if not v_rate_limit_allowed then
    return query
      select false, null::uuid, null::uuid, null::uuid, null::uuid, null::text, null::timestamptz;
    return;
  end if;

  insert into public.community_meeting_messages(
    id, session_id, channel_id, author_id, body
  )
  values (
    p_message_id, p_session_id, p_channel_id, p_user_id, btrim(p_body)
  )
  returning * into v_message;

  return query
    select true,
      v_message.id,
      v_message.session_id,
      v_message.channel_id,
      v_message.author_id,
      v_message.body,
      v_message.created_at;
end;
$function$;

revoke all on function public.create_community_meeting_message(uuid,uuid,uuid,uuid,text)
  from public, anon, authenticated;
grant execute on function public.create_community_meeting_message(uuid,uuid,uuid,uuid,text)
  to service_role;

commit;
;
