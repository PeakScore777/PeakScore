import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { MIG, STUBS } from "./helpers/juego-db.mjs";
import rotation from "../lib/avatar/market-rotation.json" with { type: "json" };
import passPool from "../lib/avatar/battle-pass-pool.json" with { type: "json" };
import { decodeBitset } from "../lib/avatar/battle-pass-pool.mjs";

/**
 * Rotación del Mercado y accesorios exclusivos de los Pases contra Postgres
 * real: la base del Mercado y del Pase (migraciones del 14 y 15-12) + las dos
 * migraciones nuevas. Prueba que nadie compra lo reservado ni lo retirado, que
 * nadie paga dos veces por lo que ya tiene (ni con 20 peticiones a la vez), que
 * las ofertas no se repiten entre pases y que cada jugador recibe un premio
 * personalizado según su inventario.
 */
const URL_BASE = process.env.JUEGO_TEST_DATABASE_URL;
const BASE = [
  "20261214140000_avatar_shop.sql",
  "20261214160000_battle_pass.sql",
  "20261214170000_bundle_discount.sql",
  "20261215015359_avatar_shop_founder_infinite_coins.sql",
];
const NEW = ["20261218080000_pase_exclusivos_rotacion.sql", "20261218090000_pase_exclusivos_rotacion_datos.sql"];
const EXTRA = `
drop function if exists private.grant_avatar_offer(uuid, text, text);
create table public.subscriptions (user_id uuid, status text, plan text, expires_at timestamptz);
create table public.gamification_events (id bigserial primary key, user_id uuid, event_type text, xp_awarded integer default 0, metadata jsonb default '{}', created_at timestamptz default now());
create table private.community_founder_control (singleton boolean primary key default true, founder_user_id uuid);
`;

let admin;
let dbName;
let dbUrl;
let root;
const clients = [];
async function connect(role, uid) {
  const c = new pg.Client({ connectionString: dbUrl });
  await c.connect();
  clients.push(c);
  if (role) await c.query(`set role ${role}`);
  if (uid) await c.query("select set_config('request.jwt.claim.sub', $1, false)", [uid]);
  return c;
}
const isRetired = decodeBitset(rotation.retired, rotation.generatedCount);
const firstIndex = (want) => { for (let i = 0; i < rotation.generatedCount; i++) if (isRetired(i) === want) return i; return -1; };
const SEASON = "estelar-1";
const ALT1 = passPool.alternatives[SEASON]["1:premium"];

before(async () => {
  if (!URL_BASE) throw new Error("Falta JUEGO_TEST_DATABASE_URL (Postgres desechable). No se salta en silencio.");
  admin = new pg.Client({ connectionString: URL_BASE });
  await admin.connect();
  dbName = `pase_${randomUUID().replace(/-/g, "").slice(0, 12)}`;
  await admin.query(`create database ${dbName}`);
  const u = new URL(URL_BASE);
  u.pathname = `/${dbName}`;
  dbUrl = u.toString();
  root = await connect();
  await root.query(STUBS);
  await root.query(EXTRA);
  for (const f of BASE) await root.query(readFileSync(MIG + f, "utf8"));
  // Temporada activa con margen de estrellas (en producción las fechas son las reales).
  await root.query("update public.battle_pass_seasons set starts_at = now() - interval '60 days', ends_at = now() + interval '30 days' where id = $1", [SEASON]);
});

after(async () => {
  for (const c of clients) await c.end().catch(() => {});
  if (admin) {
    if (dbName) await admin.query(`drop database if exists ${dbName} with (force)`).catch(() => {});
    await admin.end();
  }
});

async function user(coins, { premium = false } = {}) {
  const id = randomUUID();
  await root.query("insert into public.profiles(id, coins) values ($1,$2)", [id, coins]);
  await root.query("insert into public.gamification_events(user_id, event_type, xp_awarded, created_at) values ($1,'simulation',100000, now() - interval '1 day')", [id]);
  if (premium) await root.query("insert into public.subscriptions values ($1,'active','pro', now() + interval '30 days')", [id]);
  return id;
}
const coins = async (uid) => (await root.query("select coins from public.profiles where id=$1", [uid])).rows[0].coins;
const offer = (id, kind, items, price, method = "coins") => root.query(
  "insert into public.avatar_shop_offers (id, kind, name, price_coins, rarity, unlock_method, items) values ($1,$2,$1,$3,'rare',$4,$5) on conflict (id) do update set items = excluded.items, price_coins = excluded.price_coins, is_active = true",
  [id, kind, price, method, items]);
const buy = async (uid, id, c) => (await (c ?? (await connect("authenticated", uid))).query("select * from public.purchase_avatar_offer($1)", [id])).rows[0];
const claim = async (uid, level, track) => (await (await connect("authenticated", uid)).query("select * from public.claim_battle_pass_reward($1,$2,$3)", [SEASON, level, track])).rows[0];
const swaps = async (uid) => (await (await connect("authenticated", uid)).query("select * from public.get_my_battle_pass_swaps($1)", [SEASON])).rows;
const unlocks = async (uid) => (await root.query("select offer_id from public.user_avatar_unlocks where user_id=$1 order by offer_id", [uid])).rows.map((r) => r.offer_id);

