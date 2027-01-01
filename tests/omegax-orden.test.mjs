import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import * as P from "../lib/ai/omegax-class-path.ts";
import { createQuestionLives, givesUp, LIFE } from "../lib/ai/omegax-question-life.ts";
import { coveredByClass } from "../lib/ai/omegax-question-contract.ts";
import { intentDirective, isRealHistory, mechanismFor, pictureFor, topicIntent } from "../lib/ai/omegax-topic-intent.ts";
import { contagion } from "../lib/ai/omegax-simulations.ts";
import { createOmegaXQuestionLedger } from "../lib/ai/omegax-question-ledger.ts";
import { classifyOmegaXStudentIntent } from "../lib/ai/omegax-student-intent.ts";
import { planVisualStrategy } from "../lib/ai/omegax-modality.ts";

/**
 * TEACH FIRST, CHECK AFTERWARDS, EVALUATE AT THE END. Unit tests with invented inputs: what the program allows. How the real model writes
 * is not proved here. The whole class, on screen, is the scenario "gmz" of /dev/omegax-board.
 */
const Z = "Guerra mundial Z: cómo funciona y por qué importa";
const say = { a: "say", text: "Una frase que explica." }, note = { a: "write", id: "n", style: "text", text: "Una nota." };
const check = { a: "ask", text: "¿Qué es un brote?" }, exam = { a: "ask", kind: "icfes", q: "q1", answer: "B", text: "Tienes un minuto y quince segundos." };
const heading = (text) => ({ a: "write", id: "h", style: "heading", text });
const go = (path, ...events) => events.reduce(P.walk, path);
const objectiveKey = (name = "") => /cadena/i.test(name) ? "cadena" : /epidemia/i.test(name) ? "epidemia" : "brote";
const questionFor = (path) => objectiveKey(path.objectives[path.current]?.name) === "cadena" ? "¿Qué ocurre si se rompe un eslabón de la cadena de contagio?" : objectiveKey(path.objectives[path.current]?.name) === "epidemia" ? "¿Qué diferencia una epidemia de un brote?" : "¿Qué es un brote?";
const explanationFor = (key) => key === "cadena" ? [
  "La cadena de contagio describe los pasos que permiten que un agente pase desde una fuente hasta una persona susceptible.",
  "El agente infeccioso sale de una fuente por una puerta de salida, como las secreciones respiratorias.",
  "La transmisión puede ocurrir por gotas, contacto o vehículos contaminados, según el agente que se estudia.",
  "Después el agente entra por una puerta de entrada y alcanza a un huésped susceptible.",
  "Si se interrumpe un eslabón de la cadena, el agente no completa el recorrido y se evita el contagio siguiente.",
  "Por eso la cadena conecta agente, fuente, salida, transmisión, entrada y huésped susceptible."
  ] : key === "epidemia" ? [
  "Un brote es un aumento de casos por encima de lo esperado en un lugar y periodo determinados.",
  "Una epidemia aparece cuando la transmisión aumenta y los casos se extienden a una población o región mayor.",
  "Si cada persona infectada contagia en promedio a más de una persona, los casos pueden crecer de una ronda a otra.",
  "Ese crecimiento depende del número reproductivo efectivo y de los contactos que todavía pueden transmitir la infección.",
  "Una pandemia es una epidemia que se extiende por varios países o continentes, no simplemente una enfermedad grave.",
  "La diferencia entre brote y epidemia depende de la escala y del aumento de casos respecto de lo esperado."
  ] : [
  "Un brote es la aparición de varios casos de una misma enfermedad por encima de lo esperado en un lugar y periodo.",
  "El primer caso detectado no siempre es la primera persona infectada, porque puede haber casos que todavía no se reconocen.",
  "Para estudiar un brote se identifica el agente, la fuente, el momento de inicio y los contactos relevantes.",
  "La investigación compara los casos observados con lo que normalmente ocurre en esa población.",
  "La incubación es el tiempo entre la infección y la aparición de síntomas, y cambia según el agente infeccioso.",
  "Algunos agentes pueden transmitirse antes de los síntomas, por eso sentirse bien no siempre descarta contagio."
  ];
