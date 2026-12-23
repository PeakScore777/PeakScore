-- Ejército del clan: soldados comprados con PeakCoins, guardados en la base y asignables a un destino.
-- Aditivo: dos tablas nuevas y tres funciones. No toca economía, recompensas ni tiendas existentes.
create table if not exists public.el_clan_tropas (
  id uuid primary key default gen_random_uuid(),
  clan_id uuid not null references public.el_clanes(id) on delete cascade,
  unidad text not null check (unidad ~ '^[a-z_]{3,24}$'),
  nivel integer not null default 1 check (nivel between 1 and 10),
  xp integer not null default 0 check (xp >= 0),
  destino text not null default 'disponible' check (destino in ('disponible', 'defensa', 'patrulla', 'exploracion')),
  creado_at timestamptz not null default now(),
  listo_at timestamptz not null default now(),
  comprador uuid references public.profiles(id) on delete set null
);
create index if not exists el_clan_tropas_clan_idx on public.el_clan_tropas (clan_id);
create index if not exists el_clan_tropas_comprador_idx on public.el_clan_tropas (comprador);
alter table public.el_clan_tropas enable row level security;
revoke all on table public.el_clan_tropas from public, anon, authenticated;
grant all on table public.el_clan_tropas to service_role;

-- Una compra = un identificador: reintentos o doble clic nunca cobran dos veces.
create table if not exists public.el_tropas_compras (
  idem uuid primary key,
  clan_id uuid not null references public.el_clanes(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  resultado jsonb not null,
  creado_at timestamptz not null default now()
);
create index if not exists el_tropas_compras_clan_idx on public.el_tropas_compras (clan_id);
create index if not exists el_tropas_compras_user_idx on public.el_tropas_compras (user_id);
alter table public.el_tropas_compras enable row level security;
revoke all on table public.el_tropas_compras from public, anon, authenticated;
grant all on table public.el_tropas_compras to service_role;

-- Nivel del cuartel que ya está terminado (si se está mejorando, cuenta el anterior).
create or replace function private.el_cuartel_nivel(p_clan uuid)
returns integer language sql stable security definer set search_path to ''
as $$
  select coalesce((select e.nivel - case when e.mejora_hasta is not null and e.mejora_hasta > now() then 1 else 0 end
                   from public.el_clan_estructuras e where e.clan_id = p_clan and e.estructura = 'cuartel'), 0)
$$;

create or replace function public.el_tropas_reclutar(
  p_user uuid, p_unidad text, p_cantidad integer, p_precio integer, p_segundos integer,
  p_cuartel_min integer, p_capacidad_base integer, p_capacidad_nivel integer, p_idem uuid
)
returns jsonb language plpgsql security definer set search_path to ''
as $$
declare me public.el_clan_miembros%rowtype; v_coins integer; v_total integer; v_cuartel integer; v_cap integer; v_n integer; v_prev jsonb; v_res jsonb;
begin
  if p_user is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  if p_unidad !~ '^[a-z_]{3,24}$' or p_cantidad is null or p_cantidad < 1 or p_cantidad > 20 or p_precio is null or p_precio < 1 or p_precio > 100000
     or p_segundos is null or p_segundos < 0 or p_segundos > 86400 or p_idem is null then
    raise exception 'Invalid recruit' using errcode = '22023';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text || ':tropas', 0));
  select * into me from public.el_clan_miembros where user_id = p_user;
  if not found or not private.el_puede(me.rol, 'mejorar') then raise exception 'Not allowed' using errcode = '42501'; end if;
  perform 1 from public.el_clanes where id = me.clan_id and disuelto_at is null for update;
  if not found then raise exception 'Clan not found' using errcode = 'P0002'; end if;
  -- Reintento con el mismo identificador: se devuelve lo que ya pasó, sin cobrar otra vez.
  select resultado into v_prev from public.el_tropas_compras where idem = p_idem;
  if found then return v_prev || jsonb_build_object('repetido', true); end if;
  v_cuartel := private.el_cuartel_nivel(me.clan_id);
  if v_cuartel < p_cuartel_min then raise exception 'Barracks level too low' using errcode = 'P0003'; end if;
  v_cap := p_capacidad_base + p_capacidad_nivel * least(40, v_cuartel);
  select count(*) into v_n from public.el_clan_tropas where clan_id = me.clan_id;
  if v_n + p_cantidad > v_cap then raise exception 'Army capacity reached' using errcode = 'P0004'; end if;
  v_total := p_precio * p_cantidad;
  select coins into v_coins from public.profiles where id = p_user for update;
  if coalesce(v_coins, 0) < v_total then raise exception 'Not enough PeakCoins' using errcode = 'P0007'; end if;
  update public.profiles set coins = coins - v_total where id = p_user;
  insert into public.el_clan_tropas (clan_id, unidad, comprador, listo_at)
  select me.clan_id, p_unidad, p_user, now() + make_interval(secs => p_segundos) from generate_series(1, p_cantidad);
  v_res := jsonb_build_object('unidad', p_unidad, 'cantidad', p_cantidad, 'peakcoins', v_total, 'coins', v_coins - v_total, 'segundos', p_segundos, 'capacidad', v_cap, 'total', v_n + p_cantidad);
  insert into public.el_tropas_compras (idem, clan_id, user_id, resultado) values (p_idem, me.clan_id, p_user, v_res);
  perform private.el_historial(me.clan_id, 'tropas_reclutadas', p_user, jsonb_build_object('unidad', p_unidad, 'cantidad', p_cantidad, 'peakcoins', v_total));
  return v_res;
