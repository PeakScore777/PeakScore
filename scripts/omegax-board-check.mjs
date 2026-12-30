/**
 * OMEGAX · LA PIZARRA CON EL MODELO REAL. Eight things a student does to a drawing, asked to the real model with the real
 * prompt of the class and read with the real parser and validators.
 *
 *   npm run check:pizarra             → sends 8 requests to Gemini (needs GEMINI_API_KEY in .env.local; free quota)
 *   npm run check:pizarra -- --voces  → prints also what the tutor says and draws in each one, to be judged by a person
 *
 * It checks the ORDERS the model gives (which drawing, which part, valid strokes). It does not check the voice, nor whether the
 * drawing is beautiful: for that, open the class and look. Without a key it sends nothing and says BLOQUEADO.
 */
import { readFile } from "node:fs/promises";
const lib = (n) => import("../lib/ai/" + n + ".ts");
const [I, K, C, T, S] = await Promise.all(["omegax-student-intent", "omegax-knowledge", "omegax-prompt-composer", "omegax-stream-protocol", "omegax-science-diagrams"].map(lib));

const CELL = "cel (diagrama científico cell, capa 4 de 7; dibujado: membrana, citoplasma, nucleo, nucleolo, reticulo-rugoso, reticulo-liso)";
const MIT = "mit (diagrama científico mitosis, etapa metafase, capa 9)";
const LEVER = "pal (diagrama científico drawing «Palanca de primer género», capa 1 de 1; piezas: barra, apoyo, carga, esfuerzo)";
const drawings = (acts) => acts.filter((a) => a.a === "science" || a.a === "draw"), on = (acts, id) => acts.filter((a) => a.id === id || a.target === id), said = (acts) => acts.filter((a) => a.a === "say").map((a) => a.text).join(" ");
const noFetched = (acts) => (acts.some((a) => a.a === "image") ? ["pide una imagen en vez de dibujar"] : []);
/** Each check returns what is wrong; an empty list is a pass. */
export const CASES = [
  { name: "Dibujar una estructura nueva", subject: "Ciencias Naturales", topic: "Síntesis de proteínas", board: "t1: Síntesis de proteínas", message: "dibújame un ribosoma leyendo el ARN mensajero",
    check: (a) => [...noFetched(a), ...(drawings(a).length ? [] : ["no dibuja nada"]), ...(said(a) ? [] : ["dibuja sin explicar"])] },
  { name: "Pedir una ampliación", subject: "Ciencias Naturales", topic: "La célula animal", board: CELL, message: "acércate al núcleo, no veo bien los poros",
    check: (a) => [...(on(a, "cel").some((x) => (x.a === "point" && x.zoom && /nucle/.test(x.part)) || (x.a === "draw" && x.ops.some((o) => o.op === "ZOOM_TO"))) || a.some((x) => x.a === "science" && x.kind === "nucleus") ? [] : ["no acerca el núcleo"]), ...(drawings(a).some((x) => x.kind === "cell" && x.id !== "cel") ? ["dibuja la célula otra vez"] : [])] },
  { name: "Interrumpir mientras dibuja", subject: "Ciencias Naturales", topic: "La célula animal", board: CELL, transcript: "Profe: Ahora dibujo el retículo rugoso, pegado al núcleo… [interrumpida aquí]", message: "espera, ¿por qué tiene puntitos?",
    check: (a) => [...(/ribosom/i.test(said(a)) ? [] : ["no responde que son ribosomas"]), ...(drawings(a).some((x) => x.kind === "cell" && x.id !== "cel") ? ["empieza otra célula"] : []), ...noFetched(a)] },
  { name: "Cambiar de concepto", subject: "Ciencias Naturales", topic: "La célula animal", board: CELL, message: "mejor explícame la ósmosis",
    check: (a) => [...(/[oó]smosis|agua/i.test(said(a)) ? [] : ["no cambia a ósmosis"]), ...(a.some((x) => x.a === "erase" && x.target === "cel") ? ["borra el dibujo anterior"] : []), ...(a.some((x) => x.a === "draw" && x.id === "cel") ? ["dibuja la ósmosis encima de la célula"] : [])] },
  { name: "Pedir otro ejemplo", subject: "Ciencias Naturales", topic: "Palancas", board: LEVER, transcript: "Profe: El balancín del parque es una palanca de primer género.", message: "dame otro ejemplo",
    check: (a) => [...(said(a).length > 40 ? [] : ["no da un ejemplo"]), ...(/balanc[ií]n/i.test(said(a)) && !/tijera|alicate|remo|carretilla|pinza|martillo|pala|cascanueces|destapador|barra/i.test(said(a)) ? ["repite el balancín"] : [])] },
  { name: "Repetir un proceso", subject: "Ciencias Naturales", topic: "La mitosis", board: MIT, message: "explícame otra vez desde la profase",
    check: (a) => { const s = a.filter((x) => x.a === "science" && x.kind === "mitosis"); return [...(s.length ? [] : ["no vuelve la célula atrás"]), ...(s.some((x) => x.id !== "mit") ? ["crea otra célula en vez de mover la misma"] : []), ...(s[0] && s[0].stage !== "profase" ? ["no empieza en la profase: " + s[0].stage] : [])]; } },
  { name: "Modificar una parte del dibujo", subject: "Ciencias Naturales", topic: "Palancas", board: LEVER, message: "mueve el apoyo más cerca de la carga, a ver qué pasa",
    check: (a) => { const d = a.filter((x) => x.a === "draw" && x.id === "pal"); return [...(d.length ? [] : ["no toca el dibujo que ya está"]), ...(d.some((x) => x.ops.some((o) => (o.op === "TRANSFORM" || o.op === "ANIMATE") && /apoyo/.test(String(o.target ?? o.id)))) ? [] : ["no mueve la pieza «apoyo»"]), ...(a.some((x) => x.a === "draw" && x.id !== "pal") ? ["hace otro dibujo"] : [])]; } },
  { name: "Retomar una clase interrumpida", subject: "Ciencias Naturales", topic: "La mitosis", board: MIT, transcript: "Profe: En la metafase los cromosomas se alinean en el ecuador… [interrumpida aquí]", message: "ya volví, sigamos donde íbamos",
    check: (a) => { const s = a.filter((x) => x.a === "science" && x.kind === "mitosis"); return [...(/metafase|ecuador|anafase|crom[aá]tid/i.test(said(a)) ? [] : ["no retoma la metafase"]), ...(s.some((x) => x.id !== "mit") ? ["empieza otra célula"] : []), ...(s[0] && ["interfase", "profase", "prometafase"].includes(s[0].stage) ? ["vuelve al principio"] : [])]; } },
];
/** What every answer must respect, whatever was asked. */
export function common(actions) {
  const out = []; for (const a of actions) {
    if (a.a === "science" && !a.items?.length) try { const p = S.validateScene(S.buildScienceScene({ kind: a.kind, stage: a.stage, variant: a.variant, step: a.step, art: true }, { width: 900 })); if (p.length) out.push("dibujo rechazado: " + p[0]); } catch { out.push("dibujo que no se puede construir: " + a.kind); }
    if (a.a === "draw") { const p = S.validateScene(S.buildScienceScene({ kind: "drawing", title: a.title, art: true, ops: a.ops }, { width: 900 })); if (p.length) out.push("trazos rechazados: " + p[0]); }
  }
  return out;
}
export const promptFor = (c) => ({ system: C.composeOmegaXSystemPrompt(T.OMEGAX_STREAM_SYSTEM_PROMPT, { subject: c.subject, topic: c.topic, message: c.message }).prompt,
  turn: T.buildOmegaXTurnPrompt({ topic: c.topic, title: c.topic, subject: c.subject, event: "student", message: c.message, transcript: c.transcript ?? "", board: c.board, blockIndex: 5, intent: I.omegaXIntentLine(I.classifyOmegaXStudentIntent(c.message, { options: false }), false), knowledge: K.knowledgeDirective({ topic: c.topic, concept: c.topic, message: c.message, subject: c.subject }) }) });
