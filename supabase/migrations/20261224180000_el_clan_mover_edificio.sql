-- Mover un edificio ya construido (sin costo). La base repite la comprobación de solape; la de terreno la hace el servidor.
create or replace function public.el_clan_mover_edificio(p_user uuid, p_id uuid, p_x integer, p_y integer)
returns jsonb language plpgsql security definer set search_path to ''
as $$
declare me public.el_clan_miembros%rowtype; e public.el_clan_edificios%rowtype;
begin
  if p_user is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  if p_x is null or p_y is null or p_x not between 0 and 10000 or p_y not between 0 and 10000 then raise exception 'Invalid position' using errcode = '22023'; end if;
  select * into me from public.el_clan_miembros where user_id = p_user;
  if not found or not private.el_puede(me.rol, 'mejorar') then raise exception 'Not allowed' using errcode = '42501'; end if;
  perform 1 from public.el_clanes where id = me.clan_id and disuelto_at is null for update;
  select * into e from public.el_clan_edificios where id = p_id and clan_id = me.clan_id for update;
  if not found then raise exception 'Building not found' using errcode = 'P0002'; end if;
  if exists (
    select 1 from public.el_clan_edificios o
    where o.clan_id = me.clan_id and o.id <> e.id
      and p_x - e.w / 2.0 < o.x + o.w / 2.0 + 2 and p_x + e.w / 2.0 > o.x - o.w / 2.0 - 2
      and p_y - e.h / 2.0 < o.y + o.h / 2.0 + 2 and p_y + e.h / 2.0 > o.y - o.h / 2.0 - 2
  ) then raise exception 'Overlaps building' using errcode = 'P0005'; end if;
  update public.el_clan_edificios set x = p_x, y = p_y where id = e.id;
  perform private.el_historial(me.clan_id, 'edificio_movido', p_user, jsonb_build_object('tipo', e.tipo));
  return jsonb_build_object('id', e.id, 'tipo', e.tipo, 'x', p_x, 'y', p_y);
end;
$$;
revoke all on function public.el_clan_mover_edificio(uuid, uuid, integer, integer) from public, anon, authenticated;
grant execute on function public.el_clan_mover_edificio(uuid, uuid, integer, integer) to service_role;
