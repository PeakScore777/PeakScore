/**
 * Guard for every string that reaches the board, the voice or the subtitles.
 *
 * Root cause of "[key:ciclo celular]" on the board: the prompt teaches the
 * model one bracket convention, "[rojo:palabras]" (coloured ink), and one
 * writing style called "key". The model blended both and wrote "[key:…]". The
 * ink parser only knows colour names and its contract was "unknown brackets
 * stay as written", so the leak went straight to the board, the subtitles and
 * the voice. Nothing downstream could tell a real bracket from a leaked token.
 *
 * This module is the single place that decides what an internal token is:
 *  - a bracket with a concept tag ("[key:x]", "[clave:x]", "[concepto:x]")
 *    becomes concept ink ("[naranja:x]", gold on the board);
 *  - a bracket with any other tag ("[foo:x]") keeps its words and loses the
 *    wrapper; the opening of a truncated one ("[key:x" cut by a length limit)
 *    too;
 *  - template placeholders ("{{x}}", "${x}", "%s", "$t(x)", "<<x>>") are
 *    removed;
 *  - translation keys ("omegax.fase.profase", "board.title") become the
 *    readable last segment ("profase"), or disappear when there is none;
 *  - serialisation accidents ("[object Object]", "undefined", "NaN") are
 *    removed.
 * Valid colour ink ("[rojo:x]") is never touched. The function is idempotent,
 * pure and has no dependencies, so the protocol, the renderer and the tests
 * share it.
 */

export type OmegaXLeakKind =
  | "concept-tag"
  | "unknown-tag"
  | "open-tag"
  | "placeholder"
  | "i18n-key"
  | "serialisation";

export type OmegaXLeak = { kind: OmegaXLeakKind; token: string };

const INK_TAGS = "rojo|roja|red|azul|blue|verde|green|morado|morada|purple|naranja|orange";
const CONCEPT_TAGS = new Set([
  "key", "keys", "clave", "claves", "concepto", "concept", "termino", "término", "term", "keyword", "palabra", "tag", "label", "etiqueta",
]);
/** Namespaces of a translation key that are unmistakable even with a single dot. */
const I18N_ROOTS = "key|keys|i18n|t|board|omegax|label|labels|common|phase|phases|stage|stages|glossary|term|terms|concept|concepts|fase|fases|etapa|etapas|glosario";

// "[tag: words]" with any tag that is not a colour of ink.
const TAGGED = new RegExp(`\\[\\s*(?!(?:${INK_TAGS})\\s*:)([A-Za-zÁÉÍÓÚÜÑáéíóúüñ_][A-Za-z0-9ÁÉÍÓÚÜÑáéíóúüñ_.-]{1,23})\\s*:\\s*([^\\[\\]\\n]{0,90}?)\\s*\\]`, "g");
// "[tag: words" cut before its closing bracket.
const OPEN_TAG = new RegExp(`\\[\\s*(?!(?:${INK_TAGS})\\s*:)([A-Za-zÁÉÍÓÚÜÑáéíóúüñ_][A-Za-z0-9ÁÉÍÓÚÜÑáéíóúüñ_.-]{1,23})\\s*:\\s*(?=[^\\]\\[\\n]{1,90}$)`, "g");
// "[tag:]" or "[tag]" with nothing inside.
const EMPTY_TAG = /\[\s*(?:key|keys|clave|concepto|concept|term|termino|tag|label)\s*:?\s*\]/gi;
const PLACEHOLDERS: RegExp[] = [
  /\{\{\s*[^{}\n]{1,60}\}\}/g,
  /\$\{[^{}\n]{1,60}\}/g,
  /\$t\([^)\n]{1,60}\)/g,
  /<<\s*[^<>\n]{1,60}>>/g,
  /\{[A-Za-z_][\w.]{2,40}\}/g,
  /%(?:\d\$)?[sd]\b/g,
  /\[\[\s*[^\[\]\n]{1,60}\]\]/g,
];
const SERIALISATION = /\[object [A-Za-z]+\]|(?<![\p{L}\p{N}_])(?:undefined|NaN)(?![\p{L}\p{N}_])/gu;
// "omegax.fase.profase", "board.title", "ciclo_celular.titulo": dotted identifiers.
const I18N_KEY = new RegExp(`(?<![\\p{L}\\p{N}_./@-])((?:${I18N_ROOTS})(?:\\.[a-z][a-z0-9_]{1,30}){1,5}|(?!www\\.)[a-z][a-z0-9_]{2,20}(?:\\.[a-z][a-z0-9_]{2,30}){2,5})(?![\\p{L}\\p{N}_@]|\\.[\\p{L}])`, "gu");

