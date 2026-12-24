import test from "node:test";
import assert from "node:assert/strict";
import { createJiti } from "jiti";
const jiti = createJiti(import.meta.url, { alias: { "@": new URL("..", import.meta.url).pathname.replace(/\/$/, "") } });
const nav = await jiti.import("../lib/game/clanes/constructor/navegacion.ts");
const { recinto } = await jiti.import("../lib/game/clanes/constructor/autotile.ts");
const { rutaEntre } = await jiti.import("../lib/game/clanes/fortaleza-capas.ts");

const muro = (gx, gy, i) => ({ id: "m" + i, pieza: "muro_piedra_clara", variante: "", gx, gy, rot: 0, w: 1, h: 1 });
const anillo = () => recinto([10, 10], [20, 20]).map((c, i) => muro(c[0], c[1], i));
const centro = { gx: 15, gy: 15 };

test("un muro bloquea su celda y un camino se pisa", () => {
  const r = nav.rejillaDePiezas([muro(15, 15, 1), { ...muro(16, 15, 2), pieza: "camino_losas" }], centro, 20, { portonesAbiertos: true });
  assert.equal(nav.transitable(r, 15, 15), false);
  assert.equal(nav.transitable(r, 16, 15), true);
});

test("un perímetro cerrado aísla el patio: no hay ruta de dentro a fuera", () => {
  const r = nav.rejillaDePiezas(anillo(), centro, 20, { portonesAbiertos: true });
  assert.equal(nav.transitable(r, 15, 15), true);
  const ruta = rutaEntre(r, [15 - r.ox, 15 - r.oy], [2 - r.ox, 2 - r.oy]);
  assert.equal(ruta, null, "el muro cierra el paso");
});

test("el portón abierto deja pasar y cerrado no", () => {
  const piezas = anillo().filter((q) => !(q.gx === 15 && q.gy === 20));
  piezas.push({ id: "p", pieza: "porton_empalizada", variante: "", gx: 15, gy: 20, rot: 0, w: 2, h: 1 });
  const fuera = [15 - 0, 25];
  for (const [abierto, esperado] of [[true, true], [false, false]]) {
    const r = nav.rejillaDePiezas(piezas.filter((q) => !(q.gx === 16 && q.gy === 20)), centro, 20, { portonesAbiertos: abierto });
    // el hueco del portón mide 2 celdas: (15,20) y (16,20); la segunda queda sin muro porque el portón la cubre
    const ruta = rutaEntre(r, [15 - r.ox, 15 - r.oy], [fuera[0] - r.ox, fuera[1] - r.oy]);
    assert.equal(!!ruta, esperado, "portones " + (abierto ? "abiertos" : "cerrados"));
  }
});

test("la patrulla camina solo por celdas libres y nunca cruza un muro", () => {
  const piezas = [...anillo(), { id: "t", pieza: "torre_round_media", variante: "", gx: 13, gy: 13, rot: 0, w: 3, h: 3 }];
  const r = nav.rejillaDePiezas(piezas, centro, 20, { portonesAbiertos: true });
  const ruta = nav.patrullaDelReino(r, { gx: 17, gy: 17 }, 4, 7);
  assert.ok(ruta && ruta.total > 4);
  for (let d = 0; d < ruta.total; d += 0.5) {
    const p = nav.posicionPatrulla(r, ruta, d);
    assert.equal(nav.transitable(r, Math.round(p.x), Math.round(p.y)), true, "paso por celda bloqueada en d=" + d);
  }
});

test("la casa de guardia deja libre solo el arco central", () => {
  const casa = { id: "c", pieza: "casa_guardia", variante: "", gx: 0, gy: 0, rot: 0, w: 5, h: 3 };
  const b = nav.celdasBloqueadas(casa, true);
  assert.equal(b.length, 12);
  assert.ok(!b.some(([x]) => x === 2));
  assert.equal(nav.celdasBloqueadas(casa, false).length, 15);
});
