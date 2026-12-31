import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

/** Transpiles a TS module to a data: URL; listed import specifiers are replaced by other URLs. */
async function load(relativePath, replacements = {}) {
  let source = (await readFile(new URL(relativePath, import.meta.url), "utf8")).replace(/\r\n?/g, "\n").replace(/^"use client";/, "");
  source = source.replace(/^import type[^\n]*\n/gm, "");
  for (const [specifier, url] of Object.entries(replacements)) source = source.split(JSON.stringify(specifier)).join(JSON.stringify(url));
  const output = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  return "data:text/javascript;base64," + Buffer.from(output).toString("base64");
}
const stub = (code) => "data:text/javascript;base64," + Buffer.from(code).toString("base64");

const errorsUrl = await load("../lib/ai/cloudflare-errors.ts");
const errors = await import(errorsUrl);
const cloudflare = await import(await load("../lib/ai/cloudflare-workers-ai.ts", {
  "server-only": stub("export {};"),
  "@/lib/ai/cloudflare-errors": errorsUrl,
  "@/lib/ai/workers-ai-stream": await load("../lib/ai/workers-ai-stream.ts"),
  "@/lib/supabase/admin": stub("export const supabaseAdmin = { rpc: async (...args) => globalThis.__omxRpc(...args) };"),
  "@/lib/ai/provider-free-tier": stub("export const readCloudflareCredentials = () => ({ accountId: 'a'.repeat(32), apiToken: 'test-token' }); export const isCloudflareWorkersAIFreeTierConfigured = () => true;"),
}));
const pipeline = await import(await load("../lib/ai/orby-illustration-pipeline.ts"));
const dedupe = await import(await load("../lib/ai/omegax-line-dedupe.ts"));
const board = await import(await load("../lib/ai/orby-board.ts", { "@/lib/ai/orby-illustration": await load("../lib/ai/orby-illustration.ts") }));
const proto = await import(await load("../lib/ai/omegax-stream-protocol.ts"));

const classSource = (await readFile(new URL("../components/aprender/OmegaXStuddyClass.tsx", import.meta.url), "utf8")).replace(/\r\n?/g, "\n");

// A real 1×1 PNG, as Workers AI returns it (base64 in result.image).
const PNG_1X1 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

function mockCloudflare(responses) {
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), init });
    const next = responses[Math.min(calls.length - 1, responses.length - 1)];
    return new Response(JSON.stringify(next.body), { status: next.status, headers: { "Content-Type": "application/json" } });
  };
  globalThis.__omxRpc = async () => ({ data: { allowed: true }, error: null });
  return calls;
}
const quiet = () => { const original = console.error; console.error = () => {}; return () => { console.error = original; }; };

// ── 5 · Cloudflare diagnosis ───────────────────────────────────────────────
test("Cloudflare failures are classified by their documented codes", () => {
  const c = errors.classifyCloudflareFailure;
  assert.equal(c({ status: 429, providerCode: 3036 }), "QUOTA_EXCEEDED");
  assert.equal(c({ status: 429, providerCode: 3040 }), "CAPACITY_UNAVAILABLE");
  assert.equal(c({ status: 410, providerCode: 5028 }), "MODEL_DEPRECATED");
  assert.equal(c({ status: 400, providerCode: 5007 }), "MODEL_NOT_FOUND");
  assert.equal(c({ status: 403, providerCode: 5035 }), "PAID_PLAN_REQUIRED");
  assert.equal(c({ status: 401, providerCode: 10000 }), "AUTH_FAILED");
  assert.equal(c({ status: 403, providerCode: 3023 }), "PERMISSION_DENIED");
  assert.equal(c({ status: 400, providerCode: 3003 }), "INVALID_REQUEST");
  assert.equal(c({ status: 429 }), "RATE_LIMITED");
  assert.equal(c({ status: 503 }), "UPSTREAM_ERROR");
  for (const kind of ["CAPACITY_UNAVAILABLE", "RATE_LIMITED", "TIMEOUT", "UPSTREAM_ERROR", "CONNECTION_FAILED"]) assert.equal(errors.isTransientCloudflareFailure(kind), true, kind);
  for (const kind of ["QUOTA_EXCEEDED", "PAID_PLAN_REQUIRED", "MODEL_DEPRECATED", "AUTH_FAILED", "PERMISSION_DENIED", "INVALID_REQUEST", "MODEL_NOT_FOUND"]) assert.equal(errors.isTransientCloudflareFailure(kind), false, kind);
  const fields = errors.cloudflareLogFields({ stage: "image", model: "@cf/x", status: 429, providerCode: 3040, kind: "CAPACITY_UNAVAILABLE", correlationId: "cf-1", attempt: 1 });
  assert.deepEqual(Object.keys(fields).sort(), ["attempt", "correlationId", "kind", "model", "providerCode", "stage", "status", "transient"].sort(), "no token, account id or prompt in logs");
});