function humanise(segment: string): string {
  return segment.replace(/[_-]+/g, " ").trim();
}

/** Resolves every internal token of one string. Returns the clean text and what was found. */
export function guardOmegaXText(raw: string): { text: string; leaks: OmegaXLeak[] } {
  const leaks: OmegaXLeak[] = [];
  let value = raw;
  // Up to three passes: "[rojo:[key:x]]" needs the inner one first.
  for (let pass = 0; pass < 3; pass += 1) {
    const before = value;
    value = value.replace(TAGGED, (token, tag: string, words: string) => {
      const concept = CONCEPT_TAGS.has(tag.toLowerCase());
      leaks.push({ kind: concept ? "concept-tag" : "unknown-tag", token });
      if (!words.trim()) return "";
      // A concept the model marked as a key term is shown as concept ink.
      return concept ? `[naranja:${words.trim()}]` : words.trim();
    });
    value = value.replace(EMPTY_TAG, (token) => { leaks.push({ kind: "unknown-tag", token }); return ""; });
    value = value.replace(OPEN_TAG, (token) => { leaks.push({ kind: "open-tag", token }); return ""; });
    for (const pattern of PLACEHOLDERS) {
      value = value.replace(pattern, (token) => { leaks.push({ kind: "placeholder", token }); return ""; });
    }
    value = value.replace(SERIALISATION, (token) => { leaks.push({ kind: "serialisation", token }); return ""; });
    value = value.replace(I18N_KEY, (token) => {
      leaks.push({ kind: "i18n-key", token });
      const last = token.split(".").pop() ?? "";
      // "board.title" says nothing readable; "omegax.fase.profase" does.
      return /^(?:title|titulo|label|text|name|value|description|heading|caption)$/i.test(last) ? "" : humanise(last);
    });
    // Ink inside ink is not a thing: "[rojo:[key:x]]" keeps the outer colour.
    value = value.replace(new RegExp(`\\[\\s*(${INK_TAGS})\\s*:\\s*\\[naranja:([^\\[\\]\\n]+)\\]\\s*\\]`, "gi"), "[$1:$2]");
    if (value === before) break;
  }
  if (leaks.length) {
    value = value
      .replace(/[ \t]{2,}/g, " ")
      .replace(/\s+([,.;:!?)])/g, "$1")
      .replace(/([(¿¡])\s+/g, "$1")
      .replace(/\(\s*\)/g, "")
      .replace(/^\s*[,;:.]+\s*/, "")
      .trim();
    reportLeaks(leaks);
  }
  return { text: value, leaks };
}

/** Same as guardOmegaXText when only the text is needed. */
export function safeOmegaXText(raw: string): string {
  return guardOmegaXText(raw).text;
}

/**
 * Whether a string still carries something that looks like an internal token.
 * The last check before painting and the oracle of the tests: it must be
 * false for everything that went through guardOmegaXText.
 */
export function hasOmegaXLeak(value: string): boolean {
  const probe = value.replace(new RegExp(`\\[\\s*(?:${INK_TAGS})\\s*:[^\\[\\]\\n]{1,90}\\]`, "gi"), (match) => match.replace(/[\[\]:]/g, " "));
  if (/\[[^\]\n]{0,24}:/.test(probe) || /\[object /i.test(probe)) return true;
  if (/\{\{|\}\}|\$\{|\$t\(|<<|>>|\[\[/.test(probe)) return true;
  if (/%(?:\d\$)?[sd]\b/.test(probe)) return true;
  if (new RegExp(SERIALISATION.source, SERIALISATION.flags).test(probe)) return true;
  return new RegExp(I18N_KEY.source, I18N_KEY.flags).test(probe);
}

/** Development log: what leaked, never shown to the student. */
function reportLeaks(leaks: readonly OmegaXLeak[]): void {
  try {
    const dev = typeof process !== "undefined" && process.env?.NODE_ENV !== "production";
    if (!dev) return;
    const sink = (globalThis as { __omegaxLeakLog?: OmegaXLeak[] }).__omegaxLeakLog;
    if (Array.isArray(sink)) sink.push(...leaks);
    else console.warn("[OmegaX] tokens internos resueltos antes de pintar:", leaks.map((leak) => `${leak.kind}:${leak.token}`).join(" | "));
  } catch { /* logging must never break a class */ }
}
