import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { PlayerBody } from "../lib/nemesis/three/player.ts";
import { ANCHORS, BOARD, HALF, TABLE } from "../lib/nemesis/room-layout.ts";
import { sampleVisemes, unitsAtChar, visemeTrack } from "../lib/nemesis/lipsync.ts";
import { SpeechEngine, pickVoice } from "../lib/nemesis/speech.ts";

const run = (p, input, seconds, dt = 1 / 60) => { for (let t = 0; t < seconds; t += dt) p.update(dt, { forward: 0, strafe: 0, run: false, jump: false, ...input }); };

test("primera persona: caminar hacia la mesa se detiene en su borde y nunca la atraviesa", () => {
  const p = new PlayerBody();
  p.x = 0;
  run(p, { forward: 1 }, 6);
  assert.ok(p.z > TABLE.centerZ + TABLE.depth / 2 + 0.2, `z=${p.z}`);
  assert.ok(p.z < TABLE.centerZ + TABLE.depth / 2 + 0.6);
});

test("primera persona: mismas teclas y mismo tiempo dan la misma distancia a 30 y a 144 fps", () => {
  const a = new PlayerBody(); const b = new PlayerBody();
  for (const p of [a, b]) { p.x = 4; p.z = 4.6; }
  run(a, { forward: 1 }, 1, 1 / 30); run(b, { forward: 1 }, 1, 1 / 144);
  assert.ok(Math.abs(a.z - b.z) < 0.14, `${a.z} ${b.z}`);
});

test("primera persona: salta, vuelve al suelo, no sale de la sala y la cámara no da la vuelta", () => {
  const p = new PlayerBody();
  p.update(1 / 60, { forward: 0, strafe: 0, run: false, jump: true });
  run(p, {}, 0.2); assert.ok(p.y > 0.2);
  run(p, {}, 1); assert.equal(p.y, 0);
  p.look(0, -99999, 1); assert.ok(p.pitch <= 1.25);
  p.yaw = Math.PI; p.pitch = 0; run(p, { forward: 1, run: true }, 8); assert.ok(p.z < HALF.z);
});

test("Nemesis explica al lado del tablero, sin taparlo", () => {
  assert.ok(Math.abs(ANCHORS["board-front"].x) > BOARD.width / 2 - 0.8);
});

test("labios: cada sonido tiene su visema, las pausas cierran la boca y no hay azar", () => {
  const t = visemeTrack("Mamá, ¿por qué?");
  assert.deepEqual(sampleVisemes(t, unitsAtChar(t, 0) + 0.3), sampleVisemes(t, unitsAtChar(t, 0) + 0.3));
  assert.ok(sampleVisemes(t, unitsAtChar(t, 0) + 0.35).viseme_PP > 0.8, "la M cierra los labios");
  assert.ok(sampleVisemes(t, unitsAtChar(t, 3) + 0.8).viseme_aa > 0.8, "la A los abre");
  const pause = sampleVisemes(t, unitsAtChar(t, 4) + 1.2);
  assert.ok(Object.values(pause).every((v) => v < 0.05), "en la coma se calla");
  assert.ok(visemeTrack("chico guerra queso").spans.some((s) => s.v === "viseme_CH"));
});

test("voz: elige español, prefiere Latinoamérica y funciona sin ninguna voz instalada", () => {
  assert.equal(pickVoice([{ lang: "en-US", name: "x" }]), -1);
  assert.equal(pickVoice([{ lang: "es-ES", name: "Jorge" }, { lang: "es-MX", name: "Paulina" }]), 1);
  const engine = new SpeechEngine("voice", null);
  let end = 0; let last = 0; const mouth = {};
  engine.speak("No soy el asistente que esperabas.", { rate: 1, pitch: 1, volume: 1, onProgress: (p) => { assert.ok(p >= last); last = p; }, onEnd: () => { end += 1; } });
  let opened = 0;
  for (let i = 0; i < 600 && !end; i += 1) { engine.update(1 / 60, mouth); if ((mouth.viseme_aa ?? 0) > 0.5) opened += 1; }
  assert.equal(end, 1); assert.equal(last, 1); assert.ok(opened > 5);
});

test("voz: en pausa no avanza y al cancelar no dispara el final", () => {
  const engine = new SpeechEngine("text", null);
  let end = 0; let p = 0;
  engine.speak("Una frase cualquiera para probar.", { rate: 1, pitch: 1, volume: 1, onProgress: (v) => { p = v; }, onEnd: () => { end += 1; } });
  engine.update(0.5, {}); const at = p; engine.pause(true);
  for (let i = 0; i < 300; i += 1) engine.update(0.1, {});
  assert.equal(p, at); engine.pause(false); engine.cancel(); engine.update(9, {}); assert.equal(end, 0);
});

test("el personaje empaquetado trae esqueleto, morphs faciales, visemas y las animaciones que el código usa", () => {
  const b = readFileSync("public/nemesis/character/nemesis.glb");
  const g = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString("utf8"));
  assert.ok(g.skins[0].joints.length >= 60);
  const names = new Set(g.meshes.flatMap((m) => m.extras?.targetNames ?? []));
  for (const n of ["eyeBlinkLeft", "browDownLeft", "browInnerUp", "mouthFrownLeft", "jawOpen", "viseme_aa", "viseme_PP", "viseme_O", "eyeLookInLeft"]) assert.ok(names.has(n), n);
  const clips = new Set(g.animations.map((a) => a.name));
  const actor = readFileSync("lib/nemesis/three/actor.ts", "utf8");
  for (const [, clip] of actor.matchAll(/clip: "([a-z0-9-]+)"/g)) assert.ok(clips.has(clip), clip);
  for (const c of ["idle-subtle", "walk-formal", "tired-hunched"]) assert.ok(clips.has(c), c);
  assert.equal((g.images ?? []).length, 0, "las texturas van aparte: así no hay URLs blob: que fallen");
  assert.match(g.asset.copyright, /CC0/);
  assert.ok(statSync("public/nemesis/character/nemesis.glb").size < 4_500_000);
  for (const t of ["skin", "eye", "hair", "teeth"]) assert.ok(existsSync(`public/nemesis/character/${t}.webp`));
  const meta = JSON.parse(readFileSync("public/nemesis/character/clips.json", "utf8"));
  assert.ok(Math.abs(meta["walk-formal"].strideSpeed - Number(actor.match(/WALK_SPEED = ([\d.]+)/)[1])) < 0.03, "la velocidad es la medida en el clip: el pie no patina");
});
