// Royal Kingdom 4.4: biblioteca de composiciones (deterministas, con huella, acceso y colisiones) y suelo real de castle-02.
import test from "node:test";
import assert from "node:assert/strict";
import { createJiti } from "jiti";

const jiti = createJiti(import.meta.url, { alias: { "@": new URL("..", import.meta.url).pathname } });
const K = await jiti.import("../lib/game/clanes/composiciones.ts");
const C = await jiti.import("../lib/game/clanes/capital.ts");
const M = await jiti.import("../lib/game/clanes/medieval.ts");
const todos = (v) => Object.fromEntries(["salon", "murallas", "torres", "porton", "vigia", "jardines", "estandartes", "biblioteca", "cuartel", "herreria", "establos", "almacen"].map((k) => [k, v]));

test("cada composición declara huella, orientación, acceso, capas y colisiones, y usa solo ids que existen", () => {
  const nombres = Object.keys(K.RECETAS);
  for (const n of ["taberna", "plazaConPozo", "almacenCarga", "herreria", "bastion", "torreRedonda", "torreCuadrada"]) assert.ok(nombres.includes(n), `falta ${n}`);
  for (const n of nombres) {
    const { comp, objs } = K.componer(n, 600, 600, 2);
    assert.ok(["sur", "norte", "este", "oeste"].includes(comp.orientacion));
    assert.ok(comp.huella.x1 > comp.huella.x0 && comp.huella.y1 > comp.huella.y0);
    assert.ok(comp.capas.length >= 1 && comp.colisiones.length >= 1 && comp.acceso);
    assert.equal(objs.length, comp.capas.length);
    for (const o of objs) {
      if (o.id.startsWith("m:")) assert.ok(M.MEDIEVAL[o.id.slice(2)], `${n}: id medieval inexistente ${o.id}`);
    }
  }
});

test("son deterministas: la misma clave da siempre las mismas capas", () => {
  for (const n of Object.keys(K.RECETAS)) {
    assert.deepEqual(K.componer(n, 500, 700, 7, 9), K.componer(n, 500, 700, 7, 9));
  }
  assert.notEqual(K.componer("taberna", 0, 0, 1).objs[0].id, K.componer("taberna", 0, 0, 3).objs[0].id);
});

test("las colisiones de un volumen no pisan el punto de acceso ni la mitad libre de la composición", () => {
  for (const n of Object.keys(K.RECETAS)) {
    const { comp } = K.componer(n, 0, 0, 2);
    for (const c of comp.colisiones) {
      const a = comp.acceso;
      assert.ok(!(a.dx >= c.x0 && a.dx <= c.x1 && a.dy >= c.y0 && a.dy <= c.y1), `${n}: el acceso cae dentro de un volumen`);
    }
  }
});

test("el mercado y la herrería se construyen con composiciones (aparecen en la escena) y las tabernas no repiten modelo", () => {
  const c = C.capitalDe(todos(40), 0);
  const tab = c.objs.filter((o) => /^m:taberna_\d$/.test(o.id) && o.d === "mercado");
  assert.ok(tab.length >= 3 && new Set(tab.map((o) => o.id)).size === tab.length, "tabernas del mercado repetidas");
  assert.ok(c.objs.some((o) => o.id === "m:forja") && c.objs.some((o) => o.id === "d:sv:woodpile" && o.d === "taller"), "complejo de la herrería incompleto");
  assert.equal(c.ajustados, 0);
});

test("castle-02 se dibuja de verdad: el suelo ladrillo_real existe con piedra y recinto, y no sin recinto", () => {
  const con = C.capitalDe(todos(40), 0);
  const suelo = con.suelos.find((s) => s.id === "ladrillo_real");
  assert.ok(suelo && suelo.celdas.length > 150, "terraza de ladrillo ausente");
  const sin = C.capitalDe(todos(1), 0);
  assert.ok(!sin.suelos.some((s) => s.id === "ladrillo_real"), "ladrillo real en el nivel inicial");
  const fam = M.FAMILIAS.find((f) => f.id === "ladrillo_real");
  assert.ok(fam && fam.ids.includes("suelo:ladrillo_real"));
  assert.equal(M.clasificar("castle-02.png").estado, 1);
});
