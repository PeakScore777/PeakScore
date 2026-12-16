begin;

-- The TypeScript classifier already accepts confidence >= 0.76.
-- Align both the signal table constraint and the trusted registration RPC.
alter table private.community_guardian_gemini_signals
  drop constraint if exists community_guardian_gemini_signals_confidence_check;
alter table private.community_guardian_gemini_signals
  add constraint community_guardian_gemini_signals_confidence_check
  check (confidence >= 0.760 and confidence <= 1);

CREATE OR REPLACE FUNCTION public.register_rafael_gemini_signal(p_message_id uuid, p_user_id uuid, p_channel_id uuid, p_body_hash text, p_category text, p_confidence numeric)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' then
    raise exception 'Only the trusted server may register a Rafael Gemini signal'
      using errcode = '42501';
  end if;

  if p_message_id is null or p_user_id is null or p_channel_id is null
     or p_body_hash is null or p_body_hash !~ '^[0-9a-f]{32}$'
     or p_category is null
     or p_category not in (
       'personal_attack', 'harassment', 'hate_speech',
       'sexual_harassment', 'threat', 'doxxing',
       'vulgarity', 'illegal_activity'
     )
     or p_confidence is null or p_confidence < 0.760 or p_confidence > 1
  then
    raise exception 'Invalid Rafael Gemini signal'
      using errcode = '22023';
  end if;

  delete from private.community_guardian_gemini_signals
  where expires_at <= clock_timestamp();

  insert into private.community_guardian_gemini_signals (
    message_id, user_id, channel_id, body_hash, category, confidence
  )
  values (
    p_message_id, p_user_id, p_channel_id, p_body_hash, p_category, p_confidence
  )
  on conflict (message_id) do nothing;

  return found;
end;
$function$;

commit;
;
