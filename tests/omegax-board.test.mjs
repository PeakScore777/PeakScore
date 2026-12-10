import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

async function load(relativePath) {
  const source = (await readFile(new URL(relativePath, import.meta.url), "utf8")).replace(/\r\n?/g, "\n").replace(/^import type[^\n]*\n/gm, "");
  const output = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  return import("data:text/javascript;base64," + Buffer.from(output).toString("base64"));
}
const read = async (path) => (await readFile(new URL(path, import.meta.url), "utf8")).replace(/\r\n?/g, "\n");

const subjects = await load("../lib/ai/icfes-subject.ts");
const layout = await load("../lib/ai/omegax-board-layout.ts");
const pipeline = await load("../lib/ai/orby-illustration-pipeline.ts");
const dedupe = await load("../lib/ai/omegax-line-dedupe.ts");
const engine = await read("../components/aprender/OmegaXStuddyClass.tsx");
const route = await read("../app/api/orby/generate-image/route.ts");

// ── Drawings ──────────────────────────────────────────────────────────────
test("Bogotazo without an explicit area is Sociales y Ciudadanas; an explicit area always wins", () => {
  const n = subjects.normalizeIcfesSubject;
  assert.equal(n("Preparación Saber 11", "Bogotazo"), "Sociales y Ciudadanas", "the generic label is not an area");
  assert.equal(n("", "el 9 de abril de 1948"), "Sociales y Ciudadanas");
  assert.equal(n("", "Jorge Eliécer Gaitán y la violencia bipartidista"), "Sociales y Ciudadanas");
  assert.equal(n("Sociales y Ciudadanas", "Bogotazo"), "Sociales y Ciudadanas");
  assert.equal(n("Preparación Saber 11", "mitosis"), "Ciencias Naturales");
  assert.equal(n("", "fotosíntesis"), "Ciencias Naturales");
  assert.equal(n("", "ecuaciones de segundo grado"), "Matemáticas");
  assert.equal(n("", "la tesis del texto y sus argumentos"), "Lectura Crítica");
  assert.equal(n("", "reading comprehension and vocabulary"), "Inglés");
  assert.equal(n("Matemáticas", "estadística del Bogotazo"), "Matemáticas", "explicit selection beats incidental words");
  assert.equal(n("Preparación Saber 11", "hola"), null, "unknown stays unknown (no guessing)");
  // The class resolves the area itself and never sends the generic label.
  assert.match(engine, /const classSubject = useMemo\(\(\) => normalizeIcfesSubject\(subject, topic \+ " " \+ title\)/);
  assert.match(engine, /subject: classSubject,/);
  assert.match(engine, /if \(!classSubject\) \{\n\s+patchElement\(elementId[^\n]*retryable: false/);
});

test("validation errors are permanent (no retry button); transient ones get one controlled retry", async () => {
  assert.match(route, /"SUBJECT_REQUIRED"/);
  assert.match(route, /category, transient: category === "connection" \|\| category === "capacity"/);
  const validation = pipeline.illustrationErrorFromResponse(400, { error: "No pude identificar el área", category: "validation", code: "SUBJECT_REQUIRED", transient: false });
  assert.equal(validation.category, "validation");
  assert.equal(validation.retryable, false);
  assert.equal(validation.stage, "validation");
  for (const category of ["auth", "permission", "configuration", "model", "quota"]) {
    assert.equal(pipeline.illustrationErrorFromResponse(400, { category, transient: true }).retryable, false, category + " is never retried");
  }
  const capacity = pipeline.illustrationErrorFromResponse(429, { code: "PROVIDER_TEMPORARILY_BUSY", category: "capacity", transient: true });
  assert.equal(capacity.retryable, true);
  assert.equal(capacity.quota, false, "a busy provider is not an exhausted quota");
  const quota = pipeline.illustrationErrorFromResponse(429, { code: "FREE_QUOTA_EXCEEDED", category: "quota", transient: false });
  assert.equal(quota.quota, true);
  assert.equal(quota.retryable, false);
  // One retry for transient, none for validation.
  let attempts = 0;
  await assert.rejects(pipeline.runOrbyIllustrationPipeline({
    generate: async () => { attempts += 1; throw validation; }, decode: async () => ({}), show: async () => "", wait: async () => {},
  }));
  assert.equal(attempts, 1);
  attempts = 0;
  const ok = await pipeline.runOrbyIllustrationPipeline({
    generate: async () => { attempts += 1; if (attempts === 1) throw capacity; return {}; }, decode: async () => ({}), show: async () => "blob:x", wait: async () => {},
  });
  assert.equal(ok.attempts, 2);
  assert.equal(ok.imagePath, "blob:x", "a successful generation reaches the board");
  // The board shows the retry only for recoverable failures.
  assert.match(engine, /retryable: Boolean\(typed\?\.retryable\)/);
  assert.match(engine, /\{image\.retryable && onRetryImage \?/);
  const tutor = await read("../components/aprender/LessonAITutor.tsx");
  assert.match(tutor, /retryable: Boolean\(failure\?\.retryable\)/);
  const board = await read("../components/aprender/OrbyBoard.tsx");
  assert.match(board, /retry && visual\.retryable !== false \?/);
});

test("a failed illustration keeps the SVG sketch it replaced; no SVG → compact note and a diagram next block", () => {
  assert.match(engine, /fallbackSketchesRef\.current\.set\(action\.id, action\);/);
  assert.match(engine, /if \(fallback\) \{\n[^\n]*\n\s+patchElement\(elementId, \(element\) => \(\{ \.\.\.element, kind: "sketch", image: undefined, sketch: \{ title: fallback\.title, parts: fallback\.parts \}/);
  // Later batches of the same sketch are kept as part of its fallback, not dropped.
  assert.match(engine, /if \(kept\) fallbackSketchesRef\.current\.set\(batch\.id,/);
  // With the quota spent (or no known area) the sketch is simply drawn.
  assert.match(engine, /omegaXSketchNeedsRealImage\(action\.parts\) && !imagesExhaustedRef\.current && classSubject\)/);
  // The failed drawing stops reserving its space and the model is told to summarise with a diagram.
  assert.match(engine, /stack\.id === stackId \? \{ \.\.\.stack, reserved: 0 \} : stack/);
  assert.match(engine, /ILUSTRACIÓN NO DISPONIBLE «/);
  assert.match(engine, /resume esa escena con un diagram: línea de tiempo, causas → hecho → consecuencias/);
});

test("a schematic drawing already delivered does not trigger a redundant illustration", () => {
  // Found in the browser run: empty blocks looped and each added an image.
  assert.match(engine, /delivered > 0 && !visualDelivered && autoImagesRef\.current < 2/);
  assert.match(engine, /if \(!providerError && delivered === 0 && generation === generationRef\.current\) providerError = "empty";/);
  assert.match(engine, /action\.a === "image" \|\| action\.a === "plot" \|\| action\.a === "incline" \|\| action\.a === "sketch" \|\| action\.a === "diagram"\) visualDelivered = true;/);
  assert.match(engine, /element\.kind === "image" && element\.image\?\.status !== "failed"\) \|\| element\.kind === "sketch" \|\| element\.kind === "diagram"/);
});

// ── Board ─────────────────────────────────────────────────────────────────
const geometry = { zones: 3, pageHeight: 800, gap: 16 };
function stack(id, place, height) {
  return { id, page: place.page, zone: place.zone, span: place.span, y: place.y, height, reserved: height };
}

test("a class uses left, centre, lower left and right by free space — not a fixed column order", () => {
  const stacks = [];
  const add = (id, height, extra = {}) => {
    const place = layout.placeStack(stacks, { height, currentPage: 0, ...extra }, geometry);
    stacks.push({ ...stack(id, place, height), ...(extra.closed ? { closed: true } : {}) });
    return place;
  };
  const a = add("left-top", 300);
  assert.deepEqual([a.page, a.zone, a.y], [0, 0, 0]);
  const b = add("centre", 420);
  assert.deepEqual([b.zone, b.y], [1, 0]);
  const c = add("right", 200);
  assert.deepEqual([c.zone, c.y], [2, 0]);
  const d = add("lower-left", 250);
  assert.deepEqual([d.zone, d.y], [2, 216], "the zone with the highest free spot wins (right is short)");
  const e = add("next", 200);
  assert.deepEqual([e.zone, e.y], [0, 316], "then back to the lower left");
  for (const p of stacks) for (const q of stacks) if (p !== q) assert.equal(layout.stacksOverlap(p, q), false, p.id + " × " + q.id);
});

test("continuations stay below their note when there is room, without jumping zones", () => {
  const first = { id: "s1", page: 0, zone: 0, span: 1, y: 0, height: 200, reserved: 200 };
  assert.equal(layout.canAppend([first], first, 300, geometry), true);
  assert.equal(layout.canAppend([first], first, 700, geometry), false, "does not overflow the page");
  const blocker = { id: "s2", page: 0, zone: 0, span: 1, y: 260, height: 100, reserved: 100 };
  assert.equal(layout.canAppend([first, blocker], first, 100, geometry), false, "never runs into a later stack");
  assert.equal(layout.canAppend([first], { ...first, closed: true }, 50, geometry), false, "drawings and finished questions take no more notes");
  assert.match(engine, /const titleOpeningNote = current\?\.id === TITLE_STACK\.id && !current\.closed;/);
  assert.match(engine, /if \(current && \(element\.style !== "heading" \|\| titleOpeningNote\) && canAppend\(stacksRef\.current, current, height, geometry\)\)/);
  assert.doesNotMatch(engine, /const TITLE_STACK: BoardStack = \{[^}]*closed: true/);
});

test("large drawings go across two zones only when a pair has room; otherwise one zone, no reserved columns", () => {
  const wide = layout.placeStack([], { height: 300, wideHeight: 520, preferWide: true, currentPage: 0 }, geometry);
  assert.equal(wide.span, 2);
  const busy = [
    { id: "a", page: 0, zone: 0, span: 1, y: 0, height: 700, reserved: 700 },
    { id: "b", page: 0, zone: 1, span: 1, y: 0, height: 700, reserved: 700 },
  ];
  const single = layout.placeStack(busy, { height: 300, wideHeight: 520, preferWide: true, currentPage: 0 }, geometry);
  assert.deepEqual([single.page, single.zone, single.span], [0, 2, 1], "fits in the free right zone instead of a new page");
  assert.doesNotMatch(engine, /reserveWideSlot|reservedColsRef|currentColRef/, "the old column reservation is gone");
});

test("placed stacks never move: a new page only when nothing fits", () => {
  const full = [0, 1, 2].map((zone) => ({ id: "z" + zone, page: 0, zone, span: 1, y: 0, height: 780, reserved: 780 }));
  const before = JSON.stringify(full);
  const next = layout.placeStack(full, { height: 200, currentPage: 0 }, geometry);
  assert.deepEqual([next.page, next.zone, next.y], [1, 0, 0]);
  assert.equal(JSON.stringify(full), before);
  // Writing finishes before the next note starts (notes wait for the previous one).
  assert.match(engine, /await lastWriteRef\.current;\n\s+if \(generation !== generationRef\.current\) break;\n\s+\/\/ NEVER WRITING IN SILENCE/);
});

// ── Questions ─────────────────────────────────────────────────────────────
test("a long question with four options is placed whole where it fits (centre or across two zones)", () => {
  const left = { id: "notes", page: 0, zone: 0, span: 1, y: 0, height: 560, reserved: 560 };
  // Does not fit under the notes on the left → the centre takes it.
  const centre = layout.placeStack([left], { height: 520, currentPage: 0 }, geometry);
  assert.deepEqual([centre.page, centre.zone, centre.y], [0, 1, 0]);
  // A very long one goes wide (text not squeezed) when two zones have room.
  const wide = layout.placeStack([left], { height: 760, wideHeight: 430, preferWide: true, currentPage: 0 }, geometry);
  assert.deepEqual([wide.page, wide.zone, wide.span], [0, 1, 2]);
  assert.match(engine, /const stack = openStack\(\{ height, wideHeight, preferWide: height > geometry\.pageHeight \* 0\.55, question: questionId \}\);/);
  assert.match(engine, /const currentPage = request\.question && board[\s\S]{0,180}Math\.floor\(board\.scrollTop \/ Math\.max\(1, board\.clientHeight\)\)/);
  assert.match(engine, /const parts = \[action, \.\.\.await gatherQuestion\(action, questionId, generation\)\];/);
});

test("the question stays visible: no camera move while answering, closed stack, clock after reading time", () => {
  assert.equal(layout.questionReadingMs("¿Cuál?"), 8_000, "never under 8 s");
  assert.equal(layout.questionReadingMs(Array.from({ length: 150 }, () => "palabra").join(" ")), 45_000);
  assert.equal(layout.questionReadingMs(Array.from({ length: 900 }, () => "palabra").join(" ")), 60_000);
  assert.match(engine, /const answering = Boolean\(awaitingAnswerRef\.current\);[\s\S]{0,260}const questionOnTargetPage = stacksRef\.current\.some\(\(stack\) => stack\.page === page && Boolean\(stack\.question\)\);[\s\S]{0,160}if \(answering \|\| questionOnTargetPage \|\| questionBeingPrepared/);
  assert.match(engine, /stack\.id === questionStack \? \{ \.\.\.stack, closed: true \} : stack/);
  assert.match(engine, /const readingMs = questionReadingMs\(questionTextRef\.current \|\| action\.text\);[\s\S]{0,200}await waitForBoard\(readingMs, generation\);[\s\S]{0,300}let remaining = ICFES_ANSWER_SECONDS;/);
  // The old behaviour (camera tied to the newest column; overflow moving the question) is gone.
  assert.doesNotMatch(engine, /const activePage = Math\.floor\(\(columnCount - 1\)/);
  assert.doesNotMatch(engine, /moving\.has\(element\.id\) \? \{ \.\.\.element, col: nextCol \}/);
  // Manual scrolling is respected and offered back with a button.
  assert.match(engine, /userScrolledAtRef\.current = Date\.now\(\);/);
  assert.match(engine, /Nuevo contenido abajo ↓/);
});

// ── Repetition ────────────────────────────────────────────────────────────
test("board dedupe: same note with another id, reworded warnings and tips — legitimate repeats survive", () => {
  const history = [
    { text: "La mitosis produce dos células hijas genéticamente idénticas a la madre.", style: "text" },
    { text: "Trampa: una opción verdadera que no responde lo que se pregunta.", style: "warn" },
    { text: "Truco: PMAT = profase, metafase, anafase, telofase.", style: "trick" },
    { text: "v = d / t", style: "formula" },
  ];
  const r = (note) => dedupe.isRepeatedNote(history, note);
  assert.equal(r({ text: "La mitosis produce dos células hijas genéticamente idénticas a la madre.", style: "text" }), true, "same note, other id");
  assert.equal(r({ text: "Trampa: opciones verdaderas que no responden a lo que se pregunta.", style: "warn" }), true, "same warning reworded");
  assert.equal(r({ text: "Truco: PMAT es profase, metafase, anafase y telofase.", style: "trick" }), true, "same tip again");
  assert.equal(r({ text: "Trampa: invertir causa y efecto entre dos hechos.", style: "warn" }), false, "a different warning");
  assert.equal(r({ text: "v = d / t", style: "formula" }), false, "formulas are reused");
  assert.equal(r({ text: "La mitosis produce dos células hijas genéticamente idénticas a la madre.", style: "text", correcting: true }), false, "re-stating while correcting an answer is allowed");
  assert.equal(r({ text: "La mitosis produce dos células hijas idénticas y la meiosis cuatro células haploides distintas.", style: "text" }), false, "an explanation that adds information");
  assert.match(engine, /if \(isRepeatedNote\(boardNotesRef\.current, note\)\) \{/);
  assert.match(engine, /if \(action\.a === "image"\) prepareClassImage\(action\.id, action\);/);
  assert.match(engine, /prepareClassImage, title, topic, wake/);
  assert.match(engine, /if \(prepared.visible \|\| elementsRef.current.some\(\(element\) => element.id === id\)\) continue;/);
});

test("prefetch sees pending visuals; the lesson is a progression, not a fixed ten-section cycle", async () => {
  assert.match(engine, /item\.a === "image" \? "Ilustración en preparación: " \+ item\.caption/);
  assert.match(engine, /item\.a === "sketch" \? "Dibujo en preparación: " \+ item\.title/);
  assert.match(engine, /item\.a === "plot" \? "Gráfica en preparación: "/);
  const protoSource = await read("../lib/ai/omegax-stream-protocol.ts");
  const output = ts.transpileModule(protoSource, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  const proto = await import("data:text/javascript;base64," + Buffer.from(output).toString("base64"));
  const prompt = proto.OMEGAX_STREAM_SYSTEM_PROMPT;
  assert.doesNotMatch(prompt, /cada bloque deja en la pizarra al menos un tip/);
  assert.doesNotMatch(prompt, /cierra el bloque con UN "ask"/);
  assert.match(prompt, /no cierres cada bloque con una pregunta/);
  assert.match(prompt, /la selección múltiple no va en cada bloque/);
  assert.match(prompt, /No recites los cinco pasos en todas las preguntas/);
  assert.match(prompt, /no fuerces una ilustración en cada bloque/);
  assert.doesNotMatch(prompt, /úsalo en voz alta cada vez/);
  assert.doesNotMatch(proto.omegaXLessonSection(15), /CAPA|TALLER ICFES/, "no repeating layers of the same arc");
  assert.match(proto.omegaXLessonSection(5), /PROGRESIÓN/);
  // Consecutive blocks get different suggestions about questions.
  assert.notEqual(proto.omegaXLessonSection(2), proto.omegaXLessonSection(3));
  // A long Saber 11 context text is not cut mid-word (found in the browser run).
  const long = "«" + "palabra ".repeat(80).trim() + "»";
  assert.equal(proto.sanitizeOmegaXAction({ a: "write", id: "t", text: long, style: "quote" }).text, long);
  // A question's notes carry a real id.
  assert.deepEqual(proto.sanitizeOmegaXAction({ a: "write", id: "w1", text: "A. 1948", style: "text", q: "q1" }), { a: "write", id: "w1", text: "A. 1948", style: "text", q: "q1" });
  assert.deepEqual(proto.sanitizeOmegaXAction({ a: "ask", kind: "icfes", q: "q1", text: "¿Cuál?" }), { a: "ask", text: "¿Cuál?", kind: "icfes", q: "q1" });
});


test("Cloudflare Gemma stream extracts SSE deltas and the class route no longer buffers the complete turn", async () => {
  const sse = await load("../lib/ai/cloudflare-sse.ts");
  const delta = JSON.stringify({ choices: [{ delta: { content: '{"a":"say","text":"Hola"}' } }] });
  assert.equal(sse.extractCloudflareTextDelta(delta), '{"a":"say","text":"Hola"}');
  assert.equal(sse.extractCloudflareTextDelta('{"response":"hola"}'), "hola");
  assert.equal(sse.extractCloudflareTextDelta("[DONE]"), null);
  const cloudflare = await read("../lib/ai/cloudflare-workers-ai.ts");
  const streamRoute = await read("../app/api/orby/studdy-stream/route.ts");
  assert.match(cloudflare, /export async function streamCloudflareText/);
  assert.match(cloudflare, /stream: true/);
  assert.match(streamRoute, /await streamCloudflareText\([\s\S]{0,220}parser\.push\(chunk\)/);
  assert.doesNotMatch(streamRoute, /parser\.push\(await generateCloudflareText/);
});
