import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { BOTIN, EQUIPO, RECETAS, addMaterials, craft, craftCheck, gearStats, mitigate, rollDrops, sanitizeGear, validateItems } from "../lib/game/rpg/items.mjs";
import { knows, newMemory, pickLine, relation, remember, sanitizeMemory, visit, worldEvent, RUMOR_REGION_MS, RUMOR_LEJOS_MS } from "../lib/game/npc/memoria.mjs";
import { LINEAS, linesFor } from "../lib/game/npc/dialogos.mjs";
import { MUSICA, pendingAudio, trackFor, validateAudio, voiceFor } from "../lib/game/audio/manifest.mjs";
import { sanitizeMix } from "../lib/game/audio/mezclador.mjs";
import { canHear, canSee, decide, sensesOf } from "../lib/game/ai/percepcion.mjs";
import { newSave, sanitizeSave } from "../lib/game/progression.mjs";

const seq = (...vals) => { let i = 0; return () => vals[i++ % vals.length]; };

// ---------------------------------------------------------------- Forja y equipo
test("el contenido de objetos no tiene referencias rotas", () => {
  assert.deepEqual(validateItems(), []);
});

test("el botín sale de la tabla de la especie y los jefes siempre sueltan", () => {
  assert.deepEqual(rollDrops("olvidadizo", "normal", seq(0.9)), {}, "con mala suerte no hay botín");
  assert.deepEqual(rollDrops("olvidadizo", "normal", seq(0.1, 0.99)), { "polvo-niebla": 2 });
  assert.ok(rollDrops("zarkhul", "jefe", seq(0.999))["corazon-abismo"] >= 2);
  assert.deepEqual(rollDrops("no-existe", "normal", Math.random), {});
});

test("forjar consume materiales y oro; sin recursos no entrega nada", () => {
  const r = RECETAS.find((x) => x.id === "r-daga-hueso");
  const pobre = { inv: { hueso: 1 }, oro: 0, level: 5, flags: {}, forjados: [] };
  const fail = craft(r, pobre);
  assert.equal(fail.ok, false);
  assert.equal(fail.s, pobre);
  assert.ok(craftCheck(r, pobre).faltan.length >= 2);
  const rico = { inv: { hueso: 5, "polvo-niebla": 2 }, oro: 40, level: 5, flags: {}, forjados: [] };
  const ok = craft(r, rico);
  assert.equal(ok.ok, true);
  assert.deepEqual(ok.s.inv, { hueso: 2 });
  assert.equal(ok.s.oro, 25);
  assert.deepEqual(ok.s.forjados, ["daga-hueso"]);
  assert.equal(craft(r, ok.s).ok, false, "no se duplica");
});

test("las recetas con requisito de historia no se pueden saltar", () => {
  const r = RECETAS.find((x) => x.id === "r-mandoble-abismo");
  const s = { inv: { "corazon-abismo": 1, obsidiana: 8, "brasa-viva": 4 }, oro: 2000, level: 30, flags: {}, forjados: [] };
  assert.equal(craft(r, s).ok, false);
  assert.equal(craft(r, { ...s, flags: { "inf-forja": true } }).ok, true);
});

test("el equipo cambia el combate de verdad y cada arma se siente distinta", () => {
  const daga = gearStats({ arma: "daga-hueso" });
  const hacha = gearStats({ arma: "hacha-orca" });
  assert.ok(hacha.ataque > daga.ataque && daga.critMs > hacha.critMs);
  const armado = gearStats({ armadura: "coraza-obsidiana" });
  assert.ok(mitigate(30, armado.defensa) < 30);
  assert.equal(mitigate(30, 0), 30);
  assert.equal(mitigate(2, 0.6), 1, "siempre al menos 1 de daño");
});

test("el inventario tiene tope y el guardado no acepta objetos inventados ni equipo no forjado", () => {
  assert.equal(addMaterials({}, { hueso: 500 }).hueso, 99);
  assert.deepEqual(addMaterials({}, { "espada-legendaria": 1 }), {});
  const g = sanitizeGear({ inv: { hueso: 3, oro: 999 }, forjados: ["daga-hueso", "hack"], gear: { arma: "espada-obsidiana", accesorio: "daga-hueso" } });
  assert.deepEqual(g.inv, { hueso: 3 });
  assert.deepEqual(g.forjados, ["daga-hueso"]);
  assert.deepEqual(g.gear, { arma: null, armadura: null, accesorio: null });
});

