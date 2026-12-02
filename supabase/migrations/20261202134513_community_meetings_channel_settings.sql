-- Server-only settings and per-role permissions for voice/stage channels.
create table if not exists public.community_voice_channel_settings (
  channel_id uuid primary key references public.community_channels(id) on delete cascade,
  max_participants smallint not null default 25
    check (max_participants between 2 and 25),
  screen_share_roles text[] not null default
    array['fundador','administrador','moderador','profesor']::text[],
  stage_speaker_roles text[] not null default
    array['fundador','administrador','moderador','profesor','docente']::text[],
  created_at timestamptz not null default now()
);

alter table public.community_voice_channel_settings enable row level security;
revoke all on public.community_voice_channel_settings from public, anon, authenticated;
grant select, insert, update, delete on public.community_voice_channel_settings to service_role;

create or replace function private.ensure_community_voice_channel_settings()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if new.channel_type in ('voice','stage') then
    insert into public.community_voice_channel_settings (channel_id)
    values (new.id)
    on conflict (channel_id) do nothing;
  end if;
  return new;
end;
$function$;

revoke all on function private.ensure_community_voice_channel_settings()
  from public, anon, authenticated, service_role;

drop trigger if exists community_voice_channel_settings_after_write
  on public.community_channels;

create trigger community_voice_channel_settings_after_write
after insert or update of channel_type on public.community_channels
for each row
execute function private.ensure_community_voice_channel_settings();

insert into public.community_voice_channel_settings (channel_id)
select id
from public.community_channels
where channel_type in ('voice','stage')
on conflict (channel_id) do nothing;
