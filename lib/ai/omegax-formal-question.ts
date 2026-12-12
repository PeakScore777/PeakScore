/**
 * Saber 11 questions, end to end, as pure functions (no DOM, no network), so
 * the class engine and the tests share the exact same decisions.
 *
 * Why this module exists (root causes found on 11 Dec 2026, see
 * docs/OMEGAX-STUDDY-PARITY-2026-12-11.md §6):
 *
 *  A. The model sometimes SPEAKS a whole A–D question in one "say" that ends
 *     with "…D. El ADN se duplica al revés." The old say→ask conversion only
 *     looked at lines ending in "?", so the question stayed a plain sentence:
 *     no wait for the answer, nothing written, no clock.
 *  B. The writer of normal questions refuses anything over 220 characters (a
 *     full A–D question is ~300), so even when it was an "ask" it vanished
 *     from the board.
 *  C. A formal "ask" without its "q" id was downgraded to a normal question by
 *     the sanitizer, and one without its key failed validation: in both cases
 *     the class silently ran the 10-second wait instead of the 1:15 clock.
 *
 * The rules kept apart on purpose:
 *  - A pedagogical choice ("¿Qué prefieres? A. Un reto de lectura. B. Un
 *    ejercicio de lógica.") has 2–3 options: it is a NORMAL question.
 *  - Only four options A–D after a real stem make a Saber 11 candidate. That
 *    is the exam's own format, not a guess from words like "ICFES".
 *  - A key is never invented: it comes from the model (on the ask, or from a
 *    controlled second request); without it there is no clock.
 */

import type { OmegaXAction, OmegaXOptionLetter } from "@/lib/ai/omegax-stream-protocol";

export const FORMAL_LETTERS: readonly OmegaXOptionLetter[] = ["A", "B", "C", "D"];

export type SpokenChoices = {
  /** Text before the stem (a context the teacher said), may be empty. */
  preamble: string;
  /** The question itself ("¿Por qué crees que…?" or an incomplete statement). */
  stem: string;
  /** Option texts in order, without their letters. */
  options: string[];
  /** "formal" = four options A–D after a real stem; "choice" = 2–3 options. */
  kind: "formal" | "choice";
};

const wordCount = (value: string) => value.trim().split(/\s+/).filter(Boolean).length;

/**
 * Finds a lettered list of options inside one spoken line. The letters must
 * start at A and follow in order (A, B, C[, D]); each is "A." "A)" or "A:"
 * followed by a space, so "A ver, ¿qué…?" is never an option.
 */
export function parseSpokenChoices(text: string): SpokenChoices | null {
  const clean = text.replace(/\s+/g, " ").trim();
  const markers: Array<{ letter: string; index: number; end: number }> = [];
  const pattern = /(^|[\s.;:?!¿¡,])\(?([A-Da-d])[.):]\s+/g;
  for (const match of clean.matchAll(pattern)) {
    const letter = match[2].toUpperCase();
    const expected = FORMAL_LETTERS[markers.length];
    if (letter !== expected) {
      // A stray capital ("…la vitamina A. Ahora…") before the real list: restart at A.
      if (letter === "A") markers.splice(0, markers.length);
      else continue;
    }
    const index = (match.index ?? 0) + match[1].length;
    markers.push({ letter, index, end: index + match[0].length - match[1].length });
  }
  if (markers.length < 2) return null;
  const head = clean.slice(0, markers[0].index).trim();
  const options = markers.map((marker, position) => {
    const next = markers[position + 1];
    return clean.slice(marker.end, next ? next.index : undefined).trim().replace(/\s+$/, "");
  });
  if (options.some((option) => wordCount(option) < 1)) return null;
  // The stem: the last "¿…?" of the head, or the last sentence when it is an
  // incomplete statement ("Del texto se puede inferir que…").
  const open = head.lastIndexOf("¿");
  const close = head.lastIndexOf("?");
  let stem = "";
  let preamble = "";
  if (close > open && open >= 0) {
    stem = head.slice(open, close + 1).trim();
    preamble = head.slice(0, open).trim();
  } else {
    const sentences = head.split(/(?<=[.!])\s+/);
    stem = (sentences.pop() ?? "").trim();
    preamble = sentences.join(" ").trim();
  }
  const kind = markers.length === 4 ? "formal" : "choice";
  // A Saber 11 stem says what to solve; a choice ("¿Qué prefieres?") may be short.
  if (wordCount(stem) < (kind === "formal" ? 4 : 2)) return null;
  return { preamble, stem, options, kind };
}

/** "Opciones:\nA. …\nB. …" — the options note written on the board. */
export function optionsNote(options: readonly string[]): string {
  return ["Opciones:", ...options.map((option, index) => FORMAL_LETTERS[index] + ". " + option.replace(/^[A-D][.):]\s*/, ""))].join("\n");
}

/** What the class says once the question is on the board (the clock appears with it). */
export const FORMAL_ANNOUNCEMENT = "Tienes un minuto y quince segundos. ¿Cuál escoges y por qué?";

/**
 * A spoken A–D question turned into what the board needs: the stem and the
 * options as real notes sharing one "q", and a formal ask that carries the
 * key only if the model gave one. The spoken line stays as it was (the
 * teacher reads the question while it is written).
 */
export function recoverSpokenQuestion(
  line: Extract<OmegaXAction, { a: "say" } | { a: "ask" }>,
  choices: SpokenChoices,
  q: string,
): OmegaXAction[] {
  const said: OmegaXAction = { a: "say", text: line.text };
  const notes: OmegaXAction[] = [];
  // A context the teacher said before the stem is written too when it is a real one.
  if (wordCount(choices.preamble) >= 15) notes.push({ a: "write", id: q + "c", style: "text", text: choices.preamble, q });
  notes.push({ a: "write", id: q + "s", style: "text", text: choices.stem, q });
  notes.push({ a: "write", id: q + "o", style: "list", text: optionsNote(choices.options), q });
  const ask: OmegaXAction = {
    a: "ask",
    kind: "icfes",
    q,
    text: FORMAL_ANNOUNCEMENT,
    ...(line.a === "ask" && line.answer ? { answer: line.answer } : {}),
    ...(line.a === "ask" && line.skill ? { skill: line.skill } : {}),
    ...(line.a === "ask" && line.why ? { why: line.why } : {}),
  };
  return [said, ...notes, ask];
}

/** The id a formal ask belongs to: its own, else the latest question on the board. */
export function resolveFormalQuestionId(ask: Extract<OmegaXAction, { a: "ask" }>, boardQuestionIds: readonly string[]): string {
  return ask.q || boardQuestionIds[boardQuestionIds.length - 1] || "";
}

export type AnswerKey = { answer: OmegaXOptionLetter; skill?: string; why?: string };

/** Reads the answer key the model returned for a question (one "key" line), or null. */
export function readAnswerKey(actions: readonly OmegaXAction[]): AnswerKey | null {
  for (const action of actions) {
    if (action.a === "key") return { answer: action.answer, ...(action.skill ? { skill: action.skill } : {}), ...(action.why ? { why: action.why } : {}) };
  }
  return null;
}

/**
 * The route a formal question took, for the console: which of the three
 * known failures (A, B, C) the model's output triggered, so production logs
 * say exactly which one happened.
 */
export type FormalRoute =
  | "complete"
  | "A:spoken-as-say"
  | "B:too-long-for-the-normal-writer"
  | "C:missing-id"
  | "C:missing-key"
  | "C:missing-notes";
