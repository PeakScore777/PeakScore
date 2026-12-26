// Royal Kingdom 3.0: aprovechamiento real de public/assets/clans/medieval (inventario, integridad, uso por familias y composición).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createJiti } from "jiti";

const jiti = createJiti(import.meta.url, { alias: { "@": new URL("..", import.meta.url).pathname } });
const C = await jiti.import("../lib/game/clanes/capital.ts");
const M = await jiti.import("../lib/game/clanes/medieval.ts");
const P = await jiti.import("../lib/game/clanes/pixor.ts");
const U = await jiti.import("../lib/game/clanes/ciudad.ts");
const RAIZ = new URL("../public/assets/clans/medieval/", import.meta.url).pathname;
const CL = ["murallas", "torres", "porton", "vigia", "salon", "jardines", "estandartes", "biblioteca", "cuartel", "herreria", "establos", "almacen"];
const todos = (n, extra = {}) => ({ ...Object.fromEntries(CL.map((k) => [k, n])), ...extra });

const png = (rel) => { const b = fs.readFileSync(path.join(RAIZ, rel)); assert.equal(b.toString("latin1", 1, 4), "PNG", rel); return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) }; };
const archivos = (dir = "") => fs.readdirSync(path.join(RAIZ, dir), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? archivos(path.join(dir, e.name)) : [path.join(dir, e.name)]));

test("inventario: cada archivo de la carpeta medieval está clasificado con uno de los siete estados", () => {
  const todosLos = archivos();
  assert.ok(todosLos.length >= 360, `archivos: ${todosLos.length}`);
  const sin = todosLos.filter((r) => M.clasificar(r).familia === "sin_clasificar");
  assert.deepEqual(sin, [], "archivos sin clasificar");
  for (const r of todosLos) { const c = M.clasificar(r); assert.ok([1, 2, 3, 4, 5, 6, 7].includes(c.estado) && c.motivo.length > 8, r); }
});

test("integridad: cada sprite del catálogo existe, mide lo que dice y su recorte cae dentro del PNG", () => {
  const ids = Object.keys(M.MEDIEVAL);
  assert.ok(ids.length >= 55, `sprites: ${ids.length}`);
  for (const id of ids) {
    const a = M.MEDIEVAL[id], d = png(a.ruta);
    assert.deepEqual([d.w, d.h], [a.w, a.h], id);
    const [x, y, w, h] = a.r;
    assert.ok(x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= d.w && y + h <= d.h, `recorte fuera del PNG: ${id}`);
    if (a.anim) assert.ok(x + (a.anim.cuadros - 1) * a.anim.paso + w <= d.w, `animación fuera del PNG: ${id}`);
    const s = M.spriteMedieval(`m:${id}`);
    assert.ok(s && s.url.startsWith("/assets/clans/medieval/") && !s.url.includes(" "), id);
  }
  assert.equal(M.spriteMedieval("m:no_existe"), null);
  // Suelos de Fan-tasy: las baldosas caen dentro de su PNG.
  const road = png(M.CAMINO_HAY.ruta), agua = png(M.AGUA_HAY.ruta);
  for (const [x, y] of M.CAMINO_HAY.baldosas) assert.ok(x + 16 <= road.w && y + 16 <= road.h);
  for (const f of Array.from({ length: M.AGUA_HAY.cuadros }, (_, i) => M.AGUA_HAY.base[0] + i * M.AGUA_HAY.paso)) assert.ok(f + 16 <= agua.w);
});

