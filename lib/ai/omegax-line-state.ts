/**
 * The life of one spoken line:
 *
 *   pending → receiving → playing ⇄ interrupted → resumed → completed
 *                         └────────────────────────────────→ failed
 *
 * "completed" needs proof that the audio was played to the end, or a written reason why a part was left out. What was heard is a
 * position in the text that only the player moves, so the class knows exactly where to go on. Pure, tested.
 */
export type LineState = "pending" | "receiving" | "playing" | "interrupted" | "resumed" | "completed" | "failed";
export type LineRecord = {
  state: LineState;
  length: number;
  /** Characters of the text already heard. Never goes back. */
  heard: number;
  bytes: number;
  chunks: number;
  /** Why a completed line may be missing something ("" = nothing is missing). */
  truncated: string;
  reason: string;
};
export type LineEvent =
  | { type: "chunk"; bytes: number }
  | { type: "audible" }
  | { type: "progress"; chars: number }
  | { type: "interrupt" }
  | { type: "resume" }
  /** The player reached the end of everything there was. */
  | { type: "ended"; truncated?: string }
  | { type: "fail"; reason: string };

export const newLine = (text: string): LineRecord => ({ state: "pending", length: text.length, heard: 0, bytes: 0, chunks: 0, truncated: "", reason: "" });
const over = (line: LineRecord) => line.state === "completed" || line.state === "failed";
/** A line is whole when the voice reached its last word (the player's clock may stop a moment before the last letter). */
const whole = (line: LineRecord) => line.heard >= line.length * 0.97;

export function lineReducer(line: LineRecord, event: LineEvent): LineRecord {
  if (over(line)) return line;
  switch (event.type) {
    case "chunk": return { ...line, state: line.state === "pending" ? "receiving" : line.state, bytes: line.bytes + event.bytes, chunks: line.chunks + 1 };
    case "audible": return line.state === "interrupted" ? line : { ...line, state: line.state === "resumed" ? "resumed" : "playing" };
    // Nothing is heard before the first sound, and nothing moves while it is cut.
    case "progress": return line.state !== "playing" && line.state !== "resumed" ? line : { ...line, heard: Math.max(line.heard, Math.min(line.length, Math.round(event.chars))) };
    case "interrupt": return { ...line, state: "interrupted" };
    case "resume": return line.state === "interrupted" ? { ...line, state: "resumed" } : line;
    case "ended": {
      if (line.state !== "playing" && line.state !== "resumed") return { ...line, state: "failed", reason: "ended-without-sound" };
      if (whole(line)) return { ...line, state: "completed", heard: line.length };
      if (event.truncated) return { ...line, state: "completed", truncated: event.truncated };
      return { ...line, state: "failed", reason: "ended-early" };
    }
    case "fail": return { ...line, state: "failed", reason: event.reason };
  }
}

/** The words that were heard, whole: a word cut in the middle was not heard. */
export function heardWords(text: string, chars: number): string {
  if (chars >= text.length) return text;
  if (chars <= 0) return "";
  const cut = text.slice(0, chars);
  return (/\s/.test(text[chars]) ? cut : cut.replace(/\S*$/, "")).trim();
}
/**
 * Where a cut sentence goes on: from the beginning of the clause that was cut, so it makes sense when it is heard again, and from
 * the beginning when almost nothing had been said. "" when nothing is left.
 */
export function restOfLine(text: string, chars: number): string {
  if (chars >= text.length * 0.97) return "";
  let from = 0;
  for (const mark of text.matchAll(/[,.;:!?…]\s+/g)) { const next = mark.index + mark[0].length; if (next <= chars) from = next; }
  return text.slice(from).trim();
}
/** Position in the text on the board of a fraction of the text sent to the voice (figures are longer when they are spelled out). */
export const charsAt = (text: string, fraction: number): number => Math.round(text.length * Math.max(0, Math.min(1, fraction)));
