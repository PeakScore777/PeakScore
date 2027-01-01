import type { OmegaXAction } from "./omegax-stream-protocol";

/**
 * THE ORDER OF A CLASS, decided by the program: teach first, check afterwards, evaluate at the end.
 *
 *   introduction → explanation → basic_check → feedback → continuation (next objective) … → consolidation
 *   → icfes_assessment → final_feedback → closing
 *
 * Five places used to be able to order a question (the diagnosis, the director, the "calibration", the format of the block and the
 * model by itself) and nobody could forbid one: a Saber 11 question appeared at second 30. The model still writes the questions,
 * but WHEN is decided here from what was really heard, and the same gate runs in the server and in the board. Pure, tested.
 */
export type ClassStage = "introduction" | "explanation" | "basic_check" | "feedback" | "continuation" | "consolidation" | "icfes_assessment" | "final_feedback" | "closing";
export type Objective = {
  name: string;
  /** Sentences of explanation the student has heard about it, and notes left on the board. */
  heard: number;
  notes: number;
  /** Times it was checked, and how it went. "wrong" goes back to being explained, in another way. */
  checks: number;
  result: "" | "waiting" | "right" | "wrong" | "unknown";
  /** Sentences it takes to consider it explained: more after a wrong answer. */
  needs: number;
  /** Actual spoken and written explanation, used to ground comprehension questions. */
  evidence: string;
};
export type ClassPath = {
  v: 1;
  objectives: Objective[];
  current: number;
  /** Sentences heard before the first objective. */
  intro: number;
  general: "" | "waiting" | "done";
  formal: "" | "waiting" | "answered" | "done" | "unavailable";
  /** Blocks spent trying to ask what is due, so a model that does not ask never stops the class. */
  tries: number;
  /** What the student is owed before anything else: the correction of an answer, or the reply to what he asked. */
  owes: "" | "feedback" | "reply" | "final";
};
export const HEARD_TO_CHECK = 6;
const MIN_EXPLANATION_CHARS = 180;
const MIN_EXPLANATION_WORDS = 28;
const HEARD_AFTER_WRONG = 4;
export const MIN_OBJECTIVES = 3;

const objective = (name: string): Objective => ({ name, heard: 0, notes: 0, checks: 0, result: "", needs: HEARD_TO_CHECK, evidence: "" });
/** `known` = the objectives of a topic the program knows; without them the first plan of the model brings them. */
export const createClassPath = (known: readonly string[] = []): ClassPath => ({ v: 1, objectives: known.map(objective), current: -1, intro: 0, general: "", formal: "", tries: 0, owes: "" });

const plain = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const SKIP = new Set("el la los las un una de del y en que es su sus al lo por para con como se a o cuando".split(" "));
const keys = (s: string) => new Set((plain(s).match(/[a-zñ0-9]+/g) ?? []).filter((w) => w.length > 2 && !SKIP.has(w)).map((w) => w.slice(0, 6)));
function matching(objectives: readonly Objective[], heading: string): number {
  const h = keys(heading); let best = -1, score = 0;
  objectives.forEach((o, i) => { const k = [...keys(o.name)], s = k.filter((w) => h.has(w)).length / Math.max(1, Math.min(k.length, h.size)); if (s > score) { best = i; score = s; } });
  return score >= 0.5 ? best : -1;
}

const EVIDENCE_STOP = new Set("para por con sin una uno unos unas el la los las del al de que es se su sus y o u en como cuando donde quien quienes cual cuales este esta estos estas puede pueden debe deben hay fue son era entre hasta desde sobre muy mas menos solo tambien ya aun persona personas nadie cuenta significa significa pasa sucede ocurre".split(" "));
const evidenceWords = (text: string): string[] => plain(text).match(/[a-zñ0-9]{3,}/g)?.filter((word) => !EVIDENCE_STOP.has(word)) ?? [];
const appendEvidence = (previous: string, next: string): string => {
  const clean = typeof next === "string" ? next.replace(/\s+/g, " ").trim() : "";
  if (!clean) return previous;
  return (previous ? previous + " " : "") + clean.slice(0, 700);
};
export const isExplained = (o: Objective | undefined): boolean => Boolean(o)
  && o!.heard >= o!.needs
  && o!.notes > 0
  && o!.evidence.trim().length >= MIN_EXPLANATION_CHARS
  && evidenceWords(o!.evidence).length >= MIN_EXPLANATION_WORDS;

