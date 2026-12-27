/**
 * What the class has learnt so far, compact and structured.
 *
 * The turn prompt used to carry the class only as raw text (the transcript,
 * the board). That says what was SAID, not what the student UNDERSTOOD, and it
 * grows without limit. This state keeps the few facts a teacher actually
 * remembers — explained, understood, mistaken, pending, the examples and
 * drawings already used, the skills checked, the last approaches — with a
 * hard cap per list, and serialises to a short block for each turn.
 *
 * Pure: the class feeds it the actions it executes and the answers it
 * grades. No React, no I/O.
 */

import type { OmegaXAction, OmegaXApproach, OmegaXQuestionKind } from "@/lib/ai/omegax-stream-protocol";

export type OmegaXSessionState = {
  /** Concepts the teacher explained (board headings), oldest first. */
  explained: string[];
  /** Concepts the student showed they understood. */
  understood: string[];
  /** Concepts with a mistake, with what the confusion was. */
  errors: string[];
  /** Questions asked and not answered yet. */
  pending: string[];
  /** Examples already used (so they are not repeated). */
  examples: string[];
  /** Drawings already on the board, by caption or title. */
  visuals: string[];
  /** Saber 11 skills evaluated, with the result. */
  skills: string[];
  /** Approaches of the last blocks (variety by content, not by rotation). */
  approaches: OmegaXApproach[];
  /** Kinds of question asked in the last blocks. */
  questions: OmegaXQuestionKind[];
  /** Blocks executed in this class. */
  blocks: number;
};

const CAP = { explained: 16, understood: 12, errors: 8, pending: 3, examples: 10, visuals: 12, skills: 8, approaches: 6, questions: 6 } as const;

export function createOmegaXSessionState(): OmegaXSessionState {
  return { explained: [], understood: [], errors: [], pending: [], examples: [], visuals: [], skills: [], approaches: [], questions: [], blocks: 0 };
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

function remember(list: string[], value: string, cap: number): string[] {
  const clean = value.replace(/\s+/g, " ").trim().slice(0, 90);
  if (!clean || list.some((item) => same(item, clean))) return list;
  return [...list, clean].slice(-cap);
}

function forget(list: string[], value: string): string[] {
  return list.filter((item) => !same(item, value));
}

/** One executed action of the class. Returns a new state (never mutates). */
export function reduceOmegaXSession(state: OmegaXSessionState, action: OmegaXAction): OmegaXSessionState {
  switch (action.a) {
    case "plan":
      return {
        ...state,
        blocks: state.blocks + 1,
        approaches: [...state.approaches, action.approach].slice(-CAP.approaches),
        questions: [...state.questions, action.question].slice(-CAP.questions),
      };
    case "write":
      if (action.style === "heading" && !action.q) return { ...state, explained: remember(state.explained, action.text, CAP.explained) };
      if (/^\s*(?:ejemplo|por ejemplo|ej\.)\s*[:\-–]/i.test(action.text)) return { ...state, examples: remember(state.examples, action.text.replace(/^\s*(?:ejemplo|por ejemplo|ej\.)\s*[:\-–]\s*/i, ""), CAP.examples) };
      return state;
    case "image":
      return { ...state, visuals: remember(state.visuals, action.caption || action.prompt, CAP.visuals) };
    case "sketch":
    case "diagram":
    case "table":
      return { ...state, visuals: remember(state.visuals, action.title, CAP.visuals) };
    case "science":
      return { ...state, visuals: remember(state.visuals, "diagrama científico: " + action.kind + (action.stage ? " " + action.stage : ""), CAP.visuals) };
    case "plot":
      return { ...state, visuals: remember(state.visuals, "gráfica: " + (action.title || "funciones"), CAP.visuals) };
    case "ask":
      return { ...state, pending: [...state.pending, action.text.slice(0, 120)].slice(-CAP.pending) };
    case "assess": {
      const understood = action.result === "correct" ? remember(state.understood, action.concept, CAP.understood) : forget(state.understood, action.concept);
      const label = action.concept + (action.error ? " (" + action.error + ")" : "");
      const errors = action.result === "correct"
        ? state.errors.filter((item) => !item.toLowerCase().startsWith(action.concept.toLowerCase()))
        : remember(state.errors.filter((item) => !item.toLowerCase().startsWith(action.concept.toLowerCase())), label, CAP.errors);
      return { ...state, understood, errors };
    }
    default:
      return state;
  }
}

/** The student answered: the oldest pending question is closed. */
export function answerOmegaXSession(state: OmegaXSessionState): OmegaXSessionState {
  return state.pending.length ? { ...state, pending: state.pending.slice(1) } : state;
}

/** A graded formal question: the skill and its result are remembered. */
export function gradeOmegaXSession(state: OmegaXSessionState, skill: string, result: "correct" | "wrong" | "unknown"): OmegaXSessionState {
  if (result === "unknown") return state;
  const label = (skill || "pregunta Saber 11") + ": " + (result === "correct" ? "acertó" : "falló");
  return { ...state, skills: [...state.skills.filter((item) => !item.startsWith((skill || "pregunta Saber 11") + ":")), label].slice(-CAP.skills) };
}

/**
 * The state as a short block for the turn prompt: only non-empty lists, each
 * one capped, so it stays small however long the class runs.
 */
export function compactOmegaXSession(state: OmegaXSessionState): string {
  const line = (label: string, items: readonly string[]) => items.length ? label + ": " + items.join(" · ") : "";
  return [
    line("Explicado", state.explained.slice(-8)),
    line("Comprendido por el estudiante", state.understood.slice(-6)),
    line("Errores detectados", state.errors.slice(-4)),
    line("Preguntas sin responder", state.pending),
    line("Ejemplos ya usados (no los repitas)", state.examples.slice(-5)),
    line("Recursos visuales ya en la pizarra (reutilízalos)", state.visuals.slice(-6)),
    line("Competencias evaluadas", state.skills.slice(-4)),
    line("Enfoques de los últimos bloques", state.approaches.slice(-4)),
  ].filter(Boolean).join("\n") || "(clase recién empezada)";
}
