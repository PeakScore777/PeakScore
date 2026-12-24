import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { createJiti } from "jiti";
import sharp from "sharp";

const jiti = createJiti(import.meta.url, { alias: { "@": new URL("..", import.meta.url).pathname } });
const { CATALOGO, CATEGORIAS, huellaGirada, PIEZA_POR_ID, SIN_ARTE } = await jiti.import("../lib/game/clanes/constructor/catalogo.ts");
const pub = (s) => new URL("../public" + s, import.meta.url);

test("cada pieza tiene id único, categoría válida, su PNG publicado y las medidas reales del archivo", async () => {
  assert.equal(new Set(CATALOGO.map((p) => p.id)).size, CATALOGO.length);
  const cats = new Set(CATEGORIAS.map((c) => c.id));
  for (const p of CATALOGO) {
    assert.ok(cats.has(p.categoria), p.id);
    assert.ok(existsSync(pub(p.sprite)), "falta " + p.sprite);
    const m = await sharp(pub(p.sprite).pathname).metadata();
    assert.equal(m.width, p.pxW, p.id + " ancho");
    assert.equal(m.height, p.pxH, p.id + " alto");
    assert.ok(p.frameW * p.frames <= p.pxW && p.frameH <= p.pxH, p.id + " marcos");
    assert.ok(p.huella[0] >= 1 && p.huella[1] >= 1);
    assert.ok(Number.isInteger(p.honor) && p.honor > 0);
  }
});

test("hay piezas en las cuatro categorías y ningún sprite se repite entre piezas distintas", () => {
  for (const c of CATEGORIAS) assert.ok(CATALOGO.some((p) => p.categoria === c.id), c.id);
  const fuentes = CATALOGO.map((p) => p.fuente);
  assert.equal(new Set(fuentes).size, fuentes.length, "dos piezas usan el mismo PNG");
});

test("el coste crece con el tamaño, el material y la función: una torre alta cuesta más que una baja y mucho más que un adorno", () => {
  const h = (id) => PIEZA_POR_ID.get(id).honor;
  assert.ok(h("torre_round_baja") < h("torre_round_media") && h("torre_round_media") < h("torre_round_alta") && h("torre_round_alta") < h("torre_round_alta_tejado"));
  assert.ok(h("muro_empalizada") < h("muro_piedra_clara") && h("muro_piedra_clara") < h("muro_piedra_oscura"));
  assert.ok(h("casa_guardia") > h("porton_empalizada"));
  const deco = CATALOGO.filter((p) => p.categoria === "decoracion");
  const ordenadas = deco.map((p) => p.honor).sort((a, b) => a - b);
  assert.ok(ordenadas[Math.floor(ordenadas.length / 2)] * 5 < h("torre_round_baja"), "una decoración típica no debe costar como una torre");
  assert.ok(Math.max(...ordenadas) < h("torre_round_baja"), "ni la decoración más grande iguala a la torre más barata");
  for (const p of CATALOGO.filter((p) => p.categoria === "torres")) assert.ok(p.honor / (p.huella[0] * p.huella[1]) > 50);
  for (const p of deco) assert.ok(p.honor <= 600);
});

test("los muros auto-conectables son hojas de 47 piezas de 8×6 celdas de 16 px (una por fotograma)", () => {
  for (const p of CATALOGO.filter((p) => p.tipo === "autotile")) {
    assert.equal(p.pxW, 128); assert.equal(p.pxH, 96 * p.frames);
    assert.deepEqual(p.huella, [1, 1]);
  }
});

test("girar 90° intercambia ancho y alto, y 180° los deja igual", () => {
  const casa = PIEZA_POR_ID.get("casa_guardia");
  assert.deepEqual(huellaGirada(casa, 0), [5, 3]);
  assert.deepEqual(huellaGirada(casa, 1), [3, 5]);
  assert.deepEqual(huellaGirada(casa, 2), [5, 3]);
});

test("lo que el pack no trae queda declarado como sin arte, no sustituido", () => {
  assert.ok(SIN_ARTE.length >= 5);
  for (const s of SIN_ARTE) assert.ok(s.pieza && s.motivo);
});
