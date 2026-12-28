/**
 * Board density (Mayer's coherence and redundancy principles): the voice
 * carries the explanation and the board keeps the gist, so a long note in
 * prose is cut to its first complete sentence. Never touched: questions of
 * Saber 11 (their context text must stay whole), formulas, lists, quotes,
 * warnings and anything with numbers/symbols a student has to read exactly.
 *
 * Pure and deterministic; `densityStats` measures a set of notes so tests and
 * the class telemetry can compare versions of the same class.
 */
export const BOARD_NOTE_MAX_WORDS = 22;
const CONDENSABLE = new Set(["text", "key", "blue", "green", "trick"]);

const markup = (value: string) => value.replace(/\[(?:rojo|azul|verde|morado|naranja):([^\]]*)\]/g, "$1");
export const countWords = (value: string): number => markup(value).trim().split(/\s+/).filter(Boolean).length;

/** Splits after . ! ? … followed by space, never inside an ink bracket. */
function sentences(value: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < value.length; i += 1) {
    const char = value[i];
    if (char === "[") depth += 1;
    else if (char === "]") depth = Math.max(0, depth - 1);
    else if (depth === 0 && /[.!?…]/.test(char) && /\s/.test(value[i + 1] ?? "") && !/\d$/.test(value.slice(Math.max(0, i - 1), i))) {
      out.push(value.slice(start, i + 1).trim());
      start = i + 1;
    }
  }
  const rest = value.slice(start).trim();
  if (rest) out.push(rest);
  return out;
}

/** The note as the board shows it: the first sentence when the note is long and has several. */
export function condenseBoardNote(value: string, style: string, partOfQuestion = false): string {
  if (partOfQuestion || !CONDENSABLE.has(style)) return value;
  if (countWords(value) <= BOARD_NOTE_MAX_WORDS) return value;
  if (/[=<>≤≥±√∑∫]|\d+[.,]?\d*\s?(?:%|m\/s|kg|N|J|mol|g\b)/.test(value)) return value;
  const parts = sentences(value);
  if (parts.length < 2) return value;
  const first = parts[0];
  const words = countWords(first);
  return words >= 4 && words <= BOARD_NOTE_MAX_WORDS ? first : value;
}

export type DensityStats = { notes: number; words: number; wordsPerNote: number; visuals: number; textToVisual: number; coloredNotes: number };
/** Notes and visuals of a block of actions, to compare versions of the same class. */
export function densityStats(actions: ReadonlyArray<{ a: string; text?: string; style?: string }>, coloredStyles: readonly string[] = ["heading", "key", "blue", "green", "trick", "warn"]): DensityStats {
  const writes = actions.filter((action) => action.a === "write");
  const words = writes.reduce((total, action) => total + countWords(action.text ?? ""), 0);
  const visuals = actions.filter((action) => ["image", "sketch", "diagram", "plot", "incline", "map", "chart", "science", "table"].includes(action.a)).length;
  return {
    notes: writes.length, words, wordsPerNote: writes.length ? Math.round((words / writes.length) * 10) / 10 : 0, visuals,
    textToVisual: visuals ? Math.round((words / visuals) * 10) / 10 : words, coloredNotes: writes.filter((action) => coloredStyles.includes(action.style ?? "text")).length,
  };
}
