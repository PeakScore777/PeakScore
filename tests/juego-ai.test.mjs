import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chooseThreat, findGridPath, fleePoint } from "../lib/game/ai/tacticas.mjs";
import { sensesOf } from "../lib/game/ai/percepcion.mjs";

test("un guardia prioriza una criatura que ya está atacando sobre otra cercana que patrulla", () => {
  const guard = { id: "sargento", x: 0, y: 0 };
  const target = chooseThreat(guard, [
    { id: "lobo-quieto", x: 24, y: 0, state: "wander", level: 1 },
    { id: "orco-atacando", x: 92, y: 0, state: "chase", level: 4 },
  ], { radius: 220 });
  assert.equal(target.id, "orco-atacando");
});

test("un guardia prioriza el enemigo que un civil le señaló", () => {
  const guard = { id: "nayra", x: 0, y: 0 };
  const target = chooseThreat(guard, [
    { id: "minotauro", x: 32, y: 0, state: "wander" },
    { id: "lobo", x: 180, y: 0, state: "search" },
  ], { radius: 240, preferredId: "lobo" });
  assert.equal(target.id, "lobo");
});

test("no selecciona objetivos muertos, ya emparejados o fuera de alcance", () => {
  const target = chooseThreat({ id: "guard", x: 0, y: 0 }, [
    { id: "dead", x: 1, y: 0, state: "dead" },
    { id: "duel", x: 2, y: 0, state: "duel", duel: "other" },
    { id: "far", x: 500, y: 0, state: "chase" },
    { id: "seen", x: 80, y: 0, state: "wander" },
  ], { radius: 220 });
  assert.equal(target.id, "seen");
});

test("la percepción de guardias tiene más alcance que la percepción normal", () => {
  assert.ok(sensesOf("guardia").vista > sensesOf("normal").vista);
  assert.ok(sensesOf("guardia").oido > sensesOf("normal").oido);
});

test("un civil huye alejándose de la criatura", () => {
  const goal = fleePoint({ x: 100, y: 100 }, [{ x: 130, y: 100 }], 150);
  assert.ok(goal);
  assert.ok(Math.hypot(goal.x - 130, goal.y - 100) > 150);
});

test("un civil busca una ruta alternativa si el punto de escape directo está bloqueado", () => {
  const origin = { x: 0, y: 0 };
  const threat = { x: 50, y: 0 };
  const direct = fleePoint(origin, [threat], 100, (x, y) => x < -70 && Math.abs(y) < 25);
  assert.ok(direct);
  assert.equal(Math.abs(direct.y) > 25, true);
  assert.ok(Math.hypot(direct.x - threat.x, direct.y - threat.y) > Math.hypot(origin.x - threat.x, origin.y - threat.y));
});

test("sin amenazas no inventa una dirección de huida", () => {
  assert.equal(fleePoint({ x: 1, y: 2 }, [], 100), null);
});


