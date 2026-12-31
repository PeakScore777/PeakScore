/**
 * OmegaX's PEDAGOGICAL MEMORY and METHOD, as pure functions (no React, no I/O).
 *
 * Why (root causes found on 11 Dec 2026, docs/OMEGAX-STUDDY-PARITY-2026-12-11.md §7):
 *  1. Each block only received the last 6,000 characters of what was said, as
 *     raw text, plus a session state that recorded what was WRITTEN (headings,
 *     examples) but nothing that was SAID: analogies, questions asked and
 *     answered, drawing parts already explained. After ~6–8 minutes the
 *     model could not know that "the mitochondrion is the power plant" had
 *     been said, and even before that it re-explained it in other words.
 *  2. The method (broad frame → zoom in → visualize → calibrate) lived only
 *     in the prompt as advice. Nothing tracked which subtopic of the class
 *     was being taught, which were done, or what the next step was.
 *
 * This module keeps, per class:
 *  - the ROUTE: the subtopics of the class in order (sent by the model in the
 *    first block's plan as "outline"), which are done and which is current;
 *  - the STAGE of the method for the next block, decided by code from what
 *    really happened (not left to the model);
 *  - ideas with STABLE IDs (concept → explanations, analogies, examples);
 *  - questions asked, answered and pending; student errors and understood
 *    concepts; drawings and the parts already explained.
 * It serialises to a compact block for every turn and decides, without any
 * model call, whether a new spoken line is a PARAPHRASE of an explanation
 * already given (same concept, same analogy role, nothing new).
 */

import type { OmegaXAction } from "@/lib/ai/omegax-stream-protocol";

export type OmegaXStage = "marco" | "zoom" | "visualizacion" | "calibracion" | "correccion";

export type OmegaXAnalogy = { concept: string; role: string; vehicle: string; block: number };

export type OmegaXTeachingMemory = {
  /** Subtopics of the class in order, as the plan named them. */
  route: string[];
  /** Index of the subtopic being taught (-1 = broad frame, before the first). */
  current: number;
  /** Subtopics already developed (indexes into route). */
  done: number[];
  /** Stage of the method for the NEXT block. */
  stage: OmegaXStage;
  /** Concept ids and the informative terms already said about each. */
  ideas: Record<string, string[]>;
  /** Analogies already used, with their role (one main analogy per concept). */
  analogies: OmegaXAnalogy[];
  /** Questions asked to the student: text, concept, answered or not. */
  questions: Array<{ text: string; concept: string; answered: boolean }>;
  /** Drawings on the board and the parts already pointed at and explained. */
  drawings: Array<{ id: string; caption: string; explained: string[] }>;
  /** Concept the teacher is talking about now (last one named). */
  focus: string;
  /** Blocks executed. */
  blocks: number;
  /** Last block in which the student was asked to check understanding. */
  lastCheckBlock: number;
  /** Result of the last check, if any. */
  lastCheck: "correct" | "wrong" | "none" | "";
};

export function createOmegaXTeachingMemory(): OmegaXTeachingMemory {
  return { route: [], current: -1, done: [], stage: "marco", ideas: {}, analogies: [], questions: [], drawings: [], focus: "", blocks: 0, lastCheckBlock: -9, lastCheck: "" };
}

// ── words ─────────────────────────────────────────────────────────────────

const strip = (value: string) => value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const tokens = (value: string) => strip(value).match(/[a-zñ0-9]+/g) ?? [];

/** A stable id for an idea: its main words, accent- and case-free ("La mitocondria" → "mitocondria"). */
export function conceptId(text: string): string {
  const skip = new Set(["el", "la", "los", "las", "un", "una", "de", "del", "y", "en", "que", "es", "su", "sus", "al", "lo", "por", "para", "con", "como"]);
  return tokens(text).filter((word) => !skip.has(word) && word.length > 1).slice(0, 4).join("-");
}

/**
 * Structures and concepts a spoken line can be ABOUT (so "Es la planta que…"
 * after "La mitocondria…" is attributed to the mitochondrion). Lowercase, no accents.
 */
