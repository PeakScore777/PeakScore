/**
 * Repeated-line detection for the class voice, across blocks (not only
 * inside one block). The previous filter needed six long words and 92 %
 * overlap, so short repeats ("¿Listo? Vamos.") and light paraphrases got
 * through. This one compares normalized CONTENT words (accents, punctuation,
 * fillers and plural endings removed) and asks: does the new line add
 * anything? A line that adds two or more new content words is a legitimate
 * continuation and is kept; one that only says again what was said is a repeat.
 */

const STOPWORDS = new Set((
  "a al algo ante asi aun bajo bien cada como con contra cual de del desde donde dos el ella ellas ellos en entonces era eres es esa ese eso esta este esto estos estas fue ha hay la las le les lo los mas me mi mientras muy nada ni no nos o otra otro para pero poco por porque pues que quien se sea si sin sobre solo son su sus tambien te tiene tienen todo tu tus un una uno unos unas usted y ya yo " +
  "fueron fuimos eran estaba estaban estan son ser sido hubo habia " +
  "ahora aqui alla oye mira miren bueno vale listo listos vamos claro okay ok eh ah oh pues super genial perfecto exacto"
).split(" "));

export function normalizeLine(value: string): string {
  return value.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9ñ ]/g, " ").replace(/\s+/g, " ").trim();
}

/** Light Spanish stem: plural, gender and common verb endings never make a line "new". */
function stem(word: string): string {
  let value = word;
  if (value.length > 3 && value.endsWith("s")) value = value.slice(0, -1);
  if (value.length > 4) value = value.replace(/(aron|ieron|aban|aba|ando|iendo|ado|ido|ada|ida|ar|er|ir|o|a|e)$/, "");
  return value;
}

export function contentWords(value: string): string[] {
  return normalizeLine(value).split(" ").filter((word) => word && !STOPWORDS.has(word)).map(stem);
}

/**
 * Whether `next` repeats something in `history` (oldest first).
 * - exact normalized match anywhere in the window → repeat;
 * - short lines (fewer than 3 content words) are only compared with the last
 *   few lines, where saying them again really sounds like a loop;
 * - otherwise a repeat is a line whose content words are (almost) all already
 *   in one earlier line and that adds at most one new content word.
 */
export function isRepeatedLine(history: readonly string[], next: string, options: { window?: number; shortWindow?: number } = {}): boolean {
  const window = history.slice(-(options.window ?? 40));
  const normalized = normalizeLine(next);
  if (!normalized) return false;
  if (window.some((line) => normalizeLine(line) === normalized)) return true;
  const words = contentWords(next);
  const unique = new Set(words);
  if (unique.size < 3) {
    const recent = window.slice(-(options.shortWindow ?? 4));
    return unique.size > 0 && recent.some((line) => {
      const previous = new Set(contentWords(line));
      return previous.size > 0 && previous.size <= unique.size + 1 && [...unique].every((word) => previous.has(word));
    });
  }
  return window.some((line) => {
    const previous = new Set(contentWords(line));
    if (previous.size < 3) return false;
    let shared = 0;
    for (const word of unique) if (previous.has(word)) shared += 1;
    const novel = unique.size - shared;
    // A date or a figure that was not said before is a fact, however similar the rest of the sentence is.
    if ([...unique].some((word) => /\d/.test(word) && !previous.has(word))) return false;
    return novel <= 1 && shared / unique.size >= 0.8;
  });
}

export type BoardNote = { text: string; style: string; concept?: string };

/**
 * Conceptual repetition. Two warnings can share almost no words and still
 * teach the same distinction ("confundir el detonante coyuntural con las
 * causas estructurales" / "creer que el detonante creó el problema y no que
 * solo lo liberó"). Each warning is reduced to the set of IDEAS it contrasts,
 * from a small table of the distinctions Saber 11 keeps testing. Two warnings
 * that contrast the same two or more ideas are the same warning.
 * Explanations ("text", "key"…) are never judged this way: only warnings and
 * tips, which are meant to be one per confusion.
 */
