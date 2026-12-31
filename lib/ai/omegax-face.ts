import type { Tutor } from "./omegax-tutors";

/**
 * The face as numbers. A pose is where every muscle group is; an expression is a pose; the mouth is moved by the sound that is
 * being heard. Everything here is pure: the same input gives the same face, so it can be tested without a browser.
 */
export type FacePose = {
  /** −1 looks to the left of the screen, 1 to the right. */ turn: number; tilt: number; nod: number;
  browL: number; browR: number; /** + worried (inner end up), − frown. */ angleL: number; angleR: number;
  lidL: number; lidR: number; /** Lower lid that rises with a true smile. */ squint: number; gazeX: number; gazeY: number;
  open: number; /** −1 rounded (o, u), 1 stretched (i, e). */ wide: number; smile: number; /** Teeth together (s, f). */ hiss: number; /** Lips pressed (m, b, p), lower lip under the teeth (f), tongue up (l, t, d, n). */ press: number; bite: number; tongue: number; /** One corner more than the other: + the right of the screen. */ smirk: number;
  lean: number; lift: number; blush: number;
  /** The chest as he breathes; the hand that goes with the stress of the phrase, and its swing. */ breath: number; armX: number; armY: number; wag: number;
};
export const NEUTRAL: FacePose = { turn: 0, tilt: 0, nod: 0, browL: 0, browR: 0, angleL: 0, angleR: 0, lidL: 1, lidR: 1, squint: 0, gazeX: 0, gazeY: 0, open: 0, wide: 0, smile: 0.32, hiss: 0, press: 0, bite: 0, tongue: 0, smirk: 0, lean: 0, lift: 0, blush: 0.25, breath: 0, armX: 0, armY: 0, wag: 0 };
export const EMOTIONS = ["neutral", "hablando", "escuchando", "pensando", "curioso", "sorprendido", "feliz", "celebrando", "confundido", "corrigiendo", "empatico", "riendo", "animando", "disculpa", "dibujando", "interrumpido", "pausado", "saludando", "serio", "dificil", "felicitando", "error"] as const;
export type Emotion = (typeof EMOTIONS)[number];
export type Gesture = "rest" | "open" | "point" | "thumb" | "chin" | "chest" | "wave" | "fist" | "both" | "draw";
type Recipe = { pose: Partial<FacePose>; gesture?: Gesture; /** ms it holds before it relaxes; 0 = while the situation lasts. */ ms: number; /** Rhythmic movement of the head. */ beat?: "nod" | "shake" | "laugh" | "bounce" };
export const EXPRESSION: Record<Emotion, Recipe> = {
  neutral: { pose: {}, ms: 0 },
  hablando: { pose: { browL: 0.12, browR: 0.12, smile: 0.2 }, ms: 0 },
  escuchando: { pose: { tilt: 5, nod: 0.12, browL: 0.22, browR: 0.22, lidL: 1.04, lidR: 1.04, smile: 0.26, lean: 0.35 }, ms: 0 },
  pensando: { pose: { turn: 0.28, tilt: -5, browL: 0.42, browR: -0.12, angleR: -0.25, lidL: 0.78, lidR: 0.74, gazeX: 0.55, gazeY: -0.6, smile: -0.02, wide: -0.3 }, gesture: "chin", ms: 0 },
  curioso: { pose: { smirk: 0.35, tilt: 9, browL: 0.55, browR: 0.18, lidL: 1.1, lidR: 1.04, smile: 0.28, lean: 0.4 }, ms: 2_600 },
  sorprendido: { pose: { browL: 0.95, browR: 0.95, angleL: 0.15, angleR: 0.15, lidL: 1.28, lidR: 1.28, open: 0.42, wide: -0.45, smile: 0.05, nod: -0.25 }, gesture: "open", ms: 1_500 },
  feliz: { pose: { browL: 0.3, browR: 0.3, squint: 0.42, smile: 0.78, blush: 0.6 }, ms: 2_400 },
  celebrando: { pose: { browL: 0.62, browR: 0.62, squint: 0.6, smile: 1, open: 0.36, wide: 0.5, blush: 0.75, lift: 0.7 }, gesture: "fist", ms: 2_600, beat: "bounce" },
  confundido: { pose: { smirk: -0.4, tilt: -8, browL: 0.72, browR: -0.35, angleR: -0.3, lidR: 0.82, smile: -0.12, wide: -0.12, turn: -0.12 }, ms: 2_200 },
  corrigiendo: { pose: { browL: -0.16, browR: -0.16, angleL: -0.12, angleR: -0.12, lidL: 0.92, lidR: 0.92, smile: 0.1, lean: 0.3 }, gesture: "open", ms: 3_000 },
  empatico: { pose: { tilt: 7, browL: 0.24, browR: 0.24, angleL: 0.55, angleR: 0.55, lidL: 0.92, lidR: 0.92, smile: 0.3, blush: 0.35, lean: 0.25 }, gesture: "chest", ms: 3_400 },
  riendo: { pose: { browL: 0.4, browR: 0.4, lidL: 0.86, lidR: 0.86, squint: 1, smile: 1, open: 0.5, wide: 0.45, nod: -0.3, blush: 0.75 }, ms: 1_500, beat: "laugh" },
  animando: { pose: { browL: 0.45, browR: 0.45, squint: 0.25, smile: 0.66, lean: 0.35, lift: 0.3, blush: 0.5 }, gesture: "thumb", ms: 2_600, beat: "nod" },
  disculpa: { pose: { tilt: 5, nod: 0.3, browL: 0.2, browR: 0.2, angleL: 0.62, angleR: 0.62, lidL: 0.86, lidR: 0.86, smile: 0.14 }, gesture: "chest", ms: 2_600 },
  dibujando: { pose: { turn: 0.12, nod: 0.16, browL: 0.06, browR: 0.06, lidL: 0.88, lidR: 0.88, smile: 0.22 }, gesture: "draw", ms: 0 },
  interrumpido: { pose: { browL: 0.5, browR: 0.5, lidL: 1.12, lidR: 1.12, smile: 0.22, lean: 0.45, tilt: 4 }, gesture: "open", ms: 900 },
  serio: { pose: { browL: -0.06, browR: -0.06, angleL: 0.16, angleR: 0.16, lidL: 0.94, lidR: 0.94, smile: 0.03, blush: 0.12 }, ms: 0 },
  saludando: { pose: { browL: 0.4, browR: 0.4, squint: 0.4, smile: 0.95, open: 0.16, wide: 0.5, blush: 0.55, tilt: 4 }, gesture: "wave", ms: 0 },
  /** Something hard: slower, closer, brows together and both hands holding the idea. */
  dificil: { pose: { browL: -0.05, browR: 0.22, angleL: 0.2, angleR: 0.12, lidL: 0.9, lidR: 0.94, smile: 0.08, lean: 0.55, nod: 0.12, tilt: 3 }, gesture: "both", ms: 0 },
  /** A right answer, looked at with pride: not a party, a nod and a thumb. */
  felicitando: { pose: { browL: 0.36, browR: 0.36, squint: 0.5, smile: 0.88, wide: 0.3, blush: 0.55, lean: 0.2, tilt: 3 }, gesture: "thumb", ms: 2_600, beat: "nod" },
  /** The student missed: a flash of attention that turns kind at once. Never disappointment. */
  error: { pose: { tilt: 5, browL: 0.5, browR: 0.42, angleL: 0.34, angleR: 0.34, lidL: 1.06, lidR: 1.06, smile: 0.16, lean: 0.4 }, gesture: "open", ms: 2_800 },
  pausado: { pose: { smile: 0.36, lidL: 0.9, lidR: 0.9, nod: 0.05 }, ms: 0 },
};
/** The still portrait closest to an expression, for a device that cannot move the model. */
export const portraitOf = (e: Emotion): "neutral" | "feliz" | "atento" | "pensando" => (["feliz", "celebrando", "riendo", "animando", "saludando", "felicitando"].includes(e) ? "feliz" : ["pensando", "confundido", "curioso"].includes(e) ? "pensando" : ["escuchando", "interrumpido", "empatico", "disculpa", "corrigiendo", "serio", "dificil", "error"].includes(e) ? "atento" : "neutral");
/** While he explains the hands talk too: one idea, one gesture, and a rest between them. Never the same one twice in a row. */
const SPEECH: Record<"simon" | "abril", Gesture[]> = { simon: ["open", "rest", "point", "both", "rest", "open", "chin", "rest"], abril: ["both", "rest", "open", "chest", "rest", "open", "point", "rest"] };

