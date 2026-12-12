/**
 * Teaching audit of OmegaX: the area the class belongs to, the context the
 * model receives, which visual engine represents what, the text the student
 * reads (never the generation brief) and the voice logs.
 *
 * Everything here is deterministic: the protocol, the layout and the subject
 * resolver are pure modules, the engine and the routes are read as source, and
 * images are simulated. No real generation, no quota spent.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

async function load(relativePath) {
  const source = (await readFile(new URL(relativePath, import.meta.url), "utf8"))
    .replace(/\r\n?/g, "\n")
    .replace(/^import type[^\n]*\n/gm, "")
    .replace(/from "@\/lib\/ai\/([a-z-]+)"/g, 'from "../lib/ai/$1.ts"');
  const output = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  return import("data:text/javascript;base64," + Buffer.from(output).toString("base64"));
}
const read = async (path) => (await readFile(new URL(path, import.meta.url), "utf8")).replace(/\r\n?/g, "\n");

const proto = await load("../lib/ai/omegax-stream-protocol.ts");
const subjects = await load("../lib/ai/icfes-subject.ts");
const engine = await read("../components/aprender/OmegaXStuddyClass.tsx");
const classRoute = await read("../app/api/orby/studdy-stream/route.ts");
const imageRoute = await read("../app/api/orby/generate-image/route.ts");
const booklet = await read("../components/aprender/OmegaXExamBooklet.tsx");
const boardTable = await read("../components/aprender/OmegaXBoardTable.tsx");
const voice = await read("../components/aprender/omegax-live-voice.ts");
const css = await read("../app/globals.css");

const turn = (extra = {}) => proto.buildOmegaXTurnPrompt({ topic: "x", title: "x", event: "continue", transcript: "", board: "", ...extra });

// ── 1. The area of the class ──────────────────────────────────────────────

test("the chosen area travels from the class to the model, and the model is told to keep it", () => {
  // It used to stop at the client: the body carried topic and title only.
  assert.match(engine, /subject: classSubject \?\? subject,/);
  assert.match(classRoute, /const subject = resolveIcfesClassSubject\(clean\(body\?\.subject, 80\), topic \+ " " \+ title\);/);
  assert.match(classRoute, /subject,\n\s+objective:/);
  assert.match(proto.buildOmegaXSubjectLock("Matemáticas"), /^ÁREA DE LA CLASE \(fija, no la cambies por tu cuenta\): Matemáticas\./);
  assert.match(turn({ subject: "Matemáticas" }), /ÁREA DE LA CLASE \(fija/);
});

test("each area keeps its own content: maths stays maths and reading critical stays reading", () => {
  const maths = proto.buildOmegaXSubjectLock("Matemáticas");
  assert.match(maths, /La lógica proposicional ES matemáticas, no lectura crítica/);
  assert.match(maths, /NO conviertas la clase en comprensión lectora/);
  assert.match(maths, /nada de tesis, narrador, intención comunicativa/);
  const reading = proto.buildOmegaXSubjectLock("Lectura Crítica");
  assert.match(reading, /comprensión, inferencia, tesis, argumentos/);
  assert.match(reading, /No conviertas la clase en álgebra/);
  assert.match(reading, /no inventes citas ni autores/);
  const social = proto.buildOmegaXSubjectLock("Sociales y Ciudadanas");
  assert.match(social, /causas estructurales, detonante, consecuencias/);
  assert.match(social, /una foto de un bus no es una representación del Estado/);
  const science = proto.buildOmegaXSubjectLock("Ciencias Naturales");
  assert.match(science, /no inventes partes anatómicas, procesos ni fórmulas/);
  assert.match(science, /modelo simplificado del proceso real/);
  const english = proto.buildOmegaXSubjectLock("Inglés");
  assert.match(english, /NUNCA pidas que una imagen escriba palabras en inglés/);
  assert.match(english, /No conviertas la clase en lectura crítica/);
  // Every area is covered, and each one says something different.
  const locks = [...subjects.ICFES_SUBJECTS, subjects.ICFES_GENERAL].map((area) => proto.buildOmegaXSubjectLock(area));
  assert.equal(new Set(locks).size, locks.length);
});

test("an incidental word of another subject never changes the area; an explicit change does", () => {
  const resolve = subjects.resolveIcfesClassSubject;
  assert.equal(resolve("Matemáticas", "un problema sobre la tesis de un texto"), "Matemáticas");
  assert.equal(resolve("Lectura Crítica", "el texto menciona una ecuación y un porcentaje"), "Lectura Crítica");
  assert.equal(resolve("Ciencias Naturales", "calcula la velocidad media"), "Ciencias Naturales");
  const lock = proto.buildOmegaXSubjectLock("Matemáticas");
  assert.match(lock, /una pregunta puntual de otra área se responde en una o dos frases y vuelves al tema de esta clase/);
  assert.match(lock, /Solo cambias de área si el estudiante lo pide explícitamente/);
  assert.match(lock, /Si pide «cualquier área», elige UNA, di cuál elegiste/);
  assert.match(lock, /Una palabra de otra materia que aparezca de paso en un ejercicio NO cambia el área/);
});

test("a general Saber 11 class is a real context, not a missing area", () => {
  const resolve = subjects.resolveIcfesClassSubject;
  assert.equal(resolve("Preparación Saber 11", "cómo es el cuadernillo del examen"), "Saber 11 general");
  assert.equal(resolve("ICFES", "hoja de respuestas y manejo del tiempo"), "Saber 11 general");
  assert.equal(resolve("ICFES", "estructura de la prueba"), "Saber 11 general");
  // Never a guessed area, in either direction.
  assert.equal(resolve("ICFES", "la mitocondria y sus crestas"), "Ciencias Naturales");
  assert.equal(resolve("ICFES", "poder político, coerción y legitimidad"), "Sociales y Ciudadanas");
  assert.equal(resolve("ICFES", "conjunción lógica y tabla de verdad"), "Matemáticas", "logic is maths, not reading");
  assert.equal(resolve("", "dibuja un paisaje bonito"), null, "no area invented");
  const general = proto.buildOmegaXSubjectLock(subjects.ICFES_GENERAL);
  assert.match(general, /usa la acción "booklet"/);
  assert.match(general, /pregúntale cuál de las cinco quiere/);
  assert.match(general, /No inventes un área/);
  // With no area at all the class asks instead of choosing one.
  assert.match(proto.buildOmegaXSubjectLock(null), /todavía no eligió un área/);
  assert.match(proto.buildOmegaXSubjectLock(null), /pregúntale cuál de las cinco áreas quiere/);
});

test("the turn carries the real context of the class: objective, concept, what is taught, progress", () => {
  const prompt = turn({ subject: "Ciencias Naturales", objective: "Estructura y función de la mitocondria", concept: "Crestas mitocondriales", taught: ["Qué es un orgánulo", "Membranas de la mitocondria"], blockIndex: 3 });
  assert.match(prompt, /Objetivo de aprendizaje de la clase: Estructura y función de la mitocondria/);
  assert.match(prompt, /Concepto que estás explicando ahora: Crestas mitocondriales/);
  assert.match(prompt, /Conceptos que YA enseñaste en esta clase \(no los vuelvas a explicar desde cero\): Qué es un orgánulo · Membranas de la mitocondria/);
  assert.match(prompt, /Progreso: bloque 4 de la clase/);
  assert.match(turn({ subject: "Inglés" }), /Concepto que estás explicando ahora: todavía ninguno/);
  // It comes from the board, never invented: headings become the concept.
  // (the heading's plain text: color markup such as [rojo:…] never reaches the context)
  assert.match(engine, /conceptRef\.current = ink\.text;/);
  assert.match(engine, /taughtRef\.current = \[\.\.\.taughtRef\.current, ink\.text\]/);
  assert.match(engine, /taught: taughtRef\.current\.slice\(-12\),/);
});

// ── 2. Pedagogical reasoning ──────────────────────────────────────────────

test("the teacher decides what the block needs before writing it, and never shows that reasoning", () => {
  const prompt = turn({ subject: "Matemáticas" });
  assert.match(prompt, /ANTES DE ESCRIBIR EL BLOQUE, decide en silencio \(no lo digas ni lo escribas\)/);
  for (const question of ["qué está aprendiendo el estudiante ahora", "qué necesita saber antes", "cuál es la idea central", "qué mecanismo o relación", "qué ejemplo lo comprueba", "qué error típico", "cuál es la mejor representación visual", "qué debe quedar escrito", "cómo vas a comprobar que entendió"]) {
    assert.ok(prompt.includes(question), "missing: " + question);
  }
  assert.match(prompt, /PROFUNDIDAD: no te quedes en qué es/);
  assert.match(prompt, /Una analogía no es la explicación/);
  assert.match(prompt, /Si no estás segura de un dato .* dilo en vez de inventarlo/);
  assert.match(prompt, /ESTRUCTURA SEGÚN EL CONCEPTO \(no una receta fija/);
  assert.match(prompt, /CONTINUIDAD: sigue exactamente donde quedó el bloque anterior/);
  assert.match(prompt, /No vuelvas a saludar/);
});

// ── 3. Visual engine selection ────────────────────────────────────────────

test("the resource is chosen by what has to be clear, with a contract it has to meet", () => {
  const system = proto.OMEGAX_STREAM_SYSTEM_PROMPT;
  assert.match(system, /ELIGE EL RECURSO POR LO QUE TIENE QUE QUEDAR CLARO, y comprueba que ese motor PUEDA representarlo/);
  assert.match(system, /CONTRATO DE CADA RECURSO: antes de enviarlo tienes que poder decir qué concepto representa, a qué frase de tu explicación apoya, qué partes importantes contiene y qué vas a señalar después/);
  assert.match(system, /Nada decorativo para cumplir una cuota/);
  assert.match(system, /"table" = todo lo que es texto exacto/);
  assert.match(system, /"booklet" = cuadernillo, hoja de respuestas o una pregunta impresa/);
  assert.match(system, /Tampoco uses un "diagram" de cajas y flechas para fingir que dibujaste un objeto/);
});

test("primitives never stand in for a complex object: a booklet goes to the booklet engine, a crowd to the drawing engine", () => {
  const misused = proto.omegaXSketchMisusedFor;
  const primitives = [{ shape: "ellipse" }, { shape: "rect" }, { shape: "dots" }];
  // Exactly the screenshot: an ellipse for the text, a box for the stem, dots for the options.
  assert.equal(misused("Cuadernillo del ICFES", primitives), "booklet");
  assert.equal(misused("Hoja de respuestas", [{ shape: "circle" }]), "booklet");
  for (const object of ["Una multitud en la Séptima", "Un bus de TransMilenio", "La ciudad de Bogotá", "Un mapa de Colombia", "Una persona leyendo", "El tranvía volcado"]) {
    assert.equal(misused(object, primitives), "image", object);
  }
  // Real schematics stay schematics, whatever they are called.
  assert.equal(misused("Fases de la mitosis", [{ shape: "prophase" }, { shape: "metaphase" }]), null);
  assert.equal(misused("Circuito en serie", [{ shape: "battery" }, { shape: "bulb" }, { shape: "line" }]), null);
  assert.equal(misused("Causas del Bogotazo", [{ shape: "rect" }, { shape: "arrow", from: "a", to: "b" }]), null);
  assert.equal(misused("Vectores de fuerza", [{ shape: "arrow" }]), null);
  // The class acts on the verdict.
  assert.match(engine, /const misused = isNewSketch \? omegaXSketchMisusedFor\(action\.title, action\.parts\) : null;/);
  assert.match(engine, /if \(misused === "booklet"\) \{[\s\S]{0,200}timing\("sketch:dropped-needs-booklet"/);
  assert.match(engine, /if \(isNewSketch && misused === "image"/);
});

// ── 4. The booklet, with real text ────────────────────────────────────────

test("the booklet is an open booklet with the exact text, not a diffusion image", () => {
  const action = proto.sanitizeOmegaXAction({
    a: "booklet", id: "cu1", number: 27, session: "Simulacro Saber 11",
    context: "En 1948 Bogotá vivía una fuerte tensión entre liberales y conservadores.",
    stem: "Del texto se puede inferir que la violencia de abril de 1948",
    options: ["se originó el 9 de abril", "venía de tensiones anteriores", "la causó el tranvía", "no tuvo consecuencias"],
    answerSheet: true, marked: 1,
  });
  assert.equal(action.a, "booklet");
  assert.equal(action.options.length, 4);
  assert.equal(action.marked, 1);
  assert.equal(action.answerSheet, true);
  // Pages: interior question pages, then the answer sheet as the last page.
  assert.deepEqual(action.pages.map((page) => page.kind), ["question", "sheet"]);
  assert.match(booklet, /className="omx-booklet-leaf is-left"/);
  assert.match(booklet, /className="omx-booklet-leaf is-right"/);
  assert.match(booklet, /\{session\}/);
  assert.match(booklet, /\{page\.folio\}/);
  assert.match(booklet, /\{page\.context\}/);
  assert.match(booklet, /\{page\.number\}\./);
  assert.match(booklet, /\{page\.stem\}/);
  assert.match(booklet, /\{page\.options\.map/);
  assert.match(booklet, /const LETTERS = \["A", "B", "C", "D"\]/);
  assert.match(booklet, /omx-booklet-bubble/);
  assert.match(booklet, /omx-booklet-sheet-title">Hoja de respuestas/);
  assert.match(booklet, /omx-booklet-pencil/);
  // A teaching mock-up, never passed off as an official page.
  assert.match(booklet, /Material de práctica · no es un cuadernillo oficial/);
  assert.equal(proto.sanitizeOmegaXAction({ a: "booklet", id: "c", stem: "x y z", options: ["a", "b"] }).session, "Simulacro Saber 11");
  // Depth on the desk, and it folds into one column on a phone.
  assert.match(css, /\.omx-booklet-leaf\.is-left \{[^}]*perspective\(1000px\) rotateY\(2deg\)/);
  assert.match(css, /@media \(max-width: 640px\) \{\n?[^@]*\.omx-booklet-spread \{ display: grid; gap: 0; \}/);
  // Not a drawing: never queued as an image, and it counts as a visual.
  assert.match(engine, /addElement\(\{ id: action\.id, kind: "booklet", booklet: action \}\);/);
  assert.match(engine, /action\.a === "booklet"\) visualDelivered = true;/);
  // A half-sent booklet is dropped instead of drawn empty.
  assert.equal(proto.sanitizeOmegaXAction({ a: "booklet", id: "c", stem: "", options: ["a", "b"] }), null);
  assert.equal(proto.sanitizeOmegaXAction({ a: "booklet", id: "c", stem: "x y z", options: ["a"] }), null);
});

test("asking to draw a booklet never becomes a generated image and never fails for lack of an area", () => {
  assert.equal(subjects.isExamMaterialRequest("dibuja un cuadernillo del ICFES abierto"), true);
  assert.equal(subjects.isExamMaterialRequest("muéstrame la hoja de respuestas"), true);
  assert.equal(subjects.isExamMaterialRequest("dibuja una mitocondria"), false);
  assert.equal(subjects.isExamMaterialRequest("grafica la función"), false);
  // The class routes the request to the booklet engine instead of the painter.
  assert.match(engine, /isExamMaterialRequest\(message\) && generation === generationRef\.current\) \{[\s\S]{0,320}timing\("block:draw-request-needs-booklet"/);
  assert.match(proto.OMEGAX_DRAW_REQUEST_LINE, /si es un cuadernillo, una hoja de respuestas o una pregunta impresa, un "booklet"/);
  assert.match(proto.OMEGAX_DRAW_REQUEST_LINE, /simulacro didáctico, nunca una página oficial/);
  // And the image route accepts exam material in the general context, with no invented area.
  assert.match(imageRoute, /const examMaterial = isExamMaterialRequest\(\[studentPrompt, context, topic\]\.join\(" "\)\);/);
  assert.match(imageRoute, /const subject: IcfesClassSubject \| null = area \?\? \(examMaterial \? ICFES_GENERAL : null\);/);
  assert.match(imageRoute, /SUBJECT_REQUIRED/, "anything academic still needs an area");
  assert.doesNotMatch(imageRoute, /\?\? "Ciencias Naturales"/, "no default area");
});

// ── 5. Subject-specific visuals ───────────────────────────────────────────

test("truth tables are computed, not written by the model", () => {
  const table = proto.omegaXTruthTable;
  assert.deepEqual(table("and"), {
    headers: ["P", "Q", "P ∧ Q"],
    rows: [["V", "V", "V"], ["V", "F", "F"], ["F", "V", "F"], ["F", "F", "F"]],
  });
  assert.deepEqual(table("or").rows.map((row) => row[2]), ["V", "V", "V", "F"]);
  assert.deepEqual(table("xor").rows.map((row) => row[2]), ["F", "V", "V", "F"]);
  assert.deepEqual(table("if").rows.map((row) => row[2]), ["V", "F", "V", "V"]);
  assert.deepEqual(table("iff").rows.map((row) => row[2]), ["V", "F", "F", "V"]);
  assert.deepEqual(table("not"), { headers: ["P", "¬P"], rows: [["V", "F"], ["F", "V"]] });
  // Wrong rows sent by the model are replaced by the computed ones.
  const action = proto.sanitizeOmegaXAction({ a: "table", id: "t1", title: "Conjunción", kind: "and", headers: ["x"], rows: [["V", "V", "F"]], highlight: 0 });
  assert.deepEqual(action.rows, table("and").rows);
  assert.deepEqual(action.headers, ["P", "Q", "P ∧ Q"]);
  assert.equal(action.highlight, 0, "the row being explained is marked");
  assert.equal(proto.sanitizeOmegaXAction({ a: "table", id: "t1", kind: "and" }).title, "Tabla de verdad");
});

test("a data table keeps its exact text, and the board writes it (no pixels)", () => {
  const action = proto.sanitizeOmegaXAction({
    a: "table", id: "t2", title: "Present simple",
    headers: ["Forma", "Ejemplo"],
    rows: [["Afirmativo", "She works every day."], ["Negativo", "She does not work on Sundays."], ["Interrogativo", "Does she work today?"]],
  });
  assert.deepEqual(action.rows[2], ["Interrogativo", "Does she work today?"]);
  assert.equal(action.kind, undefined);
  // A short row is padded, not dropped.
  assert.deepEqual(proto.sanitizeOmegaXAction({ a: "table", id: "t3", headers: ["a", "b"], rows: [["solo"]] }).rows, [["solo", ""]]);
  assert.equal(proto.sanitizeOmegaXAction({ a: "table", id: "t4", headers: ["a"], rows: [["x"]] }), null, "one column is not a table");
  assert.match(boardTable, /<td key=\{cellIndex\}/);
  assert.match(boardTable, /\{cell\}<\/td>/);
  assert.match(boardTable, /table\.highlight === index/);
  assert.match(engine, /addElement\(\{ id: action\.id, kind: "table", table: action \}\);/);
  assert.match(css, /\.omx-table td\.is-true \{ color: #1f7a4d; \}/);
});

// ── 6 and 7. What the student reads ───────────────────────────────────────

test("the loading slot shows only the colored dots: no caption, no prompt, no English", () => {
  const loading = engine.slice(engine.indexOf('image.status === "loading"'), engine.indexOf('// Hybrid: painting + SVG callouts'));
  assert.match(loading, /LOADING_DOTS\.map/);
  assert.doesNotMatch(loading, /Preparando/);
  assert.doesNotMatch(loading, /image\.caption/, "the caption is not part of the loading state");
  assert.doesNotMatch(loading, /omx-image-loading-text|omx-image-loading-caption/);
  assert.match(engine, /aria-label="Dibujo en proceso"/);
  // The slot keeps the exact size and place of the final picture.
  assert.match(loading, /aspectRatio: image\.anchors\?\.length \? "2 \/ 1" : "4 \/ 3"/);
  assert.match(css, /\.omx-image-loading span \{[^}]*animation: omx-dot/);
  assert.match(css, /\.omx-image-loading span:nth-child\(3n\) \{ background: #9fd3e6; \}/);
});

test("the caption is a label for the student; a generation brief is never shown", () => {
  const caption = proto.sanitizeOmegaXCaption;
  // Exactly the captions reported in the videos.
  assert.equal(caption("Un sistema de transporte masivo en Bogotá durante la hora pico"), "");
  assert.equal(caption("A hand-drawn illustration of a group of people standing in a Bogotá bus station during rush hour"), "");
  assert.equal(caption("One mitochondrion drawn as a textbook cutaway"), "");
  assert.equal(caption("La calle en acuarela y lápiz"), "", "style words are internal");
  assert.equal(caption("disturbios del Bogotazo", { prompt: "disturbios del Bogotazo" }), "", "never the prompt");
  assert.equal(caption("A downtown Bogotá street in April 1948, drawn as a history", { scene: "A downtown Bogotá street in April 1948, drawn as a history textbook illustration." }), "");
  // Good labels survive, and a "Ilustración de:" prefix is trimmed.
  assert.equal(caption("Tabla de verdad de la conjunción"), "Tabla de verdad de la conjunción");
  assert.equal(caption("9 de abril de 1948: Bogotá en llamas"), "9 de abril de 1948: Bogotá en llamas");
  assert.equal(caption("Ilustración de la mitocondria"), "Mitocondria");
  assert.equal(caption("Mitocondria por dentro", { prompt: "mitocondria" }), "Mitocondria por dentro");
  assert.equal(caption(""), "");
  assert.equal(caption(undefined), "");
  // The action keeps the four fields apart.
  const action = proto.sanitizeOmegaXAction({ a: "image", id: "i1", mode: "scene", prompt: "estación de TransMilenio llena", caption: "Un sistema de transporte masivo en Bogotá durante la hora pico", scene: "A crowded Bogotá bus station at rush hour, drawn in pencil and ink." });
  assert.equal(action.caption, "", "no brief reaches the board");
  assert.ok(action.prompt && action.scene, "the internal fields are still sent to the model");
  assert.match(proto.OMEGAX_STREAM_SYSTEM_PROMPT, /CUATRO CAMPOS DISTINTOS, no los confundas/);
  assert.match(proto.OMEGAX_STREAM_SYSTEM_PROMPT, /Si no tienes una etiqueta didáctica clara, deja "caption" vacío/);
});

test("a failed illustration says one short line, with no caption and no internal detail", () => {
  const failed = engine.slice(engine.indexOf('omx-image-failed-title'), engine.indexOf('omx-image-failed-title') + 600);
  assert.match(failed, /Sin ilustración<\/span>/);
  assert.doesNotMatch(failed, /\{image\.caption\}/);
  assert.match(engine, /console\.warn\("\[OmegaX Image\] Could not generate the drawing\."/, "the detail goes to the console");
  assert.match(engine, /reason\.slice\(0, 110\)/);
});

test("no academic text depends on the image model", () => {
  const system = proto.OMEGAX_STREAM_SYSTEM_PROMPT;
  assert.match(system, /La imagen NO lleva texto NUNCA/);
  assert.match(system, /Ningún texto académico depende del modelo de imágenes/);
  assert.match(system, /las palabras en inglés, las fórmulas, los números, las opciones y los fragmentos de texto van en "table", "booklet", notas o "plot"/);
  assert.match(system, /el recurso correcto es vectorial, no una imagen/);
  // The labels of an illustration are board callouts in Spanish.
  const action = proto.sanitizeOmegaXAction({ a: "image", id: "m1", mode: "specimen", prompt: "mitocondria", scene: "One mitochondrion as a textbook cutaway.", labels: [{ id: "cre", text: "Crestas mitocondriales", x: 62, y: 30, part: "cristae folds" }] });
  assert.deepEqual(action.labels.map((label) => [label.text, label.part]), [["Crestas mitocondriales", "cristae folds"]]);
});

// ── 8. Voice and logs ─────────────────────────────────────────────────────

test("a cancelled block is not reported as a provider failure, and failures are classified once", () => {
  assert.match(classRoute, /if \(request\.signal\.aborted \|\| \(modelError as \{ name\?: unknown \}\)\.name === "AbortError"\) \{/);
  assert.match(classRoute, /cancelled = true;/);
  assert.match(classRoute, /console\.info\("\[OmegaX Class\] Block cancelled by the student\."/);
  assert.match(classRoute, /console\.warn\("\[OmegaX Class\] Gemini did not deliver this block\.", \{ attempts: failures\.length/);
  assert.doesNotMatch(classRoute, /console\.warn\("\[OmegaX Class\] Gemini model failed:"/, "no line per attempt");
  // A cancellation starts no fallback and pauses nothing.
  assert.match(classRoute, /if \(!geminiDone && !emitted && !cancelled && !request\.signal\.aborted && \(lastStatus === 429/);
  assert.match(classRoute, /if \(!geminiDone && !emitted && !cancelled && !request\.signal\.aborted\) \{/);
  assert.match(classRoute, /function classifyClassFailure/);
  assert.match(classRoute, /return "quota";/);
  assert.match(classRoute, /return "provider-outage";/);
  assert.match(classRoute, /return "network";/);
});

test("a stalled line resumes only what was missing, and its log says what happened", () => {
  assert.match(voice, /current\.stalled = true;/);
  assert.match(voice, /console\.warn\("\[OmegaX Voice\] GEMINI_LIVE audio stalled mid-line\.", \{/);
  for (const field of ["sinceLastChunkMs", "spokenPercent", "transcript", "resuming"]) assert.ok(voice.includes(field), "missing log field: " + field);
  assert.match(voice, /get spokenFraction\(\)/);
  assert.match(voice, /remainingText\(\)/);
  assert.match(voice, /lineInFlight: Boolean\(voice\.lineSpokenPercent\)/);
  // The class reads the tail with the fallback voice, not the whole line again.
  assert.match(engine, /const tail = line\.remainingText\(\);/);
  assert.match(engine, /timing\("voice:stall-resume", \{ words: tail\.split\(\/\\s\+\/\)\.length \}\);/);
  assert.match(engine, /void fetchTts\(tail\)\.then\(\(blob\) => \{/);
  // The ephemeral-token notice is documented as informational, not a failure.
  assert.match(voice, /informational notice of the v1alpha API, not an error/);
});

// ── Acceptance scenarios, end to end over the real modules ────────────────

/** Runs a block of NDJSON through the real parser, as the class does. */
function runBlock(lines) {
  const actions = [];
  const parser = proto.createOmegaXLineParser((action) => actions.push(action));
  for (const line of lines) parser.push(JSON.stringify(line) + "\n");
  parser.end();
  return actions;
}

