import { test } from "node:test";
import assert from "node:assert/strict";
import { createJiti } from "jiti";

const jiti = createJiti(import.meta.url, { alias: { "@": new URL("..", import.meta.url).pathname } });
const R = await jiti.import("../lib/game/clanes/reino.ts");
const { ESTRUCTURA } = await jiti.import("../components/game/clanes/estructuras-historicas.ts");

test("las 12 estructuras del reino existen y coinciden con las del servidor", () => {
  assert.equal(R.ESTRUCTURAS_REINO.length, 12);
  for (const i of R.ESTRUCTURAS_REINO) assert.ok(ESTRUCTURA[i.clave], `${i.clave} sin nombre histórico`);
  assert.deepEqual(Object.keys(ESTRUCTURA).sort(), R.ESTRUCTURAS_REINO.map((i) => i.clave).sort());
});

test("independencia: torres, portón y vigía se ven con la muralla en 0", () => {
  assert.equal(R.muroEstilo(0), "ninguno");
  assert.equal(R.torresCantidad(1), 1);
  assert.equal(R.torreEstilo(1), "madera");
  assert.equal(R.portonEstilo(1), "empalizada");
  assert.equal(R.vigiaEstilo(1), "madera");
});

test("cada estructura solo depende de su propio nivel", () => {
  for (const f of [R.muroEstilo, R.torresCantidad, R.torreEstilo, R.portonEstilo, R.vigiaEstilo]) assert.equal(f.length, 1, f.name);
});

test("umbrales de las murallas, torres, portón y vigía", () => {
  assert.equal(R.muroEstilo(7), "empalizada");
  assert.equal(R.muroEstilo(8), "piedra");
  assert.equal(R.muroEstilo(24), "piedra_oscura");
  assert.equal(R.muroProgreso(0), 0);
  assert.equal(R.muroProgreso(8), 1);
  assert.deepEqual([3, 4, 8, 12].map(R.torresCantidad), [1, 2, 3, 4]);
  assert.equal(R.torreEstilo(34), "square_alta_tejado");
  assert.equal(R.portonEstilo(20), "casa_guardia_puente");
  assert.equal(R.portonEstilo(32), "casa_guardia_oscura");
  assert.equal(R.vigiaEstilo(30), "round_alta_tejado");
  assert.equal(R.fosoProgreso(29), 0);
  assert.equal(R.fosoProgreso(36), 1);
  assert.equal(R.muroAntorchas(11), 0);
  assert.equal(R.muroAntorchas(40), 8);
});

test("los niveles se limitan a 0–40 y los valores raros no rompen", () => {
  assert.equal(R.nv(-5), 0);
  assert.equal(R.nv(99), 40);
  assert.equal(R.nv("x"), 0);
  assert.equal(R.nv(7.9), 7);
});

test("cada próximo nivel anuncia un cambio visual inmediato; los hitos conservan su celebración", () => {
  assert.equal(R.proximoHito("torres", 0).n, 1);
  assert.equal(R.proximoHito("torres", 4).n, 5);
  assert.match(R.proximoHito("torres", 4).texto, /accesorio defensivo/);
  assert.equal(R.proximoHito("torres", 40), null);
  assert.equal(R.esHito("porton", 20), true);
  assert.equal(R.esHito("porton", 21), false);
  assert.equal(R.hitoActual("porton", 25).n, 20);
  assert.equal(R.hitoActual("porton", 0), null);
  for (const info of R.ESTRUCTURAS_REINO) {
    for (let nivel = 0; nivel < 40; nivel++) assert.equal(R.proximoHito(info.clave, nivel).n, nivel + 1, info.clave);
  }
});

test("hitos ordenados, dentro de 1–40 y todas las estructuras en algún grupo", () => {
  const grupos = new Set(R.GRUPOS.map((g) => g.id));
  for (const i of R.ESTRUCTURAS_REINO) {
    assert.ok(grupos.has(i.grupo));
    const ns = i.hitos.map((h) => h.n);
    assert.deepEqual(ns, [...ns].sort((a, b) => a - b), i.clave);
    assert.ok(ns.every((n) => n >= 1 && n <= 40), i.clave);
    assert.ok(i.hitos.every((h) => h.texto.length > 3), i.clave);
  }
});
