-- Duelos: monedas por partida (con tope diario), racha de victorias guardada en el
-- servidor y cajas con potenciadores. NO TOCA el Elo ni la función que cierra la
-- partida: todo cuelga de un trigger que se dispara cuando una partida pasa a "terminada".
--
-- Economía (pensada para no inflar PeakCoins):
--   * Por partida (solo si respondiste algo y no abandonaste): victoria 8, empate 4, derrota 3.
--   * Tope diario de 60 monedas por partidas (100 con la mejora "Tope ampliado" activa ese día).
--   * Una caja cuesta 120: con el tope normal tardas ~2 días de partidas en comprar una.
--   * Los premios de moneda de las cajas pagan menos de lo que cuesta la caja en promedio.
-- Todo lo escribe el servidor (service_role); el navegador no puede llamar nada de esto.

-- ---------------------------------------------------------------- tablas
create table if not exists public.el_pvp_racha (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  racha integer not null default 0 check (racha >= 0),
  mejor integer not null default 0 check (mejor >= 0),
  actualizada_at timestamptz not null default now()
);

create table if not exists public.el_pvp_boosts (
  user_id uuid not null references public.profiles(id) on delete cascade,
  tipo text not null check (tipo in ('escudo_racha', 'x2_monedas', 'impulso_racha', 'iman_monedas', 'tope_ampliado')),
  restantes integer not null check (restantes >= 0),
  primary key (user_id, tipo)
);

create table if not exists private.el_pvp_monedas_dia (
  user_id uuid not null references public.profiles(id) on delete cascade,
  dia date not null,
  monedas integer not null default 0 check (monedas >= 0),
  ampliado boolean not null default false,
  primary key (user_id, dia)
);

create table if not exists private.el_pvp_premios_partida (
  partida_id uuid not null,
  user_id uuid not null,
  monedas integer not null default 0,
  primary key (partida_id, user_id)
);

create table if not exists private.el_cajas (
  id text primary key check (id ~ '^[a-z0-9_]{2,30}$'),
  nombre text not null,
  precio integer not null check (precio between 1 and 5000),
  activa boolean not null default true
);

create table if not exists private.el_caja_premios (
  id text primary key check (id ~ '^[a-z0-9_]{2,40}$'),
  caja_id text not null references private.el_cajas(id) on delete cascade,
  nombre text not null,
  tipo text not null check (tipo in ('monedas', 'escudo_racha', 'x2_monedas', 'impulso_racha', 'iman_monedas', 'tope_ampliado')),
  valor integer not null check (valor > 0),
  peso integer not null check (peso > 0),
  rareza text not null check (rareza in ('comun', 'rara', 'epica', 'legendaria'))
);

create table if not exists public.el_cajas_aperturas (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  caja_id text not null,
  premio_id text not null,
  precio integer not null,
  created_at timestamptz not null default now()
);
create index if not exists el_cajas_aperturas_user on public.el_cajas_aperturas (user_id, created_at desc);

alter table public.el_pvp_racha enable row level security;
alter table public.el_pvp_boosts enable row level security;
alter table public.el_cajas_aperturas enable row level security;
alter table private.el_pvp_monedas_dia enable row level security;
alter table private.el_pvp_premios_partida enable row level security;
alter table private.el_cajas enable row level security;
alter table private.el_caja_premios enable row level security;
revoke all on table public.el_pvp_racha, public.el_pvp_boosts, public.el_cajas_aperturas from public, anon, authenticated;
revoke all on table private.el_pvp_monedas_dia, private.el_pvp_premios_partida, private.el_cajas, private.el_caja_premios from public, anon, authenticated;
grant select on table public.el_pvp_racha, public.el_pvp_boosts, public.el_cajas_aperturas to service_role;
grant select on table private.el_cajas, private.el_caja_premios to service_role;

-- ---------------------------------------------------------------- catálogo
insert into private.el_cajas (id, nombre, precio) values ('despertar', 'Caja del Despertar', 120)
on conflict (id) do nothing;

insert into private.el_caja_premios (id, caja_id, nombre, tipo, valor, peso, rareza) values
  ('monedas_60',   'despertar', '60 PeakCoins',                 'monedas',       60, 22, 'comun'),
  ('monedas_100',  'despertar', '100 PeakCoins',                'monedas',      100, 14, 'rara'),
  ('monedas_160',  'despertar', '160 PeakCoins',                'monedas',      160,  4, 'epica'),
  ('escudo_1',     'despertar', 'Escudo de racha',              'escudo_racha',   1, 20, 'rara'),
  ('escudo_3',     'despertar', 'Escudo de racha x3',           'escudo_racha',   3,  4, 'epica'),
  ('x2_monedas_5', 'despertar', 'Monedas x2 por 5 partidas',    'x2_monedas',     5, 14, 'rara'),
  ('x2_monedas_10','despertar', 'Monedas x2 por 10 partidas',   'x2_monedas',    10,  4, 'epica'),
  ('racha_5',      'despertar', 'Impulso de racha (5 partidas)','impulso_racha',  5, 10, 'rara'),
  ('iman_10',      'despertar', 'Imán de monedas (10 partidas)','iman_monedas',  10,  6, 'rara'),
  ('tope_hoy',     'despertar', 'Tope ampliado hoy',            'tope_ampliado',  1,  2, 'legendaria')