// ── what to feel ───────────────────────────────────────────────────────
/** What happens in the class. The feeling comes from the situation; the words only add nuance inside it. */
export type FaceMoment =
  | { kind: "student"; intent: string | null; text: string } | { kind: "graded"; correct: boolean; streak: number; attempts: number }
  | { kind: "listening" } | { kind: "drawing" } | { kind: "interrupted" } | { kind: "paused" } | { kind: "waiting" } | { kind: "line"; text: string; /** Deaths, war, abuse: nobody jokes here. */ grave: boolean; answering: boolean } | { kind: "no-answer" } | { kind: "ask" } | { kind: "silence" };
export type Feeling = { emotion: Emotion; /** 0..1 */ level: number };
const has = (t: string, re: RegExp) => re.test(t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase());
export function feel(m: FaceMoment): Feeling {
  if (m.kind === "listening") return { emotion: "escuchando", level: 1 };
  if (m.kind === "drawing") return { emotion: "dibujando", level: 1 };
  if (m.kind === "interrupted") return { emotion: "interrumpido", level: 1 };
  if (m.kind === "paused") return { emotion: "pausado", level: 1 };
  if (m.kind === "waiting") return { emotion: "pensando", level: 0.8 };
  if (m.kind === "ask") return { emotion: "curioso", level: 0.8 };
  if (m.kind === "no-answer") return { emotion: "empatico", level: 0.6 };
  if (m.kind === "silence") return { emotion: "neutral", level: 1 };
  if (m.kind === "graded") return m.correct ? (m.streak >= 2 || m.attempts > 1 ? { emotion: "celebrando", level: 1 } : { emotion: "felicitando", level: 1 }) : m.attempts > 1 ? { emotion: "empatico", level: 0.85 } : { emotion: "error", level: 0.9 };
  if (m.kind === "student") {
    if (has(m.text, /\b(te equivocaste|estas? equivocad|eso esta mal|no estoy de acuerdo|no me convence|no es cierto)/) || m.intent === "disagree") return { emotion: "pensando", level: 1 };
    if (has(m.text, /\b(ya (lo )?entendi|lo entendi|ahora si|ya caigo|ahh?,? ya)\b/) && !has(m.text, /\bno\b.{0,12}entend/)) return { emotion: "celebrando", level: 0.8 };
    if (m.intent === "confusion" || has(m.text, /\bno (lo |le |te )?(entiendo|entendi|comprendo)|me perdi/)) return { emotion: "empatico", level: 1 };
    if (has(m.text, /\b(cansad|triste|estresad|frustrad|no puedo mas|no doy mas)/)) return { emotion: "empatico", level: 1 };
    if (has(m.text, /\borb[yi]\b/)) return { emotion: "confundido", level: 1 };
    if (has(m.text, /\b(ja){2,}|jeje|chiste|broma/)) return { emotion: "riendo", level: 0.8 };
    if (has(m.text, /\b(gracias|que chevere|genial|bacano)\b/)) return { emotion: "feliz", level: 0.8 };
    return { emotion: "curioso", level: 0.7 };
  }
  // A line of the lesson: talking, with a little of what it says. An answer to the student keeps the feeling that he woke up.
  if (m.grave) return { emotion: "serio", level: 1 };
  if (has(m.text, /\b(perdon|me equivoque|tienes razon,? (yo|me))/)) return { emotion: "disculpa", level: 0.9 };
  if (has(m.text, /\b(ja){2,}|jeje/)) return { emotion: "riendo", level: 0.7 };
  if (has(m.text, /\b(casi,|no exactamente|ese es el error|error comun|no es (del todo )?asi)/)) return { emotion: "corrigiendo", level: 0.8 };
  if (has(m.text, /\b(paso a paso|mas despacio|con calma|lo dificil|parte dificil|ojo con|cuidado con|aqui se confunde|lo mas complicado)\b/)) return { emotion: "dificil", level: 0.9 };
  if (/\?\s*$/.test(m.text)) return { emotion: "curioso", level: 0.6 };
  if (/^¡.*!/.test(m.text.trim())) return { emotion: m.answering ? "animando" : "feliz", level: 0.55 };
  return { emotion: "hablando", level: 1 };
}

