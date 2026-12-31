/**
 * The questions of a class, with one rule: at most ONE question is alive on
 * the board at any moment.
 *
 * Root cause of two questions at 3:28 of the mitosis recording ("qué pasaría
 * si las cromátidas…" and "qué pasaría si el huso…"): every question the
 * tutor wrote was just another note. Nothing knew which one was current, so
 * the earlier one stayed on the board after the class had moved on.
 *
 * Lifecycle of a record:
 *   pending  → the tutor asked it and waits for the student;
 *   answered → the student answered; it stays visible while the tutor gives
 *              feedback, and is archived when the class moves to the next block;
 *   archived → retired from the board; its data stays in the history.
 *
 * Opening a question archives whatever was alive before it ("replaced").
 * A student's interruption is not a question of the tutor and never touches
 * the ledger: the pending question keeps its state until it is answered,
 * replaced or dismissed.
 */

export type OmegaXQuestionKind = "formal" | "check" | "conversational";
export type OmegaXQuestionStatus = "pending" | "answered" | "archived";
export type OmegaXArchiveReason = "replaced" | "moved-on" | "dismissed" | "restarted";

export type OmegaXQuestionRecord = {
  /** Unique within the class: "q1", "q2"… */
  id: string;
  seq: number;
  kind: OmegaXQuestionKind;
  text: string;
  /** Board elements that make up the question (one note, or every part of a formal question). */
  elementIds: string[];
  status: OmegaXQuestionStatus;
  askedAt: number;
  answeredAt?: number;
  answer?: string;
  archivedAt?: number;
  archivedReason?: OmegaXArchiveReason;
};

/**
 * A formal Saber 11 question is the worked example of its block: the tutor
 * explains the options against it after the answer, so it outlives the
 * feedback block by one more block. Any other question leaves with the
 * feedback.
 */
const ADVANCES_TO_RETIRE: Record<OmegaXQuestionKind, number> = { formal: 2, check: 1, conversational: 1 };

export function createOmegaXQuestionLedger(now: () => number = () => Date.now()) {
  const records: OmegaXQuestionRecord[] = [];
  const advances = new Map<string, number>();
  let counter = 0;

  const alive = () => records.find((record) => record.status !== "archived") ?? null;
  const archiveRecord = (record: OmegaXQuestionRecord, reason: OmegaXArchiveReason): OmegaXQuestionRecord => {
    record.status = "archived";
    record.archivedAt = now();
    record.archivedReason = reason;
    return { ...record, elementIds: [...record.elementIds] };
  };

  return {
    /** The questions of a class that is picked up again. A question that was waiting retires: the tutor asks it again. */
    restore(saved: readonly OmegaXQuestionRecord[], keepAlive = false): void {
      records.length = 0;
      advances.clear();
      for (const record of saved) records.push({ ...record, elementIds: [...record.elementIds] });
      if (!keepAlive) for (const record of records) if (record.status !== "archived") archiveRecord(record, "moved-on");
      counter = records.reduce((max, record) => Math.max(max, record.seq), 0);
    },
    /**
     * A new question of the tutor. Returns it and the records it retired, so
     * the caller can take their elements off the board and stop their clocks.
     */
    open(input: { kind: OmegaXQuestionKind; text: string; elementIds?: readonly string[] }): { record: OmegaXQuestionRecord; archived: OmegaXQuestionRecord[] } {
      // A Saber 11 question that waits for its answer is never replaced: the new one is refused.
      const waiting = records.find((record) => record.status === "pending" && record.kind === "formal");
      if (waiting) return { record: { ...waiting, elementIds: [...waiting.elementIds] }, archived: [] };
      const archived: OmegaXQuestionRecord[] = [];
      for (const record of records) if (record.status !== "archived") archived.push(archiveRecord(record, "replaced"));
      counter += 1;
      const record: OmegaXQuestionRecord = {
        id: "q" + counter, seq: counter, kind: input.kind, text: input.text.trim(),
        elementIds: [...(input.elementIds ?? [])], status: "pending", askedAt: now(),
      };
      records.push(record);
      return { record: { ...record, elementIds: [...record.elementIds] }, archived };
    },

    /** More board elements of the question that is alive (the parts of a formal question). */
    attach(id: string, elementIds: readonly string[]): void {
      const record = records.find((item) => item.id === id && item.status !== "archived");
      if (!record) return;
      for (const elementId of elementIds) if (!record.elementIds.includes(elementId)) record.elementIds.push(elementId);
    },

    /** The student answered the pending question. Null when there was none (a doubt, a drawing order, noise). */
    answer(text: string): OmegaXQuestionRecord | null {
      const record = records.find((item) => item.status === "pending");
      if (!record) return null;
      record.status = "answered";
      record.answeredAt = now();
      // No answer (time ran out) is an answered question without text.
      record.answer = text.trim().slice(0, 300) || undefined;
      return { ...record, elementIds: [...record.elementIds] };
    },

    /** The class moves on: answered questions leave the board. A pending one stays. */
    advance(): OmegaXQuestionRecord[] {
      const retired: OmegaXQuestionRecord[] = [];
      for (const record of records) {
        if (record.status !== "answered") continue;
        const count = (advances.get(record.id) ?? 0) + 1;
        advances.set(record.id, count);
        if (count >= ADVANCES_TO_RETIRE[record.kind]) retired.push(archiveRecord(record, "moved-on"));
      }
      return retired;
    },

    /** The pending question was given up (no answer in time, the student skipped it). */
    dismiss(): OmegaXQuestionRecord[] {
      return records.filter((record) => record.status === "pending").map((record) => archiveRecord(record, "dismissed"));
    },

    /** New class on the same board. */
    reset(): OmegaXQuestionRecord[] {
      const archived = records.filter((record) => record.status !== "archived").map((record) => archiveRecord(record, "restarted"));
      records.length = 0;
      advances.clear();
      counter = 0;
      return archived;
    },

    /** The one question visible on the board (pending, or answered and not yet archived). */
    active(): OmegaXQuestionRecord | null {
      const record = alive();
      return record ? { ...record, elementIds: [...record.elementIds] } : null;
    },
    pending(): OmegaXQuestionRecord | null {
      const record = records.find((item) => item.status === "pending");
      return record ? { ...record, elementIds: [...record.elementIds] } : null;
    },
    /** Every question of the class, oldest first, archived ones included. */
    history(): OmegaXQuestionRecord[] {
      return records.map((record) => ({ ...record, elementIds: [...record.elementIds] }));
    },
    /** True for the elements of archived questions: they are not painted. */
    isRetired(elementId: string): boolean {
      return records.some((record) => record.status === "archived" && record.elementIds.includes(elementId));
    },
  };
}

export type OmegaXQuestionLedger = ReturnType<typeof createOmegaXQuestionLedger>;