test("variantes Pixor: los tamaños, orientaciones y hojas que usa la ciudad existen en disco", () => {
  const usados = new Set();
  for (const [niv, l] of [[todos(40), 6], [todos(30), 3], [todos(20), 0], [todos(10), 0]]) for (const o of C.capitalDe(niv, l).objs) if (o.id.startsWith("x:")) usados.add(o.id);
  assert.ok(usados.size >= 12);
  for (const id of usados) { const s = P.spritePixor(id); assert.ok(s, id); const d = png(s.url.replace("/assets/clans/medieval/", "")); assert.ok(s.lado * 8 <= d.h && s.lado <= d.w, id); }
  // 4.0: las diagonales (noreste / sureste) se usan solo en los tramos de muralla y almenas, para seguir la curva del óvalo;
  // el resto de piezas (torres, torreón, portón, puente, estatuas) sigue en vistas cardinales.
  for (const id of usados) {
    if (!/:(sureste|noreste|noroeste|suroeste|norte)$/.test(id)) continue;
    assert.ok(/^x:(castle-wall|battlement):\d+:(sureste|noreste)$/.test(id), id);
  }
  // 5.0: la muralla del anillo es el autotile de 47 piezas de CastleKingdom, no módulos Pixor colocados a mano: ninguna pieza
  // x:castle-wall / x:battlement cae sobre el óvalo de la muralla (solo quedan en las alas del castillo, dentro de la ciudad).
  for (const o of C.capitalDe(todos(40), 6).objs) {
    if (!/^x:(castle-wall|battlement):/.test(o.id)) continue;
    const u = ((o.x - 960) / 790) ** 2 + ((o.y - 640) / 455) ** 2;
    assert.ok(u < 0.6, `módulo Pixor sobre el anillo de la muralla: ${o.id} ${o.x},${o.y}`);
  }
});

const familiaDe = (id) => (id.startsWith("m:") ? M.MEDIEVAL[id.slice(2)]?.familia : id.startsWith("x:") ? id.split(":")[1] : id.startsWith("c:") ? id : null);
function usoPorFamilia() {
  const uso = new Map();
  const marca = (f, n) => { if (f) uso.set(f, [...(uso.get(f) ?? []), n]); };
  const esc = [];
  for (const v of [1, 10, 20, 30, 40]) for (const l of [0, 6]) esc.push([todos(v), l, `nivel ${v}/${l} lotes`]);
  for (const k of CL) esc.push([todos(0, { [k]: 40 }), 6, `solo ${k} 40`]);
  for (const [niv, l, n] of esc) { const c = C.capitalDe(niv, l); for (const o of c.objs) marca(familiaDe(o.id), n); for (const s of c.suelos) if (s.id === "camino_hay" || s.id === "agua_hay") marca(s.id, n); }
  return uso;
}

test("aprovechamiento: al menos el 80 % de las familias compatibles se dibuja de verdad en alguna composición", () => {
  const uso = usoPorFamilia();
  const sinUso = M.FAMILIAS.filter((f) => !uso.has(f.id)).map((f) => f.id);
  const pct = (100 * (M.FAMILIAS.length - sinUso.length)) / M.FAMILIAS.length;
  console.log(`# familias compatibles: ${M.FAMILIAS.length}, usadas: ${M.FAMILIAS.length - sinUso.length} (${pct.toFixed(1)} %), sin uso: ${sinUso.join(", ") || "ninguna"}`);
  assert.ok(pct >= 80, `solo ${pct.toFixed(1)} %; sin uso: ${sinUso.join(", ")}`);
  // Cada id de familia que declara el catálogo existe de verdad.
  for (const f of M.FAMILIAS) assert.ok(f.ids.length > 0, f.id);
});

test("nada que se dibuje queda sin sprite: todo id m: y x: de la escena existe", () => {
  for (const [niv, l] of [[todos(40), 6], [todos(25), 1], [todos(12), 0]]) for (const o of C.capitalDe(niv, l).objs) {
    if (o.id.startsWith("m:")) assert.ok(M.spriteMedieval(o.id), `m: inexistente ${o.id}`);
    if (o.id.startsWith("x:")) assert.ok(P.spritePixor(o.id), `x: inexistente ${o.id}`);
  }
});

