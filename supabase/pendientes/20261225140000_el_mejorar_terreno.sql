-- PROPUESTA — NO APLICADA. Vive en supabase/pendientes/ a propósito: `supabase db push` solo lee supabase/migrations/.
-- Para aplicarla hace falta la autorización explícita del dueño del proyecto; entonces se mueve a supabase/migrations/.
--
-- Qué cambia: el servidor decide si un clan tiene terreno para subir una estructura y lo comprueba, junto con el honor y el nivel
-- esperado, dentro de la misma transacción y bajo el candado del clan, ANTES de cobrar o registrar nada.
--   * Regla de espacio (la misma que ya muestra la pantalla): una estructura puede llegar al nivel
--     least(40, 16 + 4 * parcelas_compradas). Con 6 parcelas el límite es 40 y deja de bloquear.
--   * Compare-and-set: el cliente manda el nivel que vio (p_nivel_esperado). Si el nivel real ya es otro (doble clic,
--     dos pestañas, dos peticiones a la vez) la función no cobra y responde P0009.
--   * No toca niveles, honor, parcelas ni PeakCoins existentes. No migra datos. No cambia precios.
--   * Los clanes que ya superan el límite conservan su nivel; solo no podrán subir más sin comprar terreno.
-- Errores nuevos: P0009 (nivel desactualizado, no se cobra) y P0010 (falta terreno, no se cobra).
-- Modo de pruebas del administrador (el_mejorar_admin): no se modifica.

create or replace function private.el_limite_terreno(p_clan uuid)
returns integer language sql stable security definer set search_path to ''
as $$
  select least(40, 16 + 4 * (select count(*)::int from public.el_clan_terrenos where clan_id = p_clan))
$$;
revoke all on function private.el_limite_terreno(uuid) from public, anon, authenticated;

-- La firma cambia (un parámetro opcional más): se elimina la vieja para no dejar dos sobrecargas ambiguas.
drop function if exists public.el_mejorar(uuid, text);

create or replace function public.el_mejorar(p_user uuid, p_estructura text, p_nivel_esperado integer default null)
returns jsonb language plpgsql security definer set search_path to ''
as $$
declare
  me public.el_clan_miembros%rowtype; c public.el_clanes%rowtype; e public.el_clan_estructuras%rowtype;
  k private.el_costos%rowtype; v_limite integer;
begin
  select * into me from public.el_clan_miembros where user_id = p_user;
  if not found or not private.el_puede(me.rol, 'mejorar') then raise exception 'Not allowed' using errcode = '42501'; end if;
  -- 1) Candado del clan. Todo lo siguiente (nivel, honor, terreno) se lee ya serializado: dos peticiones a la vez hacen cola aquí,
  --    y la compra de terreno toma el mismo candado, así que el recuento de parcelas no cambia a mitad de la operación.
  select * into c from public.el_clanes where id = me.clan_id and disuelto_at is null for update;
  if not found then raise exception 'Clan not found' using errcode = 'P0002'; end if;
  select * into e from public.el_clan_estructuras where clan_id = c.id and estructura = p_estructura for update;
  if not found then raise exception 'Unknown structure' using errcode = '22023'; end if;
  -- 2) Compare-and-set: la petición duplicada o vieja se rechaza sin tocar nada.
  if p_nivel_esperado is not null and p_nivel_esperado <> e.nivel then
    raise exception 'Stale level' using errcode = 'P0009', detail = 'actual=' || e.nivel;
  end if;
  if e.mejora_hasta is not null and e.mejora_hasta > now() then raise exception 'Upgrade in progress' using errcode = 'P0005'; end if;
  if e.nivel >= 40 then raise exception 'Max level' using errcode = 'P0003'; end if;
  select * into k from private.el_costos where estructura = p_estructura and nivel = e.nivel + 1;
  if not found then raise exception 'Unknown structure' using errcode = '22023'; end if;
  if c.nivel < k.requiere_nivel then raise exception 'Clan level too low' using errcode = 'P0003'; end if;
  -- 3) Espacio, antes que el honor: sin terreno no se cobra nada.
  v_limite := private.el_limite_terreno(c.id);
  if e.nivel + 1 > v_limite then
    raise exception 'Territory required' using errcode = 'P0010', detail = 'limite=' || v_limite || ';nivel=' || e.nivel;
  end if;
  -- 4) Honor.
  if c.honor_disponible < k.honor then raise exception 'Not enough honor' using errcode = 'P0001'; end if;
  -- 5) Materiales (igual que antes).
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
  -- 6) Registrar y cobrar. El libro de honor tiene ref única por (clan, estructura, nivel): una segunda defensa contra el doble cobro.
  update public.el_clanes set honor_disponible = honor_disponible - k.honor where id = c.id;
  insert into private.el_honor (clan_id, user_id, delta, fuente, ref)
  values (c.id, p_user, -k.honor, 'mejora', 'mejora:' || c.id || ':' || p_estructura || ':' || (e.nivel + 1));
  update public.el_clan_estructuras set nivel = e.nivel + 1,
    mejora_hasta = case when k.minutos > 0 then now() + make_interval(mins => k.minutos) else null end, actualizado_at = now()
  where clan_id = c.id and estructura = p_estructura;
  perform private.el_historial(c.id, 'estructura_mejorada', p_user, jsonb_build_object('estructura', p_estructura, 'nivel', e.nivel + 1, 'honor', k.honor));
  return jsonb_build_object('nivel', e.nivel + 1, 'honor_disponible', c.honor_disponible - k.honor, 'limite_terreno', v_limite,
    'lista_at', case when k.minutos > 0 then now() + make_interval(mins => k.minutos) else now() end);
end;
$$;

revoke all on function public.el_mejorar(uuid, text, integer) from public, anon, authenticated;
grant execute on function public.el_mejorar(uuid, text, integer) to service_role;
