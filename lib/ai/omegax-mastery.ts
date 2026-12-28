import type { Evidence, PedagogyPhase, PedagogyState } from "@/lib/ai/omegax-pedagogy";

/**
 * The mastery ladder (six levels) and the record of mistakes PER CONCEPT, kept between classes.
 * Stored in the browser per account; the class also keeps it in the account (api/orby/class-state) once its table exists.
 * Levels move on what the student did, never on what the tutor explained.
 */
export const LADDER = [
  "todavía sin evidencia",
  "reconoce el concepto",
  "lo explica con sus palabras",
  "resuelve un ejemplo guiado",
  "resuelve un ejercicio independiente",
  "lo aplica en otro contexto",
  "resuelve una pregunta Saber 11 y la justifica",
] as const;
export type ConceptRecord = { subject: string; concept: string; level: number; right: number; wrong: number; errors: Array<{ skill: string; day: number }>; seen: number; due: number };
export type MasteryBook = Record<string, ConceptRecord>;
const DAY = 86_400_000;
/** Days until the next review at each level: spaced practice. */
export const REVIEW_DAYS = [0, 1, 1, 2, 4, 7, 14] as const;
export const dayOf = (ms: number) => Math.floor(ms / DAY);
const clean = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9ñ]+/g, " ").trim().slice(0, 60);
export const conceptKey = (subject: string, concept: string) => clean(subject) + "|" + clean(concept);

/** The level an answer can prove, by the phase it was given in. A guided success never proves independence. */
function provenLevel(phase: PedagogyPhase, evidence: Evidence, justified: boolean): number {
  if (evidence.kind === "selfExplain") return evidence.quality >= 0.55 ? 2 : 0;
  if (evidence.kind !== "answer" || !evidence.correct) return 0;
  if (phase === "icfes") return justified ? 6 : 5;
  if (phase === "recuperacion") return 4;
  if (phase === "repaso") return 4;
  if (phase === "guiada") return 3;
  return 1;
}

export function recordEvidence(book: MasteryBook, input: { subject: string; concept: string; phase: PedagogyPhase; evidence: Evidence; skill?: string; justified?: boolean; now: number }): MasteryBook {
  const { evidence } = input;
  if (!input.concept || (evidence.kind !== "answer" && evidence.kind !== "selfExplain" && evidence.kind !== "confusion")) return book;
  const key = conceptKey(input.subject, input.concept);
  const today = dayOf(input.now);
  const old = book[key] ?? { subject: input.subject, concept: input.concept.slice(0, 80), level: 0, right: 0, wrong: 0, errors: [], seen: today, due: today };
  const failed = (evidence.kind === "answer" && !evidence.correct) || evidence.kind === "confusion";
  const proven = provenLevel(input.phase, evidence, Boolean(input.justified));
  // One level at a time: a single lucky answer does not skip the ladder; a mistake steps down one.
  const level = failed ? Math.max(0, old.level - 1) : proven > old.level ? old.level + 1 : old.level;
  const next: ConceptRecord = {
    ...old, level, seen: today,
    right: old.right + (evidence.kind === "answer" && evidence.correct ? 1 : 0),
    wrong: old.wrong + (failed ? 1 : 0),
    errors: failed ? [...old.errors, { skill: (input.skill || (evidence.kind === "confusion" ? "no entendió la explicación" : "respuesta incorrecta")).slice(0, 80), day: today }].slice(-6) : old.errors,
    due: today + (failed ? 1 : REVIEW_DAYS[level]),
  };
  const entries = Object.entries({ ...book, [key]: next });
  // Bounded: the least recently seen concepts leave first.
  return entries.length <= 300 ? Object.fromEntries(entries) : Object.fromEntries(entries.sort((a, b) => b[1].seen - a[1].seen).slice(0, 300));
}

/** Concepts to bring back today in this subject: due ones, weakest first. */
export function dueReviews(book: MasteryBook, subject: string, now: number, except = ""): ConceptRecord[] {
  const today = dayOf(now);
  return Object.values(book).filter((r) => r.subject === subject && clean(r.concept) !== clean(except) && r.due <= today && r.right + r.wrong > 0).sort((a, b) => a.level - b.level || a.due - b.due);
}

/** What earlier classes proved enters the pedagogical machine, so a known concept is not taught from zero. */
export function seedPedagogy(state: PedagogyState, book: MasteryBook, subject: string, concept: string): PedagogyState {
  if (!concept || state.mastery[concept]) return state;
  const known = book[conceptKey(subject, concept)];
  return known && known.level > 0 ? { ...state, mastery: { ...state.mastery, [concept]: { score: known.level / 6, attempts: known.right + known.wrong, lastSeen: state.block } } } : state;
}

const STORE = "omegax:mastery:v1";
/** Two students on one computer never share a book. The book saved before accounts were separated goes to the first who opens a class. */
const storeOf = (owner: string) => (owner && owner !== "local" ? STORE + ":" + owner : STORE);
export function loadMastery(owner = ""): MasteryBook {
  try {
    const own = storeOf(owner);
    if (own !== STORE && window.localStorage.getItem(own) === null) {
      const before = window.localStorage.getItem(STORE);
      if (before !== null) { window.localStorage.setItem(own, before); window.localStorage.removeItem(STORE); }
    }
    const raw = JSON.parse(window.localStorage.getItem(own) ?? "{}") as unknown;
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
    return Object.fromEntries(Object.entries(raw as Record<string, ConceptRecord>).filter(([, r]) => r && typeof r.concept === "string" && typeof r.subject === "string" && Number.isFinite(r.level) && Number.isFinite(r.due) && Array.isArray(r.errors)));
  } catch { return {}; }
}
export function saveMastery(book: MasteryBook, owner = ""): void {
  try { window.localStorage.setItem(storeOf(owner), JSON.stringify(book)); } catch { /* private mode or full storage: the class goes on */ }
}