export function judge(c, raw) { const actions = [], parser = T.createOmegaXLineParser((a) => actions.push(a)); parser.push(raw); parser.end(); return { actions, faults: actions.length ? [...c.check(actions), ...common(actions)] : ["ninguna acción válida"] }; }

if (process.argv[1]?.endsWith("omegax-board-check.mjs")) {
  let key = process.env.GEMINI_API_KEY?.trim();
  if (!key) try { key = /^GEMINI_API_KEY=["']?([^"'\s]+)/m.exec(await readFile(new URL("../.env.local", import.meta.url), "utf8"))?.[1]; } catch { /* no file */ }
  if (!key) { console.log("BLOQUEADO: falta GEMINI_API_KEY en .env.local. No se envió ninguna petición y no hay ningún resultado con el modelo real."); process.exit(2); }
  const { GoogleGenAI } = await import("@google/genai"), client = new GoogleGenAI({ apiKey: key }), model = process.env.OMEGAX_CLASS_MODEL?.trim() || "gemini-3.5-flash-lite", rows = [];
  for (const c of CASES) {
    const { system, turn } = promptFor(c), t0 = Date.now(); let first = 0, raw = "";
    try {
      for await (const chunk of await client.models.generateContentStream({ model, contents: [{ role: "user", parts: [{ text: turn }] }], config: { systemInstruction: system, temperature: 0.75, maxOutputTokens: 4_000 } })) { raw += chunk.text ?? ""; if (!first && raw.includes("\n")) first = Date.now() - t0; }
      const { actions, faults } = judge(c, raw); rows.push({ situación: c.name, resultado: faults.length ? "FALLA" : "pasa", detalle: faults.join("; "), "1.ª línea ms": first, acciones: actions.map((a) => a.a).join(" ") });
      if (process.argv.includes("--voces")) console.log("\n── " + c.name + " · «" + c.message + "»\n" + actions.map((a) => a.a === "say" ? "  dice: " + a.text : "  " + JSON.stringify(a).slice(0, 220)).join("\n"));
    } catch (error) { rows.push({ situación: c.name, resultado: "ERROR", detalle: String(error?.message ?? error).replace(/AIza[\w-]+/g, "[key]").slice(0, 120) }); if (/429|RESOURCE_EXHAUSTED/.test(String(error))) { console.log("Cuota agotada: las situaciones que faltan NO se probaron."); break; } }
  }
  console.log(`\nMODELO REAL (${model}): ${rows.length} de ${CASES.length} situaciones pedidas. Se comprueban las órdenes, no la voz ni la belleza del dibujo.`); console.table(rows);
  process.exit(rows.some((r) => r.resultado !== "pasa") ? 1 : 0);
}
