import assert from "node:assert/strict";
import test from "node:test";
const face = await import("../lib/ai/omegax-face.ts"), T = await import("../lib/ai/omegax-tutors.ts"), rig = await import("../lib/ai/omegax-tutor-rig.ts"), voice = await import("../lib/ai/orby-voice-config.ts");
const L = await import("../lib/ai/drawing/library.ts"), S = await import("../lib/ai/drawing/scene.ts"), sci = await import("../lib/ai/omegax-science-diagrams.ts"), proto = await import("../lib/ai/omegax-stream-protocol.ts"), W = await import("../lib/ai/drawing/scenes/wwi.ts"), M = await import("../lib/ai/omegax-modality.ts");
/** A voice of 190 Hz with the two resonances of a vowel. */
const vowel = (f1, f2, f0 = 190) => Float32Array.from({ length: 1_008 }, (_, i) => { let v = 0; for (let h = f0; h < 3_600; h += f0) v += (Math.exp(-(((h - f1) / 130) ** 2)) + 0.5 * Math.exp(-(((h - f2) / 190) ** 2)) + 0.01) * Math.sin(2 * Math.PI * h * i / 24_000); return v * 0.22; });
const RATE = 24_000, wave = (hz, amp = 0.4) => Float32Array.from({ length: 1_008 }, (_, i) => amp * hz.reduce((s, h) => s + Math.sin(2 * Math.PI * h * i / RATE), 0) / hz.length);
const parse = (raw) => { const out = []; proto.createOmegaXLineParser((a) => out.push(a)).push(JSON.stringify(raw) + "\n"); return out; };

test("tutors: two, with their own name, voice and manner, and an unknown id never becomes one of them by accident", () => {
  const [a, b] = T.TUTOR_IDS.map((id) => T.TUTORS[id]); assert.equal(T.TUTOR_IDS.length, 2);
  for (const k of ["name", "manner", "sample", "line"]) assert.notEqual(a[k], b[k], k);
  assert.notEqual(JSON.stringify(voice.classVoiceFor("simon")), JSON.stringify(voice.classVoiceFor("abril")));
  assert.equal(T.tutorIdOf("otro"), T.tutorIdOf(undefined));
});
test("lips: shut in silence, open with the voice, and different for a stretched vowel, a rounded one and an s", () => {
  assert.equal(face.mouthOf(new Float32Array(1_008), RATE).open, 0);
  const i = face.mouthOf(vowel(300, 2_300), RATE), u = face.mouthOf(vowel(330, 780), RATE), a = face.mouthOf(vowel(760, 1_350), RATE), s = face.mouthOf(wave([5_800, 6_600, 7_400]), RATE);
  assert.ok(i.open > 0 && u.open > 0); assert.ok(i.wide > u.wide, `${i.wide} ${u.wide}`); assert.ok(a.open > i.open, "an a opens more than an i"); assert.ok(s.hiss > i.hiss);
  for (const f0 of [100, 130, 165, 210, 250]) assert.ok(face.mouthOf(vowel(300, 2_300, f0), RATE).wide > face.mouthOf(vowel(330, 780, f0), RATE).wide, "voice of " + f0 + " Hz");
});
test("face: every emotion has a recipe, and both teachers can be drawn in all of them without a broken number", () => {
  assert.ok(face.EMOTIONS.length >= 14);
  for (const e of face.EMOTIONS) { const r = face.EXPRESSION[e]; assert.ok(r, e); assert.ok(rig.HANDS[r.gesture ?? "rest"], e); const m = rig.muscles({ ...face.NEUTRAL, ...r.pose }); for (const k of rig.MUSCLES) assert.ok(Number.isFinite(m[k]) && m[k] >= -0.5 && m[k] <= 1.2, `${e} ${k} ${m[k]}`); }
});
test("feelings: a mistake is never celebrated nor mocked; confusion wakes empathy; a grave subject stays serious", () => {
  assert.equal(face.feel({ kind: "graded", correct: true, streak: 3, attempts: 1 }).emotion, "celebrando");
  assert.equal(face.feel({ kind: "graded", correct: true, streak: 1, attempts: 1 }).emotion, "felicitando"); assert.equal(face.feel({ kind: "graded", correct: false, streak: 0, attempts: 1 }).emotion, "error");
  assert.equal(face.feel({ kind: "line", text: "Vamos paso a paso, que esta es la parte difícil.", grave: false, answering: false }).emotion, "dificil");
  assert.ok(face.EMOTIONS.length >= 20); for (const e of face.EMOTIONS) assert.ok(["neutral", "feliz", "atento", "pensando"].includes(face.portraitOf(e)));
  for (const attempts of [1, 2, 5]) assert.ok(!["celebrando", "riendo", "feliz"].includes(face.feel({ kind: "graded", correct: false, streak: 0, attempts }).emotion));
  assert.equal(face.feel({ kind: "student", text: "no entiendo" }).emotion, "empatico");
  assert.notEqual(face.feel({ kind: "line", text: "¡Miles de muertos!", grave: true }).emotion, "feliz");
});
test("scenes: each one is valid, has its labels on what they name, and is asked for by name in the protocol", () => {
  for (const [name, key] of Object.entries(L.SCENE_NAMES)) {
    const r = { kind: "scene", items: [name] }, scene = L.liveScene(key, r), meta = L.liveMeta(key, r);
    assert.deepEqual(S.validateDrawing(scene, meta.labels), [], name);
    for (const f of [{ width: 1880, maxHeight: 900 }, { width: 1262 }, { width: 662 }, { width: 800, maxHeight: 900 }, { width: 360, maxHeight: 560 }]) assert.deepEqual(sci.validateScene(sci.buildScienceScene({ ...r, art: true }, f)), [], name + " " + f.width);
    assert.deepEqual(parse({ a: "science", id: "x", kind: "scene", items: [name] })[0].items, [name]);
    if (!["dominoes-1914", "heart"].includes(key)) assert.match(meta.credit, /No es una fotografía/);
  }
  assert.equal(parse({ a: "science", id: "x", kind: "scene", items: ["waterloo"] }).length, 0, "a scene that does not exist is dropped, never swapped for another");
});
test("dominoes: they fall in the order of the facts and never one before the one that pushes it", () => {
  const at = (id) => W.dominoTime({ items: id ? ["domino", id] : ["domino"] }), times = W.CHAIN_IDS.map(at);
  assert.equal(at(), 0); assert.deepEqual(times, [...times].sort((a, b) => a - b));
  assert.deepEqual([...W.CHAIN_IDS], ["sarajevo", "austria-serbia", "rusia", "alemania", "francia", "belgica", "reino-unido"]);
  const hull = (t, id) => JSON.stringify(W.dominoes(t).objects.find((o) => o.id === id).hull);
  for (let i = 0; i + 1 < W.CHAIN_IDS.length; i += 1) assert.equal(hull(times[i], W.CHAIN_IDS.at(-1)), hull(0, W.CHAIN_IDS.at(-1)), "the last one still stands");
  const phone = sci.compactLegend(sci.buildScienceScene({ kind: "scene", items: ["domino", "alemania"], art: true }, { width: 360, maxHeight: 560 }));
  assert.deepEqual(phone.map((e) => e.part), [...W.CHAIN_IDS], "on a phone the numbers follow the facts, not the height of each piece"); assert.ok(phone.every((e) => !/^\d+ [A-Z]/.test(e.text)));
  assert.notEqual(hull(times.at(-1), "reino-unido"), hull(0, "reino-unido"));
});
test("narration: what the sentence names is what is pointed at", () => {
  assert.equal(M.visualCueForNarration("Aquí ves al archiduque.", "x", ["archiduque", "puente"]).part, "archiduque");
  assert.equal(M.visualCueForNarration("Y estos son los escombros.", "x", ["escombros"]).part, "escombros");
});

