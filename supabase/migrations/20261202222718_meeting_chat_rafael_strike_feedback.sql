begin;

-- Reuse the exact shared Rafael/KÉRUV strike ledger used by normal text channels,
-- but return its safe counters to the Meetings API so the client can explain
-- a blocked post and show the automatic timeout countdown.
create or replace function public.moderate_community_meeting_message(
  p_session_id uuid,
  p_message_id uuid,
  p_user_id uuid,
  p_body text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_channel_id uuid;
  v_category text;
  v_severity text;
  v_label text;
  v_result jsonb;
begin
  if coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' then
    raise exception 'Only the trusted server can moderate meeting messages' using errcode = '42501';
  end if;
  if p_session_id is null or p_message_id is null or p_user_id is null
     or p_body is null or char_length(btrim(p_body)) not between 1 and 2000 then
    raise exception 'Invalid meeting moderation payload' using errcode = '22023';
  end if;

  select meeting.channel_id into v_channel_id
  from public.community_meeting_sessions meeting
  where meeting.id = p_session_id and meeting.ended_at is null
  limit 1;
  if v_channel_id is null then
    raise exception 'Meeting session is no longer active' using errcode = 'P0002';
  end if;

  select classification.category, classification.severity, classification.label
    into v_category, v_severity, v_label
  from private.rafael_classify_community_message(p_body) classification
  limit 1;

  if v_category is null then
    return jsonb_build_object('blocked', false);
  end if;

  v_result := private.keruv_record_blocked_attempt(
    p_user_id,
    v_channel_id,
    p_message_id,
    case when v_category = 'doxxing' then 'threat' else v_category end,
    coalesce(nullif(v_label, ''), 'Conducta contraria a las normas de PeakScore Community')
  );

  return jsonb_build_object(
    'blocked', true,
    'category', v_category,
    'severity', v_severity,
    'recorded', coalesce((v_result ->> 'recorded')::boolean, false),
    'warning_count', nullif(v_result ->> 'warning_count', '')::integer,
    'warning_limit', 3,
    'timeout_applied', coalesce((v_result ->> 'timeout_applied')::boolean, false),
    'duration_minutes', nullif(v_result ->> 'duration_minutes', '')::integer,
    'expires_at', v_result -> 'expires_at'
  );
end;
$function$;

revoke all on function public.moderate_community_meeting_message(uuid,uuid,uuid,text)
  from public, anon, authenticated;
grant execute on function public.moderate_community_meeting_message(uuid,uuid,uuid,text)
  to service_role;

commit;
;
