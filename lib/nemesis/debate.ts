/**
 * Flow of one challenge, as pure transitions over a ChallengeRecord.
 *
 *   context → provocation → position → answer → counter → evidence → second → verdict
 *
 * The student only writes at "answer" and "second". "counter" and "evidence"
 * are Nemesis's turn (they come from one reply). Nothing here talks to the
 * network: the caller supplies the scores and the lines, from a model or from
 * the local fallback, and this module keeps the stages honest.
 */
import { POINTS_PER_CHALLENGE } from "./challenges";
import { buildVerdict, type Verdict } from "./evaluation";
import { CHALLENGE_STAGES, type ChallengeRecord, type ChallengeStage, type RubricKey, type RubricScores } from "./types";

export const MIN_ANSWER_CHARS = 40;
export const MAX_ANSWER_CHARS = 1500;

export function newRecord(challengeId: string): ChallengeRecord {
  return { challengeId, stage: "context", attempts: [], maxPoints: POINTS_PER_CHALLENGE };
}

const READING: ChallengeStage[] = ["context", "provocation", "position"];

export function isReadingStage(stage: ChallengeStage): boolean {
  return READING.includes(stage);
}

export function isStudentTurn(stage: ChallengeStage): boolean {
  return stage === "answer" || stage === "second";
}

/** Next stage when the student presses "continue" on a reading or Nemesis-turn screen. */
export function advance(record: ChallengeRecord): ChallengeRecord {
  const stage = record.stage;
  if (isReadingStage(stage) || stage === "counter") {
    return { ...record, stage: CHALLENGE_STAGES[CHALLENGE_STAGES.indexOf(stage) + 1] };
  }
  // "evidence" leads to the second answer once the student has read the request.
  if (stage === "evidence") return { ...record, stage: "second" };
  return record;
}

export type AnswerCheck = { ok: true; text: string } | { ok: false; reason: string };

export function checkAnswer(raw: string): AnswerCheck {
  const text = raw.replace(/\s+/g, " ").trim();
  if (text.length < MIN_ANSWER_CHARS) return { ok: false, reason: `Escribe al menos ${MIN_ANSWER_CHARS} caracteres: una tesis y una razón.` };
  if (text.length > MAX_ANSWER_CHARS) return { ok: false, reason: `Máximo ${MAX_ANSWER_CHARS} caracteres. Sintetiza.` };
  if (!/[a-záéíóúüñ]{3,}/i.test(text)) return { ok: false, reason: "Escribe con palabras." };
  return { ok: true, text };
}

/** First answer received: store it and wait for Nemesis's counter. Idempotent on the same text. */
export function receiveAnswer(record: ChallengeRecord, text: string, scores: RubricScores, now = Date.now()): ChallengeRecord {
  if (record.stage !== "answer") return record;
  return { ...record, stage: "counter", attempts: [{ text, at: now, scores }] };
}

export function receiveCounter(record: ChallengeRecord, counter: string, evidenceRequest: string): ChallengeRecord {
  if (record.stage !== "counter") return record;
  return { ...record, counter: counter.slice(0, 900), evidenceRequest: evidenceRequest.slice(0, 500) };
}

/** Second answer: ends the student's part; the verdict is built from both attempts. */
export function receiveSecond(record: ChallengeRecord, text: string, scores: RubricScores, now = Date.now()): ChallengeRecord {
  if (record.stage !== "second") return record;
  return { ...record, attempts: [...record.attempts.slice(0, 1), { text, at: now, scores }] };
}

export function issueVerdict(
  record: ChallengeRecord,
  notes: Partial<Record<RubricKey, string>> | undefined,
  grudges: number,
  evasive = false,
): { record: ChallengeRecord; verdict: Verdict } | null {
  const first = record.attempts[0]?.scores;
  if (!first) return null;
  const second = record.attempts[1]?.scores;
  const verdict = buildVerdict({ first, second, notes, grudges, evasive, maxPoints: record.maxPoints });
  const { points, grudgeDelta: _grudgeDelta, ...publicVerdict } = verdict;
  void _grudgeDelta;
  return { record: { ...record, stage: "verdict", points, verdict: publicVerdict }, verdict };
}

/** Student-facing label for the progress rail of a challenge. */
export const STAGE_LABEL: Record<ChallengeStage, string> = {
  context: "CONTEXTO",
  provocation: "PROVOCACIÓN",
  position: "POSTURA",
  answer: "TU RESPUESTA",
  counter: "CONTRAARGUMENTO",
  evidence: "EVIDENCIA",
  second: "SEGUNDA OPORTUNIDAD",
  verdict: "VEREDICTO",
};
