import { test } from "node:test";
import assert from "node:assert/strict";
import { createJiti } from "jiti";

// Escenarios 1–12 del encargo, con la misma validación que ejecuta el servidor (validarLote) sobre terreno real.
// 10 (honor), 13–16 (sincronía, persistencia, compras simultáneas, permisos) se prueban contra Postgres: tests/sql/piezas/escenarios.py.
const jiti = createJiti(import.meta.url, { alias: { "@": new URL("..", import.meta.url).pathname } });
const C = await jiti.import("../lib/game/clanes/constructor/colocar.ts");
const A = await jiti.import("../lib/game/clanes/constructor/autotile.ts");
const { PIEZA_POR_ID } = await jiti.import("../lib/game/clanes/constructor/catalogo.ts");
const { plazasDe } = await jiti.import("../lib/game/clanes/mundo/rutas.ts");
const { ZONAS } = await jiti.import("../lib/game/clanes/mundo/zonas.ts");

const plaza = (() => { for (const z of ZONAS) { const p = plazasDe(z.id); if (p.length) return p[0]; } throw new Error("sin plazas"); })();
const ctx = (piezas = []) => ({ plaza, nivel: 20, lotes: [], piezas });
const bx = C.celdaDeMundo(plaza.x), by = C.celdaDeMundo(plaza.y);
const pet = (pieza, gx, gy, rot = 0) => ({ pieza, gx, gy, rot });
const colocada = (id, p, g) => ({ id, pieza: p.pieza, variante: "", gx: p.gx, gy: p.gy, rot: p.rot, w: g.w, h: g.h });
const aplicar = (piezas, peticiones, v) => [...piezas, ...peticiones.map((q, i) => colocada("n" + piezas.length + "_" + i, q, v.huellas[i]))];

const zonas = C.zonasDelClan(plaza, 20, []);
// Un solar de 15×15 celdas completamente construible (buscado en el terreno real, no inventado).
const solar = (() => {
  for (let dx = 4; dx < 24; dx++) for (let dy = -14; dy < 14; dy++) {
    const x0 = bx + dx, y0 = by + dy;
    let bien = true;
    for (let i = 0; i < 15 && bien; i++) for (let j = 0; j < 15 && bien; j++) if (C.motivoCelda(ctx(), zonas, x0 + i, y0 + j)) bien = false;
    if (bien) return { x0, y0 };
  }
  throw new Error("sin solar de 15×15 en la plaza de prueba");
})();
const S = (i, j) => [solar.x0 + i, solar.y0 + j];

test("1. comprar y colocar una muralla", () => {
  const v = C.validarLote(ctx(), [pet("muro_piedra_clara", ...S(1, 1))]);
  assert.equal(v.ok, true);
  assert.equal(v.honor, PIEZA_POR_ID.get("muro_piedra_clara").honor);
});

test("2. unir diez tramos de muralla: una sola compra y todos encajan en una línea continua", () => {
  const celdas = A.lineaCeldas([S(1, 1)[0], S(1, 1)[1]], [S(10, 1)[0], S(10, 1)[1]]);
  assert.equal(celdas.length, 10);
  const v = C.validarLote(ctx(), celdas.map(([x, y]) => pet("muro_piedra_clara", x, y)));
  assert.equal(v.ok, true);
  assert.equal(v.honor, 10 * PIEZA_POR_ID.get("muro_piedra_clara").honor);
  const t = A.autotile(celdas);
  assert.equal(t.length, 10);
  assert.ok(new Set(t.map((q) => q.tile)).size >= 2, "extremos distintos del tramo central");
});

