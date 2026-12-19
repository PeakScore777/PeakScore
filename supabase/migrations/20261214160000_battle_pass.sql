-- Pase Estelar: pase de temporada gratuito y premium.
-- Generado por scripts/avatar/build-battle-pass.mjs (la parte de datos). No editar a mano.
--
-- Estrellas = XP ganada en la temporada (public.gamification_events) / star_xp.
-- Reclamar es una función del servidor: valida temporada, estrellas, premium y
-- que no se haya reclamado antes; entrega PeakCoins o desbloquea la oferta del Mercado.

create table if not exists public.battle_pass_seasons (
  id text primary key check (id ~ '^[a-z0-9-]{3,40}$'),
  name text not null,
  subtitle text,
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at),
  star_xp integer not null check (star_xp > 0),
  daily_star_cap integer not null default 4 check (daily_star_cap > 0),
  created_at timestamptz not null default now()
);

create table if not exists public.battle_pass_rewards (
  season_id text not null references public.battle_pass_seasons(id) on delete cascade,
  level integer not null check (level between 1 and 100),
  track text not null check (track in ('free', 'premium')),
  stars_required integer not null check (stars_required >= 0),
  reward_kind text not null check (reward_kind in ('coins', 'offer')),
  coins integer check (coins is null or coins between 1 and 5000),
  offer_id text references public.avatar_shop_offers(id) on delete restrict,
  primary key (season_id, level, track),
  check ((reward_kind = 'coins' and coins is not null and offer_id is null) or (reward_kind = 'offer' and offer_id is not null and coins is null))
);

create table if not exists public.battle_pass_claims (
  user_id uuid not null references public.profiles(id) on delete cascade,
  season_id text not null,
  level integer not null,
  track text not null,
  already_owned boolean not null default false,
  claimed_at timestamptz not null default now(),
  primary key (user_id, season_id, level, track),
  foreign key (season_id, level, track) references public.battle_pass_rewards(season_id, level, track) on delete restrict
);

alter table public.battle_pass_seasons enable row level security;
alter table public.battle_pass_rewards enable row level security;
alter table public.battle_pass_claims enable row level security;

revoke all on table public.battle_pass_seasons, public.battle_pass_rewards, public.battle_pass_claims from anon, authenticated;
grant select on table public.battle_pass_seasons, public.battle_pass_rewards to authenticated;
grant select on table public.battle_pass_claims to authenticated;
grant all on table public.battle_pass_seasons, public.battle_pass_rewards, public.battle_pass_claims to service_role;

drop policy if exists battle_pass_seasons_read on public.battle_pass_seasons;
create policy battle_pass_seasons_read on public.battle_pass_seasons for select to authenticated using (true);
drop policy if exists battle_pass_rewards_read on public.battle_pass_rewards;
create policy battle_pass_rewards_read on public.battle_pass_rewards for select to authenticated using (true);
drop policy if exists battle_pass_claims_read_own on public.battle_pass_claims;
create policy battle_pass_claims_read_own on public.battle_pass_claims for select to authenticated using ((select auth.uid()) = user_id);

