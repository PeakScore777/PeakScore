import test from "node:test";
import assert from "node:assert/strict";
import { createJiti } from "jiti";
import path from "node:path";
import { fileURLToPath } from "node:url";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const jiti = createJiti(import.meta.url, { alias: { "@": raiz } });
const { PORTALES, padXY, padEn, ladoCompleto } = await jiti.import("@/lib/game/duelos/lobby-mapa");
const { NIVELES, nivelPvp, puntosPvp, estadoPremioPvp } = await jiti.import("@/lib/game/duelos/pase-pvp");

test("pararse en una plataforma la detecta y salir la libera", () => {
  for (const p of PORTALES) for (const lado of [0, 1]) {
    const c = padXY(p, lado);
    assert.deepEqual(padEn(c.x, c.y), { modo: p.modo, lado });
    assert.equal(padEn(c.x, c.y + 60), null);
  }
});

test("cada lado permanece rojo hasta completar sus propios cupos", () => {
  for (const portal of PORTALES) {
    assert.equal(ladoCompleto(0, portal.modo), false, `${portal.modo}v${portal.modo}: vacío no está completo`);
    if (portal.modo > 1) {
      assert.equal(ladoCompleto(portal.modo - 1, portal.modo), false, `${portal.modo}v${portal.modo}: un cupo libre sigue incompleto`);
    }
    assert.equal(ladoCompleto(portal.modo, portal.modo), true, `${portal.modo}v${portal.modo}: el equipo lleno está completo`);
  }

  // En un 2v2, completar la izquierda no vuelve verde a la derecha.
  assert.equal(ladoCompleto(2, 2), true);
  assert.equal(ladoCompleto(1, 2), false);
});

test("Pase PvP: niveles crecientes, recompensas únicas y propias", () => {
  assert.equal(NIVELES.length, 20);
  for (let i = 1; i < NIVELES.length; i++) assert.ok(NIVELES[i].puntos > NIVELES[i - 1].puntos);
  const ids = NIVELES.filter((n) => n.pieza).map((n) => n.pieza.offerId);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(nivelPvp(0), 0);
  assert.equal(nivelPvp(puntosPvp(10, 0, 0)), 3);

  const primerPremio = NIVELES[0];
  assert.equal(estadoPremioPvp(primerPremio, primerPremio.puntos - 1, false), "bloqueada");
  assert.equal(estadoPremioPvp(primerPremio, primerPremio.puntos, false), "obtener");
  assert.equal(estadoPremioPvp(primerPremio, primerPremio.puntos + 20, true), "obtenida");
});
