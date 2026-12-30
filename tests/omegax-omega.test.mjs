/** Coverage of the Saber 11 syllabus, claims beyond arithmetic, orders by voice, what may be said on return, and very long classes. */
import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
const load = (n) => import("../lib/ai/" + n + ".ts");
const [K, V, I, O, VC, C, SS, TM, P, M, D, T] = await Promise.all(["omegax-knowledge", "omegax-verify", "omegax-student-intent", "omegax-voice-command", "omegax-visual-command", "omegax-checkpoint", "omegax-session-state", "omegax-teaching-memory", "omegax-pedagogy", "omegax-mastery", "omegax-director", "omegax-stream-protocol"].map(load));
const syllabus = JSON.parse(await readFile(new URL("./fixtures/saber11-temario.json", import.meta.url), "utf8"));
const LABEL = { matematicas: "Matemáticas", ciencias: "Ciencias Naturales", sociales: "Sociales y Ciudadanas", lectura: "Lectura Crítica", ingles: "Inglés" };
/** Topics that rightly live in a neighbouring area (a graph is read the same way in physics). */
const SHARED = new Set(["Magnitudes y unidades", "Gráficas posición-tiempo", "Evidencia", "Gráficas científicas", "Ecosistemas", "Coordenadas", "Escalas", "Punto de vista", "Gráficas", "Tablas", "Interpretación de fuentes", "Text cohesion"]);

test("coverage: each of the 351 topics of the syllabus reaches a card of its area", () => {
  let n = 0;
  for (const [area, topics] of Object.entries(syllabus)) for (const topic of topics) {
    n += 1;
    const [card] = K.findCards(topic, LABEL[area], 1);
    assert.ok(card, area + ": " + topic + " has no card");
    if (!SHARED.has(topic)) assert.equal(card.subject, area, topic + " → " + card.id);
  }
  assert.equal(n, 351);
});
test("everyday words do not drag another area in", () => {
  assert.deepEqual(K.findCards("¿qué función cumple la mitocondria en este estado?", "Ciencias Naturales").map((c) => c.id), ["mitocondria"]);
  assert.equal(K.findCards("qué función cumple", "Ciencias Naturales").length, 0);
});

test("claims: chemistry, units and dates that are false are caught", () => {
  for (const s of ["H2 + O2 -> H2O", "CH₄ + O₂ → CO₂ + 2H₂O", "Fe + O2 → Fe2O3", "El Bogotazo ocurrió el 9 de abril de 1949", "5 kg = 500 g", "72 km/h = 72 m/s", "1 m² = 100 cm²", "La Primera Guerra Mundial empezó en 1915", "La Segunda Guerra Mundial terminó en 1944", "3 m = 3 s"]) assert.equal(V.checkClaims(s).length, 1, s);
});
test("claims: what is true, or cannot be judged, passes", () => {
  for (const s of ["2 H2 + O2 → 2 H2O", "6CO₂ + 6H₂O + luz → C₆H₁₂O₆ + 6O₂", "C6H12O6 + 6 O2 → 6 CO2 + 6 H2O + energía", "Zn + Cu²⁺ → Zn²⁺ + Cu", "2Al(OH)3 + 3H2SO4 → Al2(SO4)3 + 6H2O", "ADN → ARN → proteína", "La Primera Guerra Mundial empezó en 1914 y terminó en 1918", "Después de la Primera Guerra Mundial, en 1922 nació la URSS", "Italia entró a la Primera Guerra Mundial en 1915", "72 km/h = 20 m/s", "1,5 km = 1500 m", "F = 2 kg · 3 m/s² = 6 N"]) assert.deepEqual(V.checkClaims(s), [], s);
  for (const c of K.KNOWLEDGE) for (const f of ["idea", "core", "deep", "example"]) assert.deepEqual(V.checkClaims(c[f]), [], c.id + "." + f);
});