const SUBJECTS = [
  "mitocondria", "nucleo", "nucleolo", "membrana", "citoplasma", "ribosoma", "reticulo endoplasmatico rugoso", "reticulo endoplasmatico liso", "reticulo",
  "aparato de golgi", "golgi", "lisosoma", "vesicula", "vacuola", "cloroplasto", "pared celular", "centriolo", "citoesqueleto", "celula",
  "adn", "arn", "gen", "cromosoma", "proteina", "enzima", "aminoacido", "atp", "mitosis", "meiosis", "fotosintesis", "respiracion celular",
  "neurona", "corazon", "pulmon", "sangre", "atomo", "electron", "proton", "neutron", "molecula", "fuerza", "energia potencial", "energia cinetica",
  "funcion", "parabola", "pendiente", "derivada", "fraccion", "porcentaje", "bogotazo", "gaitan", "frente nacional", "constitucion",
];

/** Roles of an analogy: the job the image explains (vehicles and their domain words). */
const ROLES: Record<string, { vehicles: string[]; domain: string[] }> = {
  energia: {
    vehicles: ["central electrica", "planta electrica", "fabrica de energia", "planta de energia", "generador", "bateria", "pila", "motor", "gasolina", "combustible", "planta"],
    domain: ["energia", "electricidad", "electrica", "potencia", "luz", "corriente", "funcione", "funcionar", "suministra", "suministrar", "produce", "producir", "genera", "generar"],
  },
  control: { vehicles: ["jefe", "cerebro", "oficina del jefe", "centro de mando", "director", "alcalde", "capitan", "computador central", "gerente"], domain: ["control", "controla", "ordenes", "manda", "decide", "dirige", "instrucciones"] },
  barrera: { vehicles: ["celador", "portero", "muro", "frontera", "puerta", "filtro", "guardia", "aduana", "muralla", "vigilante"], domain: ["entra", "sale", "entrar", "salir", "paso", "deja", "protege"] },
  fabrica: { vehicles: ["fabrica", "taller", "cocina", "panaderia", "linea de produccion", "ensambladora", "maquila"], domain: ["fabrica", "produce", "arma", "ensambla", "construye", "hace"] },
  transporte: { vehicles: ["carretera", "autopista", "transmilenio", "bus", "camion", "tuberia", "metro", "via", "tren"], domain: ["transporta", "lleva", "mueve", "viaja", "recorre"] },
  empaque: { vehicles: ["oficina de correos", "correo", "empacadora", "mensajeria", "rappi", "domicilio", "servientrega"], domain: ["empaca", "envia", "despacha", "paquetes", "reparte"] },
  almacen: { vehicles: ["bodega", "despensa", "tarro", "nevera", "almacen", "closet", "alcancia"], domain: ["guarda", "almacena", "reserva"] },
  reciclaje: { vehicles: ["basurero", "reciclaje", "camion de la basura", "aseador", "reciclador", "triturador"], domain: ["basura", "desechos", "recicla", "destruye", "limpia"] },
  instrucciones: { vehicles: ["planos", "receta", "manual", "instrucciones", "libro de recetas", "codigo", "plano"], domain: ["instrucciones", "informacion", "guarda la informacion"] },
};

const ALL_ROLE_WORDS = new Set(Object.values(ROLES).flatMap((role) => [...role.vehicles, ...role.domain].flatMap((item) => item.split(" "))));

/** Informative words (domain terms, numbers): what makes a line NEW. Generic verbs are not. */
const GENERIC = new Set(("sin esta este esa ese esto eso todo toda todos todas cosa cosas parte partes algo mucho mucha muchos muchas mas menos muy bien asi tambien ademas entonces " +
  "pues porque cuando donde puede podria pueden hacer hace realizar realiza actividades actividad necesaria necesario necesita sirve sirven trabajo trabaja " +
  "tiene tienen hay ser estar esta estan fue era son sus tus nuestra celula cuerpo vida vivo viva imaginate imagina piensa mira ojo ves " +
  "para como pero sobre entre desde hasta cada otra otro otros otras donde aqui alli ahora siempre nunca solo sola algun alguna ningun ninguna " +
  "sola tanto tanta dentro fuera antes despues mientras igual misma mismo").split(" "));

function informativeWords(line: string, concept: string): string[] {
  const conceptWords = new Set(concept.split("-"));
  return [...new Set(tokens(line).filter((word) => (word.length > 3 || /\d/.test(word)) && !GENERIC.has(word) && !ALL_ROLE_WORDS.has(word) && !conceptWords.has(word)))];
}

