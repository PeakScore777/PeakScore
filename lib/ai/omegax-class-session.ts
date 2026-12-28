/**
 * Runtime model of one OmegaX class: segments walked in order, visual
 * operations applied at most once, interruptions routed by what the student
 * meant, alternative explanations that really differ, a practice ladder with
 * hints before answers, and an educational export.
 *
 * Pure state machine: the engine feeds it events (voice progress, a student
 * message, a visual op done) and executes the effects it returns. A
 * simulated voice drives it in the tests; the real Gemini Live voice is a
 * separate thing that these tests do NOT validate.
 */
import { classifyOmegaXStudentIntent } from "./omegax-student-intent";
import { nextSegment, type LessonPlan, type LessonSegment } from "./omegax-lesson-plan";

/* ───────────── interruption intents ───────────── */

export type InterruptionIntent =
  | "new-question"
  | "repeat"
  | "simpler"
  | "another-example"
  | "zoom"
  | "show-all"
  | "correction"
  | "answer-active"
  | "draw-request"
  | "stop"
  | "noise";

const plain = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[¿?¡!.,;:]/g, " ").replace(/\s+/g, " ").trim();

/** `pending`: a question is open on the board; its options are what an answer looks like. */
export function classifyInterruption(message: string, pending?: { options?: boolean }): InterruptionIntent {
  const value = plain(message);
  if (value.replace(/[^a-z0-9]/g, "").length < 2 || /^(?:h+m+|e+h+m*|m+|a+h+|u+h+|o+h+|mmm+|ee+)$/.test(value)) return "noise";
  // An instruction to draw is never the answer to a pending question.
  if (/\b(dibuja\w*|dibujame|pintalo|pintala|grafic\w+|muestra\w* (?:en|con) (?:un )?(?:dibujo|grafico|esquema))\b/.test(value)) return "draw-request";
  if (/^(?:espera|para|alto|pausa|un momento|un segundo|calla|callate|detente)\b/.test(value)) return "stop";
  if (/\b(?:repite|repitelo|repitela|otra vez|no (?:te )?escuch\w+|que dijiste|dilo de nuevo)\b/.test(value)) return "repeat";
  if (/\b(?:mas (?:facil|sencillo|simple)|mas simple|no (?:le? )?entiendo|con palabras (?:mas )?sencillas|explicamelo (?:mejor|facil))\b/.test(value)) return "simpler";
  if (/\b(?:otro ejemplo|un ejemplo|dame ejemplos?|ejemplo distinto)\b/.test(value)) return "another-example";
  if (/\b(?:acerca\w*|zoom|mas grande|amplia\w*|ver de cerca)\b/.test(value)) return "zoom";
  if (/\b(?:muestrame todo|ver todo|todo junto|resumen en el tablero|mostrar todo)\b/.test(value)) return "show-all";
  if (/\b(?:eso (?:esta|es) mal|te equivocaste|no es asi|esta mal|error)\b|^no[, ]+(?:es|era|eso|la|el)\b/.test(value)) return "correction";
  const base = classifyOmegaXStudentIntent(message, pending);
  if (base === "answer") return "answer-active";
  if (base === "noise") return "noise";
  return pending?.options && /^(?:la |el |opcion |letra )?[abcd]\b/.test(value) ? "answer-active" : "new-question";
}

export type SessionEffect =
  | { type: "stop-voice" }
  | { type: "freeze-animations" }
  | { type: "resume-animations" }
  | { type: "keep-drawing" }
  | { type: "listen" }
  | { type: "answer-question"; keepPending: boolean }
  | { type: "repeat-segment"; segmentId: string; from: "sentence" | "start" }
  | { type: "re-explain"; concept: string; approach: string }
  | { type: "another-example"; concept: string }
  | { type: "zoom"; target: string }
  | { type: "show-all" }
  | { type: "verify-claim" }
  | { type: "grade-answer"; questionId: string }
  | { type: "draw"; concept: string; closesQuestion: false }
  | { type: "ask-to-repeat" }
  | { type: "resume"; segmentId: string; how: LessonSegment["recovery"] };

/* ───────────── alternative explanations ───────────── */

export const APPROACHES = [
  { id: "analogia", label: "una analogía cotidiana (distinta de las ya usadas)", differsBy: "compara con algo conocido en vez de definir" },
  { id: "paso-a-paso", label: "el proceso paso a paso sobre el dibujo, un paso por vez", differsBy: "secuencia en vez de definición" },
  { id: "contraste-error", label: "el contraste con el error típico: qué NO es y por qué", differsBy: "parte del error en vez del concepto" },
  { id: "caso-concreto", label: "un caso numérico o real completo, resuelto en voz alta", differsBy: "parte de un caso en vez de la regla" },
  { id: "definicion-minima", label: "la definición mínima en una frase y una sola imagen", differsBy: "reduce en vez de ampliar" },
] as const;
export type ApproachId = (typeof APPROACHES)[number]["id"];

export type AlternativesRegistry = Record<string, ApproachId[]>;

