import test from "node:test";
import assert from "node:assert/strict";
import { addXp, enemyStats, heroStats, newSave, planBatch, sanitizeSave, xpToNext } from "../lib/game/progression.mjs";
import { newProgress, rng } from "../lib/game/logic.mjs";
import { CONCEPTOS, APLICAR } from "../lib/game/server/zona-selva.mjs";

const index = { conceptos: CONCEPTOS.map((c) => ({ id: c.id, tema: c.tema })), aplicar: APLICAR.map((a) => ({ id: a.id, conceptos: a.conceptos })) };

test("subir de nivel acumula y no se pasa del tope", () => {
  const r = addXp({ level: 1, xp: 0 }, xpToNext(1) + xpToNext(2) + 5);
  assert.equal(r.level, 3);
  assert.equal(r.xp, 5);
  assert.equal(r.gained, 2);
  assert.equal(addXp({ level: 20, xp: 0 }, 1e9).level, 20);
});

test("enemigos y héroe escalan con el nivel", () => {
  const def = { hp: 90, atk: 14 };
  assert.ok(enemyStats(def, 5).hp > enemyStats(def, 1).hp);
  assert.ok(heroStats(5).maxHp > heroStats(1).maxHp);
});

test("planBatch: nuevos van como reconocer, nada repetido", () => {
  const b = planBatch(index, newProgress(), Date.now(), rng(3), { size: 10, nuevos: 4, aplicar: 2 });
  assert.equal(b.definir.length, 0);
  assert.equal(new Set(b.reconocer).size, b.reconocer.length);
  assert.ok(b.reconocer.length >= 4 && b.reconocer.length <= 10);
  assert.equal(b.aplicar.length, 2);
});

test("la partida guardada se limpia si viene alterada", () => {
  const start = { x: 100, y: 100 };
  const s = sanitizeSave({ v: 1, level: 999, hp: -5, oro: "mucho", amuletos: ["colmillo", "falso"], flags: { "x y": true, ok: true }, x: 1e9 }, start, { w: 3200, h: 2400 });
  assert.equal(s.level, 20);
  assert.equal(s.hp, 1);
  assert.equal(s.oro, 0);
  assert.deepEqual(s.amuletos, ["colmillo"]);
  assert.deepEqual(s.flags, { ok: true });
  assert.equal(s.x, 3200);
  assert.deepEqual(sanitizeSave(null, start, { w: 1, h: 1 }), newSave(start));
});
