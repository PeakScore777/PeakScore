-- Reclamo autoritativo e idempotente de recompensas del Pase PvP.
create table if not exists public.el_pvp_pase_reclamos (
  user_id uuid not null references public.profiles(id) on delete cascade,
  nivel smallint not null check (nivel between 1 and 20),
  tipo text not null check (tipo in ('coins', 'pieza')),
  monedas integer not null default 0 check (monedas >= 0),
  offer_id text references public.avatar_shop_offers(id) on delete restrict,
  estado text not null check (estado in ('otorgado', 'ya_tenia')),
  reclamado_at timestamptz not null default now(),
  primary key (user_id, nivel),
  constraint el_pvp_pase_reclamos_reward_shape check (
    (tipo = 'coins' and monedas > 0 and offer_id is null)
    or
    (tipo = 'pieza' and monedas = 0 and offer_id is not null)
  )
);

alter table public.el_pvp_pase_reclamos enable row level security;
revoke all on table public.el_pvp_pase_reclamos from public, anon, authenticated;
grant select, insert on table public.el_pvp_pase_reclamos to service_role;

create or replace function public.el_pvp_pase_reclamar(
  p_user uuid,
  p_nivel integer,
  p_tipo text,
  p_monedas integer,
  p_offer_id text
)
returns table (estado text, saldo integer)
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  v_victorias integer;
  v_empates integer;
  v_derrotas integer;
  v_puntos integer;
  v_requeridos integer;
  v_saldo integer;
  v_estado text;
  v_kind text;
  v_items text[];
begin
  if p_user is null or p_nivel is null or p_nivel < 1 or p_nivel > 20 then
    raise exception 'Invalid PvP pass claim' using errcode = '22023';
  end if;

  -- Serializa reclamos del mismo jugador y usa únicamente estadísticas
  -- persistidas por el backend PvP.
  select j.victorias, j.empates, j.derrotas
    into v_victorias, v_empates, v_derrotas
  from public.el_pvp_jugadores j
  where j.user_id = p_user
  for update;

  if not found then
    return query select 'faltan'::text, coalesce((select p.coins from public.profiles p where p.id = p_user), 0);
    return;
  end if;

  v_puntos := greatest(0, coalesce(v_victorias, 0) * 3 + coalesce(v_empates, 0) * 2 + coalesce(v_derrotas, 0));
  v_requeridos := 6 * p_nivel + p_nivel * (p_nivel - 1);

  select p.coins into v_saldo
  from public.profiles p
  where p.id = p_user
  for update;

  if not found then
    raise exception 'Player profile not found' using errcode = 'P0002';
  end if;

  if v_puntos < v_requeridos then
    return query select 'faltan'::text, v_saldo;
    return;
  end if;

  if p_tipo = 'coins' then
    if p_monedas is null or p_monedas < 1 or p_monedas > 200 or p_offer_id is not null then
      raise exception 'Invalid coin reward' using errcode = '22023';
    end if;
  elsif p_tipo = 'pieza' then
    if coalesce(p_monedas, 0) <> 0 or p_offer_id is null then
      raise exception 'Invalid avatar reward' using errcode = '22023';
    end if;
    select o.kind, o.items into v_kind, v_items
    from public.avatar_shop_offers o
    where o.id = p_offer_id and o.is_active = true;
    if not found or v_kind <> 'piece' or coalesce(cardinality(v_items), 0) <> 1 then
      raise exception 'Invalid avatar offer' using errcode = '22023';
    end if;
  else
    raise exception 'Invalid PvP pass reward type' using errcode = '22023';
  end if;

  select c.estado into v_estado
  from public.el_pvp_pase_reclamos c
  where c.user_id = p_user and c.nivel = p_nivel;

  if found then
    return query select 'ya_reclamado'::text, v_saldo;
    return;
  end if;

  if p_tipo = 'coins' then
    update public.profiles p
    set coins = p.coins + p_monedas
    where p.id = p_user
    returning p.coins into v_saldo;
    v_estado := 'otorgado';
  else
    -- Si ya poseía la pieza por otra oferta, se marca el nivel como resuelto
    -- sin duplicar el cosmético ni entregar una segunda compra.
    if private.avatar_owns_offer(p_user, p_offer_id) then
      v_estado := 'ya_tenia';
    else
      insert into public.user_avatar_unlocks (user_id, offer_id, price_paid, source)
      values (p_user, p_offer_id, 0, 'achievement')
      on conflict (user_id, offer_id) do nothing;
      v_estado := 'otorgado';
    end if;
  end if;

  insert into public.el_pvp_pase_reclamos
    (user_id, nivel, tipo, monedas, offer_id, estado)
  values
    (p_user, p_nivel, p_tipo, coalesce(p_monedas, 0), p_offer_id, v_estado);

  return query select v_estado, v_saldo;
end;
$function$;

revoke all on function public.el_pvp_pase_reclamar(uuid, integer, text, integer, text) from public, anon, authenticated;
grant execute on function public.el_pvp_pase_reclamar(uuid, integer, text, integer, text) to service_role;
