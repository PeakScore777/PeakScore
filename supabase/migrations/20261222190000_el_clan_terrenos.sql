-- Terrenos de clan: cada clan puede comprar lotes alrededor de su fortaleza con PeakCoins.
-- Comprar un lote tala los árboles de esa zona del mapa y amplía el territorio de la fortaleza.
-- El precio lo calcula el servidor (área x tipo de suelo) y esta función lo cobra y lo registra en una sola transacción.
-- NO se aplica a producción sin autorización explícita.

create table if not exists public.el_clan_terrenos (
  clan_id uuid not null references public.el_clanes(id) on delete cascade,
  lote smallint not null check (lote between 0 and 15),
  tipo text not null check (tipo in ('llanura', 'bosque')),
  area integer not null check (area > 0),
  precio integer not null check (precio >= 0),
  comprador uuid not null references public.profiles(id),
  comprado_at timestamptz not null default now(),
  primary key (clan_id, lote)
);

alter table public.el_clan_terrenos enable row level security;
revoke all on table public.el_clan_terrenos from public, anon, authenticated;
grant all on table public.el_clan_terrenos to service_role;

create or replace function public.el_clan_comprar_terreno(p_user uuid, p_lote integer, p_tipo text, p_area integer, p_precio integer)
returns jsonb language plpgsql security definer set search_path to ''
as $$
declare me public.el_clan_miembros%rowtype; v_coins integer;
begin
  if p_user is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  if p_lote is null or p_lote < 0 or p_lote > 15 or p_tipo not in ('llanura', 'bosque') or p_area <= 0 or p_precio < 0 then
    raise exception 'Invalid plot' using errcode = '22023';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text || ':terreno', 0));
  select * into me from public.el_clan_miembros where user_id = p_user;
  if not found or not private.el_puede(me.rol, 'mejorar') then raise exception 'Not allowed' using errcode = '42501'; end if;
  -- Candado del clan: dos compras a la vez no pisan el mismo lote.
  perform 1 from public.el_clanes where id = me.clan_id and disuelto_at is null for update;
  if not found then raise exception 'Clan not found' using errcode = 'P0002'; end if;
  if exists (select 1 from public.el_clan_terrenos where clan_id = me.clan_id and lote = p_lote) then
    raise exception 'Plot already owned' using errcode = 'P0001';
  end if;
  -- El segundo anillo (8 a 15) exige tener el lote de adentro en la misma dirección.
  if p_lote >= 8 and not exists (select 1 from public.el_clan_terrenos where clan_id = me.clan_id and lote = p_lote - 8) then
    raise exception 'Inner plot required' using errcode = 'P0003';
  end if;
  select coins into v_coins from public.profiles where id = p_user for update;
  if coalesce(v_coins, 0) < p_precio then raise exception 'Not enough PeakCoins' using errcode = 'P0007'; end if;
  update public.profiles set coins = coins - p_precio where id = p_user;
  insert into public.el_clan_terrenos (clan_id, lote, tipo, area, precio, comprador) values (me.clan_id, p_lote, p_tipo, p_area, p_precio, p_user);
  perform private.el_historial(me.clan_id, 'terreno_comprado', p_user, jsonb_build_object('lote', p_lote, 'tipo', p_tipo, 'area', p_area, 'peakcoins', p_precio));
  return jsonb_build_object('lote', p_lote, 'tipo', p_tipo, 'area', p_area, 'peakcoins', p_precio, 'coins', v_coins - p_precio);
end;
$$;

-- Lotes de todos los clanes vivos: el mapa los necesita para talar los árboles y evitar que dos clanes se pisen.
create or replace function public.el_terrenos_mapa()
returns jsonb language sql stable security definer set search_path to ''
as $$
  select coalesce(jsonb_object_agg(clan_id, lotes), '{}'::jsonb)
  from (
    select t.clan_id, jsonb_agg(t.lote order by t.lote) as lotes
    from public.el_clan_terrenos t join public.el_clanes c on c.id = t.clan_id and c.disuelto_at is null
    group by t.clan_id
  ) x
$$;

revoke all on function public.el_clan_comprar_terreno(uuid, integer, text, integer, integer) from public, anon, authenticated;
grant execute on function public.el_clan_comprar_terreno(uuid, integer, text, integer, integer) to service_role;
revoke all on function public.el_terrenos_mapa() from public, anon, authenticated;
grant execute on function public.el_terrenos_mapa() to service_role;
