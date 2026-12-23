-- Edificios del reino: cada construcción tiene posición propia y se guarda en la base.
-- La colocación (terreno propio, agua, castillo) la valida el servidor de Next antes de llamar a esta función;
-- aquí se repiten las comprobaciones que dependen de la base: permisos, honor, tope y choques con otros edificios.
-- Solo gasta honor del clan (nada de PeakCoins ni de otras economías). Aditiva: no toca tablas existentes.

create table if not exists public.el_clan_edificios (
  id uuid primary key default gen_random_uuid(),
  clan_id uuid not null references public.el_clanes(id) on delete cascade,
  tipo text not null check (tipo ~ '^[a-z_]{3,30}$'),
  x integer not null check (x between 0 and 10000),
  y integer not null check (y between 0 and 10000),
  w smallint not null check (w between 4 and 60),
  h smallint not null check (h between 4 and 60),
  honor integer not null check (honor >= 0),
  constructor uuid not null references public.profiles(id),
  creado_at timestamptz not null default now()
);
create index if not exists el_clan_edificios_clan_idx on public.el_clan_edificios (clan_id);
create index if not exists el_clan_edificios_constructor_idx on public.el_clan_edificios (constructor);

alter table public.el_clan_edificios enable row level security;
revoke all on table public.el_clan_edificios from public, anon, authenticated;
grant all on table public.el_clan_edificios to service_role;

create or replace function public.el_clan_construir(p_user uuid, p_tipo text, p_x integer, p_y integer, p_w integer, p_h integer, p_honor integer)
returns jsonb language plpgsql security definer set search_path to ''
as $$
declare me public.el_clan_miembros%rowtype; c public.el_clanes%rowtype; v_id uuid;
begin
  if p_user is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  if p_tipo is null or p_tipo !~ '^[a-z_]{3,30}$' or p_w not between 4 and 60 or p_h not between 4 and 60 or p_honor < 0 then
    raise exception 'Invalid building' using errcode = '22023';
  end if;
  select * into me from public.el_clan_miembros where user_id = p_user;
  if not found or not private.el_puede(me.rol, 'mejorar') then raise exception 'Not allowed' using errcode = '42501'; end if;
  -- Candado del clan: dos construcciones a la vez no gastan el mismo honor ni se pisan.
  select * into c from public.el_clanes where id = me.clan_id and disuelto_at is null for update;
  if not found then raise exception 'Clan not found' using errcode = 'P0002'; end if;
  if (select count(*) from public.el_clan_edificios where clan_id = c.id) >= 60 then raise exception 'Too many buildings' using errcode = 'P0003'; end if;
  if c.honor_disponible < p_honor then raise exception 'Not enough honor' using errcode = 'P0001'; end if;
  if exists (
    select 1 from public.el_clan_edificios e
    where e.clan_id = c.id
      and p_x - p_w / 2.0 < e.x + e.w / 2.0 + 2 and p_x + p_w / 2.0 > e.x - e.w / 2.0 - 2
      and p_y - p_h / 2.0 < e.y + e.h / 2.0 + 2 and p_y + p_h / 2.0 > e.y - e.h / 2.0 - 2
  ) then raise exception 'Overlaps building' using errcode = 'P0005'; end if;
  update public.el_clanes set honor_disponible = honor_disponible - p_honor where id = c.id;
  insert into private.el_honor (clan_id, user_id, delta, fuente, ref)
  select c.id, p_user, -p_honor, 'mejora', 'edificio:' || c.id || ':' || gen_random_uuid()::text where p_honor > 0;
  insert into public.el_clan_edificios (clan_id, tipo, x, y, w, h, honor, constructor) values (c.id, p_tipo, p_x, p_y, p_w, p_h, p_honor, p_user) returning id into v_id;
  perform private.el_historial(c.id, 'edificio_construido', p_user, jsonb_build_object('tipo', p_tipo, 'honor', p_honor));
  return jsonb_build_object('id', v_id, 'tipo', p_tipo, 'x', p_x, 'y', p_y, 'honor_disponible', c.honor_disponible - p_honor);
end;
$$;

-- Demoler: libera el espacio. No devuelve honor (evita comprar y vender en bucle).
create or replace function public.el_clan_demoler(p_user uuid, p_id uuid)
returns jsonb language plpgsql security definer set search_path to ''
as $$
declare me public.el_clan_miembros%rowtype; v_tipo text;
begin
  if p_user is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  select * into me from public.el_clan_miembros where user_id = p_user;
  if not found or not private.el_puede(me.rol, 'mejorar') then raise exception 'Not allowed' using errcode = '42501'; end if;
  perform 1 from public.el_clanes where id = me.clan_id and disuelto_at is null for update;
  delete from public.el_clan_edificios where id = p_id and clan_id = me.clan_id returning tipo into v_tipo;
  if v_tipo is null then raise exception 'Building not found' using errcode = 'P0002'; end if;
  perform private.el_historial(me.clan_id, 'edificio_demolido', p_user, jsonb_build_object('tipo', v_tipo));
  return jsonb_build_object('id', p_id);
end;
$$;

-- Edificios de todos los clanes vivos para dibujar el mapa.
create or replace function public.el_edificios_mapa()
returns jsonb language sql stable security definer set search_path to ''
as $$
  select coalesce(jsonb_object_agg(clan_id, lista), '{}'::jsonb)
  from (
    select e.clan_id, jsonb_agg(jsonb_build_object('id', e.id, 'tipo', e.tipo, 'x', e.x, 'y', e.y) order by e.creado_at) as lista
    from public.el_clan_edificios e join public.el_clanes c on c.id = e.clan_id and c.disuelto_at is null
    group by e.clan_id
  ) x
$$;

revoke all on function public.el_clan_construir(uuid, text, integer, integer, integer, integer, integer) from public, anon, authenticated;
grant execute on function public.el_clan_construir(uuid, text, integer, integer, integer, integer, integer) to service_role;
revoke all on function public.el_clan_demoler(uuid, uuid) from public, anon, authenticated;
grant execute on function public.el_clan_demoler(uuid, uuid) to service_role;
revoke all on function public.el_edificios_mapa() from public, anon, authenticated;
grant execute on function public.el_edificios_mapa() to service_role;
