import { test } from "node:test";
import assert from "node:assert/strict";
import { createJiti } from "jiti";

/** Arena de Duelos: rangos, chat, mapa del lobby e invitaciones firmadas. */
const raiz = new URL("..", import.meta.url).pathname;
process.env.DUELOS_FIRMA = "clave-de-prueba-ficticia";
delete process.env.SUPABASE_SERVICE_ROLE_KEY;
const jiti = createJiti(import.meta.url, { alias: { "@": raiz, "server-only": raiz + "tests/stubs/server-only.mjs" } });
const { rangoDe, MODOS } = await jiti.import("../lib/game/duelos/rangos.ts");
const { limpiarMensaje, moderar, esOfensivo, crearLimitador, CHAT_MAX } = await jiti.import("../lib/game/duelos/chat.ts");
const { APARICIONES, PORTALES, esCaminable, mover, EMOTES } = await jiti.import("../lib/game/duelos/lobby-mapa.ts");
const { crearInvitacion, leerInvitacion } = await jiti.import("../lib/game/duelos/invitaciones.ts");

test("rangos: 1000 de rating es Plata II y los topes cambian de liga", () => {
  assert.equal(rangoDe(1000).nombre, "Plata II");
  assert.equal(rangoDe(100).liga, "Bronce");
  assert.equal(rangoDe(2400).liga, "Diamante");
  assert.ok(rangoDe(1000).progreso >= 0 && rangoDe(1000).progreso <= 1);
});

test("modos: 1v1 a 5v5 con 2 x modo jugadores", () => {
  assert.deepEqual(MODOS.map((m) => m.modo), [1, 2, 3, 4, 5]);
  for (const m of MODOS) assert.equal(m.jugadores, m.modo * 2);
});

test("chat: quita enlaces y controles, recorta y enmascara groserías", () => {
  assert.equal(limpiarMensaje("   "), null);
  assert.equal(limpiarMensaje("mira https://malo.example ya"), null);
  assert.ok((limpiarMensaje("a".repeat(500)) ?? "").length <= CHAT_MAX);
  assert.equal(limpiarMensaje("hola\u0007 mundo"), "hola mundo");
  assert.equal(esOfensivo("buen duelo"), false);
});

test("chat: el limitador frena ráfagas y mensajes seguidos", () => {
  const l = crearLimitador(1200, 4, 10_000);
  assert.equal(l.intentar(0), 0);
  assert.ok(l.intentar(100) > 0);
  assert.equal(l.intentar(1400), 0);
  assert.equal(l.intentar(2800), 0);
  assert.equal(l.intentar(4200), 0);
  assert.ok(l.intentar(5600) > 0, "el quinto mensaje en 10 s espera");
  assert.equal(l.intentar(14300), 0);
});

test("lobby: todas las apariciones son caminables y los portales alcanzables", () => {
  assert.ok(APARICIONES.length >= 20);
  for (const a of APARICIONES) assert.ok(esCaminable(a.x, a.y), `aparición ${a.x},${a.y}`);
  assert.equal(PORTALES.length, 5);
  for (const p of PORTALES) assert.ok(esCaminable(p.x, p.y + 30), `portal ${p.modo}`);
  assert.equal(EMOTES.length, 6);
});

test("lobby: mover no atraviesa obstáculos ni sale del mundo", () => {
  const a = APARICIONES[0];
  let p = { x: a.x, y: a.y };
  for (let i = 0; i < 400; i++) p = mover(p.x, p.y, -3, 0);
  assert.ok(esCaminable(p.x, p.y));
  for (let i = 0; i < 400; i++) p = mover(p.x, p.y, 0, -3);
  assert.ok(esCaminable(p.x, p.y));
});

test("invitaciones: firmadas, atadas al invitado y con vencimiento", () => {
  const t = crearInvitacion("aaaaaaaa-aaa", "bbbbbbbb-bbb", "g1", 1000);
  assert.ok(t);
  const ok = leerInvitacion(t, 2000);
  assert.equal(ok?.invitado, "bbbbbbbb-bbb");
  assert.equal(ok?.lider, "aaaaaaaa-aaa");
  assert.equal(leerInvitacion(t, 1000 + 4 * 60_000), null, "vence a los 3 minutos");
  const [cuerpo] = t.split(".");
  assert.equal(leerInvitacion(`${cuerpo}.firmafalsa`, 2000), null);
  const alterado = Buffer.from(JSON.stringify({ l: "x", i: "cccccccc-ccc", g: "g1", e: 99999999999999 })).toString("base64url");
  assert.equal(leerInvitacion(`${alterado}.${t.split(".")[1]}`, 2000), null, "cambiar el invitado rompe la firma");
  assert.equal(leerInvitacion(42, 2000), null);
});
