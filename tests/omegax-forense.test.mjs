import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ts from "typescript";
import { createClassEventLog, eventTypeOf } from "../lib/ai/omegax-class-events.ts";
import { charsAt, heardWords, lineReducer, newLine, restOfLine } from "../lib/ai/omegax-line-state.ts";
import { cloudAfter, cloudMay, cloudOff, cloudReady, decideEngine, requestFailure, retryDelayMs } from "../lib/ai/omegax-recovery.ts";
import { checkQuestion, completeQuestion, questionRedoDirective } from "../lib/ai/omegax-question-contract.ts";
import { feedbackDirective } from "../lib/ai/omegax-question-feedback.ts";
import { betterPicture, imageCheckPrompt, publishable, readImageCheck } from "../lib/ai/omegax-image-check.ts";
import { archivePhotoFor } from "../lib/ai/omegax-photo-archive.ts";
import { failedPictureText } from "../lib/ai/omegax-image-talk.ts";
import { karaokeSubtitle, progressSubtitle, pushSubtitle } from "../lib/ai/omegax-subtitles.ts";
import { isRepeatedLine } from "../lib/ai/omegax-line-dedupe.ts";

/**
 * THE FORENSIC REPAIR, defect by defect (docs/OMEGAX-FORENSIC-REPAIR.md). Unit tests with invented inputs: they prove what the
 * program decides. They do NOT prove that Gemini Live, Cloudflare or Supabase answer: no provider is called here.
 */
