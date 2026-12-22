-- Procedural world coordinates for El Dorado and Clan discovery.
-- Existing clans and exploration remain in the original (0,0) home chunk.

alter table public.el_clanes
  add column if not exists chunk_x integer not null default 0,
  add column if not exists chunk_y integer not null default 0;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'el_clanes_chunk_x_bounds' and conrelid = 'public.el_clanes'::regclass) then
    alter table public.el_clanes add constraint el_clanes_chunk_x_bounds check (chunk_x between -1000000 and 1000000);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'el_clanes_chunk_y_bounds' and conrelid = 'public.el_clanes'::regclass) then
    alter table public.el_clanes add constraint el_clanes_chunk_y_bounds check (chunk_y between -1000000 and 1000000);
  end if;
end $$;

create index if not exists el_clanes_world_location
  on public.el_clanes (chunk_x, chunk_y, region)
  where disuelto_at is null;

-- The exploration key can be a legacy region ID (home chunk) or
-- w:<chunk-x>:<chunk-y>:<region-id>.
alter table public.el_exploracion
  drop constraint if exists el_exploracion_region_check;

alter table public.el_exploracion
  add constraint el_exploracion_region_check
  check (
    region ~ '^[a-z-]{2,24}$'
    or region ~ '^w:-?[0-9]{1,7}:-?[0-9]{1,7}:[a-z-]{2,24}$'
  );

-- Extended creation RPC. The original 10-argument RPC remains available for
-- older clients and places those clans in chunk (0,0).
create or replace function public.el_clan_crear(
  p_user uuid,
  p_nombre text,
  p_etiqueta text,
  p_emblema text,
  p_estandarte text,
  p_color text,
  p_descripcion text,
  p_region text,
  p_x integer,
  p_y integer,
  p_chunk_x integer,
  p_chunk_y integer
)
returns uuid
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_id uuid;
  v_coins integer;
  v_costo integer;
begin
  if p_user is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  if p_chunk_x not between -1000000 and 1000000 or p_chunk_y not between -1000000 and 1000000 then
    raise exception 'Invalid world coordinate' using errcode = '22023';
  end if;
  if p_x not between 0 and 4352 or p_y not between 0 and 3328 then
    raise exception 'Invalid fortress position' using errcode = '22023';
  end if;
  if p_region !~ '^[a-z-]{2,24}$' then
    raise exception 'Invalid region' using errcode = '22023';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text || ':clan', 0));
  if exists (select 1 from public.el_clan_miembros where user_id = p_user) then
    raise exception 'Already in a clan' using errcode = 'P0001';
  end if;

  select coins into v_coins
  from public.profiles
  where id = p_user
  for update;

  v_costo := (private.el_regla('clan_costo_creacion'))::int;
  if coalesce(v_coins, 0) < v_costo then
    raise exception 'Not enough PeakCoins' using errcode = 'P0007';
  end if;
  update public.profiles set coins = coins - v_costo where id = p_user;

  insert into public.el_clanes (
    nombre, etiqueta, emblema, estandarte, color, descripcion, lider,
    region, pos_x, pos_y, chunk_x, chunk_y
  )
  values (
    btrim(p_nombre), upper(p_etiqueta), p_emblema, p_estandarte,
    lower(p_color), coalesce(btrim(p_descripcion), ''), p_user,
    p_region, p_x, p_y, p_chunk_x, p_chunk_y
  )
  returning id into v_id;

  insert into public.el_clan_miembros (user_id, clan_id, rol)
  values (p_user, v_id, 'lider');

  insert into public.el_clan_estructuras (clan_id, estructura)
  select v_id, e
  from unnest(array[
    'murallas','torres','porton','salon','cuartel','herreria',
    'biblioteca','establos','almacen','jardines','estandartes','vigia'
  ]) e;

  insert into public.el_descubrimientos (user_id, clan_id)
  values (p_user, v_id)
  on conflict do nothing;

  perform private.el_historial(
    v_id,
    'clan_creado',
    p_user,
    jsonb_build_object(
      'nombre', btrim(p_nombre),
      'peakcoins', v_costo,
      'chunk_x', p_chunk_x,
      'chunk_y', p_chunk_y
    )
  );
  return v_id;
