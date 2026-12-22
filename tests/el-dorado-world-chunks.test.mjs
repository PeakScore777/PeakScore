import test from "node:test";
import assert from "node:assert/strict";
import { createJiti } from "jiti";

const jiti = createJiti(import.meta.url, {
  alias: { "@": new URL("..", import.meta.url).pathname },
});
const {
  buildWorld,
  buildWorldChunk,
  worldChunkSeed,
  worldRegionKey,
  parseWorldRegionKey,
  isSolid,
  TILE,
} = await jiti.import("../lib/game/world/map.ts");

const signature = (map) => ({
  seed: map.seed,
  objects: map.objects.map((o) => [o.id, o.kind, o.x, o.y, o.v, o.ref]),
  pois: map.pois.map((p) => [p.id, p.kind, p.x, p.y, p.ref]),
  spawns: map.spawns.map((s) => [s.id, s.x, s.y, s.levels, s.count]),
  zones: map.zones.map((z) => [z.id, z.x, z.y]),
});

test("el mundo original del chunk 0,0 conserva la semilla y la distribución histórica", () => {
  const legacy = buildWorld();
  const home = buildWorldChunk(0, 0);
  assert.equal(home.seed, 7719);
  assert.deepEqual(signature(home), signature(legacy));
});

test("cada coordenada genera siempre el mismo territorio, también al oeste y al norte", () => {
  const a = buildWorldChunk(-3, -12);
  const b = buildWorldChunk(-3, -12);
  const c = buildWorldChunk(-3, -11);
  assert.equal(a.seed, worldChunkSeed(-3, -12));
  assert.deepEqual(signature(a), signature(b));
  assert.notEqual(a.seed, c.seed);
  assert.notDeepEqual(a.objects.map((o) => o.id), c.objects.map((o) => o.id));
});

test("los chunks remotos no duplican NPC de historia ni portales de campaña", () => {
  const map = buildWorldChunk(30, -12);
  assert.equal(map.npcs.length, 0);
  assert.ok(map.pois.every((p) => p.kind !== "portal"));
  assert.ok(map.objects.every((o) => o.kind !== "portal"));
  assert.ok(map.spawns.length > 10);
  assert.ok(map.objects.some((o) => o.kind === "casa" || o.kind === "edificio"));
});

test("la dificultad de enemigos aumenta de forma determinista con la distancia", () => {
  const x = 30, y = -12;
  const seed = worldChunkSeed(x, y);
  const baseline = buildWorld(seed);
  const remote = buildWorldChunk(x, y);
  const shift = Math.min(32, Math.floor(Math.hypot(x, y) * 0.65));
  for (let i = 0; i < remote.spawns.length; i++) {
    assert.deepEqual(remote.spawns[i].levels, [
      Math.min(40, baseline.spawns[i].levels[0] + shift),
      Math.min(40, baseline.spawns[i].levels[1] + shift),
    ]);
  }
});

test("las cuatro salidas del territorio conectan con chunks vecinos sin muro invisible", () => {
  const map = buildWorldChunk(0, 0);
  const midX = (map.w * TILE) / 2;
  const midY = (map.h * TILE) / 2;
  assert.equal(isSolid(map, 8, midY), false, "borde oeste bloqueado");
  assert.equal(isSolid(map, map.w * TILE - 8, midY), false, "borde este bloqueado");
  assert.equal(isSolid(map, midX, 8), false, "borde norte bloqueado");
  assert.equal(isSolid(map, midX, map.h * TILE - 8), false, "borde sur bloqueado");
});

test("las claves de exploración conservan coordenadas positivas y negativas", () => {
  for (const [x, y, region] of [[0, 0, "aldea"], [9, 12, "puerto"], [-42, 17, "bosque"], [-1000000, 1000000, "paramo"]]) {
    const key = worldRegionKey(x, y, region);
    assert.deepEqual(parseWorldRegionKey(key), { chunkX: x, chunkY: y, region });
  }
  assert.equal(parseWorldRegionKey("w:1000001:0:aldea"), null);
  assert.equal(parseWorldRegionKey("w:1:2:../../profiles"), null);
}
