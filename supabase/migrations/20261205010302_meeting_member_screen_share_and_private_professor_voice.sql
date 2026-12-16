-- Members can share a screen in voice rooms, while the server-side reservation
-- continues to enforce a single active screen share per meeting.
-- Add a dedicated private voice room for community staff.

begin;

alter table public.community_voice_channel_settings
  alter column screen_share_roles set default array[
    'fundador',
    'administrador',
    'moderador',
    'profesor',
    'docente',
    'estudiante',
    'miembro',
    'colaborador',
    'colaborador_preicfes'
  ]::text[];

-- Extend existing channel configurations without discarding roles that the
-- Founder may have added manually.
update public.community_voice_channel_settings as settings
set screen_share_roles = array(
  select distinct roles.role_key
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
  order by roles.role_key
)
from public.community_channels as channel
where channel.id = settings.channel_id
  and channel.channel_type in ('voice','stage');

-- A private voice room under the existing PROFESORES sidebar category.
-- The channel RLS policy delegates visibility to
-- private.can_view_private_community_channel, which already permits Founder,
-- administrators, moderators and professors while excluding ordinary members.
insert into public.community_channels
  (space_id,slug,name,description,category,position,is_private,is_read_only,channel_type,icon_key,accent_color)
values
  (
    '00000000-0000-4000-8000-000000000001'::uuid,
    'voz-de-profesores',
    'Voz de profesores',
    'Sala privada de voz para Founder, administradores, moderadores y profesores.',
    'PROFESORES',
    30,
    true,
    false,
    'voice',
    'volume-2',
    '#E6B85C'
  )
on conflict (space_id,slug) do update
set name = excluded.name,
    description = excluded.description,
    category = excluded.category,
    position = excluded.position,
    is_private = true,
    is_read_only = false,
    channel_type = 'voice',
    icon_key = excluded.icon_key,
    accent_color = excluded.accent_color
where public.community_channels.is_archived = false;

-- Ensure the voice-settings row exists, including for a channel restored from
-- an earlier partial migration. The channel trigger also creates this row.
insert into public.community_voice_channel_settings (channel_id)
select channel.id
from public.community_channels as channel
where channel.space_id = '00000000-0000-4000-8000-000000000001'::uuid
  and channel.slug = 'voz-de-profesores'
  and channel.channel_type = 'voice'
  and channel.is_archived = false
on conflict (channel_id) do nothing;

-- Keep the new staff room consistent with the global member screen-share
-- policy. Only users who pass private-channel RLS can obtain a room token.
update public.community_voice_channel_settings as settings
set screen_share_roles = array[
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
from public.community_channels as channel
where channel.id = settings.channel_id
  and channel.space_id = '00000000-0000-4000-8000-000000000001'::uuid
  and channel.slug = 'voz-de-profesores'
  and channel.channel_type = 'voice'
  and channel.is_archived = false;

commit;
;
