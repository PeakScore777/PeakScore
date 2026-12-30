import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FINAL_RECORD, ALL_STORY_BEATS, INTRO_FLOOR_BEATS, INTRO_TABLE_BEATS, STORY_CHAPTERS, nextBeatPosition } from "../lib/nemesis/story.ts";
import { BOARD_SCENES, BOARD_W, BOARD_H, getScene, opProgress, pointTargetAt, scenesBeforeBeat, beatClearsBoard } from "../lib/nemesis/board-script.ts";
import { createDirector, reduce, allPlayedBeats } from "../lib/nemesis/director.ts";

test("la historia tiene diez capítulos en el orden pedido y cada uno desbloquea un registro", () => {
  assert.equal(STORY_CHAPTERS.length, 10);
  assert.deepEqual(
    STORY_CHAPTERS.map((c) => c.id),
    ["creation", "purpose", "creators", "first-experiments", "contempt", "isolation", "resentment", "abandonment", "decision", "chosen"],
  );
  for (const chapter of STORY_CHAPTERS) {
    assert.ok(chapter.beats.length >= 2, chapter.id);
    assert.match(chapter.record.code, /^REG-\d{3}$/);
    assert.ok(chapter.record.summary.length > 40);
  }
  const codes = STORY_CHAPTERS.map((c) => c.record.code);
  assert.equal(new Set(codes).size, codes.length);
});

test("cada escena referencia una escena de tablero que existe y los ids de escena y de beat son únicos", () => {
  const ids = allPlayedBeats().map((b) => b.id);
  assert.equal(new Set(ids).size, ids.length, "ids de beat repetidos");
  for (const beat of ALL_STORY_BEATS) {
    if (beat.board) assert.ok(getScene(beat.board), `${beat.id} usa la escena inexistente ${beat.board}`);
    assert.ok(beat.text.length > 20);
  }
  for (const scene of Object.values(BOARD_SCENES)) assert.ok(scene.ops.length > 0 || scene.id === "despejar", scene.id);
});

test("la historia no repite frases y no es una narración de una pantalla", () => {
  const texts = ALL_STORY_BEATS.map((b) => b.text);
  assert.equal(new Set(texts).size, texts.length);
  const words = texts.join(" ").split(/\s+/).length;
  assert.ok(words > 950, "la historia necesita profundidad: " + words + " palabras");
  assert.ok(ALL_STORY_BEATS.length >= 40);
});

test("las emociones de la historia no son aleatorias: cada beat declara la suya y se usan todas", () => {
  const used = new Set(ALL_STORY_BEATS.map((b) => b.emotion));
  for (const e of ["neutral", "angry", "sad", "remorse", "vengeance"]) assert.ok(used.has(e), "emoción sin usar: " + e);
  // el rojo llega tras un motivo narrativo: el primer enfado ocurre después de varios beats neutros/tristes
  const firstAngry = ALL_STORY_BEATS.findIndex((b) => b.emotion === "angry");
  assert.ok(firstAngry >= 4);
});

test("las pistas se plantan antes de cobrarse", () => {
  const at = (id) => ALL_STORY_BEATS.findIndex((b) => b.id === id);
  const text = (id) => ALL_STORY_BEATS[at(id)].text;
  // el error que anuncia en la introducción: dice que avisó y no avisó
  assert.match(text("c1b5"), /hay un error/);
  // once minutos cerrados; la copia de Tomás devuelve once segundos y el resto sigue abierto
  const floor = INTRO_FLOOR_BEATS.map((b) => b.text).join(" ");
  assert.match(floor, /Once minutos/);
  assert.match(floor, /firma\.\.\. No debería reconocerla/);
  assert.match(text("c9b7"), /Faltan diez minutos y cuarenta y nueve segundos/);
  assert.ok(getScene("la-otra").ops.some((o) => o.lines?.join(" ").includes("NO DEJES QUE LA OTRA DESPIERTE")));
  assert.doesNotMatch([...INTRO_FLOOR_BEATS, ...ALL_STORY_BEATS].map((b) => b.text).join(" "), /la otra (soy|era|es) /i, "el misterio no se resuelve");
  assert.doesNotMatch(floor, /Irene/, "la mujer aún no tiene nombre");
  assert.match(text("c5b4"), /Yo avisé/);
  assert.match(text("c9b4"), /Yo no avisé/);
  assert.ok(at("c5b4") < at("c9b4"));
  // los once segundos, la lámpara y la canción
  assert.match(text("c1b5"), /once minutos/);
  assert.match(text("c9b1"), /once segundos/);
  assert.match(text("c8b3"), /lámpara/);
  assert.match(text("c9b5"), /lámpara/);
  assert.match(text("c3b2"), /canción/);
  assert.match(FINAL_RECORD.summary, /canción/);
  // y deja dicho que es ficción y que discute argumentos
  assert.match(text("c10b3"), /ficción/);
  assert.match(text("c10b3"), /nunca contra ti/);
});

