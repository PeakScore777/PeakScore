import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createJiti } from "jiti";

const jiti = createJiti(import.meta.url, { alias: { "@": new URL("..", import.meta.url).pathname } });
const { anchoCiudad, zoomParaCiudad, contenidoCiudad, dibujaCiudad, PROPORCION_REINO, ZMAX_MAPA, ANCHO_MIN_CIUDAD } = await jiti.import("../lib/game/clanes/mundo/escala.ts");
const { radioBase } = await jiti.import("../lib/game/clanes/mundo/territorio.ts");

test("la ciudad crece con el nivel y siempre cabe dentro de su territorio (no se pisa con la del vecino)", () => {
  let antes = 0;
  for (let nivel = 1; nivel <= 40; nivel++) {
    const w = anchoCiudad(nivel);
    assert.ok(w > antes, `el nivel ${nivel} debe ser más ancho que el anterior`);
    assert.ok(w < 2 * radioBase(nivel), "la ciudad no puede salirse del diámetro de su territorio");
    assert.ok(w * PROPORCION_REINO < 2 * radioBase(nivel));
    antes = w;
  }
  assert.equal(anchoCiudad(0), anchoCiudad(1), "un clan sin nivel usa el territorio mínimo");
  assert.equal(anchoCiudad(999), anchoCiudad(40));
  assert.ok(anchoCiudad(1) > 80, "ya no es una miniatura de 50 m");
});

test("«Mi clan» encuadra la ciudad completa y grande en PC, tablet y móvil", () => {
  for (const [vw, vh] of [[1920, 1040], [1366, 700], [820, 1100], [390, 760]]) {
    for (const nivel of [1, 13, 40]) {
      const ancho = anchoCiudad(nivel);
      const z = zoomParaCiudad(ancho, vw, vh, 0.9, contenidoCiudad(nivel));
      const w = ancho * z * contenidoCiudad(nivel), h = w * PROPORCION_REINO;
      assert.ok(w <= vw && h <= vh * 0.74 + 0.5, `entra completa en ${vw}x${vh} nivel ${nivel}`);
      assert.ok(w >= vw * 0.6 || h >= vh * 0.6 || z === ZMAX_MAPA, `ocupa buena parte de la pantalla en ${vw}x${vh} nivel ${nivel} (${Math.round(w)}x${Math.round(h)})`);
      assert.ok(z <= ZMAX_MAPA);
      assert.ok(dibujaCiudad(ancho, z), "con ese zoom se dibuja la ciudad, no un banderín");
    }
  }
});

test("de lejos es un banderín y al acercarse la ciudad aparece y crece de forma continua", () => {
  const ancho = anchoCiudad(20);
  assert.equal(dibujaCiudad(ancho, 0.05), false);
  assert.equal(dibujaCiudad(ancho, ANCHO_MIN_CIUDAD / ancho + 1e-6), true);
  let previo = 0;
  for (let z = 0.2; z <= 4; z += 0.2) { const w = ancho * z; assert.ok(w > previo); previo = w; }
});

test("el mapa usa un solo escalado para dibujar, seleccionar y encuadrar", () => {
  const src = readFileSync(new URL("../components/game/clanes/MundoClanes.tsx", import.meta.url), "utf8");
  assert.match(src, /const ancho = \(f: \{ etapa: number; nivel: number \}\) => anchoCiudad\(f\.nivel\)/);
  assert.match(src, /dibujaCiudad\(ancho\(f\), z\)/, "decisión de dibujo");
  assert.match(src, /Math\.abs\(w\.x - f\.px\) < wpx \* 0\.5 && Math\.abs\(w\.y - f\.py\) < wpx \* \(ALTO_REINO \/ ANCHO_REINO\) \* 0\.55/, "la selección usa la misma huella que el dibujo");
  assert.match(src, /zoomParaCiudad\(ancho\(f\)/, "botón Mi clan");
  assert.match(src, /zoomParaCiudad\(ancho\(mine\)/, "encuadre inicial");
  assert.match(src, /dibujarEscenaReino\(g, assetsRef\.current, viva\.datos, t/, "de cerca se dibuja en vivo, sin pixelado borroso");
  assert.ok(src.indexOf("escenasRef.current.get(it.f.id)") < src.indexOf("const todos: { t: TipoEdificio"), "la ciudad se pinta antes que los edificios colocados");
});
