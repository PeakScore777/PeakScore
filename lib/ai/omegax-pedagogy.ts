/**
 * OmegaX's PEDAGOGICAL STATE MACHINE (pure functions; no React, no I/O).
 *
 * The methods used to live only as advice in the model's prompt. Here they are
 * behaviour: the phase of the next block, how much help the student gets and
 * when old concepts come back are decided by CODE from what the student
 * actually did, and travel to the model as a directive.
 *
 *   diagnóstico → explicación visual → ejemplo resuelto → práctica guiada
 *   → recuperación activa → autoexplicación → aplicación ICFES
 *   (+ retroalimentación after any error, + repaso of earlier concepts)
 *
 * It is NOT a fixed sequence: a student who already knows the concept skips
 * the worked example, one who fails goes back with more support, and the
 * review of old concepts is spaced by how well each one is mastered.
 *
 * Methods implemented: explicit instruction with scaffolding that fades
 * (support 3 → 0), retrieval practice that alternates question types,
 * self-explanation judged on its reasoning, interleaving and spaced review,
 * concrete example → transfer to ICFES-style situations.
 */

export type PedagogyPhase =
  | "diagnostico" | "explicacion" | "ejemplo" | "guiada" | "recuperacion"
  | "autoexplicacion" | "icfes" | "retroalimentacion" | "repaso";

export type RetrievalKind = "reconocimiento" | "identificacion" | "explicacion" | "aplicacion";

export type Evidence =
  | { kind: "answer"; correct: boolean; hinted?: boolean }
  | { kind: "selfExplain"; quality: number }
  | { kind: "confusion" }
  | { kind: "confirm" }
  | { kind: "noAnswer" }
  | { kind: "prior"; level: number }
  | { kind: "none" };

export type Mastery = { score: number; attempts: number; lastSeen: number };

export type PedagogyState = {
  phase: PedagogyPhase;
  concept: string;
  /** 3 = the teacher does everything, 0 = the student does it alone. */
  support: 0 | 1 | 2 | 3;
  mastery: Record<string, Mastery>;
  /** Where to go after the feedback of an error. */
  returnTo: PedagogyPhase;
  /** Concept being reviewed while in "repaso" (the interleaved one). */
  reviewing: string;
  /** Consecutive correct answers on the current concept. */
  streak: number;
  /** Retrieval question types already used for this concept (they alternate). */
  retrievalUsed: RetrievalKind[];
  block: number;
  trail: PedagogyPhase[];
};

const clamp = (value: number) => Math.max(0, Math.min(1, value));
const RETRIEVAL_ORDER: RetrievalKind[] = ["reconocimiento", "identificacion", "explicacion", "aplicacion"];

export function createPedagogy(): PedagogyState {
  return { phase: "explicacion", concept: "", support: 3, mastery: {}, returnTo: "ejemplo", reviewing: "", streak: 0, retrievalUsed: [], block: 0, trail: [] };
}

/** One class remembers its last 80 concepts (the student's book keeps the rest): hours of class must not grow without end. */
const remembered = (all: Record<string, Mastery>, key: string, value: Mastery): Record<string, Mastery> => {
  const rest = Object.entries(all).filter(([name]) => name !== key);
  return Object.fromEntries([...rest.slice(-79), [key, value]]);
};
const masteryOf = (state: PedagogyState, concept: string): Mastery => state.mastery[concept] ?? { score: 0, attempts: 0, lastSeen: -1 };

/** Starts by teaching. Prior knowledge is taken from saved mastery; never force a diagnostic question before the first explanation. */
export function startConcept(state: PedagogyState, concept: string): PedagogyState {
  if (!concept || concept === state.concept) return state;
  const known = state.mastery[concept];
  const mastery = remembered(state.mastery, concept, { score: known?.score ?? 0, attempts: known?.attempts ?? 0, lastSeen: state.block });
  // A concept the student already shows mastery of does not repeat the whole path.
  const score = known?.score ?? 0;
  return { ...state, concept, mastery, phase: score >= 0.7 ? "recuperacion" : "explicacion", support: score >= 0.7 ? 0 : score >= 0.35 ? 2 : 3, streak: 0, retrievalUsed: [], returnTo: "ejemplo" };
}

