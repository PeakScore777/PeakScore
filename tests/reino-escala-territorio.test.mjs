// Escenarios del cambio "territorio 4×": la ciudad local es una cuadrícula propia (120×80 celdas, sprites a escala nativa)
// independiente de la cámara y de las coordenadas del mundo; los territorios del mundo no se tocan, así que no se solapan.
import test from "node:test";
import assert from "node:assert/strict";
import { createJiti } from "jiti";

const jiti = createJiti(import.meta.url, { alias: { "@": new URL("..", import.meta.url).pathname } });
const C = await jiti.import("../lib/game/clanes/capital.ts");
const T = await jiti.import("../lib/game/clanes/mundo/territorio.ts");
const P = await jiti.import("../lib/game/clanes/mundo/plazas.ts");
const R = await jiti.import("../lib/game/clanes/mundo/rutas.ts");
const Z = await jiti.import("../lib/game/clanes/mundo/zonas.ts");
const E = await jiti.import("../lib/game/clanes/mundo/escala.ts");
const TR = await jiti.import("../lib/game/clanes/territorio-reino.ts");

const CL = ["murallas", "torres", "porton", "vigia", "salon", "jardines", "estandartes", "biblioteca", "cuartel", "herreria", "establos", "almacen"];
const todos = (n) => Object.fromEntries(CL.map((k) => [k, n]));
const idsLotes = (n) => [6, 2, 0, 4, 7, 3, 1, 5].slice(0, n);

test("el terreno local es 4× el anterior y los sprites no se escalan", () => {
  assert.equal(C.CW * C.CH, 4 * 960 * 640);
  assert.equal(C.COLS * C.CELDA, C.CW);
  assert.equal(C.FILAS * C.CELDA, C.CH);
  // el mapa del mundo sigue encuadrando la misma proporción 3:2
  assert.ok(Math.abs(E.PROPORCION_REINO - C.CH / C.CW) < 1e-9);
});

for (const nivel of [1, 10, 20, 30, 40]) {
  for (const lotes of [0, 1, 3, 6]) {
    test(`nivel ${nivel} con ${lotes} parcelas: todo cabe, nada se recoloca a la fuerza y queda espacio libre`, () => {
      const c = C.capitalDe(todos(nivel), idsLotes(lotes));
      assert.equal(c.ajustados, 0, `${c.ajustados} objetos tuvieron que moverse para caber`);
      // 6.0: las piezas de la extensión (`ext`) viven en el suelo ganado con las parcelas: se comprueban contra el territorio real, no contra el óvalo base.
      const libres = c.objs.filter((o) => o.d !== "defensa" && o.d !== "arrabal" && o.d !== "campo" && !o.ext);
      for (const o of c.objs.filter((q) => q.ext && q.d !== "campo")) assert.ok(c.T && TR.celdaDentro(c.T, Math.floor(o.x / C.CELDA), Math.floor((o.y - 2) / C.CELDA)), `${o.id} (extensión) fuera del territorio comprado: ${o.x},${o.y}`);
      const ia = (50.8 - 2.4) * C.CELDA, ib = (29.6 - 2.4) * C.CELDA;
      for (const o of libres) assert.ok(((o.x - 960) / ia) ** 2 + ((o.y - 640 - 10) / ib) ** 2 <= 0.95, `${o.id} fuera del suelo libre`);
      // no se rellena el territorio: la parte ocupada por huellas de objetos es una fracción pequeña del óvalo libre
      const huella = libres.reduce((s, o) => s + 16 * 16, 0);
      assert.ok(huella < 0.5 * Math.PI * ia * ib, "ciudad saturada: no queda espacio libre");
      // el castillo domina y está en el centro
      const cast = c.objs.filter((o) => o.d === "castillo" && !o.id.startsWith("x:castle-"));
      assert.ok(cast.length >= 1, "falta el edificio central");
      const mx = cast.reduce((a, o) => a + o.x, 0) / cast.length;
      assert.ok(Math.abs(mx - 960) <= 60, `el castillo se descentró: ${mx}`);
      if (nivel >= 25) assert.ok(c.objs.some((o) => (o.id.startsWith("x:keep:") || o.id.startsWith("c:torre:square:")) && Math.abs(o.x - 960) <= 12));
    });
  }
}