test("selector determinista: la misma escena sale idéntica y las casas no se copian bloque a bloque", () => {
  const a = JSON.stringify(C.capitalDe(todos(40), 3).objs), b = JSON.stringify(C.capitalDe(todos(40), 3).objs);
  assert.equal(a, b);
  const c = C.capitalDe(todos(40), 0);
  const casas = c.objs.filter((o) => /^(m:casa_hay_|d:sr:casa_)/.test(o.id) && o.d === "residencial");
  assert.ok(casas.length >= 10, `casas: ${casas.length}`);
  assert.ok(new Set(casas.map((o) => o.id)).size >= 6, "pocas variantes de casa");
  assert.ok(new Set(casas.filter((o) => o.id.startsWith("m:")).map((o) => o.id)).size >= 3, "pocas casas Hay distintas");
  // Por manzana: ninguna repite el mismo modelo en todas sus casas.
  for (const mz of U.MANZANAS) {
    const x0 = mz.r.x0 * 16, x1 = (mz.r.x1 + 1) * 16, y0 = mz.r.y0 * 16, y1 = (mz.r.y1 + 1) * 16;
    const dentro = casas.filter((o) => o.x >= x0 && o.x <= x1 && o.y >= y0 && o.y <= y1);
    if (dentro.length >= 3) assert.ok(new Set(dentro.map((o) => o.id)).size >= 2, `manzana ${JSON.stringify(mz.r)} repite el mismo modelo`);
  }
  // Dos sectores con la misma composición exacta serían copia: se comparan las secuencias de modelos de las manzanas.
  const firmas = U.MANZANAS.map((mz) => casas.filter((o) => o.x >= mz.r.x0 * 16 && o.x <= (mz.r.x1 + 1) * 16 && o.y >= mz.r.y0 * 16 && o.y <= (mz.r.y1 + 1) * 16).map((o) => o.id).join("|")).filter(Boolean);
  assert.equal(new Set(firmas).size, firmas.length, "dos manzanas con la misma secuencia de casas");
});

test("sin duplicados geométricos: nada se dibuja dos veces en el mismo punto", () => {
  for (const [niv, l] of [[todos(40), 6], [todos(30), 3], [todos(20), 0]]) {
    const vistos = new Set();
    for (const o of C.capitalDe(niv, l).objs) { const k = `${o.id}@${o.x},${o.y}`; assert.ok(!vistos.has(k), `duplicado ${k}`); vistos.add(k); }
  }
});

test("un solo portón territorial; los arcos y la puerta de la ciudadela están dentro y no son entradas del reino", () => {
  for (const v of [10, 25, 40]) {
    const c = C.capitalDe(todos(v), 3);
    assert.ok(c.objs.filter((o) => o.id.startsWith("x:castle-gate:")).length <= 1, "más de un portón");
    for (const o of c.objs.filter((q) => q.id === "m:arco_distrito" || q.id === "m:puerta_ciudadela")) {
      const u = ((o.x - 960) / 790) ** 2 + ((o.y - 640) / 455) ** 2;
      assert.ok(u < 0.7, `${o.id} demasiado cerca de la muralla (u=${u.toFixed(2)})`);
    }
  }
});

test("foso y puente: el puente existe solo con foso; los vigías mediev están sobre la muralla, no sueltos en la ciudad", () => {
  for (const v of [1, 10, 20, 30, 40]) {
    const c = C.capitalDe(todos(v), 0);
    if (c.objs.some((o) => o.id.startsWith("x:moat-bridge"))) assert.ok(c.foso.length > 0, `puente sin foso en nivel ${v}`);
    for (const o of c.objs.filter((q) => q.id.startsWith("m:vigia"))) assert.equal(o.d, "defensa", `vigía suelto en ${o.d}`);
  }
});

test("la biblioteca no rompe el territorio: nada se recoloca a la fuerza y la ciudad sigue sin interiores ni modelos 3D", () => {
  for (const v of [10, 20, 30, 40]) for (const l of [0, 6]) assert.equal(C.capitalDe(todos(v), l).ajustados, 0, `nivel ${v}/${l}`);
  for (const a of Object.values(M.MEDIEVAL)) assert.ok(a.ruta.endsWith(".png"), "solo PNG en el cliente");
});

test("la ciudad cambia de verdad cada pocos niveles: la forja mayor, el estanque y la puerta entran por etapas", () => {
  const fam = (v) => new Set(C.capitalDe(todos(v), 0).objs.map((o) => familiaDe(o.id)).filter(Boolean));
  const f5 = fam(5), f10 = fam(10), f20 = fam(20), f30 = fam(30), f40 = fam(40);
  assert.ok(f40.size > f30.size && f30.size > f20.size && f20.size > f10.size && f10.size > f5.size, `${f5.size}/${f10.size}/${f20.size}/${f30.size}/${f40.size}`);
  assert.ok(!f5.has("forja") && f10.has("forja"));
  assert.ok(!f10.has("agua_hay") && !C.capitalDe(todos(10), 0).suelos.some((s) => s.id === "agua_hay") && C.capitalDe(todos(20), 0).suelos.some((s) => s.id === "agua_hay"));
  assert.ok(!f20.has("puerta_ciudadela") && f30.has("puerta_ciudadela"));
});