test("FLUX.2 Klein generates and returns a valid image", async () => {
  const calls = mockCloudflare([{ status: 200, body: { success: true, result: { image: PNG_1X1 } } }]);
  const result = await cloudflare.generateWithCloudflareImage("A historical street scene", 4, { width: 1024, height: 768 });
  assert.equal(result.model, "@cf/black-forest-labs/flux-2-klein-4b");
  assert.equal(calls.length, 1);
  assert.match(calls[0].url, /\/ai\/run\/@cf\/black-forest-labs\/flux-2-klein-4b$/);
  const bytes = Buffer.from(result.image, "base64");
  assert.deepEqual([...bytes.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], "PNG signature");
});

test("a transient 3040 gets exactly one controlled retry", async () => {
  const restore = quiet();
  try {
    let calls = mockCloudflare([
      { status: 429, body: { success: false, errors: [{ code: 3040, message: "Capacity temporarily exceeded" }] } },
      { status: 200, body: { success: true, result: { image: PNG_1X1 } } },
    ]);
    const recovered = await cloudflare.generateWithCloudflareImage("scene", 4);
    assert.equal(calls.length, 2, "one retry, then success");
    assert.ok(recovered.image);

    calls = mockCloudflare([{ status: 429, body: { success: false, errors: [{ code: 3040 }] } }]);
    await assert.rejects(cloudflare.generateWithCloudflareImage("scene", 4), (error) => error.kind === "CAPACITY_UNAVAILABLE" && error.code === "RATE_LIMITED" && error.correlationId?.startsWith("cf-"));
    assert.equal(calls.length, 2, "never more than one retry");
  } finally { restore(); }
});

test("an exhausted free quota makes no extra calls and never reaches another provider", async () => {
  const restore = quiet();
  try {
    // Cloudflare's own daily allocation (3036): one call, no retry.
    let calls = mockCloudflare([{ status: 429, body: { success: false, errors: [{ code: 3036, message: "daily free allocation" }] } }]);
    await assert.rejects(cloudflare.generateWithCloudflareImage("scene", 4), (error) => error.code === "QUOTA_EXCEEDED");
    assert.equal(calls.length, 1);
    assert.ok(calls.every((call) => call.url.startsWith("https://api.cloudflare.com/")), "only Cloudflare is ever called");
    // The internal daily cap: zero inference calls.
    calls = mockCloudflare([{ status: 200, body: { success: true, result: { image: PNG_1X1 } } }]);
    globalThis.__omxRpc = async () => ({ data: { allowed: false }, error: null });
    await assert.rejects(cloudflare.generateWithCloudflareImage("scene", 4), (error) => error.code === "DAILY_BUDGET_EXCEEDED");
    assert.equal(calls.length, 0);
    // Retired model (5028) and auth (10000) are not retried either.
    calls = mockCloudflare([{ status: 410, body: { success: false, errors: [{ code: 5028 }] } }]);
    await assert.rejects(cloudflare.generateWithCloudflareImage("scene", 4), (error) => error.kind === "MODEL_DEPRECATED");
    assert.equal(calls.length, 1);
  } finally { restore(); }
  const route = (await readFile(new URL("../app/api/orby/generate-image/route.ts", import.meta.url), "utf8"));
  assert.doesNotMatch(route, /openai|replicate|stability|together\.ai|fal\.ai/i, "no paid image provider in the route");
});

