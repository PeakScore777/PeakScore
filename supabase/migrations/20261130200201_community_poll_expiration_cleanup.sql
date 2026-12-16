-- Expire community polls entirely from the backend.
-- The poll's message is the visible chat item; deleting it cascades to the poll
-- and its vote rows, while replies to the message are preserved with reply_to_message_id = NULL.

create index if not exists community_message_polls_expires_at_idx
  on public.community_message_polls (expires_at, message_id);

create or replace function private.expire_community_message_polls()
returns integer
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_deleted integer := 0;
begin
  with expired_poll_messages as (
    select poll.message_id
    from public.community_message_polls as poll
    where poll.expires_at <= statement_timestamp()
    order by poll.expires_at asc
    limit 500
  )
  delete from public.community_messages as message
  using expired_poll_messages as expired
  where message.id = expired.message_id;

  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$function$;

revoke all on function private.expire_community_message_polls()
  from public, anon, authenticated;

-- Run frequently so the expired message disappears shortly after expires_at.
-- Reusing the job name updates the schedule if it already exists.
select cron.schedule(
  'community-poll-expiration',
  '10 seconds',
  $$select private.expire_community_message_polls();$$
);

-- Keep cron history bounded; completed runs older than 14 days are not needed.
select cron.schedule(
  'community-poll-expiration-history-cleanup',
  '0 4 * * *',
  $$delete from cron.job_run_details where end_time < now() - interval '14 days';$$
);
;
