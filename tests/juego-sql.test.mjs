import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/**
 * Prueba las funciones SQL del juego en un Postgres en memoria (PGlite).
 * PGlite no es dependencia del proyecto: si no está instalado, se salta.
 * Para correrla: npm i --no-save @electric-sql/pglite && node --test tests/juego-sql.test.mjs
 */
let PGlite = null;
try { ({ PGlite } = await import("@electric-sql/pglite")); } catch { /* opcional */ }

test("economía del juego blindada en SQL: primer intento, pista, tope, jefe único, RLS", { skip: !PGlite && "PGlite no instalado" }, async () => {
  const db = new PGlite();
const q = (s, p) => db.query(s, p);
await db.exec(`
create role anon; create role authenticated; create role service_role;
create schema auth; create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
create table public.profiles (id uuid primary key, coins integer not null default 0, role text);
create schema private;
create function private.grant_avatar_offer(u uuid, o text, m text) returns void language sql as $$ select $$;
insert into public.profiles(id) values ('00000000-0000-0000-0000-000000000001');
`);
await db.exec(readFileSync(new URL("../supabase/migrations/", import.meta.url).pathname + "20261215060000_juego_recompensas.sql", "utf8"));
await db.exec(readFileSync(new URL("../supabase/migrations/", import.meta.url).pathname + "20261216040000_juego_dominio.sql", "utf8").replace(/\(select auth\.uid\(\)\)/g, "auth.uid()"));
const U = "00000000-0000-0000-0000-000000000001";
const ans = async (card, ok, tipo = "reconocer") => (await q("select * from public.juego_registrar_respuesta($1,$2,$3,$4)", [U, card, tipo, ok])).rows[0];
const out = [];
out.push(["wrong then right pays 0", (await ans("celula", false)).monedas, (await ans("celula", true)).monedas]);
out.push(["first right pays 2", (await ans("membrana", true)).monedas, "repeat", (await ans("membrana", true)).monedas]);
await q("select public.juego_marcar_pista($1,$2)", [U, "atp"]);
out.push(["after hint pays 0", (await ans("atp", true)).monedas]);
out.push(["aplicar pays 5", (await ans("ap-cruce", true, "aplicar")).monedas]);
let total = 0; for (let i = 0; i < 40; i++) total += (await ans("c" + i + "x", true)).monedas;
out.push(["daily cap total coins", (await q("select coins from public.profiles")).rows[0].coins]);
let bad = null; try { await ans("<script>", true); } catch (e) { bad = e.message; }
out.push(["invalid card rejected", bad]);
const boss = (await q("select * from public.juego_reclamar_jefe($1,'cueva')", [U])).rows[0];
out.push(["boss", boss.otorgado, boss.monedas]);
const boss2 = (await q("select * from public.juego_reclamar_jefe($1,'cueva')", [U])).rows[0];
out.push(["boss again", boss2.otorgado]);
// privileges
const priv = (await q(`select has_function_privilege('authenticated','public.juego_registrar_respuesta(uuid,text,text,boolean)','execute') a,
 has_function_privilege('anon','public.juego_marcar_pista(uuid,text)','execute') b,
 has_table_privilege('authenticated','public.juego_evidencias','insert') c,
 has_table_privilege('authenticated','public.juego_evidencias','select') d,
 has_table_privilege('authenticated','private.juego_intentos','select') e`)).rows[0];
out.push(["privs (all false except d)", JSON.stringify(priv)]);
// RLS evidence: user sees only own
await db.exec(`insert into public.profiles(id) values ('00000000-0000-0000-0000-000000000002');
insert into public.juego_evidencias(user_id, concept_id, card_id, modo, contexto, correcta) values ('${U}','celula','celula','reconocer','combate',true), ('00000000-0000-0000-0000-000000000002','gen','gen','reconocer','combate',true);
grant usage on schema public to authenticated;`);
await db.exec(`set role authenticated; set test.uid = '${U}';`);
const seen = (await q("select user_id from public.juego_evidencias")).rows;
let ins = null; try { await q("insert into public.juego_evidencias(user_id, concept_id, card_id, modo, contexto, correcta) values ($1,'x1','x1','aplicar','jefe',true)", [U]); } catch (e) { ins = "denied"; }
out.push(["RLS sees", seen.length, "insert", ins]);
const get = (name) => out.find((r) => r[0] === name);
  assert.deepEqual(get("wrong then right pays 0").slice(1), [0, 0]);
  assert.deepEqual(get("first right pays 2").slice(1), [2, "repeat", 0]);
  assert.equal(get("after hint pays 0")[1], 0);
  assert.equal(get("aplicar pays 5")[1], 5);
  assert.equal(get("daily cap total coins")[1], 60);
  assert.equal(get("invalid card rejected")[1], "Invalid card");
  assert.equal(get("boss again")[1], false);
  assert.deepEqual(JSON.parse(get("privs (all false except d)")[1]), { a: false, b: false, c: false, d: true, e: false });
  assert.deepEqual(get("RLS sees").slice(1), [1, "insert", "denied"]);

});
