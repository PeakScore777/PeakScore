/**
 * Subtitles of the class: the CURRENT line only. The history lives in the chat
 * panel; stacking the previous lines above the current one made the board's
 * bottom edge compete with the explanation (and with stale fragments).
 */
export type SubtitleLine = { id: number; text: string; spoken: number };

const plain = (value: string) => value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9ñ]+/g, " ").trim();

/**
 * Starts a line. The previous one is dropped (it is history now). The same
 * text announced twice while the first is still being spoken (a double start
 * for one sentence) reuses the line instead of showing it again.
 */
export function pushSubtitle(state: readonly SubtitleLine[], text: string, nextId: number): { state: SubtitleLine[]; id: number } {
  const current = state[state.length - 1];
  if (current && plain(current.text) === plain(text) && current.spoken < current.text.length) return { state: state.slice(), id: current.id };
  return { state: [{ id: nextId, text, spoken: 0 }], id: nextId };
}

export function progressSubtitle(state: readonly SubtitleLine[], id: number, spoken: number): SubtitleLine[] {
  return state.map((line) => line.id === id ? { ...line, spoken: Math.max(line.spoken, Math.min(line.text.length, spoken)) } : line);
}

/**
 * What to show: only the words already spoken (never a future word), the most
 * recent `maxWords` of them, starting after the last sentence end when that
 * leaves a readable phrase. It never trails off as a lone word ("célula.").
 */
export function visibleSubtitle(line: SubtitleLine, maxWords = 14): string {
  const spokenText = line.text.slice(0, line.spoken).trim();
  if (!spokenText) return "";
  const words = spokenText.split(/\s+/);
  if (words.length <= maxWords) return spokenText;
  const tail = words.slice(-maxWords);
  const boundary = tail.map((word, index) => /[.!?…:]$/.test(word) ? index : -1).filter((index) => index >= 0 && index < tail.length - 4).pop();
  return (boundary === undefined ? tail : tail.slice(boundary + 1)).join(" ");
}