test("las partidas viejas cargan con inventario, equipo y memoria vacíos", () => {
  const start = { x: 100, y: 100 };
  const old = { ...newSave(start) };
  delete old.inv; delete old.forjados; delete old.gear; delete old.mem; delete old.bestiario;
  old.level = 7;
  const s = sanitizeSave(old, start, { w: 5000, h: 5000 });
  assert.equal(s.level, 7);
  assert.deepEqual(s.inv, {});
  assert.deepEqual(s.gear, { arma: null, armadura: null, accesorio: null });
  assert.equal(s.mem.v, 1);
});

// ---------------------------------------------------------------- NPC: memoria y diálogos
test("un NPC recuerda la primera visita y reacciona distinto al volver", () => {
  const ctx = { region: "inframundo", noche: false, now: 1000, flags: {} };
  let m = newMemory();
  assert.equal(pickLine(linesFor("vulkan"), m, "vulkan", ctx).id, "vulkan.primera");
  m = visit(m, "vulkan", 1000);
  assert.equal(pickLine(linesFor("vulkan"), m, "vulkan", ctx).id, "vulkan.regreso");
  m = remember(m, "vulkan", "forjo", 2000);
  assert.equal(pickLine(linesFor("vulkan"), m, "vulkan", ctx).id, "vulkan.forjo");
});

test("la reputación sube con ayudas y baja si lo abandonas; desconfía si la rompes", () => {
  let m = newMemory();
  m = remember(m, "gaspar", "mision", 1);
  m = remember(m, "gaspar", "mision", 2);
  assert.equal(relation(m.npcs.gaspar.rep), "aprecia");
  let b = newMemory();
  b = remember(b, "rosa", "abandono", 1);
  b = remember(b, "rosa", "abandono", 2);
  assert.equal(relation(b.npcs.rosa.rep), "desconfia");
  const l = pickLine(linesFor("rosa"), visit(b, "rosa", 3), "rosa", { region: "selva", noche: false, now: 4, flags: {} });
  assert.equal(l.id, "generico.desconfia");
});

test("la memoria tiene tope y olvida primero lo menos importante", () => {
  let m = remember(newMemory(), "sabio", "mision", 0);
  for (let i = 1; i <= 30; i++) m = remember(m, "sabio", "aprendio", i);
  assert.equal(m.npcs.sabio.recuerdos.length, 12);
  assert.ok(m.npcs.sabio.recuerdos.some((r) => r.tipo === "mision"), "la misión no se olvida");
});

test("las noticias viajan como rumor: testigos ya, la región después, los lejanos más tarde", () => {
  let m = worldEvent(newMemory(), "inf-forja", "inframundo", ["vulkan"], 0);
  m = worldEvent(m, "inf-forja", "inframundo", [], 5);
  assert.equal(m.eventos.length, 1, "el evento no se duplica");
  assert.equal(knows(m, "vulkan", "inframundo", "inf-forja", 1), true);
  assert.equal(knows(m, "caronte", "inframundo", "inf-forja", 1), false);
  assert.equal(knows(m, "caronte", "inframundo", "inf-forja", RUMOR_REGION_MS), true);
  assert.equal(knows(m, "sabio", "selva", "inf-forja", RUMOR_REGION_MS), false);
  assert.equal(knows(m, "sabio", "selva", "inf-forja", RUMOR_LEJOS_MS), true);
});

test("la memoria guardada se limpia y sobrevive a una recarga", () => {
  let m = visit(newMemory(), "yuma", 10);
  m = remember(m, "yuma", "ayudo", 20);
  const back = sanitizeMemory(JSON.parse(JSON.stringify(m)));
  assert.deepEqual(back, m);
  const bad = sanitizeMemory({ v: 1, npcs: { yuma: { visitas: 1e12, rep: 999, recuerdos: [{ tipo: "hack", t: 1 }] }, "<x>": {} } });
  assert.equal(bad.npcs.yuma.rep, 100);
  assert.equal(bad.npcs.yuma.recuerdos.length, 0);
  assert.equal(bad.npcs["<x>"], undefined);
});

