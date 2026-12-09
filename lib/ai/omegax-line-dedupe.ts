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
    return novel <= 1 && shared / unique.size >= 0.8;
  });
}
