begin;

create or replace function private.enforce_community_timeout()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if auth.uid() is not null and private.is_community_timed_out() then
    raise exception using
      errcode = 'P0001',
      message = 'COMMUNITY_TIMEOUT_ACTIVE';
  end if;
  return new;
end;
$function$;

revoke all on function private.enforce_community_timeout()
  from public, anon, authenticated, service_role;

drop trigger if exists community_messages_00_timeout_guard on public.community_messages;
create trigger community_messages_00_timeout_guard
before insert on public.community_messages
for each row execute function private.enforce_community_timeout();

drop trigger if exists community_reactions_00_timeout_guard on public.community_reactions;
create trigger community_reactions_00_timeout_guard
before insert on public.community_reactions
for each row execute function private.enforce_community_timeout();

drop trigger if exists community_comments_00_timeout_guard on public.community_message_comments;
create trigger community_comments_00_timeout_guard
before insert on public.community_message_comments
for each row execute function private.enforce_community_timeout();

comment on function private.enforce_community_timeout() is
  'Rejects direct message, comment and reaction inserts while the authenticated member has an active community timeout, independent of browser state.';

commit;
;
