import type { OmegaXAction } from "./omegax-stream-protocol";

/**
 * THE CONTRACT BETWEEN WHAT IS TAUGHT, SAID AND SEEN. Every action of the class travels in one envelope with a stable id, the
 * place it has in the class (sequence) and, for what lives on the board, the version of that piece (revision). Four rules are
 * enforced here and not asked of the model:
 *  - an event is applied once, however many times it arrives;
 *  - an old version of a piece never replaces a newer one (a picture that arrives late, a retry that finishes after another);
 *  - what an interruption left behind (an older turn) is never applied;
 *  - an event that does not hold together (no target, no text) is refused.
 * Events that depend on another one say which; the rest may overlap: she speaks while she draws. Pure, tested.
 */
export type ClassEventType =
  | "write_text" | "write_latex" | "draw" | "update_visual" | "circle_annotate" | "highlight" | "speak" | "ask_question"
  | "answer_feedback" | "move_camera" | "complete_concept" | "interrupt" | "resume" | "plan";

export type ClassEvent = {
  classId: string;
  /** One turn of the class: it changes with every interruption, restart or answer. */
  sessionId: number;
  conceptId: string;
  eventId: string;
  /** The piece of the board it changes ("" when it changes none). */
  target: string;
  revision: number;
  sequence: number;
  timestamp: number;
  type: ClassEventType;
  /** The event that must be applied before this one ("" = none). */
  after: string;
  payload: unknown;
};
export type ClassVerdict = "apply" | "duplicate" | "stale" | "cancelled" | "waiting" | "invalid";
export type ClassLogSnapshot = { sequence: number; revisions: Record<string, number>; lastConcept: string };
export type ClassEventCounts = Record<ClassVerdict, number>;

const DRAWS = new Set(["science", "sketch", "image", "diagram", "plot", "map", "chart", "incline", "table", "sim", "draw"]);
const LATEX = /\\(?:frac|sqrt|cdot|times|sum|int|left|text)\b|\$[^$]+\$|\^\{/;
export function eventTypeOf(action: OmegaXAction, onBoard: (id: string) => boolean): ClassEventType {
  if (action.a === "say") return "speak";
  if (action.a === "ask") return "ask_question";
  if (action.a === "write") return LATEX.test(action.text) ? "write_latex" : "write_text";
  if (action.a === "circle" || action.a === "box" || action.a === "underline" || action.a === "strike") return "circle_annotate";
  if (action.a === "highlight") return "highlight";
  if (action.a === "point") return "move_camera";
  if (DRAWS.has(action.a)) return "id" in action && typeof action.id === "string" && onBoard(action.id) ? "update_visual" : "draw";
  return "plan";
}

const targetOf = (payload: unknown): string => {
  const p = payload as { id?: unknown; target?: unknown } | null;
  return typeof p?.target === "string" ? p.target : typeof p?.id === "string" ? p.id : "";
};
function holdsTogether(event: ClassEvent): boolean {
  const text = (event.payload as { text?: unknown } | null)?.text;
  if (["speak", "ask_question", "write_text", "write_latex"].includes(event.type)) return typeof text === "string" && text.trim().length > 0;
  return ["draw", "update_visual", "circle_annotate", "highlight", "move_camera"].includes(event.type) ? event.target !== "" : true;
}

export function createClassEventLog(classId: string, now: () => number = Date.now) {
  let sequence = 0, session = 0, lastConcept = "", lastApplied = 0;
  let outOfOrder = 0;
  const applied = new Set<string>();
  const revisions = new Map<string, number>();
  const counts: ClassEventCounts = { apply: 0, duplicate: 0, stale: 0, cancelled: 0, waiting: 0, invalid: 0 };
  const known = new WeakMap<object, ClassEvent>();

  const judge = (event: ClassEvent): ClassVerdict => {
    if (event.classId !== classId || !holdsTogether(event)) return "invalid";
    if (applied.has(event.eventId)) return "duplicate";
    if (event.sessionId !== session) return "cancelled";
    if (event.target && event.revision < (revisions.get(event.target) ?? 0)) return "stale";
    if (event.after && !applied.has(event.after)) return "waiting";
    return "apply";
  };
  return {
    /** The envelope of an action; asked again for the same action it is the same envelope (an action put back in the queue is not new; one left behind by an interruption stays in the past until it is adopted). */
    envelope(action: object, input: { type: ClassEventType; conceptId: string; after?: string }): ClassEvent {
      const old = known.get(action);
      if (old) return old;
      const target = targetOf(action);
      const event: ClassEvent = {
        classId, sessionId: session, conceptId: input.conceptId, target, type: input.type, after: input.after ?? "", payload: action, timestamp: now(),
        eventId: classId + ":" + (sequence + 1), sequence: (sequence += 1),
        revision: target ? (revisions.get(target) ?? 0) + (["draw", "update_visual"].includes(input.type) ? 1 : 0) : 0,
      };
      known.set(action, event);
      return event;
    },
    /** "Continúa": what the interruption left waiting is still wanted, with the ids it had. */
    adopt(actions: readonly object[]) { for (const action of actions) { const old = known.get(action); if (old) known.set(action, { ...old, sessionId: session, revision: old.target ? Math.max(old.revision, revisions.get(old.target) ?? 0) : 0 }); } },
    judge(event: ClassEvent): ClassVerdict { const verdict = judge(event); counts[verdict] += 1; return verdict; },
    /** It was really done (said to the end, written, drawn). */
    done(event: ClassEvent) {
      if (applied.has(event.eventId)) return;
      applied.add(event.eventId);
      if (event.sequence < lastApplied) outOfOrder += 1;
      lastApplied = Math.max(lastApplied, event.sequence);
      if (event.target) revisions.set(event.target, Math.max(revisions.get(event.target) ?? 0, event.revision));
      if (event.conceptId) lastConcept = event.conceptId;
    },
    /** A piece starts a new version (a picture asked again): what comes back for the older one is refused by `current`. */
    bump(target: string): number { const next = (revisions.get(target) ?? 0) + 1; revisions.set(target, next); return next; },
    current: (target: string, revision: number): boolean => revision >= (revisions.get(target) ?? 0),
    /** The student spoke, or the class restarted: whatever was prepared before belongs to the past. */
    interrupt(): number { session += 1; return session; },
    counts: () => ({ ...counts, outOfOrder }),
    snapshot: (): ClassLogSnapshot => ({ sequence, revisions: Object.fromEntries(revisions), lastConcept }),
    restore(saved: Partial<ClassLogSnapshot> | null | undefined) {
      if (!saved || typeof saved !== "object") return;
      if (Number.isSafeInteger(saved.sequence)) sequence = Math.max(sequence, saved.sequence as number);
      for (const [target, revision] of Object.entries(saved.revisions ?? {})) if (Number.isSafeInteger(revision)) revisions.set(target, Math.max(revisions.get(target) ?? 0, revision));
      if (typeof saved.lastConcept === "string") lastConcept = saved.lastConcept;
    },
  };
}
export type ClassEventLog = ReturnType<typeof createClassEventLog>;