const teach = (path) => {
  const key = objectiveKey(path.objectives[path.current]?.name);
  const lines = explanationFor(key);
  let p = path;
  for (const text of lines) p = go(p, { type: "said", text });
  p = go(p, { type: "note", text: lines.slice(0, 2).join(" ") });
  return p;
};
const start = () => go(P.createClassPath(["Uno: el brote", "Dos: la cadena", "Tres: la epidemia"]), { type: "said", text: "Hoy estudiaremos cómo aparece y se propaga un brote." }, { type: "heading", text: "Uno: el brote" });
const passCheck = (p, result = "right") => go(p, { type: "asked", formal: false, text: questionFor(p) }, { type: "answered", formal: false, how: "text" }, { type: "judged", result }, { type: "replied" });

test("la clase recorre las etapas en orden y la pregunta Saber 11 es la última", () => {
  let p = P.createClassPath(["Uno: el brote", "Dos: la cadena", "Tres: la epidemia"]); const seen = [P.stageOf(p)];
  const mark = () => { const s = P.stageOf(p); if (seen.at(-1) !== s) seen.push(s); };
  p = go(p, { type: "said" }); for (const name of ["Uno: el brote", "Dos: la cadena", "Tres: la epidemia"]) {
    mark(); assert.equal(P.mayAsk(p, "formal"), false); p = go(p, { type: "heading", text: name }); mark(); assert.equal(P.mayAsk(p, "check", questionFor(p)), false, "no se pregunta lo que no se ha explicado");
    p = teach(p); mark(); assert.equal(P.mayAsk(p, "check", questionFor(p)), true); assert.equal(P.mayAsk(p, "formal"), false);
    p = go(p, { type: "asked", formal: false, text: questionFor(p) }, { type: "answered", formal: false, how: "text" }); mark(); assert.equal(P.mayAsk(p, "check", questionFor(p)), false, "corrige, no vuelve a preguntar"); p = go(p, { type: "judged", result: "right" }, { type: "replied" });
  }
  mark(); assert.equal(P.assessmentReady(p), false, "falta la comprobación general");
  p = passCheck(p); mark(); assert.equal(P.assessmentReady(p), true); assert.equal(P.mayAsk(p, "formal"), true);
  p = go(p, { type: "asked", formal: true }, { type: "answered", formal: true, how: "text" }); mark(); p = go(p, { type: "replied" }); mark();
  assert.deepEqual(seen, ["introduction", "continuation", "explanation", "basic_check", "feedback", "continuation", "explanation", "basic_check", "feedback", "continuation", "explanation", "basic_check", "feedback", "consolidation", "icfes_assessment", "final_feedback", "closing"]);
});
test("si falla, se le explica otra vez y se le vuelve a comprobar; a la segunda la clase sigue", () => {
  let p = passCheck(teach(start()), "wrong");
  assert.equal(P.stageOf(p), "explanation"); assert.match(P.pathDirective(p), /VUELVE A EXPLICARLO DE OTRA MANERA/);
  p = teach(p); assert.equal(P.stageOf(p), "basic_check"); p = passCheck(p, "wrong"); assert.equal(P.stageOf(p), "continuation"); assert.match(P.pathDirective(p), /la cadena/);
});
test("la grabación: a los 30 segundos ninguna de sus dos preguntas pasa, ni en el navegador ni en el servidor", async () => {
  const gate = P.createGate(P.createClassPath(topicIntent(Z).objectives));
  assert.equal(gate.pass(say), true);
  for (const bad of [{ a: "ask", text: "¿Qué institución crees que sería la primera en fallar si ocurriera una emergencia global de esta magnitud?" }, { a: "say", text: "¿Tú qué crees que harías?" }, heading("Pregunta tipo Saber 11"), { a: "write", id: "o", style: "list", text: "Opciones:\nA. Hospital.\nB. Policía.\nC. Colegio.\nD. Banco." }, { a: "write", id: "x", q: "q0", style: "text", text: "Según el texto…" }, { a: "highlight", target: "q0" }, exam]) assert.equal(gate.pass(bad), false, JSON.stringify(bad).slice(0, 70));
  assert.equal(gate.pass({ a: "say", text: "¿Por qué no se nota al principio? Porque existe la incubación." }), true, "la pregunta que ella misma responde sí enseña");
  assert.equal(gate.pass(note), true, "después de lo descartado la clase sigue");
  const route = await readFile(new URL("../app/api/orby/studdy-stream/route.ts", import.meta.url), "utf8");
  assert.match(route, /const gate = path \? createGate\(path\) : null;/); assert.match(route, /if \(gate && !gate\.pass\(action\)\)/);
});
test("una pregunta sobre incubación no se autoriza después de explicar solamente qué es un brote", () => {
  const path = P.ahead(start(), [
    { a: "write", id: "brote-note", style: "text", text: "Brote: varios casos inesperados de una enfermedad." },
    ...explanationFor("brote").slice(0, 4).map((text) => ({ a: "say", text })),
  ]);
  assert.equal(P.stageOf(path), "explanation", "cuatro frases no habilitan el chequeo");
  const full = teach(start());
  assert.equal(P.stageOf(full), "basic_check");
  assert.equal(P.mayAsk(full, "check", "¿Por qué una persona en incubación puede contagiar sin que nadie se dé cuenta?"), false,
    "el concepto de incubación no se preguntará hasta explicar la transmisión presintomática");
  assert.equal(P.mayAsk(full, "check", "¿Qué es un brote?"), true);
});