// ── the mouth, from the sound ──────────────────────────────────────────
export type Mouth = { open: number; wide: number; hiss: number; loud: number; press?: number; bite?: number; tongue?: number };
export const SHUT: Mouth = { open: 0, wide: 0, hiss: 0, loud: 0 };
/** Energy of one frequency (Goertzel): cheap, and only the few bands that tell vowels apart are needed. */
function tone(x: ArrayLike<number>, rate: number, hz: number): number { const k = 2 * Math.cos(2 * Math.PI * hz / rate); let a = 0, b = 0; const n = x.length; for (let i = 0; i < n; i += 1) { const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (n - 1)), s = x[i] * w + k * a - b; b = a; a = s; } return Math.max(0, a * a + b * b - k * a * b) / (n * n); }
/** Close enough together (60 Hz) that no harmonic of a high voice falls between two of them. */
const every = (from: number, to: number) => Array.from({ length: Math.floor((to - from) / 60) + 1 }, (_, i) => from + i * 60), LOW = every(220, 500), MID = every(560, 1_100), FRONT = every(1_700, 2_720);
const band = (x: ArrayLike<number>, rate: number, list: readonly number[]) => list.reduce((s, hz) => s + (hz < rate / 2 ? tone(x, rate, hz) : 0), 0);
/**
 * Shape of the mouth for about 40 ms of voice. Loudness opens it; where the second formant is, tells a stretched vowel (i, e) from
 * a rounded one (o, u); energy only at the top is an s or an f. It is an APPROXIMATION from the signal, not phonetics: the
 * provider gives no phonemes, so an m or a p is only seen as the short silence it leaves.
 */
