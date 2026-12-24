import { test } from "node:test";
import assert from "node:assert/strict";
import { createJiti } from "jiti";

/** Constructor de reinos: auto-conexión de muros (autotile de 47 piezas de CastleKingdom). */
const jiti = createJiti(import.meta.url, { alias: { "@": new URL("..", import.meta.url).pathname } });
const { autotile, lineaCeldas, recinto, mascara, tilePorMascara } = await jiti.import("../lib/game/clanes/constructor/autotile.ts");
const { WANG47 } = await jiti.import("../lib/game/clanes/constructor/wang47.ts");

const tiles = (celdas) => new Map(autotile(celdas).map((t) => [`${t.x},${t.y}`, t.tile]));
const vecinos = (t) => WANG47[t];

test("la tabla tiene las 47 piezas más el suelo liso y cada máscara posible de un blob existe", () => {
  assert.equal(WANG47.length, 48);
  // Las 47 máscaras distintas de un blob: todas las combinaciones de bordes con esquinas solo si sus dos bordes están.
  const posibles = new Set();
  for (let b = 0; b < 16; b++) for (let c = 0; c < 16; c++) {
    const [n, e, s, o] = [b & 1, b & 2, b & 4, b & 8].map(Boolean);
    const esq = [n && e && (c & 1), s && e && (c & 2), s && o && (c & 4), n && o && (c & 8)].map(Boolean);
    posibles.add([n, esq[0], e, esq[1], s, esq[2], o, esq[3]].map((x) => (x ? "1" : "2")).join(""));
  }
  assert.equal(posibles.size, 47);
  for (const m of posibles) assert.notEqual(tilePorMascara(m), null, "sin pieza para " + m);
});

test("una celda aislada usa la pieza de poste y un tramo recto usa la pieza horizontal", () => {
  assert.equal(tiles([[3, 3]]).get("3,3"), 0);
  const t = tiles([[0, 0], [1, 0], [2, 0]]);
  assert.equal(vecinos(t.get("1,0")), "22122212");
  assert.equal(vecinos(t.get("0,0")), "22122222");
  assert.equal(vecinos(t.get("2,0")), "22222212");
});

test("diez segmentos seguidos se unen: extremos distintos y los ocho del medio con la misma pieza", () => {
  const celdas = Array.from({ length: 10 }, (_, i) => [i, 0]);
  const t = tiles(celdas);
  const medio = new Set(Array.from({ length: 8 }, (_, i) => t.get(`${i + 1},0`)));
  assert.equal(medio.size, 1);
  assert.notEqual(t.get("0,0"), t.get("1,0"));
  assert.notEqual(t.get("9,0"), t.get("1,0"));
  assert.notEqual(t.get("0,0"), t.get("9,0"));
});

test("un recinto es un perímetro cerrado: cada celda tiene exactamente dos vecinas y las cuatro esquinas son piezas distintas", () => {
  const anillo = recinto([2, 2], [9, 6]);
  assert.equal(anillo.length, 2 * (8 + 5) - 4);
  const set = new Set(anillo.map(([x, y]) => `${x},${y}`));
  for (const [x, y] of anillo) {
    const n = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => set.has(`${x + dx},${y + dy}`)).length;
    assert.equal(n, 2, `celda ${x},${y} con ${n} vecinas`);
  }
  const t = tiles(anillo);
  const esquinas = [t.get("2,2"), t.get("9,2"), t.get("2,6"), t.get("9,6")];
  assert.equal(new Set(esquinas).size, 4);
  // Ninguna pieza del anillo es el poste aislado.
  for (const v of t.values()) assert.notEqual(v, 0);
});

test("una muralla en T y un cruce eligen la pieza de unión correspondiente", () => {
  const T = tiles([[0, 0], [1, 0], [2, 0], [1, 1]]);
  assert.equal(vecinos(T.get("1,0")), "22121212", "la T une este, oeste y sur");
  assert.equal(vecinos(T.get("1,1")), "12222222");
  const cruz = tiles([[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]]);
  assert.equal(vecinos(cruz.get("1,1")), "12121212", "el cruce une los cuatro lados");
});

test("quitar un segmento reajusta las vecinas: nada queda apuntando a un hueco", () => {
  const completo = Array.from({ length: 5 }, (_, i) => [i, 0]);
  const sinMedio = completo.filter(([x]) => x !== 2);
  const t = tiles(sinMedio);
  assert.equal(vecinos(t.get("1,0")), "22222212", "la pieza antes del hueco queda con extremo");
  assert.equal(vecinos(t.get("3,0")), "22122222");
});

test("lineaCeldas traza líneas continuas sin diagonales sueltas, incluidas las pendientes", () => {
  for (const [a, b] of [[[0, 0], [6, 2]], [[5, 5], [0, 0]], [[0, 0], [0, 7]], [[3, 1], [3, 1]], [[0, 9], [4, 0]]]) {
    const l = lineaCeldas(a, b);
    assert.deepEqual(l[0], a);
    assert.deepEqual(l[l.length - 1], b);
    for (let i = 1; i < l.length; i++) assert.equal(Math.abs(l[i][0] - l[i - 1][0]) + Math.abs(l[i][1] - l[i - 1][1]), 1, "salto no contiguo");
    assert.equal(l.length, Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]) + 1);
  }
});

test("la esquina diagonal no cuenta si falta uno de sus bordes", () => {
  const hay = (set) => (x, y) => set.has(`${x},${y}`);
  const set = new Set(["1,1", "2,0"]); // diagonal pura: sin bordes comunes
  assert.equal(mascara(hay(set), 1, 1), "22222222");
});