exception
  when unique_violation then
    raise exception 'Name or tag taken' using errcode = '23505';
end;
$$;

revoke all on function public.el_clan_crear(uuid,text,text,text,text,text,text,text,integer,integer,integer,integer)
  from public, anon, authenticated;
grant execute on function public.el_clan_crear(uuid,text,text,text,text,text,text,text,integer,integer,integer,integer)
  to service_role;

-- Exploration of a remote chunk discovers only clans in that exact world cell.
create or replace function public.el_explorar(p_user uuid, p_region text)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_match text[];
  v_chunk_x integer := 0;
  v_chunk_y integer := 0;
  v_region text := p_region;
  v_key text := p_region;
  v_nuevos jsonb;
begin
  if p_user is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  if p_region ~ '^w:-?[0-9]{1,7}:-?[0-9]{1,7}:[a-z-]{2,24}$' then
    v_match := regexp_match(p_region, '^w:(-?[0-9]{1,7}):(-?[0-9]{1,7}):([a-z-]{2,24})$');
    v_chunk_x := v_match[1]::integer;
    v_chunk_y := v_match[2]::integer;
    v_region := v_match[3];
    if abs(v_chunk_x) > 1000000 or abs(v_chunk_y) > 1000000 then
      raise exception 'Invalid world coordinate' using errcode = '22023';
    end if;
  end if;

  if v_region not in (
    'aldea','pradera','laguna','ruinas','rio','bosque','cueva',
    'templo','paramo','desierto','cementerio','puerto','campamento','torre'
  ) then
    raise exception 'Invalid region' using errcode = '22023';
  end if;

  insert into public.el_exploracion (user_id, region)
  values (p_user, v_key)
  on conflict do nothing;

  with nuevos as (
    insert into public.el_descubrimientos (user_id, clan_id)
    select p_user, c.id
    from public.el_clanes c
    where c.region = v_region
      and c.chunk_x = v_chunk_x
      and c.chunk_y = v_chunk_y
      and c.disuelto_at is null
    on conflict do nothing
    returning clan_id
  )
  select coalesce(
    jsonb_agg(jsonb_build_object('id', c.id, 'nombre', c.nombre, 'etiqueta', c.etiqueta)),
    '[]'::jsonb
  )
  into v_nuevos
  from nuevos n
  join public.el_clanes c on c.id = n.clan_id;

  return jsonb_build_object('region', v_key, 'descubiertos', v_nuevos);
end;
$$;

revoke all on function public.el_explorar(uuid,text) from public, anon, authenticated;
grant execute on function public.el_explorar(uuid,text) to service_role;

-- Return the global chunk address with every visible fortress.
create or replace function public.el_fortalezas_visibles(p_user uuid)
returns jsonb
language sql
stable
security definer
set search_path to ''
as $$
  select coalesce(
    jsonb_agg(jsonb_build_object(
      'id', c.id,
      'nombre', c.nombre,
      'etiqueta', c.etiqueta,
      'color', c.color,
      'nivel', c.nivel,
      'etapa', c.etapa,
      'honor_total', c.honor_total,
      'x', c.pos_x,
      'y', c.pos_y,
      'chunk_x', c.chunk_x,
      'chunk_y', c.chunk_y,
      'region', c.region
    )),
    '[]'::jsonb
  )
  from public.el_clanes c
  where c.disuelto_at is null
    and (
      exists (
        select 1 from public.el_clan_miembros m
        where m.user_id = p_user and m.clan_id = c.id
      )
      or exists (
        select 1 from public.el_descubrimientos d
        where d.user_id = p_user and d.clan_id = c.id
      )
      or exists (
        select 1
        from public.el_descubrimientos d
        join public.el_clan_miembros a on a.user_id = d.user_id
        join public.el_clan_miembros b on b.clan_id = a.clan_id
        where b.user_id = p_user and d.clan_id = c.id
      )
    )
$$;

revoke all on function public.el_fortalezas_visibles(uuid) from public, anon, authenticated;
grant execute on function public.el_fortalezas_visibles(uuid) to service_role;
