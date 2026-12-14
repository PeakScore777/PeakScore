#!/usr/bin/env node
/**
 * Pase Estelar (pase de temporada) de PeakScore.
 *
 * Genera:
 *   lib/avatar/battle-pass.json                          -> lo que ve el estudiante (niveles, recompensas, vistas previas)
 *   supabase/migrations/20261214160000_battle_pass.sql   -> tablas, reglas, funciones y recompensas en la base
 *
 * Cómo funciona:
 * - Cada 25 XP ganados en la temporada (simulacros, cofres de juegos…) dan 1 estrella.
 * - Cada nivel pide unas estrellas acumuladas; al llegar se reclaman sus recompensas.
 * - Camino gratuito: PeakCoins y piezas baratas. Camino premium: alas, armas,
 *   personajes, linajes y muchas PeakCoins (requiere suscripción activa).
 * - Si la recompensa es algo del Mercado, se desbloquea esa misma oferta, así
 *   que en el Mercado y en el Avatar sale como obtenida.
 *
 * Uso: node scripts/avatar/build-battle-pass.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { allColorsPrice, colorOptions, pieceRarity } from "../../lib/avatar/market.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, "public/avatar-assets/lpc/catalog.json"), "utf8"));
const shop = JSON.parse(fs.readFileSync(path.join(ROOT, "public/avatar-assets/lpc/shop.json"), "utf8"));

const SEASON = {
  id: "estelar-1",
  name: "Pase Estelar",
  subtitle: "El Despertar del Saber",
  startsAt: "2026-12-14T05:00:00Z",
  endsAt: "2027-02-15T05:00:00Z",
  // Cada 50 XP de la temporada es una estrella...
  starXp: 50,
  // ...y como mucho se ganan 4 estrellas por día, aunque estudies todo el día.
  // Así el pase no se termina en una semana: 165 estrellas piden 42 días como mínimo.
  dailyStarCap: 4,
};
const LEVELS = 30;
/** Estrellas para pasar del nivel n-1 al n: cada 3 niveles cuesta una estrella más. */
const stepStars = (level) => 1 + Math.floor((level - 1) / 3);

const PREFERRED_COLORS = ["dorado", "oro", "morado", "violeta", "azul", "plata", "rojo", "esmeralda", "verde", "negro"];
const errors = [];

/** Recompensa a partir de un id del catálogo, de un personaje o de PeakCoins. */
function reward(spec) {
  if (typeof spec === "number") return { kind: "coins", amount: spec, name: `${spec} PeakCoins`, rarity: spec >= 250 ? "epic" : spec >= 100 ? "rare" : "common" };
  if (spec.startsWith("char:")) {
    const character = [...shop.characters, ...shop.lineages].find((c) => c.id === spec);
    if (!character) { errors.push(`No existe ${spec}`); return null; }
    return { kind: "offer", offerId: spec, name: character.name, rarity: character.rarity, value: character.price, preview: character.preview, offer: { kind: "character", name: character.name, price: character.price, rarity: character.rarity, items: character.items } };
  }
  const item = catalog.items[spec];
  const unit = shop.piecePrices[spec];
  if (!item || unit === undefined) { errors.push(`No existe la pieza ${spec}`); return null; }
  const options = colorOptions(catalog, spec);
  const option = options.find((o) => PREFERRED_COLORS.some((word) => o.label.toLowerCase().includes(word))) ?? options[0];
  const offerId = option ? `piece:${spec}~${option.key}` : `piece:${spec}`;
  const name = option ? `${item.n} ${option.label.toLowerCase()}` : item.n;
  const look = option?.variant ? { variant: option.variant } : option?.palette ? { colors: { [option.channel]: option.palette } } : item.v ? { variant: item.v[0].id } : {};
  return {
    kind: "offer",
    offerId,
    name,
    rarity: pieceRarity(unit),
    value: unit,
    piece: { id: spec, ...look },
    offer: { kind: "piece", name, price: option ? unit : allColorsPrice(catalog, spec, unit), rarity: pieceRarity(unit), items: [option ? `${spec}~${option.key}` : spec] },
  };
}

// Camino gratuito: PeakCoins y piezas pequeñas y baratas.
const FREE = [
  10, "neck_necklace", 15, "facial_earring_left", "eyebrows_thick", 20, "hat_headband_hairtie", "beards_handlebar", "face_happy2", 25,
  "arms_hands_ring_stud", "belt_mage", "facial_glasses_halfmoon", 30, "head_nose_button", "facial_earrings_stud", "belt_formal", 35, "wrists_cuffs_lace", "face_blush",
  "belt_obi", 40, "beards_french", "head_ears_elven", "torso_aprons_suspenders", 45, "face_shock", "belt_waistband", 50, "char:linaje-oveja",
];
// Camino premium: lo bueno de verdad.
const PREMIUM = [
  "wings_pixie", 100, "weapon_magic_gnarled", "hat_magic_large", "tail_wolf_fluffy", 150, "weapon_sword_glowsword", "shoulders_mantal", "char:linaje-elfo", "torso_armour_leather",
  200, "weapon_magic_s", "wings_monarch", "hat_helmet_greathelm", "char:cuerpo-muscular", 250, "weapon_polearm_dragonspear", "torso_chainmail", "wings_feathered", "char:linaje-lobo",
  300, "head_horns_curled", "torso_armour_plate", "wings_lunar", "weapon_blunt_waraxe", 400, "weapon_polearm_trident", "char:archimago", "wings_bat", "char:linaje-alien",
];