/** Next approach for a concept that has not been used on it; null when all five were tried. */
export function pickAlternative(registry: AlternativesRegistry, concept: string, prefer?: ApproachId): { registry: AlternativesRegistry; approach: (typeof APPROACHES)[number] } | null {
  const used = registry[concept] ?? [];
  const approach = (prefer && !used.includes(prefer) ? APPROACHES.find((item) => item.id === prefer) : undefined) ?? APPROACHES.find((item) => !used.includes(item.id));
  if (!approach) return null;
  return { registry: { ...registry, [concept]: [...used, approach.id] }, approach };
}

/** Compact line for the model prompt: what was already tried per concept and what to try now. */
export function summarizeAlternatives(registry: AlternativesRegistry): string {
  const rows = Object.entries(registry).filter(([, used]) => used.length).map(([concept, used]) => `${concept}: ya probado ${used.join(", ")}`);
  return rows.length ? "ENFOQUES YA PROBADOS (usa uno distinto, no una paráfrasis): " + rows.join(" · ") : "";
}

/* ───────────── session ───────────── */

export type Session = {
  plan: LessonPlan;
  current: string | null;
  /** Visual ops already applied (idempotency). */
  applied: string[];
  /** Index of the spoken sentence the voice reached in the current segment. */
  sentence: number;
  voice: "idle" | "speaking" | "stopped";
  animationsFrozen: boolean;
  pendingQuestion: { id: string; concept: string } | null;
  alternatives: AlternativesRegistry;
  log: Array<{ at: string; event: string }>;
};

export function startSession(plan: LessonPlan): Session {
  return { plan, current: null, applied: [], sentence: 0, voice: "idle", animationsFrozen: false, pendingQuestion: null, alternatives: {}, log: [] };
}

const note = (session: Session, event: string): Session => ({ ...session, log: [...session.log, { at: String(session.log.length), event }] });

function mark(session: Session, id: string, state: LessonSegment["state"]): Session {
  return { ...session, plan: { ...session.plan, segments: session.plan.segments.map((item) => (item.id === id ? { ...item, state } : item)) } };
}

/** Starts the next segment; returns the segment to speak/draw. */
export function advance(session: Session): { session: Session; segment: LessonSegment | null } {
  const segment = nextSegment(session.plan) ?? null;
  if (!segment) return { session: note({ ...session, current: null, voice: "idle" }, "class-finished"), segment: null };
  let next = mark(session, segment.id, "speaking");
  next = { ...next, current: segment.id, sentence: 0, voice: "speaking" };
  if (segment.op === "ask" || segment.op === "assess") {
    next = { ...next, pendingQuestion: segment.op === "ask" ? { id: segment.id, concept: segment.concept } : next.pendingQuestion };
  }
  return { session: note(next, "start:" + segment.id), segment };
}

export function finishSegment(session: Session): Session {
  if (!session.current) return session;
  const segment = session.plan.segments.find((item) => item.id === session.current);
  let next = mark(session, session.current, "done");
  // A finished question segment stays pending on the board until it is answered.
  next = { ...next, current: null, voice: "idle", sentence: 0 };
  if (segment && segment.op !== "ask") next = { ...next, pendingQuestion: next.pendingQuestion };
  return note(next, "done:" + session.current);
}

/** Applies a visual op at most once: the same op id (replay, retry, resume) is a no-op. */
export function applyVisualOnce(session: Session, opId: string): { session: Session; applied: boolean } {
  if (session.applied.includes(opId)) return { session, applied: false };
  return { session: note({ ...session, applied: [...session.applied, opId] }, "visual:" + opId), applied: true };
}

export function voiceReached(session: Session, sentence: number): Session {
  return { ...session, sentence: Math.max(session.sentence, sentence) };
}

/**
 * The student speaks while the class runs. Returns the new state and the
 * effects the engine must execute, in order. Voice stops and animations freeze
 * immediately; a drawing in progress is NOT cancelled (it finishes), the
 * pending action is identified, and the class resumes where it was cut.
 */