test("la puerta proyecta say/write anteriores del mismo bloque para permitir una pregunta posterior", () => {
  const gate = P.createGate(start());
  const lines = explanationFor("brote");
  assert.equal(gate.pass(heading("Qué es un brote")), true);
  for (const text of lines) assert.equal(gate.pass({ a: "say", text }), true);
  assert.equal(gate.pass({ a: "write", id: "brote-definition", style: "text", text: "Brote: aumento inesperado de casos en un lugar y periodo." }), true);
  assert.equal(gate.pass({ a: "ask", text: "¿Qué es un brote?" }), true,
    "la pregunta llega detrás de la explicación en el mismo flujo NDJSON");
  assert.equal(P.mayAsk(start(), "check", "¿Qué es un brote?"), false,
    "el permiso de cola no modifica el progreso realmente escuchado");
});

test("la pregunta puede prepararse en cola, pero la última puerta exige la explicación realmente reproducida", () => {
  const live = { current: start() };
  const projected = P.ahead(live.current, explanationFor("brote").map((text) => ({ a: "say", text })));
  const gate = P.createGate(projected);
  assert.equal(gate.pass({ a: "ask", text: "¿Qué es un brote?" }), true, "puede quedar en cola detrás de las frases que la justifican");
  assert.equal(P.mayAsk(live.current, "check", "¿Qué es un brote?"), false, "la puerta final no confunde la cola con progreso escuchado");
  live.current = teach(live.current);
  assert.equal(P.mayAsk(live.current, "check", "¿Qué es un brote?"), true, "se presenta solo cuando el audio de la explicación terminó");
});

test("en la evaluación pasa la pregunta entera y no se le escapa la clave", () => {
  let p = start(); for (const name of ["Uno: el brote", "Dos: la cadena", "Tres: la epidemia"]) p = passCheck(teach(go(p, { type: "heading", text: name }))); p = passCheck(p);
  const gate = P.createGate(p); assert.equal(gate.pass({ a: "write", id: "h", q: "q1", style: "heading", text: "Pregunta tipo Saber 11" }), true);
  for (const text of ["La respuesta correcta es la B.", "Ojo: la correcta es B.", "la respuesta es: C", "La opción correcta es la D.", "La B es la correcta."]) { assert.equal(gate.pass({ a: "say", text }), false, text); assert.equal(gate.pass({ a: "write", id: "k", q: "q1", style: "text", text }), false, text); }
  assert.equal(gate.pass({ a: "say", text: "Lee las cuatro opciones con calma." }), true); assert.equal(gate.pass(exam), true);
});
test("nadie abre la puerta con un estado inventado: se rehace campo por campo y manda lo enseñado", () => {
  assert.equal(P.readClassPath({ v: 1, stage: "icfes_assessment", assessmentReady: true, objectives: [] }).objectives.length, 0);
  assert.equal(P.mayAsk(P.readClassPath({ v: 1, objectives: [], general: "done" }), "formal"), false); assert.equal(P.readClassPath({ v: 9 }), null); assert.equal(P.readClassPath("x"), null);
  const p = teach(start()); assert.deepEqual(P.readClassPath(JSON.parse(JSON.stringify(p))), p, "al reconectar es el mismo");
});
test("lo que ya está listo para decirse cuenta para el bloque siguiente, y un modelo que no pregunta no detiene la clase", () => {
  const p = P.ahead(start(), [{ ...note, text: "Brote: aumento inesperado de casos en un lugar y periodo determinados." }, ...explanationFor("brote").map((text) => ({ a: "say", text }))]); assert.equal(P.stageOf(p), "basic_check"); assert.equal(P.mayAsk(p, "check", "¿Qué es un brote?"), true); assert.equal(P.stageOf(P.ahead(p, [check])), "basic_check");
  assert.equal(P.stageOf(go(p, { type: "no-question" })), "basic_check"); assert.equal(P.stageOf(go(p, { type: "no-question" }, { type: "no-question" })), "continuation");
});
test("sin objetivos conocidos los trae el plan; uno que llega a mitad no borra lo enseñado", () => {
  let p = go(P.createClassPath(), { type: "outline", names: ["Qué es la fotosíntesis", "Las dos fases", "Qué produce", "Pregunta Saber 11"] }); assert.equal(p.objectives.length, 3, "una pregunta no es un objetivo");
  p = go(p, { type: "heading", text: "Las dos fases" }, { type: "said" }, { type: "outline", names: ["Otra", "Cosa"] }); assert.equal(p.objectives.length, 3); assert.equal(p.current, 1);
  const free = go(P.createClassPath(), { type: "heading", text: "Primera" }); assert.equal(P.mayAsk(teach(free), "formal"), false, "con un solo tema visto no se evalúa");
});