/**
 * The concept a line talks about. In an analogy it is the subject named
 * BEFORE the image ("La mitocondria funciona como la central eléctrica de la
 * célula" → mitocondria; "Sin esta fábrica de energía, la célula…" → the
 * current focus, since «la célula» comes after the image). Otherwise the
 * first subject named, "célula" only when nothing more specific is.
 */
export function subjectOf(line: string, focus: string): string {
  const text = " " + tokens(line).join(" ") + " ";
  const analogy = analogyOf(line);
  const limit = analogy ? text.indexOf(" " + analogy.vehicle + " ") : text.length;
  let generic = "";
  let best = { at: Infinity, subject: "" };
  for (const subject of SUBJECTS) {
    const at = text.indexOf(" " + subject + " ");
    if (at < 0 || at >= limit) continue;
    if (subject === "celula") { generic = subject; continue; }
    if (at < best.at) best = { at, subject };
  }
  if (best.subject) return conceptId(best.subject);
  // In an analogy the image governs: "esta fábrica…" is about what we were discussing.
  if (generic && !(analogy && focus)) return conceptId(generic);
  return focus || (generic ? conceptId(generic) : "");
}

/** The analogy a line makes, if any: its role and the vehicle used. */
export function analogyOf(line: string): { role: string; vehicle: string } | null {
  const text = " " + tokens(line).join(" ") + " ";
  let best: { role: string; vehicle: string } | null = null;
  for (const [role, { vehicles }] of Object.entries(ROLES)) {
    for (const vehicle of vehicles) {
      if (text.includes(" " + vehicle + " ") && (!best || vehicle.length > best.vehicle.length)) best = { role, vehicle };
    }
  }
  return best;
}

// ── decisions ─────────────────────────────────────────────────────────────

/**
 * Case B of repetition: a NEW spoken line that re-explains an idea already
 * explained with the same kind of analogy and adds nothing (no new term,
 * number or name). "La mitocondria es la central eléctrica" → "Es la planta
 * que suministra la energía" → "Sin esta fábrica de energía…" are one idea
 * said three times. A complementary line ("produce ATP por respiración
 * celular", "por eso el músculo tiene miles") adds terms and passes.
 * A correction of the student's mistake is never blocked.
 */
export function isRedundantExplanation(memory: OmegaXTeachingMemory, line: string, correcting = false): boolean {
  if (correcting) return false;
  const analogy = analogyOf(line);
  if (!analogy) return false;
  const concept = subjectOf(line, memory.focus);
  if (!concept) return false;
  const used = memory.analogies.some((item) => item.concept === concept && item.role === analogy.role);
  if (!used) return false;
  const known = new Set(memory.ideas[concept] ?? []);
  return informativeWords(line, concept).every((word) => known.has(word));
}

/** A question already answered by the student is not asked again (same concept, mostly the same words). */
export function isRepeatedQuestion(memory: OmegaXTeachingMemory, text: string): boolean {
  const asked = new Set(tokens(text).filter((word) => word.length > 3 && !GENERIC.has(word)));
  if (asked.size < 2) return false;
  return memory.questions.some((question) => {
    if (!question.answered) return false;
    const before = new Set(tokens(question.text).filter((word) => word.length > 3 && !GENERIC.has(word)));
    const shared = [...asked].filter((word) => before.has(word)).length;
    return shared / Math.min(asked.size, before.size) >= 0.7;
  });
}

const routeIndex = (route: readonly string[], heading: string): number => {
  const key = new Set(conceptId(heading).split("-"));
  let best = -1;
  let bestScore = 0;
  route.forEach((item, index) => {
    const words = conceptId(item).split("-");
    const score = words.filter((word) => key.has(word)).length / Math.max(1, words.length);
    if (score > bestScore) { best = index; bestScore = score; }
  });
  return bestScore >= 0.5 ? best : -1;
};

