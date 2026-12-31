import type { Mouth } from "./omegax-face";

/**
 * The mouth of Spanish. The line that is being said is known, and also how far the voice is in it (the clock of the subtitles): from the
 * letters come the shapes, and the SOUND decides whether they happen. The provider gives no time per phoneme, so the place inside the
 * word is an estimate; loudness corrects it: with silence the mouth is shut whatever the letters say, and with a loud vowel it is
 * never closed by an m that was estimated a moment too late.
 */
export const VISEMES = ["A", "E", "I", "O", "U", "MBP", "FV", "L", "S", "TDN", "KG", "CH", "R"] as const;
export type Viseme = (typeof VISEMES)[number];
export type Shape = { open: number; wide: number; hiss: number; press: number; bite: number; tongue: number };
const shape = (s: Partial<Shape>): Shape => ({ open: 0, wide: 0, hiss: 0, press: 0, bite: 0, tongue: 0, ...s });
export const SHAPES: Record<Viseme, Shape> = {
  A: shape({ open: 0.88, wide: 0.12 }), E: shape({ open: 0.5, wide: 0.55 }), I: shape({ open: 0.26, wide: 0.9 }), O: shape({ open: 0.56, wide: -0.75 }), U: shape({ open: 0.24, wide: -1 }),
  MBP: shape({ press: 1 }), FV: shape({ open: 0.12, bite: 1, wide: 0.1 }), L: shape({ open: 0.36, tongue: 1, wide: 0.15 }), S: shape({ open: 0.1, hiss: 1, wide: 0.42 }),
  TDN: shape({ open: 0.24, tongue: 0.75, wide: 0.12 }), KG: shape({ open: 0.36 }), CH: shape({ open: 0.2, hiss: 0.7, wide: -0.5 }), R: shape({ open: 0.32, tongue: 0.5 }),
};
export type Sound = { v: Viseme; /** Letters of the line it comes from. */ from: number; to: number; /** How long it lasts, relative. */ span: number };
const PAIRS: Record<string, Viseme | null> = { ch: "CH", ll: "I", rr: "R", qu: "KG" }, ONE: Record<string, Viseme> = { a: "A", e: "E", i: "I", o: "O", u: "U", y: "I", m: "MBP", b: "MBP", p: "MBP", v: "MBP", f: "FV", l: "L", s: "S", z: "S", x: "S", t: "TDN", d: "TDN", n: "TDN", ñ: "TDN", r: "R", k: "KG", g: "KG", j: "KG", c: "KG", q: "KG", w: "U" };
const fold = (c: string) => (c === "ñ" ? c : c.normalize("NFD").replace(/[\u0300-\u036f]/g, ""));
/** Letters → shapes, as they sound in Latin American Spanish (v sounds as b, z as s, h is mute, the u of «que» and «gue» too). */
export function soundsOf(line: string): Sound[] {
  const t = line.toLowerCase(), out: Sound[] = [];
  for (let i = 0; i < t.length; i += 1) {
    const raw = t[i], c = fold(raw), next = fold(t[i + 1] ?? ""), after = fold(t[i + 2] ?? ""), two = PAIRS[c + next];
    if (two) { out.push({ v: two, from: i, to: i + 2, span: 0.8 }); i += 1; continue; }
    if (c === "g" && next === "u" && t[i + 1] !== "ü" && (after === "e" || after === "i")) { out.push({ v: "KG", from: i, to: i + 2, span: 0.7 }); i += 1; continue; }
    if (c === "c" && (next === "e" || next === "i")) { out.push({ v: "S", from: i, to: i + 1, span: 0.8 }); continue; }
    if (c === "y" && !/[a-zñ]/.test(next)) { out.push({ v: "I", from: i, to: i + 1, span: 1 }); continue; }
    const v = ONE[c]; if (!v) continue;
    out.push({ v, from: i, to: i + 1, span: "AEIOU".includes(v) && c !== "y" ? (raw !== c ? 1.5 : 1.1) : 0.65 });
  }
  return out;
}
/** The shape at a letter of the line. Neighbours are heard before they arrive and after they leave (coarticulation): the lips never jump from one to another. */
export function shapeAt(sounds: readonly Sound[], at: number): Shape {
  const s = shape({}); let total = 0, near = Infinity;
  for (const q of sounds) { const mid = (q.from + q.to) / 2, d = Math.abs(at - mid); near = Math.min(near, d); if (d > 2.4) continue; const w = Math.exp(-((d / (0.62 + (q.to - q.from) * 0.18)) ** 2)) * q.span; total += w; for (const k of Object.keys(s) as Array<keyof Shape>) s[k] += SHAPES[q.v][k] * w; }
  if (!total || near > 1.6) return shape({});
  for (const k of Object.keys(s) as Array<keyof Shape>) s[k] /= total; return s;
}
/** Sound and letters together. Without letters it is the sound alone, as before; without sound, a shut mouth. */
export function speak(mouth: Mouth, s: Shape | null): Mouth & { press: number; bite: number; tongue: number } {
  if (!s || mouth.loud <= 0) return { ...mouth, press: 0, bite: 0, tongue: 0 };
  const power = Math.min(1, Math.sqrt(mouth.loud) * 1.15), quiet = Math.max(0, 1 - mouth.loud * 2.1);
  return { loud: mouth.loud, open: Math.min(1, (s.open * 0.62 + mouth.open * 0.38) * (0.35 + 0.75 * power)) * (1 - s.press * quiet), wide: s.wide * 0.68 + mouth.wide * 0.32, hiss: Math.max(s.hiss * 0.7, mouth.hiss * 0.8) * (1 - s.press), press: s.press * quiet, bite: s.bite * (0.4 + 0.6 * quiet), tongue: s.tongue };
}
