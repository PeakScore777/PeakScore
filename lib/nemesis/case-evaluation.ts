/**
 * Evaluation of a case. Half of it is what the student chose, half is how they
 * defended it. It reuses the evaluator of the debates (which ideas were seen,
 * how the reasons are chained) and never looks at whose side they are on.
 */
import { caseAsChallenge, type CaseFile } from "./cases";
import { evaluateLocally, trapsSeen } from "./evaluation";
import type { RubricScores } from "./types";

export const CASE_CRITERIA = ["precision", "interpretation", "reasoning", "evidence", "coherence", "procedure", "justification", "perspectives"] as const;
export type CaseCriterion = (typeof CASE_CRITERIA)[number];
export type CaseScores = Record<CaseCriterion, number>;
export const CRITERION_LABEL: Record<CaseCriterion, string> = { precision: "Precisión conceptual", interpretation: "Interpretación", reasoning: "Razonamiento", evidence: "Uso de evidencia", coherence: "Coherencia", procedure: "Procedimiento", justification: "Justificación", perspectives: "Otras perspectivas" };
const WEIGHT: Record<CaseCriterion, number> = { precision: 0.25, interpretation: 0.2, reasoning: 0.15, evidence: 0.1, coherence: 0.08, procedure: 0.08, justification: 0.08, perspectives: 0.06 };

/** One question: 1 the first time, 0.5 with a second attempt, 0 otherwise. */
export function questionCredit(picks: number[], correct: number): number {
  const at = picks.indexOf(correct);
  return at === 0 ? 1 : at === 1 ? 0.5 : 0;
}

const STEPS = /(\d+\s*[-−+x×*÷/=%]|\bprimero\b|\bluego\b|\bdespues\b|\brest|\bdivid|\bmultiplic|\bsum|\bcompar|\bmid|\bmedir|\bcontrol|\bfirst\b|\bthen\b)/g;

export function evaluateCase(c: CaseFile, picks: [number[], number[]], defence: string, model?: RubricScores): { scores: CaseScores; points: number; missed: string[] } {
  const challenge = caseAsChallenge(c);
  const local = evaluateLocally(defence, challenge);
  const r = model ?? local.scores;
  const { seen, missed } = trapsSeen(defence, challenge);
  const q1 = questionCredit(picks[0], c.question.correct);
  const q2 = questionCredit(picks[1], c.deepen.question.correct);
  const plain = defence.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const steps = (plain.match(STEPS) ?? []).length;
  const cap = local.evasive ? 1.5 : 5;
  const fit = (v: number) => Math.round(Math.max(0, Math.min(cap, v)) * 10) / 10;
  const scores: CaseScores = {
    precision: Math.round((q1 * 2.5 + q2 * 2.5) * 10) / 10,
    interpretation: Math.round((q1 * 2 + q2 * 2 + (seen.length ? 1 : 0)) * 10) / 10,
    reasoning: fit((seen.length / Math.max(1, c.ideas.length)) * 3.2 + r.coherence * 0.36),
    evidence: fit(r.evidence),
    coherence: fit(r.coherence),
    procedure: fit(1 + Math.min(4, steps) * 1),
    justification: fit(r.thesis),
    perspectives: fit(Math.max(r.counterargument, r.uncertainty)),
  };
  const points = Math.round(CASE_CRITERIA.reduce((a, k) => a + (scores[k] / 5) * WEIGHT[k], 0) * 100);
  return { scores, points, missed: missed.map((m) => m.name) };
}
