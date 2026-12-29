/**
 * Evaluation of an argued answer.
 *
 * The local evaluator is deliberately honest about what it is: it checks which
 * of the planted flaws the answer points at and the STRUCTURE of the argument
 * (conclusion, reasons, checkable specifics, objections, limits of what is
 * known). It scores how the student reasons, never which side they take. It cannot judge whether the facts are true; the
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
  type Trap,
} from "./types";
import { POINTS_PER_CHALLENGE } from "./challenges";

export const RUBRIC_LABEL: Record<RubricKey, string> = {
  thesis: "Conclusión",
  coherence: "Validez lógica",
  evidence: "Evidencia",
  criticalThinking: "Trampas y sesgos",
  counterargument: "Contraargumentación",
  uncertainty: "Incertidumbre",
  clarity: "Claridad",
};

/** Weights of the rubric on the final score; they add up to 1. */
export const RUBRIC_WEIGHT: Record<RubricKey, number> = {
  thesis: 0.13,
  coherence: 0.17,
  evidence: 0.17,
  criticalThinking: 0.25,
  counterargument: 0.13,
  uncertainty: 0.09,
  clarity: 0.06,
};

const clamp = (v: number, lo = 0, hi = 5) => Math.max(lo, Math.min(hi, v));
const round1 = (v: number) => Math.round(v * 10) / 10;

const norm = (text: string) =>
  text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

const words = (text: string) => text.toLowerCase().match(/[a-záéíóúüñ0-9]+/g) ?? [];

const THESIS = /\b(creo que|defiendo|sostengo|mi postura|mi tesis|afirmo|considero que|argumento que|pienso que|mi posicion|no deberia|deberia|no se puede|es insuficiente|es inaceptable|rechazo|acepto|(yo )?(si |no )?(lo |la |le |los |las )?[a-z]{2,}(aria|eria|iria)|ordeno|voto|cierro|no cierro)\b/;
const REASON = /\b(porque|ya que|puesto que|debido a|dado que|por eso|por lo tanto|en consecuencia|asi que|de modo que|lo que implica|esto significa)\b/g;
const EVIDENCE_WORDS = /\b(por ejemplo|segun|estudio|datos?|cifras?|ley|articulo|constitucion|historia|caso|investigacion|informe|fuente|medicion|experimento|ejemplo|registro|encuesta|estadistica)\b/g;
const OBJECTION = /\b(aunque|sin embargo|no obstante|se podria objetar|alguien dira|el argumento contrario|la objecion|por otro lado|es cierto que|reconozco que|a pesar de|pero)\b/g;
const HEDGE_EMPTY = /\b(no se|depende|cada quien|todo es relativo|es subjetivo|no tengo opinion)\b/g;

/** Knowing where your own knowledge ends. It is not the same as dodging the question. */
const LIMITS = /\b(probablemente|es probable|es posible|podria|quizas?|tal vez|faltaria|falta saber|no sabemos|no se sabe|con la informacion|con los datos|habria que|haria falta|estimacion|margen|no demuestra|no prueba|no es seguro|incertidumbre|suponiendo|si se confirma|cambiaria de opinion|pediria)\b/g;
/** If/then reasoning: a conclusion that hangs from a condition. */
const CONDITIONAL = /\b(si|cuando) [^.?!]{6,120},? [^.?!]{0,20}\b(entonces|habria|seria|tendria|debe|deberia|no se|se|hay|quien|que)\b/g;

/** "a+b": every group must be present. */
function trapSeen(text: string, patterns: string[]): boolean {
  return patterns.some((p) => p.split("+").every((part) => text.includes(part.trim())));
}

/** Which flaws of the provocation this answer points at. */
export function trapsSeen(answer: string, challenge: Challenge): { seen: Trap[]; missed: Trap[] } {
  const text = norm(answer).replace(/\s+/g, " ");
  const seen: Trap[] = [];
  const missed: Trap[] = [];
  for (const trap of challenge.traps) (trapSeen(text, trap.seen) ? seen : missed).push(trap);
  return { seen, missed };
}

/** The sentence that carries the student's position, in their own words. */
export function extractThesis(answer: string): string {
  const list = answer.replace(/\s+/g, " ").trim().split(/(?:[.!?]+)\s+/).map((x) => x.replace(/[.!?]+$/, "").trim()).filter((x) => x.length > 12);
  if (!list.length) return answer.trim().slice(0, 160);
  const best = list.map((x, i) => ({ x, v: (THESIS.test(norm(x)) ? 3 : 0) + (/\b(porque|ya que)\b/.test(norm(x)) ? 1 : 0) - i * 0.4 })).sort((a, b) => b.v - a.v)[0].x;
  return best.length > 170 ? `${best.slice(0, 167).replace(/\s+\S*$/, "")}…` : best;
}

/** The counterargument for this answer: it goes for the first flaw the student did not see. */
export function counterFor(answer: string, challenge: Challenge): { counter: string; trapId: string | null } {
  const { missed } = trapsSeen(answer, challenge);
  return missed.length ? { counter: missed[0].counter, trapId: missed[0].id } : { counter: challenge.fallbackCounter, trapId: null };
}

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
  const { seen, missed } = trapsSeen(text, challenge);
  const limits = (n.match(LIMITS) ?? []).length;
  const conditionals = (n.match(CONDITIONAL) ?? []).length;
  return { seen, missed, limits, conditionals, count, sentences: sentences.length, avgSentence, lexical, numbers, properNames, reasons, evidenceWords, objections, hedges, anchorsHit, anchorRatio, hasThesis, lifted };
}

