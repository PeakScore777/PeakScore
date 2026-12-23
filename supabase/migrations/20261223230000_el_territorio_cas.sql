-- Exclusividad territorial atómica: fundar un clan y comprar un terreno pasan por un "compare-and-swap"
-- sobre una versión global del territorio. El servidor lee la versión, valida la geometría con el mapa
-- que leyó y manda esa versión; si otro clan fundó o compró entre medias, la versión cambió y la
-- operación se rechaza (P0008) para que el servidor revalide con el mapa nuevo. Aditivo: no toca datos.
create schema if not exists private;

create table if not exists private.el_territorio_version (
  id integer primary key default 1 check (id = 1),
  v bigint not null default 0
);
revoke all on table private.el_territorio_version from public, anon, authenticated;
insert into private.el_territorio_version (id, v) values (1, 0) on conflict (id) do nothing;

create or replace function public.el_territorio_version()
returns bigint language sql security definer set search_path to ''
as $$ select v from private.el_territorio_version where id = 1 $$;

create or replace function private.el_territorio_cas(p_version bigint)
returns void language plpgsql security definer set search_path to ''
as $$
declare actual bigint;
begin
  select v into actual from private.el_territorio_version where id = 1 for update;
  if actual is distinct from p_version then
    raise exception 'Territory changed' using errcode = 'P0008';
  end if;
  update private.el_territorio_version set v = v + 1 where id = 1;
end $$;

create or replace function public.el_clan_crear_v(
  p_version bigint, p_user uuid, p_nombre text, p_etiqueta text, p_emblema text, p_estandarte text,
  p_color text, p_descripcion text, p_region text, p_x integer, p_y integer
)
returns uuid language plpgsql security definer set search_path to ''
as $$
declare nuevo uuid;
begin
  if p_user is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  perform private.el_territorio_cas(p_version);
  -- Red de seguridad: ninguna otra fortaleza viva a menos de 40 m.
  if exists (select 1 from public.el_clanes c where c.disuelto_at is null and c.region = p_region and ((c.pos_x - p_x)::double precision ^ 2 + (c.pos_y - p_y)::double precision ^ 2) < 1600) then
    raise exception 'Plaza ocupada' using errcode = 'P0008';
  end if;
  nuevo := public.el_clan_crear(p_user, p_nombre, p_etiqueta, p_emblema, p_estandarte, p_color, p_descripcion, p_region, p_x, p_y);
  return nuevo;
end $$;

create or replace function public.el_clan_comprar_terreno_v(
  p_version bigint, p_user uuid, p_lote integer, p_tipo text, p_area integer, p_precio integer
)
returns jsonb language plpgsql security definer set search_path to ''
as $$
begin
  if p_user is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  perform private.el_territorio_cas(p_version);
  return public.el_clan_comprar_terreno(p_user, p_lote, p_tipo, p_area, p_precio);
end $$;

revoke all on function public.el_territorio_version() from public, anon, authenticated;
revoke all on function private.el_territorio_cas(bigint) from public, anon, authenticated;
revoke all on function public.el_clan_crear_v(bigint, uuid, text, text, text, text, text, text, text, integer, integer) from public, anon, authenticated;
revoke all on function public.el_clan_comprar_terreno_v(bigint, uuid, integer, text, integer, integer) from public, anon, authenticated;
grant execute on function public.el_territorio_version() to service_role;
grant execute on function public.el_clan_crear_v(bigint, uuid, text, text, text, text, text, text, text, integer, integer) to service_role;
grant execute on function public.el_clan_comprar_terreno_v(bigint, uuid, integer, text, integer, integer) to service_role;
