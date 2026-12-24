-- Constructor de reinos: piezas libres sobre una cuadrícula (1 celda = 4 m del mundo).
-- Aditiva: no toca public.el_clan_edificios ni las estructuras antiguas (se migran en una etapa posterior).
-- La geometría de territorio, agua y accesos la valida el servidor de Next con el mismo código que usa el cliente;
-- aquí se repiten lo que depende de la base: permisos, honor, choques entre piezas, tope y repetición de peticiones.
-- Todo se hace bajo el candado del clan: dos compras simultáneas no gastan el mismo honor ni ocupan la misma celda.

create table if not exists public.el_clan_piezas (
  id uuid primary key default gen_random_uuid(),
  clan_id uuid not null references public.el_clanes(id) on delete cascade,
  pieza text not null check (pieza ~ '^[a-z0-9_]{3,40}$'),
  variante text not null default '' check (variante ~ '^[a-z0-9_]{0,24}$'),
  gx integer not null check (gx between 0 and 2500),
  gy integer not null check (gy between 0 and 2500),
  rot smallint not null default 0 check (rot between 0 and 3),
  w smallint not null check (w between 1 and 12),
  h smallint not null check (h between 1 and 12),
  honor integer not null check (honor >= 0),
  constructor uuid not null references public.profiles(id),
  idem text not null,
  creado_at timestamptz not null default now(),
  actualizado_at timestamptz not null default now(),
  unique (clan_id, idem)
);
create index if not exists el_clan_piezas_clan_idx on public.el_clan_piezas (clan_id);
create index if not exists el_clan_piezas_constructor_idx on public.el_clan_piezas (constructor);

alter table public.el_clan_piezas enable row level security;
revoke all on table public.el_clan_piezas from public, anon, authenticated;
grant all on table public.el_clan_piezas to service_role;

-- Compra y colocación en lote (una muralla de 10 tramos es una sola operación: o entra entera o no entra nada).
-- p_items: [{pieza, variante, gx, gy, rot, w, h, honor}]. p_idem: clave de la petición; repetirla devuelve lo ya construido sin cobrar otra vez.
create or replace function public.el_pieza_colocar(p_user uuid, p_items jsonb, p_idem text)
returns jsonb language plpgsql security definer set search_path to ''
as $$
declare me public.el_clan_miembros%rowtype; c public.el_clanes%rowtype; it jsonb; i integer := 0; total bigint := 0;
  v_id uuid; ids uuid[] := '{}'; v_gx integer; v_gy integer; v_w integer; v_h integer; v_hon integer;
begin
  if p_user is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  if p_idem is null or p_idem !~ '^[A-Za-z0-9_-]{8,64}$' then raise exception 'Invalid request key' using errcode = '22023'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 400 then raise exception 'Invalid items' using errcode = '22023'; end if;
  select * into me from public.el_clan_miembros where user_id = p_user;
  if not found or not private.el_puede(me.rol, 'mejorar') then raise exception 'Not allowed' using errcode = '42501'; end if;
  select * into c from public.el_clanes where id = me.clan_id and disuelto_at is null for update;
  if not found then raise exception 'Clan not found' using errcode = 'P0002'; end if;
  -- Petición repetida: devolver lo ya hecho, sin cobrar.
  select coalesce(array_agg(id order by idem), '{}') into ids from public.el_clan_piezas where clan_id = c.id and left(idem, length(p_idem) + 1) = p_idem || ':';
  if cardinality(ids) > 0 then
    return jsonb_build_object('ids', to_jsonb(ids), 'repetida', true, 'honor_disponible', c.honor_disponible, 'gastado', 0);
  end if;
  for it in select * from jsonb_array_elements(p_items) loop
    total := total + (it ->> 'honor')::int;
  end loop;
  if (select count(*) from public.el_clan_piezas where clan_id = c.id) + jsonb_array_length(p_items) > 2000 then raise exception 'Too many pieces' using errcode = 'P0003'; end if;
  if c.honor_disponible < total then raise exception 'Not enough honor' using errcode = 'P0001'; end if;
  for it in select * from jsonb_array_elements(p_items) loop
    v_gx := (it ->> 'gx')::int; v_gy := (it ->> 'gy')::int; v_w := (it ->> 'w')::int; v_h := (it ->> 'h')::int; v_hon := (it ->> 'honor')::int;
    if exists (
      select 1 from public.el_clan_piezas o
      where o.clan_id = c.id and v_gx < o.gx + o.w and v_gx + v_w > o.gx and v_gy < o.gy + o.h and v_gy + v_h > o.gy
    ) then raise exception 'Overlaps piece' using errcode = 'P0005'; end if;
    insert into public.el_clan_piezas (clan_id, pieza, variante, gx, gy, rot, w, h, honor, constructor, idem)
    values (c.id, it ->> 'pieza', coalesce(it ->> 'variante', ''), v_gx, v_gy, coalesce((it ->> 'rot')::int, 0), v_w, v_h, v_hon, p_user, p_idem || ':' || lpad(i::text, 4, '0'))
    returning id into v_id;
    ids := ids || v_id; i := i + 1;
  end loop;
  update public.el_clanes set honor_disponible = honor_disponible - total where id = c.id;
  if total > 0 then
    insert into private.el_honor (clan_id, user_id, delta, fuente, ref) values (c.id, p_user, -total, 'mejora', 'piezas:' || c.id || ':' || p_idem);
  end if;
  perform private.el_historial(c.id, 'piezas_construidas', p_user, jsonb_build_object('cantidad', i, 'honor', total));
  return jsonb_build_object('ids', to_jsonb(ids), 'repetida', false, 'honor_disponible', c.honor_disponible - total, 'gastado', total);