test("el motor integra duelos recíprocos, civiles que huyen y alertas de guardia", () => {
  const engine = readFileSync(new URL("../lib/game/world/engine.ts", import.meta.url), "utf8");
  assert.match(engine, /private updateCivilian\(/);
  assert.match(engine, /private alertNearbyFighters\(/);
  assert.match(engine, /private beginDuel\(/);
  assert.match(engine, /this\.beginDuel\(defender, a\)/, "las criaturas pueden iniciar un duelo");
  assert.match(engine, /includeEngaged: true/, "los civiles reaccionan a peleas cercanas");
  assert.doesNotMatch(engine, /!night && this\.updateDuel/, "los guardias no se desactivan por la noche");
  assert.doesNotMatch(engine, /!e\.sprites/, "la percepción no depende de que el sprite ya esté cargado");
});

test("los combatientes reales del mundo están declarados como luchadores", () => {
  const npcs = readFileSync(new URL("../lib/game/world/npcs.ts", import.meta.url), "utf8");
  for (const id of ["tadeo", "gaspar", "sargento", "nayra", "brakko", "aldric", "kira", "thorgar", "valkiria"]) {
    const at = npcs.indexOf(id + ": {");
    assert.ok(at >= 0, "NPC " + id + " existe");
    assert.ok(npcs.slice(at, at + 160).includes("luchador: true"), id + " debe seguir siendo combatiente");
  }
});


test("A* rodea un muro y no atraviesa obstáculos", () => {
  const blocked = (x, y) => x === 4 && y !== 5;
  const route = findGridPath(
    { x: 1.5, y: 2.5 },
    { x: 8.5, y: 2.5 },
    { cols: 12, rows: 10, cellSize: 1, maxRadius: 10, isBlocked: blocked },
  );
  assert.ok(route.length > 0);
  assert.ok(route.some((point) => Math.floor(point.y) === 5), "debe rodear el muro por el hueco");
  assert.ok(route.every((point) => !blocked(Math.floor(point.x), Math.floor(point.y))));
});

test("A* resuelve destinos lejanos por tramos limitados", () => {
  const route = findGridPath(
    { x: 5.5, y: 5.5 },
    { x: 48.5, y: 5.5 },
    { cols: 60, rows: 20, cellSize: 1, maxRadius: 9, isBlocked: () => false },
  );
  assert.ok(route.length > 0);
  const last = route.at(-1);
  assert.ok(last.x > 5.5 && last.x < 48.5, "el primer tramo se acerca sin buscar todo el mapa");
});

test("A* desplaza un destino bloqueado a una celda libre cercana", () => {
  const blocked = (x, y) => x === 8 && y === 8;
  const route = findGridPath(
    { x: 2.5, y: 2.5 },
    { x: 8.5, y: 8.5 },
    { cols: 12, rows: 12, cellSize: 1, maxRadius: 10, isBlocked: blocked },
  );
  assert.ok(route.length > 0);
  const last = route.at(-1);
  assert.equal(blocked(Math.floor(last.x), Math.floor(last.y)), false);
  assert.ok(Math.hypot(last.x - 8.5, last.y - 8.5) <= 3);
});

test("el diálogo NPC conserva el encuadre y evita el reencuadre cinemático", () => {
  const app = readFileSync(new URL("../components/game/JuegoApp.tsx", import.meta.url), "utf8");
  const engine = readFileSync(new URL("../lib/game/world/engine.ts", import.meta.url), "utf8");
  assert.match(app, /if \(actor && !inside\) w\.lockCamera\(\)/);
  assert.match(app, /w\?\.unlockCamera\(\)/);
  assert.doesNotMatch(app, /w\.cinematic\(true, actor\)/);
  assert.match(engine, /lockCamera\(\)/);
  assert.match(engine, /if \(this\.cameraLocked\) return/);
});

test("NPC civiles cargan correr y el motor elige run al acelerar", () => {
  const app = readFileSync(new URL("../components/game/JuegoApp.tsx", import.meta.url), "utf8");
  const engine = readFileSync(new URL("../lib/game/world/engine.ts", import.meta.url), "utf8");
  assert.match(app, /const NPC_ANIMS: GameAnim\[\] = \["idle", "walk", "run", "emote"\]/);
  assert.match(engine, /a\.moving \? \(a\.running \? "run" : "walk"\) : "idle"/);
  assert.match(engine, /speed >= runThreshold/);
});


test("los duelos alcanzan el rango de golpe pese a la tolerancia de llegada de A*", () => {
  const engine = readFileSync(new URL("../lib/game/world/engine.ts", import.meta.url), "utf8");
  const standoff = Number(engine.match(/const DUEL_STANDOFF = (\d+)/)?.[1]);
  const attackRange = 34;
  const cellSize = 16;
  const arrivalTolerance = Math.max(3, cellSize * 0.9);

  assert.ok(Number.isFinite(standoff), "el motor debe declarar la distancia de aproximación del duelo");
  assert.ok(standoff + arrivalTolerance < attackRange,
    "la tolerancia de llegada no debe dejar a los rivales fuera del rango de golpe");
  assert.match(engine, /if \(d > 34\)/, "la condición de ataque debe conservar su rango");
  assert.match(engine, /-DUEL_STANDOFF : DUEL_STANDOFF/,
    "NPC y enemigo deben acercarse usando la distancia de duelo ajustada");
});
