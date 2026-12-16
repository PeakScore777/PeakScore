-- Keep member screen sharing available in regular voice rooms, but preserve
-- the staff-only screen-share policy on stage channels.

begin;

alter table public.community_voice_channel_settings
  alter column screen_share_roles set default array[
    'fundador',
    'administrador',
    'moderador',
    'profesor'
  ]::text[];

-- Regular voice rooms allow every standard community member role to share.
update public.community_voice_channel_settings as settings
set screen_share_roles = array(
  select distinct role_key
  from unnest(
    coalesce(settings.screen_share_roles, array[]::text[])
    || array[
      'fundador',
      'administrador',
      'moderador',
      'profesor',
      'docente',
      'estudiante',
      'miembro',
      'colaborador',
      'colaborador_preicfes'
    ]::text[]
  ) as roles(role_key)
  order by role_key
)
from public.community_channels as channel
where channel.id = settings.channel_id
  and channel.channel_type = 'voice';

-- Undo the broad member-role expansion for stage channels without deleting
-- unrelated custom role entries.
update public.community_voice_channel_settings as settings
set screen_share_roles = coalesce(
  (
    select array_agg(role_key order by role_key)
    from unnest(coalesce(settings.screen_share_roles, array[]::text[])) as roles(role_key)
    where role_key not in (
      'docente',
      'estudiante',
      'miembro',
      'colaborador',
      'colaborador_preicfes'
    )
  ),
  array['fundador','administrador','moderador','profesor']::text[]
)
from public.community_channels as channel
where channel.id = settings.channel_id
  and channel.channel_type = 'stage';

-- New voice rooms inherit member screen-share permissions; new stage rooms
-- retain the narrower presenter policy. Existing settings are left untouched.
create or replace function private.ensure_community_voice_channel_settings()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if new.channel_type = 'voice' then
    insert into public.community_voice_channel_settings (channel_id,screen_share_roles)
    values (
      new.id,
      array[
        'fundador',
        'administrador',
        'moderador',
        'profesor',
        'docente',
        'estudiante',
        'miembro',
        'colaborador',
        'colaborador_preicfes'
      ]::text[]
    )
    on conflict (channel_id) do nothing;
  elsif new.channel_type = 'stage' then
    insert into public.community_voice_channel_settings (channel_id,screen_share_roles)
    values (
      new.id,
      array['fundador','administrador','moderador','profesor']::text[]
    )
    on conflict (channel_id) do nothing;
  end if;
  return new;
end;
$function$;

revoke all on function private.ensure_community_voice_channel_settings()
  from public, anon, authenticated, service_role;

commit;
;