end;
$$;

-- Mover y/o rotar una pieza (sin coste). La nueva huella no puede pisar otra pieza.
create or replace function public.el_pieza_mover(p_user uuid, p_id uuid, p_gx integer, p_gy integer, p_rot integer, p_w integer, p_h integer)
returns jsonb language plpgsql security definer set search_path to ''
as $$
declare me public.el_clan_miembros%rowtype; e public.el_clan_piezas%rowtype;
begin
  if p_user is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  if p_gx not between 0 and 2500 or p_gy not between 0 and 2500 or p_rot not between 0 and 3 or p_w not between 1 and 12 or p_h not between 1 and 12 then raise exception 'Invalid position' using errcode = '22023'; end if;
  select * into me from public.el_clan_miembros where user_id = p_user;
  if not found or not private.el_puede(me.rol, 'mejorar') then raise exception 'Not allowed' using errcode = '42501'; end if;
  perform 1 from public.el_clanes where id = me.clan_id and disuelto_at is null for update;
  select * into e from public.el_clan_piezas where id = p_id and clan_id = me.clan_id for update;
  if not found then raise exception 'Piece not found' using errcode = 'P0002'; end if;
  if exists (
    select 1 from public.el_clan_piezas o
    where o.clan_id = me.clan_id and o.id <> e.id and p_gx < o.gx + o.w and p_gx + p_w > o.gx and p_gy < o.gy + o.h and p_gy + p_h > o.gy
  ) then raise exception 'Overlaps piece' using errcode = 'P0005'; end if;
  update public.el_clan_piezas set gx = p_gx, gy = p_gy, rot = p_rot, w = p_w, h = p_h, actualizado_at = now() where id = e.id;
  perform private.el_historial(me.clan_id, 'pieza_movida', p_user, jsonb_build_object('pieza', e.pieza));
  return jsonb_build_object('id', e.id, 'gx', p_gx, 'gy', p_gy, 'rot', p_rot);
end;
$$;

-- Quitar piezas (sin devolución de honor: evita comprar y vender en bucle).
create or replace function public.el_pieza_quitar(p_user uuid, p_ids uuid[])
returns jsonb language plpgsql security definer set search_path to ''
as $$
declare me public.el_clan_miembros%rowtype; n integer;
begin
  if p_user is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  if p_ids is null or cardinality(p_ids) not between 1 and 400 then raise exception 'Invalid items' using errcode = '22023'; end if;
  select * into me from public.el_clan_miembros where user_id = p_user;
  if not found or not private.el_puede(me.rol, 'mejorar') then raise exception 'Not allowed' using errcode = '42501'; end if;
  perform 1 from public.el_clanes where id = me.clan_id and disuelto_at is null for update;
  delete from public.el_clan_piezas where clan_id = me.clan_id and id = any(p_ids);
  get diagnostics n = row_count;
  if n = 0 then raise exception 'Piece not found' using errcode = 'P0002'; end if;
  perform private.el_historial(me.clan_id, 'piezas_quitadas', p_user, jsonb_build_object('cantidad', n));
  return jsonb_build_object('quitadas', n);
end;
$$;

revoke all on function public.el_pieza_colocar(uuid, jsonb, text) from public, anon, authenticated;
revoke all on function public.el_pieza_mover(uuid, uuid, integer, integer, integer, integer, integer) from public, anon, authenticated;
revoke all on function public.el_pieza_quitar(uuid, uuid[]) from public, anon, authenticated;
grant execute on function public.el_pieza_colocar(uuid, jsonb, text) to service_role;
grant execute on function public.el_pieza_mover(uuid, uuid, integer, integer, integer, integer, integer) to service_role;
grant execute on function public.el_pieza_quitar(uuid, uuid[]) to service_role;