/** A comprehension question must be answerable from the explanation already delivered, not merely from the lesson topic. */
export function questionCoveredByEvidence(question: string, evidence: string): boolean {
  if (!question.trim() || !evidence.trim()) return false;
  const anchors = [...new Set(evidenceWords(question).filter((word) => word.length >= 4))];
  if (!anchors.length) return false;
  const taught = new Set(evidenceWords(evidence));
  const covered = anchors.filter((word) => taught.has(word) || [...taught].some((candidate) => candidate.length >= 5 && (candidate.startsWith(word) || word.startsWith(candidate))));
  return covered.length === anchors.length;
}
const pathEvidence = (path: ClassPath): string => path.objectives.map((item) => item.evidence).filter(Boolean).join(" ");
/** Explained and, when it was checked, with the answer attended to. */
export const isCompleted = (o: Objective): boolean => isExplained(o) && (o.result === "right" || o.result === "unknown") ;
/** The one condition for a Saber 11 question. */
export const assessmentReady = (path: ClassPath): boolean => path.objectives.length >= MIN_OBJECTIVES && path.objectives.every(isCompleted) && path.general === "done";

export type PathEvent =
  | { type: "outline"; names: readonly string[] }
  | { type: "heading"; text: string }
  | { type: "said"; text?: string }
  | { type: "note"; text?: string }
  /** A question that is really on its way to the student. */
  | { type: "asked"; formal: boolean; text?: string }
  /** What he answered, before it is judged. "none" = he gave up or let it pass. */
  | { type: "answered"; formal: boolean; how: "text" | "none" }
  | { type: "judged"; result: "right" | "wrong" }
  /** He said something that is not an answer. */
  | { type: "student" }
  | { type: "replied" }
  /** A block that had to ask came without a question. */
  | { type: "no-question" };

const patch = (path: ClassPath, index: number, change: Partial<Objective>): ClassPath => ({ ...path, objectives: path.objectives.map((o, i) => (i === index ? { ...o, ...change } : o)) });

export function walk(path: ClassPath, event: PathEvent): ClassPath {
  const now = path.objectives[path.current];
  switch (event.type) {
    case "outline": {
      const names = event.names.map((n) => n.trim()).filter((n) => n && !/pregunta|saber 11|icfes|evaluaci[oó]n|repaso|conclusi[oó]n|cierre/i.test(n)).slice(0, 6);
      // A plan sent in the middle never throws away what was taught nor moves the finish line.
      if (names.length < 2 || path.objectives.some((o) => o.heard > 0) || path.objectives.length >= MIN_OBJECTIVES) return path;
      return { ...path, objectives: names.map(objective), current: -1 };
    }
    case "heading": {
      const at = matching(path.objectives, event.text);
      if (at >= 0) return at === path.current ? path : { ...path, current: at };
      // A subtitle of what is being told, unless that is finished: then it opens the next one.
      const next = path.objectives.findIndex((o) => !isExplained(o));
      if (path.objectives.length < MIN_OBJECTIVES && (path.current < 0 || isExplained(now))) return { ...path, objectives: [...path.objectives, objective(event.text)], current: path.objectives.length };
      return path.current < 0 || isExplained(now) ? { ...path, current: next < 0 ? path.current : next } : path;
    }
    case "said": return now ? patch(path, path.current, { heard: now.heard + 1, evidence: appendEvidence(now.evidence, event.text ?? "") }) : { ...path, intro: path.intro + 1 };
    case "note": return now ? patch(path, path.current, { notes: now.notes + 1, evidence: appendEvidence(now.evidence, event.text ?? "") }) : path;
    case "asked":
      if (event.formal) return { ...path, formal: "waiting", tries: 0 };
      if (!mayAsk(path, "check", event.text ?? "")) return path;
      if (path.objectives.length && path.objectives.every(isCompleted)) return { ...path, general: "waiting", tries: 0 };
      return now ? { ...patch(path, path.current, { checks: now.checks + 1, result: "waiting" }), tries: 0 } : path;
    case "answered":
      if (event.formal) return { ...path, formal: "answered", owes: "final" };
      if (path.general === "waiting") return { ...path, general: "done", owes: "feedback" };
      return now?.result === "waiting" ? { ...patch(path, path.current, { result: "unknown" }), owes: "feedback" } : { ...path, owes: "reply" };
    case "judged": {
      const at = path.objectives.findIndex((o, i) => i === path.current && o.checks > 0);
      if (at < 0 || path.general || path.formal) return path;
      // Wrong: it is explained again, with something else, and checked once more. The second time it goes on: he is not trapped.
      if (event.result === "wrong") return patch(path, at, path.objectives[at].checks >= 2 ? { result: "unknown" } : { result: "wrong", needs: path.objectives[at].heard + HEARD_AFTER_WRONG });
      return patch(path, at, { result: "right" });
    }
    case "student": return { ...path, owes: "reply" };
    case "replied": return { ...path, owes: "", ...(path.formal === "answered" ? { formal: "done" as const } : {}) };
    case "no-question": {
      if (path.tries < 1) return { ...path, tries: path.tries + 1 };
      const stage = stageOf(path), clean = { ...path, tries: 0 };
      if (stage === "icfes_assessment") return { ...clean, formal: "unavailable" };
      if (stage === "consolidation") return { ...clean, general: "done" };
      return stage === "basic_check" ? patch(clean, path.current, { result: "unknown" }) : clean;
    }
  }
}

