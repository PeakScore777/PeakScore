-- REVERSIÓN de 20261225140000_el_mejorar_terreno.sql. Restaura el_mejorar(uuid, text) exactamente como estaba en la base
-- (definición de 20261221185946_el_dorado_clanes_guerras_pvp.sql, que ninguna migración posterior reemplazó).
-- No borra datos: la migración no creó tablas ni columnas, así que no hay nada que migrar de vuelta.
-- Si la migración se aplicó, ejecutar esto devuelve al comportamiento anterior; el cliente debe volver a llamar sin p_nivel_esperado
-- (apagando EL_DORADO_MEJORAR_V2).

drop function if exists public.el_mejorar(uuid, text, integer);
drop function if exists private.el_limite_terreno(uuid);

create or replace function public.el_mejorar(p_user uuid, p_estructura text)
returns jsonb language plpgsql security definer set search_path to ''
as $$
declare me public.el_clan_miembros%rowtype; c public.el_clanes%rowtype; e public.el_clan_estructuras%rowtype; k private.el_costos%rowtype;
begin
  select * into me from public.el_clan_miembros where user_id = p_user;
  if not found or not private.el_puede(me.rol, 'mejorar') then raise exception 'Not allowed' using errcode = '42501'; end if;
  select * into c from public.el_clanes where id = me.clan_id for update;
  select * into e from public.el_clan_estructuras where clan_id = c.id and estructura = p_estructura for update;
  if not found then raise exception 'Unknown structure' using errcode = '22023'; end if;
  if e.mejora_hasta is not null and e.mejora_hasta > now() then raise exception 'Upgrade in progress' using errcode = 'P0005'; end if;
  if e.nivel >= 40 then raise exception 'Max level' using errcode = 'P0003'; end if;
  select * into k from private.el_costos where estructura = p_estructura and nivel = e.nivel + 1;
  if c.nivel < k.requiere_nivel then raise exception 'Clan level too low' using errcode = 'P0003'; end if;
  if c.honor_disponible < k.honor then raise exception 'Not enough honor' using errcode = 'P0001'; end if;
  if k.materiales <> '{}'::jsonb then
    perform 1 from private.juego_partidas p where p.user_id = p_user for update;
    if exists (
      select 1 from jsonb_each_text(k.materiales) m
      where coalesce((select (p.inv ->> m.key)::int from private.juego_partidas p where p.user_id = p_user), 0) < m.value::int
    ) then
      raise exception 'Missing materials' using errcode = 'P0006';
    end if;
    update private.juego_partidas p set inv = (
      select coalesce(jsonb_object_agg(i.key, (i.value::int - coalesce((k.materiales ->> i.key)::int, 0))) filter (where i.value::int - coalesce((k.materiales ->> i.key)::int, 0) > 0), '{}'::jsonb)
      from jsonb_each_text(p.inv) i
    ), version = version + 1, updated_at = now() where p.user_id = p_user;
  end if;
  update public.el_clanes set honor_disponible = honor_disponible - k.honor where id = c.id;
  insert into private.el_honor (clan_id, user_id, delta, fuente, ref)
  values (c.id, p_user, -k.honor, 'mejora', 'mejora:' || c.id || ':' || p_estructura || ':' || (e.nivel + 1));
  update public.el_clan_estructuras set nivel = e.nivel + 1,
    mejora_hasta = case when k.minutos > 0 then now() + make_interval(mins => k.minutos) else null end, actualizado_at = now()
  where clan_id = c.id and estructura = p_estructura;
  perform private.el_historial(c.id, 'estructura_mejorada', p_user, jsonb_build_object('estructura', p_estructura, 'nivel', e.nivel + 1, 'honor', k.honor));
  return jsonb_build_object('nivel', e.nivel + 1, 'honor_disponible', c.honor_disponible - k.honor, 'lista_at', case when k.minutos > 0 then now() + make_interval(mins => k.minutos) else now() end);
end;
$$;

revoke all on function public.el_mejorar(uuid, text) from public, anon, authenticated;
grant execute on function public.el_mejorar(uuid, text) to service_role;