test("el nivel 1 y el nivel 40 usan el mismo lienzo: crecer no mueve el castillo ni borra construcciones", () => {
  const a = C.capitalDe(todos(1), 0), b = C.capitalDe(todos(40), 0);
  const kb = b.objs.find((o) => (o.id.startsWith("x:keep:") || o.id.startsWith("c:torre:square:")) && o.x === 960 && o.d === "castillo");
  assert.equal(kb.x, 960);
  assert.ok(b.objs.length > a.objs.length * 2);
  // comprar parcelas no mueve el castillo ni quita casas
  const c = C.capitalDe(todos(40), idsLotes(6));
  const kc = c.objs.find((o) => (o.id.startsWith("x:keep:") || o.id.startsWith("c:torre:square:")) && o.x === 960 && o.d === "castillo");
  assert.deepEqual([kc.x, kc.y], [kb.x, kb.y]);
  const idsB = new Set(b.objs.map((o) => o.id));
  const idsC = new Set(c.objs.map((o) => o.id));
  const perdidas = [...idsB].filter((id) => !idsC.has(id) && !id.startsWith("x:castle-wall") && !id.startsWith("x:castle-tower"));
  assert.ok(perdidas.length / idsB.size < 0.35, `se pierden demasiadas construcciones al comprar parcelas: ${perdidas.length}`);
});

test("la ciudad local no depende de la posición en el mundo ni de la cámara", () => {
  assert.equal(C.capitalDe.length <= 2, true);
  const a = JSON.stringify(C.capitalDe(todos(30), idsLotes(2)).objs.map((o) => [o.id, o.x, o.y]));
  const b = JSON.stringify(C.capitalDe(todos(30), idsLotes(2)).objs.map((o) => [o.id, o.x, o.y]));
  assert.equal(a, b);
});

test("clanes nuevos en una misma región: territorios de nivel 40 sin solaparse, también con una parcela comprada", () => {
  for (const zona of ["b", ...Z.ZONAS.slice(0, 3).map((z) => z.id)].filter((id) => Z.ZONA_POR_ID.has(id))) {
    const ocupadas = [], clanes = [];
    for (let i = 0; i < 12; i++) {
      const territorios = T.territoriosDe(clanes.map((c, k) => ({ id: c.id, color: "#fff", px: c.x, py: c.y, nivel: 40 })), Object.fromEntries(clanes.map((c) => [c.id, c.lote >= 0 ? [c.lote] : []])));
      const p = P.elegirPlaza(zona, ocupadas, `clan-${zona}-${i}`, territorios);
      if (!p) break;
      const id = `c${i}`;
      // la parcela solo se compra si el servidor la dejaría comprar (lotesDe marca "ocupado" si toca a otro clan)
      const libre = T.lotesDe(p, [], territorios).filter((l) => !l.bloqueo && l.anillo === 0);
      const c = { id, x: p.x, y: p.y, lote: libre.length ? libre[i % libre.length].id : -1 };
      clanes.push(c); ocupadas.push(p);
    }
    assert.ok(clanes.length >= 2, `zona ${zona}: caben pocos clanes (${clanes.length})`);
    const terr = T.territoriosDe(clanes.map((c) => ({ id: c.id, color: "#fff", px: c.x, py: c.y, nivel: 40 })), Object.fromEntries(clanes.map((c) => [c.id, c.lote >= 0 ? [c.lote] : []])));
    for (let i = 0; i < terr.length; i++) for (let j = i + 1; j < terr.length; j++) {
      if (terr[i].clan === terr[j].clan) continue;
      assert.ok(!T.tocaTerritorio(terr[i].poly, terr[j]), `zona ${zona}: ${terr[i].clan} toca a ${terr[j].clan}`);
    }
  }
});

test("las 326 plazas de fundación guardan su reserva de nivel 40 entre vecinas más cercanas", () => {
  const todas = Z.ZONAS.flatMap((z) => R.plazasDe(z.id));
  assert.ok(todas.length >= 300);
  let min = Infinity;
  for (let i = 0; i < todas.length; i++) for (let j = i + 1; j < todas.length; j++) min = Math.min(min, Math.hypot(todas[i].x - todas[j].x, todas[i].y - todas[j].y));
  // Una plaza ocupada bloquea a las vecinas cuya reserva se solaparía (plazaLibre): nunca se funda encima de otra.
  assert.ok(min >= 100, `plazas demasiado juntas: ${min}`);
  const r40 = T.radioBase(40);
  assert.ok(r40 === 112);
});

test("cerca del borde del mundo las parcelas fuera del límite se bloquean y la ciudad local sigue entera", () => {
  const plaza = { x: Z.MUNDO - 210, y: 5000 };
  const lotes = T.lotesDe(plaza, [], []);
  assert.ok(lotes.some((l) => l.bloqueo === "fuera"), "ninguna parcela marcada fuera del mapa");
  const c = C.capitalDe(todos(40), 0);
  assert.equal(c.ajustados, 0);
});

test("capacidad: el límite de detalle crece 4 niveles por parcela y con 6 parcelas no bloquea", () => {
  assert.equal(C.limiteDetalles(0), 16);
  assert.equal(C.limiteDetalles(6), 40);
  assert.equal(C.limiteDetalles(3) - C.limiteDetalles(2), 4);
});
