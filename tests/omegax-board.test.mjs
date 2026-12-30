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
const imageJobs = await load("../lib/ai/omegax-image-jobs.ts");
const sse = await load("../lib/ai/workers-ai-stream.ts");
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
  assert.match(engine, /const classSubject = useMemo\(\(\) => resolveIcfesClassSubject\(subject, topic \+ " " \+ title\)/);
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
  assert.match(engine, /misused === "image" && !imagesExhaustedRef\.current && classSubject\)/);
  // The failed drawing stops reserving its space and the model is told to summarise with a diagram.
  assert.match(engine, /stack\.id === stackId \? \{ \.\.\.stack, reserved: 0 \} : stack/);
  assert.match(engine, /ILUSTRACIÓN NO DISPONIBLE «/);
  assert.match(engine, /resume esa escena con un diagram: línea de tiempo, causas → hecho → consecuencias/);
});

test("a schematic drawing already delivered does not trigger a redundant illustration", () => {
  // Found in the browser run: empty blocks looped and each added an image.
  assert.match(engine, /delivered > 0 && generation === generationRef\.current\) \{\n\s+if \(visualDelivered\) \{/);
  assert.match(engine, /if \(!providerError && delivered === 0 && generation === generationRef\.current\) providerError = "empty";/);
  assert.match(engine, /action\.a === "image" \|\| action\.a === "plot" \|\| action\.a === "incline" \|\| action\.a === "sketch" \|\| action\.a === "diagram" \|\| action\.a === "table" \|\| action\.a === "science" \|\| action\.a === "draw"\) visualDelivered = true;/);
  assert.match(engine, /DRAWING_KINDS\.has\(element\.kind\) && element\.image\?\.status !== "failed"/);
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
  assert.match(engine, /if \(current && \(element\.style !== "heading" \|\| underTitle\) && canAppend\(stacksRef\.current, current, height, geometry\)\)/);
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
  assert.match(engine, /await lastWriteRef\.current;\n\s+if \(action\.style === "heading"\) await waitForArt\(generation\);\n[^\n]+sayingBlockRef\.current\) await lastSpeechRef\.current;\n\s+if \(generation !== generationRef\.current\) break;\n\s+\/\/ NEVER WRITING IN SILENCE/);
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
  assert.match(engine, /const parts = \[action, \.\.\.await gatherQuestion\(action, questionId, generation\)\];/);
});

test("the question stays visible: no camera move while answering, closed stack, clock after reading time", () => {
  assert.equal(layout.questionReadingMs("¿Cuál?"), 8_000, "never under 8 s");
  assert.equal(layout.questionReadingMs(Array.from({ length: 150 }, () => "palabra").join(" ")), 45_000);
  assert.equal(layout.questionReadingMs(Array.from({ length: 900 }, () => "palabra").join(" ")), 60_000);
  // The camera always follows the teacher (no lock, no "new content" button):
  // a question being answered is already on screen, and nothing new is written meanwhile.
  assert.doesNotMatch(engine, /setNewContentBelow|Nuevo contenido/);
  assert.match(engine, /stack\.id === questionStack \? \{ \.\.\.stack, closed: true \} : stack/);
  assert.match(engine, /readingMs: questionReadingMs\(questionTextRef\.current \|\| action\.text\),[\s\S]{0,120}answerSeconds: ICFES_ANSWER_SECONDS,/);
  assert.match(engine, /while \(timer\.phase === "reading" && live\(\)\) await waitForBoard\(200, generation\);/);
  // The old behaviour (camera tied to the newest column; overflow moving the question) is gone.
  assert.doesNotMatch(engine, /const activePage = Math\.floor\(\(columnCount - 1\)/);
  assert.doesNotMatch(engine, /moving\.has\(element\.id\) \? \{ \.\.\.element, col: nextCol \}/);
  // Every note she writes brings the camera back to her, even after a manual scroll.
  assert.match(engine, /if \(followed && \(!lookingAtRef\.current \|\| lookingAtRef\.current === followed\.id\)\) window\.requestAnimationFrame\(\(\) => followStack\(followed\)\);/);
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
  assert.doesNotMatch(proto.omegaXLessonSection(15), /CAPA|TALLER ICFES/, "no repeating layers of the same arc");
  assert.match(proto.omegaXLessonSection(5), /PROGRESIÓN/);
  // No calendar: every block after the opening gets the same guidance, and
  // practice is decided by the state of the class, not by the block number.
  assert.equal(proto.omegaXLessonSection(2), proto.omegaXLessonSection(3));
  assert.match(proto.omegaXLessonSection(3), /no por calendario/);
  // A long Saber 11 context text is not cut mid-word (found in the browser run).
  const long = "«" + "palabra ".repeat(80).trim() + "»";
  assert.equal(proto.sanitizeOmegaXAction({ a: "write", id: "t", text: long, style: "quote" }).text, long);
  // A question's notes carry a real id.
  assert.deepEqual(proto.sanitizeOmegaXAction({ a: "write", id: "w1", text: "A. 1948", style: "text", q: "q1" }), { a: "write", id: "w1", text: "A. 1948", style: "text", q: "q1" });
  assert.deepEqual(proto.sanitizeOmegaXAction({ a: "ask", kind: "icfes", q: "q1", text: "¿Cuál?" }), { a: "ask", text: "¿Cuál?", kind: "icfes", q: "q1" });
});

// ── Audit of the class video (Dec 2026) ───────────────────────────────────

// 1. Title and first note.
test("the first note goes right under the title, in the same zone — whatever the title's height", () => {
  // TITLE_STACK is open (not closed) and reserves its height before it is measured.
  assert.match(engine, /const TITLE_STACK: BoardStack = \{ id: "s-title", page: 0, zone: 0, span: 1, y: 0, height: 0, reserved: 64 \}/);
  assert.match(engine, /const underTitle = current\?\.id === TITLE_STACK\.id && !elementsRef\.current\.some/);
  for (const titleHeight of [0, 48, 64, 120]) {
    const title = { id: "s-title", page: 0, zone: 0, span: 1, y: 0, height: titleHeight, reserved: 64 };
    for (const note of [40, 96, 260]) {
      assert.equal(layout.canAppend([title], title, note, geometry), true, `title ${titleHeight}px + note ${note}px`);
      // The note starts below whichever is larger: measured title or reservation.
      const top = Math.max(titleHeight, 64) + geometry.gap;
      assert.ok(top + note <= geometry.pageHeight);
      assert.ok(top >= titleHeight, "never over the title");
    }
  }
  // A fresh board: nothing placed yet, the title stack is the only one.
  assert.equal(layout.lastBoardPage([]), 0);
});

// 2. Stacks of varied heights on boards of varied widths never overlap.
test("stacks of mixed heights and widths never overlap, never leave the page, never move", () => {
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const zones of [2, 3, 4]) {
    const g = { zones, pageHeight: 800, gap: 16 };
    const stacks = [];
    for (let i = 0; i < 40; i += 1) {
      const height = Math.round(40 + rand() * 520);
      const preferWide = rand() < 0.25;
      const place = layout.placeStack(stacks, { height, wideHeight: Math.round(height * 0.6), preferWide, currentPage: 0 }, g);
      const used = place.height ?? height;
      assert.ok(place.y + used <= g.pageHeight, "inside the page");
      assert.ok(place.zone + place.span <= zones, "inside the board");
      const placed = { id: "s" + i, page: place.page, zone: place.zone, span: place.span, y: place.y, height: used, reserved: used };
      const snapshot = JSON.stringify(stacks);
      for (const other of stacks) assert.equal(layout.stacksOverlap(placed, other), false, `${zones} zones: s${i} × ${other.id}`);
      stacks.push(placed);
      assert.equal(JSON.stringify(stacks.slice(0, -1)), snapshot);
    }
  }
});

// 3. Questions whole and readable, even on a narrow board.
test("a Saber 11 question is never split: it fits whole in one zone or across two, on any width", () => {
  for (const zones of [1, 2, 3]) {
    const g = { zones, pageHeight: 800, gap: 16 };
    const busy = [{ id: "n", page: 0, zone: 0, span: 1, y: 0, height: 500, reserved: 500 }];
    const place = layout.placeStack(busy, { height: 640, wideHeight: 420, preferWide: zones > 1, currentPage: 0, question: "q1" }, g);
    const used = place.height ?? 640;
    assert.ok(place.y + used <= g.pageHeight, `${zones} zones: the whole question fits on its page`);
    assert.equal(layout.stacksOverlap({ id: "q", ...place, height: used, reserved: used }, busy[0]), false);
  }
  // Nothing new is appended to a question's stack: it is closed when complete.
  const question = { id: "q", page: 0, zone: 1, span: 1, y: 0, height: 300, reserved: 300, closed: true, question: "q1" };
  assert.equal(layout.canAppend([question], question, 40, geometry), false);
});

