/**
 * The central director of a class. Everything that used to decide on its own (visual plan, resource, pedagogy phase, unit of
 * the curriculum, memory) keeps its job; this module looks at the whole state once per block and decides the things that
 * belong to nobody: how deep to go, WHICH teaching technique, in what tone, whether it is time to ask or to let him listen,
 * and which directive gives way when there is no room. Pure: no React, no network, no model call.
 */
import type { PedagogyState } from "@/lib/ai/omegax-pedagogy";
import type { OmegaXStudentIntent } from "@/lib/ai/omegax-student-intent";
import type { Depth } from "@/lib/ai/omegax-knowledge";
import { simFor } from "@/lib/ai/omegax-simulations";

export type Technique =
  | "pregunta-diagnostica" | "analogia-con-limite" | "historia-breve" | "experimento-mental" | "ejemplo-resuelto" | "contraejemplo"
  | "simulacion" | "mapa-de-relaciones" | "prediccion" | "recuperacion" | "feynman" | "por-que-encadenado" | "error-a-corregir"
  | "problema-contextual" | "comparacion" | "pregunta-saber-11" | "reflexion-sobre-su-metodo";
export type Register = "neutral" | "paciente" | "celebra" | "juega" | "reta" | "sobrio" | "breve";

const HOW: Record<Technique, string> = {
  "pregunta-diagnostica": "una pregunta corta que revele qué sabe ya; espera la respuesta antes de explicar",
  "analogia-con-limite": "UNA analogía sostenida y, al final, di en una frase dónde deja de funcionar",
  "historia-breve": "una escena o misterio real de dos o tres frases que haga necesaria la idea",
  "experimento-mental": "«imagina que cambiamos una sola cosa»: que siga la consecuencia contigo hasta el final",
  "ejemplo-resuelto": "un caso completo, diciendo por qué das cada paso",
  contraejemplo: "un caso que parece cumplirlo y no lo cumple, y qué le falta",
  simulacion: "la simulación del tablero: primero que prediga, luego que mueva UNA variable, luego que explique lo que vio",
  "mapa-de-relaciones": "un mapa pequeño (3 a 5 ideas) con el verbo en cada flecha",
  prediccion: "que prediga antes de que muestres el resultado; después contrasta su predicción con lo que pasó",
  recuperacion: "que recuerde sin mirar el tablero; no des la respuesta en la pregunta",
  feynman: "que te lo explique como a un niño de diez años; detecta la palabra que usa sin entender y trabaja solo esa",
  "por-que-encadenado": "dos «¿y por qué?» seguidos sobre su propia respuesta, no más",
  "error-a-corregir": "una solución con un error típico: que lo encuentre y diga por qué está mal",
  "problema-contextual": "un problema con contexto y datos, donde primero diga qué le piden y qué dato sobra",
  comparacion: "dos conceptos vecinos en una tabla de 2 o 3 criterios: qué comparten y qué los separa",
  "pregunta-saber-11": "una pregunta original con contexto y cuatro opciones; cada distractor nace de un error concreto",
  "reflexion-sobre-su-metodo": "que diga qué paso le costó y qué hará distinto la próxima vez, en una frase",
};
/** Techniques that serve each phase of the class, in order of preference. */
const FOR_PHASE: Record<PedagogyState["phase"], Technique[]> = {
  // Legacy persisted phase: teach first; no diagnostic question before the explanation.
  diagnostico: ["historia-breve", "analogia-con-limite", "ejemplo-resuelto"],
  explicacion: ["historia-breve", "analogia-con-limite", "simulacion", "experimento-mental", "mapa-de-relaciones", "comparacion"],
  ejemplo: ["ejemplo-resuelto", "contraejemplo", "simulacion"],
  guiada: ["prediccion", "simulacion", "problema-contextual", "error-a-corregir"],
  recuperacion: ["recuperacion", "comparacion", "error-a-corregir"],
  autoexplicacion: ["feynman", "por-que-encadenado"],
  icfes: ["pregunta-saber-11", "problema-contextual"],
  retroalimentacion: ["contraejemplo", "analogia-con-limite", "ejemplo-resuelto", "experimento-mental", "comparacion"],
  repaso: ["recuperacion", "mapa-de-relaciones", "reflexion-sobre-su-metodo"],
};
export const TECHNIQUES = Object.keys(HOW) as Technique[];
const ASKS = new Set<Technique>(["pregunta-diagnostica", "prediccion", "recuperacion", "feynman", "por-que-encadenado", "error-a-corregir", "problema-contextual", "pregunta-saber-11", "reflexion-sobre-su-metodo", "simulacion"]);

