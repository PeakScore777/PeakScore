begin;

create or replace function private.stamp_rafael_warning_recipient()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_match text[];
  v_target_user_id uuid;
begin
  if new.bot_key <> 'rafael'
     or coalesce(new.command_key, '') not like 'warning\_%'
     or nullif(new.metadata ->> 'target_user_id', '') is not null then
    return new;
  end if;

  v_match := regexp_match(coalesce(new.body, ''), '^@[{]([0-9a-fA-F-]{36})[|]');
  if v_match is null then
    return new;
  end if;

  begin
    v_target_user_id := v_match[1]::uuid;
  exception when invalid_text_representation then
    return new;
  end;

  new.metadata := coalesce(new.metadata, '{}'::jsonb)
    || jsonb_build_object('target_user_id', v_target_user_id::text);

  return new;
end;
$function$;

revoke all on function private.stamp_rafael_warning_recipient()
  from public, anon, authenticated, service_role;

drop trigger if exists community_bot_messages_01_rafael_recipient_visibility
  on public.community_bot_messages;

create trigger community_bot_messages_01_rafael_recipient_visibility
before insert on public.community_bot_messages
for each row
execute function private.stamp_rafael_warning_recipient();

-- Repair older Rafael warnings where the mentioned member is encoded in the
-- message body but target_user_id was not included in metadata.
update public.community_bot_messages bot
set metadata = coalesce(bot.metadata, '{}'::jsonb)
  || jsonb_build_object('target_user_id', (matched.target_id)::uuid::text)
from (
  select id,
         (regexp_match(body, '^@[{]([0-9a-fA-F-]{36})[|]'))[1] as target_id
  from public.community_bot_messages
  where bot_key = 'rafael'
    and coalesce(command_key, '') like 'warning\_%'
    and nullif(metadata ->> 'target_user_id', '') is null
) matched
where bot.id = matched.id
  and matched.target_id is not null;

commit;;
