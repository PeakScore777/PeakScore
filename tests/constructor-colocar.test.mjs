import { test } from "node:test";
import assert from "node:assert/strict";
import { createJiti } from "jiti";

const jiti = createJiti(import.meta.url, { alias: { "@": new URL("..", import.meta.url).pathname } });
const C = await jiti.import("../lib/game/clanes/constructor/colocar.ts");
const { PIEZA_POR_ID } = await jiti.import("../lib/game/clanes/constructor/catalogo.ts");
const { plazasDe } = await jiti.import("../lib/game/clanes/mundo/rutas.ts");
const { ZONAS } = await jiti.import("../lib/game/clanes/mundo/zonas.ts");

// Una plaza real del mundo con terreno firme alrededor.
const plaza = (() => { for (const z of ZONAS) { const p = plazasDe(z.id); if (p.length) return p[0]; } throw new Error("sin plazas"); })();
const ctx = (extra = {}) => ({ plaza, nivel: 20, lotes: [], piezas: [], ...extra });
const gxBase = C.celdaDeMundo(plaza.x), gyBase = C.celdaDeMundo(plaza.y);
// Celdas libres del terreno: al este del castillo, dentro de la mancha base.
const libre = (dx, dy) => ({ gx: gxBase + 12 + dx, gy: gyBase + dy });

function primeraLibre(pieza = "muro_piedra_clara") {
  for (let dx = 0; dx < 12; dx++) for (let dy = -10; dy < 10; dy++) {
    const g = libre(dx, dy);
    if (C.validarPieza(ctx(), { pieza, ...g, rot: 0 }).ok) return g;
  }
  throw new Error("no hay sitio de prueba");
}

test("una muralla dentro de las propiedades se acepta y una fuera del territorio se rechaza", () => {
  const g = primeraLibre();
  assert.equal(C.validarPieza(ctx(), { pieza: "muro_piedra_clara", ...g, rot: 0 }).ok, true);
  const lejos = C.validarPieza(ctx(), { pieza: "muro_piedra_clara", gx: gxBase + 400, gy: gyBase, rot: 0 });
  assert.equal(lejos.ok, false);
  assert.match(lejos.motivo, /propiedades|mapa|agua/);
});

test("no se puede construir sobre la plaza fundacional ni sobre otra pieza", () => {
  const sobreCastillo = C.validarPieza(ctx(), { pieza: "muro_piedra_clara", gx: gxBase, gy: gyBase, rot: 0 });
  assert.equal(sobreCastillo.ok, false);
  assert.match(sobreCastillo.motivo, /plaza fundacional/);
  const g = primeraLibre();
  const colocada = { id: "a", pieza: "muro_piedra_clara", variante: "", ...g, rot: 0, w: 1, h: 1 };
  const doble = C.validarPieza(ctx({ piezas: [colocada] }), { pieza: "muro_piedra_oscura", ...g, rot: 0 });
  assert.equal(doble.ok, false);
  assert.match(doble.motivo, /Ya hay una pieza/);
  // Una vecina contigua sí cabe: los muros se pegan.
  const vecina = C.validarPieza(ctx({ piezas: [colocada] }), { pieza: "muro_piedra_clara", gx: g.gx + 1, gy: g.gy, rot: 0 });
  assert.equal(vecina.ok, true, vecina.motivo);
});

/** Fila de `n` celdas seguidas donde una muralla es válida. */
function filaLibre(n) {
  for (let dy = -14; dy < 14; dy++) for (let dx = -14; dx < 20; dx++) {
    const g = { gx: gxBase + 12 + dx, gy: gyBase + dy };
    const items = Array.from({ length: n }, (_, i) => ({ pieza: "muro_piedra_clara", gx: g.gx + i, gy: g.gy, rot: 0 }));
    if (items.every((q) => C.validarPieza(ctx(), q).ok)) return g;
  }
  throw new Error("sin fila libre de " + n);
}

test("un lote de diez tramos de muralla se valida junto y cobra la suma", () => {
  const g = filaLibre(10);
  const items = Array.from({ length: 10 }, (_, i) => ({ pieza: "muro_piedra_clara", gx: g.gx + i, gy: g.gy, rot: 0 }));
  const r = C.validarLote(ctx(), items);
  assert.equal(r.ok, true, r.motivo);
  assert.equal(r.honor, 10 * PIEZA_POR_ID.get("muro_piedra_clara").honor);
  assert.equal(r.huellas.length, 10);
});

test("si una pieza del lote choca con otra del mismo lote, todo el lote falla y dice cuál", () => {
  const g = filaLibre(2);
  const items = [{ pieza: "muro_piedra_clara", ...g, rot: 0 }, { pieza: "muro_piedra_clara", gx: g.gx + 1, gy: g.gy, rot: 0 }, { pieza: "muro_piedra_oscura", gx: g.gx + 1, gy: g.gy, rot: 0 }];
  const r = C.validarLote(ctx(), items);
  assert.equal(r.ok, false);
  assert.equal(r.indice, 2);
});

test("rotar 90° intercambia la huella y la torre ocupa su huella real", () => {
  const casa = PIEZA_POR_ID.get("casa_guardia");
  assert.deepEqual(C.huellaDe(casa, { gx: 0, gy: 0, rot: 0 }), { gx: 0, gy: 0, w: 5, h: 3 });
  assert.deepEqual(C.huellaDe(casa, { gx: 0, gy: 0, rot: 1 }), { gx: 0, gy: 0, w: 3, h: 5 });
  const g = primeraLibre("torre_round_baja");
  const t = { id: "t", pieza: "torre_round_baja", variante: "", ...g, rot: 0, w: 3, h: 3 };
  // Una muralla en cada una de las nueve celdas de la torre choca; la contigua no.
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) assert.equal(C.validarPieza(ctx({ piezas: [t] }), { pieza: "muro_piedra_clara", gx: g.gx + i, gy: g.gy + j, rot: 0 }).ok, false);
});

test("un edificio sin ninguna celda libre alrededor se rechaza (reglas de acceso)", () => {
  const g = primeraLibre("casa_aldea_a");
  const casa = PIEZA_POR_ID.get("casa_aldea_a");
  const [w, h] = casa.huella;
  const marco = [];
  for (let i = -1; i <= w; i++) for (let j = -1; j <= h; j++) if (i < 0 || j < 0 || i >= w || j >= h) marco.push({ id: `m${i}_${j}`, pieza: "muro_piedra_clara", variante: "", gx: g.gx + i, gy: g.gy + j, rot: 0, w: 1, h: 1 });
  const r = C.validarPieza(ctx({ piezas: marco }), { pieza: "casa_aldea_a", ...g, rot: 0 });
  assert.equal(r.ok, false);
  assert.match(r.motivo, /acceder/);
  // Con un hueco en el marco (una puerta) sí se puede.
  const conPuerta = marco.slice(1);
  assert.equal(C.validarPieza(ctx({ piezas: conPuerta }), { pieza: "casa_aldea_a", ...g, rot: 0 }).ok, true);
});

test("peticiones malformadas se rechazan sin lanzar", () => {
  for (const pet of [{ pieza: "nada", gx: 1, gy: 1, rot: 0 }, { pieza: "muro_piedra_clara", gx: 1.5, gy: 1, rot: 0 }, { pieza: "muro_piedra_clara", gx: 1, gy: 1, rot: 7 }, { pieza: "muro_piedra_clara", gx: -3, gy: 1, rot: 0 }, { pieza: "muro_empalizada", gx: 1, gy: 1, rot: 2 }]) {
    assert.equal(C.validarPieza(ctx(), pet).ok, false);
  }
});