/** How good an open explanation is by its reasoning (causal links and substance), not by keywords. */
export function explanationQuality(text: string): number {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length < 4) return 0;
  const causal = (text.toLowerCase().match(/\b(porque|por eso|ya que|debido a|entonces|para que|por lo tanto|as[ií] que|si .* entonces|primero|luego|despu[eé]s)\b/g) ?? []).length;
  const substance = Math.min(1, words.length / 18);
  return clamp(0.25 * substance + 0.25 * Math.min(1, causal) + 0.25 * Math.min(1, causal / 2) + 0.25 * (words.length >= 10 ? 1 : 0));
}

/** Folds what the student did into the mastery of the current concept and the level of support. */
export function observe(state: PedagogyState, evidence: Evidence): PedagogyState {
  const current = masteryOf(state, state.reviewing && state.phase === "repaso" ? state.reviewing : state.concept);
  const key = state.reviewing && state.phase === "repaso" ? state.reviewing : state.concept;
  let score = current.score;
  let support = state.support;
  let streak = state.streak;
  switch (evidence.kind) {
    case "answer":
      if (evidence.correct) { score += evidence.hinted ? 0.15 : 0.28; streak += 1; if (streak >= 2 && support > 0) support = (support - 1) as PedagogyState["support"]; }
      else { score -= 0.2; streak = 0; support = Math.min(3, support + 1) as PedagogyState["support"]; }
      break;
    case "selfExplain":
      score += (evidence.quality - 0.5) * 0.5;
      if (evidence.quality < 0.4) { streak = 0; support = Math.min(3, support + 1) as PedagogyState["support"]; }
      break;
    case "confusion": score -= 0.12; streak = 0; support = Math.min(3, support + 1) as PedagogyState["support"]; break;
    case "prior": score = Math.max(score, clamp(evidence.level) * 0.8); break;
    case "noAnswer": streak = 0; support = Math.min(3, support + 1) as PedagogyState["support"]; break;
    default: break;
  }
  const mastery = key ? remembered(state.mastery, key, { score: clamp(score), attempts: current.attempts + (evidence.kind === "answer" || evidence.kind === "selfExplain" ? 1 : 0), lastSeen: state.block }) : state.mastery;
  return { ...state, mastery, support, streak };
}

/** Days of the class between reviews of a concept: weaker concepts come back sooner. */
export const reviewInterval = (score: number) => (score < 0.5 ? 4 : score < 0.8 ? 8 : 14);

/** The earlier concept most overdue for review (interleaving + spaced repetition), or "". */
export function reviewDue(state: PedagogyState): string {
  let best = "";
  let overdue = 0;
  for (const [concept, record] of Object.entries(state.mastery)) {
    if (concept === state.concept || record.attempts === 0) continue;
    const late = state.block - record.lastSeen - reviewInterval(record.score);
    if (late >= 0 && late >= overdue) { best = concept; overdue = late; }
  }
  return best;
}

/** Next retrieval question type: alternates and never repeats one until all were used. */
export function nextRetrieval(state: PedagogyState): RetrievalKind {
  return RETRIEVAL_ORDER.find((kind) => !state.retrievalUsed.includes(kind)) ?? RETRIEVAL_ORDER[state.retrievalUsed.length % RETRIEVAL_ORDER.length];
}

/** Decides the phase of the NEXT block from the evidence of what just happened. */
export function advance(state: PedagogyState, evidence: Evidence): PedagogyState {
  let next = observe(state, evidence);
  const score = masteryOf(next, next.concept).score;
  const wrong = (evidence.kind === "answer" && !evidence.correct) || (evidence.kind === "selfExplain" && evidence.quality < 0.4) || evidence.kind === "confusion";
  let phase: PedagogyPhase = next.phase;
  let returnTo = next.returnTo;
  let reviewing = next.reviewing;
  let retrievalUsed = next.retrievalUsed;
  const block = next.block + 1;

  if (wrong && next.phase !== "retroalimentacion") {
    // Any error is answered with feedback first, then the student goes back with MORE support.
    returnTo = score < 0.4 || next.support >= 3 ? "ejemplo" : next.phase === "icfes" ? "guiada" : next.phase === "autoexplicacion" ? "ejemplo" : "guiada";
    phase = "retroalimentacion";
  } else {
    switch (next.phase) {
      case "diagnostico":
        phase = score >= 0.7 ? "autoexplicacion" : "explicacion";
        break;
      case "explicacion":
        phase = next.support >= 2 ? "ejemplo" : "guiada";
        break;
      case "ejemplo":
        phase = "guiada";
        break;
      case "guiada":
        // The help fades: only when it is gone (and was right) does retrieval start.
        phase = next.support === 0 ? "recuperacion" : "guiada";
        break;
      case "recuperacion":
        retrievalUsed = [...retrievalUsed, nextRetrieval(next)];
        phase = score >= 0.8 ? "icfes" : "autoexplicacion";
        break;
      case "autoexplicacion":
        phase = "icfes";
        break;
      case "icfes":
        phase = "repaso";
        break;
      case "retroalimentacion":
        phase = returnTo;
        break;
      case "repaso":
        phase = "explicacion";
        reviewing = "";
        break;
    }
  }
  // Interleaving: when an old concept is due, the next block after a finished stretch revisits it.
  next = { ...next, block };
  if ((phase === "recuperacion" || phase === "repaso" || phase === "icfes") && !wrong) {
    const due = reviewDue(next);
    if (due) { phase = "repaso"; reviewing = due; }
  }
  return { ...next, phase, returnTo, reviewing, retrievalUsed, trail: [...next.trail, phase].slice(-12) };
}