on conflict (id) do nothing;

-- ---------------------------------------------------------------- premiar partida
-- Se ejecuta al terminar una partida (trigger). Paga monedas con tope y actualiza la racha.
create or replace function private.el_pvp_premiar_partida()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
  v_gano boolean;
  v_perdio boolean;
  v_dia date := (pg_catalog.now() at time zone 'America/Bogota')::date;
  v_base integer;
  v_mult integer;
  v_extra integer;
  v_tope integer;
  v_hoy integer;
  v_ampliado boolean;
  v_pago integer;
  v_racha integer;
  v_escudo integer;
begin
  for r in select x.user_id, x.equipo, x.aciertos, x.abandono from public.el_pvp_participantes x where x.partida_id = new.id loop
    -- Idempotente: una partida premia una sola vez a cada jugador.
    insert into private.el_pvp_premios_partida (partida_id, user_id) values (new.id, r.user_id) on conflict do nothing;
    if not found then continue; end if;

    v_gano := new.ganador is not null and new.ganador <> 0 and new.ganador = r.equipo;
    v_perdio := new.ganador is not null and new.ganador <> 0 and new.ganador <> r.equipo;

    -- Racha (la guarda el servidor; el escudo evita perderla una vez).
    insert into public.el_pvp_racha (user_id) values (r.user_id) on conflict do nothing;
    select racha into v_racha from public.el_pvp_racha where user_id = r.user_id for update;
    if v_gano then
      select restantes into v_escudo from public.el_pvp_boosts where user_id = r.user_id and tipo = 'impulso_racha' for update;
      v_racha := v_racha + case when coalesce(v_escudo, 0) > 0 then 2 else 1 end;
      if coalesce(v_escudo, 0) > 0 then
        update public.el_pvp_boosts set restantes = restantes - 1 where user_id = r.user_id and tipo = 'impulso_racha';
      end if;
    elsif v_perdio then
      select restantes into v_escudo from public.el_pvp_boosts where user_id = r.user_id and tipo = 'escudo_racha' for update;
      if coalesce(v_escudo, 0) > 0 then
        update public.el_pvp_boosts set restantes = restantes - 1 where user_id = r.user_id and tipo = 'escudo_racha';
      else
        v_racha := 0;
      end if;
    end if;
    update public.el_pvp_racha set racha = v_racha, mejor = greatest(mejor, v_racha), actualizada_at = pg_catalog.now() where user_id = r.user_id;

    -- Monedas: solo si jugaste de verdad.
    if r.abandono or r.aciertos < 1 then continue; end if;
    v_base := case when v_gano then 8 when v_perdio then 3 else 4 end;

    v_mult := 1;
    select 2 into v_mult from public.el_pvp_boosts where user_id = r.user_id and tipo = 'x2_monedas' and restantes > 0 for update;
    v_mult := coalesce(v_mult, 1);
    v_extra := 0;
    if exists (select 1 from public.el_pvp_boosts where user_id = r.user_id and tipo = 'iman_monedas' and restantes > 0) then v_extra := 3; end if;
    v_pago := v_base * v_mult + v_extra;

    insert into private.el_pvp_monedas_dia (user_id, dia) values (r.user_id, v_dia) on conflict do nothing;
    select monedas, ampliado into v_hoy, v_ampliado from private.el_pvp_monedas_dia where user_id = r.user_id and dia = v_dia for update;
    if not v_ampliado and exists (select 1 from public.el_pvp_boosts where user_id = r.user_id and tipo = 'tope_ampliado' and restantes > 0) then
      v_ampliado := true;
      update public.el_pvp_boosts set restantes = restantes - 1 where user_id = r.user_id and tipo = 'tope_ampliado';
    end if;
    v_tope := case when v_ampliado then 100 else 60 end;
    v_pago := greatest(0, least(v_pago, v_tope - v_hoy));

    update private.el_pvp_monedas_dia set monedas = monedas + v_pago, ampliado = v_ampliado where user_id = r.user_id and dia = v_dia;
    if v_pago > 0 then
      update public.profiles set coins = coins + v_pago where id = r.user_id;
      update private.el_pvp_premios_partida set monedas = v_pago where partida_id = new.id and user_id = r.user_id;
      -- Gasta un uso de los potenciadores que realmente se aplicaron.
      if v_mult = 2 then update public.el_pvp_boosts set restantes = restantes - 1 where user_id = r.user_id and tipo = 'x2_monedas'; end if;
      if v_extra > 0 then update public.el_pvp_boosts set restantes = restantes - 1 where user_id = r.user_id and tipo = 'iman_monedas'; end if;
    end if;
  end loop;
  delete from public.el_pvp_boosts where restantes <= 0;
  return new;