/** What was said about the last 40 ideas; the one being told moves to the end. */
const withIdea = (ideas: Record<string, string[]>, concept: string, words: string[]): Record<string, string[]> => {
  const known = [...new Set([...(ideas[concept] ?? []), ...words])].slice(-40);
  return Object.fromEntries([...Object.entries(ideas).filter(([name]) => name !== concept).slice(-39), [concept, known]]);
};
/** The route is over, or the class went to another topic: the outline of the plan becomes the new route. */
const needsRoute = (memory: OmegaXTeachingMemory, outline: string[]) => !memory.route.length
  || memory.route.every((_, index) => index === memory.current || memory.done.includes(index)) && outline.some((item) => routeIndex(memory.route, item) < 0)
  || outline.length >= 3 && outline.every((item) => routeIndex(memory.route, item) < 0);

/** One executed action. Returns a new memory (never mutates). */
export function reduceOmegaXTeaching(memory: OmegaXTeachingMemory, action: OmegaXAction, block = memory.blocks): OmegaXTeachingMemory {
  switch (action.a) {
    case "plan": {
      const outline = (action.outline ?? []).filter(Boolean).slice(0, 8);
      return { ...memory, blocks: memory.blocks + 1, ...(outline.length && needsRoute(memory, outline) ? { route: outline, current: -1, done: [] } : {}) };
    }
    case "write": {
      if (action.q) return memory;
      if (action.style === "heading") {
        const concept = conceptId(action.text);
        const index = routeIndex(memory.route, action.text);
        const done = memory.current >= 0 && index !== memory.current && !memory.done.includes(memory.current) ? [...memory.done, memory.current] : memory.done;
        return { ...memory, focus: subjectOf(action.text, concept) || concept, current: index >= 0 ? index : memory.current, done, stage: memory.stage === "marco" ? "zoom" : memory.stage };
      }
      const concept = subjectOf(action.text, memory.focus);
      if (!concept) return memory;
      return { ...memory, ideas: withIdea(memory.ideas, concept, informativeWords(action.text, concept)) };
    }
    case "say":
    case "ask": {
      const concept = subjectOf(action.text, memory.focus);
      const analogy = action.a === "say" ? analogyOf(action.text) : null;
      let next = { ...memory, focus: concept || memory.focus };
      if (concept) next = { ...next, ideas: withIdea(next.ideas, concept, informativeWords(action.text, concept)) };
      if (analogy && concept && !next.analogies.some((item) => item.concept === concept && item.role === analogy.role)) {
        next = { ...next, analogies: [...next.analogies, { concept, role: analogy.role, vehicle: analogy.vehicle, block }].slice(-24) };
      }
      if (action.a === "ask") next = { ...next, questions: [...next.questions, { text: action.text.slice(0, 160), concept: concept || memory.focus, answered: false }].slice(-16), lastCheckBlock: block };
      return next;
    }
    case "image":
      return { ...memory, drawings: [...memory.drawings.filter((item) => item.id !== action.id), { id: action.id, caption: action.caption || action.prompt, explained: [] }].slice(-10) };
    case "sketch":
    case "diagram":
    case "map":
    case "chart":
    case "table":
      return { ...memory, drawings: [...memory.drawings.filter((item) => item.id !== action.id), { id: action.id, caption: action.title, explained: [] }].slice(-10) };
    case "science":
      return { ...memory, drawings: [...memory.drawings.filter((item) => item.id !== action.id), { id: action.id, caption: action.kind + (action.stage ? " " + action.stage : ""), explained: memory.drawings.find((item) => item.id === action.id)?.explained ?? [] }].slice(-10) };
    case "point":
      return { ...memory, drawings: memory.drawings.map((item) => item.id === action.target && !item.explained.includes(action.part) ? { ...item, explained: [...item.explained, action.part].slice(-12) } : item) };
    case "assess":
      return { ...memory, lastCheck: action.result === "correct" ? "correct" : "wrong" };
    default:
      return memory;
  }
}

/** The student answered (or the time ran out): the pending question closes. */
export function answerOmegaXTeaching(memory: OmegaXTeachingMemory, answered: boolean): OmegaXTeachingMemory {
  const index = memory.questions.map((question) => question.answered).lastIndexOf(false);
  if (index < 0) return answered ? memory : { ...memory, lastCheck: "none" };
  const questions = memory.questions.map((question, position) => position === index ? { ...question, answered: true } : question);
  return { ...memory, questions, ...(answered ? {} : { lastCheck: "none" as const }) };
}

/**
 * The stage of the method for the next block, from what really happened:
 * the broad frame first; then each subtopic is developed (zoom), shown
 * (visualization) when it can be drawn and was not, and checked
 * (calibration) — not after every paragraph, at most every other block;
 * a wrong answer brings a correction of that exact point first.
 */