const TONE: Record<Register, string> = {
  neutral: "cercano y natural, sin muletillas",
  paciente: "paciente: frases más cortas, una idea por vez y nada de «es fácil» ni «como ya dije»",
  celebra: "celébrale algo CONCRETO de lo que hizo bien, en una frase, y sigue",
  juega: "síguele la broma en una frase y vuelve al tema",
  reta: "sube la exigencia con confianza: menos pistas, un caso que no se resuelva de memoria",
  sobrio: "sobrio y respetuoso: el tema incluye víctimas; sin chistes",
  breve: "está cansado: cierra la idea en curso, ofrece parar o un repaso de un minuto y no abras nada nuevo",
};
/** Subjects with real victims: humour is switched off by code, not left to the model's taste. */
const GRAVE = /\b(?:holocausto|genocidio|bogotazo|la violencia|conflicto armado|victimas|desplazamiento forzado|masacre|esclavi\w+|hiroshima|suicidi\w+|abuso|tortura|terrorismo)\b/;

export type DirectorMemory = { /** Techniques used per concept, oldest first. */ used: Record<string, Technique[]>; /** Blocks in a row without asking anything. */ sinceAsk: number; /** Blocks in a row that asked. */ askStreak: number; depth: Depth; depthNudge: number; last: Technique | null };
export const createDirector = (): DirectorMemory => ({ used: {}, sinceAsk: 0, askStreak: 0, depth: 2, depthNudge: 0, last: null });

export type DirectorInput = { memory: DirectorMemory; pedagogy: PedagogyState; ladder: number; intent: OmegaXStudentIntent | null; topic: string; concept: string; /** The last graded answer of this block, if any. */ correct?: boolean | null; opening?: boolean; /** The stage of the class: only explaining, or time to ask. Without it the director decides as before. */ mode?: "teach" | "ask" };
export type Decision = { depth: Depth; technique: Technique; register: Register; ask: boolean; simulation: string | null; memory: DirectorMemory };
const plain = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
/** A record that remembers only its most recent entries: a class of hours must not grow without end. */
export function latest<T>(record: Record<string, T>, key: string, value: T, cap: number): Record<string, T> {
  const rest = Object.entries(record).filter(([k]) => k !== key);
  return Object.fromEntries([...rest.slice(-(cap - 1)), [key, value]]);
}
const clamp = (n: number) => Math.max(1, Math.min(5, Math.round(n))) as Depth;

