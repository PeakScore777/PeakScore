-- Modo de pruebas para administradores de PeakScore.
-- Los jugadores normales siguen usando public.el_mejorar sin ningún cambio (tiempos, tope por nivel de clan y una obra a la vez).
-- Esta función es aparte, solo la puede ejecutar service_role (la ruta del servidor) y además comprueba profiles.role = 'admin'.
-- Conserva el coste normal en honor y los materiales; omite únicamente el tiempo de obra, la espera y el requisito de nivel del clan.

-- El clan de pruebas arranca en nivel 0: el nivel mínimo pasa de 1 a 0 (ampliar el rango no toca ningún dato existente).
alter table public.el_clanes drop constraint if exists el_clanes_nivel_check;
alter table public.el_clanes add constraint el_clanes_nivel_check check (nivel >= 0 and nivel <= 40);

create or replace function public.el_mejorar_admin(p_user uuid, p_estructura text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare me public.el_clan_miembros%rowtype; c public.el_clanes%rowtype; e public.el_clan_estructuras%rowtype; k private.el_costos%rowtype;
begin
  if not exists (select 1 from public.profiles where id = p_user and role = 'admin') then raise exception 'Not allowed' using errcode = '42501'; end if;
  select * into me from public.el_clan_miembros where user_id = p_user;
  if not found or not private.el_puede(me.rol, 'mejorar') then raise exception 'Not allowed' using errcode = '42501'; end if;
  select * into c from public.el_clanes where id = me.clan_id for update;
  select * into e from public.el_clan_estructuras where clan_id = c.id and estructura = p_estructura for update;
  if not found then raise exception 'Unknown structure' using errcode = '22023'; end if;
  if e.nivel >= 40 then raise exception 'Max level' using errcode = 'P0003'; end if;
  select * into k from private.el_costos where estructura = p_estructura and nivel = e.nivel + 1;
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
  -- La referencia lleva la hora: tras un reinicio de pruebas el mismo nivel se vuelve a comprar y la referencia debe ser única.
  insert into private.el_honor (clan_id, user_id, delta, fuente, ref)
  values (c.id, p_user, -k.honor, 'mejora', 'mejora-admin:' || c.id || ':' || p_estructura || ':' || (e.nivel + 1) || ':' || floor(extract(epoch from clock_timestamp()) * 1000)::bigint);
  -- Obra instantánea: sin mejora_hasta, la estructura queda lista y no bloquea a las demás.
  update public.el_clan_estructuras set nivel = e.nivel + 1, mejora_hasta = null, actualizado_at = now()
  where clan_id = c.id and estructura = p_estructura;
  perform private.el_historial(c.id, 'estructura_mejorada', p_user, jsonb_build_object('estructura', p_estructura, 'nivel', e.nivel + 1, 'honor', k.honor, 'modo', 'admin_pruebas'));
  return jsonb_build_object('nivel', e.nivel + 1, 'honor_disponible', c.honor_disponible - k.honor, 'lista_at', now(), 'modo', 'admin_pruebas');
end;
$$;

revoke all on function public.el_mejorar_admin(uuid, text) from public, anon, authenticated;
grant execute on function public.el_mejorar_admin(uuid, text) to service_role;