test("case A — Matemáticas: conjunction with a correct truth table and no drifting", () => {
  const prompt = turn({ subject: "Matemáticas", objective: "Operadores lógicos y conjunción", concept: "Conjunción" });
  assert.match(prompt, /ÁREA DE LA CLASE \(fija, no la cambies por tu cuenta\): Matemáticas/);
  const actions = runBlock([
    { a: "say", text: "Una proposición es una afirmación que podemos juzgar como verdadera o falsa." },
    { a: "write", id: "w1", style: "text", text: "Una proposición es un enunciado del que se puede decir si es verdadero o falso." },
    { a: "say", text: "La conjunción une dos proposiciones con «y»: solo es verdadera si ambas lo son." },
    { a: "table", id: "t1", title: "Tabla de verdad de P ∧ Q", kind: "and", highlight: 0 },
    { a: "point", target: "t1", part: "row0" },
  ]);
  const table = actions.find((action) => action.a === "table");
  assert.deepEqual(table.rows, proto.omegaXTruthTable("and").rows, "four combinations, computed");
  assert.equal(table.highlight, 0, "the V V row is the one being explained");
  assert.equal(actions.some((action) => action.a === "image"), false, "no family picture as the main visual");
  assert.match(proto.buildOmegaXSubjectLock("Matemáticas"), /Para lo visual usa "table" \(tabla de verdad con "kind"/);
});

test("case B — ICFES general: the booklet is written, not painted", () => {
  const prompt = turn({ subject: subjects.ICFES_GENERAL, objective: "Cómo es el cuadernillo del Saber 11" });
  assert.match(prompt, /La clase es sobre el EXAMEN Saber 11 en sí/);
  const actions = runBlock([
    { a: "say", text: "Mira cómo se ve una página del cuadernillo por dentro." },
    { a: "booklet", id: "cu1", number: 27, context: "Lee el siguiente fragmento sobre el 9 de abril de 1948.", stem: "Del fragmento se puede inferir que", options: ["la violencia empezó ese día", "las tensiones venían de antes", "el tranvía causó el conflicto", "no hubo consecuencias"], answerSheet: true },
  ]);
  const page = actions.find((action) => action.a === "booklet");
  assert.ok(page, "the booklet action survives the parser");
  assert.equal(page.options.length, 4);
  assert.equal(page.session, "Simulacro Saber 11");
  assert.equal(actions.some((action) => action.a === "image" || action.a === "sketch"), false);
  assert.equal(subjects.resolveIcfesClassSubject("Preparación Saber 11", "cuadernillo del examen"), subjects.ICFES_GENERAL);
});

test("case C — Sociales: power is shown with institutions and relations, not a bus photo", () => {
  const lock = proto.buildOmegaXSubjectLock("Sociales y Ciudadanas");
  assert.match(lock, /actores y relaciones de poder con sus recursos y normas/);
  assert.match(lock, /Si usas una analogía cotidiana, di qué representa cada parte y vuelve a las instituciones reales/);
  const actions = runBlock([
    { a: "say", text: "El poder político es la capacidad de hacer que otros actúen según una decisión." },
    { a: "diagram", id: "d1", title: "Mecanismos del poder", nodes: [{ id: "n1", label: "Coerción" }, { id: "n2", label: "Legitimidad" }, { id: "n3", label: "Recursos económicos" }, { id: "n4", label: "Decisión obedecida" }], edges: [{ from: "n1", to: "n4" }, { from: "n2", to: "n4" }, { from: "n3", to: "n4" }] },
  ]);
  assert.equal(actions.filter((action) => action.a === "diagram").length, 1);
  assert.match(proto.OMEGAX_STREAM_SYSTEM_PROMPT, /UNA SOLA ANALOGÍA POR EXPLICACIÓN/);
});

test("case D — Ciencias Naturales: the mitochondrion is labelled and pointed at, part by part", () => {
  const actions = runBlock([
    { a: "say", text: "Miren la mitocondria por dentro: tiene dos membranas y pliegues." },
    { a: "image", id: "m1", mode: "specimen", caption: "Partes de la mitocondria", prompt: "mitocondria", scene: "One mitochondrion drawn as a textbook cutaway with the outer membrane, the folded inner membrane, the cristae and the matrix clearly separated.", labels: [
      { id: "ext", text: "Membrana externa", x: 12, y: 20, part: "outer membrane" },
      { id: "int", text: "Membrana interna", x: 38, y: 40, part: "folded inner membrane" },
      { id: "cre", text: "Crestas", x: 64, y: 28, part: "cristae folds" },
      { id: "mat", text: "Matriz", x: 50, y: 64, part: "inner matrix" },
    ] },
    { a: "point", target: "m1", part: "cre" },
    { a: "say", text: "En esas crestas se produce la mayor parte del ATP de la célula." },
  ]);
  const image = actions.find((action) => action.a === "image");
  assert.equal(image.labels.length, 4);
  assert.deepEqual(image.labels.map((label) => label.text), ["Membrana externa", "Membrana interna", "Crestas", "Matriz"]);
  assert.equal(image.caption, "Partes de la mitocondria", "a label for the student");
  assert.ok(actions.some((action) => action.a === "point" && action.part === "cre"));
  assert.equal(subjects.resolveIcfesClassSubject("Ciencias Naturales", "mitocondria"), "Ciencias Naturales");
});

test("case E — Inglés: the examples are written by the board, correctly spelled", () => {
  const actions = runBlock([
    { a: "say", text: "El present simple sirve para rutinas y hechos generales." },
    { a: "table", id: "t1", title: "Present simple (she)", headers: ["Forma", "Ejemplo"], rows: [["Afirmativo", "She works every day."], ["Negativo", "She does not work on Sundays."], ["Interrogativo", "Does she work today?"]] },
    { a: "highlight", target: "t1", words: "does not" },
  ]);
  const table = actions.find((action) => action.a === "table");
  assert.deepEqual(table.rows.map((row) => row[0]), ["Afirmativo", "Negativo", "Interrogativo"]);
  assert.equal(table.rows[2][1], "Does she work today?");
  assert.equal(actions.some((action) => action.a === "image"), false, "no English words inside a PNG");
  assert.match(proto.buildOmegaXSubjectLock("Inglés"), /El inglés SIEMPRE va en texto de pizarra/);
});

test("case F — Lectura Crítica: a real text, its thesis marked, the argument mapped", () => {
  const actions = runBlock([
    { a: "write", id: "q1", style: "quote", text: "La ciudad necesita más ciclorrutas: cada kilómetro construido reduce el tráfico y la contaminación, y los barrios conectados reportan menos accidentes." },
    { a: "say", text: "La tesis es lo que el autor quiere que aceptemos; lo demás la sostiene." },
    { a: "highlight", target: "q1", words: "La ciudad necesita más ciclorrutas" },
    { a: "diagram", id: "d1", title: "Estructura del argumento", nodes: [{ id: "n1", label: "Tesis" }, { id: "n2", label: "Evidencia: menos tráfico" }, { id: "n3", label: "Evidencia: menos accidentes" }], edges: [{ from: "n2", to: "n1" }, { from: "n3", to: "n1" }] },
  ]);
  assert.ok(actions.some((action) => action.a === "write" && action.style === "quote"), "the text itself is on the board");
  assert.ok(actions.some((action) => action.a === "highlight" && action.words === "La ciudad necesita más ciclorrutas"), "the real fragment is marked");
  assert.ok(actions.some((action) => action.a === "diagram"));
  assert.match(proto.buildOmegaXSubjectLock("Lectura Crítica"), /Trabaja SIEMPRE sobre un texto concreto/);
});
