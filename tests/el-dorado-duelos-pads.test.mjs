import test from "node:test";
import assert from "node:assert/strict";
import { createJiti } from "jiti";
import path from "node:path";
import { fileURLToPath } from "node:url";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const jiti = createJiti(import.meta.url, { alias: { "@": raiz } });
const { PORTALES, padXY, padEn } = await jiti.import("@/lib/game/duelos/lobby-mapa");
const { NIVELES, nivelPvp, puntosPvp } = await jiti.import("@/lib/game/duelos/pase-pvp");

test("pararse en una plataforma la detecta y salir la libera", () => {
  for (const p of PORTALES) for (const lado of [0, 1]) {
    const c = padXY(p, lado);
    assert.deepEqual(padEn(c.x, c.y), { modo: p.modo, lado });
    assert.equal(padEn(c.x, c.y + 60), null);
  }
});

test("Pase PvP: niveles crecientes, recompensas únicas y propias", () => {
  assert.equal(NIVELES.length, 20);
  for (let i = 1; i < NIVELES.length; i++) assert.ok(NIVELES[i].puntos > NIVELES[i - 1].puntos);
  const ids = NIVELES.filter((n) => n.pieza).map((n) => n.pieza.offerId);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(nivelPvp(0), 0);
  assert.equal(nivelPvp(puntosPvp(10, 0, 0)), 3);
});
