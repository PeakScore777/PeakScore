-- Avatar del perfil (apartado /perfil/avatar).
-- Guarda solo la configuración del personaje (piezas, variantes y paletas);
-- las imágenes se componen en el navegador a partir de los recursos LPC
-- estáticos de public/avatar-assets/lpc. No toca tablas ni políticas existentes.

create table if not exists public.user_avatars (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  config jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint user_avatars_config_is_object check (jsonb_typeof(config) = 'object'),
  constraint user_avatars_config_size check (pg_column_size(config) <= 16384)
);

comment on table public.user_avatars is
  'Configuración del avatar pixel-art de cada estudiante (recursos Universal LPC). Validada por /api/profile/avatar.';

create or replace function public.touch_user_avatars_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists user_avatars_touch_updated_at on public.user_avatars;
create trigger user_avatars_touch_updated_at
  before update on public.user_avatars
  for each row execute function public.touch_user_avatars_updated_at();

alter table public.user_avatars enable row level security;

revoke all on table public.user_avatars from anon;
revoke all on table public.user_avatars from authenticated;
grant select, insert, update on table public.user_avatars to authenticated;
grant all on table public.user_avatars to service_role;

-- El avatar es una apariencia pública dentro de PeakScore (perfil público,
-- comunidad): cualquier usuario con sesión puede verlo; solo el dueño lo edita.
drop policy if exists user_avatars_select_authenticated on public.user_avatars;
create policy user_avatars_select_authenticated
  on public.user_avatars
  for select to authenticated
  using (true);

drop policy if exists user_avatars_insert_own on public.user_avatars;
create policy user_avatars_insert_own
  on public.user_avatars
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists user_avatars_update_own on public.user_avatars;
create policy user_avatars_update_own
  on public.user_avatars
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
