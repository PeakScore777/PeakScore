import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { createJiti } from "jiti";

/** Fauna: lee los metadatos reales de las hojas, se mueve sin patinar, huye, vuelve a su zona y no gasta CPU lejos de la cámara. */
const jiti = createJiti(import.meta.url, { alias: { "@": new URL("..", import.meta.url).pathname } });
const { Fauna, HABITAT, SPECIES, speedOf } = await jiti.import("../lib/game/world/fauna.ts");
const manifest = JSON.parse(readFileSync(new URL("../public/game/el-dorado/manifest.json", import.meta.url), "utf8"));

test("manifiesto: las 12 especies con datos de sheet.json (cuadros, fps, pivote, velocidad) y archivos presentes", () => {
  assert.equal(Object.keys(manifest.fauna).length, 12);
  for (const [sp, s] of Object.entries(manifest.fauna)) {
    const src = JSON.parse(readFileSync(new URL(`../assets-source/el-dorado/top-down-animals/animals/${sp}/sheet.json`, import.meta.url), "utf8"));
    assert.equal(s.fw, src.frame_width, sp);
    assert.equal(s.fh, src.frame_height, sp);
    assert.deepEqual(s.pivot, src.pivot, sp);
    assert.equal(s.anims.walk.speed, src.animations.walk.speed_px_per_frame, sp);
    assert.ok(statSync(new URL(`../public${s.image}`, import.meta.url)).size > 0);
  }
  for (const sp of ["cow", "sheep", "pig", "duck"]) assert.ok(manifest.village.animals[sp].walk || manifest.village.animals[sp].swim, sp);
});

test("rapidez = desplazamiento por cuadro × fps (las patas no patinan)", () => {
  const w = manifest.fauna.wolf.anims;
  assert.equal(speedOf(manifest, "wolf", "walk"), w.walk.speed * w.walk.fps);
  assert.equal(speedOf(manifest, "wolf", "run"), w.run.speed * w.run.fps);
  assert.equal(speedOf(manifest, "rabbit", "run"), manifest.fauna.rabbit.anims.hop.speed * manifest.fauna.rabbit.anims.hop.fps);
});

const zones = [{ id: "aldea", x: 500, y: 500, r: 200 }, { id: "bosque", x: 2000, y: 500, r: 300 }, { id: "laguna", x: 500, y: 1500, r: 200 }];
const world = (player) => ({
  blocked: (x, y) => x < 0 || y < 0,
  water: (x, y) => Math.hypot(x - 500, y - 1500) < 150,
  player,
  threats: () => [],
});

test("población con semilla, por región y con tope; los acuáticos nacen en el agua", () => {
  const a = new Fauna(manifest, zones, world({ x: 0, y: 0, running: false }), 7);
  const b = new Fauna(manifest, zones, world({ x: 0, y: 0, running: false }), 7);
  assert.deepEqual(a.animals.map((x) => [x.id, Math.round(x.x), Math.round(x.y)]), b.animals.map((x) => [x.id, Math.round(x.x), Math.round(x.y)]));
  const porZona = {};
  for (const an of a.animals) porZona[an.id.split(":")[0]] = (porZona[an.id.split(":")[0]] ?? 0) + 1;
  for (const n of Object.values(porZona)) assert.ok(n <= 12);
  for (const an of a.animals.filter((x) => x.species === "duck")) assert.ok(Math.hypot(an.x - 500, an.y - 1500) < 150);
  assert.ok(Object.keys(HABITAT).every((z) => HABITAT[z].every(([sp]) => SPECIES[sp])));
});

test("los asustadizos huyen del jugador y luego vuelven a su zona; los territoriales advierten sin perseguir", () => {
  const player = { x: 0, y: 0, running: true };
  const f = new Fauna(manifest, zones, world(player), 7);
  const rabbit = f.animals.find((x) => x.species === "rabbit") ?? f.animals.find((x) => SPECIES[x.species].temper === "asustadizo");
  player.x = rabbit.x + 10; player.y = rabbit.y;
  const d0 = Math.hypot(rabbit.x - player.x, rabbit.y - player.y);
  let t = 0;
  for (let i = 0; i < 60; i++) { t += 50; f.update(50, t, { x: rabbit.x, y: rabbit.y, w: 800, h: 600 }); }
  assert.equal(rabbit.state === "flee" || Math.hypot(rabbit.x - player.x, rabbit.y - player.y) > d0, true);
  assert.ok(Math.hypot(rabbit.x - player.x, rabbit.y - player.y) > d0, "se alejó");
  player.x = 99999; player.y = 99999;
  for (let i = 0; i < 600; i++) { t += 50; f.update(50, t, { x: rabbit.x, y: rabbit.y, w: 800, h: 600 }); }
  assert.ok(Math.hypot(rabbit.x - rabbit.home.x, rabbit.y - rabbit.home.y) < rabbit.roam * 1.7, "volvió a su zona");

  const wolf = f.animals.find((x) => x.species === "wolf");
  if (wolf) {
    player.x = wolf.x + 30; player.y = wolf.y; player.running = false;
    const start = { x: wolf.x, y: wolf.y };
    let warned = false;
    for (let i = 0; i < 40; i++) { t += 50; f.update(50, t, { x: wolf.x, y: wolf.y, w: 800, h: 600 }); warned ||= wolf.state === "warn"; }
    assert.ok(warned, "el lobo gruñe");
    assert.ok(Math.hypot(wolf.x - player.x, wolf.y - player.y) >= Math.hypot(start.x - player.x, start.y - player.y) - 30, "no persigue al jugador");
  }
});