end;
$$;

create or replace function public.el_tropas_asignar(p_user uuid, p_unidad text, p_cantidad integer, p_hacia text)
returns jsonb language plpgsql security definer set search_path to ''
as $$
declare me public.el_clan_miembros%rowtype; v_mov integer;
begin
  if p_user is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  if p_unidad !~ '^[a-z_]{3,24}$' or p_cantidad is null or p_cantidad < 1 or p_cantidad > 500 or p_hacia not in ('disponible', 'defensa', 'patrulla', 'exploracion') then
    raise exception 'Invalid assignment' using errcode = '22023';
  end if;
  select * into me from public.el_clan_miembros where user_id = p_user;
  if not found or not private.el_puede(me.rol, 'mejorar') then raise exception 'Not allowed' using errcode = '42501'; end if;
  perform 1 from public.el_clanes where id = me.clan_id and disuelto_at is null for update;
  if not found then raise exception 'Clan not found' using errcode = 'P0002'; end if;
  -- Solo soldados ya entrenados y que estén en otro destino.
  with elegidos as (
    select id from public.el_clan_tropas
    where clan_id = me.clan_id and unidad = p_unidad and destino <> p_hacia and listo_at <= now()
    order by creado_at limit p_cantidad for update
  )
  update public.el_clan_tropas t set destino = p_hacia from elegidos where t.id = elegidos.id;
  get diagnostics v_mov = row_count;
  if v_mov = 0 then raise exception 'No troops to move' using errcode = 'P0003'; end if;
  return jsonb_build_object('movidos', v_mov, 'hacia', p_hacia);
end;
$$;

create or replace function public.el_ejercito(p_user uuid)
returns jsonb language plpgsql stable security definer set search_path to ''
as $$
declare me public.el_clan_miembros%rowtype; v_grupos jsonb; v_cuartel integer;
begin
  if p_user is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  select * into me from public.el_clan_miembros where user_id = p_user;
  if not found then return jsonb_build_object('cuartel', 0, 'tropas', '[]'::jsonb); end if;
  v_cuartel := private.el_cuartel_nivel(me.clan_id);
  select coalesce(jsonb_agg(g order by g.unidad, g.entrenando desc, g.destino), '[]'::jsonb) into v_grupos from (
    select unidad, destino, nivel, (listo_at > now()) as entrenando, count(*)::int as cantidad, sum(xp)::int as xp,
           extract(epoch from min(creado_at))::bigint as desde, extract(epoch from max(listo_at))::bigint as hasta
    from public.el_clan_tropas where clan_id = me.clan_id group by unidad, destino, nivel, (listo_at > now())
  ) g;
  return jsonb_build_object('cuartel', v_cuartel, 'tropas', v_grupos, 'ahora', extract(epoch from now())::bigint);
end;
$$;

revoke all on function private.el_cuartel_nivel(uuid) from public, anon, authenticated;
revoke all on function public.el_tropas_reclutar(uuid, text, integer, integer, integer, integer, integer, integer, uuid) from public, anon, authenticated;
revoke all on function public.el_tropas_asignar(uuid, text, integer, text) from public, anon, authenticated;
revoke all on function public.el_ejercito(uuid) from public, anon, authenticated;
grant execute on function public.el_tropas_reclutar(uuid, text, integer, integer, integer, integer, integer, integer, uuid) to service_role;
grant execute on function public.el_tropas_asignar(uuid, text, integer, text) to service_role;
grant execute on function public.el_ejercito(uuid) to service_role;