/** The stage of the next block, from what has happened. */
export function stageOf(path: ClassPath): ClassStage {
  if (path.owes === "final") return "final_feedback";
  if (path.owes) return "feedback";
  if (path.formal === "waiting") return "icfes_assessment";
  if (path.formal) return "closing";
  if (path.intro + path.objectives.reduce((n, o) => n + o.heard, 0) === 0) return "introduction";
  const now = path.objectives[path.current];
  if (now && !isExplained(now)) return "explanation";
  if (now && now.result !== "right" && now.result !== "unknown") return "basic_check";
  if (path.objectives.length < MIN_OBJECTIVES || path.objectives.some((o) => !isCompleted(o))) return "continuation";
  return path.general === "done" ? "icfes_assessment" : "consolidation";
}
/** The objective a block works on: the current one, or the next that is not finished. */
export function objectiveOf(path: ClassPath): Objective | null {
  const stage = stageOf(path);
  if (stage === "continuation") return path.objectives.find((o) => !isCompleted(o)) ?? null;
  return path.objectives[path.current] ?? path.objectives[0] ?? null;
}

/** A short question that is on its way or on the board, without an answer yet. */
export const isWaiting = (path: ClassPath): boolean => path.general === "waiting" || path.objectives[path.current]?.result === "waiting";

// ── The gate ──
export type AskKind = "formal" | "check";
/** Whether a question may be asked NOW. In the feedback of a doubt she may ask back; in any other explanation, she teaches. */
export function mayAsk(path: ClassPath, kind: AskKind, question = ""): boolean {
  const stage = stageOf(path);
  if (kind === "formal") return (stage === "icfes_assessment" || stage === "closing") && assessmentReady(path);
  if (stage === "basic_check") {
    const objective = path.objectives[path.current];
    return isExplained(objective) && questionCoveredByEvidence(question, objective?.evidence ?? "");
  }
  if (stage === "consolidation" || stage === "closing") return questionCoveredByEvidence(question, pathEvidence(path));
  return false;
}
const EXAM = /tipo\s+saber|pregunta\s+(?:tipo\s+)?(?:icfes|de examen)|tienes un minuto|minuto y quince/i;
const FOUR = /(?:^|\n|\s)A[.):]\s[\s\S]+\sB[.):]\s[\s\S]+\sC[.):]\s[\s\S]+\sD[.):]\s/;
/** Gives the key away. The letter is a capital one alone («la A»), never the preposition; the rest, in any case. */
const TELLS = /(?:\b[Ll]a\s+(?:(?:respuesta|opci[oó]n)\s+)?(?:correcta|respuesta|clave|buena)(?:\s+correcta)?\s+es\s*:?\s*(?:la\s+)?(?:opci[oó]n\s+|letra\s+)?[ABCD](?![\wáéíóúñ])|\b[Ll]a\s+(?:opci[oó]n\s+)?[ABCD]\s+es\s+(?:la\s+)?(?:respuesta\s+)?(?:correcta|clave|buena)\b)/;
/** Addressed to him and waiting for an answer. */
const toStudent = (text: string) => /\?\s*$/.test(text.trim()) && /\b(?:tu|te|ti|contigo|crees|piensas|sabes|dirias|harias|opinas|recuerdas|puedes|podrias|explicas|eliges|imaginas|prefieres|ves)\b/.test(plain(text.slice(Math.max(0, text.lastIndexOf("¿")))));

/**
 * One per block. `false` = the action does not go on. A question refused drags what belongs to it (its heading, its text, its options),
 * so nothing half-made is left on the board.
 */
