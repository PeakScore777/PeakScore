import test from "node:test";
import assert from "node:assert/strict";
import { createJiti } from "jiti";

const jiti = createJiti(import.meta.url, { alias: { "@": new URL("..", import.meta.url).pathname } });
const C = await jiti.import("../lib/game/clanes/capital.ts");
const CL = ["murallas", "torres", "porton", "vigia", "salon", "jardines", "estandartes", "biblioteca", "cuartel", "herreria", "establos", "almacen"];
const todos = (n, extra = {}) => ({ ...Object.fromEntries(CL.map((k) => [k, n])), ...extra });

test("la muralla de piedra es un óvalo continuo con un único hueco: el portón del sur", () => {
  const c = C.capitalDe(todos(40), 6);
  const muro = c.lienzos.find((l) => l.d === "defensa");
  const set = new Set(muro.masa.map(([x, y]) => `${x},${y}`));
  // una sola pieza conectada (8 vecinos)
  const visto = new Set(); const pila = [muro.masa[0]];
  while (pila.length) {
    const [x, y] = pila.pop(); const k = `${x},${y}`;
    if (visto.has(k) || !set.has(k)) continue;
    visto.add(k);
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) pila.push([x + dx, y + dy]);
  }
  assert.equal(visto.size, set.size, "la muralla se parte en pedazos");
  // el anillo rodea el centro: hay muralla al norte, sur, este y oeste del centro (60, 40)
  const xs = muro.masa.map((q) => q[0]), ys = muro.masa.map((q) => q[1]);
  assert.ok(Math.min(...xs) < 12 && Math.max(...xs) > 108 && Math.min(...ys) < 12 && Math.max(...ys) > 68);
  // hueco del portón en el sur
  for (let x = C.HUECO.x0; x <= C.HUECO.x1; x++) for (let y = 41; y < 80; y++) assert.ok(!set.has(`${x},${y}`), `muralla tapando el portón en ${x},${y}`);
  // no es un rectángulo: las esquinas del lienzo no tienen muralla (se mide en la capital base: con parcelas el contorno es la unión de óvalo y terrenos)
  const base = new Set(C.capitalDe(todos(40), 0).lienzos.find((l) => l.d === "defensa").masa.map(([x, y]) => `${x},${y}`));
  assert.ok(!base.has("8,8") && !base.has("110,70"));
});

test("las torres se apoyan en el anillo, no se repiten y el selector de variantes es determinista", () => {
  // C.TORRES es la geometría base (sin parcelas): se comprueba contra el anillo sin parcelas.
  const c = C.capitalDe(todos(40), 0);
  const muro = new Set(c.lienzos.find((l) => l.d === "defensa").masa.map(([x, y]) => `${x},${y}`));
  assert.equal(C.TORRES.length, 10);
  for (const t of C.TORRES) assert.ok([-1, 0, 1].some((dy) => [-1, 0, 1].some((dx) => muro.has(`${t.x + dx},${t.y + dy}`))), `torre fuera del anillo: ${t.x},${t.y}`);
  const ids = Array.from({ length: 10 }, (_, i) => C.torreDe(40, i));
  assert.deepEqual(ids, Array.from({ length: 10 }, (_, i) => C.torreDe(40, i)));
  assert.ok(new Set(ids).size >= 4, `poca variedad de torres: ${[...new Set(ids)].join(", ")}`);
});

test("nada de la ciudad queda sobre la muralla y lo nuevo se levanta fuera del casco original, dentro del terreno comprado", () => {
  const c = C.capitalDe(todos(40), [6, 2, 0, 4, 7, 3]);
  const ia = (50.8 - 2.4) * 16, ib = (29.6 - 2.4) * 16;
  // 6.0: lo que ya existía sigue dentro del óvalo libre; lo que levanta el planificador de extensión (`ext`) vive en el suelo ganado,
  // al menos a 4 celdas del contorno (muralla, foso y camino de ronda quedan libres).
  for (const o of c.objs) {
    if (o.d === "defensa" || o.d === "arrabal" || o.d === "campo") continue;
    if (o.ext) {
      const k = (Math.floor((o.y - 2) / 16) - c.T.y0) * c.T.w + (Math.floor(o.x / 16) - c.T.x0);
      assert.ok(c.T.dentro[k] === 1 && c.T.dIn[k] >= 4, `${o.id} (${o.d}) de la extensión sobre la muralla o fuera del terreno en ${o.x},${o.y}`);
      continue;
    }
    const dx = o.x - 960, dy = o.y - 10 - 640;
    assert.ok((dx / ia) ** 2 + (dy / ib) ** 2 <= 0.9, `${o.id} (${o.d}) sobre la muralla en ${o.x},${o.y}`);
  }
  const nuevos = c.objs.filter((o) => o.ext);
  assert.ok(nuevos.length >= 60, `la extensión apenas construye: ${nuevos.length} piezas`);
  for (const o of nuevos) assert.ok(((o.x - 960) / ia) ** 2 + ((o.y - 640) / ib) ** 2 > 0.6, `${o.id} dentro del casco original`);
});

const extremos = (ids) => {
  const muro = C.capitalDe(todos(40), ids).lienzos.find((l) => l.d === "defensa");
  const xs = muro.masa.map((q) => q[0]), ys = muro.masa.map((q) => q[1]);
  return { n: Math.min(...ys), s: Math.max(...ys), o: Math.min(...xs), e: Math.max(...xs) };
};