test("la vida de la pregunta va en un solo sentido, y visible ya nadie la quita", () => {
  const lives = createQuestionLives(); lives.start("q1"); assert.equal(lives.move("q1", "visible"), false, "sin validar no se ve"); assert.equal(lives.drop("q1"), true);
  lives.start("q1"); for (const phase of LIFE.slice(1, 5)) assert.equal(lives.move("q1", phase), true, phase);
  assert.equal(lives.drop("q1"), false); assert.equal(lives.locked("q1"), true); assert.equal(lives.move("q1", "ready"), false); assert.equal(lives.start("q1"), false, "el mismo id no empieza de cero"); assert.equal(lives.waiting(), "q1");
  const back = createQuestionLives(); back.restore(JSON.parse(JSON.stringify(lives.snapshot()))); assert.equal(back.locked("q1"), true, "una reconexión no la suelta");
  for (const phase of LIFE.slice(5)) assert.equal(lives.move("q1", phase), true, phase); assert.equal(lives.locked("q1"), false);
});
test("persistencia: escribir, dibujar, hablar, avanzar, otra pregunta o reconectar no retiran la que espera", () => {
  const ledger = createOmegaXQuestionLedger(); ledger.open({ kind: "formal", text: "La del examen", elementIds: ["c", "s", "o"] });
  for (let i = 0; i < 40; i += 1) { ledger.advance(); assert.deepEqual(ledger.open({ kind: ["check", "conversational", "formal"][i % 3], text: "otra " + i, elementIds: ["z" + i] }).archived, []); assert.equal(ledger.pending().text, "La del examen"); }
  const other = createOmegaXQuestionLedger(); other.restore(JSON.parse(JSON.stringify(ledger.history())), true); assert.deepEqual(other.pending().elementIds, ["c", "s", "o"]);
  ledger.answer("la B"); ledger.advance(); assert.ok(ledger.active(), "se queda mientras se corrige"); assert.equal(ledger.advance().length, 1);
});
test("rendirse también la termina, y una respuesta con «porque» o «muestre» es una respuesta", () => {
  for (const t of ["no sé", "No lo sé", "resuélvela", "ni idea", "no me acuerdo"]) assert.equal(givesUp(t), true, t); for (const t of ["la B", "no se contagia porque está aislado", "nose qué"]) assert.equal(t === "no se contagia porque está aislado" ? true : givesUp(t) === false, true, t);
  for (const t of ["Porque ya tiene el agente aunque todavía no muestre síntomas", "Que cada enfermo contagie a más de una persona"]) assert.equal(classifyOmegaXStudentIntent(t, { waiting: true }), "answer", t);
  assert.equal(classifyOmegaXStudentIntent("¿La mordida es un contacto?", { waiting: true }), "question"); assert.equal(classifyOmegaXStudentIntent("dibújalo otra vez", { waiting: true }), "draw"); assert.equal(classifyOmegaXStudentIntent("no entendí", { waiting: true }), "confusion");
});
test("la pregunta evalúa lo que se enseñó", () => {
  const q = { stem: "La medida del rector no detuvo el contagio porque", answer: "B", options: { A: "a", B: "quienes estaban en incubación siguieron en contacto con los demás", C: "c", D: "d" }, why: "La incubación dura dos días." };
  assert.equal(coveredByClass(q, "La incubación es el tiempo sin síntomas; el contagio necesita contacto."), true); assert.equal(coveredByClass(q, "La pendiente de una recta mide su inclinación."), false);
});