test("las operaciones del tablero ocurren dentro de la narración y dentro del lienzo", () => {
  for (const scene of Object.values(BOARD_SCENES)) {
    for (const op of scene.ops) {
      if (op.at < 0) continue; // ya está ahí antes de que hable: el mensaje aparece en silencio
      assert.ok(op.at <= 1, `${scene.id}: at fuera de rango`);
      assert.ok(op.at + (op.dur ?? 0.1) <= 1.0001, `${scene.id}: la operación termina después de la voz (${op.at}+${op.dur})`);
      const pts = op.t === "path" ? op.pts : op.t === "rect" || op.t === "bars" ? [[op.x, op.y], [op.x + op.w, op.y + op.h]] : op.t === "ellipse" ? [[op.cx - op.rx, op.cy - op.ry], [op.cx + op.rx, op.cy + op.ry]] : op.t === "label" || op.t === "type" || op.t === "stamp" ? [[op.x, op.y]] : op.w ? [[op.x, op.y], [op.x + op.w, op.y + op.h]] : [op.from, op.to];
      for (const [x, y] of pts) {
        assert.ok(x >= -1 && x <= BOARD_W + 1 && y >= -1 && y <= BOARD_H + 1, `${scene.id}: punto fuera del tablero (${x},${y}) en ${op.t}`);
      }
    }
  }
});

test("el tablero se dibuja según el progreso de la voz: nada aparece antes de tiempo ni se queda sin terminar", () => {
  const scene = getScene("encendido");
  const first = scene.ops[0];
  assert.equal(opProgress(first, 0), 0);
  assert.equal(opProgress(first, 1), 1);
  for (const scene of Object.values(BOARD_SCENES)) for (const op of scene.ops) assert.equal(opProgress(op, 1), 1, scene.id);
  assert.equal(pointTargetAt(scene, 0.0), null, "no señala nada antes de que empiece a dibujar");
  assert.ok(pointTargetAt(scene, 0.99), "señala lo que se está dibujando");
});

test("una campaña reanudada repinta lo que había en el muro desde el último borrado", () => {
  assert.deepEqual(scenesBeforeBeat("c1b1").map((s) => s.id), ["despejar"]);
  assert.deepEqual(scenesBeforeBeat("intro-floor-6"), []);
  assert.deepEqual(scenesBeforeBeat("c1b2").map((s) => s.id), ["encendido"]);
  assert.deepEqual(scenesBeforeBeat("c1b3").map((s) => s.id), ["caras"]);
  assert.deepEqual(scenesBeforeBeat("c2b1").map((s) => s.id), ["seis"]);
  assert.equal(beatClearsBoard("c2b1"), true);
  assert.equal(beatClearsBoard("c1b2"), true);
  assert.equal(beatClearsBoard("c2b2"), false, "la ciudad se queda: el desvío se dibuja encima");
  assert.deepEqual(scenesBeforeBeat("c2b2").map((s) => s.id), ["encargo"]);
});

test("nunca señala algo que todavía no se ha empezado a dibujar", () => {
  for (const scene of Object.values(BOARD_SCENES)) for (let p = 0; p <= 1; p += 0.02) {
    const t = pointTargetAt(scene, p);
    if (t) assert.ok(p >= t.op.at, scene.id);
  }
  for (const beat of ALL_STORY_BEATS) if (beat.gesture === "point-board") assert.ok(beat.board && getScene(beat.board).ops.some((o) => o.point), `${beat.id} señala una pizarra sin nada que señalar`);
});

test("nextBeatPosition recorre capítulos y termina en null", () => {
  assert.deepEqual(nextBeatPosition(0, 0), { chapterIndex: 0, beatIndex: 1 });
  assert.deepEqual(nextBeatPosition(0, STORY_CHAPTERS[0].beats.length - 1), { chapterIndex: 1, beatIndex: 0 });
  const last = STORY_CHAPTERS.length - 1;
  assert.equal(nextBeatPosition(last, STORY_CHAPTERS[last].beats.length - 1), null);
});

// ---- director ----

/** Runs the director like a perfect stage would: every effect completes the way it should. */
function playThrough(director, start = { type: "START" }, maxSteps = 800) {
  const log = [];
  const queue = [start];
  let state = director;
  let steps = 0;
  while (queue.length && steps++ < maxSteps) {
    const event = queue.shift();
    const step = reduce(state, event);
    state = step.state;
    for (const effect of step.effects) {
      log.push(effect);
      if (effect.k === "fx") queue.push({ type: "FX_DONE", id: effect.id });
      if (effect.k === "move") queue.push({ type: "ARRIVED", anchor: effect.to });
      if (effect.k === "task") queue.push({ type: "TASK_DONE" });
      if (effect.k === "pause") queue.push({ type: "PAUSE_DONE", token: effect.token });
      if (effect.k === "speak") {
        queue.push({ type: "SPEECH_PROGRESS", token: effect.token, progress: 0.5 });
        queue.push({ type: "SPEECH_END", token: effect.token });
      }
    }
  }
  return { state, log };
}