test("questions: the same answer written twice is not a valid question", async () => {
  const { questionDefects } = await load("omegax-class-director");
  const ask = (...o) => questionDefects({ stem: "¿Cuál es la probabilidad?", context: "", options: Object.fromEntries(o.map((x, i) => ["ABCD"[i], x])) });
  assert.deepEqual(ask("1/2", "0,5", "1/3", "1/4"), ["opciones repetidas"]);
  assert.deepEqual(ask("50 %", "0,5", "20 %", "10 %"), ["opciones repetidas"]);
  assert.deepEqual(ask("2 m", "2 kg", "3 m", "4 m"), []); assert.deepEqual(ask("-2", "2", "1/2", "-1/2"), []); assert.deepEqual(ask("La tesis", "El dato", "El tono", "2 ideas"), []);
});
test("voice orders: pace and repetition are obeyed by the class; anything with content goes to the tutor", () => {
  for (const [m, want] of [["Más despacio", "slower"], ["habla más lento por favor", "slower"], ["vas muy rápido", "slower"], ["más rápido", "faster"], ["Repite", "repeat"], ["repite eso, por favor", "repeat"], ["¿qué dijiste?", "repeat"], ["no te oí", "repeat"], ["Tengo una pregunta", "listen"], ["repite lo de la mitocondria", null], ["explícame eso de otra manera", null], ["tengo una pregunta: ¿qué es un gen?", null], ["el carro va más rápido", null], ["la luz es más rápida", null]]) assert.equal(O.resolveVoiceCommand(m), want, m);
  const say = (m) => I.classifyOmegaXStudentIntent(m, { options: false });
  assert.equal(say("explícame eso de otra manera"), "confusion"); assert.equal(say("pon otro ejemplo"), "example"); assert.equal(say("Oye, Orby"), "call"); assert.equal(say("hola profe"), "call");
  assert.equal(I.classifyOmegaXStudentIntent("la B", { options: true }), "answer");
});
test("old name: the joke fades, and never appears in a grave topic", () => {
  assert.ok(O.saysOldName("Oye, Orby")); assert.ok(!O.saysOldName("la órbita de la Luna"));
  assert.notEqual(O.nameLine(1, false), O.nameLine(2, false)); assert.match(O.nameLine(5, false), /no lo corrijas más/); assert.match(O.nameLine(1, true), /sin broma/);
});
test("«muéstrame esa parte» means the part that is pointed", () => {
  const board = [{ id: "c", title: "célula", zoomable: true, parts: [{ id: "golgi", label: "Aparato de Golgi" }] }];
  assert.equal(VC.resolveVisualCommand("muéstrame esa parte", board, { target: "c", part: "golgi" })?.part, "golgi");
});

const NOW = Date.UTC(2026, 11, 28);
const klass = (brain, over = {}) => ({ v: 1, lesson: "lesson:a:b:c", owner: "ana", savedAt: NOW - 3 * 86_400_000, topic: "La célula", title: "La célula", subject: "Ciencias", geometry: { zones: 2, columnWidth: 500, boardHeight: 600 }, elements: [{ id: "title", kind: "title", stack: "s0" }], stacks: [{ id: "s0", zone: 0, span: 1 }], currentStack: "s0", belowDrawing: "", concept: "Aparato de Golgi", taught: [], transcript: "", blockIndex: 5, heard: { text: "El Golgi empaca.", full: "El Golgi empaca.", complete: true }, unsaid: [], pendingQuestion: "", brain, chat: [], ...over });
test("return: only what was heard is «ya vimos», only what was proved is mastery", () => {
  const c = klass({ heardOf: { "La membrana": 4, "El núcleo": 2, "Los ribosomas": 1, "Aparato de Golgi": 3 }, session: { understood: ["La membrana"], errors: [] }, teaching: { route: ["La membrana", "El núcleo", "Aparato de Golgi", "Mitocondrias", "Lisosomas"], done: [0, 1], current: 2 } }, { elements: [{ id: "title", kind: "title", stack: "s0" }, { id: "a", kind: "science", stack: "s0", pointedLabel: "Aparato de Golgi" }] });
  const story = C.resumeCard(c, NOW).story.join(" ");
  assert.equal(story, "Ya vimos la membrana y el núcleo. Me demostraste que manejas la membrana. Teníamos señalado: Aparato de Golgi. Nos faltan Mitocondrias y Lisosomas.");
  assert.doesNotMatch(story, /ribosomas/i, "one sentence is not a topic seen");
  const empty = C.resumeMessage(klass({}), NOW);
  assert.match(empty, /no digas que ya lo vieron/); assert.match(empty, /no lo afirmes/);
  assert.deepEqual(C.resumeCard(klass({}), NOW).story, []);
});

