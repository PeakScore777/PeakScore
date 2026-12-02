-- Enable Discord-style voice and stage channels without changing existing text channels.
alter table public.community_channels
  drop constraint if exists community_channels_type_check;

alter table public.community_channels
  add constraint community_channels_type_check
  check (channel_type in ('text','announcement','voice','stage'));

-- Preserve existing founder-only RPC behavior and widen only the channel-type allow-list.
do $migration$
declare
  v_definition text;
begin
  v_definition := pg_get_functiondef(
    'public.manage_community_channel(text,uuid,text,text,text,text,integer,boolean,boolean,text,text,text)'::regprocedure
  );
  if position('p_channel_type not in (''text'',''announcement'')' in v_definition) > 0 then
    v_definition := replace(
      v_definition,
      'p_channel_type not in (''text'',''announcement'')',
      'p_channel_type not in (''text'',''announcement'',''voice'',''stage'')'
    );
    execute v_definition;
  elsif position('p_channel_type not in (''text'',''announcement'',''voice'',''stage'')' in v_definition) = 0 then
    raise exception 'Unexpected manage_community_channel definition';
  end if;

  v_definition := pg_get_functiondef(
    'public.manage_community_space_channel(uuid,text,uuid,text,text,text,text,integer,boolean,boolean,text,text,text)'::regprocedure
  );
  if position('p_channel_type not in (''text'',''announcement'')' in v_definition) > 0 then
    v_definition := replace(
      v_definition,
      'p_channel_type not in (''text'',''announcement'')',
      'p_channel_type not in (''text'',''announcement'',''voice'',''stage'')'
    );
    execute v_definition;
  elsif position('p_channel_type not in (''text'',''announcement'',''voice'',''stage'')' in v_definition) = 0 then
    raise exception 'Unexpected manage_community_space_channel definition';
  end if;
end;
$migration$;

-- Seed two starter rooms in the existing global community.
insert into public.community_channels
  (space_id,slug,name,description,category,position,is_private,is_read_only,channel_type,icon_key,accent_color)
values
  (
    '00000000-0000-4000-8000-000000000001'::uuid,
    'sala-general',
    'Sala general',
    'Canal de voz abierto de PeakScore. Micrófono y cámara opcional; compartir pantalla requiere un rol autorizado.',
    'AULAS Y EVENTOS',
    10,
    false,
    false,
    'voice',
    'volume-2',
    '#7FE05C'
  ),
  (
    '00000000-0000-4000-8000-000000000001'::uuid,
    'escenario-eventos',
    'Escenario de eventos',
    'Canal de escenario para clases, presentaciones y eventos. Los espectadores escuchan y los ponentes autorizados pueden participar.',
    'AULAS Y EVENTOS',
    20,
    false,
    false,
    'stage',
    'podcast',
    '#01C8EF'
  )
on conflict (space_id,slug) do nothing;
