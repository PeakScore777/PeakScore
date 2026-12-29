/**
 * Lip-sync from the text that is really being spoken. Spanish spelling is
 * almost phonetic, so each written sound maps to one of the 15 Oculus visemes
 * the face has as morph targets. The speech engine reports how far along the
 * line it is; the mouth is sampled at that point, never animated at random.
 */
export type Viseme =
  | "viseme_PP" | "viseme_FF" | "viseme_TH" | "viseme_DD" | "viseme_kk" | "viseme_CH" | "viseme_SS"
  | "viseme_nn" | "viseme_RR" | "viseme_aa" | "viseme_E" | "viseme_I" | "viseme_O" | "viseme_U";

export type VisemeSpan = { v: Viseme | null; from: number; to: number; w: number };
export type VisemeTrack = { spans: VisemeSpan[]; length: number; charAt: number[] };

const VOWEL: Record<string, Viseme> = { a: "viseme_aa", á: "viseme_aa", e: "viseme_E", é: "viseme_E", i: "viseme_I", í: "viseme_I", y: "viseme_I", o: "viseme_O", ó: "viseme_O", u: "viseme_U", ú: "viseme_U", ü: "viseme_U" };
const CONS: Record<string, Viseme> = { p: "viseme_PP", b: "viseme_PP", m: "viseme_PP", v: "viseme_PP", f: "viseme_FF", d: "viseme_DD", t: "viseme_DD", l: "viseme_nn", n: "viseme_nn", ñ: "viseme_nn", r: "viseme_RR", s: "viseme_SS", z: "viseme_SS", x: "viseme_SS", c: "viseme_kk", k: "viseme_kk", q: "viseme_kk", g: "viseme_kk", j: "viseme_kk", w: "viseme_U" };

const DIGITS = ["cero", "uno", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve"];

export function visemeTrack(text: string): VisemeTrack {
  const s = text.toLowerCase();
  const spans: VisemeSpan[] = [];
  const charAt: number[] = [];
  let t = 0;
  const push = (v: Viseme | null, d: number, w = 1) => {
    spans.push({ v, from: t, to: t + d, w });
    t += d;
  };
  for (let i = 0; i < s.length; i += 1) {
    charAt[i] = t;
    const c = s[i];
    const n = s[i + 1] ?? "";
    if (/[.!?…]/.test(c)) push(null, 4.2);
    else if (/[,;:—–]/.test(c)) push(null, 2.4);
    else if (c === " ") push(null, 0.16);
    else if (/\d/.test(c)) for (const d of DIGITS[Number(c)]) push(VOWEL[d] ?? CONS[d] ?? null, 0.9);
    else if (c === "h") {
      if (s[i - 1] === "c") push("viseme_CH", 1);
    } else if (c === "c" && n === "h") continue;
    else if (c === "c" && /[eéií]/.test(n)) push("viseme_SS", 0.9);
    else if ((c === "q" || c === "g") && n === "u" && /[eéií]/.test(s[i + 2] ?? "")) {
      push("viseme_kk", 0.9);
      charAt[i + 1] = t;
      i += 1;
    } else if (c === "l" && n === "l") {
      push("viseme_CH", 0.8, 0.6);
      charAt[i + 1] = t;
      i += 1;
    } else if (VOWEL[c]) push(VOWEL[c], /[áéíóú]/.test(c) ? 1.65 : 1.2);
    else if (CONS[c]) push(CONS[c], 0.75, c === "m" || c === "p" || c === "b" ? 1 : 0.75);
  }
  return { spans, length: Math.max(t, 0.001), charAt };
}

/** Position inside the track for a spoken character index. */
export function unitsAtChar(track: VisemeTrack, charIndex: number): number {
  if (!track.charAt.length) return 0;
  const i = Math.max(0, Math.min(track.charAt.length - 1, Math.floor(charIndex)));
  return track.charAt[i] ?? 0;
}

/** Weights at a point of the track, with coarticulation: a sound starts forming before it is heard. */
export function sampleVisemes(track: VisemeTrack, at: number, out: Partial<Record<Viseme, number>> = {}): Partial<Record<Viseme, number>> {
  for (const k of Object.keys(out) as Viseme[]) out[k] = 0;
  const spread = 0.62;
  for (const s of track.spans) {
    if (s.to < at - spread) continue;
    if (s.from > at + spread) break;
    if (!s.v) continue;
    const inside = at >= s.from && at <= s.to ? 1 : 1 - Math.min(Math.abs(at - s.from), Math.abs(at - s.to)) / spread;
    const w = Math.max(0, inside) * s.w;
    out[s.v] = Math.max(out[s.v] ?? 0, w * w * (3 - 2 * w));
  }
  return out;
}
