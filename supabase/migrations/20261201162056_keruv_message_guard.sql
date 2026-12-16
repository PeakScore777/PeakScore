-- KÉRUV: deterministic chat protection, enforced inside PostgreSQL.
-- The existing community_messages_rate_limit trigger already limits members
-- to five messages per minute. This guard adds link and immediate-duplicate
-- checks without creating a second competing rate-limit counter.
begin;

create or replace function private.keruv_guard_community_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_actor uuid := auth.uid();
  v_now timestamptz := clock_timestamp();
  v_text text := lower(coalesce(new.body, ''));
  v_is_staff boolean := false;
begin
  if v_actor is null or new.author_id is distinct from v_actor then
    raise exception using
      errcode = '42501',
      message = 'KERUV_INVALID_AUTHOR';
  end if;

  if char_length(coalesce(new.body, '')) > 2000 then
    raise exception using
      errcode = '22023',
      message = 'El mensaje supera los 2.000 caracteres.';
  end if;

  -- Normalize invisible characters, full-width dots and common "dot/punto"
  -- substitutions. This changes only the inspection copy, never the message.
  v_text := translate(v_text, '．｡', '..');
  v_text := replace(v_text, chr(8203), '');
  v_text := replace(v_text, chr(8204), '');
  v_text := replace(v_text, chr(8205), '');
  v_text := replace(v_text, chr(8288), '');
  v_text := replace(v_text, chr(65279), '');
  v_text := regexp_replace(
    v_text,
    '(\[\s*dot\s*\]|\(\s*dot\s*\)|\{\s*dot\s*\}|\s+dot\s+|\s+punto\s+)',
    '.',
    'gi'
  );
  v_text := regexp_replace(
    v_text,
    'https?[[:space:]]*:[[:space:]]*/[[:space:]]*/',
    'https://',
    'gi'
  );
  v_text := regexp_replace(v_text, '[[:space:]]*\.[[:space:]]*', '.', 'g');

  select exists (
    select 1
    from public.community_member_roles member_role
    where member_role.user_id = new.author_id
      and member_role.role_key in (
        'fundador', 'administrador', 'moderador', 'profesor', 'docente'
      )
  )
  into v_is_staff;

  -- Members and students may discuss normally, but cannot publish URLs.
  -- Privileged staff may share external links; flood protection still applies.
  if not v_is_staff and v_text ~
    '((https?|ftp)://|www\.|discord\.gg/|t\.me/|wa\.me/|([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+(com|co|net|org|edu|gov|io|ai|app|dev|gg|tv|me|info|biz|xyz|online|site|store|cloud|tech|es|link|uk|de|fr|mx|ar|br|pe|cl|ec|us)([[:space:]/?#:]|$))'
  then
    raise exception using
      errcode = 'P0001',
      message = 'KERUV_EXTERNAL_LINK';
  end if;

  -- Catch an immediately repeated substantial message in the same channel.
  -- The existing database rate-limit trigger separately enforces 5/minute.
  if tg_op = 'INSERT'
     and char_length(v_text) >= 8
     and exists (
       select 1
       from public.community_messages previous_message
       where previous_message.author_id = v_actor
         and previous_message.channel_id = new.channel_id
         and lower(previous_message.body) = v_text
         and previous_message.created_at > v_now - interval '5 seconds'
     )
  then
    raise exception using
      errcode = 'P0001',
      message = 'KERUV_DUPLICATE_MESSAGE';
  end if;

  return new;
end;
$function$;

revoke all on function private.keruv_guard_community_message()
  from public, anon, authenticated, service_role;

drop trigger if exists community_messages_keruv_guard on public.community_messages;
create trigger community_messages_keruv_guard
before insert or update of body
on public.community_messages
for each row
execute function private.keruv_guard_community_message();

comment on function private.keruv_guard_community_message() is
  'KÉRUV deterministic chat guard: blocks external URLs for regular members and immediate repeated messages.';

commit;;