test("the turn tutor reports the real failing stage instead of a generic message", async () => {
  const route = (await readFile(new URL("../app/api/lesson-tutor/route.ts", import.meta.url), "utf8")).replace(/\r\n?/g, "\n");
  assert.match(route, /code: "TUTOR_STAGE_FAILED",\n\s+stage: failureStage,\n\s+correlationId,/);
  assert.match(route, /error\.kind === "MODEL_DEPRECATED"/);
  assert.match(route, /error\.kind === "CAPACITY_UNAVAILABLE"/);
  assert.match(route, /replace\(\/\(Bearer\\s\+\)\?\[A-Za-z0-9_-\]\{32,\}\/g, "\[redacted\]"\)/, "secrets are redacted from the logged detail");
});

// ── 2 · Image pipeline ────────────────────────────────────────────────────
test("a historical scene produces a visual request even without «dibújalo»", () => {
  assert.equal(proto.omegaXTopicNeedsIllustration("Bogotazo"), true);
  assert.equal(proto.omegaXTopicNeedsIllustration("el 9 de abril de 1948"), true);
  assert.equal(proto.omegaXTopicNeedsIllustration("la célula animal"), true);
  assert.equal(proto.omegaXTopicNeedsIllustration("ecuaciones lineales"), false);
  const notesOnly = { version: 3, title: "El Bogotazo", blocks: [{ type: "text", text: "9 de abril de 1948" }, { type: "text", text: "Asesinato de Gaitán" }], visuals: [],
    layout: { aspectRatio: "16:9", pageCount: 2, elements: [
      { id: "b1", sequence: 1, kind: "block", index: 0, page: 0, x: 2, y: 2, width: 46, height: 20 },
      { id: "b2", sequence: 2, kind: "block", index: 1, page: 0, x: 2, y: 26, width: 46, height: 20 },
    ] } };
  const withSlot = board.ensureOrbyIllustrationRequest(notesOnly, { title: "El Bogotazo", alt: "Bogotá en 1948", request: "Escena real del Bogotazo en 1948" });
  const slot = withSlot.visuals.at(-1);
  assert.equal(slot.type, "illustration-request");
  const element = withSlot.layout.elements.at(-1);
  assert.equal(element.kind, "visual");
  assert.equal(element.page, 0, "placed beside the notes, not on a new page");
  assert.ok(element.x >= 48, "width first: to the right of the notes");
  // A board that already has an image is left alone.
  assert.equal(board.ensureOrbyIllustrationRequest(withSlot, { title: "x", alt: "x", request: "otra escena distinta" }), withSlot);
  const engine = classSource;
  assert.match(engine, /omegaXTopicNeedsIllustration\(topic \+ " " \+ title\)/);
  assert.match(engine, /block:visual-due/, "a class without visuals asks the next block for one");
});

function fakeSteps(overrides = {}) {
  const log = [];
  return {
    log,
    steps: {
      generate: async () => { log.push("generate"); return { base64: PNG_1X1 }; },
      decode: async (raw) => { log.push("decode"); return { bitmap: raw.base64 }; },
      show: async () => { log.push("show"); return "blob:local-1"; },
      store: async () => { log.push("store"); return "/api/orby/images?path=u%2F1.jpg"; },
      release: () => log.push("release"),
      wait: async () => {},
      ...overrides,
    },
  };
}

