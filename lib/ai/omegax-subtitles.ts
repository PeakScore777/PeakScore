/**
 * Subtitles of the class: the CURRENT line only. The history lives in the chat
 * panel; stacking the previous lines above the current one made the board's
 * bottom edge compete with the explanation (and with stale fragments).
 */
export type SubtitleLine = { id: number; text: string; spoken: number; /** Shown to be read, without a voice: no word is lit. */ silent?: boolean };

const plain = (value: string) => value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9ñ]+/g, " ").trim();

/**
 * Starts a line. The previous one is dropped (it is history now). The same
 * text announced twice while the first is still being spoken (a double start
 * for one sentence) reuses the line instead of showing it again.
 */
export function pushSubtitle(state: readonly SubtitleLine[], text: string, nextId: number, silent = false): { state: SubtitleLine[]; id: number } {
  const current = state[state.length - 1];
  if (current && plain(current.text) === plain(text) && current.spoken < current.text.length) return { state: state.slice(), id: current.id };
  return { state: [{ id: nextId, text, spoken: 0, ...(silent ? { silent } : {}) }], id: nextId };
}

export function progressSubtitle(state: readonly SubtitleLine[], id: number, spoken: number): SubtitleLine[] {
  return state.map((line) => line.id === id ? { ...line, spoken: Math.max(line.spoken, Math.min(line.text.length, spoken)) } : line);
}

export type KaraokeWord = { text: string; state: "said" | "now" | "next" };
const MAX_PHRASE = 12;

/** Where each phrase of a sentence begins and ends (word indexes): it breaks where a voice breathes and never leaves a lone word. */
export function karaokePhrases(words: readonly string[]): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  let from = 0;
  words.forEach((word, index) => {
    const size = index + 1 - from, left = words.length - index - 1;
    if (left > 2 && ((size >= 3 && /[.!?…:;]$/.test(word)) || (size >= 5 && /,$/.test(word)) || size >= MAX_PHRASE)) { out.push([from, index + 1]); from = index + 1; }
  });
  if (from < words.length) out.push([from, words.length]);
  return out;
}

/**
 * Karaoke: the phrase being said, whole, with the word that is sounding marked. Words are never cut and the phrase does not slide
 * under the eyes; it changes when the voice reaches the next one. The position comes from how much of the audio has played (the
 * provider gives no time per word), so the mark follows the voice closely but is not a phonetic alignment. Null before the first sound.
 */
export function karaokeSubtitle(line: SubtitleLine): KaraokeWord[] | null {
  if (line.spoken <= 0 && !line.silent) return null;
  const found = [...line.text.matchAll(/\S+/g)];
  if (!found.length) return null;
  let now = 0;
  found.forEach((match, index) => { if (match.index < line.spoken) now = index; });
  const [from, to] = karaokePhrases(found.map((match) => match[0])).find(([, end]) => now < end)!;
  const over = line.spoken >= line.text.length;
  return found.slice(from, to).map((match, index) => ({ text: match[0], state: over || line.silent || from + index < now ? "said" : from + index === now ? "now" : "next" }));
}
