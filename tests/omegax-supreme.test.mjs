/**
 * OmegaX as one system: question kinds and the only clock, the multi-page
 * booklet, the voice line by line, the teaching plan and the session state,
 * and a long simulated class. Real modules, simulated time and audio: no
 * provider is called and no quota is spent.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

async function load(relativePath) {
  const source = (await readFile(new URL(relativePath, import.meta.url), "utf8"))
    .replace(/\r\n?/g, "\n")
    .replace(/^import type[^\n]*\n/gm, "");
  const output = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  return import("data:text/javascript;base64," + Buffer.from(output).toString("base64"));
}
const read = async (path) => (await readFile(new URL(path, import.meta.url), "utf8")).replace(/\r\n?/g, "\n");

const proto = await load("../lib/ai/omegax-stream-protocol.ts");
const session = await load("../lib/ai/omegax-session-state.ts");
const qtimer = await load("../lib/ai/omegax-question-timer.ts");
const dedupe = await load("../lib/ai/omegax-line-dedupe.ts");
const imageJobs = await load("../lib/ai/omegax-image-jobs.ts");
const metricsModule = await load("../components/aprender/omegax-voice-metrics.ts");
const live = await load("../components/aprender/omegax-live-voice.ts");
const engine = await read("../components/aprender/OmegaXStuddyClass.tsx");
const classRoute = await read("../app/api/orby/studdy-stream/route.ts");
const booklet = await read("../components/aprender/OmegaXExamBooklet.tsx");
const pcm = await read("../components/aprender/omegax-pcm-player.ts");

const CONTEXT = "En 1948 Bogotá vivía una fuerte tensión entre liberales y conservadores: los enfrentamientos en el campo ya llevaban años y la prensa de cada partido acusaba a la otra de la violencia.";
const STEM = "Del texto se puede inferir que la violencia de abril de 1948";
const OPTIONS = "A. empezó ese mismo día\nB. venía de tensiones anteriores\nC. la causó el tranvía\nD. no tuvo consecuencias";
const formalNotes = (q = "q1") => [
  { text: "Pregunta tipo Saber 11", style: "heading", q },
  { text: CONTEXT, style: "quote", q },
  { text: STEM, style: "text", q },
  { text: OPTIONS, style: "list", q },
];
const formalAsk = (extra = {}) => proto.sanitizeOmegaXAction({ a: "ask", kind: "icfes", q: "q1", answer: "B", skill: "Inferencia", why: "El texto dice que las tensiones venían de antes.", text: "Tienes un minuto y quince segundos. ¿Cuál es la respuesta?", ...extra });
const askCase = engine.slice(engine.indexOf('case "ask": {'), engine.indexOf('case "write": {'));

// ── Part I: three kinds of question, one clock ────────────────────────────

test("only a complete Saber 11 question passes as formal; anything missing is a normal question", () => {
  const ok = proto.validateOmegaXFormalQuestion(formalAsk(), formalNotes());
  assert.equal(ok.ok, true);
  assert.deepEqual(ok.question.options, { A: "empezó ese mismo día", B: "venía de tensiones anteriores", C: "la causó el tranvía", D: "no tuvo consecuencias" });
  assert.equal(ok.question.answer, "B");
  assert.equal(ok.question.stem, STEM);
  assert.equal(ok.question.context, CONTEXT);
  assert.equal(ok.question.skill, "Inferencia");
  const without = (style) => formalNotes().filter((note) => note.style !== style);
  assert.deepEqual(proto.validateOmegaXFormalQuestion(formalAsk(), without("list")).missing, ["options"]);
  assert.deepEqual(proto.validateOmegaXFormalQuestion(formalAsk(), without("quote")).missing, ["context"], "the stem alone is not a question with context");
  assert.ok(proto.validateOmegaXFormalQuestion(formalAsk(), formalNotes().map((note) => note.style === "list" ? { ...note, text: "A. sí\nB. no\nC. tal vez" } : note)).missing.includes("options"), "three options are not A–D");
  assert.deepEqual(proto.validateOmegaXFormalQuestion(formalAsk({ answer: undefined }), formalNotes()).missing, ["answer"], "no stored key, no clock");
  // Notes of another question do not count.
  assert.equal(proto.validateOmegaXFormalQuestion(formalAsk(), formalNotes("q2")).ok, false);
});

test("a sentence about the clock or 'vamos a practicar' never makes a formal question", () => {
  // No kind: a plain ask, whatever it says.
  assert.deepEqual(proto.sanitizeOmegaXAction({ a: "ask", text: "Tienes un minuto y quince segundos, es tipo ICFES" }), { a: "ask", text: "Tienes un minuto y quince segundos, es tipo ICFES" });
  // kind icfes with no id: plain ask.
  assert.equal(proto.sanitizeOmegaXAction({ a: "ask", kind: "icfes", text: "Vamos a practicar" }).kind, undefined);
  // kind icfes with an id but no notes on the board: rejected.
  const practice = proto.sanitizeOmegaXAction({ a: "ask", kind: "icfes", q: "q9", answer: "A", text: "Vamos a practicar" });
  assert.equal(proto.validateOmegaXFormalQuestion(practice, []).ok, false);
  // The engine only builds a timer when validation passed.
  assert.match(askCase, /const formal = action\.kind === "icfes" \? validateOmegaXFormalQuestion\(action, questionNotesRef\.current\.get\(action\.q \?\? ""\) \?\? \[\]\) : null;/);
  assert.match(askCase, /timing\("question:formal-rejected"/);
  assert.match(askCase, /if \(formal\?\.ok\) \{/);
  assert.equal((askCase.match(/createOmegaXQuestionTimer\(/g) ?? []).length, 1);
  assert.ok(askCase.indexOf("createOmegaXQuestionTimer(") > askCase.indexOf("if (formal?.ok) {"));
});

test("case 4 and 5: conversational and comprehension questions wait for the student, with no exam clock", () => {
  assert.equal(proto.classifyOmegaXQuestion("¿Por qué crees que sucede esto?"), "conversational");
  assert.equal(proto.classifyOmegaXQuestion("¿Me sigues?"), "conversational");
  assert.equal(proto.classifyOmegaXQuestion("Verdadero o falso: la conjunción es verdadera si una lo es"), "check");
  assert.equal(proto.classifyOmegaXQuestion("Explícame con tus palabras qué es una proposición"), "check");
  assert.equal(proto.classifyOmegaXQuestion("¿Cuál es el siguiente paso?"), "check");
  // Both go through the normal question path: a short breath, then the plain wait.
  assert.match(askCase, /timing\("question:asked", \{ kind: classifyOmegaXQuestion\(action\.text\) \}\);\n\s+\/\/ A slightly longer breath before a question than between sentences\.\n\s+await waitForBoard\(450, generation\);/);
  assert.match(askCase, /armAnswerTimer\(ANSWER_WAIT_MS\);/);
  // The answer is processed in the normal context and closes the pending question.
  assert.match(engine, /if \(event === "student"\) sessionRef\.current = answerOmegaXSession\(sessionRef\.current\);/);
});

test("case 6: the formal question reads, announces, shows 1:15, counts 75 s and is graded against its key", () => {
  const log = [];
  const timer = qtimer.createOmegaXQuestionTimer({
    questionId: "q1", readingMs: 10_000, answerSeconds: 75,
    onClock: (clock) => log.push(clock), onReadingDone: () => log.push("announce"), onTimeout: () => log.push("timeout"),
  });
  assert.equal(timer.phase, "idle", "nothing before the question is complete");
  timer.start();
  assert.deepEqual(log[0], { phase: "reading", seconds: 10, questionId: "q1" });
  for (let i = 0; i < 10; i += 1) timer.tick();
  const announceAt = log.indexOf("announce");
  assert.deepEqual(log[announceAt - 1], { phase: "announcing", seconds: 75, questionId: "q1" }, "1:15 visible as the sentence starts");
  timer.announcementDone();
  for (let i = 0; i < 75; i += 1) timer.tick();
  assert.equal(timer.phase, "completed");
  assert.equal(log[log.length - 1], "timeout");
  // Grading is deterministic and happens before the model writes the correction.
  assert.deepEqual(proto.gradeOmegaXFormalAnswer("creo que es la B porque ya había tensiones", "B"), { chosen: "B", result: "correct" });
  assert.deepEqual(proto.gradeOmegaXFormalAnswer("La respuesta a la pregunta es la C", "B"), { chosen: "C", result: "wrong" });
  assert.deepEqual(proto.gradeOmegaXFormalAnswer("no sé", "B"), { chosen: null, result: "unknown" });
  assert.deepEqual(proto.gradeOmegaXFormalAnswer("entre la A y la B", "B"), { chosen: null, result: "unknown" }, "two letters are not an answer");
  assert.match(engine, /const grade = event === "student" && message \? gradeOmegaXFormalAnswer\(message, pendingFormal\.answer\)/);
  assert.match(engine, /formalQuestionRef\.current = null;/);
  const prompt = proto.buildOmegaXTurnPrompt({ topic: "x", title: "x", event: "student", message: "la C", transcript: "", board: "", formalResult: { id: "q1", chosen: "C", answer: "B", skill: "Inferencia" } });
  assert.match(prompt, /EVALUACIÓN AUTOMÁTICA DE LA PREGUNTA SABER 11 «q1»: eligió C; la correcta es B \(competencia: Inferencia\)/);
  // The route accepts only a letter and an id from the client.
  assert.match(classRoute, /const letter = \(input: unknown\) => typeof input === "string" && \/\^\[A-D\]\$\/\.test\(input\) \? input : null;/);
});

test("timer states: idle → reading → announcing → answering → completed, pause on top, a new id per question", () => {
  let paused = false;
  const log = [];
  const first = qtimer.createOmegaXQuestionTimer({ questionId: "q1", readingMs: 3_000, answerSeconds: 5, onClock: (clock) => log.push(clock), onReadingDone: () => undefined, onTimeout: () => undefined, isPaused: () => paused });
  assert.equal(first.state, "idle");
  first.start();
  first.tick();
  paused = true;
  first.tick();
  assert.equal(first.state, "paused");
  assert.equal(first.phase, "reading", "the underlying phase is kept");
  assert.equal(log[log.length - 1].paused, true, "the corner shows the pause");
  assert.equal(qtimer.formatOmegaXClock(log[log.length - 1]).prefix, "PAUSA · LECTURA");
  for (let i = 0; i < 20; i += 1) first.tick();
  assert.equal(first.seconds, 2, "no second lost while paused");
  paused = false;
  first.stop();
  assert.equal(first.state, "completed");
  first.start();
  assert.equal(first.state, "completed", "a finished timer is never restarted");
  const second = qtimer.createOmegaXQuestionTimer({ questionId: "q2", readingMs: 3_000, answerSeconds: 5, onClock: (clock) => log.push(clock), onReadingDone: () => undefined, onTimeout: () => undefined });
  second.start();
  assert.equal(log[log.length - 1].questionId, "q2");
  assert.match(engine, /questionId: formal\.question\.id,/);
  assert.match(engine, /data-question=\{clock\.questionId\}/);
});

// ── Part II: the booklet is a document ────────────────────────────────────

const question = (number, extra = {}) => ({ number, stem: "Enunciado de la pregunta " + number, options: ["uno", "dos", "tres", "cuatro"], ...extra });

test("a booklet has question pages and the answer sheet as its last page, with consistent numbering", () => {
  const one = proto.buildOmegaXBookletPages([question(27)]);
  assert.deepEqual(one.map((page) => [page.kind, page.folio]), [["question", 1], ["sheet", 2]]);
  assert.deepEqual(one[1].rows, [27]);
  const three = proto.buildOmegaXBookletPages([question(4), question(5), question(6, { marked: 2 })]);
  assert.deepEqual(three.map((page) => page.kind), ["question", "question", "question", "sheet"]);
  assert.deepEqual(three.map((page) => page.folio), [1, 2, 3, 4]);
  assert.deepEqual(three[3].rows, [4, 5, 6], "the sheet rows match the real question numbers");
  assert.deepEqual(three[3].marked, { 6: 2 });
  // A long mock: the sheet continues on more pages, and the last page is still a sheet.
  const many = proto.buildOmegaXBookletPages(Array.from({ length: 20 }, (_, index) => question(index + 1)));
  const sheets = many.filter((page) => page.kind === "sheet");
  assert.equal(sheets.length, 2);
  assert.deepEqual(sheets.map((page) => page.rows.length), [15, 5]);
  assert.equal(many[many.length - 1].kind, "sheet");
  assert.deepEqual(many.map((page) => page.folio), Array.from({ length: 22 }, (_, index) => index + 1));
});

test("the booklet action keeps several questions and their stimuli; numbers never repeat", () => {
  const action = proto.sanitizeOmegaXAction({
    a: "booklet", id: "cu1",
    questions: [
      { number: 12, context: CONTEXT, stem: STEM, options: ["A. uno", "B. dos", "C. tres", "D. cuatro"] },
      { number: 12, stem: "Según la tabla, ¿qué año tuvo más votos?", options: ["1946", "1948", "1950", "1953"], stimulus: { title: "Votos por año", headers: ["Año", "Votos"], rows: [["1946", "1.2 M"], ["1950", "1.0 M"]] } },
    ],
  });
  assert.deepEqual(action.pages.map((page) => page.kind), ["question", "question", "sheet"]);
  assert.deepEqual(action.pages.filter((page) => page.kind === "question").map((page) => page.number), [12, 13]);
  assert.deepEqual(action.pages[0].options, ["uno", "dos", "tres", "cuatro"], "letters are drawn by the page, not duplicated");
  assert.deepEqual(action.pages[1].stimulus.headers, ["Año", "Votos"]);
  assert.deepEqual(action.pages[2].rows, [12, 13]);
  // Pointing: a question's page, a folio, the answer sheet; never a page that is not there.
  assert.equal(proto.omegaXBookletPart(action, "q13"), "p2");
  assert.equal(proto.omegaXBookletPart(action, "p1"), "p1");
  assert.equal(proto.omegaXBookletPart(action, "sheet"), "p3");
  assert.equal(proto.omegaXBookletPart(action, "q99"), null);
  assert.equal(proto.omegaXBookletPart(action, "p9"), null);
});

test("case 3: the booklet looks like a document and showing it starts no clock", () => {
  assert.match(booklet, /spreads\.push\(\[pages\[index\], pages\[index \+ 1\] \?\? null\]\)/, "open spreads, two pages each");
  assert.match(booklet, /className="omx-booklet-spine"/);
  assert.match(booklet, /className="omx-booklet-edges is-left"/);
  assert.match(booklet, /className="omx-booklet-edges is-right"/);
  assert.match(booklet, /Última página/);
  assert.match(booklet, /data-omx-part=\{"p" \+ page\.folio\}/);
  assert.match(booklet, /aria-label=\{"Página " \+ page\.folio \+ ": hoja de respuestas"\}/);
  // Sized by its spreads, and it never touches the question clock.
  assert.match(engine, /const spreads = element\.booklet \? Math\.ceil\(element\.booklet\.pages\.length \/ 2\) : 0;/);
  const bookletCase = engine.slice(engine.indexOf('case "booklet":'), engine.indexOf('case "booklet":') + 500);
  assert.doesNotMatch(bookletCase, /setClock|createOmegaXQuestionTimer|awaitingAnswerRef/);
  assert.match(engine, /if \(element\.booklet\) \{\n\s+const page = omegaXBookletPart\(element\.booklet, action\.part\);/);
});

// ── Part III: the voice, line by line ─────────────────────────────────────

function fakeClock() {
  let now = 0;
  return { now: () => now, advance: (ms) => { now += ms; } };
}

test("every line ends with one reason, with generation and playback measured apart", () => {
  const clock = fakeClock();
  const line = metricsModule.createVoiceLineMetrics({ id: 7, words: 26, pace: 1.15, now: clock.now });
  line.engine("live");
  clock.advance(900); line.chunk(9_600);
  clock.advance(300); line.chunk(9_600);
  clock.advance(2_400); line.chunk(9_600);
  clock.advance(100); line.audible();
  line.played(10.4, 10.4);
  const report = line.end("completed");
  assert.equal(report.firstChunkMs, 900);
  assert.equal(report.chunks, 3);
  assert.equal(report.bytes, 28_800);
  assert.equal(report.maxChunkGapMs, 2_400, "the pause in generation is visible");
  assert.equal(report.effectiveWpm, 150, "26 words in 10.4 s heard");
  assert.equal(report.targetWpm, 150);
  assert.equal(line.end("stalled").reason, "completed", "one reason per line");
  for (const reason of ["no-audio", "stalled", "player-failed", "not-heard", "interrupted", "session-closed", "fallback-unavailable", "fallback-failed"]) {
    assert.ok(engine.includes('"' + reason + '"') || metricsModule.createVoiceLineMetrics({ id: 1, words: 1, pace: 1 }).end(reason).reason === reason);
  }
  assert.match(engine, /logVoiceLine\(metrics\.end\(reason\)\);/);
  assert.match(pcm, /callbacks\.onEnd\(spans\.length > 0, \{ scheduledSeconds: totalScheduled\(\), playedSeconds: heard\(\) \}\);/);
});

test("the fallback voice plays at the class's speed, never at an extreme one", () => {
  const rate = metricsModule.fallbackPlaybackRate;
  // A TTS clip at a natural 150 wpm, target 150 wpm: played as is.
  assert.equal(rate(25, 10, 1.15), 1);
  // The old fixed rate at the old default pace was 0.95 × 1.5 = 1.43.
  assert.ok(rate(25, 10, 1.5) <= 1.2, "never more than 20 % faster");
  // A slow clip is sped up a little, a fast one slowed a little — within 0.9–1.2.
  assert.equal(rate(25, 15, 1.15), 1.2);
  assert.equal(rate(25, 6, 1.15), 0.9);
  assert.equal(rate(1, 1, 1.15), 1, "too short to measure");
  assert.doesNotMatch(engine, /playbackRate = 0\.95 \* voiceRateRef\.current/);
  assert.match(engine, /const rate = fallbackPlaybackRate\(clipWords, player\.duration, voiceRateRef\.current\);/);
  assert.match(engine, /const DEFAULT_VOICE_RATE = 1\.15;/);
  assert.equal(live.OmegaXLiveVoice.pace, 1.15);
});

test("case 7: slow first audio, a cut line, a complete line, an interruption — no repetition, no overlap", () => {
  // A cut line: only the words not yet spoken are read again.
  const cut = new live.OmegaXLiveLine("La conjunción solo es verdadera cuando las dos proposiciones son verdaderas al mismo tiempo");
  const perWord = 2 * 24_000 * 60 / (130 * live.OmegaXLiveVoice.pace);
  cut.push(new Uint8Array(Math.round(perWord * 6)));
  cut.stalled = true;
  const tail = cut.remainingText();
  assert.ok(tail.length > 0 && !tail.startsWith("La conjunción"), "the start is not repeated");
  assert.ok("La conjunción solo es verdadera cuando las dos proposiciones son verdaderas al mismo tiempo".endsWith(tail));
  // A complete line is never read a second time.
  const whole = new live.OmegaXLiveLine("Una frase completa que llegó entera.");
  whole.push(new Uint8Array(Math.round(perWord * 8)));
  assert.equal(whole.remainingText(), "", "not stalled: nothing to recover");
  // In the engine: the tail starts only after the Live audio ended (no overlap),
  // an interruption is not "nothing heard", and nothing heard means one TTS of the whole line.
  assert.match(engine, /if \(stoppedHere \|\| settled\) return;/);
  assert.match(engine, /speechEndRef\.current = \(\) => \{ stoppedHere = true; handle\.stop\(\); unsubscribe\(\); interrupted\(\); \};/);
  assert.match(engine, /if \(!heard\) \{ wholeLineByTts\(line\.chunks\.length \? "player-failed" : "no-audio"\); return; \}/);
  assert.match(engine, /const interrupted = \(\) => finish\("interrupted"\);/);
  // A slow provider is capped; the class never waits forever.
  assert.match(engine, /window\.setTimeout\(\(\) => done\(null\), 15_000\)/);
  // A cancellation is never a provider failure (server side).
  assert.match(classRoute, /console\.info\("\[OmegaX Class\] Block cancelled by the student\."/);
});

// ── Parts IV–VII: plan, methodology, session state ────────────────────────

test("the block's plan is structured, internal and validated", () => {
  const plan = proto.sanitizeOmegaXAction({ a: "plan", goal: "que resuelva 2x + 3 = 11", known: "despejar", missing: "comprobar", approach: "problema", write: "pasos", visual: "table", question: "check", check: "que sustituya" });
  assert.deepEqual(plan, { a: "plan", goal: "que resuelva 2x + 3 = 11", approach: "problema", visual: "table", question: "check", known: "despejar", missing: "comprobar", write: "pasos", check: "que sustituya" });
  assert.equal(proto.sanitizeOmegaXAction({ a: "plan", goal: "x", approach: "rap", visual: "holograma", question: "examen" }).approach, "conceptual", "unknown values fall back, never crash");
  assert.equal(proto.sanitizeOmegaXAction({ a: "plan", goal: "x", approach: "rap", visual: "holograma", question: "examen" }).question, "none");
  assert.equal(proto.sanitizeOmegaXAction({ a: "plan", approach: "problema" }), null, "a plan needs a goal");
  // Never said, written or drawn.
  assert.match(engine, /case "plan":\n\s+case "assess":\n\s+\/\/ Internal decisions of the teacher: never said, written or drawn\.\n\s+break;/);
  assert.match(proto.OMEGAX_STREAM_SYSTEM_PROMPT, /PLAN DEL BLOQUE: es SIEMPRE la PRIMERA línea de cada bloque, interna/);
});

test("methodology by content: no rotation, no note quota, no question to fill silence", () => {
  const prompt = proto.buildOmegaXTurnPrompt({ topic: "x", title: "x", event: "continue", transcript: "", board: "", blockIndex: 7, blockFormat: 3 });
  assert.doesNotMatch(prompt, /FORMA DE CONTAR ESTE BLOQUE/, "the forced format rotation is gone");
  assert.match(prompt, /repetir uno está bien si es el correcto, rotar por rotar no/);
  assert.doesNotMatch(proto.OMEGAX_STREAM_SYSTEM_PROMPT, /Cada bloque escribe de 2 a 4 notas/);
  assert.match(proto.OMEGAX_STREAM_SYSTEM_PROMPT, /sin cuota fija/);
  assert.doesNotMatch(proto.OMEGAX_STREAM_SYSTEM_PROMPT, /abre cada subtema con un misterio/);
  assert.match(proto.OMEGAX_STREAM_SYSTEM_PROMPT, /PREGUNTA CUANDO LA RESPUESTA SIRVA, NO PARA RELLENAR SILENCIOS/);
  assert.equal(proto.omegaXLessonSection(3), proto.omegaXLessonSection(7), "no 'practice every fourth block'");
  // Each area has its own method.
  assert.match(proto.buildOmegaXSubjectLock("Matemáticas"), /ecuación original → qué se busca → transformación válida → un paso → comprobar sustituyendo/);
  assert.match(proto.buildOmegaXSubjectLock("Lectura Crítica"), /diferencia tema y tesis/);
  assert.match(proto.buildOmegaXSubjectLock("Sociales y Ciudadanas"), /no todo es una olla a presión/);
  assert.match(proto.buildOmegaXSubjectLock("Ciencias Naturales"), /estructura, función, proceso, condiciones, variables, evidencias y excepciones/);
  assert.match(proto.buildOmegaXSubjectLock("Inglés"), /corrige frases explicando el error/);
  // Formulas are explained before they are read.
  assert.match(proto.OMEGAX_STREAM_SYSTEM_PROMPT, /Antes de leer una fórmula, di qué significa/);
});

test("the session state stays compact and tells explained, understood and mistaken apart", () => {
  let state = session.createOmegaXSessionState();
  const act = (action) => { state = session.reduceOmegaXSession(state, proto.sanitizeOmegaXAction(action)); };
  act({ a: "plan", goal: "conjunción", approach: "conceptual", visual: "table", question: "check" });
  act({ a: "write", id: "h1", style: "heading", text: "Conjunción" });
  act({ a: "write", id: "e1", style: "text", text: "Ejemplo: llueve y hace frío." });
  act({ a: "table", id: "t1", title: "Tabla de P ∧ Q", kind: "and" });
  act({ a: "ask", text: "¿Cuándo es falsa la conjunción?" });
  state = session.answerOmegaXSession(state);
  act({ a: "assess", concept: "Conjunción", result: "partial", error: "cree que basta con una verdadera" });
  assert.deepEqual(state.explained, ["Conjunción"]);
  assert.deepEqual(state.examples, ["llueve y hace frío."]);
  assert.deepEqual(state.visuals, ["Tabla de P ∧ Q"]);
  assert.deepEqual(state.pending, []);
  assert.deepEqual(state.errors, ["Conjunción (cree que basta con una verdadera)"]);
  act({ a: "assess", concept: "Conjunción", result: "correct" });
  assert.deepEqual(state.understood, ["Conjunción"]);
  assert.deepEqual(state.errors, [], "a corrected mistake leaves the list");
  state = session.gradeOmegaXSession(state, "Inferencia", "wrong");
  assert.deepEqual(state.skills, ["Inferencia: falló"]);
  // Bounded however long the class runs.
  for (let i = 0; i < 300; i += 1) {
    act({ a: "plan", goal: "g" + i, approach: "problema", visual: "none", question: "none" });
    act({ a: "write", id: "h" + i, style: "heading", text: "Concepto número " + i });
    act({ a: "image", id: "i" + i, mode: "scene", prompt: "escena " + i, caption: "Escena " + i, scene: "Scene " + i });
  }
  const compact = session.compactOmegaXSession(state);
  assert.ok(compact.length < 1_400, "compact: " + compact.length + " chars");
  assert.ok(state.explained.length <= 16 && state.visuals.length <= 12 && state.approaches.length <= 6);
  assert.match(compact, /Explicado: .*Concepto número 299/);
  // The engine feeds it only with executed actions, and sends it every block.
  assert.match(engine, /sessionRef\.current = reduceOmegaXSession\(sessionRef\.current, action\);/);
  assert.match(engine, /session: compactOmegaXSession\(sessionRef\.current\),/);
  assert.match(classRoute, /session: clean\(body\?\.session, 1_400\),/);
});

// ── Part X: a long class, end to end ──────────────────────────────────────

test("case 8: fifteen blocks keep the area, never re-introduce, never stack clocks, warnings or images", async () => {
  const subjectLocks = new Set();
  const spoken = [];
  const notes = [];
  let state = session.createOmegaXSessionState();
  const timers = [];
  const images = imageJobs.createImageJobRegistry({ keyOf: (request) => (request.scene || request.prompt).toLowerCase(), release: () => undefined });
  let generations = 0;
  let droppedLines = 0;
  let droppedWarnings = 0;
  let duplicateImages = 0;
  let studentAnswer = "";

  for (let block = 0; block < 15; block += 1) {
    const prompt = proto.buildOmegaXTurnPrompt({ topic: "Lógica proposicional", title: "Conjunción", subject: "Matemáticas", event: block === 0 ? "start" : "continue", transcript: spoken.slice(-6).join("\n"), board: "", blockIndex: block, session: session.compactOmegaXSession(state) });
    subjectLocks.add(prompt.slice(0, prompt.indexOf("\n")));
    // The model "repeats itself" on purpose in some blocks: a greeting, a warning, a picture.
    const lines = [
      { a: "plan", goal: "bloque " + block, approach: block % 3 ? "problema" : "conceptual", visual: block % 5 === 1 ? "image" : "table", question: block === 9 ? "formal" : "none" },
      { a: "say", text: block % 4 === 0 ? "Hola, soy OmegaX y hoy vamos a ver la conjunción." : "Paso " + block + ": aplicamos la regla a un caso nuevo, el número " + block + "." },
      { a: "write", id: "w" + block, style: "warn", text: block % 2 ? "Ojo: la conjunción es falsa si al menos una proposición es falsa." : "Cuidado: confundir conjunción con disyunción en el caso " + block + "." },
      ...(block % 5 === 1 ? [{ a: "image", id: "img" + block, mode: "scene", prompt: "estudiantes resolviendo", caption: "Clase de lógica", scene: "Students solving a truth table on a board" }] : []),
      ...(block === 9 ? [
        { a: "write", id: "c9", q: "q9", style: "quote", text: CONTEXT },
        { a: "write", id: "s9", q: "q9", style: "text", text: STEM },
        { a: "write", id: "o9", q: "q9", style: "list", text: OPTIONS },
        { a: "ask", kind: "icfes", q: "q9", answer: "B", skill: "Inferencia", text: "Tienes un minuto y quince segundos." },
      ] : []),
    ];
    const actions = [];
    const parser = proto.createOmegaXLineParser((action) => actions.push(action));
    for (const line of lines) parser.push(JSON.stringify(line) + "\n");
    parser.end();
    for (const action of actions) {
      if ((action.a === "say" || action.a === "ask") && dedupe.isRepeatedLine(spoken, action.text)) { droppedLines += 1; continue; }
      if (action.a === "write" && dedupe.isRepeatedNote(notes, { text: action.text, style: action.style })) { droppedWarnings += 1; continue; }
      if (action.a === "image") {
        if (images.isDuplicate(action)) { duplicateImages += 1; continue; }
        images.prefetch(action, () => { generations += 1; return new Promise(() => undefined); });
      }
      if (action.a === "say" || action.a === "ask") spoken.push(action.text);
      if (action.a === "write") notes.push({ text: action.text, style: action.style, q: action.q });
      if (action.a === "ask" && action.kind === "icfes") {
        const formal = proto.validateOmegaXFormalQuestion(action, notes);
        assert.equal(formal.ok, true, "block 9 carries a complete question");
        timers.forEach((previous) => previous.stop());
        const timer = qtimer.createOmegaXQuestionTimer({ questionId: action.q, readingMs: 8_000, answerSeconds: 75, onClock: () => undefined, onReadingDone: () => undefined, onTimeout: () => undefined });
        timer.start();
        timers.push(timer);
        studentAnswer = "la B";
        const grade = proto.gradeOmegaXFormalAnswer(studentAnswer, formal.question.answer);
        state = session.gradeOmegaXSession(state, formal.question.skill, grade.result);
        timer.stop();
      }
      state = session.reduceOmegaXSession(state, action);
    }
  }
  await new Promise((resolve) => setTimeout(resolve, 0)); // let the prefetched generations start
  assert.equal(subjectLocks.size, 1, "the same area lock in all 15 blocks");
  assert.match([...subjectLocks][0], /Matemáticas/);
  assert.equal(spoken.filter((line) => line.startsWith("Hola, soy OmegaX")).length, 1, "the introduction is said once");
  assert.ok(droppedLines >= 3);
  assert.equal(notes.filter((note) => note.text.startsWith("Ojo: la conjunción es falsa")).length, 1, "the same warning once");
  assert.ok(droppedWarnings >= 6);
  assert.equal(generations, 1, "one picture for one scene");
  assert.equal(duplicateImages, 2);
  assert.equal(timers.length, 1, "one clock, only for the formal question");
  assert.ok(timers.every((timer) => timer.phase === "completed"), "no clock left running");
  assert.deepEqual(state.skills, ["Inferencia: acertó"], "the answer was not lost");
  assert.equal(state.blocks, 15);
  assert.ok(session.compactOmegaXSession(state).length < 1_400);
});