export function createGate(pathOrRead: ClassPath | (() => ClassPath)) {
  const readPath = typeof pathOrRead === "function" ? pathOrRead : () => pathOrRead;
  // This is a projection of actions in this incoming block, not proof that the student heard them.
  // It lets an ask be queued after the explanation that precedes it in the same NDJSON stream.
  // The runtime's final gate still checks the real path after the preceding audio has finished.
  let projected = readPath();
  const refused = new Set<string>();
  let examOpen = false, dropped = 0, asked = false;
  const no = () => { dropped += 1; return false; };
  const acceptAndProject = (action: OmegaXAction): boolean => {
    const event = eventOf(action);
    if (!event) return true;
    // A question is not evidence that its concept was taught.
    if (action.a === "say" && /[?？]/.test(action.text)) return true;
    if (action.a === "write" && action.style === "question") return true;
    projected = walk(projected, event);
    return true;
  };
  return {
    pass(action: OmegaXAction): boolean {
      if (action.a === "ask") {
        const current = projected;
        const formal = action.kind === "icfes" || examOpen || FOUR.test(action.text) || EXAM.test(action.text);
        examOpen = false;
        if (formal ? !mayAsk(current, "formal") : !mayAsk(current, "check", action.text)) { if (action.q) refused.add(action.q); return no(); }
        asked = true;
        acceptAndProject(action);
        return true;
      }
      if (action.a === "write") {
        const current = projected, stage = stageOf(current);
        if (stage === "icfes_assessment" && TELLS.test(action.text)) return no();
        const exam = Boolean(action.q) || EXAM.test(action.text) || (action.style === "list" && FOUR.test(action.text));
        if (exam && !mayAsk(current, "formal")) { if (action.q) refused.add(action.q); examOpen = true; return no(); }
        if (examOpen && !mayAsk(current, "formal") && action.style !== "heading") return no();
        examOpen = false;
        // A question written as a note is still a question and must be grounded in taught evidence.
        if (action.style === "question" && !mayAsk(current, "check", action.text)) return no();
        return acceptAndProject(action);
      }
      if (action.a === "say") {
        const current = projected, stage = stageOf(current), formalOk = mayAsk(current, "formal");
        if (FOUR.test(action.text) || EXAM.test(action.text)) {
          if (!formalOk) return no();
          return acceptAndProject(action);
        }
        if (stage === "icfes_assessment" && TELLS.test(action.text)) return no();
        if (examOpen && !formalOk) return no();
        if (toStudent(action.text) && !mayAsk(current, "check", action.text) && !formalOk) return no();
        return acceptAndProject(action);
      }
      if (!("target" in action && typeof action.target === "string" && refused.has(action.target))) {
        return acceptAndProject(action);
      }
      return false;
    },
    dropped: () => dropped,
    asked: () => asked,
  };
}