export function nextOmegaXStage(memory: OmegaXTeachingMemory, signals: { visualDue: boolean; studentAnswered: boolean; studentWrong: boolean; noAnswer: boolean }): OmegaXStage {
  if (memory.blocks === 0) return "marco";
  if (signals.studentWrong) return "correccion";
  if (signals.visualDue) return "visualizacion";
  const sinceCheck = memory.blocks - memory.lastCheckBlock;
  if (!signals.studentAnswered && !signals.noAnswer && sinceCheck >= 2 && memory.current >= 0) return "calibracion";
  return "zoom";
}

const STAGE_TEXT: Record<OmegaXStage, string> = {
  marco: "MARCO AMPLIO: qué vamos a estudiar, por qué existe, para qué sirve y qué fenómeno permite entender. Contexto, no definiciones sueltas. En este primer \"plan\" manda \"outline\" con 3 a 6 subtemas en orden lógico.",
  zoom: "ZOOM IN: desarrolla UN subtema (el actual de la ruta) con una sola idea principal: nueva columna con su encabezado y de 1 a 3 notas. No repitas lo ya explicado; si hace falta, señálalo y añade algo nuevo.",
  visualizacion: "VISUALIZACIÓN: el subtema actual necesita su ilustración, gráfica o esquema, que muestre EXACTAMENTE lo que acabas de explicar; preséntalo parte por parte con \"point\".",
  calibracion: "CALIBRACIÓN: comprueba la comprensión del subtema con UNA pregunta que obligue a pensar (no preguntes por preguntar) y espera la respuesta.",
  correccion: "CORRECCIÓN: el estudiante se equivocó; explica el error ESPECÍFICO con un ejemplo nuevo (no repitas la explicación anterior) y verifica de nuevo.",
};

/** The memory as a compact block for the turn prompt. */
export function compactOmegaXTeaching(memory: OmegaXTeachingMemory, /** The stage and the end of the route are decided by the class path. */ staged = false): string {
  const lines: string[] = [];
  if (!staged) lines.push("ETAPA DEL MÉTODO PARA ESTE BLOQUE: " + STAGE_TEXT[memory.stage]);
  if (memory.route.length && !staged) {
    lines.push("RUTA DE LA CLASE: " + memory.route.map((item, index) => (memory.done.includes(index) ? "✓ " : index === memory.current ? "▶ " : "· ") + (index + 1) + ". " + item).join("  "));
    const next = memory.route.findIndex((_, index) => index !== memory.current && !memory.done.includes(index));
    if (memory.current >= 0 && next >= 0) lines.push("Cuando este subtema quede claro, el siguiente es: " + memory.route[next] + " (en una columna nueva).");
    if (!staged && memory.current >= 0 && next < 0) lines.push("LA RUTA ESTÁ COMPLETA: cuando cierres este subtema, manda en \"plan\" un \"outline\" NUEVO de 3 a 6 subtemas que profundice, aplique o conecte con lo que aún no domina; no repitas los anteriores.");
  }
  const analogies = memory.analogies.slice(-8).map((item) => item.concept.replace(/-/g, " ") + " = " + item.vehicle);
  if (analogies.length) lines.push("ANALOGÍAS YA USADAS (una por concepto; no las repitas ni las parafrasees con otro objeto del mismo papel): " + analogies.join(" · "));
  const answered = memory.questions.filter((question) => question.answered).slice(-5).map((question) => question.text);
  if (answered.length) lines.push("PREGUNTAS YA RESPONDIDAS (no las vuelvas a hacer): " + answered.join(" | "));
  const pending = memory.questions.filter((question) => !question.answered).slice(-2).map((question) => question.text);
  if (pending.length) lines.push("PREGUNTA PENDIENTE: " + pending.join(" | "));
  const drawings = memory.drawings.slice(-5).map((item) => item.caption + (item.explained.length ? " (ya explicadas: " + item.explained.join(", ") + ")" : ""));
  if (drawings.length) lines.push("DIBUJOS EN LA PIZARRA (reutilízalos señalando; no expliques otra vez las partes ya explicadas): " + drawings.join(" · "));
  return lines.join("\n");
}