const CONCEPT_CLASSES: ReadonlyArray<[string, RegExp]> = [
  ["trigger", /\b(detonant\w*|chispa\w*|gatillo\w*|coyuntur\w*|inmediat\w*|desencaden\w*|liber[oóa]\w*|disparad\w*)\b/],
  ["structural", /\b(estructural\w*|profund\w*|de fondo|acumulad\w*|largo plazo|problema\w*|tensi[oó]n\w*|ra[ií]z|ra[ií]ces)\b/],
  ["cause", /\b(causa\w*|origen\w*|provoc\w*)\b/],
  ["effect", /\b(consecuencia\w*|efecto\w*|resultado\w*)\b/],
  ["correlation", /\b(correlaci[oó]n\w*|coincid\w*|al mismo tiempo)\b/],
  ["opinion", /\b(opini[oó]n\w*|juicio\w* de valor|valoraci[oó]n\w*)\b/],
  ["fact", /\b(hecho\w* verificable\w*|dato\w*|evidencia\w*)\b/],
  ["mitosis", /\bmitosis\b/],
  ["meiosis", /\bmeiosis\b/],
  ["mass", /\bmasa\b/],
  ["weight", /\bpeso\b/],
  ["speed", /\b(rapidez|velocidad)\b/],
  ["acceleration", /\baceleraci[oó]n\b/],
];

export function conceptSignature(text: string): string[] {
  const value = text.toLowerCase();
  return CONCEPT_CLASSES.filter(([, pattern]) => pattern.test(value)).map(([key]) => key).sort();
}

function sameConcept(previous: BoardNote, next: BoardNote): boolean {
  if (previous.concept && next.concept) return previous.concept === next.concept;
  const before = conceptSignature(previous.text);
  const after = conceptSignature(next.text);
  // A cause/effect pair alone is too common to mean "same warning".
  const specific = after.filter((key) => key !== "cause" && key !== "effect");
  return specific.length >= 1 && after.length >= 2 && after.every((key) => before.includes(key));
}

function sameContent(previous: string, next: string, maxNovel: number, minShared: number): boolean {
  if (normalizeLine(previous) === normalizeLine(next)) return true;
  const before = new Set(contentWords(previous));
  const after = new Set(contentWords(next));
  if (after.size < 2 || before.size < 2) return false;
  let shared = 0;
  for (const word of after) if (before.has(word)) shared += 1;
  return after.size - shared <= maxNovel && shared / after.size >= minShared;
}

/**
 * Whether a note about to be written on the board repeats one already
 * written in this class (any id). It compares PURPOSE as well as words:
 * - a warning or a tip is compared with earlier warnings/tips and dropped
 *   when it says the same thing in slightly different words;
 * - a definition or explanation is dropped only when it is the same text or
 *   a near-copy, and never while correcting a student's answer (re-stating
 *   it is then the point);
 * - formulas may be written again (they are reused in exercises);
 * - a question's notes are dropped only when the very same question was
 *   already fully on the board, except during a correction.
 */
export function isRepeatedNote(history: readonly BoardNote[], next: BoardNote & { correcting?: boolean; question?: boolean }): boolean {
  if (next.style === "formula") return false;
  const recent = history.slice(-60);
  if (next.style === "warn" || next.style === "trick") {
    return recent.some((note) => (note.style === "warn" || note.style === "trick")
      && (sameContent(note.text, next.text, 1, 0.7) || (note.style === next.style && sameConcept(note, next))));
  }
  if (next.correcting) return false;
  if (next.question) return recent.some((note) => normalizeLine(note.text) === normalizeLine(next.text) && normalizeLine(next.text).length > 24);
  if (next.style === "heading") return recent.some((note) => note.style === "heading" && normalizeLine(note.text) === normalizeLine(next.text));
  return recent.some((note) => note.style !== "warn" && note.style !== "trick" && sameContent(note.text, next.text, 0, 0.9));
}


/**
 * Whether what the microphone heard is the teacher's own voice coming back
 * from the speakers (not the student). Only while she is audible: when she
 * is quiet, words that match the lesson are the student's own answer. An
 * answer that names an option ("la B", "C porque…") is never an echo, even
 * when the student reads the option the teacher just read.
 */
export function isTeacherEchoHeard(heard: string, teacherLines: readonly string[], teacherAudible: boolean, normalize: (value: string) => string): boolean {
  if (!teacherAudible) return false;
  const value = normalize(heard);
  if (/(^| )(la |el |opcion |letra |respuesta )?[abcd]( |$)/.test(" " + value + " ") && value.split(" ").length <= 12) return false;
  const words = value.split(" ").filter((word) => word.length > 2);
  if (!words.length) return true;
  const teacher = new Set(normalize(teacherLines.join(" ")).split(" "));
  const shared = words.filter((word) => teacher.has(word)).length;
  return shared / words.length >= 0.7;
}
