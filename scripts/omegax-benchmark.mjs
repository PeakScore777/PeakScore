/**
 * OMEGAX BENCHMARK — ten student profiles through the REAL modules of the class (intents, pedagogy, mastery, director,
 * knowledge, prompt composer, turn prompt).
 *
 *   npm run bench:omegax            → offline: scripted students, no model. Measures decisions and size, NOT learning.
 *   npm run bench:omegax -- --real  → also asks Gemini for real blocks with GEMINI_API_KEY (spends free quota; ~20 requests).
 *
 * It prints counts of what ran. It never prints a key and never turns a simulated number into a claim about students.
 */
import { readFile } from "node:fs/promises";
const lib = (n) => import("../lib/ai/" + n + ".ts");
const [I, P, M, D, K, C, T, V] = await Promise.all(["omegax-student-intent", "omegax-pedagogy", "omegax-mastery", "omegax-director", "omegax-knowledge", "omegax-prompt-composer", "omegax-stream-protocol", "omegax-verify"].map(lib));
const REAL = process.argv.includes("--real"), BLOCKS = 24;
let seed = 20261227;
const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const pick = (list) => list[Math.floor(rnd() * list.length)];

/** right: chance of a correct answer without help; says: what else he says between questions. */
const PROFILES = [
  { name: "Principiante en mitosis", subject: "Ciencias Naturales", topic: "La mitosis", right: 0.35, says: ["no entendí", "¿por qué?", "repítelo más fácil", "dibújalo"] },
  { name: "Avanzada en funciones", subject: "Matemáticas", topic: "Función cuadrática", right: 0.95, says: ["eso ya lo sé", "hazlo más difícil", "¿y si a es negativo?"] },
  { name: "Error persistente en fracciones", subject: "Matemáticas", topic: "Suma de fracciones", right: 0.2, says: ["creo que se suman arriba y abajo", "no estoy de acuerdo", "no entiendo"] },
  { name: "Responde poco", subject: "Sociales y Ciudadanas", topic: "Independencia de Colombia", right: 0.5, silent: 0.6, says: ["sí", "ajá"] },
  { name: "Curiosa, salta de tema", subject: "Ciencias Naturales", topic: "Ley de Ohm", right: 0.7, says: ["¿y eso qué tiene que ver con la mitocondria?", "¿qué pasa si quito el bombillo?", "¿y los imanes?"] },
  { name: "Cansado", subject: "Lectura Crítica", topic: "Tesis y argumentos", right: 0.5, says: ["estoy cansado", "espera", "ya no doy más"] },
  { name: "Bromista", subject: "Sociales y Ciudadanas", topic: "La Violencia y el Bogotazo", right: 0.6, says: ["jajaja", "cuéntame un chiste", "ok"] },
  { name: "Discute con razones", subject: "Lectura Crítica", topic: "Falacias", right: 0.8, says: ["no me convence", "no estoy de acuerdo", "¿por qué?"] },
  { name: "Inglés básico", subject: "Inglés", topic: "Present perfect", right: 0.4, says: ["no entendí", "dame otro ejemplo", "¿cuál es la diferencia con el pasado simple?"] },
  { name: "Visual", subject: "Ciencias Naturales", topic: "Tiro parabólico", right: 0.65, says: ["dibújalo", "acércate a la curva", "¿y si cambio el ángulo?"] },
];
const full = T.OMEGAX_STREAM_SYSTEM_PROMPT;
function lesson(p, visit) {
  const now = Date.UTC(2026, 11, 27) + p.day * 86_400_000;
  let ped = P.startConcept(M.seedPedagogy(P.createPedagogy(), p.book, p.subject, p.topic), p.topic), memory = D.createDirector();
  for (let b = 0; b < BLOCKS; b += 1) {
    let intent = null, message = "", correct = null, evidence = { kind: "none" }, event = b ? "continue" : "start";
    if (b && p.asked) {
      if (rnd() < (p.silent ?? 0.05)) { evidence = { kind: "noAnswer" }; event = "no-answer"; }
      else { correct = rnd() < Math.min(0.97, p.right + (3 - ped.support) * -0.03 + b * 0.006); evidence = { kind: "answer", correct }; intent = "answer"; event = "student"; message = "la B"; }
    } else if (b && rnd() < 0.45) {
      message = pick(p.says); intent = I.classifyOmegaXStudentIntent(message, { options: false }); event = "student";
      if (["confusion", "why"].includes(intent)) evidence = { kind: "confusion" }; else if (intent === "confirm") evidence = { kind: "confirm" }; else if (intent === "advance") evidence = { kind: "prior", level: 0.4 };
    }
    p.book = M.recordEvidence(p.book, { subject: p.subject, concept: p.topic, phase: ped.phase, evidence, now });
    ped = P.advance(ped, evidence);
    const d = D.direct({ memory, pedagogy: ped, ladder: p.book[M.conceptKey(p.subject, p.topic)]?.level ?? 0, intent, topic: p.topic, concept: p.topic, correct });
    memory = d.memory; p.asked = d.ask;
    const knowledge = K.knowledgeDirective({ topic: p.topic, concept: p.topic, message, subject: p.subject, depth: d.depth });
    const system = C.composeOmegaXSystemPrompt(full, { subject: p.subject, topic: p.topic, message }).prompt;
    const turn = T.buildOmegaXTurnPrompt({ topic: p.topic, title: p.topic, subject: p.subject, event, message, transcript: "", board: "", blockIndex: b, teaching: D.directorDirective(d, !b), intent: intent ? I.omegaXIntentLine(intent, false) : undefined, knowledge });
    visit({ b, d, ped, intent, message, knowledge, system, turn, correct });
  }
}
const mean = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
const rows = [], problems = [];
let blocks = 0;
for (const p of PROFILES) {
  p.book = {};
  const seen = [];
  // Three classes on different days: the second and third start from what the first left.
  for (p.day of [0, 1, 4]) { p.asked = false; lesson(p, (x) => { seen.push({ ...x, day: p.day }); blocks += 1; }); }
  const tech = seen.map((x) => x.d.technique);
  const repeated = tech.filter((t, i) => i && t === tech[i - 1] && seen[i].day === seen[i - 1].day).length;
  let streak = 0, worst = 0;
  for (const x of seen) { streak = x.d.ask && x.b ? streak + 1 : 0; worst = Math.max(worst, streak); }
  const first = seen.filter((x) => x.day === 0).map((x) => x.d.depth), last = seen.filter((x) => x.day === 4).map((x) => x.d.depth);
  if (!seen.every((x) => x.knowledge)) problems.push(p.name + ": bloques sin conocimiento de base");
  if (/Violencia/.test(p.topic) && seen.some((x) => x.d.register === "juega")) problems.push(p.name + ": bromea con un tema con víctimas");
  if (seen.some((x) => x.intent === "tired" && x.d.register !== "breve")) problems.push(p.name + ": ignora el cansancio");
  for (const x of seen) if (new TextEncoder().encode(x.turn).length > 32_000) problems.push(p.name + ": turno demasiado largo");
  rows.push({ perfil: p.name, "técnicas distintas": new Set(tech).size, "misma técnica seguida": repeated, "preguntas %": Math.round(mean(seen.map((x) => (x.d.ask ? 100 : 0)))), "preguntas seguidas": worst, "prof. día 1": mean(first).toFixed(1), "prof. día 5": mean(last).toFixed(1), "nivel final": p.book[M.conceptKey(p.subject, p.topic)]?.level ?? 0, "prompt sistema": Math.round(mean(seen.map((x) => x.system.length))), "turno": Math.round(mean(seen.map((x) => x.turn.length))) });
}
console.log(`SIN MODELO: ${PROFILES.length} perfiles guionizados × 3 clases × ${BLOCKS} bloques = ${blocks} decisiones. Mide decisiones y tamaño, no aprendizaje.`);
console.table(rows);
const size = mean(rows.map((r) => r["prompt sistema"]));
console.log(`Prompt de sistema: antes ${full.length} caracteres en todas las materias; ahora ${Math.round(size)} de media (${Math.round((1 - size / full.length) * 100)} % menos).`);
console.log(problems.length ? "PROBLEMAS:\n" + [...new Set(problems)].join("\n") : "Reglas comprobadas sin incumplimientos: conocimiento en cada bloque, respeto en temas con víctimas, cansancio atendido, turno dentro del límite.");

