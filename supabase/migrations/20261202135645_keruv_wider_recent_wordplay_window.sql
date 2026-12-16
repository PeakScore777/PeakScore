begin;
CREATE OR REPLACE FUNCTION private.keruv_text_has_recent_multilingual_vulgarity(p_author_id uuid, p_channel_id uuid, p_body text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_recent text := '';
  v_context text;
begin
  select coalesce(string_agg(recent.body, ' ' order by recent.created_at), '')
    into v_recent
  from (
    select recent_item.body, recent_item.created_at
    from (
      select candidate.body, candidate.created_at
      from public.community_messages candidate
      where candidate.author_id = p_author_id
        and candidate.channel_id = p_channel_id
        and candidate.created_at >= clock_timestamp() - interval '35 seconds'
      union all
      select blocked.normalized_body as body, blocked.created_at
      from private.community_keruv_blocked_message_context blocked
      where blocked.author_id = p_author_id
        and blocked.channel_id = p_channel_id
        and blocked.created_at >= clock_timestamp() - interval '35 seconds'
    ) recent_item
    order by recent_item.created_at desc
    limit 10
  ) recent;

  v_context := private.keruv_normalize_vulgarity_text(
    coalesce(v_recent, '') || ' ' || coalesce(p_body, '')
  );

  return private.keruv_text_has_multilingual_vulgarity(v_context);
end;
$function$
;
commit;;
