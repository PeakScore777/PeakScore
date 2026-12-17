-- Ranking de la comunidad (/comunidad/ranking): semanal, mensual y general.
--
-- Aditiva: no cambia políticas ni triggers existentes.
-- 1. private.xp_eventos + trigger AFTER UPDATE OF xp en profiles: guarda cada
--    subida de XP para poder sumar por semana y por mes (desde que se aplique;
--    el general usa profiles.xp completo).
-- 2. public.user_badge_showcase: las insignias que cada quien elige mostrar
--    (en orden). Solo se escriben con set_my_badge_showcase, que exige que la
--    insignia esté desbloqueada en user_badges.
-- 3. get_community_ranking / get_my_community_rank: datos públicos dentro de
--    la comunidad (nombre, nivel, XP, insignias elegidas y avatar). Nunca el
--    correo ni otros datos privados. Hasta el puesto 150 para todos; más allá,
--    solo la ventana alrededor del propio puesto ("Ir a mi posición").
-- 4. user_avatars en la publicación de Realtime para que los avatares del
--    ranking cambien en vivo (la tabla ya es legible por cualquier usuario con
--    sesión según su política existente).

create schema if not exists private;

-- ----------------------------------------------------------- XP por periodo
create table if not exists private.xp_eventos (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  amount integer not null check (amount > 0),
  created_at timestamptz not null default now()
);
create index if not exists xp_eventos_tiempo_idx on private.xp_eventos (created_at, user_id);
alter table private.xp_eventos enable row level security;
revoke all on table private.xp_eventos from public, anon, authenticated;

create or replace function private.registrar_xp_evento()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
begin
  if new.xp > coalesce(old.xp, 0) then
    insert into private.xp_eventos (user_id, amount) values (new.id, new.xp - coalesce(old.xp, 0));
  end if;
  return null;
end;
$$;
revoke all on function private.registrar_xp_evento() from public, anon, authenticated;

drop trigger if exists profiles_xp_eventos on public.profiles;
create trigger profiles_xp_eventos
  after update of xp on public.profiles
  for each row when (new.xp is distinct from old.xp)
  execute function private.registrar_xp_evento();

-- ------------------------------------------------------------ Insignias vitrina
create table if not exists public.user_badge_showcase (
  user_id uuid not null references public.profiles(id) on delete cascade,
  badge_key text not null check (badge_key ~ '^badge:[a-z0-9_-]{2,60}$'),
  position smallint not null check (position between 1 and 12),
  primary key (user_id, position),
  unique (user_id, badge_key)
);
alter table public.user_badge_showcase enable row level security;
revoke all on table public.user_badge_showcase from public, anon, authenticated;
grant select on table public.user_badge_showcase to authenticated;
grant all on table public.user_badge_showcase to service_role;
drop policy if exists user_badge_showcase_select on public.user_badge_showcase;
-- La vitrina es pública dentro de PeakScore (se ve en el ranking y el perfil).
create policy user_badge_showcase_select on public.user_badge_showcase
  for select to authenticated using (true);

-- Reemplaza la vitrina del usuario con sesión. Solo insignias desbloqueadas.
create or replace function public.set_my_badge_showcase(p_badges text[])
returns text[]
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_user uuid := auth.uid();
  v_key text;
  v_i integer := 0;
begin
  if v_user is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  if p_badges is null or cardinality(p_badges) > 12
     or (select count(distinct x) from unnest(p_badges) x) <> cardinality(p_badges) then
    raise exception 'Invalid showcase' using errcode = '22023';
  end if;
  foreach v_key in array p_badges loop
    if v_key is null or v_key !~ '^badge:[a-z0-9_-]{2,60}$'
       or not exists (select 1 from public.user_badges ub where ub.user_id = v_user and ub.badge_id = substring(v_key from 7)) then
      raise exception 'Badge not unlocked' using errcode = '42501';
    end if;
  end loop;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_user::text || ':vitrina', 0));
  delete from public.user_badge_showcase where user_id = v_user;
  foreach v_key in array p_badges loop
    v_i := v_i + 1;
    insert into public.user_badge_showcase (user_id, badge_key, position) values (v_user, v_key, v_i);
  end loop;
  return p_badges;
end;
$$;
revoke all on function public.set_my_badge_showcase(text[]) from public, anon;
grant execute on function public.set_my_badge_showcase(text[]) to authenticated;