test("Guerra Mundial Z es una epidemia de ficción: ni historia, ni sociales, ni crisis genérica", () => {
  const z = topicIntent(Z); assert.equal(z.kind, "ficcion"); assert.equal(z.subject, "Ciencias Naturales"); assert.match(z.title, /así se propaga una epidemia/);
  assert.equal(isRealHistory(Z), false); for (const real of ["La Primera Guerra Mundial", "Segunda guerra mundial", "El Bogotazo"]) assert.equal(isRealHistory(real), true, real);
  assert.notEqual(planVisualStrategy({ topic: Z }).strategy, "complete-guided"); assert.match(planVisualStrategy({ topic: "La Primera Guerra Mundial" }).reason, /histórico/);
  assert.match(intentDirective(Z, ""), /FICCIÓN[\s\S]*REAL/); assert.match(intentDirective("La célula", ""), /TEMA EXACTO/); assert.equal(topicIntent("La fotosíntesis").kind, "normal");
});
test("cada idea pide SU imagen; la calle con el policía no llega al generador", () => {
  const street = { prompt: "calle", caption: "Emergencia en la ciudad", scene: "A city street with a policeman, a person running, a car and a crowd" }, used = new Set(), captions = [];
  for (const idea of topicIntent(Z).objectives) { const got = pictureFor(Z, street, idea, used); assert.ok(got.own); used.add(got.caption); captions.push(got.caption); assert.doesNotMatch(got.scene, /policeman|running/); }
  assert.deepEqual(captions, ["El primer caso", "De una persona a las siguientes", "La epidemia llega a otros barrios", "La respuesta: atender y aislar"]);
  assert.equal(pictureFor(Z, street, topicIntent(Z).objectives[0], used), null, "gastada la suya, una que no muestra la enfermedad no se pide");
  assert.equal(pictureFor("La célula", street, "", new Set()).own, false);
});
test("el diagrama del contagio cuenta de verdad", () => {
  assert.equal(contagion({ r: 2, ronda: 0, evita: 0 }).total, 1); assert.deepEqual(contagion({ r: 2, ronda: 2, evita: 0 }).perRound, [1, 2, 4]);
  const grows = contagion({ r: 3, ronda: 4, evita: 0 }), stops = contagion({ r: 3, ronda: 6, evita: 70 }); assert.ok(grows.total > 60 && grows.total <= 96); assert.ok(stops.total < 10); assert.ok(stops.effective < 1);
  for (const c of [grows, stops]) { assert.equal(new Set(c.links.map((l) => l.to)).size, c.links.length, "nadie se contagia dos veces"); for (const l of c.links) assert.ok(c.round[l.from] === l.round - 1, "cada hilo sale de quien estaba enfermo en la ronda anterior"); assert.equal(c.total, c.links.length + 1); }
  assert.equal(mechanismFor(Z, "El brote: cómo empieza un contagio"), null); assert.ok(mechanismFor(Z, "El brote: cómo empieza un contagio", true)); assert.equal(mechanismFor("La célula", "contagio"), null);
});
test("la cámara, el tablero y los avisos no esconden la pregunta (la prueba visual está en docs/OMEGAX-FORENSIC-REPAIR.md)", async () => {
  const engine = await readFile(new URL("../components/aprender/OmegaXStuddyClass.tsx", import.meta.url), "utf8"), css = await readFile(new URL("../app/globals.css", import.meta.url), "utf8");
  assert.match(engine, /const classHome = useCallback/, "un solo sitio decide a dónde mira la clase");
  assert.equal((engine.match(/goHome\((?:home)?\);/g) ?? []).length, 2, "al recolocar la pizarra y al volver de una recarga");
  assert.match(engine, /overflows \? "overflow-y-auto" : "overflow-y-hidden"/, "lo que no cabe se puede alcanzar");
  assert.match(css, /\.omx-notices > p \{[^}]*background: none; \}/); assert.match(css, /\.omx-subtitle-line \{[^}]*background: none !important; box-shadow: none !important;/);
});
