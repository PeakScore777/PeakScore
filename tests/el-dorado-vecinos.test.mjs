// Habitantes de El Dorado: se mueven entre sus puestos de día, entran a su casa de noche y vuelven al amanecer.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { createJiti } from "jiti";

const jiti = createJiti(import.meta.url, { alias: { "@": new URL("..", import.meta.url).pathname } });
const { Vecinos, OFICIOS } = await jiti.import("../lib/game/world/vecinos.ts");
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
  const w = {
    h: hour,
    blocked: () => false,
    hour: () => w.h,
    player: { x: -9999, y: -9999 },
    nearbyEnemies: [],
    alarms: [],
    threats: () => w.nearbyEnemies,
    alertFighters: (resident, enemyId) => {
      w.alarms.push({ x: resident.x, y: resident.y, enemyId, cooldownBeforeAlert: resident.alertCooldown ?? 0 });
      resident.alertCooldown = 999_999;
    },
  };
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




test("un enemigo cercano asusta a los habitantes, los hace correr y pedir ayuda", () => {
  const w = mundo(9);
  const v = new Vecinos(manifest, w);
  for (const other of v.list.slice(1)) other.hidden = true;
  const resident = v.list[0];
  resident.x = 500;
  resident.y = 500;
  resident.target = null;
  resident.moving = false;
  const start = { x: resident.x, y: resident.y };
  w.nearbyEnemies.push({ id: "lobo-cercano", x: 548, y: 500, state: "chase" });

  v.update(50, 1000, view);

  assert.ok(resident.fleeTarget, "elige un punto para escapar");
  assert.ok(resident.moving, "empieza a correr");
  assert.ok(resident.bubble, "grita de miedo o pide ayuda");
  assert.match(resident.bubble.text, /Auxilio|Guardias|Aléjate|Socorro/);
  assert.equal(w.alarms.length, 1, "avisa a los guardias cercanos");
  assert.equal(w.alarms[0].enemyId, "lobo-cercano");
  assert.equal(w.alarms[0].cooldownBeforeAlert, 0, "el grito llega a la lógica que alerta a los guardias");
  assert.ok(Math.hypot(resident.x - start.x, resident.y - start.y) > 4, "se desplaza con rapidez de huida");
});

test("los habitantes no huyen de enemigos muertos ni de criaturas lejanas", () => {
  const w = mundo(9);
  const v = new Vecinos(manifest, w);
  const resident = v.list[0];
  resident.x = 500;
  resident.y = 500;
  w.nearbyEnemies.push({ id: "lobo-lejano", x: 950, y: 500, state: "chase" });
  v.update(50, 1000, view);
  assert.equal(resident.fleeTarget, null);
  assert.equal(w.alarms.length, 0);

  w.nearbyEnemies = [{ id: "muerto", x: 510, y: 500, state: "dead" }];
  v.update(50, 1400, view);
  assert.equal(resident.fleeTarget, null);
  assert.equal(w.alarms.length, 0);
});

test("los 12 habitantes hablan espontáneamente al acercarte, sin abrir un menú", () => {
  assert.equal(OFICIOS.length, 12);
  for (const oficio of OFICIOS) {
    assert.ok(oficio.saludos.length >= 2, oficio.id);
    assert.ok(oficio.trabajo.length >= 2, oficio.id);
  }

  const w = mundo(9);
  const v = new Vecinos(manifest, w);
  assert.equal(v.list.length, 12);
  const habitante = v.list[0];
  w.player.x = habitante.x + 20;
  w.player.y = habitante.y;
  v.update(16, 1000, view);
  assert.ok(habitante.bubble, "aparece una frase espontánea al entrar en el radio");
  assert.ok(habitante.of.saludos.includes(habitante.bubble.text), "usa su saludo contextual");
  assert.ok(habitante.bubble.until > 1000);
  assert.equal(habitante.playerNearby, true);

  const firstLine = habitante.bubble.text;
  v.update(16, 1100, view);
  assert.equal(habitante.bubble.text, firstLine, "no repite la frase cada frame");
});


test("un habitante que espera el turno de saludo no pierde el saludo mientras el jugador sigue cerca", () => {
  const w = mundo(9);
  const v = new Vecinos(manifest, w);
  for (const other of v.list.slice(2)) other.hidden = true;
  const first = v.list[0];
  const second = v.list[1];
  first.x = 500; first.y = 500;
  second.x = 520; second.y = 500;
  w.player.x = 510; w.player.y = 500;
  v.update(16, 1000, view);
  assert.ok(first.bubble, "el primer habitante saluda");
  assert.equal(second.bubble, null, "el segundo respeta la pausa global");
  assert.equal(second.playerNearby, false, "no marca el saludo como consumido");

  v.update(16, 7000, view);
  assert.ok(second.bubble, "el segundo saluda cuando termina la pausa aunque el jugador siga cerca");
  assert.ok(second.of.saludos.includes(second.bubble.text));
});

test("los habitantes también comentan su oficio cuando el jugador está cerca", () => {
  const w = mundo(9);
  const v = new Vecinos(manifest, w);
  const habitante = v.list[0];
  w.player.x = habitante.x + 20;
  w.player.y = habitante.y;
  habitante.playerNearby = true;
  habitante.saludo = 60_000;
  habitante.proximoComentario = 0;
  habitante.bubble = null;
  habitante.moving = false;
  v.update(16, 5000, view);
  assert.ok(habitante.bubble);
  assert.ok(habitante.of.trabajo.includes(habitante.bubble.text));
});

test("los habitantes nuevos usan globos ambientales, no el panel de conversación por opciones", () => {
  const app = readFileSync(new URL("../components/game/JuegoApp.tsx", import.meta.url), "utf8");
  const engine = readFileSync(new URL("../lib/game/world/engine.ts", import.meta.url), "utf8");
  const residents = readFileSync(new URL("../lib/game/world/vecinos.ts", import.meta.url), "utf8");
  assert.ok(!app.includes("talkVecino"));
  assert.ok(!app.includes('t.type === "vecino"'));
  assert.ok(residents.includes("v.bubble = { text: pick(v.of.saludos)"));
  assert.ok(residents.includes("v.of.trabajo"));
  assert.ok(engine.includes('this.drawBubble(x, y, ve.bubble.text, "#e9d9a6")'));
});

test("acariciar un animal no queda bloqueado por un NPC más lejano", () => {
  const engine = readFileSync(new URL("../lib/game/world/engine.ts", import.meta.url), "utf8");
  assert.ok(engine.includes("const pet = this.fauna?.nearestPettable(p.x, p.y, 44) ?? null"));
  assert.ok(engine.includes("if (d < bestD) {"));
  assert.ok(engine.includes('if (best?.type === "animal" && this.fauna)'));
  assert.ok(engine.includes("this.fauna.pet(best.animal, p, this.time)"));
});