export function interrupt(session: Session, message: string): { session: Session; intent: InterruptionIntent; effects: SessionEffect[] } {
  const intent = classifyInterruption(message, { options: Boolean(session.pendingQuestion) });
  const current = session.plan.segments.find((item) => item.id === session.current);
  const effects: SessionEffect[] = [];
  let next: Session = session;

  const speaking = session.voice === "speaking";
  if (speaking && (current?.interruptible ?? true)) {
    effects.push({ type: "stop-voice" });
    next = { ...next, voice: "stopped" };
  }
  if (!session.animationsFrozen) {
    effects.push({ type: "freeze-animations" });
    next = { ...next, animationsFrozen: true };
  }
  effects.push({ type: "keep-drawing" });
  if (current) next = mark(next, current.id, "interrupted");
  effects.push({ type: "listen" });

  const concept = current?.concept ?? session.pendingQuestion?.concept ?? session.plan.concepts[0];
  switch (intent) {
    case "noise":
      effects.push({ type: "ask-to-repeat" });
      break;
    case "stop":
      break;
    case "repeat":
      if (current) effects.push({ type: "repeat-segment", segmentId: current.id, from: "sentence" });
      break;
    case "simpler": {
      const picked = pickAlternative(next.alternatives, concept, "definicion-minima");
      if (picked) { next = { ...next, alternatives: picked.registry }; effects.push({ type: "re-explain", concept, approach: picked.approach.id }); }
      break;
    }
    case "another-example":
      effects.push({ type: "another-example", concept });
      break;
    case "zoom":
      effects.push({ type: "zoom", target: current?.visual?.target ?? concept });
      break;
    case "show-all":
      effects.push({ type: "show-all" });
      break;
    case "correction":
      effects.push({ type: "verify-claim" });
      break;
    case "answer-active":
      if (session.pendingQuestion) {
        effects.push({ type: "grade-answer", questionId: session.pendingQuestion.id });
        next = { ...next, pendingQuestion: null };
      } else effects.push({ type: "answer-question", keepPending: false });
      break;
    case "draw-request":
      // "Dibújalo" is an instruction: it never closes or grades the pending Saber 11 question.
      effects.push({ type: "draw", concept, closesQuestion: false });
      break;
    default:
      effects.push({ type: "answer-question", keepPending: Boolean(session.pendingQuestion) });
  }
  return { session: note(next, `interrupt:${intent}`), intent, effects };
}

/** After the answer to an interruption: resume coherently, from the sentence that was cut. */
export function resume(session: Session): { session: Session; effects: SessionEffect[] } {
  const segment = session.plan.segments.find((item) => item.state === "interrupted");
  const effects: SessionEffect[] = [];
  let next = session;
  if (session.animationsFrozen) { effects.push({ type: "resume-animations" }); next = { ...next, animationsFrozen: false }; }
  if (segment) {
    next = { ...mark(next, segment.id, "speaking"), current: segment.id, voice: "speaking" };
    effects.push({ type: "resume", segmentId: segment.id, how: segment.recovery });
  }
  return { session: note(next, "resume"), effects };
}

/* ───────────── practice ladder ───────────── */

export const RUNGS = ["guiado", "asistido", "independiente", "contextual-saber11"] as const;
export type Rung = (typeof RUNGS)[number];

export function nextRung(current: Rung | null, outcome: "correct" | "hint" | "wrong"): Rung {
  const index = current ? RUNGS.indexOf(current) : -1;
  if (outcome === "correct") return RUNGS[Math.min(RUNGS.length - 1, index + 1)];
  if (outcome === "wrong") return RUNGS[Math.max(0, index - 1)];
  return RUNGS[Math.max(0, index)];
}

/** Hints come first and get more specific; the answer is revealed only after the third. */
export function hintFor(attempt: number, hints: readonly string[]): { kind: "hint" | "reveal"; text: string } {
  if (attempt < Math.min(3, hints.length)) return { kind: "hint", text: hints[attempt] };
  return { kind: "reveal", text: "" };
}

export function feedbackFor(args: { correct: boolean; chosen: string; why: string; trap?: string }): string {
  if (args.correct) return `Correcto: ${args.why}`;
  return `${args.trap ? `Elegiste ${args.chosen}: ${args.trap} ` : `Elegiste ${args.chosen}. `}Revisa esto: ${args.why}`;
}

/* ───────────── export ───────────── */

export type ExportElement = { id: string; kind: "title" | "note" | "drawing" | "question" | "answer" | "annotation"; page: number; text: string; caption?: string };

/** Educational export (Markdown): what was taught, drawn and asked, by page. Not a screenshot of the browser. */
export function exportClassMarkdown(args: { plan: LessonPlan; elements: ExportElement[]; segmentId?: string }): string {
  const { plan, elements } = args;
  const lines: string[] = [`# ${plan.topic}`, "", `**Objetivo:** ${plan.objective}`, ""];
  if (args.segmentId) {
    const segment = plan.segments.find((item) => item.id === args.segmentId);
    if (!segment) return lines.join("\n");
    lines.push(`## Repaso: ${segment.concept}`, "", segment.written ?? segment.spoken, "");
    for (const element of elements.filter((item) => item.id.includes(segment.concept.toLowerCase().replace(/[^a-z0-9]+/g, "-")) )) lines.push("- " + element.text);
    return lines.join("\n");
  }
  const pages = [...new Set(elements.map((item) => item.page))].sort((a, b) => a - b);
  for (const page of pages) {
    lines.push(`## Página ${page + 1}`, "");
    for (const element of elements.filter((item) => item.page === page)) {
      if (element.kind === "drawing") lines.push(`> Ilustración: ${element.caption ?? element.text}`);
      else if (element.kind === "question") lines.push(`**Pregunta:** ${element.text}`);
      else if (element.kind === "answer") lines.push(`**Tu respuesta:** ${element.text}`);
      else if (element.kind === "annotation") lines.push(`_Anotación:_ ${element.text}`);
      else lines.push(element.text);
      lines.push("");
    }
  }
  lines.push("## Qué dominar", "", ...plan.mastery.map((item) => "- " + item), "");
  return lines.join("\n");
}
