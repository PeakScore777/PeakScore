/**
 * Base de prueba de El Dorado: réplica mínima de lo que Supabase trae
 * (roles, auth.uid(), privilegios por defecto, trigger de profiles) + las
 * migraciones del juego en orden. La usan las pruebas SQL y las HTTP.
 */
export const MIG = new URL("../../supabase/migrations/", import.meta.url).pathname;
export const MIGRACIONES = [
  "20261215060000_juego_recompensas.sql",
  "20261216040000_juego_dominio.sql",
  "20261217050000_juego_partida_autoritativa.sql",
  "20261217060000_private_tables_rls.sql",
  "20261217070000_purchase_profile_cosmetic_internal_op.sql",
  "20261217080000_comunidad_ranking.sql",
];

const U1 = "00000000-0000-4000-8000-000000000001";
const U2 = "00000000-0000-4000-8000-000000000002";
export const STUBS = `
-- Los roles son del clúster (no de la base): varias suites en paralelo pueden
-- intentar crearlos a la vez, así que una carrera perdida no es un error.
do $$ begin create role anon nologin; exception when duplicate_object or unique_violation then null; end $$;
do $$ begin create role authenticated nologin; exception when duplicate_object or unique_violation then null; end $$;
do $$ begin create role service_role nologin bypassrls; exception when duplicate_object or unique_violation then null; end $$;
grant anon, authenticated, service_role to current_user;
grant usage on schema public to anon, authenticated, service_role;
-- Privilegios por defecto de Supabase en public (los mismos que trae la plataforma).
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;

create schema auth;
grant usage on schema auth to anon, authenticated, service_role;
create function auth.uid() returns uuid language sql stable as
  $f$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $f$;
grant execute on function auth.uid() to anon, authenticated, service_role;

create schema private;
grant usage on schema private to anon, authenticated; -- igual que en producción

create table public.profiles (
  id uuid primary key, coins integer not null default 0, xp integer not null default 0, role text not null default 'student',
  email text, created_at timestamptz not null default now(), average_score numeric, streak integer not null default 0,
  simulations integer not null default 0, target_score integer, level integer not null default 1, selected_character text,
  full_name text, avatar_url text
);
alter table public.profiles enable row level security;
create policy profiles_select_own on public.profiles for select to authenticated using (id = auth.uid());

-- Trigger de producción, copiado tal cual (lectura del 17-12-2026), ANTES de
-- la migración de cosméticos: el dueño no puede cambiar campos protegidos
-- salvo dentro de una operación interna autorizada.
create function public.prevent_profile_privilege_changes() returns trigger
language plpgsql security definer set search_path to '' as $f$
begin
  if new.id <> old.id
     or new.role is distinct from old.role
     or new.email is distinct from old.email
     or new.created_at is distinct from old.created_at
     or new.average_score is distinct from old.average_score
     or new.streak is distinct from old.streak
     or new.simulations is distinct from old.simulations
     or new.target_score is distinct from old.target_score
     or new.xp is distinct from old.xp
     or new.coins is distinct from old.coins
     or new.level is distinct from old.level
     or new.selected_character is distinct from old.selected_character then
    if auth.uid() = old.id
       and coalesce(current_setting('peakscore.internal_operation', true), '') in (
         'update_user_streak', 'grant_gamification_reward', 'purchase_character', 'equip_character', 'purchase_avatar_offer'
       ) then
      return new;
    end if;
    if auth.uid() = old.id then
      raise exception 'No tienes permiso para modificar campos protegidos del perfil';
    end if;
  end if;
  return new;
end $f$;
create trigger prevent_profile_privilege_changes before update on public.profiles
  for each row execute function public.prevent_profile_privilege_changes();

-- Cosméticos de perfil (estructura y restricciones de producción).
create table public.community_profile_cosmetics (
  id text primary key check (id ~ '^[a-z][a-z0-9_-]{1,63}$'), name text not null, price_coins integer not null check (price_coins >= 0),
  is_active boolean not null default true
);
create table public.user_profile_cosmetics (
  user_id uuid not null references public.profiles(id) on delete cascade,
  cosmetic_id text not null references public.community_profile_cosmetics(id) on delete restrict,
  purchased_at timestamptz not null default now(), price_paid integer not null check (price_paid >= 0),
  primary key (user_id, cosmetic_id)
);
alter table public.user_profile_cosmetics enable row level security;
create policy user_profile_cosmetics_own on public.user_profile_cosmetics for select to authenticated using (user_id = auth.uid());
create table private.peakcoin_cosmetic_ledger (
  id bigint generated always as identity primary key, user_id uuid not null references public.profiles(id) on delete restrict,
  cosmetic_id text not null references public.community_profile_cosmetics(id), amount integer not null check (amount >= 0),
  balance_after integer not null check (balance_after >= 0), created_at timestamptz not null default clock_timestamp(),
  unique (user_id, cosmetic_id)
);
create table private.community_security_audit (
  id bigint generated always as identity primary key, actor_user_id uuid not null references public.profiles(id),
  target_user_id uuid references public.profiles(id), action_key text not null check (action_key ~ '^[a-z][a-z0-9_]{2,63}$'),
  reason text not null default '', details jsonb not null default '{}', created_at timestamptz not null default clock_timestamp()
);
-- Insignias, avatares y acceso a la comunidad (estructura de producción).
create table public.badges (id text primary key, name text not null, description text, requirement_type text, requirement_target integer, icon text, created_at timestamptz default now());
create table public.user_badges (user_id uuid not null references public.profiles(id) on delete cascade, badge_id text not null references public.badges(id), unlocked_at timestamptz default now(), primary key (user_id, badge_id));
alter table public.badges enable row level security;
alter table public.user_badges enable row level security;
create policy badges_select_all on public.badges for select to authenticated using (true);
create policy user_badges_select_own on public.user_badges for select to authenticated using (user_id = auth.uid());
create table public.user_avatars (user_id uuid primary key references public.profiles(id) on delete cascade, config jsonb not null, created_at timestamptz default now(), updated_at timestamptz default now());
alter table public.user_avatars enable row level security;
create policy user_avatars_select_authenticated on public.user_avatars for select to authenticated using (true);
create table private.community_bloqueos (user_id uuid primary key, tipo text not null);
alter table private.community_bloqueos enable row level security;
create function private.is_community_enabled() returns boolean language sql stable as $f$ select true $f$;
create function private.is_community_kicked() returns boolean language sql stable security definer set search_path to '' as $f$ select exists (select 1 from private.community_bloqueos b where b.user_id = auth.uid() and b.tipo = 'kick') $f$;
create function private.is_community_timed_out() returns boolean language sql stable security definer set search_path to '' as $f$ select exists (select 1 from private.community_bloqueos b where b.user_id = auth.uid() and b.tipo = 'timeout') $f$;
insert into public.badges(id, name, description, icon) values ('primer-paso','Primer paso','Tu primer simulacro','/images/badges/primer-paso.webp'), ('constante-1','Constante','5 días seguidos','/images/badges/constante-1.webp');

alter table private.peakcoin_cosmetic_ledger enable row level security;
alter table private.community_security_audit enable row level security;

create function private.grant_avatar_offer(u uuid, o text, m text) returns void language sql as $f$ select $f$;

-- Tablas privadas existentes que la migración de RLS endurece (estructura mínima).
create table private.creator_storage_budget (id int primary key);
create table private.creator_drive_file_views (id int primary key);
create table private.creator_video_daily_quota (id int primary key);
create table private.blocked_signup_email_domains (domain text primary key);
create table private.backup_20261214_characters (id int);
create table private.backup_20261214_user_characters (id int);
create table private.backup_20261214_selected_character (id int);

insert into public.profiles(id) values ('${U1}'), ('${U2}');
`;