-- --------------------------------------------------------------- Ranking
-- Puntaje de cada usuario en el periodo (Bogotá: la semana empieza el lunes).
create or replace function private.ranking_puntajes(p_periodo text)
returns table(user_id uuid, puntaje integer)
language sql
stable
security definer
set search_path to ''
as $$
  with limites as (
    select case p_periodo
      when 'semanal' then (date_trunc('week', now() at time zone 'America/Bogota')) at time zone 'America/Bogota'
      when 'mensual' then (date_trunc('month', now() at time zone 'America/Bogota')) at time zone 'America/Bogota'
    end as desde
  )
  select p.id, p.xp
  from public.profiles p
  where p_periodo = 'general' and coalesce(p.xp, 0) > 0
  union all
  select e.user_id, least(sum(e.amount), 2147483647)::integer
  from private.xp_eventos e, limites l
  where p_periodo in ('semanal', 'mensual') and e.created_at >= l.desde
  group by e.user_id;
$$;
revoke all on function private.ranking_puntajes(text) from public, anon, authenticated;

create or replace function private.ranking_ordenado(p_periodo text)
returns table(posicion integer, user_id uuid, puntaje integer, total integer)
language sql
stable
security definer
set search_path to ''
as $$
  select (row_number() over (order by r.puntaje desc, p.level desc, p.created_at, p.id))::integer,
         r.user_id, r.puntaje, (count(*) over ())::integer
  from private.ranking_puntajes(p_periodo) r
  join public.profiles p on p.id = r.user_id;
$$;
revoke all on function private.ranking_ordenado(text) from public, anon, authenticated;

create or replace function private.ranking_acceso()
returns uuid
language plpgsql
stable
security definer
set search_path to ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  if not private.is_community_enabled() or private.is_community_kicked() or private.is_community_timed_out() then
    raise exception 'Community access is restricted' using errcode = '42501';
  end if;
  return v_user;
end;
$$;
revoke all on function private.ranking_acceso() from public, anon, authenticated;

-- Una página del ranking. Top 150 para todos; más allá del 150 solo se puede
-- pedir la ventana de ±25 puestos alrededor del propio puesto.
create or replace function public.get_community_ranking(p_periodo text, p_desde integer, p_cantidad integer)
returns table(posicion integer, user_id uuid, nombre text, nivel integer, xp integer, insignias jsonb, avatar jsonb, total integer, es_yo boolean)
language plpgsql
stable
security definer
set search_path to ''
as $$
declare
  v_user uuid := private.ranking_acceso();
  v_mio integer;
begin
  if p_periodo not in ('semanal', 'mensual', 'general') or p_desde is null or p_desde < 0
     or p_cantidad is null or p_cantidad not between 1 and 50 then
    raise exception 'Invalid ranking page' using errcode = '22023';
  end if;
  if p_desde + p_cantidad > 150 then
    select o.posicion into v_mio from private.ranking_ordenado(p_periodo) o where o.user_id = v_user;
    if v_mio is null or p_desde < v_mio - 26 or p_desde + p_cantidad > v_mio + 25 then
      raise exception 'Outside visible ranking' using errcode = '42501';
    end if;
  end if;
  return query
    select o.posicion, o.user_id,
           coalesce(nullif(btrim(p.full_name), ''), 'Aventurero'),
           coalesce(p.level, 1), o.puntaje,
           coalesce((
             select jsonb_agg(jsonb_build_object('key', s.badge_key, 'nombre', b.name, 'descripcion', b.description, 'icono', b.icon) order by s.position)
             from public.user_badge_showcase s
             join public.badges b on b.id = substring(s.badge_key from 7)
             join public.user_badges ub on ub.user_id = s.user_id and ub.badge_id = b.id
             where s.user_id = o.user_id
           ), '[]'::jsonb),
           (select a.config from public.user_avatars a where a.user_id = o.user_id),
           o.total,
           o.user_id = v_user
    from private.ranking_ordenado(p_periodo) o
    join public.profiles p on p.id = o.user_id
    where o.posicion > p_desde and o.posicion <= p_desde + p_cantidad
    order by o.posicion;
end;
$$;
revoke all on function public.get_community_ranking(text, integer, integer) from public, anon;
grant execute on function public.get_community_ranking(text, integer, integer) to authenticated;

-- Mi puesto en el periodo (null si aún no tengo XP en ese periodo).
create or replace function public.get_my_community_rank(p_periodo text)
returns table(posicion integer, xp integer, nivel integer, total integer)
language plpgsql
stable
security definer
set search_path to ''
as $$
declare
  v_user uuid := private.ranking_acceso();
begin
  if p_periodo not in ('semanal', 'mensual', 'general') then
    raise exception 'Invalid ranking period' using errcode = '22023';
  end if;
  return query
    select o.posicion, o.puntaje, coalesce(p.level, 1), o.total
    from private.ranking_ordenado(p_periodo) o
    join public.profiles p on p.id = o.user_id
    where o.user_id = v_user;
end;
$$;
revoke all on function public.get_my_community_rank(text) from public, anon;
grant execute on function public.get_my_community_rank(text) to authenticated;

-- ------------------------------------------------------- Realtime de avatares
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'user_avatars') then
    execute 'alter publication supabase_realtime add table public.user_avatars';
  end if;
end;
$$;
