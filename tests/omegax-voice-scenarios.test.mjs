import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

// Scenarios of the voice pipeline run against the REAL OmegaXLiveVoice class
// with a scripted Gemini Live session. They are synthetic: no network, no
// credentials, no real audio from Google. They prove the pipeline's behaviour
// (idempotence, cancellation, late events), not what Gemini Live sends in
// production.

const traceSource = (await readFile(new URL("../lib/ai/omegax-voice-trace.ts", import.meta.url), "utf8")).replace(/^export /gm, "");
const voiceSource = (await readFile(new URL("../components/aprender/omegax-live-voice.ts", import.meta.url), "utf8"))
  .replace(/^import type[^\n]*\n/gm, "").replace(/^import \{[^\n]*omegax-voice-trace";\n/m, traceSource + "\n");
const output = ts.transpileModule(voiceSource, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText
  .replace(/"use client";/, "");
const timers = [];
globalThis.window = { setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; }, clearTimeout: () => undefined };
globalThis.atob = (value) => Buffer.from(value, "base64").toString("binary");
const mod = await import("data:text/javascript;base64," + Buffer.from(output).toString("base64"));
const { OmegaXLiveVoice } = mod;

// Only the settle delay is fired: the 4 s / 5 s provider watchdogs must not.
const runTimers = () => { for (const timer of timers.splice(0)) if (timer.ms === 120) timer.fn(); };
function tone(samples = 2400, amp = 6000, phase = 0) {
  const bytes = Buffer.alloc(samples * 2);
  for (let i = 0; i < samples; i += 1) bytes.writeInt16LE(Math.round(Math.sin((i + phase) / 9) * amp), i * 2);
  return bytes;
}
const audio = (buffer) => ({ modelTurn: { parts: [{ inlineData: { data: buffer.toString("base64"), mimeType: "audio/pcm;rate=24000" } }] } });
const heard = (text) => ({ outputTranscription: { text } });

function newVoice() {
  const sent = [];
  const voice = new OmegaXLiveVoice();
  voice.session = { sendClientContent: (payload) => sent.push(payload), close: () => { voice.closedByTest = true; } };
  voice.alive = true;
  voice.ready = true;
  return { voice, sent, feed: (message) => voice.onMessage({ serverContent: message }) };
}

test("a normal line: ids, no duplicates, finishes", async () => {
  const { voice, sent, feed } = newVoice();
  const line = voice.stream("La mitosis produce dos células hijas idénticas.");
  assert.equal(sent.length, 1);
  assert.ok(line.ids.session && line.ids.turn && line.ids.line > 0);
  feed({ ...audio(tone()), ...heard("La mitosis produce dos células") });
  feed({ ...audio(tone(2400, 6000, 77)), ...heard(" hijas idénticas.") });
  feed({ turnComplete: true });
  assert.equal(await line.finished, true);
  assert.equal(OmegaXLiveVoice.trace.count("duplicate", line.ids.turn), 0);
  assert.equal(OmegaXLiveVoice.trace.count("audio", line.ids.turn), 2);
});

test("a replayed delivery of the same audio chunk and transcript is dropped once", async () => {
  const { voice, feed } = newVoice();
  const line = voice.stream("El núcleo guarda el material genético de la célula.");
  const chunk = tone(2400, 5000, 5);
  const message = { ...audio(chunk), ...heard("El núcleo guarda el material genético") };
  feed(message);
  feed(message); // replay (reconnect / SDK callback fired twice)
  assert.equal(line.chunks.length, 1);
  assert.equal(line.heard, "El núcleo guarda el material genético");
  assert.equal(OmegaXLiveVoice.trace.count("duplicate", line.ids.turn), 2);
});

test("the same sentence in two different turns is NOT a duplicate", async () => {
  const text = "Observa la placa metafásica.";
  const first = newVoice();
  const a = first.voice.stream(text);
  first.feed({ ...audio(tone(2400, 5000, 3)), ...heard("Observa la placa metafásica.") });
  first.feed({ turnComplete: true });
  const second = newVoice();
  const b = second.voice.stream(text);
  second.feed({ ...audio(tone(2400, 5000, 3)), ...heard("Observa la placa metafásica.") });
  second.feed({ turnComplete: true });
  assert.equal(a.chunks.length, 1);
  assert.equal(b.chunks.length, 1);
  assert.notEqual(a.ids.turn, b.ids.turn);
  assert.equal(OmegaXLiveVoice.trace.count("duplicate", b.ids.turn), 0);
});

test("late segments after the turn ended are dropped and never reach the next line", async () => {
  const { voice, feed } = newVoice();
  const one = voice.stream("Primera frase de la clase.");
  const two = voice.stream("Segunda frase de la clase.");
  feed({ ...audio(tone()), ...heard("Primera frase de la clase.") });
  feed({ turnComplete: true });
  // late tail of line one arrives while line two has not been sent yet
  feed({ ...heard(" clase.") , ...audio(tone(2400, 4000, 40)) });
  assert.equal(OmegaXLiveVoice.trace.count("late", one.ids.turn) >= 1, true);
  runTimers(); // the settle delay passes: line two is sent
  feed({ ...audio(tone(2400, 5500, 11)), ...heard("Segunda frase de la clase.") });
  assert.equal(two.heard, "Segunda frase de la clase.");
  assert.equal(two.chunks.length, 1);
  assert.equal(one.chunks.length, 1);
});

test("an echo inside the same transcript is cut (case A: within one line)", async () => {
  const { voice, feed } = newVoice();
  const line = voice.stream("El ADN se duplica en la fase S de la interfase.");
  feed({ ...audio(tone(24000, 6000)), ...heard("El ADN se duplica en la fase S de la interfase. Interfase.") });
  assert.equal(line.echo, true);
  assert.equal(OmegaXLiveVoice.trace.count("echo", line.ids.turn), 1);
});

test("interruption mid-line cancels the line, closes the session and ignores later audio", async () => {
  const { voice, feed } = newVoice();
  const line = voice.stream("La anafase separa las cromátidas hermanas hacia polos opuestos.");
  feed({ ...audio(tone()), ...heard("La anafase separa") });
  line.cancel();
  assert.equal(await line.finished, false);
  assert.equal(voice.closedByTest, true);
  const before = line.chunks.length;
  feed({ ...audio(tone(2400, 5000, 90)), ...heard(" las cromátidas") });
  assert.equal(line.chunks.length, before);
  assert.equal(OmegaXLiveVoice.trace.count("cancel", line.ids.turn), 1);
});

test("cancelling a queued line removes it without touching the current one", async () => {
  const { voice, sent, feed } = newVoice();
  const current = voice.stream("Línea en curso de la explicación.");
  const queued = voice.stream("Línea en espera de la explicación.");
  queued.cancel();
  feed({ ...audio(tone()), ...heard("Línea en curso de la explicación.") });
  feed({ turnComplete: true });
  runTimers();
  assert.equal(sent.length, 1);
  assert.equal(await current.finished, true);
  assert.equal(await queued.finished, false);
});

test("reconnection: GoAway finishes the current line and ends the queued ones", async () => {
  const { voice, feed } = newVoice();
  const current = voice.stream("Línea que termina antes de reconectar.");
  const queued = voice.stream("Línea que se leerá en la nueva sesión.");
  voice.onMessage({ goAway: { timeLeft: "5s" } });
  assert.equal(await queued.finished, false);
  feed({ ...audio(tone()), ...heard("Línea que termina antes de reconectar.") });
  feed({ turnComplete: true });
  assert.equal(await current.finished, true);
  assert.equal(voice.draining, true);
  assert.equal(OmegaXLiveVoice.trace.count("go-away", current.ids.turn), 1);
});

test("provider interruption before any audio ends the line instead of hanging", async () => {
  const { voice, feed } = newVoice();
  const line = voice.stream("Una línea que se interrumpe antes de empezar.");
  feed({ interrupted: true });
  assert.equal(await line.finished, false);
  assert.equal(OmegaXLiveVoice.trace.count("interrupted", line.ids.turn), 1);
});

test("the trace never stores the text that was spoken", async () => {
  const { voice, feed } = newVoice();
  const secret = "contraseña ultrasecreta del estudiante";
  const line = voice.stream(secret);
  feed({ ...audio(tone()), ...heard(secret) });
  feed({ turnComplete: true });
  const dump = JSON.stringify(OmegaXLiveVoice.trace.events().filter((event) => event.turn === line.ids.turn));
  assert.equal(/ultrasecreta|contrase/i.test(dump), false);
  assert.match(dump, /"fp":"[0-9a-f]{8}"/);
});

const fire = (ms) => { const due = timers.filter((timer) => timer.ms === ms); timers.length = 0; for (const timer of due.slice(-1)) timer.fn(); };

test("the line ends with «generation complete», without waiting for the «turn complete» that comes seconds later", async () => {
  const { voice, feed } = newVoice();
  timers.length = 0;
  const line = voice.stream("La mitosis produce dos células hijas idénticas.");
  feed({ ...audio(tone()), ...heard("La mitosis produce dos células hijas") });
  feed({ generationComplete: true });
  feed(heard(" idénticas."));
  assert.equal(line.heard, "La mitosis produce dos células hijas idénticas.", "the last piece of transcript still counts");
  fire(180);
  assert.equal(await line.finished, true);
  assert.equal(line.stalled, false);
});

test("the late «turn complete» of the previous line does not end the next one", async () => {
  const { voice, feed } = newVoice();
  timers.length = 0;
  const one = voice.stream("Primera frase de la clase."), two = voice.stream("Segunda frase de la clase.");
  feed({ ...audio(tone()), ...heard("Primera frase de la clase.") });
  feed({ generationComplete: true });
  fire(180);
  assert.equal(await one.finished, true);
  fire(120);
  feed({ interrupted: true });
  assert.equal(two.done, false);
  feed({ ...audio(tone(2400, 5000, 8)), ...heard("Segunda frase de la clase.") });
  feed({ turnComplete: true });
  assert.equal(await two.finished, true);
});

test("said in full and no end mark at all: 1.2 s of silence ends it as finished, and nothing is read again", async () => {
  const { voice, feed } = newVoice();
  timers.length = 0;
  const line = voice.stream("Una frase corta.");
  feed({ ...audio(tone(48_000)), ...heard("Una frase corta.") });
  feed(audio(tone(2400, 5000, 21)));
  fire(1_200);
  assert.equal(await line.finished, true);
  assert.equal(line.remainingText(), "");
});

test("a line cut without transcript resumes at the next clause, never on words already said", () => {
  const line = new mod.OmegaXLiveLine("Gaitán hablaba en la plaza y la gente lo seguía, porque prometía un país distinto para todos");
  const perWord = (2 * 24_000 * 60) / (130 * OmegaXLiveVoice.pace) * OmegaXLiveVoice.readingFactor;
  line.push(new Uint8Array(Math.round(perWord * 7.6)));
  line.stalled = true;
  assert.equal(line.remainingText(), "porque prometía un país distinto para todos");
});
