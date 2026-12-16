-- Admin-only @everyone mentions and first-page autocomplete on a bare @.
-- Individual @mentions keep using UUID-backed social identity tokens.
create or replace function public.search_community_member_profiles(
  p_channel_id uuid, p_query text, p_limit integer default 8
)
returns table (user_id uuid, full_name text, avatar_url text, status_text text)
language sql stable security invoker set search_path = ''
as $function$
  select member_profile.user_id, member_profile.display_name as full_name,
    null::text as avatar_url, member_profile.status_text
  from public.community_member_profiles as member_profile
  join public.community_channels as channel
    on channel.id = p_channel_id and channel.is_archived = false
   and (
     channel.is_private = false
     or private.is_community_founder()
     or exists (
       select 1 from public.community_member_roles as assigned_role
       where assigned_role.user_id = auth.uid()
         and assigned_role.role_key in ('profesor', 'moderador', 'administrador')
     )
   )
  where auth.uid() is not null
    and char_length(btrim(coalesce(p_query, ''))) between 0 and 40
    and (
      btrim(coalesce(p_query, '')) = ''
      or left(lower(member_profile.display_name), char_length(btrim(p_query))) = lower(btrim(p_query))
    )
  order by
    (lower(member_profile.display_name) = lower(btrim(coalesce(p_query, '')))) desc,
    member_profile.display_name asc
  limit greatest(1, least(coalesce(p_limit, 8), 8));
$function$;

revoke all on function public.search_community_member_profiles(uuid, text, integer)
  from public, anon, authenticated;
grant execute on function public.search_community_member_profiles(uuid, text, integer)
  to authenticated;

-- UI visibility is not authorization: block typed, pasted, edited or API-created
-- @everyone messages unless the caller is the configured Founder or an Admin.
create or replace function private.guard_community_everyone_mention_permission()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if new.body ~* '(^|[^[:alnum:]_])@everyone([^[:alnum:]_]|$)'
     and not private.is_community_admin() then
    raise exception 'Only the founder or an administrator can use @everyone'
      using errcode = '42501';
  end if;
  return new;
end;
$function$;

revoke all on function private.guard_community_everyone_mention_permission()
  from public, anon, authenticated, service_role;

drop trigger if exists community_messages_guard_everyone_mention
  on public.community_messages;
create trigger community_messages_guard_everyone_mention
  before insert or update of body on public.community_messages
  for each row
  execute function private.guard_community_everyone_mention_permission();

comment on function private.guard_community_everyone_mention_permission() is
  'Rejects @everyone in community messages unless auth.uid() is the configured founder or an administrator.';
;