// 4. Camera while reading and answering.
test("the camera follows the teacher and stops on a column edge, never cutting a column", () => {
  assert.match(engine, /let edge = Math\.max\(0, Math\.ceil\(\(right \+ margin - viewWidth\) \/ pitch\)\);/);
  assert.match(engine, /return Math\.round\(edge \* pitch \* camera\.boardScale\);/);
  // One long row of equal columns: no blank strip between screens.
  assert.match(engine, /const stackLeft = \(stack: BoardStack\) => sidePadding \+ \(stack\.page \* zoneCount \+ stack\.zone\) \* columnPitch;/);
  assert.equal(layout.questionReadingMs("¿Cuál?") >= 8_000, true);
});

const deferred = () => { let resolve, reject; const promise = new Promise((a, b) => { resolve = a; reject = b; }); return { promise, resolve, reject }; };
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));
function registry() {
  const events = [];
  const released = [];
  const jobs = imageJobs.createImageJobRegistry({
    keyOf: (r) => (r.scene || r.prompt).toLowerCase(),
    release: (result) => released.push(result.imagePath),
    timing: (event, data) => events.push([event, data.id]),
  });
  return { jobs, events, released };
}

// 5. Early generation.
test("an image starts generating when its action is parsed, before the teacher reaches it", async () => {
  const { jobs, events } = registry();
  const calls = [];
  const generate = (r, signal) => { calls.push(r.id); return new Promise(() => undefined, signal); };
  jobs.prefetch({ id: "i1", prompt: "Gaitán en la Séptima" }, generate);
  await tick();
  assert.deepEqual(calls, ["i1"], "the request left without waiting for the voice");
  assert.deepEqual(events[0], ["image:requested", "i1"]);
  jobs.prefetch({ id: "i1", prompt: "Gaitán en la Séptima" }, generate);
  await tick();
  assert.equal(calls.length, 1, "prefetch is idempotent per id");
  // The engine calls it from the parser, and for the inserted images too.
  assert.match(engine, /if \(action\.a === "image"\) \{\n\s+if \(isDuplicateImage\(action\)\)[^\n]+\n\s+timing\("image:received"[^\n]+\n\s+prefetchClassImage\(action\);/);
  assert.match(engine, /if \(request\.a === "image"\) prefetchClassImage\(request\);/);
  assert.doesNotMatch(engine, /const guaranteed: OmegaXAction/, "no image is invented from a heading any more");
});

// 6. Presentation only after the verbal intro.
test("the picture is shown only once its slot is presented (after the intro), with real timings", async () => {
  const { jobs, events } = registry();
  const gen = deferred();
  jobs.prefetch({ id: "i1", prompt: "a" }, () => gen.promise);
  gen.resolve({ imagePath: "blob:1", labels: [] });
  await tick();
  assert.ok(events.some(([e]) => e === "image:generated"), "generated before the teacher got there");
  assert.ok(!events.some(([e]) => e === "image:shown"), "but not shown yet");
  const shown = [];
  assert.equal(jobs.present("i1", { onReady: (r, info) => shown.push([r.imagePath, info]), onError: assert.fail }), true);
  await tick();
  assert.equal(shown[0][0], "blob:1");
  assert.equal(typeof shown[0][1].sinceRequestMs, "number");
  assert.equal(shown[0][1].waitedOnBoardMs >= 0, true);
  // In the engine the slot appears after the voice started and the previous note finished.
  assert.match(engine, /case "image": \{[\s\S]{0,520}await speechStartedRef\.current;\n\s+await lastWriteRef\.current;[\s\S]{0,1200}startClassImage\(action\.id, action\);/);
  assert.match(engine, /timing: \(event, data\) => timing\(event, data\)/);
});

// 7. Interruption and restart.
test("an interruption cancels only unshown images; a restart drops every late result and releases it", async () => {
  const { jobs, released } = registry();
  const shownGen = deferred();
  const pendingGen = deferred();
  const signals = {};
  jobs.prefetch({ id: "shown", prompt: "a" }, (r, signal) => { signals.shown = signal; return shownGen.promise; });
  jobs.prefetch({ id: "later", prompt: "b" }, (r, signal) => { signals.later = signal; return pendingGen.promise; });
  await tick();
  const ready = [];
  jobs.present("shown", { onReady: (r) => ready.push(r.imagePath), onError: () => undefined });
  assert.equal(jobs.cancelUnshown(), 1);
  assert.equal(signals.later.aborted, true, "the unshown request is cancelled");
  assert.equal(signals.shown.aborted, false, "the image on the board keeps loading");
  shownGen.resolve({ imagePath: "blob:shown" });
  pendingGen.resolve({ imagePath: "blob:late" });
  await tick(); await tick();
  assert.deepEqual(ready, ["blob:shown"]);
  assert.deepEqual(released, ["blob:late"], "the cancelled picture's object URL is released");
  // Restart: a job of the old class can never reach the new board.
  const old = deferred();
  jobs.prefetch({ id: "old", prompt: "c" }, () => old.promise);
  const late = [];
  jobs.present("old", { onReady: (r) => late.push(r), onError: () => undefined });
  jobs.cancelAll();
  old.resolve({ imagePath: "blob:old" });
  await tick(); await tick();
  assert.deepEqual(late, [], "nothing from the previous class appears");
  assert.ok(released.includes("blob:old"));
  assert.equal(jobs.present("old", { onReady: assert.fail, onError: assert.fail }), false);
  assert.match(engine, /forgetUnsaid\(\);\n\s+queueRef\.current = \[\];\n\s+clearAnswerTimer\(\);\n\s+stopSpeech\(\);\n\s+cancelUnshownImages\(\);/);
  assert.match(engine, /imageJobsRef\.current\?\.cancelAll\(\);/);
  assert.match(engine, /imageJobs\?\.cancelAll\(\);/, "unmount cancels too");
});

// 8. No duplicates.
test("the same illustration is not requested twice; a different scene is", () => {
  const { jobs } = registry();
  const never = () => new Promise(() => undefined);
  jobs.prefetch({ id: "i1", prompt: "Gaitán en la Séptima", scene: "Gaitán saliendo de su oficina" }, never);
  assert.equal(jobs.isDuplicate({ id: "i2", prompt: "otra", scene: "GAITÁN SALIENDO DE SU OFICINA" }), true);
  assert.equal(jobs.isDuplicate({ id: "i3", prompt: "Tranvía incendiado en Bogotá" }), false);
  assert.equal(jobs.isDuplicate({ id: "i1", prompt: "Gaitán en la Séptima", scene: "Gaitán saliendo de su oficina" }), false, "the same id is the same job, not a duplicate");
  // After an interruption the cancelled scene may be requested again.
  jobs.cancelUnshown();
  assert.equal(jobs.isDuplicate({ id: "i2", prompt: "otra", scene: "Gaitán saliendo de su oficina" }), false);
});

// 9. SVG fallback and compact failure.
test("a failed image falls back to its SVG sketch, or to a compact note that frees the slot; retry works", async () => {
  const { jobs } = registry();
  const failing = deferred();
  jobs.prefetch({ id: "i1", prompt: "a" }, () => failing.promise);
  const errors = [];
  jobs.present("i1", { onReady: assert.fail, onError: (e) => errors.push(e.message) });
  failing.reject(new Error("quota"));
  await tick(); await tick();
  assert.deepEqual(errors, ["quota"], "the error reaches the board with its reason");
  // Retry: the slot's old job is forgotten and a new one can start.
  jobs.forget("i1");
  const again = deferred();
  jobs.prefetch({ id: "i1", prompt: "a" }, () => again.promise);
  const ok = [];
  jobs.present("i1", { onReady: (r) => ok.push(r.imagePath), onError: assert.fail });
  again.resolve({ imagePath: "blob:retry" });
  await tick(); await tick();
  assert.deepEqual(ok, ["blob:retry"]);
  assert.match(engine, /const fallback = fallbackSketchesRef\.current\.get\(elementId\);\n\s+if \(fallback\) \{/);
  assert.match(engine, /stack\.id === stackId \? \{ \.\.\.stack, reserved: 0 \} : stack/, "no big empty space after a failure");
  assert.match(engine, /if \(typed\?\.quota\) imagesExhaustedRef\.current = true;/);
});

// 10. NDJSON over SSE, split anywhere.
function sseBytes(texts, { done = true } = {}) {
  const events = texts.map((text) => "data: " + JSON.stringify({ response: text }) + "\n\n").join("") + (done ? "data: [DONE]\n\n" : "");
  return new TextEncoder().encode(events);
}
function decodeAll(bytes, cut) {
  const out = [];
  let finished = 0;
  const decoder = sse.createWorkersAIStreamDecoder((event) => { if (event.kind === "text") out.push(event.text); else if (event.kind === "done") finished += 1; else out.push("ERR:" + event.message); });
  let at = 0;
  for (const size of cut) { if (at >= bytes.length) break; decoder.push(bytes.slice(at, at + size)); at += size; }
  if (at < bytes.length) decoder.push(bytes.slice(at));
  decoder.end();
  return { text: out.join(""), finished };
}
test("the Workers AI SSE decoder rebuilds NDJSON split at any byte, including inside UTF-8 and JSON", () => {
  const ndjson = '{"a":"say","text":"La célula se divide en mitosis — ¿ves?"}\n{"a":"write","id":"w1","text":"Ñandú: 2 células hijas","style":"text"}\n';
  const pieces = [ndjson.slice(0, 7), ndjson.slice(7, 23), ndjson.slice(23, 41), ndjson.slice(41)];
  const bytes = sseBytes(pieces);
  const whole = decodeAll(bytes, [bytes.length]);
  assert.equal(whole.text, ndjson);
  assert.equal(whole.finished, 1);
  for (const size of [1, 2, 3, 5, 7, 13]) {
    const result = decodeAll(bytes, Array.from({ length: bytes.length }, () => size));
    assert.equal(result.text, ndjson, "chunks of " + size + " bytes");
    assert.equal(result.finished, 1);
  }
  // Every NDJSON line parses back once the text is joined.
  assert.deepEqual(ndjson.trim().split("\n").map((line) => JSON.parse(line).a), ["say", "write"]);
  // CRLF framing, OpenAI-shaped chunks, a final event without a blank line.
  const crlf = new TextEncoder().encode('data: {"choices":[{"delta":{"content":"ho"}}]}\r\n\r\ndata: {"response":"la"}');
  assert.equal(decodeAll(crlf, [3, 4, 50, 9, 100]).text, "hola");
  // Empty stream and malformed events.
  assert.equal(decodeAll(new TextEncoder().encode(""), []).text, "");
  assert.equal(decodeAll(new TextEncoder().encode("data: {roto\n\ndata: [DONE]\n\n"), [5]).text, "");
  // A provider error inside the stream is reported, not swallowed.
  const err = decodeAll(new TextEncoder().encode('data: {"success":false,"errors":[{"code":3036,"message":"daily limit"}]}\n\n'), [10]);
  assert.match(err.text, /^ERR:/);
});

// 11. streamCloudflareText: progressive, cancellable, errors classified.
async function loadStreaming() {
  const transpile = (source) => ts.transpileModule(source.replace(/\r\n?/g, "\n"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  const url = (code) => "data:text/javascript;base64," + Buffer.from(code).toString("base64");
  const errors = url(transpile(await read("../lib/ai/cloudflare-errors.ts")));
  const decoder = url(transpile(await read("../lib/ai/workers-ai-stream.ts")));
  const freeTier = url('export const readCloudflareCredentials = () => ({ accountId: "' + "a".repeat(32) + '", apiToken: "test" }); export const isCloudflareWorkersAIFreeTierConfigured = () => true;');
  const admin = url("export const supabaseAdmin = { rpc: async (name, args) => { (globalThis.__omxRpc ??= []).push([name, args]); return globalThis.__omxRpcResult ?? { data: { allowed: true }, error: null }; } };");
  const source = (await read("../lib/ai/cloudflare-workers-ai.ts"))
    .replace('import "server-only";', "")
    .replace('"@/lib/ai/provider-free-tier"', JSON.stringify(freeTier))
    .replace('"@/lib/supabase/admin"', JSON.stringify(admin))
    .replace('"@/lib/ai/workers-ai-stream"', JSON.stringify(decoder))
    .replace('"@/lib/ai/cloudflare-errors"', JSON.stringify(errors));
  assert.doesNotMatch(source, /from "@\//, "every alias import was stubbed");
  return import(url(transpile(source)));
}
function streamingResponse(chunks, { gapMs = 0, status = 200 } = {}) {
  let cancelled = false;
  const body = new ReadableStream({
    async pull(controller) {
      if (cancelled) return;
      const next = chunks.shift();
      if (next === undefined) { controller.close(); return; }
      if (gapMs) await new Promise((resolve) => setTimeout(resolve, gapMs));
      controller.enqueue(typeof next === "string" ? new TextEncoder().encode(next) : next);
    },
    cancel() { cancelled = true; },
  });
  return { response: new Response(body, { status, headers: { "content-type": "text/event-stream" } }), wasCancelled: () => cancelled };
}
test("the Cloudflare fallback streams for real, stops when the client cancels and classifies errors", async () => {
  const cf = await loadStreaming();
  const realFetch = globalThis.fetch;
  try {
    // Progressive: each piece reaches onText as it arrives, before the end.
    const bytes = sseBytes(['{"a":"say","text":"Ho', 'la"}\n', '{"a":"say","text":"Año"}\n']);
    const parts = [bytes.slice(0, 11), bytes.slice(11, 40), bytes.slice(40, 41), bytes.slice(41)];
    const sent = [];
    globalThis.fetch = async (url, init) => { sent.push(JSON.parse(init.body)); return streamingResponse([...parts], { gapMs: 5 }).response; };
    const seen = [];
    const n = await cf.streamCloudflareText("sys", "user", { onText: (text) => seen.push(text) });
    assert.equal(seen.join(""), '{"a":"say","text":"Hola"}\n{"a":"say","text":"Año"}\n');
    assert.ok(seen.length >= 2, "delivered in several pieces, not one blob at the end");
    assert.equal(n, seen.join("").length);
    assert.equal(sent[0].stream, true);
    assert.ok(globalThis.__omxRpc.some(([name]) => name === "orby_reserve_cloudflare_neuron_budget"), "the free budget is reserved first");

    // Budget exhausted: no request to Cloudflare at all.
    globalThis.__omxRpcResult = { data: { allowed: false }, error: null };
    let fetched = false;
    globalThis.fetch = async () => { fetched = true; throw new Error("unexpected"); };
    await assert.rejects(cf.streamCloudflareText("s", "u", { onText: () => undefined }), (error) => error instanceof cf.CloudflareWorkersAIError);
    assert.equal(fetched, false);
    globalThis.__omxRpcResult = undefined;

    // Client cancellation: the body stops being read.
    const controller = new AbortController();
    const endless = Array.from({ length: 200 }, (_, i) => "data: " + JSON.stringify({ response: "x" + i }) + "\n\n");
    const live = streamingResponse(endless, { gapMs: 3 });
    globalThis.fetch = async () => live.response;
    const got = [];
    const pending = cf.streamCloudflareText("s", "u", { signal: controller.signal, onText: (text) => { got.push(text); if (got.length === 3) controller.abort(); } });
    await assert.rejects(pending, (error) => error.name === "AbortError");
    await tick();
    assert.ok(got.length < 10, "stopped consuming after the abort");
    assert.equal(live.wasCancelled(), true, "the upstream body was cancelled");

    // HTTP error from Cloudflare (quota): a classified error, no paid fallback.
    globalThis.fetch = async () => new Response(JSON.stringify({ success: false, errors: [{ code: 3036, message: "daily free allocation" }] }), { status: 429, headers: { "content-type": "application/json" } });
    await assert.rejects(cf.streamCloudflareText("s", "u", { onText: () => undefined }), (error) => error instanceof cf.CloudflareWorkersAIError);

    // Empty stream: an explicit error, not a silent empty class.
    globalThis.fetch = async () => streamingResponse(["data: [DONE]\n\n"]).response;
    await assert.rejects(cf.streamCloudflareText("s", "u", { onText: () => undefined }), (error) => error instanceof cf.CloudflareWorkersAIError);
  } finally {
    globalThis.fetch = realFetch;
  }
  const routeSource = await read("../app/api/orby/studdy-stream/route.ts");
  // The system prompt is the class one, or the answer-key one for a key request.
  assert.match(routeSource, /const systemPrompt = keyRequest \? OMEGAX_ANSWER_KEY_SYSTEM_PROMPT : composeOmegaXSystemPrompt\(OMEGAX_STREAM_SYSTEM_PROMPT, /);
  assert.match(routeSource, /streamCloudflareText\(systemPrompt \+ manner, userPrompt, \{[\s\S]{0,120}signal: request\.signal,[\s\S]{0,80}onText: \(text\) => parser\.push\(text\)/);
  assert.doesNotMatch(routeSource, /parser\.push\(await generateCloudflareText/);
});

// 12. Phrase dedupe without hiding new explanations.
test("voice dedupe drops repeats and stock transitions, but keeps explanations that add something", () => {
  const history = [
    "La mitosis es la división de una célula en dos células hijas idénticas.",
    "¡Vamos con la siguiente!",
    "En la anafase las cromátidas hermanas se separan hacia los polos.",
  ];
  const r = (line) => dedupe.isRepeatedLine(history, line);
  assert.equal(r("La mitosis es la división de una célula en dos células hijas idénticas."), true, "exact repeat");
  assert.equal(r("La mitosis divide una célula en dos hijas idénticas."), true, "reworded with nothing new");
  assert.equal(r("¡Vamos con la siguiente!"), true, "the same transition right after");
  assert.equal(r("En la telofase se forman dos núcleos nuevos y la célula se estrangula."), false, "a new stage is new information");
  assert.equal(r("La C es correcta porque en la anafase se separan las cromátidas; la B confunde la anafase con la metafase."), false, "explaining the answer and a distractor is kept");
  // Lines dropped by an interruption leave the memory, so the reply can say them.
  assert.match(engine, /const forgetUnsaid = useCallback\(\(\) => \{/);
  // The prompt asks for variety without forbidding the explanation of distractors.
  return read("../lib/ai/omegax-stream-protocol.ts").then((protoSource) => {
    assert.match(protoSource, /SIN REPETICIONES MECÁNICAS/);
    assert.match(protoSource, /explicas la correcta y los distractores relevantes/);
    assert.match(protoSource, /enséñalo completo UNA vez en la clase/);
    assert.match(protoSource, /ANUNCIA SOLO LO QUE VAS A MOSTRAR/);
    assert.doesNotMatch(protoSource, /ILUSTRAS EN CADA BLOQUE/);
    assert.match(protoSource, /REUTILÍZALO con "point" o "highlight"/);
  });
});

// ── Opening sequences, drawing placement and OmegaX art direction ─────────
const illustration = await load("../lib/ai/orby-illustration.ts");
const g3 = { zones: 3, pageHeight: 800, gap: 16 };
const titleStack = () => ({ id: "s-title", page: 0, zone: 0, span: 1, y: 0, height: 48, reserved: 64 });

// Simulates the engine's rule: opening drawing under the current open stack,
// its explanation under the drawing, everything else with the organizer.
function placeDrawing(stacks, anchor, height) {
  const place = layout.placeBelow(stacks, anchor, height, g3) ?? layout.placeStack(stacks, { height, currentPage: 0 }, g3);
  const stack = { id: "img", ...place, height: 0, reserved: place.height, closed: true };
  stacks.push(stack);
  return stack;
}

test("opening A: title → theory → drawing puts the drawing right under the theory, in the title's zone", () => {
  const title = titleStack();
  const stacks = [title];
  // Theory appended to the title stack (engine: canAppend + reserved grows).
  assert.equal(layout.canAppend(stacks, title, 90, g3), true);
  title.reserved = 64 + 90 + g3.gap;
  const drawing = placeDrawing(stacks, title, 280);
  assert.deepEqual([drawing.zone, drawing.y], [0, title.reserved + g3.gap], "under the theory, same zone");
  assert.notEqual(drawing.zone, 1, "never the centre of an empty board");
  assert.match(engine, /const opening = !elementsRef\.current\.some\(\(item\) => DRAWING_KINDS\.has\(item\.kind\)\);/);
  assert.match(engine, /closed: true, below: anchor, readingOrder: true \}\);/);
});

test("opening B: title → drawing → theory: drawing under the title, the theory under the drawing", () => {
  const title = titleStack();
  const stacks = [title];
  const drawing = placeDrawing(stacks, title, 280);
  assert.deepEqual([drawing.zone, drawing.y], [0, 64 + g3.gap]);
  const theory = layout.placeBelow(stacks, drawing, 120, g3);
  assert.deepEqual([theory.zone, theory.y], [0, drawing.y + 280 + g3.gap], "notes continue below the illustration");
  // (a new subtopic opens its own column instead of following the drawing)
  assert.match(engine, /stackId = openStack\(\{ height, below: element\.style !== "heading" && !freshColumn \? drawing : undefined, freshColumn, announces: element\.style === "heading" && announcesDrawing\(\) \}\)\.id;/);
  assert.match(engine, /belowDrawingRef\.current = stack\.id;/);
});

test("the loading slot is the final slot: reserved before generation, the picture replaces it in place", () => {
  // Slot added once (status loading) and then patched by id: same stack, no re-placement.
  assert.match(engine, /addElement\(\{ id: action\.id, kind: "image", image: \{ status: "loading"/);
  // (labels are checked word by word first, then the same slot is patched)
  assert.match(engine, /onReady: \(\{ imagePath, labels, note \}\) => \{\n\s+const checked = checkLabels\(labels, "route", request\.caption\);\n\s+patchElement\(elementId,/);
  assert.match(engine, /if \(found\) return current\.map\(\(item\) => item\.id === element\.id \? \{ \.\.\.found, \.\.\.element, marks: found\.marks, stack: found\.stack \}/, "an update keeps its stack");
  // A placed stack is never moved by later placements.
  const stacks = [titleStack()];
  const drawing = placeDrawing(stacks, stacks[0], 300);
  const before = JSON.stringify(drawing);
  for (let i = 0; i < 6; i += 1) {
    const p = layout.placeStack(stacks, { height: 200, currentPage: 0 }, g3);
    stacks.push({ id: "n" + i, ...p, reserved: p.height });
  }
  assert.equal(JSON.stringify(drawing), before);
});

test("after the opening the organizer still spreads the class over the columns", () => {
  const stacks = [titleStack()];
  placeDrawing(stacks, stacks[0], 300);
  const zones = new Set();
  for (let i = 0; i < 8; i += 1) {
    const p = layout.placeStack(stacks, { height: 220, currentPage: 0 }, g3);
    const s = { id: "n" + i, ...p, reserved: p.height };
    for (const other of stacks) assert.equal(layout.stacksOverlap(s, other), false);
    stacks.push(s);
    if (p.page === 0) zones.add(p.zone);
  }
  assert.deepEqual([...zones].sort(), [0, 1, 2], "all three columns are used");
  // Too tall to fit under the anchor → organizer, never off the page.
  const tall = layout.placeBelow([titleStack()], { ...titleStack(), reserved: 700 }, 300, g3);
  assert.equal(tall, null);
});

test("OmegaX scenes use hand-drawn textbook art direction, never photorealism; maps get the atlas style", () => {
  const bogotazo = { mode: "scene", scene: "A Bogotá street in April 1948 with an overturned streetcar, people running, burning buildings and a newspaper stand with headlines and a political banner.", elements: [] };
  const prompt = illustration.buildOrbyIllustrationPrompt(bogotazo, "omegax-class");
  assert.match(prompt, /Soft digital watercolor illustration with simple fine line art/, "history has its own hand");
  assert.match(prompt, /watercolor/);
  assert.doesNotMatch(prompt, /cinematic digital painting|near-photographic|volumetric light|Hyper-detailed|rendered in 3D/i);
  assert.doesNotMatch(prompt.split(" Soft digital")[0], /headlines|banner|newspaper/i, "writing-inviting props are made blank");
  assert.match(prompt, /plain blank/);
  assert.match(prompt, /no text, no letters, no numbers/);
  const map = illustration.buildOrbyIllustrationPrompt({ mode: "scene", scene: "A map of Colombia showing the Andes, the Magdalena river and the Caribbean coast.", elements: [] }, "omegax-class");
  assert.match(map, /illustrated atlas map/);
  const cell = illustration.buildOrbyIllustrationPrompt({ mode: "specimen", scene: "One animal cell cutaway with nucleus and mitochondria clearly separated.", elements: [{ description: "large violet nucleus", region: "center", label: "Núcleo" }] }, "omegax-class");
  assert.match(cell, /school biology or science manual plate/);
  assert.doesNotMatch(cell, /Núcleo/, "the Spanish label never reaches the pixels");
  // Long scenes never lose the style or the no-text clause.
  const long = illustration.buildOrbyIllustrationPrompt({ mode: "scene", scene: "A crowded colonial plaza ".repeat(60), elements: [] }, "omegax-class");
  assert.ok(long.endsWith(illustration.OMEGAX_CLASS_NO_TEXT + "."));
  // The route uses the OmegaX variant only for OmegaX.
  assert.match(route, /buildOrbyIllustrationPrompt\(brief, assistantName === "OmegaX" \? "omegax-class" : "orby"\)/);
});

test("Orby keeps its previous styles and prompt exactly", () => {
  const brief = { scene: "A plant cell with chloroplasts and a large central vacuole.", elements: [{ description: "green chloroplasts", region: "left", label: "Cloroplastos" }] };
  const plain = illustration.buildOrbyIllustrationPrompt(brief);
  assert.equal(plain, illustration.buildOrbyIllustrationPrompt(brief, "orby"));
  assert.ok(plain.endsWith(illustration.ORBY_ILLUSTRATION_STYLE + "."));
  assert.match(illustration.ORBY_SCENE_STYLE, /cinematic digital painting/, "Orby's own scene style is untouched");
  assert.ok(illustration.buildOrbyIllustrationPrompt({ ...brief, mode: "specimen" }).endsWith(illustration.ORBY_SPECIMEN_STYLE + "."));
});

test("labels are Spanish board callouts from the structured labels, never text inside the image", async () => {
  const protoSource = await read("../lib/ai/omegax-stream-protocol.ts");
  assert.match(protoSource, /La imagen NO lleva texto/);
  assert.match(protoSource, /los rótulos van en "labels" \(los dibuja la pizarra en español\)/);
  assert.match(protoSource, /APERTURA DE LA CLASE \(elige UNA según el tema/);
  assert.doesNotMatch(protoSource, /near-photographic|cinematic|hiperdetallado|realistic 3D cutaway/i);
  const brief = illustration.sanitizeOrbyIllustrationBrief({ mode: "specimen", scene: "An animal cell drawn as a textbook cutaway.", elements: [{ description: "large nucleus", region: "center", label: "Núcleo" }, { description: "mitochondria", region: "right", label: "Mitocondria" }] });
  assert.deepEqual(illustration.getOrbyIllustrationLabels(brief), [{ text: "Núcleo", region: "center" }, { text: "Mitocondria", region: "right" }]);
  const prompt = illustration.buildOrbyIllustrationPrompt(brief, "omegax-class");
  for (const label of ["Núcleo", "Mitocondria"]) assert.doesNotMatch(prompt, new RegExp(label));
});

test("a failed opening image keeps its SVG fallback in the same slot", () => {
  assert.match(engine, /patchElement\(elementId, \(element\) => \(\{ \.\.\.element, kind: "sketch", image: undefined, sketch: \{ title: fallback\.title, parts: fallback\.parts \}/);
  assert.doesNotMatch(engine, /kind: "sketch", image: undefined, stack:/, "the fallback never changes stack");
});

// ── Audit: composition, image timings, «Silencio», warnings, real questions ──
const proto2 = await load("../lib/ai/omegax-stream-protocol.ts");
const clientSource = await read("../components/aprender/orby-illustration-client.ts");
const css = await read("../app/globals.css");

function openingBoard(width, pageHeight) {
  const cols = layout.boardColumns(width);
  return { cols, g: { zones: cols.zones, pageHeight, gap: 16 } };
}

test("A at 1366×768: theory fills most of the column → the drawing stays under it (smaller) or moves down, never sideways", () => {
  const { cols, g } = openingBoard(1366, 600);
  const drawing = Math.round(cols.columnWidth * 0.8) + 36;
  const title = { id: "s-title", page: 0, zone: 0, span: 1, y: 0, height: 64, reserved: 64 + 16 + 180 };
  // The old path: placeBelow fails and the organizer picks the empty centre/right zone.
  assert.equal(layout.placeBelow([title], title, drawing, g), null, "it really does not fit at full size");
  const old = layout.placeStack([title], { height: drawing, currentPage: 0 }, g);
  assert.notEqual(old.zone, 0, "this was the bug: same page, another zone");
  const fixed = layout.placeInReadingOrder([title], title, drawing, g);
  assert.deepEqual([fixed.page, fixed.zone], [0, 0], "same column, right under the theory");
  assert.equal(fixed.y, title.reserved + g.gap);
  assert.ok(fixed.height < drawing && fixed.y + fixed.height <= g.pageHeight, "a smaller slot that fits the page");
  // No room left at all → next page, same column, top.
  const full = { ...title, reserved: 560 };
  const next = layout.placeInReadingOrder([full], full, drawing, g);
  assert.deepEqual([next.page, next.zone, next.y], [1, 0, 0]);
});

test("B: title → drawing → theory at 1920×1080 and 1366×768; the slot never changes once reserved", () => {
  for (const [w, h] of [[1920, 900], [1366, 600]]) {
    const { cols, g } = openingBoard(w, h);
    const title = { id: "s-title", page: 0, zone: 0, span: 1, y: 0, height: 64, reserved: 64 };
    const height = Math.round(cols.columnWidth * 0.8) + 36;
    const place = layout.placeInReadingOrder([title], title, height, g);
    assert.deepEqual([place.page, place.zone, place.y], [0, 0, 80], w + ": directly under the title");
    const drawing = { id: "img", ...place, height: 0, reserved: place.height, closed: true };
    const theory = layout.placeBelow([title, drawing], drawing, 120, g) ?? layout.placeStack([title, drawing], { height: 120, currentPage: 0 }, g);
    if (theory.page === 0 && theory.zone === 0) assert.equal(theory.y, drawing.y + drawing.reserved + g.gap, "the theory under the picture");
    // Loading surface and picture share the slot height.
    assert.equal(layout.drawingHeight(drawing, h), Math.min(Math.round(h * 0.9), Math.max(160, drawing.reserved - 36)));
  }
  assert.match(engine, /maxDrawingHeight=\{drawingHeight\(stack, usableHeight\)\}/);
  assert.match(engine, /style=\{\{ aspectRatio: image\.anchors\?\.length \? "2 \/ 1" : "4 \/ 3" \}\}/, "loading has the final aspect");
});

test("balanced columns: three at 1920 like Studdy, two on laptops, one on phones", () => {
  const hd = layout.boardColumns(1920);
  assert.equal(hd.zones, 3, "three columns use the board like Studdy");
  assert.ok(hd.columnWidth >= 480, "still a readable line at 1920");
  assert.ok(Math.abs(hd.sidePadding * 2 + hd.columnWidth * 3 + hd.columnGap * 2 - 1920) <= 1, "centred, no empty strip on one side");
  const laptop = layout.boardColumns(1366);
  assert.equal(laptop.zones, 2);
  assert.ok(Math.abs(laptop.sidePadding * 2 + laptop.columnWidth * 2 + laptop.columnGap - 1366) <= 1);
  assert.ok(laptop.columnWidth > 560, "the old 410 px columns left ~400 px empty at the right");
  assert.equal(layout.boardColumns(2560).zones, 3);
  const tablet = layout.boardColumns(1024);
  assert.equal(tablet.zones, 2);
  assert.ok(tablet.columnWidth >= 300);
  const portrait = layout.boardColumns(820);
  assert.ok(portrait.columnWidth >= 300 && portrait.zones === 2);
  const phone = layout.boardColumns(390);
  assert.equal(phone.zones, 1);
  assert.ok(phone.columnWidth <= 390 && phone.sidePadding >= 12);
  for (const w of [390, 820, 1024, 1366, 1920, 2560]) {
    const c = layout.boardColumns(w);
    assert.ok(c.sidePadding >= 12 && c.columnWidth * c.zones + c.columnGap * (c.zones - 1) + c.sidePadding * 2 <= w + 1, w + " fits");
  }
  assert.match(engine, /boardColumns\(viewport\.width\)/);
});

test("no generic card: the class never invents an image from a heading («Silencio»)", () => {
  assert.doesNotMatch(engine, /"Ilustración realista de: "/);
  assert.doesNotMatch(engine, /block:visual-guarantee/);
  assert.match(engine, /visualDue: visualDueRef\.current,/);
  const prompt = proto2.buildOmegaXTurnPrompt({ topic: "Bogotazo", title: "x", event: "continue", transcript: "", board: "", visualDue: true });
  assert.match(prompt, /APOYO VISUAL PENDIENTE/);
  assert.match(prompt, /No ilustres un título abstracto/);
  assert.doesNotMatch(proto2.buildOmegaXTurnPrompt({ topic: "Bogotazo", title: "x", event: "continue", transcript: "", board: "" }), /APOYO VISUAL PENDIENTE/);
});

test("caption, scene and narration match: one image per concrete moment; the narration goes with the request", () => {
  const prompt = proto2.OMEGAX_STREAM_SYSTEM_PROMPT;
  assert.match(prompt, /UNA IMAGEN = UN MOMENTO CONCRETO/);
  assert.match(prompt, /ferretería de época con machetes y varillas/);
  assert.match(prompt, /el "caption" nombra esa misma acción/);
  assert.match(prompt, /es mejor que una imagen que contradiga la explicación/);
  assert.match(engine, /const narration = lastSayRef\.current;/);
  assert.match(engine, /Lo que se está explicando: " \+ narration/);
  // No contradictory realism left in the class prompt.
  assert.doesNotMatch(prompt, /foto realista|ilustración realista ya armada|ILUSTRACIÓN REAL\b/);
});

test("conceptual warning dedupe: same distinction in other words is dropped; a new confusion is kept", () => {
  const w1 = { text: "Trampa ICFES: confundir el detonante coyuntural con las causas estructurales profundas.", style: "warn" };
  const w2 = { text: "Trampa ICFES: creer que el detonante creó el problema y no que solo lo liberó.", style: "warn" };
  const w3 = { text: "Trampa ICFES: creer que La Violencia partidista nació exclusivamente el 9 de abril y no que heredó odios sectarios rurales.", style: "warn" };
  assert.equal(dedupe.isRepeatedNote([w1], w2), true, "same distinction reworded");
  assert.equal(dedupe.isRepeatedNote([w1], w3), false, "a different confusion");
  assert.equal(dedupe.isRepeatedNote([w1], { text: "Ojo: invertir causa y efecto entre dos hechos.", style: "warn" }), false, "cause/effect alone is not the same warning");
  // Explicit concept keys win over the heuristic both ways.
  assert.equal(dedupe.isRepeatedNote([{ ...w1, concept: "detonante-vs-estructural" }], { text: "Diferencia clave: la chispa no es la pólvora.", style: "warn", concept: "detonante-vs-estructural" }), true);
  assert.equal(dedupe.isRepeatedNote([{ ...w1, concept: "a" }], { ...w2, concept: "b" }), false);
  // Explanations are never filtered by concept.
  assert.equal(dedupe.isRepeatedNote([w1], { text: "El detonante liberó tensiones estructurales acumuladas durante décadas.", style: "text" }), false);
  assert.deepEqual(proto2.sanitizeOmegaXAction({ a: "write", id: "w9", text: "x y z", style: "warn", c: "Detonante vs Estructural" }).c, "detonante-vs-estructural");
  assert.match(engine, /concept: action\.c/);
  assert.match(proto2.OMEGAX_STREAM_SYSTEM_PROMPT, /No encabeces todas con "Trampa ICFES"/);
});

test("analogies: one per concept, supported by a diagram or sketch, then mapped back to the real event", () => {
  const prompt = proto2.OMEGAX_STREAM_SYSTEM_PROMPT;
  assert.match(prompt, /UNA analogía principal por concepto \(no encadenes olla a presión, polvorín y TransMilenio/);
  assert.match(prompt, /un "diagram" \(presión acumulada → chispa → estallido\)/);
  assert.match(prompt, /después vuelve al hecho real/);
  assert.doesNotMatch(prompt, /analogía o metáfora .* también se ilustra con "image"/);
});

test("a real question waits: nothing after an ask is spoken; a closing «¿por qué crees…?» becomes an ask", () => {
  assert.equal(proto2.isQuestionToStudent("¿Por qué crees que el asesinato de un solo hombre incendió el país?"), true);
  assert.equal(proto2.isQuestionToStudent("¿Ves por qué culpar solo al nueve de abril es un error?"), true);
  assert.equal(proto2.isQuestionToStudent("¿Y qué pasó después? La ciudad ardió."), false, "answered by the teacher");
  assert.equal(proto2.isQuestionToStudent("¿Qué pasó después?"), false, "rhetorical, not addressed to the student");
  assert.match(engine, /if \(askedInBlock\) \{ timing\("line:after-ask-dropped"/);
  assert.match(engine, /if \(last\?\.a === "say" && isQuestionToStudent\(last\.text\)\) \{/);
  // While waiting, the class holds (timer armed only after she finished asking).
  assert.match(engine, /awaitingAnswerRef\.current = action\.text;\n\s+clearAnswerTimer\(\);/);
  assert.match(proto2.OMEGAX_STREAM_SYSTEM_PROMPT, /PREGUNTA REAL: es la ÚLTIMA acción del bloque/);
});

test("simulated images: loading → generated → shown, error and cancellation; prefetch once and never waits for the voice", async () => {
  const events = [];
  const released = [];
  const jobs = imageJobs.createImageJobRegistry({ keyOf: (r) => r.scene, release: (r) => released.push(r.imagePath), timing: (e, d) => events.push(e + ":" + d.id) });
  let calls = 0;
  const ok = deferred();
  const generate = () => { calls += 1; return ok.promise; };
  jobs.prefetch({ id: "a", scene: "ferretería asaltada" }, generate);
  jobs.prefetch({ id: "a", scene: "ferretería asaltada" }, generate);
  assert.equal(jobs.isDuplicate({ id: "b", scene: "ferretería asaltada" }), true);
  await tick();
  assert.equal(calls, 1, "one generation per scene");
  ok.resolve({ imagePath: "blob:a" });
  await tick();
  const shown = [];
  jobs.present("a", { onReady: (r) => shown.push(r.imagePath), onError: assert.fail });
  await tick();
  assert.deepEqual(shown, ["blob:a"]);
  const bad = deferred();
  jobs.prefetch({ id: "c", scene: "otra" }, () => bad.promise);
  const errors = [];
  jobs.present("c", { onReady: assert.fail, onError: (e) => errors.push(e.message) });
  bad.reject(new Error("capacity"));
  await tick(); await tick();
  assert.deepEqual(errors, ["capacity"]);
  const late = deferred();
  jobs.prefetch({ id: "d", scene: "tercera" }, () => late.promise);
  jobs.cancelUnshown();
  late.resolve({ imagePath: "blob:d" });
  await tick(); await tick();
  assert.deepEqual(released, ["blob:d"]);
  assert.deepEqual(events.filter((e) => e.startsWith("image:shown")), ["image:shown:a"]);
  // Prefetch is a plain call in the parser (no await): the voice is never blocked.
  assert.doesNotMatch(engine, /await prefetchClassImage/);
  // Stage timings: received → requested → response (server brief/generate/cache) → decoded → prepared → slot → shown.
  for (const stage of ["image:received", "image:slot"]) assert.match(engine, new RegExp('"' + stage + '"'));
  assert.match(clientSource, /mark\("response", \{/);
  assert.match(clientSource, /mark\("decoded"/);
  assert.match(clientSource, /mark\("prepared", \{ path: "direct" \}\)/, "scenes skip the canvas re-encode");
  assert.match(route, /timings: \{ briefMs, generateMs, cache: cacheUse \}/);
  assert.match(route, /"Server-Timing"/);
  // Loading surface: finite pencil frame, label, reduced motion respected.
  assert.doesNotMatch(engine, /Preparando ilustración/, "a loading slot shows dots, never words");
  assert.match(engine, /\{LOADING_DOTS\.map\(\(dot, index\) =>/);
  // The reserved slot keeps the picture's size while the colored dots pulse in it.
  assert.match(css, /\.omx-image-loading \{ display: grid; place-items: center;/);
  assert.match(css, /\.omx-image-loading span \{[^}]*animation: omx-dot/);
});

test("Orby is untouched by the OmegaX image changes", () => {
  assert.match(clientSource, /if \(input\.mode === "scene" && sourceBlob\)/, "the direct path is only for OmegaX class scenes");
  assert.match(illustration.ORBY_ILLUSTRATION_STYLE, /premium natural history textbook plate/);
});

// ── Saber 11 clock: reading → announcement → answering ────────────────────
const qtimer = await load("../lib/ai/omegax-question-timer.ts");

/** Simulated clock: the timer has no timers of its own, the test ticks it. */
function clockHarness({ readingMs = 15_000, answerSeconds = 75, typingGraceMs = 4_000 } = {}) {
  const log = [];
  let paused = false;
  let sinceTyped = Number.POSITIVE_INFINITY;
  const timer = qtimer.createOmegaXQuestionTimer({
    readingMs,
    answerSeconds,
    onClock: (clock) => log.push(clock ? "clock:" + clock.phase + ":" + clock.seconds : "clock:none"),
    onReadingDone: () => log.push("announce-starts"),
    onTimeout: () => log.push("timeout"),
    isPaused: () => paused,
    sinceLastTyped: () => sinceTyped,
    typingGraceMs,
  });
  return {
    timer, log,
    pause: (value) => { paused = value; },
    typedAgo: (ms) => { sinceTyped = ms; },
    ticks: (count) => { for (let i = 0; i < count; i += 1) timer.tick(); },
    face: () => qtimer.formatOmegaXClock({ phase: timer.phase, seconds: timer.seconds }),
  };
}

test("acceptance: a 15 s reading question — LECTURA 0:15 → 0:10 at 5 s → at 15 s the 1:15 clock and the announcement appear together", () => {
  const h = clockHarness({ readingMs: 15_000 });
  h.timer.start();
  // Second 0: the question is complete and the reading clock is already there.
  assert.deepEqual(h.log, ["clock:reading:15"]);
  assert.deepEqual(h.face(), { label: "0:15", prefix: "LECTURA", low: false, aria: "Tiempo de lectura: 15 segundos. Aún no empieza el tiempo para responder." });
  h.ticks(5);
  assert.equal(h.face().label, "0:10", "second 5");
  assert.equal(h.log.includes("announce-starts"), false, "nothing announced during reading");
  h.ticks(9);
  assert.equal(h.timer.phase, "reading");
  h.ticks(1);
  // Second 15: reading over. The clock shows 1:15 BEFORE the sentence starts.
  const clockIndex = h.log.indexOf("clock:announcing:75");
  const announceIndex = h.log.indexOf("announce-starts");
  assert.ok(clockIndex >= 0 && announceIndex === clockIndex + 1, "1:15 is on screen when the announcement begins");
  assert.equal(h.face().label, "1:15");
  // No hidden wait: the announcement ends and the real countdown starts.
  h.timer.announcementDone();
  assert.equal(h.timer.seconds, 75, "the announcement spends no answer time");
  h.ticks(1);
  assert.deepEqual([h.timer.phase, h.timer.seconds], ["answering", 74]);
  assert.equal(h.log.filter((entry) => entry === "clock:answering:74").length, 1);
});

test("the question is fully written before the reading phase, and reading has its own corner indicator", () => {
  const askCase = engine.slice(engine.indexOf('case "ask": {'), engine.indexOf('case "write": {'));
  assert.ok(askCase.indexOf("await lastWriteRef.current;") < askCase.indexOf("timer.start();"), "writing finished first");
  assert.ok(askCase.indexOf("stack, closed: true") < askCase.indexOf("timer.start();"), "the question stack is closed first");
  assert.match(engine, /timing\("question:reading", \{ seconds: timer\.seconds \}\)/);
  // Corner: its own label, not the answer clock.
  assert.match(engine, /\{face\.prefix \? <span className="omx-countdown-phase">\{face\.prefix\}<\/span> : null\}/);
  assert.match(engine, /clock\.phase === "reading" \? " is-reading" : ""/);
  assert.match(css, /\.omx-countdown\.is-reading \{/);
  assert.match(css, /\.omx-topbar \{ position: fixed; top: 18px; right: 22px;[^}]*display: flex;[^}]*gap: 10px;/, "clock beside the exit/options pill, no overlap");
  assert.doesNotMatch(css, /\.omx-countdown \{[^}]*animation/, "no entrance animation delaying the clock");
});

test("no answer time is spent while reading, and the announcement never comes first", () => {
  const h = clockHarness({ readingMs: 20_000, answerSeconds: 75 });
  h.timer.start();
  h.ticks(19);
  assert.deepEqual([h.timer.phase, h.timer.seconds], ["reading", 1]);
  assert.equal(h.log.some((entry) => entry.startsWith("clock:answering")), false);
  assert.equal(h.log.some((entry) => entry.startsWith("clock:announcing")), false);
  h.ticks(1);
  assert.deepEqual([h.timer.phase, h.timer.seconds], ["announcing", 75], "the full 1:15 survives the reading phase");
  // Announcing holds: ticks during the sentence do not consume the answer time.
  h.ticks(4);
  assert.equal(h.timer.seconds, 75);
  // In the engine the sentence is spoken only in the announcing phase.
  const askCase = engine.slice(engine.indexOf('case "ask": {'), engine.indexOf('case "write": {'));
  assert.ok(askCase.indexOf('while (timer.phase === "reading"') < askCase.indexOf("trackSpeech(speak(action.text"), "reading ends before the announcement");
  assert.match(askCase, /if \(!live\(\) \|\| timer\.phase !== "announcing"\) break;\n\s+timer\.announcementDone\(\);/);
  assert.doesNotMatch(askCase, /await waitForBoard\([^)]*\);\n\s+timer\.announcementDone/, "no hidden wait after the sentence");
});

test("answering during the reading phase leaves no stale countdown", () => {
  const h = clockHarness({ readingMs: 15_000 });
  h.timer.start();
  h.ticks(4);
  h.timer.stop();
  assert.equal(h.timer.phase, "completed");
  assert.equal(h.log[h.log.length - 1], "clock:none", "the corner clears");
  h.ticks(100);
  assert.equal(h.log.includes("timeout"), false, "no timeout from the abandoned question");
  assert.equal(h.log.some((entry) => entry.startsWith("clock:announcing")), false, "no announcement after answering");
  h.timer.announcementDone();
  assert.equal(h.timer.phase, "completed");
  // In the engine every exit stops the phase timer.
  assert.match(engine, /questionTimerRef\.current\?\.stop\(\);\n\s+questionTimerRef\.current = null;\n\s+setClock\(null\);/);
  assert.match(engine, /if \(!live\(\)\) \{ clearAnswerTimer\(\); return; \}\n\s+timer\.tick\(\);/);
});

test("pausing holds the exact time; the typing grace still protects the last second", () => {
  const h = clockHarness({ readingMs: 10_000, answerSeconds: 5 });
  h.timer.start();
  h.ticks(3);
  h.pause(true);
  h.ticks(30);
  assert.deepEqual([h.timer.phase, h.timer.seconds], ["reading", 7], "reading holds while paused");
  h.pause(false);
  h.ticks(7);
  h.timer.announcementDone();
  h.ticks(3);
  assert.deepEqual([h.timer.phase, h.timer.seconds], ["answering", 2]);
  h.pause(true);
  h.ticks(10);
  assert.equal(h.timer.seconds, 2, "answer seconds hold while paused");
  h.pause(false);
  h.ticks(1);
  assert.equal(h.timer.seconds, 1);
  // Still typing: the last second does not run out.
  h.typedAgo(500);
  h.ticks(5);
  assert.deepEqual([h.timer.phase, h.timer.seconds], ["answering", 1]);
  assert.equal(h.log.includes("timeout"), false);
  h.typedAgo(Number.POSITIVE_INFINITY);
  h.ticks(1);
  assert.deepEqual([h.timer.phase, h.log[h.log.length - 1]], ["completed", "timeout"]);
  assert.match(engine, /isPaused: \(\) => pausedRef\.current,/);
  assert.match(engine, /typingGraceMs: TYPING_GRACE_MS,/);
});

test("the ICFES clock is only for Saber 11 asks, and two questions never share a timer", () => {
  const askCase = engine.slice(engine.indexOf('case "ask": {'), engine.indexOf('case "write": {'));
  const icfes = askCase.slice(askCase.indexOf('if (formal?.ok) {'));
  const plain = askCase.slice(askCase.indexOf("armAnswerTimer(formalDegraded ? ICFES_ANSWER_SECONDS * 1_000 : ANSWER_WAIT_MS);") - 900);
  assert.match(icfes, /createOmegaXQuestionTimer\(\{/);
  assert.doesNotMatch(plain, /createOmegaXQuestionTimer|setClock/, "a normal question shows no ICFES clock");
  assert.match(plain, /armAnswerTimer\(formalDegraded \? ICFES_ANSWER_SECONDS \* 1_000 : ANSWER_WAIT_MS\);/, "its previous behaviour is kept (10 s), a keyless formal question gets 75 s without a clock");
  // Each question builds its own timer and only the current one may act.
  assert.match(icfes, /const live = \(\) => generation === generationRef\.current && awaitingAnswerRef\.current === answerKey && questionTimerRef\.current === timer;/);
  const first = clockHarness({ readingMs: 8_000, answerSeconds: 75 });
  const second = clockHarness({ readingMs: 8_000, answerSeconds: 75 });
  first.timer.start();
  first.ticks(3);
  first.timer.stop();
  second.timer.start();
  second.ticks(8);
  assert.deepEqual([second.timer.phase, second.timer.seconds], ["announcing", 75]);
  assert.equal(first.timer.phase, "completed");
  assert.equal(first.log.includes("timeout"), false);
});

test("the clock is announced to screen readers and shows a low-time state", () => {
  assert.match(engine, /role="timer" aria-live="off" aria-label=\{face\.aria\}/);
  const reading = qtimer.formatOmegaXClock({ phase: "reading", seconds: 12 });
  assert.match(reading.aria, /Aún no empieza el tiempo para responder/);
  const announcing = qtimer.formatOmegaXClock({ phase: "announcing", seconds: 75 });
  assert.match(announcing.aria, /El tiempo empieza cuando termine el anuncio/);
  assert.equal(announcing.low, false, "never low while frozen at 1:15");
  assert.deepEqual(qtimer.formatOmegaXClock({ phase: "answering", seconds: 75 }).label, "1:15");
  assert.equal(qtimer.formatOmegaXClock({ phase: "answering", seconds: 15 }).low, true);
  assert.equal(qtimer.formatOmegaXClock({ phase: "answering", seconds: 16 }).low, false);
  assert.equal(qtimer.formatOmegaXClock({ phase: "answering", seconds: 9 }).label, "0:09");
});

// ── Drawing scale and scientific labels ──────────────────────────────────
test("a drawing worth seeing big takes two zones under its theory, without changing column", () => {
  const g = { zones: 3, pageHeight: 900, gap: 16 };
  const theory = { id: "s1", page: 0, zone: 0, span: 1, y: 0, height: 200, reserved: 200 };
  // Before: placeBelow copied the anchor's span → one narrow column.
  assert.equal(layout.placeBelow([theory], theory, 300, g).span, 1);
  const wide = layout.placeInReadingOrder([theory], theory, 300, g, undefined, { height: 420, preferred: true });
  assert.deepEqual([wide.page, wide.zone, wide.span, wide.y], [0, 0, 2, 216], "two zones, same column start, under the theory");
  assert.equal(wide.height, 420);
  // The neighbouring zone busy at that height → one zone, still under the theory.
  const busy = [theory, { id: "s2", page: 0, zone: 1, span: 1, y: 180, height: 400, reserved: 400 }];
  const narrow = layout.placeInReadingOrder(busy, theory, 300, g, undefined, { height: 420, preferred: true });
  assert.deepEqual([narrow.zone, narrow.span, narrow.y], [0, 1, 216]);
  // One zone only (phone): never wider than the board.
  const phone = { zones: 1, pageHeight: 900, gap: 16 };
  const small = layout.placeInReadingOrder([theory], theory, 300, phone, undefined, { height: 420, preferred: true });
  assert.deepEqual([small.zone, small.span], [0, 1], "no widening with a single zone");
  assert.equal(layout.placeBelow([theory], theory, 300, phone, 2), null, "a two-zone slot never leaves the board");
  // Notes after the drawing continue below it.
  const drawing = { id: "img", page: 0, zone: 0, span: 2, y: 216, height: 0, reserved: 420, closed: true };
  const after = layout.placeBelow([theory, drawing], drawing, 120, g);
  assert.deepEqual([after.zone, after.span, after.y], [0, 2, 216 + 420 + g.gap]);
  assert.match(engine, /placeInReadingOrder\(stacksRef\.current, request\.below, request\.height, geometry, undefined,\n\s+request\.wideHeight \? \{ height: request\.wideHeight, preferred: Boolean\(request\.preferWide\), span: request\.wideSpan \} : undefined\)/);
  // A wide slot is rendered at the wide width and its reserved height.
  assert.equal(layout.drawingHeight(drawing, 900), Math.min(Math.round(900 * 0.72), 420 - 36));
});

test("scientific parts are labelled on the board and pointed at one by one, never written in the PNG", async () => {
  const prompt = proto2.OMEGAX_STREAM_SYSTEM_PROMPT;
  assert.match(prompt, /ROTULA LO QUE VAS A EXPLICAR POR PARTES/);
  assert.match(prompt, /mitocondria → membrana externa, membrana interna, crestas, matriz/);
  assert.match(prompt, /usa "point" con el id de esa etiqueta, una por frase/);
  assert.match(prompt, /De 3 a 5 etiquetas por ilustración/);
  assert.match(prompt, /Si la imagen es una escena[^.]*NO la rotules/);
  // Labels keep their x,y anchor and their English part; Spanish stays on the board.
  const action = proto2.sanitizeOmegaXAction({
    a: "image", id: "mit1", mode: "specimen", caption: "Mitocondria", prompt: "mitocondria",
    scene: "One mitochondrion drawn as a textbook cutaway with the outer membrane, the folded inner membrane and the matrix clearly separated.",
    labels: [
      { id: "ext", text: "Membrana externa", x: 14, y: 20, part: "outer membrane" },
      { id: "int", text: "Membrana interna", x: 40, y: 38, part: "folded inner membrane" },
      { id: "cre", text: "Crestas mitocondriales", x: 62, y: 30, part: "cristae folds" },
      { id: "mat", text: "Matriz mitocondrial", x: 50, y: 62, part: "inner matrix" },
    ],
  });
  assert.equal(action.labels.length, 4, "four parts kept with their own anchors");
  assert.deepEqual(action.labels.map((label) => [label.id, label.x, label.y]), [["ext", 14, 20], ["int", 40, 38], ["cre", 62, 30], ["mat", 50, 62]]);
  const image = illustration.buildOrbyIllustrationPrompt({ mode: "specimen", scene: action.scene, elements: action.labels.map((label) => ({ description: label.part, region: "center", label: label.text })) }, "omegax-class");
  for (const label of ["Membrana externa", "Crestas mitocondriales", "Matriz"]) assert.doesNotMatch(image, new RegExp(label));
  assert.match(image, /completely wordless image/);
  // point marks one label of an existing illustration instead of drawing again.
  assert.deepEqual(proto2.sanitizeOmegaXAction({ a: "point", target: "mit1", part: "cre" }), { a: "point", target: "mit1", part: "cre" });
  assert.match(engine, /element\.image\?\.anchors\?\.some\(\(label\) => label\.id === action\.part\)/);
});

test("one analogy per explanation, mapped back to the scientific term", () => {
  const prompt = proto2.OMEGAX_STREAM_SYSTEM_PROMPT;
  assert.match(prompt, /UNA SOLA ANALOGÍA POR EXPLICACIÓN/);
  assert.match(prompt, /célula = fábrica → mitocondria = central eléctrica de esa fábrica → ATP/);
  assert.match(prompt, /no metas un elemento nuevo sin decir qué representa/);
  assert.match(prompt, /La analogía acompaña la definición correcta, nunca la reemplaza/);
  assert.match(prompt, /NI PIZARRA VACÍA NI PIZARRA LLENA DE TEXTO/);
  assert.match(prompt, /señala ese fragmento con "highlight" o "circle" sobre la nota de la pregunta/);
});