test("a storage failure never removes an image that was already generated", async () => {
  const { log, steps } = fakeSteps({ store: async () => { throw new pipeline.OrbyIllustrationError("Supabase caído", "storage"); } });
  const result = await pipeline.runOrbyIllustrationPipeline(steps);
  assert.equal(result.imagePath, "blob:local-1", "shown before storage runs");
  const stored = await result.stored;
  assert.equal(stored.error.stage, "storage");
  assert.deepEqual(log, ["generate", "decode", "show", "release"]);
  // Stored successfully: the durable path arrives afterwards.
  const ok = await pipeline.runOrbyIllustrationPipeline(fakeSteps().steps);
  assert.deepEqual(await ok.stored, { path: "/api/orby/images?path=u%2F1.jpg" });
});

test("a transient generation error gets one controlled retry; quota gets none", async () => {
  let attempts = 0;
  const transient = await pipeline.runOrbyIllustrationPipeline(fakeSteps({
    generate: async () => { attempts += 1; if (attempts === 1) throw pipeline.illustrationErrorFromResponse(502, { code: "IMAGE_CAPACITY_UNAVAILABLE", transient: true }); return { base64: PNG_1X1 }; },
  }).steps);
  assert.equal(transient.attempts, 2);
  attempts = 0;
  await assert.rejects(pipeline.runOrbyIllustrationPipeline(fakeSteps({
    generate: async () => { attempts += 1; throw pipeline.illustrationErrorFromResponse(502, { transient: true }); },
  }).steps), (error) => error.stage === "generate" && error.transient);
  assert.equal(attempts, 2, "never a third attempt");
  attempts = 0;
  await assert.rejects(pipeline.runOrbyIllustrationPipeline(fakeSteps({
    generate: async () => { attempts += 1; throw pipeline.illustrationErrorFromResponse(429, { code: "FREE_QUOTA_EXCEEDED", transient: false }); },
  }).steps), (error) => error.quota && !error.transient);
  assert.equal(attempts, 1, "quota: no extra inference");
  // Each stage reports itself.
  await assert.rejects(pipeline.runOrbyIllustrationPipeline(fakeSteps({ decode: async () => { throw new Error("bad bytes"); } }).steps), (error) => error.stage === "decode");
  await assert.rejects(pipeline.runOrbyIllustrationPipeline(fakeSteps({ show: async () => { throw new Error("canvas"); } }).steps), (error) => error.stage === "compress");
});

