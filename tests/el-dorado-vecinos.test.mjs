// Habitantes de El Dorado: se mueven entre sus puestos de día, entran a su casa de noche y vuelven al amanecer.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { createJiti } from "jiti";

const jiti = createJiti(import.meta.url, { alias: { "@": new URL("..", import.meta.url).pathname } });
const { Vecinos, wrapDialogueText } = await jiti.import("../lib/game/world/vecinos.ts");
const real = JSON.parse(readFileSync(new URL("../public/game/el-dorado/manifest.json", import.meta.url), "utf8"));

test("manifiesto: 12 oficios con idle/walk en 4 direcciones, adornos y niebla con archivos presentes", () => {
  assert.equal(Object.keys(real.vecinos).length, 12);
  for (const r of Object.values(real.vecinos)) for (const a of ["idle", "walk"]) for (const d of ["down", "up", "left", "right"]) assert.ok(existsSync(new URL(`../public${r[a].dirs[d]}`, import.meta.url)));
  assert.ok(Object.keys(real.deco).length > 150);
  for (const d of Object.values(real.deco)) assert.ok(existsSync(new URL(`../public${d.image}`, import.meta.url)), d.image);
  assert.equal(Object.keys(real.niebla).length, 7);
});

const anim = (frames, fps) => ({ fw: 48, fh: 64, frames, fps, dirs: { down: "d", up: "u", left: "l", right: "r" } });
const manifest = { vecinos: Object.fromEntries(["farmer", "merchant", "blacksmith", "innkeeper", "fisherman", "guard", "child", "elder", "bard", "priestess", "villager"].map((r) => [r, { idle: anim(4, 6), walk: anim(6, 10) }])) };

function mundo(hour) {
  const w = { h: hour, blocked: () => false, hour: () => w.h, player: { x: -9999, y: -9999 } };
  return w;
}
const view = { x: 44 * 32, y: 60 * 32, w: 1e6, h: 1e6 };

test("de día van a sus puestos y se mueven con su velocidad de paseo", () => {
  const w = mundo(9);
  const v = new Vecinos(manifest, w);
  assert.ok(v.list.length >= 10);
  const a = v.list[0];
  const start = { x: a.x, y: a.y };
  let now = 0;
  for (let i = 0; i < 400; i++) { now += 50; v.update(50, now, view); }
  assert.ok(Math.hypot(a.x - start.x, a.y - start.y) > 10, "se movió a otro puesto");
  assert.ok(!a.hidden);
});

test("de noche entran a su casa (sin error) y al amanecer vuelven a salir", () => {
  const w = mundo(21.5);
  const v = new Vecinos(manifest, w);
  let now = 0;
  for (let i = 0; i < 4000; i++) { now += 50; v.update(50, now, view); }
  const dormidos = v.list.filter((x) => x.hidden && !x.of.noche);
  assert.ok(dormidos.length >= 6, `durmiendo: ${dormidos.length}`);
  w.h = 7;
  for (let i = 0; i < 20; i++) { now += 50; v.update(50, now, view); }
  assert.equal(v.list.filter((x) => x.hidden && !x.of.noche).length, 0);
});

test("lejos de la cámara se congelan (no gastan CPU)", () => {
  const w = mundo(9);
  const v = new Vecinos(manifest, w);
  const a = v.list[0];
  const start = { x: a.x, y: a.y };
  for (let i = 0; i < 200; i++) v.update(50, i * 50, { x: -1e7, y: -1e7, w: 10, h: 10 });
  assert.deepEqual({ x: a.x, y: a.y }, start);
});

test("mapa: los adornos no tapan caminos, NPC principales ni puertas; las casas nuevas bloquean su base", async () => {
  const { buildWorld, isSolid, terrainAt, T, decoPie } = await jiti.import("../lib/game/world/map.ts");
  const m = buildWorld();
  const decos = m.objects.filter((o) => o.kind === "deco");
  assert.ok(decos.length > 100);
  for (const n of m.npcs) assert.ok(!isSolid(m, n.x, n.y), `NPC ${n.id} quedó dentro de algo`);
  for (const p of m.pois.filter((p) => p.kind === "casa")) assert.ok(!isSolid(m, p.x, p.y + 6), `puerta de ${p.id} bloqueada`);
  for (const o of decos.filter((o) => decoPie(o.ref))) {
    const t = terrainAt(m, o.x, o.y - 4);
    assert.ok(t !== T.PATH && t !== T.BRIDGE_H && t !== T.BRIDGE_V, `${o.ref} sobre el camino`);
    assert.ok(isSolid(m, o.x, o.y - 4), `${o.ref} no bloquea su base`);
  }
});


test("los habitantes nuevos usan A* para rodear obstáculos y nunca saltan al destino", () => {
  const w = mundo(9);
  const v = new Vecinos(manifest, w);
  const a = v.list[0];
  for (const other of v.list.slice(1)) other.hidden = true;
  const start = { x: a.x, y: a.y };
  let routeCalls = 0;
  w.blocked = (x, y) => x > start.x + 2 && x < start.x + 70 && Math.abs(y - start.y) < 7;
  w.findPath = (from, goal) => {
    routeCalls++;
    return [{ x: from.x, y: from.y + 32 }, { x: goal.x, y: from.y + 32 }];
  };
  a.target = { x: start.x + 100, y: start.y, dir: "right" };
  for (let i = 0; i < 12; i++) v.update(50, 5000 + i * 50, view);
  assert.ok(routeCalls > 0, "solicitó una ruta alternativa");
  assert.ok(a.x < start.x + 24, "no atravesó el obstáculo ni se teletransportó");
  assert.equal(w.blocked(a.x, a.y), false, "permanece en una celda transitable");
});


test("los diálogos se ajustan por ancho real y conservan el texto completo", () => {
  const text = "El río está tranquilo; hoy puede ser un buen día de pesca.";
  const lines = wrapDialogueText(text, 170, (value) => value.length * 7);
  assert.ok(lines.length >= 2, "el texto se divide en varias líneas");
  assert.equal(lines.join(" "), text, "no se pierde ninguna palabra ni puntuación");
  assert.ok(lines.every((line) => line.length * 7 <= 170), "ninguna línea supera el ancho permitido");
});

test("las cajas de diálogo se dibujan en el canvas final y no comprimen las letras", () => {
  const engine = readFileSync(new URL("../lib/game/world/engine.ts", import.meta.url), "utf8");
  const vecinos = readFileSync(new URL("../lib/game/world/vecinos.ts", import.meta.url), "utf8");
  assert.match(engine, /this\.vecinos\.drawLabels\(g, ve, x, y, this\.font\)/);
  assert.doesNotMatch(engine, /drawLabels\(v, ve\)/);
  assert.match(vecinos, /g\.fillText\(line, x \+ 12, y \+ 42 \+ index \* lineHeight\)/);
  assert.match(vecinos, /wrapDialogueText\(v\.bubble\.text, maxWidth - 30/);
});
