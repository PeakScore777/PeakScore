import { test } from "node:test";
import assert from "node:assert/strict";
import { createJiti } from "jiti";

/** Mundo de clanes de 10 km: zonas válidas para la BD, terreno determinista, plazas libres y sin enemigos. */
const jiti = createJiti(import.meta.url, { alias: { "@": new URL("..", import.meta.url).pathname } });
const { ZONAS, MUNDO, regionesDelMundo } = await jiti.import("../lib/game/clanes/mundo/zonas.ts");
const { campo, nuevaCuadricula, llenarCuadricula, esTierra, alturaEn, SEA, LAGOS } = await jiti.import("../lib/game/clanes/mundo/terreno.ts");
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

test("cada lago tiene un río, los ríos nacen en un lago y todos terminan en el mar o en otro río", () => {
  const { rios } = redes();
  const agua = (x, y) => alturaEn(x, y) < SEA;
  for (const [i, l] of LAGOS.entries()) {
    assert.ok(rios.some((r) => r.pts.some((p) => Math.hypot((p[0] - l.x) / l.rx, (p[1] - l.y) / l.ry) < 1.05)), `lago ${i} sin río`);
    assert.ok(agua(l.x, l.y), `lago ${i} sin agua en el centro`);
  }
  for (const r of rios) {
    const fin = r.pts[r.pts.length - 1];
    const enMar = agua(fin[0], fin[1]);
    const enOtro = rios.some((o) => o !== r && o.pts.some((p) => Math.hypot(p[0] - fin[0], p[1] - fin[1]) < 4));
    const enLago = LAGOS.some((l) => Math.hypot((fin[0] - l.x) / l.rx, (fin[1] - l.y) / l.ry) < 1);
    assert.ok(enMar || enOtro || enLago, `el río ${r.id} termina en tierra seca`);
  }
});

test("no hay cofres ni enemigos en el mapa de clanes", async () => {
  const { objetosEn } = await jiti.import("../lib/game/clanes/mundo/objetos.ts");
  const z = ZONAS.find((q) => q.id === "isla-tesoro");
  const objs = objetosEn(z.x - 400, z.y - 400, z.x + 400, z.y + 400, 22, true);
  assert.ok(objs.length > 0);
  assert.equal(objs.some((o) => /cofre|chest|enemy|enemigo/i.test(o.k)), false);
});

test("territorio: crece con el nivel, los lotes tienen precio por m² y el segundo anillo exige el de adentro", async () => {
  const T = await jiti.import("../lib/game/clanes/mundo/territorio.ts");
  assert.ok(T.radioBase(40) > T.radioBase(1));
  const plaza = plazasDe("pradera")[0];
  const lotes = T.lotesDe(plaza, [], []);
  assert.equal(lotes.length, T.NLOTES);
  for (const l of lotes) {
    assert.ok(l.area > 6000 && l.precio === 750 && l.poly.length >= 12);
    if (l.anillo === 1) assert.equal(l.bloqueo === null || l.bloqueo === "agua" || l.bloqueo === "hostil" || l.bloqueo === "fuera" || l.bloqueo === "ocupado", l.bloqueo !== "cadena" ? true : false);
  }
  assert.ok(lotes.filter((l) => l.anillo === 1).some((l) => l.bloqueo === "cadena" || l.bloqueo === "agua" || l.bloqueo === "fuera" || l.bloqueo === "hostil"));
  const con = T.lotesDe(plaza, [0], []);
  assert.equal(con[0].bloqueo, null);
  const bloqueado = T.lotesDe(plaza, [], [{ x: lotes[1].x, y: lotes[1].y, r: 40 }]);
  assert.ok(bloqueado[1].bloqueo === "ocupado" || bloqueado[1].bloqueo === "agua" || bloqueado[1].bloqueo === "hostil" || bloqueado[1].bloqueo === "fuera");
});

test("la migración de terrenos cobra y registra en una sola transacción y no abre la tabla al público", async () => {
  const { readFileSync } = await import("node:fs");
  const sql = readFileSync(new URL("../supabase/migrations/20261223000345_el_clan_terrenos.sql", import.meta.url), "utf8");
  assert.match(sql, /for update/);
  assert.match(sql, /update public\.profiles set coins = coins - p_precio/);
  assert.match(sql, /revoke all on table public\.el_clan_terrenos from public, anon, authenticated/);
  assert.match(sql, /grant execute on function public\.el_clan_comprar_terreno.*to service_role/);
});

test("territorio: las parcelas son polígonos irregulares que no se solapan y no forman círculos", async () => {
  const T = await jiti.import("../lib/game/clanes/mundo/territorio.ts");
  const plaza = plazasDe("pradera")[0];
  const lotes = T.lotesDe(plaza, [], []);
  const areas = new Set(lotes.map((l) => Math.round(l.area / 500)));
  assert.ok(areas.size >= 6, "las parcelas tienen tamaños distintos");
  for (const l of lotes) {
    // Un círculo perfecto tendría radio máximo ≈ radio equivalente: aquí el contorno es claramente irregular.
    const rs = l.poly.map(([x, y]) => Math.hypot(x - l.x, y - l.y));
    assert.ok(Math.max(...rs) / Math.min(...rs) > 1.25);
  }
  let solapes = 0, n = 0;
  for (let i = 0; i < 6000; i++) {
    const x = plaza.x + ((i * 7919) % 700) - 350, y = plaza.y + ((i * 104729) % 700) - 350;
    n++;
    if (lotes.filter((l) => T.dentroPoly(l.poly, x, y)).length > 1) solapes++;
  }
  assert.ok(solapes / n < 0.003, `solapes ${solapes}/${n}`);
  const base = T.manchaBase(plaza.x, plaza.y, 40);
  for (const l of lotes) for (const [x, y] of l.poly) assert.equal(T.dentroPoly(base, x, y), false);
});

test("edificios: solo se construye dentro de las propiedades del clan, sin pisar el castillo ni otros edificios", async () => {
  const T = await jiti.import("../lib/game/clanes/mundo/territorio.ts");
  const E = await jiti.import("../lib/game/clanes/mundo/edificios.ts");
  const plaza = { x: 3842, y: 4109 };
  const L = T.lotesDe(plaza, [], []);
  const casa = E.TIPO_POR_ID.get("casa_pequena");
  const base = { plaza, nivel: 20, lotes: [0], edificios: [] };
  assert.equal(E.puedeConstruir(base, casa, L[0].x, L[0].y).ok, true);
  assert.equal(E.puedeConstruir(base, casa, L[3].x, L[3].y).ok, false, "parcela sin comprar");
  assert.equal(E.puedeConstruir(base, casa, plaza.x, plaza.y).ok, false, "castillo");
  assert.equal(E.puedeConstruir(base, casa, -5, 100).ok, false, "fuera del mapa");
  const con = { ...base, edificios: [{ id: "a", tipo: "casa_pequena", x: L[0].x, y: L[0].y }] };
  assert.equal(E.puedeConstruir(con, casa, L[0].x + 6, L[0].y).ok, false, "solape");
  assert.equal(E.puedeConstruir(con, casa, L[0].x + 18, L[0].y).ok, true, "con pasillo");
  assert.ok(E.CATALOGO.every((t) => t.honor > 0 && t.w >= 4 && t.h >= 4 && t.id.match(/^[a-z_]{3,30}$/)));
});