test("very long class: 3 000 blocks keep every memory and every request bounded", () => {
  let session = SS.createOmegaXSessionState(), teaching = TM.createOmegaXTeachingMemory(), ped = P.createPedagogy(), director = D.createDirector(), book = {};
  let largest = 0, turn = 0; const sizes = [];
  for (let b = 0; b < 3_000; b += 1) {
    const concept = "Subtema número " + b, now = NOW + b * 60_000;
    for (const a of [{ a: "plan", approach: "deductive", visual: "none", question: "none" }, { a: "write", id: "h" + b, style: "heading", text: concept }, { a: "say", text: `La idea ${b} explica por qué cambia la cantidad ${b * 7} cuando aumenta la otra.` }, { a: "ask", text: `¿Qué crees que pasa con el caso ${b}?` }]) { session = SS.reduceOmegaXSession(session, a); teaching = TM.reduceOmegaXTeaching(teaching, a); }
    const evidence = b % 3 ? { kind: "answer", correct: b % 2 === 0 } : { kind: "confusion" };
    book = M.recordEvidence(book, { subject: "Ciencias", concept, phase: ped.phase, evidence, now });
    ped = P.advance(P.startConcept(ped, concept), evidence);
    const d = D.direct({ memory: director, pedagogy: ped, ladder: 0, intent: null, topic: "t", concept });
    director = d.memory;
    if (b % 100 === 99) {
      sizes.push(JSON.stringify({ session, teaching, ped, director, book }).length);
      turn = T.buildOmegaXTurnPrompt({ topic: "t", title: "t", event: "continue", transcript: "x".repeat(6_000), board: "y".repeat(3_000), session: SS.compactOmegaXSession(session).slice(-1_400), teaching: D.assembleDirectives([{ text: D.directorDirective(d), required: true }, { text: P.compactPedagogy(ped), required: true }, { text: TM.compactOmegaXTeaching(teaching) }], 5_000), blockIndex: Math.min(400, b) }).length;
      largest = Math.max(largest, turn);
    }
  }
  assert.ok(largest < 32_000, "turn " + largest);
  assert.ok(sizes[29] < sizes[9] * 1.25, "the brain keeps growing: " + sizes.filter((_, i) => i % 5 === 4).join(" "));
  assert.ok(sizes[29] < 150_000, String(sizes[29]));
});
test("route: finished or abandoned routes give way to a new one; a reworded outline does not reset it", () => {
  const plan = (outline) => ({ a: "plan", approach: "deductive", visual: "none", question: "none", outline }), head = (text) => ({ a: "write", id: text, style: "heading", text });
  let m = TM.reduceOmegaXTeaching(TM.createOmegaXTeachingMemory(), plan(["Membrana", "Núcleo", "Mitocondria"]));
  m = TM.reduceOmegaXTeaching(m, head("Membrana"));
  assert.deepEqual(TM.reduceOmegaXTeaching(m, plan(["El núcleo", "La mitocondria", "Repaso"])).route, m.route);
  assert.deepEqual(TM.reduceOmegaXTeaching(m, plan(["Voltaje", "Resistencia", "Corriente"])).route[0], "Voltaje");
  for (const h of ["Núcleo", "Mitocondria"]) m = TM.reduceOmegaXTeaching(m, head(h));
  assert.match(TM.compactOmegaXTeaching(m), /LA RUTA ESTÁ COMPLETA/);
  const next = TM.reduceOmegaXTeaching(m, plan(["Fotosíntesis", "Respiración"]));
  assert.deepEqual([next.route[0], next.current, next.done.length], ["Fotosíntesis", -1, 0]);
});
test("very long class: the copy for the account is trimmed by the oldest columns and stays valid", () => {
  const stacks = [{ id: "s0", zone: 0, span: 1 }], elements = [{ id: "title", kind: "title", stack: "s0" }];
  for (let i = 1; i <= 900; i += 1) { stacks.push({ id: "s" + i, zone: Math.floor(i / 4), span: 1 }); elements.push({ id: "e" + i, kind: "write", stack: "s" + i, text: "Nota " + i + " " + "contenido ".repeat(30), archived: i % 9 === 0 }); }
  const big = klass({ heardOf: { X: 3 } }, { stacks, elements, currentStack: "s900" }), small = C.fitCheckpoint(big, 100_000);
  assert.ok(new TextEncoder().encode(JSON.stringify(small)).length <= 100_000);
  assert.ok(C.readCheckpoint(small, NOW)); assert.deepEqual(small.brain, big.brain);
  assert.equal(small.elements.at(-1).id, "e899"); assert.ok(small.elements.some((e) => e.kind === "title"));
  const pages = [...new Set(small.stacks.map((s) => s.zone))].sort((a, b) => a - b);
  assert.deepEqual(pages, pages.map((_, i) => i), "no blank stretch");
  assert.equal(C.fitCheckpoint(klass({}), 100_000).elements.length, 1);
});