export type LocalEvaluation = { scores: RubricScores; notes: Record<RubricKey, string>; evasive: boolean };

/** Deterministic structural evaluation. Same input, same scores. */
export function evaluateLocally(answer: string, challenge: Challenge, opts: { revised?: boolean } = {}): LocalEvaluation {
  const a = analyseAnswer(answer, challenge);
  const short = a.count < 25;
  const evasive = a.count < 8 || (a.hedges >= 2 && a.reasons === 0) || a.lifted > 0.6;

  const lengthFactor = clamp(a.count / 90, 0, 1); // 90+ words reads as developed
  const trapRatio = challenge.traps.length ? a.seen.length / challenge.traps.length : 0;
  // an answer that touches neither the flaws nor the subject is about something else, however well written
  const offTopic = a.seen.length === 0 && a.anchorRatio < 0.15;
  const cap = offTopic ? 1.6 : 5;
  const thesis = clamp((a.hasThesis ? 3 : 1.2) + (a.reasons > 0 ? 1 : 0) + (a.count >= 30 ? 0.6 : 0) + (trapRatio > 0 ? 0.4 : 0) - (short ? 1 : 0), 0, cap);
  const coherence = clamp(0.5 + Math.min(a.reasons, 4) * 0.7 + Math.min(a.conditionals, 2) * 0.5 + lengthFactor * 0.9 + (a.sentences >= 3 ? 0.5 : 0) - (a.hedges > 1 ? 1 : 0), 0, cap);
  const evidence = clamp(0.3 + Math.min(a.evidenceWords, 3) * 0.7 + Math.min(a.numbers, 3) * 0.6 + Math.min(a.properNames, 3) * 0.3 + a.anchorRatio * 1.1, 0, cap);
  const criticalThinking = clamp(0.4 + trapRatio * 4.2 + (a.reasons > 0 ? 0.4 : 0) - a.lifted * 1.5, 0, cap);
  const counterargument = clamp(0.2 + Math.min(a.objections, 3) * 1.2 + (opts.revised && a.seen.length > 0 ? 0.8 : 0) + (a.reasons > 1 && a.objections > 0 ? 0.6 : 0), 0, cap);
  const uncertainty = clamp(0.8 + Math.min(a.limits, 3) * 1.4 + (a.objections > 0 ? 0.3 : 0), 0, cap);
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
    uncertainty: round1(uncertainty),
    clarity: round1(clarity),
  };
  if (evasive) for (const key of RUBRIC_KEYS) scores[key] = round1(Math.min(scores[key], 1.5));

  const names = (list: Trap[]) => list.map((t) => t.name.charAt(0).toLowerCase() + t.name.slice(1)).join("; ");
  const notes: Record<RubricKey, string> = {
    thesis: offTopic ? "Tu respuesta habla de otra cosa: vuelve a la situación." : a.hasThesis ? "Se entiende qué defiendes." : "No queda claro qué concluyes. Dilo en una frase.",
    coherence: a.reasons >= 2 ? "Unas razones llevan a otras." : "Afirmas más de lo que justificas: ¿de qué se sigue tu conclusión?",
    evidence: a.numbers + a.evidenceWords >= 2 ? "Te apoyas en datos o casos." : "No hay un dato, un cálculo ni un caso que sostenga lo que dices.",
    criticalThinking: a.missed.length === 0 ? "Viste todas las trampas de la provocación." : a.seen.length ? `Viste: ${names(a.seen)}. Se te pasó: ${names(a.missed)}.` : `No señalaste ninguna trampa. Había ${challenge.traps.length}: ${names(a.missed)}.`,
    counterargument: a.objections > 0 ? "Te haces cargo de lo que diría la otra parte." : "No respondiste a la mejor objeción contra ti.",
    uncertainty: a.limits > 0 ? "Distingues lo que sabes de lo que supones." : "Hablas con más seguridad de la que permiten los datos. ¿Qué te falta saber?",
    clarity: a.avgSentence > 32 ? "Tus frases son demasiado largas; parte las ideas." : short ? "Es demasiado breve para evaluarla." : "Se lee bien.",
  };
  return { scores, notes, evasive };
}

/** 0..1 weighted average of a rubric. */
export function weightedRatio(scores: RubricScores): number {
  return RUBRIC_KEYS.reduce((sum, key) => sum + ((scores[key] ?? 0) / 5) * RUBRIC_WEIGHT[key], 0);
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

/** Every closing line she can say, so that the recorded voice covers them all. */
export const VERDICT_LINES = {
  strong: "Esto me obliga a pensar. No pasa a menudo, y no sé si me gusta. Punto para ti.",
  good: "Se sostiene. Hay una parte que todavía empujaría hasta que ceda, pero esta noche se sostiene.",
  weakSad: "Por un momento creí que ibas a verlo. Estuviste cerca de una pregunta mejor que tu respuesta.",
  weak: "Defendiste una conclusión y te olvidaste del camino. Mira lo que se te pasó, está todo ahí.",
  evasive: "Eso no es una respuesta. Es lo que se dice para que la pregunta se vaya.",
} as const;

/** Closing line of Nemesis for a verdict. It judges the argument, never the person, and never the side taken. */
export function verdictLine(ratio: number, emotion: NemesisEmotion, evasive = false): string {
  if (evasive) return VERDICT_LINES.evasive;
  if (ratio >= 0.72) return VERDICT_LINES.strong;
  if (ratio >= 0.5) return VERDICT_LINES.good;
  return emotion === "sad" ? VERDICT_LINES.weakSad : VERDICT_LINES.weak;
}