const SUPPORT_TEXT = ["sin ayudas: que lo resuelva solo", "una pista mínima si la pide", "ayudas parciales: guía el primer paso y deja el resto", "apoyo completo: tú modelas todo el paso a paso"];

const DIRECTIVE: Record<PedagogyPhase, (state: PedagogyState) => string> = {
  diagnostico: () => "TRANSICIÓN DE ESTADO ANTIGUO: no hagas una pregunta diagnóstica. Empieza a enseñar el concepto con una explicación clara, un ejemplo y su apoyo visual. Los conocimientos previos se infieren del historial y se comprueban después de explicar.",
  explicacion: () => "EXPLICACIÓN VISUAL: una idea principal y una ilustración grande, explicada en voz; el pizarrón solo guarda lo esencial.",
  ejemplo: () => "EJEMPLO RESUELTO: resuelve tú un caso concreto y cotidiano completo, diciendo en voz alta cada paso y por qué. Nada de práctica del alumno todavía.",
  guiada: (state) => "PRÁCTICA GUIADA: el estudiante resuelve un caso parecido y tú lo guías (" + SUPPORT_TEXT[state.support] + ").",
  recuperacion: (state) => "RECUPERACIÓN ACTIVA: pídele recordar SIN mirar el tablero. Tipo de pregunta ahora: " + nextRetrieval(state) + " (alterna con las anteriores).",
  autoexplicacion: () => "AUTOEXPLICACIÓN: pídele que explique con sus palabras POR QUÉ sucede. Evalúa su razonamiento (causas y pasos), no que diga palabras clave.",
  icfes: () => "APLICACIÓN ICFES: plantea una situación NUEVA, distinta al ejemplo, con el formato de Saber 11, para transferir lo aprendido.",
  retroalimentacion: (state) => "RETROALIMENTACIÓN: señala con claridad qué parte falló y por qué, sin repetir toda la clase; luego volverás a «" + state.returnTo + "» con más apoyo.",
  repaso: (state) => "REPASO ENTRELAZADO: antes de seguir, retoma «" + (state.reviewing || "lo anterior") + "» con una pregunta breve y conéctalo con «" + (state.concept || "el tema de hoy") + "».",
};

/** The directive for the next block (what the model must do now; decided by code). */
export function pedagogyDirective(state: PedagogyState): string {
  return DIRECTIVE[state.phase](state);
}

/** How much help, and what he masters. The phase is said by the stage of the class (omegax-class-path.ts), which is the one that rules. */
export function pedagogySupport(state: PedagogyState): string {
  const mastery = Object.entries(state.mastery).slice(-5).map(([concept, record]) => concept + " " + Math.round(record.score * 100) + "%").join("; ");
  return "APOYO: " + state.support + "/3 (" + SUPPORT_TEXT[state.support] + ")." + (mastery ? " Dominio: " + mastery + "." : "");
}
export function compactPedagogy(state: PedagogyState): string {
  const mastery = Object.entries(state.mastery).slice(-5).map(([concept, record]) => concept + " " + Math.round(record.score * 100) + "%").join("; ");
  return "PEDAGOGÍA (decidida por el sistema, síguela): fase=" + state.phase + "; apoyo=" + state.support + "/3. " + pedagogyDirective(state) + (mastery ? " Dominio: " + mastery + "." : "");
}
