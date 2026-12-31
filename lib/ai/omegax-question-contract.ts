import { validateOmegaXFormalQuestion, type OmegaXFormalQuestion, type OmegaXOptionLetter, type OmegaXWriteStyle } from "./omegax-stream-protocol";

/**
 * A SABER 11 QUESTION IS SHOWN WHOLE OR NOT AT ALL. It is checked with the notes still in the queue, before the first word is
 * written on the board. What is missing is asked of the model again (twice at most), and never patched up here. Pure, tested.
 */
export type QuestionNote = { text: string; style: OmegaXWriteStyle; q?: string };
export type QuestionGap = "id" | "context" | "stem" | "options" | "answer" | "repeated-options" | "why" | "disputed-key" | "not-taught";
export type FullQuestion = OmegaXFormalQuestion & { concept: string; difficulty: "literal" | "inferencial" | "crítica" };
export type QuestionCheck = { ok: true; question: OmegaXFormalQuestion } | { ok: false; missing: QuestionGap[]; partial?: { id: string; context: string; stem: string; options: Record<OmegaXOptionLetter, string> } };

export const MAX_QUESTION_TRIES = 2;
const wordsOf = (text: string) => text.split(/\s+/).filter(Boolean).length;
const plain = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9ñ+\-*/=.,%]+/g, " ").trim();

/** `shared` = the reading text already on the board: several questions may be asked about one text that is written once. */
export function checkQuestion(input: { q: string; notes: readonly QuestionNote[]; answer?: OmegaXOptionLetter; skill?: string; why?: string; shared?: string; stemOnly?: boolean }): QuestionCheck {
  const own = input.notes.map((note) => ({ ...note, q: input.q }));
  const ask = { a: "ask" as const, text: "-", kind: "icfes" as const, q: input.q, ...(input.answer ? { answer: input.answer } : {}), ...(input.skill ? { skill: input.skill } : {}), ...(input.why ? { why: input.why } : {}) };
  let check = validateOmegaXFormalQuestion(ask, own, { allowStemOnly: input.stemOnly });
  if (!check.ok && check.missing.includes("context") && input.shared && wordsOf(input.shared) >= 15) {
    check = validateOmegaXFormalQuestion(ask, [{ text: input.shared, style: "quote", q: input.q }, ...own], { allowStemOnly: input.stemOnly });
  }
  const options = check.ok ? check.question.options : check.partial?.options;
  if (options && new Set(Object.values(options).map(plain)).size < 4) return { ok: false, missing: ["repeated-options"] };
  if (check.ok) return check;
  return { ok: false, missing: check.missing, ...(check.partial ? { partial: check.partial } : {}) };
}

/** Difficulty and concept travel with the question so the answer can be recorded against them. */
export function completeQuestion(question: OmegaXFormalQuestion, concept: string): FullQuestion {
  const stem = plain(question.stem);
  const difficulty = /\b(?:valid[oa]|supuesto|critica|cuestiona|debilita|fortalece|postura|evalua|intencion|contradic\w*)\b/.test(stem) ? "crítica"
    : /\b(?:segun el texto|menciona|afirma que|cual es el nombre|cuando|donde|que dato)\b/.test(stem) ? "literal" : "inferencial";
  return { ...question, concept, difficulty };
}

const NAMES: Record<QuestionGap, string> = { id: "su identificador «q»", context: "el texto de contexto (40 a 90 palabras)", stem: "el enunciado", options: "las cuatro opciones A–D en una nota «list»", answer: "la clave («answer»)", "repeated-options": "cuatro opciones distintas entre sí", why: "la justificación («why»)", "disputed-key": "una clave segura (al resolverla aparte salió otra letra: hazla con una sola respuesta defendible)", "not-taught": "relación con lo enseñado (evalúa SOLO conceptos explicados en esta clase)" };
const COMMON = new Set("texto según segun situacion situación afirmacion afirmación opcion opción correcta anterior información informacion siguiente puede deben porque cuando entre sobre desde hasta donde estos estas".split(" "));
const stems = (text: string) => new Set((plain(text).match(/[a-zñ]{5,}/g) ?? []).filter((word) => !COMMON.has(word)).map((word) => word.slice(0, 6)));
/** Whether the question can be answered with what was taught: the idea it asks about (statement and right answer) appears in the class. */
export function coveredByClass(question: Pick<OmegaXFormalQuestion, "stem" | "options" | "answer" | "why">, taught: string): boolean {
  const said = stems(taught), asked = [...stems(question.stem + " " + question.options[question.answer] + " " + (question.why ?? ""))];
  const known = asked.filter((word) => said.has(word)).length;
  return known >= 3 || (asked.length > 0 && known / asked.length >= 0.4);
}

/** What the next block is told, so the question comes back complete. */
export const questionRedoDirective = (missing: readonly QuestionGap[]): string =>
  "PREGUNTA SABER 11 RETENIDA: la última no se mostró porque llegó sin " + missing.map((gap) => NAMES[gap]).join(", ") + ". Escríbela otra vez COMPLETA en este bloque, todo con el mismo «q»: contexto, enunciado, opciones A–D y el «ask» con «answer», «why» y «skill». No menciones que hubo un problema.";
