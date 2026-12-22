import { test } from "node:test";
import assert from "node:assert/strict";
import { createJiti } from "jiti";

/** Mundo de clanes de 10 km: zonas válidas para la BD, terreno determinista, plazas libres y sin enemigos. */
const jiti = createJiti(import.meta.url, { alias: { "@": new URL("..", import.meta.url).pathname } });
const { ZONAS, MUNDO, regionesDelMundo } = await jiti.import("../lib/game/clanes/mundo/zonas.ts");
const { campo, nuevaCuadricula, llenarCuadricula, esTierra } = await jiti.import("../lib/game/clanes/mundo/terreno.ts");
const { plazasDe, redes } = await jiti.import("../lib/game/clanes/mundo/rutas.ts");
const { elegirPlaza, plazaDeClan } = await jiti.import("../lib/game/clanes/mundo/plazas.ts");

test("el mundo mide 10 km y las regiones cumplen el CHECK de la base de datos", () => {
  assert.equal(MUNDO, 10000);
  const ids = ZONAS.map((z) => z.id);
  assert.equal(new Set(ids).size, ids.length, "ids únicos");
  assert.ok(ids.length >= 20, "varias zonas distintas");
  for (const id of ids) assert.match(id, /^[a-z-]{2,24}$/);
  assert.deepEqual([...regionesDelMundo().keys()].sort(), [...ids].sort());
  for (const z of ZONAS) assert.ok(z.x > 0 && z.y > 0 && z.x < MUNDO && z.y < MUNDO, z.id);
});

test("el terreno es determinista y la muestra tiene sentido", () => {
  const a = {}, b = {};
  campo(5000, 5000, a, 1);
  campo(5000, 5000, b, 1);
  assert.deepEqual(a, b);
  assert.equal(esTierra(5000, 5000) || esTierra(5200, 5000), true);
  assert.equal(esTierra(-500, -500), false, "fuera de la isla hay mar");
  const c1 = nuevaCuadricula(8), c2 = nuevaCuadricula(8);
  llenarCuadricula(c1, 4000, 4000, 20, 1);
  llenarCuadricula(c2, 4000, 4000, 20, 1);
  assert.deepEqual(c1, c2);
});

test("caminos, ríos y puentes existen y las plazas son fijas y no se pisan", () => {
  const r = redes();
  assert.ok(r.rios.length >= 4 && r.caminos.length >= 20 && r.puentes.length >= 1);
  let total = 0;
  for (const z of ZONAS) {
    const p = plazasDe(z.id), q = plazasDe(z.id);
    assert.deepEqual(p, q);
    total += p.length;
    for (let i = 0; i < p.length; i++)
      for (let j = i + 1; j < p.length; j++) assert.ok(Math.hypot(p[i].x - p[j].x, p[i].y - p[j].y) >= 100, `${z.id} plazas muy juntas`);
  }
  assert.ok(total >= 250, "caben muchos clanes");
});

test("elegirPlaza es determinista, evita las ocupadas y avisa cuando la región está llena", () => {
  const reg = "pradera";
  const todas = plazasDe(reg);
  const p1 = elegirPlaza(reg, [], "Hijos del Sol");
  assert.deepEqual(p1, elegirPlaza(reg, [], "Hijos del Sol"));
  assert.ok(todas.some((p) => p.x === p1.x && p.y === p1.y));
  const p2 = elegirPlaza(reg, [{ x: p1.x, y: p1.y }], "Hijos del Sol");
  assert.ok(p2 && (p2.x !== p1.x || p2.y !== p1.y));
  const llena = todas.map((p) => ({ x: p.x, y: p.y }));
  assert.equal(elegirPlaza(reg, llena, "X"), null);
});

test("un clan con coordenadas antiguas se reubica dentro de su región", () => {
  const z = ZONAS.find((q) => q.id === "bosque");
  const p = plazaDeClan("abc", "bosque", 3, 4);
  assert.ok(Math.hypot(p.x - z.x, p.y - z.y) <= z.r * 1.3);
});
