-- Despeje opcional de vegetación del territorio base de cada clan.
-- No cambia PeakCoins, honor, compras ni parcelas: solo registra si el clan ya limpió su claro inicial.

alter table public.el_clanes
  add column if not exists bosque_despejado_at timestamptz;

create or replace function public.el_clan_despejar_base(p_user uuid)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  me public.el_clan_miembros%rowtype;
  v_limpio boolean;
begin
  if p_user is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  select * into me
  from public.el_clan_miembros
  where user_id = p_user;

  if not found or not private.el_puede(me.rol, 'mejorar') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;

  -- El candado hace que dos solicitudes simultáneas no dupliquen el evento.
  select bosque_despejado_at is not null into v_limpio
  from public.el_clanes
  where id = me.clan_id and disuelto_at is null
  for update;

  if not found then
    raise exception 'Clan not found' using errcode = 'P0002';
  end if;

  if not v_limpio then
    update public.el_clanes
    set bosque_despejado_at = now()
    where id = me.clan_id and bosque_despejado_at is null;

    perform private.el_historial(
      me.clan_id,
      'bosque_despejado',
      p_user,
      jsonb_build_object('zona', 'territorio_base')
    );
  end if;

  return jsonb_build_object(
    'clan_id', me.clan_id,
    'despejado', true,
    'ya_estaba', v_limpio
  );
end;
$$;

create or replace function public.el_bosques_despejados_mapa()
returns text[]
language sql
stable
security definer
set search_path to ''
as $$
  select coalesce(array_agg(id::text order by id), array[]::text[])
  from public.el_clanes
  where disuelto_at is null and bosque_despejado_at is not null;
$$;

revoke all on function public.el_clan_despejar_base(uuid) from public, anon, authenticated;
grant execute on function public.el_clan_despejar_base(uuid) to service_role;
revoke all on function public.el_bosques_despejados_mapa() from public, anon, authenticated;
grant execute on function public.el_bosques_despejados_mapa() to service_role;