export function mouthOf(samples: ArrayLike<number>, rate: number): Mouth {
  let sum = 0; for (let i = 0; i < samples.length; i += 1) sum += samples[i] * samples[i]; const rms = Math.sqrt(sum / Math.max(1, samples.length)); if (rms < 0.008) return SHUT;
  const low = band(samples, rate, LOW), mid = band(samples, rate, MID) * 0.7, front = band(samples, rate, FRONT), top = band(samples, rate, [4_200, 5_000, 5_800, 6_800]), all = low + mid + front + top + 1e-12, hiss = top / all, loud = Math.min(1, Math.max(0, (rms - 0.008) / 0.16));
  if (hiss > 0.5) return { open: 0.1, wide: 0.45, hiss: 1, loud };
  const jaw = mid / (low + mid + 1e-12), stretch = Math.max(-1, Math.min(1, Math.log10((front * 4.5 + 1e-12) / (low + mid + 1e-12)) * 1.1));
  return { open: Math.min(1, Math.sqrt(loud) * (0.42 + jaw * 0.75)), wide: jaw > 0.6 ? stretch * 0.4 : stretch, hiss: 0, loud };
}

// ── time ───────────────────────────────────────────────────────────────
const KEYS = Object.keys(NEUTRAL) as Array<keyof FacePose>;
/** How fast each group moves, per second: lids and lips are quick, the head is heavy. */
const PACE: Partial<Record<keyof FacePose, number>> = { open: 26, wide: 17, hiss: 24, press: 30, bite: 26, tongue: 24, smirk: 5, lidL: 15, lidR: 15, gazeX: 13, gazeY: 13, browL: 9, browR: 9, turn: 4.5, tilt: 4, nod: 6, lean: 3, lift: 6, smile: 7, breath: 5, armX: 5, armY: 7, wag: 14 };
export type Actor = { pose: FacePose; feeling: Feeling; since: number; gesture: Gesture; blinkAt: number; blinking: number; seed: number };
export const createActor = (seed = 7): Actor => ({ pose: { ...NEUTRAL }, feeling: { emotion: "neutral", level: 1 }, since: 0, gesture: "rest", blinkAt: 1_800, blinking: -1, seed });
const noise = (t: number, s: number) => Math.sin(t * 0.00071 + s) * 0.55 + Math.sin(t * 0.00163 + s * 2.3) * 0.3 + Math.sin(t * 0.0031 + s * 4.1) * 0.15;
export type Scene = { now: number; dt: number; tutor: Tutor; feeling: Feeling; /** The mouth that the sound asks for; null: nothing is sounding. */ mouth: Mouth | null; /** Where to look, −1..1 on each axis; null: at the student. */ look: { x: number; y: number } | null; speaking: boolean; still?: boolean; frozen?: boolean };
/** One step of the character. It only depends on what it receives: no clocks of its own. */
export function act(a: Actor, s: Scene): Actor {
  if (s.frozen) { const pose = { ...a.pose }; const f = 1 - Math.exp(-s.dt * 0.03); pose.open += (0 - pose.open) * f; pose.hiss += (0 - pose.hiss) * f; return { ...a, pose }; }
  const changed = a.feeling.emotion !== s.feeling.emotion || a.feeling.level !== s.feeling.level, since = changed ? s.now : a.since, recipe = EXPRESSION[s.feeling.emotion], age = s.now - since;
  // An expression arrives, stays and leaves: what does not leave is a mask.
  const fade = recipe.ms ? Math.max(0.12, Math.min(1, 1 - (age - recipe.ms) / 900)) : 1, k = s.feeling.level * Math.min(1, fade) * s.tutor.temper.reach, goal: FacePose = { ...NEUTRAL };
  for (const key of KEYS) { const to = recipe.pose[key]; if (to !== undefined) goal[key] = NEUTRAL[key] + (to - NEUTRAL[key]) * k; }
  goal.tilt *= s.tutor.temper.tilt;
  const sway = s.still ? 0 : s.tutor.temper.sway;
  goal.turn += noise(s.now, a.seed) * 0.07 * sway; goal.tilt += noise(s.now, a.seed + 5) * 1.6 * sway; goal.nod += noise(s.now, a.seed + 9) * 0.06 * sway;
  goal.breath = s.still ? 0 : (Math.sin(s.now * 0.0017 + a.seed) + 1) / 2; if (!s.still) { goal.armX = noise(s.now * 0.9, a.seed + 13) * 0.5; goal.armY = noise(s.now * 1.1, a.seed + 17) * 0.35; }
  if (a.gesture === "wave" && !s.still) goal.wag = Math.sin(s.now * 0.013); else if (a.gesture === "draw" && !s.still) { goal.armX = Math.sin(s.now * 0.006); goal.armY = Math.sin(s.now * 0.0093 + 1) * 0.8; goal.wag = Math.sin(s.now * 0.0071) * 0.3; }
  if (s.speaking && s.mouth) { goal.armY += s.mouth.loud * 0.9; // The head marks the stressed syllables, the eyebrows go along.
    goal.nod += s.mouth.loud * 0.24 * sway; goal.turn += noise(s.now * 1.7, a.seed + 3) * 0.12 * sway; goal.browL += s.mouth.loud * 0.2; goal.browR += s.mouth.loud * 0.16; }
  if (s.look) { goal.turn += s.look.x * 0.42; goal.gazeX = goal.gazeX * 0.2 + s.look.x * 0.9; goal.gazeY = goal.gazeY * 0.2 + s.look.y * 0.8; goal.nod += s.look.y * 0.18; }
  else if (!s.still) { goal.gazeX += Math.sin(Math.floor(s.now / 1_700) * 12.99 + a.seed) * 0.07; goal.gazeY += Math.sin(Math.floor(s.now / 2_300) * 7.1 + a.seed) * 0.04; }
  if (recipe.beat && !s.still) { const w = age / 1000, q = Math.min(1, fade) * s.feeling.level; if (recipe.beat === "nod") goal.nod += Math.sin(w * 8) * 0.34 * q; if (recipe.beat === "shake") goal.turn += Math.sin(w * 9) * 0.3 * q; if (recipe.beat === "laugh") { goal.nod += Math.sin(w * 26) * 0.2 * q; goal.lift += Math.abs(Math.sin(w * 13)) * 0.35 * q; } if (recipe.beat === "bounce") goal.lift += Math.abs(Math.sin(w * 7.5)) * 0.7 * q; }
  // The mouth belongs to the sound: with a voice it follows it, without one it is shut (only a laugh or a surprise may part the lips).
  if (s.mouth) { goal.open = s.mouth.open * 0.95; goal.wide = s.mouth.wide * 0.8 + goal.smile * 0.15; goal.hiss = s.mouth.hiss; goal.press = s.mouth.press ?? 0; goal.bite = s.mouth.bite ?? 0; goal.tongue = s.mouth.tongue ?? 0; goal.smile *= 1 - s.mouth.open * 0.35; } else if (s.speaking) goal.open = 0;
  let { blinkAt, blinking } = a; if (blinking < 0 && s.now >= blinkAt) blinking = s.now;
  let shut = 0; if (blinking >= 0) { const b = s.now - blinking; shut = b < 70 ? b / 70 : b < 110 ? 1 : b < 230 ? 1 - (b - 110) / 120 : 0; if (b >= 230) { const r = Math.abs(Math.sin(s.now * 0.013 + a.seed)); blinkAt = s.now + (r < 0.12 ? 240 : (0.45 + r * 1.1) * s.tutor.temper.blink * 1000); blinking = -1; } }
  const pose = { ...a.pose }; for (const key of KEYS) pose[key] += (goal[key] - pose[key]) * (1 - Math.exp(-(PACE[key] ?? 7) * s.dt / 1000));
  if (shut > 0 && !s.still) { pose.lidL = Math.min(pose.lidL, goal.lidL * (1 - shut)); pose.lidR = Math.min(pose.lidR, goal.lidR * (1 - shut)); }
  const list = SPEECH[s.tutor.id], beat = Math.floor(s.now / 2_300 + a.seed), talk: Gesture = s.look && s.speaking ? (beat % 3 ? "point" : "open") : s.speaking ? list[beat % list.length] : "rest", gesture = recipe.gesture && (!recipe.ms || age < recipe.ms) ? recipe.gesture : talk;
  return { ...a, pose, feeling: s.feeling, since, gesture, blinkAt, blinking };
}