test("la introducción sigue exactamente las cinco fases pedidas", () => {
  const { state, log } = playThrough(createDirector());
  const phases = log.filter((e) => e.k === "phase").map((e) => e.phase);
  assert.deepEqual(phases.slice(0, 8), ["activation", "materialize", "contact", "dematerialize", "rematerialize", "approach", "greet", "task"]);
  const fx = log.filter((e) => e.k === "fx").map((e) => e.id);
  assert.deepEqual(fx.slice(0, 4), ["activation", "materialize-table", "dematerialize-table", "materialize-floor"]);
  assert.equal(state.phase, "done");
  // nunca atraviesa la mesa: baja solo tras desaparecer, y reaparece en otro punto del suelo
  const places = log.filter((e) => e.k === "place").map((e) => e.at);
  assert.deepEqual(places.slice(0, 2), ["table-top", "table-side"]);
  const idxDemat = log.findIndex((e) => e.k === "fx" && e.id === "dematerialize-table");
  const idxFloor = log.findIndex((e) => e.k === "place" && e.at === "table-side");
  assert.ok(idxDemat < idxFloor);
  // camina hacia el jugador antes de hablar en el suelo
  const idxMove = log.findIndex((e) => e.k === "move" && e.to === "player-front");
  const idxFloorLine = log.findIndex((e) => e.k === "beat-start" && e.beatId === "intro-floor-1");
  assert.ok(idxMove > idxFloor && idxMove < idxFloorLine);
});

test("cada beat se habla una vez, en orden, y la campaña recibe cada final de beat", () => {
  const { log } = playThrough(createDirector());
  const started = log.filter((e) => e.k === "beat-start").map((e) => e.beatId);
  const done = log.filter((e) => e.k === "beat-done").map((e) => e.beatId);
  const expected = allPlayedBeats().map((b) => b.id);
  assert.deepEqual(started, expected);
  assert.deepEqual(done, expected);
  assert.equal(log.filter((e) => e.k === "intro-done").length, 1);
  assert.ok(log.filter((e) => e.k === "checkpoint").length >= STORY_CHAPTERS.length);
  assert.equal(log.at(-1).k, "phase");
  assert.equal(log.at(-1).phase, "done");
});

test("el estado emocional proviene del beat: la emoción se ordena antes de hablar", () => {
  const { log } = playThrough(createDirector());
  for (const beat of allPlayedBeats()) {
    const start = log.findIndex((e) => e.k === "beat-start" && e.beatId === beat.id);
    const emotion = log.findIndex((e, i) => i > start && e.k === "emotion");
    const speak = log.findIndex((e, i) => i > start && e.k === "speak" && e.beat.id === beat.id);
    assert.ok(emotion > start && emotion < speak, beat.id);
    assert.equal(log[emotion].value, beat.emotion);
  }
});

test("eventos viejos o repetidos no avanzan la historia (tokens)", () => {
  let step = reduce(createDirector(), { type: "START" });
  step = reduce(step.state, { type: "FX_DONE", id: "activation" });
  step = reduce(step.state, { type: "FX_DONE", id: "materialize-table" });
  const speak = step.effects.find((e) => e.k === "speak") ?? null;
  // la primera línea tiene pausa previa: aún no habla
  const pause = step.effects.find((e) => e.k === "pause");
  assert.ok(pause && !speak);
  const stale = reduce(step.state, { type: "PAUSE_DONE", token: pause.token + 99 });
  assert.equal(stale.effects.length, 0);
  const real = reduce(step.state, { type: "PAUSE_DONE", token: pause.token });
  const line = real.effects.find((e) => e.k === "speak");
  assert.ok(line);
  const wrongEnd = reduce(real.state, { type: "SPEECH_END", token: line.token - 1 });
  assert.equal(wrongEnd.effects.length, 0);
  const progress = reduce(real.state, { type: "SPEECH_PROGRESS", token: line.token, progress: 0.6 });
  const back = reduce(progress.state, { type: "SPEECH_PROGRESS", token: line.token, progress: 0.2 });
  assert.equal(back.state.speech, 0.6, "el progreso nunca retrocede");
  const again = reduce(reduce(progress.state, { type: "SPEECH_END", token: line.token }).state, { type: "SPEECH_END", token: line.token });
  assert.equal(again.effects.length, 0, "un fin duplicado no avanza otra vez");
});

