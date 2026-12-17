import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { MIG, MIGRACIONES, STUBS } from "./helpers/juego-db.mjs";

/**
 * Ranking de la comunidad contra Postgres real: XP por periodo, top 150,
 * ventana de "Ir a mi posición", vitrina de insignias (solo desbloqueadas),
 * datos expuestos y acceso.
 */
const URL_BASE = process.env.JUEGO_TEST_DATABASE_URL;
let admin;
let dbName;
let dbUrl;
let root;
const clients = [];
async function as(uid) {
  const c = new pg.Client({ connectionString: dbUrl });
  await c.connect();
  clients.push(c);
  await c.query("set role authenticated");
  if (uid) await c.query("select set_config('request.jwt.claim.sub', $1, false)", [uid]);
  return c;
}
const users = [];

before(async () => {
  if (!URL_BASE) throw new Error("Falta JUEGO_TEST_DATABASE_URL (Postgres desechable). No se salta en silencio.");
  admin = new pg.Client({ connectionString: URL_BASE });
  await admin.connect();
  dbName = `rank_${randomUUID().replace(/-/g, "").slice(0, 12)}`;
  await admin.query(`create database ${dbName}`);
  const u = new URL(URL_BASE);
  u.pathname = `/${dbName}`;
  dbUrl = u.toString();
  root = new pg.Client({ connectionString: dbUrl });
  await root.connect();
  await root.query(STUBS);
  for (const f of MIGRACIONES) await root.query(readFileSync(MIG + f, "utf8"));
  // 200 jugadores con XP distinto (el 1 tiene más), algunos con avatar y correo.
  for (let i = 0; i < 200; i++) {
    const id = randomUUID();
    users.push(id);
    await root.query("insert into public.profiles(id, full_name, email, xp, level) values ($1,$2,$3,$4,$5)", [id, `Jugador ${i + 1}`, `secreto${i}@correo.com`, 100000 - i * 100, 50 - Math.floor(i / 5)]);
  }
  await root.query("insert into public.user_avatars(user_id, config) values ($1, '{\"bodyType\":\"male\"}')", [users[0]]);
});

after(async () => {
  for (const c of clients) await c.end().catch(() => {});
  await root?.end();
  if (admin) {
    if (dbName) await admin.query(`drop database if exists ${dbName} with (force)`).catch(() => {});
    await admin.end();
  }
});

test("general: top 150 en páginas de 50, sin correo ni datos privados", async () => {
  const c = await as(users[10]);
  const p1 = (await c.query("select * from public.get_community_ranking('general', 0, 50)")).rows;
  assert.equal(p1.length, 50);
  assert.equal(p1[0].posicion, 1);
  assert.equal(p1[0].nombre, "Jugador 1");
  assert.deepEqual(p1[0].avatar, { bodyType: "male" });
  assert.equal(p1[0].total, 200);
  assert.equal(p1[10].es_yo, true);
  assert.ok(!JSON.stringify(p1).includes("@correo.com"), "nunca expone correos");
  assert.deepEqual(Object.keys(p1[0]).sort(), ["avatar", "es_yo", "insignias", "nivel", "nombre", "posicion", "total", "user_id", "xp"]);
  const p3 = (await c.query("select * from public.get_community_ranking('general', 100, 50)")).rows;
  assert.equal(p3.at(-1).posicion, 150);
  await assert.rejects(c.query("select * from public.get_community_ranking('general', 150, 50)"), /Outside visible ranking/, "más allá del 150 no, si no es mi zona");
  await assert.rejects(c.query("select * from public.get_community_ranking('general', 0, 51)"), /Invalid/);
  await assert.rejects(c.query("select * from public.get_community_ranking('inventado', 0, 10)"), /Invalid/);
});

test("Ir a mi posición: más allá del 150 solo la ventana alrededor de mi puesto", async () => {
  const yo = users[179]; // puesto 180
  const c = await as(yo);
  const mio = (await c.query("select * from public.get_my_community_rank('general')")).rows[0];
  assert.equal(mio.posicion, 180);
  assert.equal(mio.total, 200);
  const win = (await c.query("select * from public.get_community_ranking('general', 160, 40)")).rows;
  assert.ok(win.some((r) => r.es_yo && r.posicion === 180));
  await assert.rejects(c.query("select * from public.get_community_ranking('general', 150, 10)"), /Outside/);
});

test("semanal y mensual: solo XP ganado en el periodo, registrado por el trigger", async () => {
  await root.query("update public.profiles set xp = xp + 500 where id = $1", [users[150]]);
  await root.query("update public.profiles set xp = xp + 300 where id = $1", [users[3]]);
  await root.query("update public.profiles set xp = xp - 50 where id = $1", [users[4]]); // bajar no suma
  const c = await as(users[150]);
  const sem = (await c.query("select * from public.get_community_ranking('semanal', 0, 10)")).rows;
  assert.deepEqual(sem.map((r) => [r.posicion, r.xp]), [[1, 500], [2, 300]]);
  assert.equal(sem[0].es_yo, true);
  // Un evento del mes pasado no cuenta en el semanal ni en el mensual.
  await root.query("insert into private.xp_eventos(user_id, amount, created_at) values ($1, 99999, now() - interval '40 days')", [users[5]]);
  const men = (await c.query("select * from public.get_community_ranking('mensual', 0, 10)")).rows;
  assert.ok(!men.some((r) => r.user_id === users[5]));
});

test("vitrina de insignias: solo desbloqueadas, en orden, hasta 12, visible en el ranking", async () => {
  const yo = users[0];
  const c = await as(yo);
  await assert.rejects(c.query("select public.set_my_badge_showcase(array['badge:primer-paso'])"), /not unlocked/, "no la tengo");
  await root.query("insert into public.user_badges(user_id, badge_id) values ($1,'primer-paso'), ($1,'constante-1')", [yo]);
  await c.query("select public.set_my_badge_showcase(array['badge:constante-1','badge:primer-paso'])");
  const top = (await c.query("select * from public.get_community_ranking('general', 0, 1)")).rows[0];
  assert.deepEqual(top.insignias.map((b) => b.key), ["badge:constante-1", "badge:primer-paso"]);
  await assert.rejects(c.query("select public.set_my_badge_showcase(array['badge:primer-paso','badge:primer-paso'])"), /Invalid/);
  await assert.rejects(c.query("insert into public.user_badge_showcase values ($1,'badge:constante-1',3)", [yo]), /permission denied/, "no se escribe directo");
  // Otra cuenta no puede cambiar mi vitrina: la función usa auth.uid().
  const otro = await as(users[1]);
  await assert.rejects(otro.query("select public.set_my_badge_showcase(array['badge:primer-paso'])"), /not unlocked/);
  const sigue = (await c.query("select * from public.get_community_ranking('general', 0, 1)")).rows[0];
  assert.equal(sigue.insignias.length, 2);
});

test("acceso: sin sesión, anon o expulsado de la comunidad no ve el ranking", async () => {
  const sin = await as(null);
  await assert.rejects(sin.query("select * from public.get_community_ranking('general', 0, 10)"), /Authentication required/);
  const a = new pg.Client({ connectionString: dbUrl });
  await a.connect();
  clients.push(a);
  await a.query("set role anon");
  await assert.rejects(a.query("select * from public.get_community_ranking('general', 0, 10)"), /permission denied/);
  await root.query("insert into private.community_bloqueos values ($1,'kick')", [users[7]]);
  const k = await as(users[7]);
  await assert.rejects(k.query("select * from public.get_community_ranking('general', 0, 10)"), /restricted/);
  await assert.rejects(k.query("select * from private.xp_eventos"), /permission denied/);
});
