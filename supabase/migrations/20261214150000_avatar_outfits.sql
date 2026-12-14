-- Creaciones del editor de avatares ("Crear un nuevo personaje"): looks guardados por cada estudiante.
create table if not exists public.user_avatar_outfits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  config jsonb not null check (jsonb_typeof(config) = 'object' and pg_column_size(config) <= 16384),
  created_at timestamptz not null default now()
);

create index if not exists user_avatar_outfits_user_idx on public.user_avatar_outfits (user_id, created_at desc);

alter table public.user_avatar_outfits enable row level security;
revoke all on table public.user_avatar_outfits from anon, authenticated;
grant select, insert, delete on table public.user_avatar_outfits to authenticated;
grant all on table public.user_avatar_outfits to service_role;

drop policy if exists user_avatar_outfits_select_own on public.user_avatar_outfits;
create policy user_avatar_outfits_select_own on public.user_avatar_outfits
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists user_avatar_outfits_insert_own on public.user_avatar_outfits;
create policy user_avatar_outfits_insert_own on public.user_avatar_outfits
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and (select count(*) from public.user_avatar_outfits o where o.user_id = (select auth.uid())) < 60
  );

drop policy if exists user_avatar_outfits_delete_own on public.user_avatar_outfits;
create policy user_avatar_outfits_delete_own on public.user_avatar_outfits
  for delete to authenticated using ((select auth.uid()) = user_id);