// ── What the teacher is told ──
const TEXT: Record<ClassStage, (o: string, again?: boolean) => string> = {
  introduction: () => "INTRODUCCIÓN: di de qué trata la clase, por qué importa y qué va a poder explicar el estudiante al final. Manda en \"plan\" un \"outline\" de 3 a 5 objetivos y empieza el primero con su encabezado. PROHIBIDO preguntar.",
  explanation: (o, again) => (again ? "VUELVE A EXPLICARLO DE OTRA MANERA: respondió mal, así que usa otra representación o analogía y ataca esa confusión; no repitas lo dicho. " : "") + `EXPLICACIÓN de «${o}»: qué es, cómo funciona, por qué ocurre, qué causa y qué consecuencia tiene, un ejemplo concreto, cómo se une al tema y el error frecuente. Un encabezado, 2 o 3 notas y UNA representación que muestre esta idea. PROHIBIDO preguntar: ni retos, ni «¿qué crees?», ni opciones.`,
  basic_check: (o) => `COMPROBACIÓN BÁSICA de «${o}»: una frase de cierre y UN \"ask\" corto y abierto sobre lo que ACABAS de explicar (qué significa, qué provoca, qué sigue, por qué pasó o en qué se diferencian). Se responde solo con lo ya dicho. Sin opciones A–D, sin \"kind\", sin reloj. Después no digas nada más.`,
  feedback: () => "RETROALIMENTACIÓN: atiende lo que dijo. Si respondió, manda {\"a\":\"assess\",\"concept\":\"…\",\"result\":\"correct|partial|wrong\"}. Si acertó, di en una o dos frases por qué está bien. Si falló, nombra la confusión exacta y explícala con OTRA representación o analogía. No repitas la clase ni hagas otra pregunta.",
  continuation: (o) => `CONTINUACIÓN: pasa a «${o}». Une en una frase lo anterior con lo nuevo, abre su encabezado y explícalo: qué es, cómo funciona, por qué ocurre, consecuencia, ejemplo y su representación. PROHIBIDO preguntar.`,
  consolidation: () => "CONSOLIDACIÓN: todos los objetivos están explicados. Únelos en una sola historia con un esquema que los relacione (diagram) y cierra con UN \"ask\" abierto que obligue a conectar dos de ellos. Sin opciones A–D.",
  icfes_assessment: () => "EVALUACIÓN SABER 11 (solo ahora): UNA pregunta completa que se responda con lo ENSEÑADO en esta clase: encabezado, contexto de 40 a 90 palabras, enunciado, cuatro opciones en \"list\", y un \"ask\" con \"kind\":\"icfes\", \"answer\", \"why\" y \"skill\", todo con el mismo \"q\". Cada distractor nace de un error que se vio en la clase. No des pistas de la clave.",
  final_feedback: () => "RETROALIMENTACIÓN FINAL: corrige la pregunta Saber 11: di si acertó, la evidencia del texto, por qué se sostiene la correcta y por qué cae CADA distractor. No hagas otra pregunta.",
  closing: () => "CIERRE: la clase está completa. Resume en tres ideas lo que ya sabe explicar y ofrécele profundizar en lo que él elija.",
};
export function pathDirective(path: ClassPath): string {
  const stage = stageOf(path), o = objectiveOf(path)?.name ?? "el primer objetivo";
  const list = path.objectives.map((x) => (isCompleted(x) ? "✓ " : x === path.objectives[path.current] ? "▶ " : "· ") + x.name).join("  ");
  return `ETAPA DE LA CLASE (la decide el sistema y manda sobre cualquier otra instrucción; lo que no toque en esta etapa se descarta): ${TEXT[stage](o, objectiveOf(path)?.result === "wrong")}` + (list ? `\nOBJETIVOS: ${list}` : "") + (assessmentReady(path) ? "" : "\nLa pregunta tipo Saber 11 está CERRADA hasta completar todos los objetivos: no la escribas ni la anuncies.");
}

/** What comes from the browser is only a claim: it is rebuilt field by field before it opens any gate. */
export function readClassPath(raw: unknown): ClassPath | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>, n = (v: unknown, max: number) => (typeof v === "number" && Number.isFinite(v) ? Math.max(-1, Math.min(max, Math.floor(v))) : 0);
  const one = <T extends string>(v: unknown, of: readonly T[], d: T): T => (of.includes(v as T) ? v as T : d);
  if (r.v !== 1 || !Array.isArray(r.objectives)) return null;
  return {
    v: 1, current: n(r.current, 7), intro: Math.max(0, n(r.intro, 999)), tries: Math.max(0, n(r.tries, 9)),
    objectives: r.objectives.slice(0, 8).flatMap((item): Objective[] => { const o = item as Record<string, unknown> | null; return typeof o?.name === "string" ? [{ name: o.name.replace(/\s+/g, " ").slice(0, 90), heard: Math.max(0, n(o.heard, 999)), notes: Math.max(0, n(o.notes, 999)), checks: Math.max(0, n(o.checks, 99)), needs: Math.max(HEARD_TO_CHECK, n(o.needs, 999)), evidence: typeof o.evidence === "string" ? o.evidence.slice(-8_000) : "", result: one(o.result, ["", "waiting", "right", "wrong", "unknown"], "") }] : []; }),
    general: one(r.general, ["", "waiting", "done"], ""), formal: one(r.formal, ["", "waiting", "answered", "done", "unavailable"], ""), owes: one(r.owes, ["", "feedback", "reply", "final"], ""),
  };
}

/** The path as it will be when everything that is ready has been said: the next block is asked for before this one ends. */
export function ahead(path: ClassPath, queue: readonly OmegaXAction[]): ClassPath {
  return queue.reduce((p, action) => { const event = eventOf(action); return event ? walk(p, event) : p; }, path);
}
export function eventOf(action: OmegaXAction): PathEvent | null {
  if (action.a === "plan") return action.outline?.length ? { type: "outline", names: action.outline } : null;
  if (action.a === "write") return action.q ? null : action.style === "heading" ? { type: "heading", text: action.text } : { type: "note", text: action.text };
  if (action.a === "say") return { type: "said", text: action.text };
  if (action.a === "ask") return { type: "asked", formal: action.kind === "icfes", text: action.text };
  if (action.a === "assess") return { type: "judged", result: action.result === "wrong" ? "wrong" : "right" };
  return null;
}
