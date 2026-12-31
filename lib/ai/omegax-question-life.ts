/**
 * The life of a question, one way only:
 *   draft → validating → ready → visible → awaiting_answer → answered → feedback → resolved
 * A question can be thrown away only BEFORE it is visible. From then on it stays on the board, whatever else is written, drawn, said,
 * reconnected or opened, until it was answered and its correction was given (or the class is restarted by him). Pure, tested.
 */
export const LIFE = ["draft", "validating", "ready", "visible", "awaiting_answer", "answered", "feedback", "resolved"] as const;
export type LifePhase = typeof LIFE[number];
const at = (phase: LifePhase) => LIFE.indexOf(phase);

export function createQuestionLives() {
  const lives = new Map<string, LifePhase>();
  return {
    of: (id: string): LifePhase | null => lives.get(id) ?? null,
    start(id: string): boolean { if (lives.has(id)) return false; lives.set(id, "draft"); return true; },
    /** Moves one step. A jump over the check, a step back or an unknown question are refused. The student may answer while he is still reading. */
    move(id: string, to: LifePhase): boolean {
      const from = lives.get(id);
      if (!from) return false;
      if (at(to) !== at(from) + 1 && !(from === "visible" && to === "answered")) return false;
      lives.set(id, to);
      return true;
    },
    /** Before anybody saw it, an incomplete question is dropped and may be written again. */
    drop(id: string): boolean { const phase = lives.get(id); if (phase && at(phase) >= at("visible")) return false; lives.delete(id); return true; },
    /** Whether something other than its own end may take it off the board. */
    locked: (id: string): boolean => { const phase = lives.get(id); return Boolean(phase) && at(phase!) >= at("visible") && phase !== "resolved"; },
    /** The question that is on the board waiting for him, if any. */
    waiting: (): string | null => [...lives].find(([, phase]) => phase === "visible" || phase === "awaiting_answer")?.[0] ?? null,
    snapshot: (): Array<[string, LifePhase]> => [...lives],
    restore(saved: unknown) { lives.clear(); if (Array.isArray(saved)) for (const item of saved) if (Array.isArray(item) && typeof item[0] === "string" && LIFE.includes(item[1])) lives.set(item[0], item[1] as LifePhase); },
  };
}
export type QuestionLives = ReturnType<typeof createQuestionLives>;

/** He gives up on it: it is solved with him, and that also ends it. */
export const givesUp = (text: string): boolean => /^\s*(?:ay\s+)?(?:no\s+(?:lo\s+)?se|ni idea|paso|me rindo|resuelv\w*|dime (?:la respuesta|cual es)|no me acuerdo|no recuerdo)\b/.test(text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase());