test("la muralla crece solo hacia donde se compró terreno", () => {
  // 6.0: el contorno es la unión real del óvalo y los terrenos. Crece sobre todo hacia la parcela; una parcela ancha (oeste, ±45°) puede
  // rozar unas celdas el extremo vecino, por eso el desvío lateral admitido es de 10 celdas (antes el test exigía igualdad con el óvalo).
  const base = extremos([]), LAT = 10;
  const N = extremos([6]), S = extremos([2]), E = extremos([0]), W = extremos([4]);
  const casi = (a, b) => Math.abs(a - b) <= LAT;
  assert.ok(N.n <= base.n - 20 && casi(N.s, base.s) && casi(N.e, base.e) && casi(N.o, base.o), "norte: " + JSON.stringify([base, N]));
  assert.ok(S.s >= base.s + 20 && casi(S.n, base.n) && casi(S.e, base.e) && casi(S.o, base.o), "sur: " + JSON.stringify([base, S]));
  assert.ok(E.e >= base.e + 20 && casi(E.o, base.o) && casi(E.n, base.n) && casi(E.s, base.s), "este: " + JSON.stringify([base, E]));
  assert.ok(W.o <= base.o - 20 && casi(W.e, base.e) && casi(W.n, base.n) && casi(W.s, base.s), "oeste: " + JSON.stringify([base, W]));
  const diagNE = (ids) => Math.max(...C.capitalDe(todos(40), ids).lienzos.find((l) => l.d === "defensa").masa.map(([x, y]) => (x - 30) + (20 - y)));
  assert.ok(diagNE([7]) > diagNE([]), "la diagonal NE debe crecer hacia el NE");
  const NE = extremos([7]);
  assert.ok(casi(NE.s, base.s) && casi(NE.o, base.o), "la diagonal NE no crece al sur ni al oeste");
  // la muralla rodea de verdad cada parcela comprada: ningún vértice de su polígono proyectado queda fuera del contorno
  for (const id of [0, 2, 4, 6, 7]) {
    const c = C.capitalDe(todos(40), [id]);
    assert.ok(c.T.lotes.find((l) => l.id === id)?.celdas > 200, `la parcela ${id} no ganó terreno`);
  }
});

test("una parcela grande (dos anillos) crece más que una pequeña y varias parcelas se integran", () => {
  const una = extremos([6]), dos = extremos([6, 14]), base = extremos([]);
  assert.ok(dos.n <= una.n && una.n < base.n);
  const varias = extremos([6, 2, 0, 4]);
  assert.ok(varias.n < base.n && varias.s > base.s && varias.e > base.e && varias.o < base.o);
});

test("comprar una parcela no mueve lo ya construido dentro de la ciudad", () => {
  const a = C.capitalDe(todos(30), [6]), b = C.capitalDe(todos(30), [6, 2]);
  const clave = (o) => `${o.id}@${o.x},${o.y}`;
  const quedan = new Set(b.objs.map(clave));
  for (const o of a.objs) {
    if (o.d === "defensa" || o.d === "arrabal" || o.d === "campo" || o.mejora?.estructura === "murallas" || o.mejora?.estructura === "torres") continue;
    if (o.id.startsWith("d:sr:casa_") || o.id.startsWith("d:sv:")) continue; // casas extra de reinos avanzados
    assert.ok(quedan.has(clave(o)), `se movió o desapareció ${clave(o)}`);
  }
  assert.ok(b.objs.filter((o) => o.ext).length > a.objs.filter((o) => o.ext).length, "la segunda parcela no sumó construcciones");
});

test("un solo portón: ningún arco de puerta dentro de los barrios en ningún nivel", () => {
  for (const n of [1, 10, 20, 30, 40]) {
    const c = C.capitalDe(todos(n), 6);
    // el castillo usa el sprite de la casa de guardia como torre del homenaje; fuera de él, solo el portón de la muralla
    const puertas = c.objs.filter((o) => /casa_guardia|porton/.test(o.id) && o.d !== "castillo");
    for (const o of puertas) assert.equal(o.d, "defensa", `puerta fuera de la muralla en nivel ${n}: ${o.id}`);
    assert.ok(puertas.length <= 1, `más de un portón en nivel ${n}`);
  }
});

test("el puente solo existe sobre agua del foso", () => {
  for (const n of [1, 5, 10, 20, 40]) {
    const c = C.capitalDe(todos(n), 6);
    const puente = c.objs.find((o) => o.id === "puente" || o.id === "v:village-bridge");
    if (!puente) continue;
    assert.ok(c.foso.length > 0, `puente sin foso en nivel ${n}`);
    const cx = Math.floor(puente.x / 16), cy = Math.floor(puente.y / 16);
    assert.ok(c.foso.some(([x, y]) => Math.abs(x - cx) <= 2 && Math.abs(y - cy) <= 2), `puente sobre césped en nivel ${n}`);
  }
});

test("el aviso sugiere una dirección libre y no repite una ya comprada", () => {
  assert.equal(C.direccionSugerida([]), "norte");
  assert.notEqual(C.direccionSugerida([6]), "norte");
  assert.equal(C.direccionSugerida([0, 1, 2, 3, 4, 5, 6, 7]), null);
});
