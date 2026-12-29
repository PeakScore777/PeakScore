/**
 * Evaluation of an argued answer.
 *
 * The local evaluator is deliberately honest about what it is: it measures the
 * STRUCTURE of an argument (is there a stated thesis, do reasons follow
 * connectors, are there checkable specifics, does it face the objection, is it
 * readable and on topic). It cannot judge whether the facts are true; the
 * server route asks a model for that when one is reachable and otherwise falls
 * back to this. Both produce the same RubricScores so the rest of the campaign
 * does not care which one answered.
 */
import { emotionForVerdict } from "./emotion";
import {
  RUBRIC_KEYS,
  type Challenge,
  type ChallengeRecord,
  type NemesisEmotion,
  type RubricKey,
  type RubricScores,
} from "./types";
import { POINTS_PER_CHALLENGE } from "./challenges";

export const RUBRIC_LABEL: Record<RubricKey, string> = {
  thesis: "Tesis",
  coherence: "Coherencia",
  evidence: "Evidencia",
  criticalThinking: "Pensamiento crítico",
  counterargument: "Contraargumentación",
  clarity: "Claridad",
};

/** Weights of the rubric on the final score; they add up to 1. */
export const RUBRIC_WEIGHT: Record<RubricKey, number> = {
  thesis: 0.18,
  coherence: 0.16,
  evidence: 0.24,
  criticalThinking: 0.18,
  counterargument: 0.14,
  clarity: 0.1,
};

const clamp = (v: number, lo = 0, hi = 5) => Math.max(lo, Math.min(hi, v));
const round1 = (v: number) => Math.round(v * 10) / 10;

const norm = (text: string) =>
  text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

const words = (text: string) => text.toLowerCase().match(/[a-záéíóúüñ0-9]+/g) ?? [];

const THESIS = /\b(creo que|defiendo|sostengo|mi postura|mi tesis|afirmo|considero que|argumento que|pienso que|mi posicion|no deberia|deberia|no se puede|es insuficiente|es inaceptable|rechazo|acepto)\b/;
const REASON = /\b(porque|ya que|puesto que|debido a|dado que|por eso|por lo tanto|en consecuencia|asi que|de modo que|lo que implica|esto significa)\b/g;
const EVIDENCE_WORDS = /\b(por ejemplo|segun|estudio|datos?|cifras?|ley|articulo|constitucion|historia|caso|investigacion|informe|fuente|medicion|experimento|ejemplo|registro|encuesta|estadistica)\b/g;
const OBJECTION = /\b(aunque|sin embargo|no obstante|se podria objetar|alguien dira|el argumento contrario|la objecion|por otro lado|es cierto que|reconozco que|a pesar de|pero)\b/g;
const HEDGE_EMPTY = /\b(no se|depende|cada quien|todo es relativo|es subjetivo|no tengo opinion)\b/g;