end;
$$;
revoke all on function private.el_pvp_premiar_partida() from public, anon, authenticated;

drop trigger if exists el_pvp_premiar on public.el_pvp_partidas;
create trigger el_pvp_premiar
  after update of estado on public.el_pvp_partidas
  for each row when (old.estado is distinct from 'terminada' and new.estado = 'terminada')
  execute function private.el_pvp_premiar_partida();

-- ---------------------------------------------------------------- comprar caja
create or replace function public.el_caja_comprar(p_user uuid, p_caja text)
returns table (premio_id text, nombre text, tipo text, valor integer, rareza text, saldo integer)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_precio integer;
  v_saldo integer;
  v_total integer;
  v_tiro integer;
  v_acum integer := 0;
  p record;
  v_elegido record;
  v_actual integer;
begin
  if p_user is null or p_caja is null then raise exception 'Invalid box' using errcode = '22023'; end if;
  select c.precio into v_precio from private.el_cajas c where c.id = p_caja and c.activa;
  if not found then raise exception 'Unknown box' using errcode = '22023'; end if;

  select pr.coins into v_saldo from public.profiles pr where pr.id = p_user for update;
  if not found then raise exception 'Player profile not found' using errcode = 'P0002'; end if;
  if v_saldo < v_precio then
    return query select null::text, null::text, 'sin_saldo'::text, 0, null::text, v_saldo;
    return;
  end if;

  select sum(x.peso) into v_total from private.el_caja_premios x where x.caja_id = p_caja;
  v_tiro := 1 + floor(pg_catalog.random() * v_total)::int;
  for p in select * from private.el_caja_premios x where x.caja_id = p_caja order by x.id loop
    v_acum := v_acum + p.peso;
    if v_tiro <= v_acum then v_elegido := p; exit; end if;
  end loop;

  update public.profiles set coins = coins - v_precio where id = p_user returning coins into v_saldo;

  if v_elegido.tipo = 'monedas' then
    update public.profiles set coins = coins + v_elegido.valor where id = p_user returning coins into v_saldo;
  else
    select restantes into v_actual from public.el_pvp_boosts where user_id = p_user and tipo = v_elegido.tipo for update;
    insert into public.el_pvp_boosts (user_id, tipo, restantes) values (p_user, v_elegido.tipo, least(v_elegido.valor, 30))
    on conflict (user_id, tipo) do update set restantes = least(30, public.el_pvp_boosts.restantes + v_elegido.valor);
  end if;

  insert into public.el_cajas_aperturas (user_id, caja_id, premio_id, precio) values (p_user, p_caja, v_elegido.id, v_precio);
  return query select v_elegido.id, v_elegido.nombre, v_elegido.tipo, v_elegido.valor, v_elegido.rareza, v_saldo;
end;
$$;
revoke all on function public.el_caja_comprar(uuid, text) from public, anon, authenticated;
grant execute on function public.el_caja_comprar(uuid, text) to service_role;

-- ---------------------------------------------------------------- lectura para la interfaz
create or replace function public.el_cajas_info(p_user uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'cajas', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'nombre', c.nombre, 'precio', c.precio,
        'premios', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'nombre', x.nombre, 'tipo', x.tipo, 'valor', x.valor, 'rareza', x.rareza,
          'prob', round(100.0 * x.peso / (select sum(y.peso) from private.el_caja_premios y where y.caja_id = c.id), 1)) order by x.peso desc), '[]'::jsonb)
          from private.el_caja_premios x where x.caja_id = c.id)) order by c.precio) from private.el_cajas c where c.activa), '[]'::jsonb),
    'boosts', coalesce((select jsonb_agg(jsonb_build_object('tipo', b.tipo, 'restantes', b.restantes)) from public.el_pvp_boosts b where b.user_id = p_user and b.restantes > 0), '[]'::jsonb),
    'racha', coalesce((select r.racha from public.el_pvp_racha r where r.user_id = p_user), 0),
    'mejor', coalesce((select r.mejor from public.el_pvp_racha r where r.user_id = p_user), 0),
    'monedas_hoy', coalesce((select d.monedas from private.el_pvp_monedas_dia d where d.user_id = p_user and d.dia = (pg_catalog.now() at time zone 'America/Bogota')::date), 0),
    'tope_hoy', case when exists (select 1 from private.el_pvp_monedas_dia d where d.user_id = p_user and d.dia = (pg_catalog.now() at time zone 'America/Bogota')::date and d.ampliado) then 100 else 60 end
  );
$$;
revoke all on function public.el_cajas_info(uuid) from public, anon, authenticated;
grant execute on function public.el_cajas_info(uuid) to service_role;
