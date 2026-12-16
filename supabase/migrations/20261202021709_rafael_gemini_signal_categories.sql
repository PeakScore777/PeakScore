begin;

alter table private.community_guardian_gemini_signals
  drop constraint if exists community_guardian_gemini_signals_category_check;
alter table private.community_guardian_gemini_signals
  add constraint community_guardian_gemini_signals_category_check
  check (category in (
    'personal_attack', 'harassment', 'hate_speech',
    'sexual_harassment', 'threat', 'doxxing',
    'vulgarity', 'illegal_activity'
  ));

create or replace function public.register_rafael_gemini_signal(
  p_message_id uuid,
  p_user_id uuid,
  p_channel_id uuid,
  p_body_hash text,
  p_category text,
  p_confidence numeric
)
returns boolean
language plpgsql
security definer
set search_path to ''
as $function$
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
     or p_confidence is null or p_confidence < 0.820 or p_confidence > 1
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