const D = await import("../lib/ai/omegax-delivery.ts"), V = await import("../lib/ai/omegax-my-voice.ts"), I = await import("../lib/ai/omegax-student-intent.ts"), C = await import("../lib/ai/omegax-voice-command.ts"), O = await import("../lib/ai/omegax-director.ts");
test("voice: the acting note never travels inside what is read, and it is chosen from what the line says", () => {
  const turns = D.voiceTurns("La Luna cae.", { note: "con [asombro] «ya»", before: "Mira esto." }); assert.equal(turns.length, 3); assert.equal(turns[1].role, "model"); assert.equal(turns.at(-1).parts[0].text, "[con asombro ya] «La Luna cae.»");
  assert.deepEqual(D.voiceTurns("Hola."), [{ role: "user", parts: [{ text: "«Hola.»" }] }]);
  assert.equal(D.deliveryKind({ text: "¿Y si no cayera?" }), "ask"); assert.equal(D.deliveryKind({ text: "Son 20 / 4 = 5 metros por segundo." }), "sum"); assert.equal(D.deliveryKind({ text: "¡Increíble!", grave: true }), "grave"); assert.equal(D.deliveryKind({ text: "No pasa nada, vamos despacio." }), "calm");
  assert.equal(D.noteWasRead("con curiosidad de verdad", "¿Y si no cayera?", "Con curiosidad de verdad, y si no"), true); assert.equal(D.noteWasRead("natural, conversando", "Natural es la palabra", "Natural es la palabra"), false);
});
test("voice: each teacher is told who he is, and only gets a voice that is his", async () => {
  assert.doesNotMatch(D.readerInstruction(T.TUTORS.simon.voiceStyle, 1.15), /una profe|voz femenina/); assert.match(D.readerInstruction(T.TUTORS.abril.voiceStyle, 1.15), /una profe/);
  assert.equal(T.voiceOf("simon", "Leda"), T.TUTORS.simon.voice); assert.equal(voice.classVoiceFor("abril", "Leda").name, "Leda");
  for (const id of T.TUTOR_IDS) { assert.ok(T.TUTORS[id].voices.length >= 5); assert.equal(T.TUTORS[id].voices[0].name, T.TUTORS[id].voice); }
  const route = await (await import("node:fs/promises")).readFile(new URL("../app/api/orby/class-voice/route.ts", import.meta.url), "utf8"); assert.doesNotMatch(route, /temperature: 0,/); assert.doesNotMatch(route, /console\.\w+\([^)]*sample/);
});
test("own voice: without the two consents, the right length and the exact format there is no sample; it is off by default", () => {
  assert.equal(V.replicationStatus().available, false);
  const tone = (s, a = 0.2) => Float32Array.from({ length: s * V.SAMPLE_RATE }, (_, i) => a * Math.sin(i / 20)), ok = V.toSample(tone(12)); assert.ok(V.readVoiceSample(ok)); assert.ok(JSON.stringify(ok).length < V.REPLICATION_BODY_LIMIT);
  for (const bad of [null, {}, { ...ok, consent: undefined }, { ...ok, consent: { ...ok.consent, own: false } }, { ...ok, consent: { ...ok.consent, adult: false } }, { ...ok, mimeType: "audio/mp3" }, { ...ok, data: "<script>" }, V.toSample(tone(4))]) assert.equal(V.readVoiceSample(bad), null);
  assert.deepEqual(V.judgeSample(tone(12), V.SAMPLE_RATE).problems, []); assert.ok(V.judgeSample(tone(4), V.SAMPLE_RATE).problems.length); assert.ok(V.judgeSample(tone(12, 0.004), V.SAMPLE_RATE).problems.length); assert.ok(V.judgeSample(Float32Array.from({ length: 12 * V.SAMPLE_RATE }, (_, i) => (i % 40 < 20 ? 1 : -1)), V.SAMPLE_RATE).problems.length);
});
test("intents: asking for something easier or wanting to solve it alone is never graded as an answer", () => {
  for (const pending of [undefined, { options: true }]) { for (const m of ["hazlo más fácil", "explícalo más sencillo", "está muy difícil", "explícamelo como a un niño"]) assert.equal(I.classifyOmegaXStudentIntent(m, pending), "easier", m); for (const m of ["quiero resolverlo yo", "déjame intentarlo", "lo hago yo", "no me des la respuesta"]) assert.equal(I.classifyOmegaXStudentIntent(m, pending), "alone", m); }
  assert.equal(I.classifyOmegaXStudentIntent("la B porque pesa más", { options: true }), "answer"); assert.equal(I.classifyOmegaXStudentIntent("estaba muy fácil"), "harder"); assert.match(I.omegaXIntentLine("alone", true), /no des la solución/);
  for (const m of ["repite esa última frase", "repite la última parte", "repite eso", "repite"]) assert.equal(C.resolveVoiceCommand(m), "repeat", m); assert.equal(C.resolveVoiceCommand("repite lo de la mitocondria"), null); void O;
});
test("heart: the facts that an exam asks for are in the drawing", () => {
  const s = L.liveScene("heart", { kind: "scene", items: ["corazon"] }), at = (id) => s.objects.findIndex((o) => o.id === id), size = (id) => { const h = s.objects.find((o) => o.id === id).hull, x = h.map((p) => p[0]); return [Math.min(...x), Math.max(...x)]; };
  assert.ok(size("auricula-derecha--1")[1] < size("auricula-izquierda--1")[0], "the patient's right is on the left of the plate"); assert.ok(size("ventriculo-derecho--1")[0] < size("ventriculo-izquierdo--1")[0]); void at;
  const wall = size("miocardio--1"), lv = size("ventriculo-izquierdo--1"), rv = size("ventriculo-derecho--1"); assert.ok(wall[1] - lv[1] > (rv[0] - wall[0]) * 1.8, "the wall of the left ventricle is much thicker than that of the right one"); assert.ok(s.objects.some((o) => o.id === "recorrido" && o.layer === 6 && o.strokes.length > 20));
  const asked = M.enforceVisualPlan({ strategy: "complete-guided", kind: null, action: {}, reason: "", beats: [] }, { a: "image", id: "x", prompt: "corazón humano en corte", caption: "El corazón", mode: "specimen" }, M.createPlanEnforcementState()); assert.deepEqual([asked.action.a, asked.action.items], ["science", ["corazon"]]);
});
test("a phone lying down: the drawing takes the height and the names go beside it", () => {
  for (const r of [{ kind: "scene", items: ["corazon"] }, { kind: "cell" }]) { const s = sci.buildScienceScene({ ...r, art: true }, { width: 812, maxHeight: 220 }); assert.ok(s.aside > 0); assert.deepEqual(sci.validateScene(s), []); assert.ok(s.h > 190 && s.h <= 222, String(s.h)); }
});