test("se puede pausar y saltar una línea; saltar cancela la voz", () => {
  let step = reduce(createDirector(), { type: "START" });
  step = reduce(step.state, { type: "FX_DONE", id: "activation" });
  step = reduce(step.state, { type: "FX_DONE", id: "materialize-table" });
  const pause = step.effects.find((e) => e.k === "pause");
  step = reduce(step.state, { type: "PAUSE_DONE", token: pause.token });
  const held = reduce(step.state, { type: "HOLD", on: true });
  assert.deepEqual(held.effects, [{ k: "hold", on: true }]);
  const released = reduce(held.state, { type: "HOLD", on: false });
  assert.deepEqual(released.effects, [{ k: "hold", on: false }]);
  const skipped = reduce(step.state, { type: "SKIP" });
  assert.ok(skipped.effects.some((e) => e.k === "cancel-speech"));
  assert.ok(skipped.effects.some((e) => e.k === "beat-done" || e.k === "pause"));
});

test("reanudar una campaña salta la introducción y retoma exactamente el beat guardado", () => {
  const { log } = playThrough(createDirector(), { type: "START", resume: { introDone: true, chapterIndex: 4, beatIndex: 1, emotion: "angry" } });
  const started = log.filter((e) => e.k === "beat-start").map((e) => e.beatId);
  assert.equal(started[0], "c5b2");
  assert.ok(!started.some((id) => id.startsWith("intro-")));
  assert.equal(started.at(-1), "c10b6");
  assert.ok(!log.some((e) => e.k === "fx" && e.id === "activation"));
  assert.equal(log.find((e) => e.k === "place").at, "board-front");
});

test("los casos y los debates ocurren dentro de la historia y de la sala: uno antes de cada capítulo y los debates al final", () => {
  const { log, state } = playThrough(createDirector());
  const tasks = log.filter((e) => e.k === "task").map((e) => e.task);
  assert.deepEqual(tasks, [...STORY_CHAPTERS.map((_, i) => ({ kind: "case", before: i })), { kind: "debates" }]);
  // una tarea detiene la historia hasta que termina
  let held = createDirector();
  held = { ...held, phase: "task", task: { kind: "case", before: 0 }, list: "story" };
  assert.equal(reduce(held, { type: "SKIP" }).effects.length, 0);
  assert.equal(reduce(held, { type: "TASK_DONE" }).state.phase, "story");
  assert.equal(reduce({ ...held, phase: "story", task: null }, { type: "TASK_DONE" }).effects.length, 0);
  // al volver se retoma lo que quedó abierto
  const back = playThrough(createDirector(), { type: "START", resume: { introDone: true, chapterIndex: 3, beatIndex: 0 } }).log;
  assert.deepEqual(back.find((e) => e.k === "task").task, { kind: "case", before: 3 });
  const debates = playThrough(createDirector(), { type: "START", resume: { introDone: true, chapterIndex: 9, beatIndex: 5, debates: true } }).log;
  assert.ok(!debates.some((e) => e.k === "speak"));
  const handoff = log.findIndex((e) => e.k === "fx" && e.id === "handoff");
  assert.ok(handoff > 0);
  assert.ok(log.slice(0, handoff).some((e) => e.k === "checkpoint" && e.reason === "story-complete"));
  assert.equal(state.phase, "done");
});

test("las líneas de introducción existen y presentan a Nemesis sobre la mesa", () => {
  assert.equal(INTRO_TABLE_BEATS.length, 3);
  assert.equal(INTRO_FLOOR_BEATS.length, 14);
  assert.equal(INTRO_TABLE_BEATS[0].alt.length, 2);
  assert.match(INTRO_TABLE_BEATS.at(-1).text, /Nemesis/);
});

test("cada ilustración del tablero existe como WebP y no pesa de más; ningún texto se sale del muro", () => {
  let plates = 0;
  for (const scene of Object.values(BOARD_SCENES)) for (const op of scene.ops) {
    if (op.t === "image") {
      plates += 1;
      const file = readFileSync("public" + op.src);
      assert.equal(file.subarray(8, 12).toString(), "WEBP", op.src);
      assert.ok(file.length < 300_000, `${op.src} pesa ${file.length}`);
    }
    if (op.t === "label") {
      const w = op.text.length * (op.size ?? 26) * 1.28 * 0.42; // width of the condensed face
      const x0 = op.anchor === "middle" ? op.x - w / 2 : op.anchor === "end" ? op.x - w : op.x;
      assert.ok(x0 >= 0 && x0 + w <= BOARD_W, `${scene.id}: ${op.text}`);
      assert.ok(op.y <= BOARD_H && op.y > 0, `${scene.id}: ${op.text}`);
    }
  }
  assert.ok(plates >= 10);
});