test("los diálogos de memoria apuntan a NPC reales, ids únicos y eventos que el juego emite", () => {
  const src = readFileSync(new URL("../lib/game/world/npcs.ts", import.meta.url), "utf8");
  const npcIds = new Set([...src.matchAll(/^ {2}"?([a-z-]+)"?: \{\r?\n(?: {4}luchador: true,\r?\n)? {4}nombre:/gm)].map((x) => x[1]));
  const app = readFileSync(new URL("../components/game/JuegoApp.tsx", import.meta.url), "utf8");
  const ids = new Set();
  for (const l of LINEAS) {
    assert.ok(!ids.has(l.id), `id repetido ${l.id}`);
    ids.add(l.id);
    if (l.npc !== "*") assert.ok(npcIds.has(l.npc), `${l.id}: NPC inexistente ${l.npc}`);
    const ev = l.si?.evento;
    if (ev) assert.ok(app.includes(`"${ev}"`) || (ev.startsWith("jefe-") && app.includes("worldNews(`jefe-${which}`)")) || app.includes(`worldNews(which`), `${l.id}: evento ${ev} nunca se emite`);
  }
});

// ---------------------------------------------------------------- Audio
test("el manifiesto de audio es válido y lo pendiente no suena", () => {
  assert.deepEqual(validateAudio(), []);
  assert.ok(MUSICA.every((m) => m.estado === "pendiente" && m.archivo === null), "ninguna pista inventada como disponible");
  assert.equal(trackFor("combate"), null);
  assert.equal(voiceFor("vulkan", "vulkan.primera"), null, "sin voz, el diálogo escrito sigue");
  assert.ok(pendingAudio().musica.includes("El-dorado-Battlefield"));
  assert.deepEqual(sanitizeMix({ musica: 3, efectos: -1, voces: "x" }), { musica: 1, efectos: 0, ambiente: 0.6, voces: 1, interfaz: 0.7 });
});

// ---------------------------------------------------------------- Percepción de criaturas
const free = () => false;
test("una criatura no ve lo que está a su espalda ni detrás de un árbol", () => {
  const s = sensesOf("calavera");
  const eye = { x: 0, y: 0, dir: 3 };
  assert.equal(canSee(eye, { x: 80, y: 0 }, s, free), true);
  assert.equal(canSee(eye, { x: -80, y: 0 }, s, free), false, "espalda");
  assert.equal(canSee(eye, { x: 400, y: 0 }, s, free), false, "muy lejos");
  assert.equal(canSee(eye, { x: 80, y: 0 }, s, (x) => x > 30 && x < 50), false, "tapado");
});

test("oye pasos, más lejos si corres; quieto no hace ruido", () => {
  const s = sensesOf("lobo");
  assert.equal(canHear(150, s, { moving: true, running: false }), false);
  assert.equal(canHear(150, s, { moving: true, running: true }), true);
  assert.equal(canHear(10, s, { moving: false, running: false }), false);
});

test("si te pierde de vista va a tu última posición, la busca y luego se rinde", () => {
  const base = { target: { x: 50, y: 50 }, lejosDeCasa: false, seguro: false, paciencia: 3000 };
  let m = { estado: "patrulla", ultima: null, desde: 0 };
  m = decide(m, { ...base, ve: true, oye: false, now: 0 });
  assert.equal(m.estado, "persecucion");
  m = decide(m, { ...base, target: { x: 999, y: 999 }, ve: false, oye: false, now: 100 });
  assert.equal(m.estado, "busqueda");
  assert.deepEqual(m.ultima, { x: 50, y: 50 }, "busca donde te vio, no donde estás");
  m = decide(m, { ...base, ve: false, oye: false, now: 2000 });
  assert.equal(m.estado, "busqueda");
  m = decide(m, { ...base, ve: false, oye: false, now: 3200 });
  assert.equal(m.estado, "regreso", "no queda atrapada buscando para siempre");
  assert.equal(decide({ estado: "persecucion", ultima: null, desde: 0 }, { ...base, ve: true, oye: true, seguro: true, now: 1 }).estado, "regreso");
});

test("cada especie del botín existe con su sentido o el normal", () => {
  for (const sp of Object.keys(BOTIN)) assert.ok(sensesOf(sp).vista > 0);
  assert.ok(Object.keys(EQUIPO).length >= 8);
});


// ---------------------------------------------------------------- Locomoción del mundo abierto
test("NPC y enemigos reinician el ciclo al cambiar entre reposo, caminar y correr", () => {
  const src = readFileSync(new URL("../lib/game/world/engine.ts", import.meta.url), "utf8");
  assert.match(src, /locomotionMode\?: "idle" \| "walk" \| "run"/);
  assert.match(src, /if \(a\.locomotionMode !== locomotionMode\) \{[\s\S]*?a\.step = 0;[\s\S]*?a\.stepTime = 0;/);
  assert.match(src, /locomotionMode === "run"\s*\?\s*Math\.min\(105,\s*Math\.max\(55,\s*\(70 \* RUN_SPEED\) \/ Math\.max\(1, speed\)\)\)/);
  assert.match(src, /locomotionMode === "walk"\s*\?\s*Math\.min\(150,\s*Math\.max\(75,\s*\(100 \* PLAYER_SPEED\) \/ Math\.max\(1, speed\)\)\)/);
  assert.match(src, /:\s*420;/);
  assert.match(src, /a\.running = actuallyMoved && \(runIntent \|\| speed >= runThreshold\)/);
});

test("huida, persecución y aproximación de ambos combatientes usan locomoción de carrera", () => {
  const src = readFileSync(new URL("../lib/game/world/engine.ts", import.meta.url), "utf8");
  assert.match(src, /walkTo\(a, a\.fleeTarget, NPC_SPEED \* 2\.15, dt, true\)/);
  assert.match(src, /walkTo\(a, p, speed, dt, true\)/);
  assert.match(src, /walkTo\(a, \{ x: e\.x[\s\S]*?NPC_SPEED \* 2\.2, dt, true\)/);
  assert.match(src, /walkTo\(e, \{ x: a\.x[\s\S]*?ENEMY_CHASE \* 0\.85\), dt, true\)/);
});

test("la corrección visual conserva el emparejamiento y los ataques NPC contra enemigos", () => {
  const src = readFileSync(new URL("../lib/game/world/engine.ts", import.meta.url), "utf8");
  const begin = src.slice(src.indexOf("private beginDuel("), src.indexOf("private alertNearbyFighters("));
  const duel = src.slice(src.indexOf("private updateDuel("), src.indexOf("private spawnText("));
  const enemy = src.slice(src.indexOf("private updateEnemy("), src.indexOf("private updateInteract("));
  assert.match(begin, /defender\.kind !== "npc" \|\| !defender\.fighter/);
  assert.match(begin, /enemy\.kind !== "enemy"/);
  assert.match(begin, /defender\.duel = enemy\.id;[\s\S]*?enemy\.state = "duel";[\s\S]*?enemy\.duel = defender\.id;/);
  assert.match(duel, /e\.duelHp = \(e\.duelHp \?\? 3\) - 1/);
  assert.match(duel, /a\.duelHp = \(a\.duelHp \?\? 4\) - 1/);
  assert.match(enemy, /n\.kind === "npc" && n\.fighter && !n\.hidden && !n\.duel/);
});

// ---------------------------------------------------------------- Mesa de crafteo
import { FORMAS as __FORMAS, formaCeldas as __forma, gridMaterials as __mats, matchRecipe as __match } from "../lib/game/rpg/items.mjs";
test("mesa de crafteo: cada receta tiene forma, la forma cobra lo mismo que la receta y se reconoce movida o reflejada", () => {
  for (const r of RECETAS) {
    assert.ok(__FORMAS[r.id], `${r.id} sin forma`);
    const g = __forma(r.id);
    assert.deepEqual(Object.fromEntries(Object.entries(__mats(g)).sort()), Object.fromEntries(Object.entries(r.materiales).sort()), r.id);
    assert.equal(__match(g)?.id, r.id);
    const mirror = [0, 1, 2].flatMap((row) => [2, 1, 0].map((c) => g[row * 3 + c]));
    assert.equal(__match(mirror)?.id, r.id, `${r.id} reflejada`);
  }
  // El colgante también se reconoce tal cual.
  const colgante = __forma("r-colgante-niebla");
  assert.equal(__match(colgante)?.id, "r-colgante-niebla");
  // Una unidad de más o de menos ya no es la receta.
  const g = __forma("r-daga-hueso");
  const extra = g.map((c) => (c && c.m === "hueso" ? { ...c, n: c.n + 1 } : c));
  assert.equal(__match(extra), null);
  assert.equal(__match(Array(9).fill(null)), null);
  assert.equal(__match([1, 2]), null);
});

// ---------------------------------------------------------------- Memoria persistente (unión entre dispositivos)
import { mergeMemory as __merge, newMemory as __newMem, remember as __remember, visit as __visit, worldEvent as __event } from "../lib/game/npc/memoria.mjs";
test("memoria de NPC: unir la del dispositivo con la del servidor no pierde recuerdos ni repite", () => {
  let a = __newMem();
  a = __visit(a, "sabio", 1000);
  a = __remember(a, "sabio", "mision", 1100);
  let b = __newMem();
  b = __visit(b, "sabio", 2000);
  b = __remember(b, "sabio", "ayudo", 2100);
  b = __remember(b, "yuma", "aprendio", 2200);
  b = __event(b, "lobo-alfa", "bosque", ["yuma"], 2300);
  const m = __merge(a, b);
  assert.deepEqual(m.npcs.sabio.recuerdos.map((r) => r.tipo), ["conocio", "mision", "ayudo"], "se conocieron una sola vez");
  assert.equal(m.npcs.sabio.ultima, 2000);
  assert.ok(m.npcs.yuma);
  assert.equal(m.eventos.length, 1);
  assert.deepEqual(__merge(m, m), m, "idempotente");
  assert.deepEqual(__merge({ basura: true }, m), m, "lo inválido se descarta");
});
