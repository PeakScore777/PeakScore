import test from "node:test";
import assert from "node:assert/strict";
import { ANCHORS, BOARD, COLLIDERS, PLAYER, ROOM, TABLE, blocked, boardToWorld, moveWithCollisions, planPath } from "../lib/nemesis/room-layout.ts";
import { QUALITY_PROFILES, QualityGovernor, chooseTier, classifyDevice } from "../lib/nemesis/quality.ts";

test("la mesa central proyecta a 1.40 m y el tablero queda dentro de la pared", () => {
  assert.equal(TABLE.topY, 1.4);
  assert.ok(BOARD.centerY + BOARD.height / 2 < ROOM.height);
  assert.ok(Math.abs(BOARD.centerX) + BOARD.width / 2 < ROOM.width / 2);
});

test("el jugador y los puntos de Nemesis en el suelo nunca nacen dentro de un mueble", () => {
  assert.equal(blocked(PLAYER.start.x, PLAYER.start.z, PLAYER.radius), false);
  for (const [id, a] of Object.entries(ANCHORS)) {
    if (id === "table-top") continue;
    assert.equal(blocked(a.x, a.z, 0.3), false, id);
  }
});

test("la mesa bloquea el paso, las paredes también y se desliza en vez de atravesar", () => {
  assert.equal(blocked(TABLE.centerX, TABLE.centerZ, PLAYER.radius), true);
  const hit = moveWithCollisions({ x: 0, z: 2.4 }, 0, -3, PLAYER.radius);
  assert.ok(hit.hit && hit.z > TABLE.centerZ + TABLE.depth / 2, "se detiene en el borde de la mesa");
  const edge = TABLE.centerZ + TABLE.depth / 2 + PLAYER.radius + 0.02;
  const slide = moveWithCollisions({ x: 0, z: edge }, 0.5, -0.3, PLAYER.radius);
  assert.ok(slide.x > 0.3 && slide.z >= edge - 0.01, "choca de frente con la mesa pero conserva el movimiento paralelo");
  const wall = moveWithCollisions({ x: 0, z: 5.9 }, 0, 40, PLAYER.radius);
  assert.ok(wall.z < ROOM.depth / 2);
  // un fotograma enorme no atraviesa una caja delgada
  const huge = moveWithCollisions({ x: -2, z: 2 }, 6, -6, PLAYER.radius);
  assert.equal(blocked(huge.x, huge.z, PLAYER.radius), false);
});

test("ningún collider se sale de la sala ni se solapa con el punto de partida", () => {
  for (const c of COLLIDERS) {
    assert.ok(c.minX >= -ROOM.width / 2 - 0.01 && c.maxX <= ROOM.width / 2 + 0.01, c.id);
    assert.ok(c.minZ >= -ROOM.depth / 2 - 0.01 && c.maxZ <= ROOM.depth / 2 + 0.01, c.id);
  }
});

test("la ruta de Nemesis rodea la mesa y todos sus tramos están libres", () => {
  const from = ANCHORS["table-side"];
  const to = ANCHORS["board-front"];
  const path = planPath(from, to, 0.3);
  let prev = { x: from.x, z: from.z };
  for (const p of path) {
    for (let i = 0; i <= 20; i += 1) assert.equal(blocked(prev.x + (p.x - prev.x) * (i / 20), prev.z + (p.z - prev.z) * (i / 20), 0.3), false);
    prev = p;
  }
  assert.deepEqual(path[path.length - 1], { x: to.x, z: to.z });
  const across = planPath({ x: 0, z: 2 }, { x: 0, z: -4 }, 0.3);
  assert.ok(across.length >= 2, "cruzando la mesa necesita un desvío");
});

test("las coordenadas del tablero se convierten al mundo sobre la pared", () => {
  const c = boardToWorld(800, 313);
  assert.ok(Math.abs(c.x) < 0.01 && Math.abs(c.y - BOARD.centerY) < 0.01);
  assert.ok(boardToWorld(0, 0).x < 0 && boardToWorld(0, 0).y > BOARD.centerY);
});

test("la calidad escala por dispositivo y un gobernador baja si no llega a los fps", () => {
  const phone = { cores: 4, memoryGb: 4, coarsePointer: true, saveData: false, width: 390, height: 844, dpr: 3 };
  assert.equal(classifyDevice(phone), "phone");
  assert.equal(chooseTier(phone), "low");
  assert.equal(chooseTier({ cores: 16, memoryGb: 16, coarsePointer: false, saveData: false, width: 1920, height: 1080, dpr: 1 }), "ultra");
  assert.equal(chooseTier({ cores: 16, memoryGb: 16, coarsePointer: false, saveData: false, width: 1920, height: 1080, dpr: 1, gpu: "ANGLE SwiftShader" }), "low");
  assert.ok(QUALITY_PROFILES.low.maxPointLights < QUALITY_PROFILES.ultra.maxPointLights);
  const gov = new QualityGovernor("high");
  let changed = null;
  for (let i = 0; i < 200 && !changed; i += 1) changed = gov.record(40, 1000 + i * 40);
  assert.equal(changed, "medium");
  const hitch = new QualityGovernor("high");
  let out = null;
  for (let i = 0; i < 100; i += 1) out = hitch.record(i === 50 ? 300 : 16, 1000 + i * 16) ?? out;
  assert.equal(out, null, "un tirón aislado no baja la calidad");
});