if (FREE.length !== LEVELS || PREMIUM.length !== LEVELS) errors.push("Cada camino necesita 30 recompensas.");

let total = 0;
const levels = [];
for (let level = 1; level <= LEVELS; level++) {
  total += stepStars(level);
  levels.push({ level, stars: total, free: reward(FREE[level - 1]), premium: reward(PREMIUM[level - 1]) });
}
if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}

const forClient = {
  season: SEASON,
  levels: levels.map((l) => ({
    level: l.level,
    stars: l.stars,
    free: stripOffer(l.free),
    premium: stripOffer(l.premium),
  })),
};
function stripOffer(r) {
  const { offer, ...rest } = r;
  void offer;
  return rest;
}
fs.writeFileSync(path.join(ROOT, "lib/avatar/battle-pass.json"), `${JSON.stringify(forClient)}\n`);

// ---------------------------------------------------------------- SQL
const q = (s) => `'${String(s).replaceAll("'", "''")}'`;
const arr = (list) => `array[${list.map(q).join(",")}]::text[]`;
const offers = new Map();
for (const l of levels) for (const r of [l.free, l.premium]) if (r.kind === "offer") offers.set(r.offerId, r.offer);

const offerRows = [...offers].map(([id, o], i) => `  (${q(id)}, ${q(o.kind)}, ${q(o.name.slice(0, 120))}, ${o.price}, ${q(o.rarity)}, 'coins', ${arr(o.items)}, ${5000 + i})`);
const rewardRows = levels.flatMap((l) => ["free", "premium"].map((track) => {
  const r = l[track];
  return `  (${q(SEASON.id)}, ${l.level}, ${q(track)}, ${l.stars}, ${q(r.kind)}, ${r.kind === "coins" ? r.amount : "null"}, ${r.kind === "offer" ? q(r.offerId) : "null"})`;
}));

const sql = `-- Pase Estelar: pase de temporada gratuito y premium.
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

-- Estrellas ganadas en la temporada: la XP de los eventos dentro de sus fechas,
-- con un techo de daily_star_cap por cada día transcurrido. Ese techo es lo que
-- impide terminar el pase en pocos días por mucho que se estudie.
create or replace function private.battle_pass_stars(p_user_id uuid, p_season_id text)
returns integer
language sql
stable
security definer
set search_path to ''
as $$
  with season as (
    select starts_at, ends_at, star_xp, daily_star_cap
    from public.battle_pass_seasons where id = p_season_id
  ),
  earned as (
    select coalesce(floor(sum(e.xp_awarded)::numeric / s.star_xp), 0)::integer as stars
    from season s
    left join public.gamification_events e
      on e.user_id = p_user_id
     and e.created_at >= s.starts_at
     and e.created_at < s.ends_at
     and e.xp_awarded > 0
    group by s.star_xp
  )
  select least(
    coalesce((select stars from earned), 0),
    (select daily_star_cap * (1 + greatest(0, floor(extract(epoch from (least(now(), ends_at) - starts_at)) / 86400)::integer)) from season)
  );
$$;
revoke all on function private.battle_pass_stars(uuid, text) from public, anon, authenticated;

-- Estado del pase para el estudiante actual.
create or replace function public.get_my_battle_pass(p_season_id text)
returns table(stars integer, premium boolean, claims jsonb)
language plpgsql
stable
security definer
set search_path to ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  return query
    select
      private.battle_pass_stars(v_user, p_season_id),
      private.has_active_premium(v_user),
      coalesce((
        select jsonb_agg(jsonb_build_object('level', c.level, 'track', c.track))
        from public.battle_pass_claims c
        where c.user_id = v_user and c.season_id = p_season_id
      ), '[]'::jsonb);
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
    on conflict (user_id, offer_id) do nothing;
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
values (${q(SEASON.id)}, ${q(SEASON.name)}, ${q(SEASON.subtitle)}, ${q(SEASON.startsAt)}, ${q(SEASON.endsAt)}, ${SEASON.starXp}, ${SEASON.dailyStarCap})
on conflict (id) do update set name = excluded.name, subtitle = excluded.subtitle, starts_at = excluded.starts_at, ends_at = excluded.ends_at, star_xp = excluded.star_xp, daily_star_cap = excluded.daily_star_cap;

-- Ofertas del Mercado que entrega el pase (mismo id que en el Mercado: si ya la tienes, sale como obtenida).
insert into public.avatar_shop_offers (id, kind, name, price_coins, rarity, unlock_method, items, sort_order)
values
${offerRows.join(",\n")}
on conflict (id) do nothing;

insert into public.battle_pass_rewards (season_id, level, track, stars_required, reward_kind, coins, offer_id)
values
${rewardRows.join(",\n")}
on conflict (season_id, level, track) do update set
  stars_required = excluded.stars_required, reward_kind = excluded.reward_kind, coins = excluded.coins, offer_id = excluded.offer_id;
`;
fs.writeFileSync(path.join(ROOT, "supabase/migrations/20261214160000_battle_pass.sql"), sql);
const minDays = Math.ceil(levels.at(-1).stars / SEASON.dailyStarCap);
console.log(`Pase: ${LEVELS} niveles, ${levels.at(-1).stars} estrellas (${levels.at(-1).stars * SEASON.starXp} XP), ${offers.size} ofertas`);
console.log(`Ritmo: máximo ${SEASON.dailyStarCap} estrellas al día -> ${minDays} días como mínimo para terminarlo.`);
console.log(`Personajes regalados: ${[...offers].filter(([, o]) => o.kind === "character").length}`);
