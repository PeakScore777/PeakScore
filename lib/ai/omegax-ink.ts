/**
 * Board typography that Studdy uses inside a note, as pure functions (no DOM)
 * so the class engine and the tests share them.
 *
 *  - Colored words inside a sentence: "[rojo:Liberales] (Gaitán) vs.
 *    [azul:Conservadores]". The model writes the markup; the board shows the
 *    plain text with those words in ink of that color.
 *  - The label of a note in bold: "Dato clave: es una prueba de selección
 *    múltiple" → "Dato clave:" bold, the rest normal. Also per line of a list
 *    ("1. Descarte: elimina las opciones…").
 *  - The question to the student, written on the board while it is asked
 *    ("¿Qué crees que pasa en una ciudad cuando…?").
 */

import { safeOmegaXText } from "./omegax-text-guard";

export type OmegaXInkColor = "red" | "blue" | "green" | "purple" | "orange";
export type OmegaXInk = { start: number; end: number; color: OmegaXInkColor };

const INK_NAMES: Record<string, OmegaXInkColor> = {
  rojo: "red", roja: "red", red: "red",
  azul: "blue", blue: "blue",
  verde: "green", green: "green",
  morado: "purple", morada: "purple", purple: "purple",
  naranja: "orange", orange: "orange",
};

const INK_MARKUP = /\[(rojo|roja|red|azul|blue|verde|green|morado|morada|purple|naranja|orange):\s*([^\[\]\n]{1,60}?)\s*\]/gi;

/** Plain text of a note plus the colored ranges of its markup. Internal tokens were resolved first (omegax-text-guard). */
export function parseOmegaXInk(input: string): { text: string; inks: OmegaXInk[] } {
  // Last line of defence at paint time: a note that did not come through the
  // protocol (restored session, fallback board) is resolved here too.
  const raw = safeOmegaXText(input);
  const inks: OmegaXInk[] = [];
  let text = "";
  let cursor = 0;
  for (const match of raw.matchAll(INK_MARKUP)) {
    const index = match.index ?? 0;
    text += raw.slice(cursor, index);
    const words = match[2];
    const color = INK_NAMES[match[1].toLowerCase()];
    if (words.trim()) inks.push({ start: text.length, end: text.length + words.length, color });
    text += words;
    cursor = index + match[0].length;
  }
  text += raw.slice(cursor);
  // At most six colored ranges per note: the board is a notebook, not a rainbow.
  return { text, inks: inks.slice(0, 6) };
}

/** The same note without markup (for dedupe, the board summary and the voice). */
export function stripOmegaXInk(raw: string): string {
  return parseOmegaXInk(raw).text;
}

/**
 * Bold label ranges ("Dato clave:", "1. Descarte:"): one per line, at the
 * start of the line, 1 to 5 words, ending in a colon followed by a space or
 * the end of the line. Times ("10:30"), ratios and URLs are never labels.
 */
export function omegaXLabelRanges(text: string): Array<[number, number]> {
  const ranges: Array<[number, number]> = [];
  let offset = 0;
  for (const line of text.split("\n")) {
    const match = /^(\s*(?:\d{1,2}[.)]\s+|[-•·]\s+)?)([A-Za-zÁÉÍÓÚÜÑáéíóúüñ¿¡][^:\n]{0,34}?):(?=\s|$)/.exec(line);
    if (match) {
      const label = match[2];
      const words = label.trim().split(/\s+/).length;
      // A label names something; a sentence with a verb and many words is not one.
      if (words <= 5 && !/[.!?]/.test(label) && !/https?$/i.test(label)) {
        const start = offset + match[1].length;
        ranges.push([start, start + label.length + 1]);
      }
    }
    offset += line.length + 1;
  }
  return ranges;
}

/**
 * The part of a spoken question that is written on the board: from the
 * opening "¿" (the interjection before it — "Oye," "A ver," — is only said),
 * without the trailing instructions about time. Empty when the line is not a
 * clean question or is too long to write (a formal Saber 11 question has its
 * own notes and never uses this).
 */
export function omegaXQuestionForBoard(spoken: string): string {
  const clean = stripOmegaXInk(spoken).replace(/\s+/g, " ").trim();
  const open = clean.indexOf("¿");
  const close = clean.lastIndexOf("?");
  if (close < 0) return "";
  const start = open >= 0 && open < close ? open : 0;
  // Keep options spoken after the question ("¿Qué prefieres? A, un reto… o B, …").
  const tail = clean.slice(close + 1).trim();
  // Each option on its own line, as Studdy writes them ("A. Un reto de lectura.").
  const options = /^(?:A[.):]\s|a\)\s)/.test(tail) ? "\n" + tail.replace(/\s+([B-D][.):])\s+/g, "\n$1 ").replace(/\s+([b-d]\))\s+/g, "\n$1 ") : "";
  const question = (clean.slice(start, close + 1) + options).trim();
  if (question.length < 12 || question.length > 220) return "";
  // Written as a sentence: "¿qué crees…?" said after "Oye," starts with a capital on the board.
  return question.replace(/^¿\s+/, "¿").replace(/^(¿?)(\p{Ll})/u, (_, mark: string, letter: string) => mark + letter.toLocaleUpperCase("es"));
}