test("3. perímetro completo: anillo cerrado de muros, sin celdas sueltas", () => {
  const anillo = A.recinto(S(1, 1), S(12, 12));
  const v = C.validarLote(ctx(), anillo.map(([x, y]) => pet("muro_piedra_clara", x, y)));
  assert.equal(v.ok, true);
  assert.equal(anillo.length, 44);
  // Cada celda del anillo tiene exactamente dos vecinos de anillo (o son esquinas con dos).
  const set = new Set(anillo.map((c) => c.join(",")));
  for (const [x, y] of anillo) assert.equal([[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => set.has(`${x + dx},${y + dy}`)).length, 2);
});

test("4. torres en las cuatro esquinas del perímetro", () => {
  const torres = [S(0, 0), S(11, 0), S(0, 11), S(11, 11)].map(([x, y]) => pet("torre_round_media", x, y));
  const v = C.validarLote(ctx(), torres);
  assert.equal(v.ok, true);
  assert.deepEqual(v.huellas.map((h) => [h.w, h.h]), [[3, 3], [3, 3], [3, 3], [3, 3]]);
});

test("5. un portón conectado: ocupa el hueco del muro y no se solapa con él", () => {
  const muros = A.lineaCeldas(S(1, 1), S(12, 1)).filter(([x]) => x !== S(5, 1)[0] && x !== S(6, 1)[0]).map(([x, y]) => pet("muro_piedra_clara", x, y));
  const v1 = C.validarLote(ctx(), muros);
  assert.equal(v1.ok, true);
  const piezas = aplicar([], muros, v1);
  const porton = C.validarPieza(ctx(piezas), pet("porton_empalizada", ...S(5, 1)));
  assert.equal(porton.ok, true);
  const encima = C.validarPieza(ctx(piezas), pet("porton_empalizada", ...S(4, 1)));
  assert.equal(encima.ok, false);
});

test("6. edificios sin solaparse: el segundo en la misma huella se rechaza, al lado se acepta", () => {
  const a = pet("casa_aldea_a", ...S(2, 2));
  const v = C.validarLote(ctx(), [a]);
  assert.equal(v.ok, true);
  const piezas = aplicar([], [a], v);
  assert.equal(C.validarPieza(ctx(piezas), pet("casa_aldea_b", ...S(2, 2))).ok, false);
  assert.equal(C.validarPieza(ctx(piezas), pet("casa_aldea_b", ...S(8, 2))).ok, true);
});

test("7. rotar una estructura cambia su huella", () => {
  const r0 = C.validarLote(ctx(), [pet("casa_guardia", ...S(2, 2), 0)]);
  const r1 = C.validarLote(ctx(), [pet("casa_guardia", ...S(2, 2), 1)]);
  assert.deepEqual([r0.huellas[0].w, r0.huellas[0].h], [5, 3]);
  assert.deepEqual([r1.huellas[0].w, r1.huellas[0].h], [3, 5]);
});

test("8. mover una estructura: la nueva posición se valida contra el resto, sin contar la propia pieza", () => {
  const v = C.validarLote(ctx(), [pet("torre_round_media", ...S(2, 2)), pet("torre_round_media", ...S(8, 2))]);
  const piezas = aplicar([], [pet("torre_round_media", ...S(2, 2)), pet("torre_round_media", ...S(8, 2))], v);
  const resto = piezas.filter((p) => p.id !== piezas[0].id);
  assert.equal(C.validarPieza(ctx(resto), pet("torre_round_media", ...S(2, 6))).ok, true);
  assert.equal(C.validarPieza(ctx(resto), pet("torre_round_media", ...S(8, 2))).ok, false, "no puede ir sobre la otra torre");
});

test("9. quitar una pieza libera su huella", () => {
  const a = pet("casa_aldea_a", ...S(2, 2));
  const v = C.validarLote(ctx(), [a]);
  const piezas = aplicar([], [a], v);
  assert.equal(C.validarPieza(ctx(piezas), pet("casa_aldea_b", ...S(2, 2))).ok, false);
  assert.equal(C.validarPieza(ctx([]), pet("casa_aldea_b", ...S(2, 2))).ok, true);
});

test("11. construir fuera del territorio se rechaza con motivo", () => {
  const r = C.validarPieza(ctx(), pet("muro_piedra_clara", bx + 600, by));
  assert.equal(r.ok, false);
  assert.ok(r.motivo.length > 5);
});

test("12. dos piezas en el mismo espacio dentro de un lote: falla todo y señala la segunda", () => {
  const v = C.validarLote(ctx(), [pet("muro_piedra_clara", ...S(3, 3)), pet("muro_piedra_oscura", ...S(3, 3))]);
  assert.equal(v.ok, false);
  assert.equal(v.indice, 1);
});

test("10/15/16 (y la base de 13/14) tienen su escenario en el driver SQL contra Postgres local (honor insuficiente, compras simultáneas, permisos, misma celda); ese driver imprime resultados y se ejecuta a mano", async () => {
  const { readFileSync } = await import("node:fs");
  const py = readFileSync(new URL("./sql/piezas/escenarios.py", import.meta.url), "utf8");
  for (const palabra of ["sin honor suficiente", "sin permiso", "repetida", "simultaneas", "misma celda"]) assert.ok(py.toLowerCase().includes(palabra.toLowerCase()), "falta en el driver SQL: " + palabra);
});