test("0) inventario previo intacto al aplicar las migraciones nuevas", async () => {
  const u = await user(1000);
  await offer("piece:wings_monarch", "piece", ["wings_monarch"], 300);
  await buy(u, "piece:wings_monarch"); // antes de la reserva, se podía comprar
  const before = await unlocks(u);
  for (const f of NEW) await root.query(readFileSync(MIG + f, "utf8"));
  // Las migraciones son repetibles y no tocan inventarios.
  for (const f of NEW) await root.query(readFileSync(MIG + f, "utf8"));
  assert.deepEqual(await unlocks(u), before);
  assert.equal(await coins(u), 700);
  const rot = (await root.query("select retired_count, generated_count from private.market_rotation")).rows[0];
  assert.deepEqual(rot, { retired_count: rotation.retiredCount, generated_count: rotation.generatedCount });
  assert.equal((await root.query("select count(*)::int n from private.pass_reserved_items")).rows[0].n, rotation.reserved.length);
});

test("1) una pieza reservada no se compra (todos los colores), ni con petición manipulada", async () => {
  const u = await user(5000);
  await offer("piece:wings_lizard", "piece", ["wings_lizard"], 335);
  await offer("piece:wings_lizard~green", "piece", ["wings_lizard~green"], 335);
  await assert.rejects(buy(u, "piece:wings_lizard"), (e) => e.code === "P0006");
  await assert.rejects(buy(u, "piece:wings_lizard~green"), (e) => e.code === "P0006");
  // Un "personaje" armado a mano con la pieza dentro tampoco pasa.
  await offer("char:trampa", "character", ["hair_long", "wings_lizard~green"], 150);
  await assert.rejects(buy(u, "char:trampa"), (e) => e.code === "P0006");
  assert.equal(await coins(u), 5000);
  assert.deepEqual(await unlocks(u), []);
});

test("2) personaje retirado: no se compra; uno disponible sí", async () => {
  const u = await user(5000);
  const off = firstIndex(true);
  const on = firstIndex(false);
  await offer(`char:gen-${off}`, "character", ["hair_long"], 200);
  await offer(`char:gen-${on}`, "character", ["hair_plain"], 200);
  await assert.rejects(buy(u, `char:gen-${off}`), (e) => e.code === "P0007");
  assert.equal(await coins(u), 5000);
  assert.equal((await buy(u, `char:gen-${on}`)).success, true);
  assert.equal(await coins(u), 4800);
  // El retirado sigue existiendo: quien ya lo tenía lo conserva (regalo de un evento).
  await root.query("insert into public.user_avatar_unlocks (user_id, offer_id, source) values ($1,$2,'grant')", [u, `char:gen-${off}`]);
  assert.ok((await unlocks(u)).includes(`char:gen-${off}`));
});

test("3) no se paga por lo que ya se tiene (color suelto tras comprar todos los colores) y 20 compras a la vez cobran una", async () => {
  const u = await user(5000);
  await offer("piece:neck_scarf", "piece", ["neck_scarf"], 120);
  await offer("piece:neck_scarf~red", "piece", ["neck_scarf~red"], 60);
  assert.equal((await buy(u, "piece:neck_scarf")).success, true);
  await assert.rejects(buy(u, "piece:neck_scarf~red"), (e) => e.code === "P0005");
  assert.equal(await coins(u), 4880);

  const v = await user(5000);
  await offer("piece:neck_scarf~blue", "piece", ["neck_scarf~blue"], 60);
  const conns = await Promise.all(Array.from({ length: 5 }, () => connect("authenticated", v)));
  const rs = await Promise.allSettled(Array.from({ length: 20 }, (_, i) => buy(v, "piece:neck_scarf~blue", conns[i % 5])));
  const ok = rs.filter((r) => r.status === "fulfilled" && r.value.success).length;
  assert.equal(ok, 1);
  assert.equal(await coins(v), 4940);
  assert.equal((await root.query("select count(*)::int n from private.peakcoin_avatar_ledger where user_id=$1", [v])).rows[0].n, 1);
});