export function direct(input: DirectorInput): Decision {
  const { memory, pedagogy, intent } = input;
  const concept = input.concept || input.topic;
  // Depth: what earlier classes proved, moved by what he asks for now. Asking for more is a request, not a proof of mastery.
  const nudge = Math.max(-2, Math.min(2, memory.depthNudge + (intent === "harder" ? 1 : intent === "easier" || intent === "confusion" || intent === "tired" ? -1 : intent === "advance" ? 0.5 : 0)));
  const depth = clamp(1.5 + input.ladder * 0.55 + (3 - pedagogy.support) * 0.35 + nudge);
  const sim = simFor(concept) ?? simFor(input.topic);
  const used = memory.used[concept] ?? [];
  const phase = pedagogy.phase === "diagnostico" ? "explicacion" : pedagogy.phase;
  let options = FOR_PHASE[phase];
  if (intent === "whatif") options = ["experimento-mental", "simulacion"];
  else if (intent === "compare") options = ["comparacion"];
  else if (intent === "example") options = ["ejemplo-resuelto", "contraejemplo", "problema-contextual"];
  else if (intent === "disagree") options = ["contraejemplo", "por-que-encadenado"];
  else if (intent === "advance" || intent === "quiz") options = ["recuperacion", "error-a-corregir", "problema-contextual"];
  else if (intent === "easier") options = ["ejemplo-resuelto", "analogia-con-limite", "comparacion"];
  else if (intent === "alone") options = ["problema-contextual"];
  else if (intent === "confusion") options = ["analogia-con-limite", "ejemplo-resuelto", "experimento-mental", "contraejemplo", "comparacion"];
  options = options.filter((t) => t !== "simulacion" || sim);
  if (input.mode === "teach") { const teaching = options.filter((t) => !ASKS.has(t)); options = teaching.length ? teaching : ["ejemplo-resuelto", "analogia-con-limite", "experimento-mental", "comparacion", "mapa-de-relaciones", "historia-breve"]; }
  // Not two interrogations in a row, and not a monologue either.
  const tooManyQuestions = intent !== "quiz" && memory.askStreak >= (intent === "answer" ? 3 : 2);
  const calm = tooManyQuestions ? options.filter((t) => !ASKS.has(t)) : options;
  // A phase made only of questions breathes with one block that teaches; the phase goes on in the next.
  const pool: Technique[] = calm.length ? calm : ["ejemplo-resuelto", "contraejemplo", "mapa-de-relaciones", "comparacion"];
  // A technique that was used with this concept comes back only when every other one was tried: changing strategy is real.
  const technique = pool.find((t) => !used.includes(t)) ?? [...pool].sort((a, b) => used.lastIndexOf(a) - used.lastIndexOf(b))[0];
  const grave = GRAVE.test(plain(input.topic + " " + concept));
  const register: Register = intent === "tired" ? "breve" : grave ? "sobrio" : intent === "confusion" || intent === "easier" || input.correct === false ? "paciente" : intent === "joke" ? "juega" : intent === "harder" ? "reta" : input.correct === true ? "celebra" : "neutral";
  const ask = input.mode ? input.mode === "ask" : ASKS.has(technique) || (memory.sinceAsk >= 3 && intent !== "tired");
  return {
    depth, technique, register, ask, simulation: technique === "simulacion" && sim ? sim.kind : null,
    memory: { used: latest(memory.used, concept, [...used, technique].slice(-10), 60), sinceAsk: ask ? 0 : memory.sinceAsk + 1, askStreak: ask ? memory.askStreak + 1 : 0, depth, depthNudge: nudge, last: technique },
  };
}

const DEPTH = ["", "INTUITIVA: que lo pueda contar con sus palabras; sin fórmulas ni excepciones", "FUNDAMENTAL: definición correcta, partes y cómo funciona", "INTERMEDIA: relaciones, un ejemplo y una aplicación", "AVANZADA: casos especiales, excepciones y el porqué del porqué", "DE DOMINIO: problema nuevo, argumentar y transferir; casi sin pistas"];
export function directorDirective(d: Decision, opening = false): string {
  return [
    `DIRECTOR DE LA CLASE (decidido por el sistema): profundidad ${d.depth}/5, ${DEPTH[d.depth]}.`,
    `TÉCNICA DE ESTE BLOQUE: ${HOW[d.technique]}.` + (d.simulation ? ` Envía {"a":"sim","kind":"${d.simulation}"} si todavía no está en la pizarra.` : ""),
    d.ask ? "Cierra con UNA sola pregunta y espera." : "Este bloque enseña: no cierres con una pregunta; deja una idea abierta que lleve al siguiente.",
    `TONO: ${TONE[d.register]}.`,
    ...(opening ? ["TÍTULOS CON IDENTIDAD: cada \"heading\" dice de qué va la idea (una pregunta real, un contraste o la función de la cosa: «El voltaje empuja, la resistencia frena»), 3 a 9 palabras. Nunca «Introducción», «Conceptos principales», «Desarrollo» ni «Explicación». Claro antes que ingenioso."] : []),
  ].join("\n");
}

/** Joins the directives of a block inside a budget. The first ones are never cut; the last optional ones leave whole. */
export function assembleDirectives(parts: ReadonlyArray<{ text: string; required?: boolean }>, budget: number): string {
  const kept = parts.map((p) => ({ ...p, text: p.text.trim() })).filter((p) => p.text);
  const size = () => kept.reduce((n, p) => n + p.text.length + 1, 0);
  for (let i = kept.length - 1; i >= 0 && size() > budget; i -= 1) if (!kept[i].required) kept.splice(i, 1);
  return kept.map((p) => p.text).join("\n").slice(0, budget);
}