test("a failed illustration is never presented as drawn", async () => {
  const boardSource = (await readFile(new URL("../components/aprender/OrbyBoard.tsx", import.meta.url), "utf8")).replace(/\r\n?/g, "\n");
  assert.match(boardSource, /No se pudo dibujar \{visual\.title/);
  assert.match(boardSource, /Reintentar dibujo/);
  assert.match(classSource, /<span className="omx-image-failed-title">Sin ilustración<\/span>/);
  assert.doesNotMatch(classSource, /Sin ilustración: \{image\.caption\}/, "the caption of a failed drawing is not shown");
  assert.match(classSource, /image\.retryable && onRetryImage/);
  assert.doesNotMatch(classSource, /image\.status === "failed"\) \{\n\s+return image\?\.caption \? \(\n\s+<div[^>]*omx-style-text/, "no more caption-as-note for a failed drawing");
  const tutor = (await readFile(new URL("../components/aprender/LessonAITutor.tsx", import.meta.url), "utf8")).replace(/\r\n?/g, "\n");
  assert.match(tutor, /updateSlot\(\{ \.\.\.slot, status: "failed", error:/);
  assert.match(tutor, /function retryIllustrationByRequest\(/);
  const sanitized = board.sanitizeOrbyBoard({ version: 2, title: "Tema", blocks: [{ type: "text", text: "Nota breve" }, { type: "text", text: "Otra nota" }], visuals: [{ type: "illustration-request", title: "Gaitán", alt: "Escena del discurso", request: "Escena del discurso en el balcón", status: "failed", error: "Cloudflare ocupado" }],
    layout: { aspectRatio: "16:9", elements: [
      { id: "b1", sequence: 1, kind: "block", index: 0, x: 2, y: 2, width: 40, height: 20 },
      { id: "b2", sequence: 2, kind: "block", index: 1, x: 2, y: 30, width: 40, height: 20 },
      { id: "v1", sequence: 3, kind: "visual", index: 0, x: 50, y: 2, width: 46, height: 50 },
    ] } });
  assert.equal(sanitized?.visuals?.[0]?.error, "Cloudflare ocupado", "the failure reason survives saving and reloading");
});

// ── 3 · Width-first layout ────────────────────────────────────────────────
test("stages stacked onto new pages move into free room on earlier pages", () => {
  const layout = { aspectRatio: "16:9", pageCount: 3, elements: [
    { id: "a", sequence: 1, kind: "block", index: 0, page: 0, x: 2, y: 2, width: 46, height: 40 },
    { id: "b", sequence: 2, kind: "block", index: 1, page: 0, x: 2, y: 46, width: 46, height: 40 },
    { id: "c", sequence: 3, kind: "visual", index: 0, page: 1, x: 2, y: 2, width: 46, height: 50 },
    { id: "d", sequence: 4, kind: "block", index: 2, page: 2, x: 2, y: 2, width: 46, height: 30 },
  ] };
  const compact = board.compactOrbyBoardLayout(layout);
  const byId = Object.fromEntries(compact.elements.map((element) => [element.id, element]));
  assert.equal(byId.c.page, 0, "the drawing goes beside the notes");
  assert.ok(byId.c.x >= 48);
  assert.equal(byId.d.page, 0);
  assert.equal(compact.pageCount, 1, "no page is opened while the first one has room");
  // No overlaps, nothing dropped.
  assert.equal(compact.elements.length, layout.elements.length);
  for (const p of compact.elements) for (const q of compact.elements) {
    if (p === q || p.page !== q.page) continue;
    assert.ok(!(p.x < q.x + q.width && q.x < p.x + p.width && p.y < q.y + q.height && q.y < p.y + p.height), p.id + " overlaps " + q.id);
  }
  // A full page keeps its overflow on the next page.
  const full = { aspectRatio: "16:9", pageCount: 2, elements: [
    { id: "x", sequence: 1, kind: "block", index: 0, page: 0, x: 0, y: 0, width: 100, height: 100 },
    { id: "y", sequence: 2, kind: "block", index: 1, page: 1, x: 2, y: 2, width: 40, height: 30 },
  ] };
  assert.equal(board.compactOrbyBoardLayout(full).elements.find((element) => element.id === "y").page, 1);
  // Adding a new stage never moves the ones already placed.
  const grown = board.compactOrbyBoardLayout({ ...layout, pageCount: 4, elements: [...layout.elements, { id: "e", sequence: 5, kind: "block", index: 3, page: 3, x: 2, y: 2, width: 30, height: 20 }] });
  for (const id of ["a", "b", "c", "d"]) assert.deepEqual(grown.elements.find((element) => element.id === id), compact.elements.find((element) => element.id === id));
});

test("prompts ask for width-first composition; OmegaX keeps a drawing on its page", async () => {
  const start = await readFile(new URL("../lib/ai/orby-class-start.ts", import.meta.url), "utf8");
  assert.match(start, /ANCHO PRIMERO/);
  assert.doesNotMatch(start, /añade cada etapa nueva debajo/);
  const tutor = await readFile(new URL("../app/api/lesson-tutor/route.ts", import.meta.url), "utf8");
  assert.match(tutor, /COMPOSICIÓN ANCHO PRIMERO/);
  assert.doesNotMatch(tutor, /se muestra debajo de la anterior/);
  assert.match(classSource, /\?\? placeStack\(stacksRef\.current, /);
  const renderer = await readFile(new URL("../components/aprender/OrbyBoard.tsx", import.meta.url), "utf8");
  assert.match(renderer, /return raw \? compactOrbyBoardLayout\(raw\) : undefined;/);
});

// ── 4 · Repeated lines ────────────────────────────────────────────────────
test("repeated lines: exact, short, paraphrased — and legitimate continuations survive", () => {
  const history = [
    "El Bogotazo empezó el 9 de abril de 1948 con el asesinato de Jorge Eliécer Gaitán.",
    "¿Listo para el siguiente paso?",
    "La radio fue clave: desde allí se llamó a la gente a las calles.",
  ];
  const r = (line) => dedupe.isRepeatedLine(history, line);
  // exact (case, accents and punctuation ignored)
  assert.equal(r("el bogotazo empezo el 9 de abril de 1948 con el asesinato de jorge eliecer gaitan"), true);
  // short repeat right after
  assert.equal(r("¿Listo para el siguiente paso?"), true);
  assert.equal(r("Listo para el siguiente paso"), true);
  // paraphrase: same content, reordered, plural, fillers
  assert.equal(r("Bueno, con el asesinato de Jorge Eliécer Gaitán empezó el Bogotazo, el 9 de abril de 1948."), true);
  assert.equal(r("Las radios fueron clave: desde allí llamaron a las gentes a la calle."), true);
  // the start of a line said again
  assert.equal(r("El Bogotazo empezó el 9 de abril de 1948"), true);
  // legitimate continuations that add information
  assert.equal(r("El Bogotazo empezó el 9 de abril de 1948 y dejó miles de muertos y el centro de Bogotá en ruinas."), false);
  assert.equal(r("La radio clave fue la Radio Nacional, tomada por estudiantes y liberales."), false);
  assert.equal(r("Después vino el Frente Nacional, un pacto entre liberales y conservadores."), false);
  assert.equal(r("¿Y por qué mataron a Gaitán?"), false);
  // works across blocks: the window is the class, not the block
  const long = Array.from({ length: 30 }, (_, index) => "Frase de relleno número " + index + " con contenido distinto " + "abcdefghijklmnopqrstuvwxyz"[index % 26]);
  assert.equal(dedupe.isRepeatedLine([history[0], ...long], history[0]), true);
  // (the announcement of a formal question is exempt, two questions share it; so is a check asked again after a wrong answer)
  assert.match(classSource, /if \(!\(action\.a === "ask" && \(action\.kind === "icfes" \|\| again\)\) && isRepeatedLine\(recentLinesRef\.current, spoken\)\)/);
  assert.match(classSource, /recentLinesRef\.current = \[\.\.\.recentLinesRef\.current, spoken\]\.slice\(-40\)/);
});

test("Gemini Live reads each line through sendClientContent only", async () => {
  const live = (await readFile(new URL("../components/aprender/omegax-live-voice.ts", import.meta.url), "utf8")).replace(/\r\n?/g, "\n");
  assert.doesNotMatch(live, /this\.session\.sendRealtimeInput\(/, "realtime text (start-then-full repeats) is never sent");
  assert.match(live, /this\.session\.sendClientContent\(\{ turns: voiceTurns\(next\.text, next\.how\), turnComplete: true \}\);/);
});

// ── 1 · Engine selection ──────────────────────────────────────────────────
test("engine selection retries a transient probe failure and logs why", async () => {
  const tutor = (await readFile(new URL("../components/aprender/LessonAITutor.tsx", import.meta.url), "utf8")).replace(/\r\n?/g, "\n");
  assert.match(tutor, /if \(!result\.available && result\.transient && result\.status !== 0\) \{/);
  assert.match(tutor, /console\.warn\("\[OmegaX Engine\] Main engine unavailable\.", decision\)/);
  assert.doesNotMatch(tutor, /Clase en modo de respaldo \(/, "the technical reason stays in the console, not in front of the student");
  assert.match(tutor, /decision = decideEngine\(result\)/);
  const route = await readFile(new URL("../app/api/orby/studdy-stream/route.ts", import.meta.url), "utf8");
  assert.match(route, /CLOUDFLARE_NOT_CONFIGURED/);
});