-- ¿Tiene una suscripción de pago activa?
create or replace function private.has_active_premium(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path to ''
as $$
  select exists (
    select 1 from public.subscriptions s
    where s.user_id = p_user_id
      and s.status = 'active'
      and coalesce(s.plan, 'free') <> 'free'
      and (s.expires_at is null or s.expires_at > now())
  );
$$;
revoke all on function private.has_active_premium(uuid) from public, anon, authenticated;

-- Avance de las misiones semanales de una semana de la temporada.
create or replace function private.battle_pass_week(p_user_id uuid, p_season_id text, p_week integer)
returns table(sims integer, icfes integer, chests integer, days integer)
language sql
stable
security definer
set search_path to ''
as $$
  select
    count(*) filter (where e.event_type = 'simulation')::integer,
    count(*) filter (where e.event_type = 'simulation' and e.metadata ->> 'simulation_type' = 'icfes_simulation')::integer,
    count(*) filter (where e.event_type = 'game_chest')::integer,
    count(distinct (e.created_at at time zone 'America/Bogota')::date)::integer
  from public.battle_pass_seasons s
  join public.gamification_events e
    on e.user_id = p_user_id
   and e.created_at >= s.starts_at + make_interval(days => 7 * p_week)
   and e.created_at < least(s.ends_at, s.starts_at + make_interval(days => 7 * (p_week + 1)))
  where s.id = p_season_id;
$$;
revoke all on function private.battle_pass_week(uuid, text, integer) from public, anon, authenticated;

-- Estrellas: XP de la temporada / star_xp, más las misiones semanales cumplidas,
-- con un techo de daily_star_cap por día transcurrido (no se puede terminar en días).
create or replace function private.battle_pass_stars(p_user_id uuid, p_season_id text)
returns integer
language sql
stable
security definer
set search_path to ''
as $$
  with season as (
    select starts_at, ends_at, star_xp, daily_star_cap,
           greatest(0, floor(extract(epoch from (least(now(), ends_at) - starts_at)) / 86400)::integer) as days_elapsed
    from public.battle_pass_seasons where id = p_season_id
  ),
  xp as (
    select coalesce(floor(sum(e.xp_awarded)::numeric / max(s.star_xp)), 0)::integer as stars
    from season s
    left join public.gamification_events e
      on e.user_id = p_user_id and e.created_at >= s.starts_at and e.created_at < s.ends_at and e.xp_awarded > 0
  ),
  bonus as (
    select coalesce(sum(
      (case when w.sims >= 3 then 3 else 0 end) +
      (case when w.icfes >= 1 then 4 else 0 end) +
      (case when w.chests >= 5 then 2 else 0 end) +
      (case when w.days >= 4 then 3 else 0 end)
    ), 0)::integer as stars
    from season s
    cross join lateral generate_series(0, s.days_elapsed / 7) as wk
    cross join lateral private.battle_pass_week(p_user_id, p_season_id, wk) as w
  )
  select least((select stars from xp) + (select stars from bonus),
               (select daily_star_cap * (1 + days_elapsed) from season));
$$;
revoke all on function private.battle_pass_stars(uuid, text) from public, anon, authenticated;

-- Estado del pase para el estudiante actual (con las misiones de esta semana).
drop function if exists public.get_my_battle_pass(text);
create or replace function public.get_my_battle_pass(p_season_id text)
returns table(stars integer, premium boolean, claims jsonb, week integer, missions jsonb)
language plpgsql
stable
security definer
set search_path to ''
as $$
declare
  v_user uuid := auth.uid();
  v_week integer;
begin
  if v_user is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  select greatest(0, floor(extract(epoch from (least(now(), ends_at) - starts_at)) / 86400)::integer / 7)
    into v_week from public.battle_pass_seasons where id = p_season_id;
  return query
    select
      private.battle_pass_stars(v_user, p_season_id),
      private.has_active_premium(v_user),
      coalesce((
        select jsonb_agg(jsonb_build_object('level', c.level, 'track', c.track))
        from public.battle_pass_claims c
        where c.user_id = v_user and c.season_id = p_season_id
      ), '[]'::jsonb),
      coalesce(v_week, 0),
      coalesce((select to_jsonb(w) from private.battle_pass_week(v_user, p_season_id, coalesce(v_week, 0)) w), '{}'::jsonb);
end;
$$;
revoke all on function public.get_my_battle_pass(text) from public, anon;
grant execute on function public.get_my_battle_pass(text) to authenticated;

create or replace function public.claim_battle_pass_reward(p_season_id text, p_level integer, p_track text)
returns table(success boolean, coins_granted integer, offer_id text, already_owned boolean, new_balance integer)
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_user uuid := auth.uid();
  v_season public.battle_pass_seasons%rowtype;
  v_reward public.battle_pass_rewards%rowtype;
  v_owned boolean := false;
  v_balance integer;
begin
  if v_user is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  if p_track not in ('free', 'premium') then
    raise exception 'Invalid track' using errcode = '22023';
  end if;

  select * into v_season from public.battle_pass_seasons where id = p_season_id;
  if not found then
    raise exception 'Season not found' using errcode = 'P0002';
  end if;
  if now() < v_season.starts_at or now() >= v_season.ends_at then
    raise exception 'Season is not active' using errcode = 'P0003';
  end if;

  select * into v_reward from public.battle_pass_rewards
  where season_id = p_season_id and level = p_level and track = p_track;
  if not found then
    raise exception 'Reward not found' using errcode = 'P0002';
  end if;

  if p_track = 'premium' and not private.has_active_premium(v_user) then
    raise exception 'Premium required' using errcode = '42501';
  end if;
  if private.battle_pass_stars(v_user, p_season_id) < v_reward.stars_required then
    raise exception 'Not enough stars' using errcode = 'P0001';
  end if;

  -- Las recompensas se reclaman en orden dentro de cada camino.
  if p_level > 1 and not exists (
    select 1 from public.battle_pass_claims
    where user_id = v_user and season_id = p_season_id and track = p_track and level = p_level - 1
  ) then
    raise exception 'Previous level not claimed' using errcode = 'P0004';
  end if;

  -- Bloquea al estudiante para que dos clics no cobren dos veces.
  select coins into v_balance from public.profiles where id = v_user for update;
  if not found then
    raise exception 'Profile not found' using errcode = 'P0002';
  end if;

  if exists (
    select 1 from public.battle_pass_claims
    where user_id = v_user and season_id = p_season_id and level = p_level and track = p_track
  ) then
    return query select false, 0, v_reward.offer_id, true, v_balance;
    return;
  end if;

  if v_reward.reward_kind = 'coins' then
    perform set_config('peakscore.internal_operation', 'grant_gamification_reward', true);
    update public.profiles set coins = coins + v_reward.coins where id = v_user returning coins into v_balance;
  else
    insert into public.user_avatar_unlocks (user_id, offer_id, price_paid, source)
    values (v_user, v_reward.offer_id, 0, 'achievement')
    -- Por nombre de restricción: "offer_id" también es columna de salida de la función (si no, error 42702).
    on conflict on constraint user_avatar_unlocks_pkey do nothing;
    v_owned := not found;
  end if;

  insert into public.battle_pass_claims (user_id, season_id, level, track, already_owned)
  values (v_user, p_season_id, p_level, p_track, v_owned);

  insert into private.community_security_audit (actor_user_id, target_user_id, action_key, details)
  values (v_user, v_user, 'battle_pass_reward_claimed',
    jsonb_build_object('season', p_season_id, 'level', p_level, 'track', p_track, 'coins', v_reward.coins, 'offer_id', v_reward.offer_id));

  return query select true, coalesce(v_reward.coins, 0), v_reward.offer_id, v_owned, v_balance;
end;
$$;
revoke all on function public.claim_battle_pass_reward(text, integer, text) from public, anon;
grant execute on function public.claim_battle_pass_reward(text, integer, text) to authenticated;

-- ---------------------------------------------------------------- Datos de la temporada
insert into public.battle_pass_seasons (id, name, subtitle, starts_at, ends_at, star_xp, daily_star_cap)
values ('estelar-1', 'Pase Estelar', 'El Despertar del Saber', '2026-12-14T05:00:00Z', '2027-02-15T05:00:00Z', 50, 4)
on conflict (id) do update set name = excluded.name, subtitle = excluded.subtitle, starts_at = excluded.starts_at, ends_at = excluded.ends_at, star_xp = excluded.star_xp, daily_star_cap = excluded.daily_star_cap;

-- Ofertas del Mercado que entrega el pase (mismo id que en el Mercado: si ya la tienes, sale como obtenida).
insert into public.avatar_shop_offers (id, kind, name, price_coins, rarity, unlock_method, items, sort_order)
values
  ('piece:wings_pixie~sky', 'piece', 'Alas de hada celeste', 420, 'legendary', 'coins', array['wings_pixie~sky']::text[], 5000),
  ('piece:face_happy2', 'piece', 'Muy feliz', 20, 'common', 'coins', array['face_happy2']::text[], 5001),
  ('piece:eyebrows_thick~hair_ulpc_black', 'piece', 'Cejas gruesas negro', 20, 'common', 'coins', array['eyebrows_thick~hair_ulpc_black']::text[], 5002),
  ('piece:weapon_magic_gnarled~gold', 'piece', 'Báculo nudoso dorado', 250, 'epic', 'coins', array['weapon_magic_gnarled~gold']::text[], 5003),
  ('piece:hat_magic_large', 'piece', 'Sombrero de ala ancha', 225, 'epic', 'coins', array['hat_magic_large']::text[], 5004),
  ('piece:head_nose_button', 'piece', 'Nariz de botón', 15, 'common', 'coins', array['head_nose_button']::text[], 5005),
  ('piece:tail_wolf_fluffy~white', 'piece', 'Cola de lobo esponjosa blanco', 270, 'legendary', 'coins', array['tail_wolf_fluffy~white']::text[], 5006),
  ('piece:facial_earring_left~gold', 'piece', 'Arete sencillo izquierdo dorado', 25, 'common', 'coins', array['facial_earring_left~gold']::text[], 5007),
  ('piece:weapon_sword_glowsword~blue', 'piece', 'Espada luminosa azul', 245, 'epic', 'coins', array['weapon_sword_glowsword~blue']::text[], 5008),
  ('piece:face_blush', 'piece', 'Sonrojo', 40, 'uncommon', 'coins', array['face_blush']::text[], 5009),
  ('piece:shoulders_mantal~cloth_ulpc_purple', 'piece', 'Manto morado', 345, 'legendary', 'coins', array['shoulders_mantal~cloth_ulpc_purple']::text[], 5010),
  ('piece:hat_headband_hairtie~cloth_ulpc_purple', 'piece', 'Lazo morado', 30, 'common', 'coins', array['hat_headband_hairtie~cloth_ulpc_purple']::text[], 5011),
  ('piece:hat_magic_celestial~blue', 'piece', 'Sombrero de mago celeste azul', 185, 'epic', 'coins', array['hat_magic_celestial~blue']::text[], 5012),
  ('piece:beards_handlebar~hair_ulpc_chestnut', 'piece', 'Bigote manillar castaño', 30, 'common', 'coins', array['beards_handlebar~hair_ulpc_chestnut']::text[], 5013),
  ('char:explorador-ruinas', 'character', 'Explorador de ruinas', 670, 'rare', 'coins', array['hair_plain','hat_headband_kerchief','torso_clothes_vest','torso_armour_leather','legs_pantaloons','feet_boots_basic','neck_necklace_beaded_small','arms_bracers','weapon_sword_scimitar']::text[], 5014),
  ('piece:arms_hands_ring_stud~metal_ulpc_gold', 'piece', 'Anillo dorado', 20, 'common', 'coins', array['arms_hands_ring_stud~metal_ulpc_gold']::text[], 5015),
  ('piece:torso_armour_leather~cloth_ulpc_black', 'piece', 'Peto de cuero negro', 310, 'legendary', 'coins', array['torso_armour_leather~cloth_ulpc_black']::text[], 5016),
  ('piece:weapon_ranged_bow_recurve~red', 'piece', 'Arco recurvo rojo', 245, 'epic', 'coins', array['weapon_ranged_bow_recurve~red']::text[], 5017),
  ('piece:belt_mage~gold', 'piece', 'Cinturón de mago dorado', 35, 'common', 'coins', array['belt_mage~gold']::text[], 5018),
  ('piece:facial_glasses_halfmoon~gold', 'piece', 'Gafas de media luna dorado', 40, 'uncommon', 'coins', array['facial_glasses_halfmoon~gold']::text[], 5019),
  ('piece:wings_dragonfly~bright_green', 'piece', 'Alas de libélula brillante y verde', 405, 'legendary', 'coins', array['wings_dragonfly~bright_green']::text[], 5020),
  ('piece:hat_helmet_greathelm~metal_ulpc_gold', 'piece', 'Gran yelmo dorado', 265, 'legendary', 'coins', array['hat_helmet_greathelm~metal_ulpc_gold']::text[], 5021),
  ('piece:facial_earrings_stud~silver', 'piece', 'Aretes de botón plata', 25, 'common', 'coins', array['facial_earrings_stud~silver']::text[], 5022),
  ('piece:weapon_magic_s~red', 'piece', 'Báculo serpiente rojo', 375, 'legendary', 'coins', array['weapon_magic_s~red']::text[], 5023),
  ('piece:belt_formal', 'piece', 'Cinturón formal', 35, 'common', 'coins', array['belt_formal']::text[], 5024),
  ('piece:cape_solid~cloth_ulpc_purple', 'piece', 'Capa lisa morado', 190, 'epic', 'coins', array['cape_solid~cloth_ulpc_purple']::text[], 5025),
  ('piece:wrists_cuffs_lace~cloth_ulpc_white', 'piece', 'Puños de encaje blanco', 40, 'uncommon', 'coins', array['wrists_cuffs_lace~cloth_ulpc_white']::text[], 5026),
  ('piece:tail_cat~black', 'piece', 'Cola de gato negro', 220, 'epic', 'coins', array['tail_cat~black']::text[], 5027),
  ('piece:belt_obi~red', 'piece', 'Obi rojo', 40, 'uncommon', 'coins', array['belt_obi~red']::text[], 5028),
  ('piece:wings_monarch~orange', 'piece', 'Alas monarca naranja', 480, 'legendary', 'coins', array['wings_monarch~orange']::text[], 5029),
  ('piece:beards_french~hair_ulpc_black', 'piece', 'Bigote francés negro', 40, 'uncommon', 'coins', array['beards_french~hair_ulpc_black']::text[], 5030),
  ('char:guardiana-niebla', 'character', 'Guardiana de la niebla', 730, 'rare', 'coins', array['hair_high_ponytail','hat_headband_tied','torso_clothes_sleeveless','torso_armour_leather','legs_skirts_slit','arms_bracers','neck_necklace_simple','feet_sandals','cape_solid','weapon_ranged_bow_recurve']::text[], 5031),
  ('piece:face_shock', 'piece', 'Sorpresa', 40, 'uncommon', 'coins', array['face_shock']::text[], 5032),
  ('piece:weapon_sword_katana', 'piece', 'Katana', 230, 'epic', 'coins', array['weapon_sword_katana']::text[], 5033),
  ('piece:hat_helmet_horned~metal_ulpc_iron', 'piece', 'Casco con cuernos hierro', 245, 'epic', 'coins', array['hat_helmet_horned~metal_ulpc_iron']::text[], 5034),
  ('piece:torso_aprons_suspenders~blue', 'piece', 'Tirantes azul', 40, 'uncommon', 'coins', array['torso_aprons_suspenders~blue']::text[], 5035),
  ('piece:head_ears_elven', 'piece', 'Orejas élficas', 40, 'uncommon', 'coins', array['head_ears_elven']::text[], 5036),
  ('piece:torso_chainmail~metal_ulpc_silver', 'piece', 'Cota de malla plata', 345, 'legendary', 'coins', array['torso_chainmail~metal_ulpc_silver']::text[], 5037),
  ('piece:weapon_polearm_dragonspear~red', 'piece', 'Lanza de dragón rojo', 320, 'legendary', 'coins', array['weapon_polearm_dragonspear~red']::text[], 5038),
  ('piece:belt_waistband~green', 'piece', 'Pretina verde', 35, 'common', 'coins', array['belt_waistband~green']::text[], 5039),
  ('piece:shield_crusader', 'piece', 'Escudo cruzado', 215, 'epic', 'coins', array['shield_crusader']::text[], 5040),
  ('piece:neck_necklace~pirate', 'piece', 'Collar pirata', 25, 'common', 'coins', array['neck_necklace~pirate']::text[], 5041),
  ('char:guerrero-jaguar', 'character', 'Guerrero jaguar', 990, 'epic', 'coins', array['hair_plain','head_ears_cat','tail_cat','torso_armour_leather','arms_bracers','feet_sandals','neck_necklace_beaded_large','shoulders_pauldrons','cape_solid','shield_round','weapon_polearm_longspear']::text[], 5042),
  ('piece:hat_bandana~cloth_ulpc_red', 'piece', 'Bandana rojo', 90, 'rare', 'coins', array['hat_bandana~cloth_ulpc_red']::text[], 5043),
  ('piece:wings_feathered~white', 'piece', 'Alas de plumas blanco', 475, 'legendary', 'coins', array['wings_feathered~white']::text[], 5044),
  ('piece:arms_gloves~metal_ulpc_silver', 'piece', 'Guantes plata', 90, 'rare', 'coins', array['arms_gloves~metal_ulpc_silver']::text[], 5045),
  ('piece:head_horns_curled~body_ulpc_black', 'piece', 'Cuernos enroscados negro', 240, 'epic', 'coins', array['head_horns_curled~body_ulpc_black']::text[], 5046),
  ('piece:feet_boots_basic~cloth_ulpc_red', 'piece', 'Botas básicas rojo', 95, 'rare', 'coins', array['feet_boots_basic~cloth_ulpc_red']::text[], 5047),
  ('piece:weapon_blunt_waraxe', 'piece', 'Hacha de guerra', 315, 'legendary', 'coins', array['weapon_blunt_waraxe']::text[], 5048),
  ('piece:neck_amulet_star~brass_blue', 'piece', 'Amuleto estrella latón y azul', 105, 'rare', 'coins', array['neck_amulet_star~brass_blue']::text[], 5049),
  ('piece:hat_helmet_xeon~metal_ulpc_gold', 'piece', 'Casco Xeon dorado', 230, 'epic', 'coins', array['hat_helmet_xeon~metal_ulpc_gold']::text[], 5050),
  ('piece:torso_armour_plate~metal_ulpc_gold', 'piece', 'Peto de placas dorado', 305, 'legendary', 'coins', array['torso_armour_plate~metal_ulpc_gold']::text[], 5051),
  ('piece:head_ears_long', 'piece', 'Orejas largas', 100, 'rare', 'coins', array['head_ears_long']::text[], 5052),
  ('piece:hair_braid~hair_ulpc_gold', 'piece', 'Trenza dorado', 105, 'rare', 'coins', array['hair_braid~hair_ulpc_gold']::text[], 5053),
  ('piece:wings_lizard', 'piece', 'Alas de reptil', 335, 'legendary', 'coins', array['wings_lizard']::text[], 5054),
  ('char:chamana-laguna', 'character', 'Chamana de la laguna', 890, 'epic', 'coins', array['hair_long','hat_headband_thick','torso_clothes_robe','neck_necklace_beaded_large','facial_earrings_emerald','feet_sandals','wings_feathered','cape_solid','arms_bracers','weapon_magic_loop']::text[], 5055),
  ('piece:quiver', 'piece', 'Carcaj', 90, 'rare', 'coins', array['quiver']::text[], 5056),
  ('piece:weapon_polearm_trident~gold', 'piece', 'Tridente dorado', 340, 'legendary', 'coins', array['weapon_polearm_trident~gold']::text[], 5057),
  ('piece:facial_glasses_round~black', 'piece', 'Gafas redondo negro', 115, 'rare', 'coins', array['facial_glasses_round~black']::text[], 5058),
  ('piece:wings_feathered~gold', 'piece', 'Alas de plumas dorado', 475, 'legendary', 'coins', array['wings_feathered~gold']::text[], 5059),
  ('piece:tool_pickaxe~metal_ulpc_silver', 'piece', 'Pica plata', 120, 'rare', 'coins', array['tool_pickaxe~metal_ulpc_silver']::text[], 5060),
  ('piece:tail_lizard', 'piece', 'Cola de reptil', 220, 'epic', 'coins', array['tail_lizard']::text[], 5061),
  ('piece:hair_natural~hair_ulpc_gold', 'piece', 'Natural dorado', 100, 'rare', 'coins', array['hair_natural~hair_ulpc_gold']::text[], 5062),
  ('piece:weapon_magic_loop~gold', 'piece', 'Báculo de anillo dorado', 270, 'legendary', 'coins', array['weapon_magic_loop~gold']::text[], 5063),
  ('piece:cape_tattered~cloth_ulpc_red', 'piece', 'Capa desgastada rojo', 175, 'epic', 'coins', array['cape_tattered~cloth_ulpc_red']::text[], 5064),
  ('char:serpiente-templo', 'character', 'Serpiente del templo', 990, 'epic', 'coins', array['heads_lizard_male','tail_lizard','wings_feathered','torso_clothes_sleeveless2','legs_skirts_legion','neck_necklace_chain','feet_sandals','shoulders_pauldrons','arms_bracers','weapon_polearm_dragonspear']::text[], 5065),
  ('piece:hat_helmet_nasal~metal_ulpc_silver', 'piece', 'Yelmo Nasal plata', 190, 'epic', 'coins', array['hat_helmet_nasal~metal_ulpc_silver']::text[], 5066),
  ('piece:wings_pixie~gold', 'piece', 'Alas de hada dorado', 420, 'legendary', 'coins', array['wings_pixie~gold']::text[], 5067),
  ('char:linaje-elfo', 'character', 'Linaje élfico', 350, 'rare', 'coins', array['heads_human_male_gaunt','head_ears_elven','head_ears_medium','head_ears_hang','head_ears_down']::text[], 5068),
  ('char:cacique-dorado', 'character', 'Cacique de El Dorado', 1220, 'legendary', 'coins', array['hair_long','hat_formal_crown','torso_clothes_sleeveless2','neck_necklace_chain','facial_earrings_moon','arms_bracers','legs_skirts_legion','feet_sandals','wings_feathered','shoulders_pauldrons','cape_solid','arms_armour','neck_amulet_star','shield_round','weapon_polearm_spear']::text[], 5069)
on conflict (id) do nothing;

insert into public.battle_pass_rewards (season_id, level, track, stars_required, reward_kind, coins, offer_id)
values
  ('estelar-1', 1, 'free', 2, 'coins', 10, null),
  ('estelar-1', 1, 'premium', 2, 'offer', null, 'piece:wings_pixie~sky'),
  ('estelar-1', 2, 'free', 4, 'offer', null, 'piece:face_happy2'),
  ('estelar-1', 2, 'premium', 4, 'coins', 100, null),
  ('estelar-1', 3, 'free', 6, 'offer', null, 'piece:eyebrows_thick~hair_ulpc_black'),
  ('estelar-1', 3, 'premium', 6, 'offer', null, 'piece:weapon_magic_gnarled~gold'),
  ('estelar-1', 4, 'free', 8, 'coins', 15, null),
  ('estelar-1', 4, 'premium', 8, 'offer', null, 'piece:hat_magic_large'),
  ('estelar-1', 5, 'free', 10, 'offer', null, 'piece:head_nose_button'),
  ('estelar-1', 5, 'premium', 10, 'offer', null, 'piece:tail_wolf_fluffy~white'),
  ('estelar-1', 6, 'free', 12, 'offer', null, 'piece:facial_earring_left~gold'),
  ('estelar-1', 6, 'premium', 12, 'coins', 100, null),
  ('estelar-1', 7, 'free', 14, 'coins', 15, null),
  ('estelar-1', 7, 'premium', 14, 'offer', null, 'piece:weapon_sword_glowsword~blue'),
  ('estelar-1', 8, 'free', 16, 'offer', null, 'piece:face_blush'),
  ('estelar-1', 8, 'premium', 16, 'offer', null, 'piece:shoulders_mantal~cloth_ulpc_purple'),
  ('estelar-1', 9, 'free', 19, 'offer', null, 'piece:hat_headband_hairtie~cloth_ulpc_purple'),
  ('estelar-1', 9, 'premium', 19, 'offer', null, 'piece:hat_magic_celestial~blue'),
  ('estelar-1', 10, 'free', 22, 'coins', 20, null),
  ('estelar-1', 10, 'premium', 22, 'coins', 150, null),
  ('estelar-1', 11, 'free', 25, 'offer', null, 'piece:beards_handlebar~hair_ulpc_chestnut'),
  ('estelar-1', 11, 'premium', 25, 'offer', null, 'char:explorador-ruinas'),
  ('estelar-1', 12, 'free', 28, 'offer', null, 'piece:arms_hands_ring_stud~metal_ulpc_gold'),
  ('estelar-1', 12, 'premium', 28, 'offer', null, 'piece:torso_armour_leather~cloth_ulpc_black'),
  ('estelar-1', 13, 'free', 31, 'coins', 20, null),
  ('estelar-1', 13, 'premium', 31, 'offer', null, 'piece:weapon_ranged_bow_recurve~red'),
  ('estelar-1', 14, 'free', 34, 'offer', null, 'piece:belt_mage~gold'),
  ('estelar-1', 14, 'premium', 34, 'coins', 150, null),
  ('estelar-1', 15, 'free', 37, 'offer', null, 'piece:facial_glasses_halfmoon~gold'),
  ('estelar-1', 15, 'premium', 37, 'offer', null, 'piece:wings_dragonfly~bright_green'),
  ('estelar-1', 16, 'free', 40, 'coins', 25, null),
  ('estelar-1', 16, 'premium', 40, 'offer', null, 'piece:hat_helmet_greathelm~metal_ulpc_gold'),
  ('estelar-1', 17, 'free', 44, 'offer', null, 'piece:facial_earrings_stud~silver'),
  ('estelar-1', 17, 'premium', 44, 'offer', null, 'piece:weapon_magic_s~red'),
  ('estelar-1', 18, 'free', 48, 'offer', null, 'piece:belt_formal'),
  ('estelar-1', 18, 'premium', 48, 'coins', 200, null),
  ('estelar-1', 19, 'free', 52, 'coins', 25, null),
  ('estelar-1', 19, 'premium', 52, 'offer', null, 'piece:cape_solid~cloth_ulpc_purple'),
  ('estelar-1', 20, 'free', 56, 'offer', null, 'piece:wrists_cuffs_lace~cloth_ulpc_white'),
  ('estelar-1', 20, 'premium', 56, 'offer', null, 'piece:tail_cat~black'),
  ('estelar-1', 21, 'free', 60, 'offer', null, 'piece:belt_obi~red'),
  ('estelar-1', 21, 'premium', 60, 'offer', null, 'piece:wings_monarch~orange'),
  ('estelar-1', 22, 'free', 64, 'coins', 30, null),
  ('estelar-1', 22, 'premium', 64, 'coins', 200, null),
  ('estelar-1', 23, 'free', 68, 'offer', null, 'piece:beards_french~hair_ulpc_black'),
  ('estelar-1', 23, 'premium', 68, 'offer', null, 'char:guardiana-niebla'),
  ('estelar-1', 24, 'free', 72, 'offer', null, 'piece:face_shock'),
  ('estelar-1', 24, 'premium', 72, 'offer', null, 'piece:weapon_sword_katana'),
  ('estelar-1', 25, 'free', 77, 'coins', 30, null),
  ('estelar-1', 25, 'premium', 77, 'offer', null, 'piece:hat_helmet_horned~metal_ulpc_iron'),
  ('estelar-1', 26, 'free', 82, 'offer', null, 'piece:torso_aprons_suspenders~blue'),
  ('estelar-1', 26, 'premium', 82, 'coins', 250, null),
  ('estelar-1', 27, 'free', 87, 'offer', null, 'piece:head_ears_elven'),
  ('estelar-1', 27, 'premium', 87, 'offer', null, 'piece:torso_chainmail~metal_ulpc_silver'),
  ('estelar-1', 28, 'free', 92, 'coins', 35, null),
  ('estelar-1', 28, 'premium', 92, 'offer', null, 'piece:weapon_polearm_dragonspear~red'),
  ('estelar-1', 29, 'free', 97, 'offer', null, 'piece:belt_waistband~green'),
  ('estelar-1', 29, 'premium', 97, 'offer', null, 'piece:shield_crusader'),
  ('estelar-1', 30, 'free', 102, 'offer', null, 'piece:neck_necklace~pirate'),
  ('estelar-1', 30, 'premium', 102, 'coins', 250, null),
  ('estelar-1', 31, 'free', 107, 'coins', 35, null),
  ('estelar-1', 31, 'premium', 107, 'offer', null, 'char:guerrero-jaguar'),
  ('estelar-1', 32, 'free', 112, 'offer', null, 'piece:hat_bandana~cloth_ulpc_red'),
  ('estelar-1', 32, 'premium', 112, 'offer', null, 'piece:wings_feathered~white'),
  ('estelar-1', 33, 'free', 118, 'offer', null, 'piece:arms_gloves~metal_ulpc_silver'),
  ('estelar-1', 33, 'premium', 118, 'offer', null, 'piece:head_horns_curled~body_ulpc_black'),
  ('estelar-1', 34, 'free', 124, 'coins', 40, null),
  ('estelar-1', 34, 'premium', 124, 'coins', 300, null),
  ('estelar-1', 35, 'free', 130, 'offer', null, 'piece:feet_boots_basic~cloth_ulpc_red'),
  ('estelar-1', 35, 'premium', 130, 'offer', null, 'piece:weapon_blunt_waraxe'),
  ('estelar-1', 36, 'free', 136, 'offer', null, 'piece:neck_amulet_star~brass_blue'),
  ('estelar-1', 36, 'premium', 136, 'offer', null, 'piece:hat_helmet_xeon~metal_ulpc_gold'),
  ('estelar-1', 37, 'free', 142, 'coins', 40, null),
  ('estelar-1', 37, 'premium', 142, 'offer', null, 'piece:torso_armour_plate~metal_ulpc_gold'),
  ('estelar-1', 38, 'free', 148, 'offer', null, 'piece:head_ears_long'),
  ('estelar-1', 38, 'premium', 148, 'coins', 300, null),
  ('estelar-1', 39, 'free', 154, 'offer', null, 'piece:hair_braid~hair_ulpc_gold'),
  ('estelar-1', 39, 'premium', 154, 'offer', null, 'piece:wings_lizard'),
  ('estelar-1', 40, 'free', 160, 'coins', 45, null),
  ('estelar-1', 40, 'premium', 160, 'offer', null, 'char:chamana-laguna'),
  ('estelar-1', 41, 'free', 167, 'offer', null, 'piece:quiver'),
  ('estelar-1', 41, 'premium', 167, 'offer', null, 'piece:weapon_polearm_trident~gold'),
  ('estelar-1', 42, 'free', 174, 'offer', null, 'piece:facial_glasses_round~black'),
  ('estelar-1', 42, 'premium', 174, 'coins', 350, null),
  ('estelar-1', 43, 'free', 181, 'coins', 45, null),
  ('estelar-1', 43, 'premium', 181, 'offer', null, 'piece:wings_feathered~gold'),
  ('estelar-1', 44, 'free', 188, 'offer', null, 'piece:tool_pickaxe~metal_ulpc_silver'),
  ('estelar-1', 44, 'premium', 188, 'offer', null, 'piece:tail_lizard'),
  ('estelar-1', 45, 'free', 195, 'offer', null, 'piece:hair_natural~hair_ulpc_gold'),
  ('estelar-1', 45, 'premium', 195, 'offer', null, 'piece:weapon_magic_loop~gold'),
  ('estelar-1', 46, 'free', 202, 'coins', 50, null),
  ('estelar-1', 46, 'premium', 202, 'coins', 400, null),
  ('estelar-1', 47, 'free', 209, 'offer', null, 'piece:cape_tattered~cloth_ulpc_red'),
  ('estelar-1', 47, 'premium', 209, 'offer', null, 'char:serpiente-templo'),
  ('estelar-1', 48, 'free', 216, 'offer', null, 'piece:hat_helmet_nasal~metal_ulpc_silver'),
  ('estelar-1', 48, 'premium', 216, 'offer', null, 'piece:wings_pixie~gold'),
  ('estelar-1', 49, 'free', 224, 'coins', 50, null),
  ('estelar-1', 49, 'premium', 224, 'coins', 500, null),
  ('estelar-1', 50, 'free', 232, 'offer', null, 'char:linaje-elfo'),
  ('estelar-1', 50, 'premium', 232, 'offer', null, 'char:cacique-dorado')
on conflict (season_id, level, track) do update set
  stars_required = excluded.stars_required, reward_kind = excluded.reward_kind, coins = excluded.coins, offer_id = excluded.offer_id;