let loads = 0;
const load = async (path) => {
  const source = (await readFile(new URL(path, import.meta.url), "utf8")).replace(/^import type[^\n]*\n/gm, "").replace(/^import \{ tapVoice[^\n]*\n/m, "const tapVoice = () => () => undefined;\n").replace(/^import \{[^\n]*omegax-voice-trace";\n/m, (await readFile(new URL("../lib/ai/omegax-voice-trace.ts", import.meta.url), "utf8")).replace(/^export /gm, "") + "\n");
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  return import("data:text/javascript;base64," + Buffer.from(js).toString("base64") + "#" + (loads += 1));
};
const LINE = "Gaitán hablaba en la plaza, y la gente lo seguía porque prometía un país distinto.";

// ── A. Session and engine ──
const { isAuthOutage, requireUser, authMessage } = await load("../lib/supabase/require-user.ts");
const { extractCloudflareText } = await load("../lib/ai/cloudflare-response.ts");
const lessonTutorSource = await readFile(new URL("../components/aprender/LessonAITutor.tsx", import.meta.url), "utf8");
const client = (answers) => { let calls = 0; return { get calls() { return calls; }, auth: { getUser: async () => { const a = answers[Math.min(calls, answers.length - 1)]; calls += 1; if (typeof a === "function") return a(); return a; } } }; };
const none = (error) => ({ data: { user: null }, error });
test("A1 · Supabase inalcanzable es 503 pasajero, nunca «inicia sesión»", async () => {
  const down = client([none({ name: "AuthRetryableFetchError", status: 0 })]);
  assert.deepEqual((await requireUser(down)).failure, { status: 503, reason: "AUTH_UNREACHABLE", transient: true });
  assert.equal(down.calls, 2, "se pregunta otra vez antes de rendirse");
  const slow = client([() => new Promise(() => undefined)]);
  const at = Date.now(); assert.equal((await requireUser(slow, { timeoutMs: 40 })).failure.status, 503); assert.ok(Date.now() - at < 1_000, "no espera los 10,7 s de antes");
  assert.equal((await requireUser(client([none({ status: 0, name: "AuthRetryableFetchError" }), { data: { user: { id: "u" } }, error: null }]))).user.id, "u", "un tropiezo no le cuesta la clase");
  assert.doesNotMatch(authMessage({ transient: true }, "Inicia sesión."), /sesión/);
});
test("A2 · token vencido o sin sesión: 401 de verdad y una sola pregunta", async () => {
  const gone = client([none({ name: "AuthApiError", status: 403 })]);
  assert.deepEqual((await requireUser(gone)).failure, { status: 401, reason: "UNAUTHENTICATED", transient: false }); assert.equal(gone.calls, 1);
  assert.equal((await requireUser(client([none({ name: "AuthSessionMissingError", status: 400 })]))).failure.status, 401);
  assert.equal(isAuthOutage({ status: 502 }), true); assert.equal(isAuthOutage(null), false);
});
test("A3 · un sondeo que falla no cambia de motor; uno que contesta que no hay motor, sí", () => {
  for (const reason of ["PROBE_TIMEOUT", "PROBE_NETWORK_ERROR"]) assert.equal(decideEngine({ available: false, reason, status: 0 }).engine, "studdy-stream");
  assert.equal(decideEngine({ available: false, reason: "AUTH_UNREACHABLE", status: 503 }).engine, "studdy-stream");
  assert.equal(decideEngine({ available: false, reason: "NO_PROVIDER", status: 200 }).engine, "lesson-tutor-fallback");
  assert.equal(decideEngine({ available: false, reason: "UNAUTHENTICATED", status: 401 }).engine, "sign-in");
});
test("A3b · el adaptador lee la respuesta oficial choices[0].message.content de Gemma 4", () => {
  assert.equal(
    extractCloudflareText({ choices: [{ message: { role: "assistant", content: "  respuesta de Gemma 4  " } }] }),
    "respuesta de Gemma 4",
  );
  assert.equal(extractCloudflareText({ response: " respuesta directa " }), "respuesta directa");
  assert.equal(extractCloudflareText({ text: " texto legado " }), "texto legado");
  assert.equal(
    extractCloudflareText({ choices: [{ message: { content: [{ type: "text", text: "hola " }, { type: "text", text: "mundo" }] } }] }),
    "hola mundo",
  );
  assert.equal(extractCloudflareText({ choices: [] }), "");
});

test("A3c · el sondeo tolera la latencia local y no duplica la espera si hay timeout", () => {
  assert.match(lessonTutorSource, /AbortSignal\.timeout\(12_000\)/);
  assert.match(lessonTutorSource, /if \(!result\.available && result\.transient && result\.status !== 0\)/);
  assert.match(lessonTutorSource, /decideEngine\(result\)/);
});

test("A4 · un 401 permanente o un 400 no se repiten; la red sí, cada vez más despacio y sin rendirse", () => {
  assert.equal(requestFailure(401), "signed-out"); assert.equal(requestFailure(400), "refused");
  for (const status of [0, 408, 429, 500, 503]) assert.equal(requestFailure(status), "transient");
  assert.deepEqual([1, 2, 3, 4, 5, 7].map(retryDelayMs), [1_500, 3_000, 6_000, 12_000, 15_000, 30_000]);
});

// ── B. Keeping the class ──
test("B1 · un fallo pasajero no apaga el guardado de toda la clase", () => {
  let cloud = cloudAfter(cloudReady(), { status: 503, error: "UNAVAILABLE" }, 1_000);
  assert.equal(cloud.off, ""); assert.equal(cloudMay(cloud, 5_000), false); assert.equal(cloudMay(cloud, 11_000), true);
  cloud = cloudAfter(cloud, { status: 0 }, 11_000); assert.equal(cloud.retryAt, 31_000);
  assert.deepEqual(cloudAfter(cloud, { status: 200 }, 40_000), cloudReady(), "vuelve la red, vuelve a guardar");
});
test("B2 · tabla que no existe, sesión cerrada y permiso negado: tres motivos distintos, y no se insiste", () => {
  assert.equal(cloudAfter(cloudReady(), { status: 501, error: "NO_TABLE" }, 0).off, "no-table");
  assert.equal(cloudAfter(cloudReady(), { status: 401 }, 0).off, "signed-out");
  assert.equal(cloudAfter(cloudReady(), { status: 403, error: "RLS_DENIED" }, 0).off, "refused");
  assert.equal(cloudMay(cloudOff("no-table"), 1e15), false);
});

// ── C. The spoken line ──
const run = (events, text = LINE) => events.reduce(lineReducer, newLine(text));
test("C1 · «completada» solo si el audio llegó al final o hay un motivo escrito", () => {
  assert.equal(run([{ type: "ended" }]).state, "failed", "sin sonido no hay frase");
  assert.equal(run([{ type: "chunk", bytes: 9 }, { type: "audible" }, { type: "progress", chars: 30 }, { type: "ended" }]).state, "failed");
  assert.equal(run([{ type: "audible" }, { type: "progress", chars: LINE.length }, { type: "ended" }]).state, "completed");
  const cut = run([{ type: "audible" }, { type: "progress", chars: 70 }, { type: "ended", truncated: "faltaban dos palabras" }]);
  assert.equal(cut.state, "completed"); assert.equal(cut.truncated, "faltaban dos palabras"); assert.equal(cut.heard, 70);
});
test("C2 · interrumpida se queda donde iba y se retoma desde ahí", () => {
  const cut = run([{ type: "audible" }, { type: "progress", chars: 40 }, { type: "interrupt" }, { type: "progress", chars: 80 }]);
  assert.deepEqual([cut.state, cut.heard], ["interrupted", 40]);
  assert.equal(lineReducer(lineReducer(cut, { type: "resume" }), { type: "progress", chars: 60 }).heard, 60);
  assert.equal(heardWords(LINE, 30), "Gaitán hablaba en la plaza, y"); assert.equal(heardWords(LINE, 32), "Gaitán hablaba en la plaza, y la");
  assert.equal(restOfLine(LINE, 40), "y la gente lo seguía porque prometía un país distinto.", "desde la cláusula cortada, no toda la frase");
  assert.equal(restOfLine(LINE, 5), LINE); assert.equal(restOfLine(LINE, LINE.length), "");
  assert.equal(charsAt("En 1948 cayó", 0.5), 6);
});
test("C3 · el subtítulo no salta al final al cortar, y sin voz no enciende ninguna palabra", () => {
  let { state, id } = pushSubtitle([], LINE, 1); state = progressSubtitle(state, id, 31);
  assert.equal(karaokeSubtitle(state[0]).find((w) => w.state === "now").text, "la");
  const silent = pushSubtitle([], LINE, 2, true).state[0];
  assert.ok(karaokeSubtitle({ ...silent, spoken: 20 }).every((w) => w.state === "said"));
});

/** Web Audio with a clock moved by hand. */
function fakeAudio() {
  let now = 0; const timers = new Map(); let n = 0;
  const node = () => ({ connect() {}, disconnect() {}, gain: { value: 1, setValueAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {} }, getFloatTimeDomainData() {}, start() {}, stop() {} });
  class Ctx { state = "running"; sampleRate = 24_000; destination = {}; get currentTime() { return now; } resume() { return Promise.resolve(); } suspend() { return Promise.resolve(); } createGain = node; createAnalyser = node; createBufferSource = node; createBuffer(_c, length, rate) { return { duration: length / rate, copyToChannel() {} }; } }
  const add = (fn, ms, every) => { n += 1; timers.set(n, { fn, at: now * 1000 + ms, every }); return n; };
  globalThis.window = { AudioContext: Ctx, setTimeout: (fn, ms) => add(fn, ms), setInterval: (fn, ms) => add(fn, ms, ms), clearTimeout: (id) => timers.delete(id), clearInterval: (id) => timers.delete(id) };
  return { to(seconds) { while (now < seconds) { now = Math.min(seconds, now + 0.01); for (const [id, t] of [...timers]) if (t.at <= now * 1000 + 1e-6) { if (t.every) t.at += t.every; else timers.delete(id); t.fn(); } } } };
}
const streamOf = () => { const ls = new Set(); const s = { chunks: [], sampleRate: 24_000, done: false, limitBytes: null, subscribe(l) { ls.add(l); return () => ls.delete(l); }, push(seconds) { s.chunks.push(new Uint8Array(Math.round(seconds * 48_000))); for (const l of [...ls]) l(); }, end() { s.done = true; for (const l of [...ls]) l(); } }; return s; };
test("C4 · el reproductor real, al cortarse, dice por dónde iba (antes decía 100 %: la frase cortada se daba por oída)", async () => {
  const clock = fakeAudio(); const { playPcmStream } = await load("../components/aprender/omegax-pcm-player.ts");
  const stream = streamOf(); let at = 0, end = null, started = 0;
  const handle = playPcmStream(stream, { estimateSeconds: 4, onStart: () => { started += 1; }, onProgress: (f) => { at = f; }, onEnd: (heard, played) => { end = { heard, ...played }; } });
  stream.push(4); stream.end(); clock.to(1); handle.stop();
  assert.equal(started, 1); assert.ok(at > 0.2 && at < 0.3, "un segundo de cuatro: " + at);
  assert.ok(end.heard && end.playedSeconds < 1.05 && end.scheduledSeconds === 4);
});
test("C5 · una línea entera llega al 100 % en el reloj de audio; sin fragmentos no se da por oída", async () => {
  const clock = fakeAudio(); const { playPcmStream } = await load("../components/aprender/omegax-pcm-player.ts");
  const stream = streamOf(); let at = 0, end = null;
  playPcmStream(stream, { estimateSeconds: 2, onStart() {}, onProgress: (f) => { at = f; }, onEnd: (heard) => { end = heard; } });
  stream.push(2); stream.end(); clock.to(1.9); assert.equal(end, null, "no termina antes que el sonido"); clock.to(2.3); assert.equal(end, true); assert.equal(at, 1);
  const empty = streamOf(); let said = null, start = false; playPcmStream(empty, { estimateSeconds: 2, onStart() { start = true; }, onProgress() {}, onEnd: (heard) => { said = heard; } }); empty.end();
  assert.equal(said, false); assert.equal(start, false);
});
test("C6 · la sesión de Live que se cierra o termina a media frase deja dicho qué falta", async () => {
  fakeAudio(); globalThis.atob = (v) => Buffer.from(v, "base64").toString("binary");
  const { OmegaXLiveVoice } = await load("../components/aprender/omegax-live-voice.ts");
  const open = () => { const v = new OmegaXLiveVoice(); v.session = { sendClientContent() {}, close() {} }; v.alive = true; v.ready = true; return v; };
  const say = (v, seconds, text) => v.onMessage({ serverContent: { modelTurn: { parts: [{ inlineData: { data: Buffer.from(Array.from({ length: seconds * 48_000 }, (_, i) => (i * 7) % 251)).toString("base64"), mimeType: "audio/pcm;rate=24000" } }] }, outputTranscription: { text } } });
  const closed = open(), a = closed.stream(LINE); say(closed, 2, "Gaitán hablaba en la plaza"); closed.close();
  assert.equal(await a.finished, false); assert.ok(a.stalled); assert.ok(LINE.endsWith(a.remainingText()) && a.remainingText().length > 20, a.remainingText());
  const short = open(), b = short.stream(LINE); say(short, 2, "Gaitán hablaba en la plaza"); short.onMessage({ serverContent: { turnComplete: true } });
  assert.ok(b.remainingText().length > 20, "fin de turno no es fin de frase");
  const cancelled = open(), c = cancelled.stream(LINE); say(cancelled, 2, "Gaitán hablaba en la plaza"); c.cancel();
  assert.equal(c.stalled, false, "si la cortó el estudiante no es una avería");
});

// ── D. The event contract ──
const write = (id, text = "x") => ({ a: "write", id, text, style: "text" });
test("D1 · un evento se aplica una vez, y lo que dejó atrás una interrupción no se aplica hasta que se retoma", () => {
  const log = createClassEventLog("clase", () => 7);
  const one = write("n1"), e = log.envelope(one, { type: "write_text", conceptId: "mitosis" });
  for (const key of ["classId", "sessionId", "conceptId", "eventId", "revision", "sequence", "timestamp", "type", "payload"]) assert.ok(key in e, key);
  assert.equal(log.envelope(one, { type: "write_text", conceptId: "otro" }), e, "devuelta a la cola es la misma");
  assert.equal(log.judge(e), "apply"); log.done(e); assert.equal(log.judge(e), "duplicate");
  const two = write("n2"), late = log.envelope(two, { type: "write_text", conceptId: "mitosis" });
  log.interrupt(); assert.equal(log.judge(late), "cancelled");
  log.adopt([two]); const back = log.envelope(two, { type: "write_text", conceptId: "mitosis" });
  assert.equal(back.eventId, late.eventId); assert.equal(log.judge(back), "apply");
  assert.equal(log.judge(log.envelope(write("n3", " "), { type: "write_text", conceptId: "" })), "invalid");
});
test("D2 · una versión vieja nunca pisa a la nueva, y la reconexión no vuelve a empezar la cuenta", () => {
  const log = createClassEventLog("clase"), first = log.bump("img1"), second = log.bump("img1");
  assert.equal(log.current("img1", first), false); assert.equal(log.current("img1", second), true);
  const again = createClassEventLog("clase"); again.restore(JSON.parse(JSON.stringify(log.snapshot())));
  assert.equal(again.current("img1", first), false); again.restore(null);
  assert.equal(log.envelope({ a: "say", text: "Hola." }, { type: "speak", conceptId: "" }).sequence, 1);
});
test("D3 · dependencia explícita: espera a la que nombra y a ninguna otra", () => {
  const log = createClassEventLog("c"), note = log.envelope(write("n1"), { type: "write_text", conceptId: "" });
  const mark = log.envelope({ a: "highlight", target: "n1" }, { type: "highlight", conceptId: "", after: note.eventId });
  assert.equal(log.judge(mark), "waiting"); assert.equal(log.judge(log.envelope({ a: "say", text: "Mira." }, { type: "speak", conceptId: "" })), "apply", "hablar no espera a escribir");
  log.done(note); assert.equal(log.judge(mark), "apply");
});
test("D4 · cada acción de la clase tiene su tipo: cambiar de fase actualiza, no dibuja otra célula", () => {
  const on = (id) => id === "cel";
  assert.equal(eventTypeOf({ a: "science", id: "cel", kind: "mitosis", stage: "anafase" }, on), "update_visual");
  assert.equal(eventTypeOf({ a: "science", id: "cel", kind: "cell", variant: "vegetal" }, on), "update_visual");
  assert.equal(eventTypeOf({ a: "science", id: "otra", kind: "cell" }, on), "draw");
  assert.equal(eventTypeOf(write("n", "$\\frac{1}{2}$"), on), "write_latex"); assert.equal(eventTypeOf({ a: "ask", text: "¿Sí?" }, on), "ask_question");
});

// ── E. Questions ──
const ctx = { style: "text", text: "Un estudiante analiza una secuencia de ADN y encuentra que el triplete GAA cambió a GAG. Sabe que ambos codifican ácido glutámico en la proteína de esa célula." };
const stem = { style: "text", text: "Con base en esta información, se puede afirmar que la mutación" };
const options = { style: "list", text: "Opciones:\nA. cambia toda la proteína.\nB. no altera la proteína.\nC. destruye el gen.\nD. duplica el ADN." };
test("E1 · la «q2» sin contexto, enunciado ni opciones no se muestra: se pide otra vez diciendo qué falta", () => {
  const empty = checkQuestion({ q: "q2", notes: [], answer: "B" });
  assert.equal(empty.ok, false); assert.deepEqual(new Set(empty.missing), new Set(["options", "stem", "context"]));
  assert.match(questionRedoDirective(empty.missing), /contexto.*enunciado|enunciado.*contexto/); assert.match(questionRedoDirective(["options"]), /A–D/);
  assert.equal(checkQuestion({ q: "q", notes: [ctx, stem], answer: "B" }).ok, false);
  const twin = { ...options, text: options.text.replace("destruye el gen", "no altera la proteína") };
  assert.deepEqual(checkQuestion({ q: "q", notes: [ctx, stem, twin], answer: "B" }).missing, ["repeated-options"]);
});
test("E2 · completa pasa; sin clave se pide la clave; varias preguntas pueden apoyarse en un mismo texto", () => {
  const ok = checkQuestion({ q: "q1", notes: [ctx, stem, options], answer: "B", skill: "Uso del conocimiento", why: "Es redundante." });
  assert.ok(ok.ok); assert.deepEqual(Object.keys(completeQuestion(ok.question, "mutaciones")).sort(), ["answer", "concept", "context", "difficulty", "id", "options", "skill", "stem", "why"]);
  const noKey = checkQuestion({ q: "q1", notes: [ctx, stem, options] }); assert.deepEqual(noKey.missing, ["answer"]); assert.ok(noKey.partial);
  assert.equal(checkQuestion({ q: "q3", notes: [stem, options], answer: "B" }).ok, false);
  const shared = checkQuestion({ q: "q3", notes: [stem, options], answer: "B", shared: ctx.text }); assert.ok(shared.ok); assert.equal(shared.question.context, ctx.text);
});
test("E3 · la corrección parte de lo que ÉL eligió: acierto, error, letra ilegible y tiempo agotado", () => {
  const base = { answer: "B", answerText: "no altera la proteína", why: "Es redundante.", concept: "mutaciones" };
  const wrong = feedbackDirective({ ...base, chosen: "C", chosenText: "destruye el gen" });
  assert.match(wrong, /eligió C \(«destruye el gen»\); la correcta es B.*FALLÓ/); assert.match(wrong, /SU distractor/); for (let i = 1; i <= 7; i += 1) assert.ok(wrong.includes("(" + i + ")"));
  assert.match(feedbackDirective({ ...base, chosen: "B" }), /ACERTÓ/);
  assert.match(feedbackDirective({ ...base, chosen: null }), /NO se la reveles/); assert.match(feedbackDirective({ ...base, chosen: null }, true), /no alcanzó a responder; la correcta es B/);
});

// ── F. Pictures ──
test("F1 · HTTP 200 no basta: otra escena o un cuerpo deforme no se publican", () => {
  const seen = (o) => readImageCheck(JSON.stringify({ people: [], writing: false, broken: false, matches: true, seen: "Una plaza.", ...o }), []);
  assert.equal(publishable(seen({})), true); assert.equal(publishable(seen({ matches: false })), false); assert.equal(publishable(seen({ broken: true })), false);
  assert.equal(betterPicture(seen({ matches: false }), seen({ writing: true })), "second");
  assert.match(imageCheckPrompt([], 'Una "plaza"\nllena'), /"matches": false only if/); assert.equal(imageCheckPrompt([], 'a"b').includes('a"b'), false);
});
test("F2 · otro recurso solo si muestra lo mismo, y ningún motivo técnico llega al estudiante", () => {
  assert.equal(archivePhotoFor("Trincheras de la Primera Guerra Mundial"), "trinchera-somme-1916"); assert.equal(archivePhotoFor("El Bogotazo, 1948"), null); assert.equal(archivePhotoFor("Trincheras de la guerra de Corea"), null);
  for (const kind of ["quota", "subject", "connection", "other", undefined]) assert.doesNotMatch(failedPictureText(kind), /3030|HTTP|CONTENT|ref\.|Cloudflare|error/i);
});

// ── G. Repetition ──
test("G1 · la misma frase no se dice dos veces; otra con datos distintos sí", () => {
  assert.equal(isRepeatedLine(["Gaitán murió el 9 de abril de 1948 en Bogotá."], "Gaitán murió el 9 de abril de 1948 en Bogotá."), true);
  assert.equal(isRepeatedLine(["La población creció a 300 mil habitantes en 1938."], "La población creció a 700 mil habitantes en 1951."), false);
});

// ── H. What reaches the screen ──
test("H1 · el subtítulo no tiene fondo, cápsula ni sombra, y nada de lo que se abre lo mueve", async () => {
  const css = await readFile(new URL("../app/globals.css", import.meta.url), "utf8"), engine = await readFile(new URL("../components/aprender/OmegaXStuddyClass.tsx", import.meta.url), "utf8");
  const rules = [...css.matchAll(/^\.omx-subtitle-line \{([^}]*)\}/gm)].map((m) => m[1]);
  assert.ok(rules.length); for (const rule of rules) assert.doesNotMatch(rule, /rgba|border-radius|#fff/);
  assert.doesNotMatch(css, /data-typing/); assert.doesNotMatch(engine, /data-typing/);
  assert.doesNotMatch(engine, /Revisa la terminal|npm run dev/);
});
test("H2 · las rutas de la clase usan la misma puerta de sesión", async () => {
  for (const route of ["studdy-stream", "class-voice", "class-state", "class-title", "voice-speech", "generate-image"]) {
    const source = await readFile(new URL(`../app/api/orby/${route}/route.ts`, import.meta.url), "utf8");
    assert.match(source, /requireUser\(supabase/, route); assert.doesNotMatch(source, /auth\.getUser\(\)/, route);
  }
});