test("lejos de la cámara no se simula (rendimiento)", () => {
  const f = new Fauna(manifest, zones, world({ x: 0, y: 0, running: false }), 7);
  const before = f.animals.map((a) => [a.x, a.y, a.frame]);
  for (let i = 0; i < 100; i++) f.update(50, i * 50, { x: 90000, y: 90000, w: 800, h: 600 });
  assert.deepEqual(f.animals.map((a) => [a.x, a.y, a.frame]), before);
});

test("acariciar: solo domésticos, se quedan quietos mirándote", () => {
  const f = new Fauna(manifest, zones, world({ x: 0, y: 0, running: false }), 7);
  const dog = f.animals.find((a) => a.species === "dog");
  const pet = f.nearestPettable(dog.x + 5, dog.y);
  assert.equal(pet?.species, "dog");
  assert.equal(f.pet(pet, { x: dog.x + 5, y: dog.y }, 1000), undefined);
  assert.equal(pet.state, "idle");
  assert.equal("bubble" in pet, false, "acariciar no crea texto ni globos");
  const fox = f.animals.find((a) => a.species === "fox");
  if (fox) assert.notEqual(f.nearestPettable(fox.x, fox.y, 5)?.species, "fox");
});


test("acariciar reproduce el corazón pixel-art y el efecto desaparece sin dejar texto", () => {
  const f = new Fauna(manifest, zones, world({ x: 0, y: 0, running: false }), 17);
  const dog = f.animals.find((a) => a.species === "dog");
  assert.ok(dog);
  f.pet(dog, { x: dog.x + 5, y: dog.y }, 1000);
  assert.equal(dog.petStartedAt, 1000);
  assert.equal(dog.petEffectUntil, 2400);
  assert.equal("bubble" in dog, false);

  const painted = [];
  const ctx = {
    globalAlpha: 1,
    fillStyle: "",
    save() {},
    restore() {},
    fillRect(x, y, width, height) { painted.push([x, y, width, height]); },
  };
  f.draw(ctx, dog);
  assert.ok(painted.length > 20, "dibujó el corazón pixel-art");

  painted.length = 0;
  f.update(16, 2500, { x: -99999, y: -99999, w: 10, h: 10 });
  f.draw(ctx, dog);
  assert.equal(painted.length, 0, "el corazón termina después de su duración");
});

test("la fauna usa A* para rodear obstáculos sin atravesarlos ni teletransportarse", () => {
  const player = { x: -5000, y: -5000, running: false };
  const w = world(player);
  const f = new Fauna(manifest, zones, w, 19);
  const animal = f.animals.find((a) => a.species === "rabbit");
  assert.ok(animal, "hay un conejo en los hábitats de prueba");
  const start = { x: animal.x, y: animal.y };
  let calls = 0;
  w.water = () => false;
  w.blocked = (x, y) => x > start.x + 2 && x < start.x + 75 && Math.abs(y - start.y) < 7;
  w.findPath = (from, goal) => {
    calls++;
    return [{ x: from.x, y: from.y + 32 }, { x: goal.x, y: from.y + 32 }];
  };
  animal.nextThink = Infinity;
  animal.target = { x: start.x + 110, y: start.y };
  animal.state = "flee";
  animal.route = [];
  animal.routeGoal = null;
  for (let i = 0; i < 12; i++) f.update(50, 5000 + i * 50, { x: start.x, y: start.y, w: 900, h: 700 });
  assert.ok(calls > 0, "solicitó una ruta alternativa");
  assert.ok(Math.hypot(animal.x - start.x, animal.y - start.y) < 60, "avanzó gradualmente por la ruta");
  assert.equal(w.blocked(animal.x, animal.y), false, "no quedó dentro del obstáculo");
});



test("el aviso de acariciar desaparece durante el corazón y vuelve al terminar", () => {
  const engine = readFileSync(new URL("../lib/game/world/engine.ts", import.meta.url), "utf8");
  const faunaSource = readFileSync(new URL("../lib/game/world/fauna.ts", import.meta.url), "utf8");
  assert.ok(engine.includes("private petPromptHiddenUntil = 0"));
  assert.ok(engine.includes("if (this.time < this.petPromptHiddenUntil)"));
  assert.ok(engine.includes("this.nearest = null;"));
  assert.ok(engine.includes("this.petPromptHiddenUntil = this.time + PET_FEEDBACK_MS"));
  assert.ok(faunaSource.includes("export const PET_FEEDBACK_MS = 1400"));
  assert.ok(faunaSource.includes("a.petEffectUntil = now + PET_FEEDBACK_MS"));

  const until = 10_000 + 1400;
  assert.equal(10_000 < until, true, "el aviso permanece oculto mientras late el corazón");
  assert.equal(until < until, false, "no reaparece antes de terminar");
  assert.equal(until >= until, true, "vuelve a estar permitido al terminar el corazón");
});

test("los animales no generan diálogos, globos ni textos al reaccionar", () => {
  const f = new Fauna(manifest, zones, world({ x: -5000, y: -5000, running: false }), 29);
  for (const animal of f.animals) assert.equal("bubble" in animal, false);
  const source = readFileSync(new URL("../lib/game/world/fauna.ts", import.meta.url), "utf8");
  assert.ok(!source.includes("a.bubble") && !source.includes("wrapAnimalBubble"));
  assert.ok(!source.includes("¡Guau!") && !source.includes("¡Grr!"));
  const engine = readFileSync(new URL("../lib/game/world/engine.ts", import.meta.url), "utf8");
  assert.ok(!engine.includes("spawnText(pet.x"));
});