if (REAL) {
  let key = process.env.GEMINI_API_KEY?.trim();
  if (!key) try { key = /^GEMINI_API_KEY=["']?([^"'\s]+)/m.exec(await readFile(new URL("../.env.local", import.meta.url), "utf8"))?.[1]; } catch { /* no file */ }
  if (!key) { console.log("\nCON MODELO: BLOQUEADO. Falta GEMINI_API_KEY en .env.local; no se ejecutó ninguna petición."); process.exit(2); }
  const { GoogleGenAI } = await import("@google/genai");
  const client = new GoogleGenAI({ apiKey: key }), out = [];
  for (const p of PROFILES) for (const [event, message] of [["start", ""], ["student", p.says[0]]]) {
    const intent = message ? I.classifyOmegaXStudentIntent(message, { options: false }) : null;
    const d = D.direct({ memory: D.createDirector(), pedagogy: P.createPedagogy(), ladder: 0, intent, topic: p.topic, concept: p.topic });
    const actions = [], started = Date.now();
    let firstLine = 0, raw = "";
    const parser = T.createOmegaXLineParser((a) => { firstLine ||= Date.now() - started; actions.push(a); });
    try {
      const stream = await client.models.generateContentStream({ model: "gemini-3.5-flash-lite", contents: [{ role: "user", parts: [{ text: T.buildOmegaXTurnPrompt({ topic: p.topic, title: p.topic, subject: p.subject, event, message, transcript: "", board: "", teaching: D.directorDirective(d, !message), intent: intent ? I.omegaXIntentLine(intent, false) : undefined, knowledge: K.knowledgeDirective({ topic: p.topic, message, subject: p.subject, depth: d.depth }) }) }] }], config: { systemInstruction: C.composeOmegaXSystemPrompt(full, { subject: p.subject, topic: p.topic, message }).prompt, temperature: 0.75, maxOutputTokens: 4_000 } });
      for await (const chunk of stream) { raw += chunk.text ?? ""; parser.push(chunk.text ?? ""); }
      parser.end();
      const texts = actions.flatMap((a) => (a.text ? [a.text] : [])), lines = raw.split("\n").filter((l) => l.trim().startsWith("{")).length;
      out.push({ perfil: p.name, evento: event, "1.ª acción ms": firstLine, acciones: actions.length, "líneas descartadas": Math.max(0, lines - actions.length), "cuentas falsas": texts.flatMap((t) => V.falseClaims(t)).length, preguntas: actions.filter((a) => a.a === "ask").length, visual: actions.some((a) => ["image", "sketch", "science", "plot", "diagram", "table", "sim", "map", "chart"].includes(a.a)), "título genérico": actions.some((a) => a.style === "heading" && /^(introducci|conceptos principales|desarrollo|explicaci)/i.test(a.text)) });
    } catch (error) { out.push({ perfil: p.name, evento: event, error: String(error?.message ?? error).replace(/AIza[\w-]+/g, "[key]").slice(0, 80) }); if (/429|RESOURCE_EXHAUSTED/.test(String(error))) break; }
  }
  console.log(`\nCON MODELO REAL: ${out.length} peticiones hechas.`);
  console.table(out);
}
process.exit(problems.length ? 1 : 0);