/** Capitalised words that do not open a sentence (names of people, laws, places). No regex lookbehind: older Safari rejects it at parse time. */
function countProperNames(text: string): number {
  let count = 0;
  let sentenceStart = true;
  for (const token of text.split(/\s+/)) {
    if (!token) continue;
    const clean = token.replace(/^[¿¡"«(\[]+/, "");
    if (!sentenceStart && /^[A-ZÁÉÍÓÚÑ][a-záéíóúñ]{3,}/.test(clean)) count += 1;
    sentenceStart = /[.!?]["»)\]]*$/.test(token);
  }
  return count;
}

export function analyseAnswer(answer: string, challenge: Challenge) {
  const text = answer.replace(/\s+/g, " ").trim();
  const n = norm(text);
  const w = words(text);
  const count = w.length;
  const sentences = text.split(/[.!?¿?]+/).map((s) => s.trim()).filter(Boolean);
  const avgSentence = sentences.length ? count / sentences.length : count;
  const unique = new Set(w).size;
  const lexical = count ? unique / count : 0;
  const numbers = (text.match(/\b\d{1,4}(?:[.,]\d+)?\b/g) ?? []).length;
  const properNames = countProperNames(text);
  const reasons = (n.match(REASON) ?? []).length;
  const evidenceWords = (n.match(EVIDENCE_WORDS) ?? []).length;
  const objections = (n.match(OBJECTION) ?? []).length;
  const hedges = (n.match(HEDGE_EMPTY) ?? []).length;
  const anchorsHit = challenge.anchors.filter((a) => n.includes(norm(a))).length;
  const anchorRatio = challenge.anchors.length ? anchorsHit / challenge.anchors.length : 0;
  const hasThesis = THESIS.test(n.slice(0, 400)) || THESIS.test(n);
  // Parroting: how much of the answer is lifted from the provocation.
  const provWords = new Set(words(challenge.provocation + " " + challenge.context));
  const lifted = count ? w.filter((x) => x.length > 4 && provWords.has(x)).length / count : 0;
  return { count, sentences: sentences.length, avgSentence, lexical, numbers, properNames, reasons, evidenceWords, objections, hedges, anchorsHit, anchorRatio, hasThesis, lifted };
}

export type LocalEvaluation = { scores: RubricScores; notes: Record<RubricKey, string>; evasive: boolean };

/** Deterministic structural evaluation. Same input, same scores. */
export function evaluateLocally(answer: string, challenge: Challenge, opts: { revised?: boolean } = {}): LocalEvaluation {
  const a = analyseAnswer(answer, challenge);
  const short = a.count < 25;
  const evasive = a.count < 8 || (a.hedges >= 2 && a.reasons === 0) || a.lifted > 0.6;

  const lengthFactor = clamp(a.count / 90, 0, 1); // 90+ words reads as developed
  const thesis = clamp((a.hasThesis ? 3 : 1) + (a.anchorRatio > 0.2 ? 1 : 0) + (a.count >= 30 ? 0.5 : 0) + (a.reasons > 0 ? 0.5 : 0) - (short ? 1 : 0));
  const coherence = clamp(0.6 + Math.min(a.reasons, 4) * 0.8 + lengthFactor * 1.2 + (a.sentences >= 3 ? 0.6 : 0) - (a.hedges > 1 ? 1 : 0));
  const evidence = clamp(0.3 + Math.min(a.evidenceWords, 3) * 0.7 + Math.min(a.numbers, 3) * 0.55 + Math.min(a.properNames, 3) * 0.3 + a.anchorRatio * 1.5);
  const criticalThinking = clamp(0.5 + a.anchorRatio * 2.6 + Math.min(a.reasons, 3) * 0.35 + (a.objections > 0 ? 0.7 : 0) + lengthFactor * 0.6 - a.lifted * 2);
  const counterargument = clamp(0.2 + Math.min(a.objections, 3) * 1.3 + (opts.revised ? 0.6 : 0) + (a.reasons > 1 && a.objections > 0 ? 0.5 : 0));
  const clarity = clamp(
    2.6 +
      (a.avgSentence >= 8 && a.avgSentence <= 28 ? 1.1 : -0.4) +
      (a.lexical > 0.55 ? 0.7 : a.lexical > 0.4 ? 0.3 : -0.4) +
      (a.sentences >= 2 ? 0.4 : -0.6) -
      (short ? 1.2 : 0),
  );

  const scores: RubricScores = {
    thesis: round1(thesis),
    coherence: round1(coherence),
    evidence: round1(evidence),
    criticalThinking: round1(criticalThinking),
    counterargument: round1(counterargument),
    clarity: round1(clarity),
  };
  if (evasive) for (const key of RUBRIC_KEYS) scores[key] = round1(Math.min(scores[key], 1.5));

  const notes: Record<RubricKey, string> = {
    thesis: a.hasThesis ? "Tu postura se deja ver." : "No dijiste con claridad qué defiendes. Empieza por la tesis.",
    coherence: a.reasons >= 2 ? "Encadenas razones con sus conectores." : "Faltan conectores que unan tus razones: ¿qué se sigue de qué?",
    evidence: a.numbers + a.evidenceWords >= 2 ? "Hay datos o ejemplos concretos." : "No hay ningún dato, caso o fuente que sostenga lo que afirmas.",
    criticalThinking: a.anchorRatio >= 0.3 ? "Tocas conceptos centrales del problema." : "Rozas el tema sin entrar en los conceptos clave.",
    counterargument: a.objections > 0 ? "Reconoces la objeción contraria." : "No respondiste a la mejor objeción. Un argumento que no se pone a prueba no se sostiene.",
    clarity: a.avgSentence > 32 ? "Tus frases son demasiado largas; parte las ideas." : short ? "Es demasiado breve para evaluarla." : "Se entiende bien lo que dices.",
  };
  return { scores, notes, evasive };
}

/** 0..1 weighted average of a rubric. */
export function weightedRatio(scores: RubricScores): number {
  return RUBRIC_KEYS.reduce((sum, key) => sum + (scores[key] / 5) * RUBRIC_WEIGHT[key], 0);
}

export function pointsFor(scores: RubricScores, maxPoints = POINTS_PER_CHALLENGE): number {
  return Math.round(weightedRatio(scores) * maxPoints);
}

export function extremes(scores: RubricScores): { weakest: RubricKey; strongest: RubricKey } {
  let weakest: RubricKey = "thesis";
  let strongest: RubricKey = "thesis";
  for (const key of RUBRIC_KEYS) {
    if (scores[key] < scores[weakest]) weakest = key;
    if (scores[key] > scores[strongest]) strongest = key;
  }
  return { weakest, strongest };
}

/** The final scores combine the first and the revised answer: improving counts, but a strong first answer is not punished. */
export function combineAttempts(first: RubricScores, second?: RubricScores): RubricScores {
  if (!second) return first;
  const out = {} as RubricScores;
  for (const key of RUBRIC_KEYS) {
    const best = Math.max(first[key], second[key]);
    const mean = (first[key] + second[key]) / 2;
    out[key] = round1(best * 0.65 + mean * 0.35);
  }
  return out;
}

export function whyItHeld(scores: RubricScores, notes?: Partial<Record<RubricKey, string>>): string {
  const { weakest, strongest } = extremes(scores);
  const strong = notes?.[strongest] ?? "";
  const weak = notes?.[weakest] ?? "";
  return `Lo más sólido: ${RUBRIC_LABEL[strongest].toLowerCase()} (${scores[strongest]}/5). ${strong} Lo más débil: ${RUBRIC_LABEL[weakest].toLowerCase()} (${scores[weakest]}/5). ${weak}`.replace(/\s+/g, " ").trim();
}

export type Verdict = NonNullable<ChallengeRecord["verdict"]> & { points: number; grudgeDelta: number };

export function buildVerdict(input: {
  first: RubricScores;
  second?: RubricScores;
  notes?: Partial<Record<RubricKey, string>>;
  grudges: number;
  evasive?: boolean;
  maxPoints?: number;
}): Verdict {
  const scores = combineAttempts(input.first, input.second);
  const ratio = weightedRatio(scores);
  const { weakest, strongest } = extremes(scores);
  const emotion: NemesisEmotion = emotionForVerdict({ ratio, grudges: input.grudges, evasive: input.evasive });
  const grudgeDelta = ratio < 0.4 || input.evasive ? 1 : ratio >= 0.75 ? -1 : 0;
  return {
    scores,
    summary: whyItHeld(scores, input.notes),
    weakest,
    strongest,
    emotion,
    points: pointsFor(scores, input.maxPoints),
    grudgeDelta,
  };
}

/** Closing line of Nemesis for a verdict, in his voice and according to how it went. Never an attack on the person. */
export function verdictLine(ratio: number, emotion: NemesisEmotion): string {
  if (ratio >= 0.82) return "Esto sí fue un argumento. Me incomoda admitirlo, pero me hiciste dudar. Eso casi nunca ocurre.";
  if (ratio >= 0.6) return "Aceptable. Defiendes una idea y la sostienes. Todavía te falta rigor donde más pesa, pero no te rendiste.";
  if (emotion === "sad") return "Esperaba más. No de ti: de mí. Quizás exigí demasiado. Inténtalo de nuevo con una razón y un dato.";
  return "No me convenció. Tu argumento se cae donde más lo necesitaba firme. Corrige eso y vuelve a presentármelo.";
}
