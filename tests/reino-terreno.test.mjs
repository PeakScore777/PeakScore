import test from "node:test";
import assert from "node:assert/strict";
import { createJiti } from "jiti";

const jiti = createJiti(import.meta.url, { alias: { "@": new URL("..", import.meta.url).pathname } });

test("sin terreno no se puede mejorar: aviso con X, reaparece al intentar y se reinicia al comprar", async () => {
  const { readFileSync } = await import("node:fs");
  const src = readFileSync(new URL("../components/game/clanes/ReinoMejoras.tsx", import.meta.url), "utf8");
  assert.match(src, /const sinTerreno = \(k: string\) => lotes < BARRIOS_MAX && niveles\[k\] >= topeTerreno/);
  // mejorar() corta antes de llamar a onMejorar y vuelve a mostrar el aviso
  assert.match(src, /if \(sinTerreno\(k\)\) \{ setCerradoCon\(null\); return; \}\s*\n\s*const antes/);
  assert.match(src, /aria-label="Cerrar aviso"/);
  assert.match(src, /const avisoCerrado = cerradoCon === lotes/);
});

test("cada parcela comprada abre niveles y casas nuevas; sin parcelas no hay anillo denso", async () => {
  const { capitalDe, limiteDetalles, DETALLES_BASE, DETALLES_POR_LOTE, BARRIOS_MAX } = await jiti.import("../lib/game/clanes/capital.ts");
  assert.equal(limiteDetalles(0), DETALLES_BASE);
  assert.equal(limiteDetalles(BARRIOS_MAX), 40);
  assert.equal(limiteDetalles(1) - limiteDetalles(0), DETALLES_POR_LOTE);
  const niv = Object.fromEntries(["murallas","torres","porton","vigia","salon","jardines","estandartes","biblioteca","cuartel","herreria","establos","almacen"].map((k) => [k, 40]));
  const a = capitalDe(niv, 0), b = capitalDe(niv, 3), c = capitalDe(niv, 6);
  // El plan urbano fija las manzanas dentro del casco; cada parcela amplía el límite de detalles (más piezas visibles) y la muralla.
  assert.ok(a.limite < b.limite && b.limite < c.limite, `${a.limite} < ${b.limite} < ${c.limite}`);
  assert.ok(a.objs.length < b.objs.length && b.objs.length < c.objs.length, `${a.objs.length} < ${b.objs.length} < ${c.objs.length}`);
  assert.ok(a.ocultas > b.ocultas && b.ocultas > c.ocultas, `ocultas ${a.ocultas} > ${b.ocultas} > ${c.ocultas}`);
  assert.ok(a.viviendas <= b.viviendas && b.viviendas <= c.viviendas);
  assert.ok(a.barrios < b.barrios && b.barrios < c.barrios);
});