test("4) una oferta no se repite entre pases salvo autorización expresa", async () => {
  const used = (await root.query("select offer_id from public.battle_pass_rewards where season_id=$1 and reward_kind='offer' limit 1", [SEASON])).rows[0].offer_id;
  await root.query("insert into public.battle_pass_seasons (id, name, starts_at, ends_at, star_xp) values ('estelar-2','Pase 2', now() + interval '60 days', now() + interval '120 days', 50)");
  await assert.rejects(
    root.query("insert into public.battle_pass_rewards (season_id, level, track, stars_required, reward_kind, offer_id) values ('estelar-2',1,'premium',2,'offer',$1)", [used]),
    (e) => e.code === "P0010",
  );
  // Las alternativas ya usadas en el pase 1 tampoco.
  await assert.rejects(
    root.query("insert into public.battle_pass_rewards (season_id, level, track, stars_required, reward_kind, offer_id) values ('estelar-2',1,'premium',2,'offer',$1)", [ALT1[0]]),
    (e) => e.code === "P0010",
  );
  // Una nueva sí, y queda en el historial.
  const fresh = passPool.draft["estelar-2"][0];
  await offer(fresh, "piece", [fresh.replace("piece:", "")], 200, "achievement");
  await root.query("insert into public.battle_pass_rewards (season_id, level, track, stars_required, reward_kind, offer_id) values ('estelar-2',1,'premium',2,'offer',$1)", [fresh]);
  assert.equal((await root.query("select count(*)::int n from public.battle_pass_offer_history where offer_id=$1 and season_id='estelar-2'", [fresh])).rows[0].n, 1);
  // Con autorización registrada, la repetición pasa.
  await root.query("insert into private.battle_pass_repeat_authorizations (offer_id, season_id, reason) values ($1,'estelar-2','Regreso aniversario autorizado')", [used]);
  await root.query("insert into public.battle_pass_rewards (season_id, level, track, stars_required, reward_kind, offer_id) values ('estelar-2',2,'premium',4,'offer',$1)", [used]);
});

test("5) dos jugadores con inventarios distintos reciben premios distintos; nunca un duplicado", async () => {
  const primary = (await root.query("select offer_id from public.battle_pass_rewards where season_id=$1 and level=1 and track='premium'", [SEASON])).rows[0].offer_id;
  const a = await user(0, { premium: true });
  const b = await user(0, { premium: true });
  await root.query("insert into public.user_avatar_unlocks (user_id, offer_id, source) values ($1,$2,'coins')", [a, primary]);

  const sa = await swaps(a);
  const sb = await swaps(b);
  assert.deepEqual(sa.find((r) => r.level === 1 && r.track === "premium"), { level: 1, track: "premium", offer_id: ALT1[0], compensation_coins: 0 });
  assert.equal(sb.find((r) => r.level === 1 && r.track === "premium"), undefined, "B no tiene el premio: recibe el original");

  const ra = await claim(a, 1, "premium");
  const rb = await claim(b, 1, "premium");
  assert.equal(ra.offer_id, ALT1[0]);
  assert.equal(ra.already_owned, false);
  assert.equal(rb.offer_id, primary);
  assert.deepEqual(await unlocks(a), [primary, ALT1[0]].sort());
  assert.deepEqual(await unlocks(b), [primary]);
  // Reclamar otra vez no entrega nada nuevo.
  assert.equal((await claim(a, 1, "premium")).success, false);
  assert.equal((await unlocks(a)).length, 2);
});

test("6) si ya tiene el premio y todas sus alternativas: PeakCoins, sin duplicado", async () => {
  const primary = (await root.query("select offer_id from public.battle_pass_rewards where season_id=$1 and level=1 and track='premium'", [SEASON])).rows[0].offer_id;
  const c = await user(10, { premium: true });
  for (const id of [primary, ...ALT1]) await root.query("insert into public.user_avatar_unlocks (user_id, offer_id, source) values ($1,$2,'achievement')", [c, id]);
  const s = (await swaps(c)).find((r) => r.level === 1 && r.track === "premium");
  assert.equal(s.offer_id, null);
  assert.ok(s.compensation_coins >= 25);
  const r = await claim(c, 1, "premium");
  assert.equal(r.already_owned, true);
  assert.equal(r.coins_granted, s.compensation_coins);
  assert.equal(await coins(c), 10 + s.compensation_coins);
  assert.equal((await unlocks(c)).length, 1 + ALT1.length);
  const row = (await root.query("select granted_offer_id, compensation_coins from public.battle_pass_claims where user_id=$1", [c])).rows[0];
  assert.deepEqual(row, { granted_offer_id: null, compensation_coins: s.compensation_coins });
});

test("7) el resto del pase sigue igual: PeakCoins del nivel 2, orden de niveles y premium", async () => {
  const d = await user(0, { premium: true });
  await assert.rejects(claim(d, 2, "premium"), (e) => e.code === "P0004");
  await claim(d, 1, "premium");
  const r = await claim(d, 2, "premium");
  assert.equal(r.coins_granted, 100);
  assert.equal(await coins(d), 100);
  const free = await user(0);
  await assert.rejects(claim(free, 1, "premium"), (e) => e.code === "42501");
  assert.equal((await claim(free, 1, "free")).success, true);
});

test("8) el navegador no puede tocar las tablas privadas ni escribir historial", async () => {
  const u = await user(0);
  const c = await connect("authenticated", u);
  await assert.rejects(c.query("select * from private.pass_reserved_items"), /permission denied/);
  await assert.rejects(c.query("select * from private.market_rotation"), /permission denied/);
  await assert.rejects(c.query("insert into public.battle_pass_offer_history (offer_id, season_id, level, track, role) values ('x','estelar-1',1,'free','premio')"), /permission denied/);
  await assert.rejects(c.query("delete from private.pass_reserved_items"), /permission denied/);
  await assert.rejects(c.query("select private.battle_pass_effective_offer($1,'estelar-1',1,'premium')", [u]), /permission denied/);
});
