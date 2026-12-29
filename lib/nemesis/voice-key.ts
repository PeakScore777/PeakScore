/** Short stable name for a text: the same words always find the same file. */
export function voiceKey(text: string): string {
  let a = 0x811c9dc5;
  let b = 0x1b873593;
  for (const ch of text.normalize("NFC").replace(/\s+/g, " ").trim()) {
    const c = ch.codePointAt(0) ?? 0;
    a = Math.imul(a ^ c, 0x01000193) >>> 0;
    b = (Math.imul(b ^ c, 0x5bd1e995) + (b >>> 13)) >>> 0;
  }
  return (a.toString(36) + b.toString(36)).slice(0, 12);
}
