/**
 * Emotional model of Nemesis. Pure numbers and RGB triplets so it can be unit
 * tested and then read by the hologram shader, the floor emitter, the nearby
 * lights, the posture solver and the voice.
 *
 * An emotion is never picked at random: it comes from the authored beat, from
 * the evaluation of what the student argued, or from the grudges he remembers.
 */
import type { NemesisEmotion } from "./types";

export type RGB = [number, number, number];

export type EmotionProfile = {
  /** Body tint of the projection. */
  body: RGB;
  /** Fresnel outline. */
  rim: RGB;
  /** Eye glow colour. */
  eye: RGB;
  /** Floor / table emitter ring. */
  emitter: RGB;
  /** Colour of the lights around him. */
  light: RGB;
  /** Overall emission multiplier (1 = neutral). */
  energy: number;
  /** Eye glow multiplier. */
  eyeIntensity: number;
  /** 0 = saturated, 1 = washed out. Remorse and sadness are desaturated. */
  desaturation: number;
  /** Muscular tension: raises shoulders, narrows stance, stiffens the hands. 0..1 */
  tension: number;
  /** Head drop in radians-ish units (positive looks down). */
  headDrop: number;
  /** Energy pulse in Hz and depth, strong in vengeance. */
  pulseHz: number;
  pulseDepth: number;
  /** Share of the body that has turned to the angry colour (drives the progressive spread). */
  redSpread: number;
  /** Strength of intentional digital glitch (only narrative moments use it). */
  glitch: number;
  /** Strength of the fill light that spills on the room. */
  roomLight: number;
  voice: { rate: number; pitch: number; volume: number };
};

const hex = (value: string): RGB => {
  const n = parseInt(value.replace("#", ""), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

export const EMOTION_PROFILES: Record<NemesisEmotion, EmotionProfile> = {
  neutral: {
    body: hex("#2fb6d8"),
    rim: hex("#7fe6ff"),
    eye: hex("#9cf0ff"),
    emitter: hex("#3fd0ee"),
    light: hex("#48cce9"),
    energy: 1,
    eyeIntensity: 1,
    desaturation: 0,
    tension: 0.18,
    headDrop: 0,
    pulseHz: 0.35,
    pulseDepth: 0.04,
    redSpread: 0,
    glitch: 0,
    roomLight: 0.6,
    voice: { rate: 0.98, pitch: 0.92, volume: 1 },
  },
  angry: {
    body: hex("#ff3a30"),
    rim: hex("#ff7a5c"),
    eye: hex("#ffd0c0"),
    emitter: hex("#ff3b2e"),
    light: hex("#ff4538"),
    energy: 1.35,
    eyeIntensity: 1.9,
    desaturation: 0,
    tension: 0.85,
    headDrop: -0.05,
    pulseHz: 0.9,
    pulseDepth: 0.09,
    redSpread: 1,
    glitch: 0.35,
    roomLight: 1,
    voice: { rate: 1.06, pitch: 0.8, volume: 1 },
  },
  sad: {
    body: hex("#4d86a8"),
    rim: hex("#86b4cc"),
    eye: hex("#a9cce0"),
    emitter: hex("#4f86a6"),
    light: hex("#5a93b3"),
    energy: 0.62,
    eyeIntensity: 0.6,
    desaturation: 0.35,
    tension: 0.05,
    headDrop: 0.22,
    pulseHz: 0.22,
    pulseDepth: 0.03,
    redSpread: 0,
    glitch: 0,
    roomLight: 0.32,
    voice: { rate: 0.84, pitch: 0.86, volume: 0.88 },
  },
  remorse: {
    body: hex("#7aa7b4"),
    rim: hex("#aac5cc"),
    eye: hex("#c6dbe0"),
    emitter: hex("#7ea4b0"),
    light: hex("#8fb2bd"),
    energy: 0.58,
    eyeIntensity: 0.5,
    desaturation: 0.62,
    tension: 0.1,
    headDrop: 0.3,
    pulseHz: 0.18,
    pulseDepth: 0.025,
    redSpread: 0,
    glitch: 0.08,
    roomLight: 0.22,
    voice: { rate: 0.8, pitch: 0.84, volume: 0.8 },
  },
  vengeance: {
    body: hex("#b3121c"),
    rim: hex("#ff3a30"),
    eye: hex("#ff6a55"),
    emitter: hex("#c4121d"),
    light: hex("#d3141f"),
    energy: 1.5,
    eyeIntensity: 2.3,
    desaturation: 0,
    tension: 1,
    headDrop: -0.08,
    pulseHz: 1.6,
    pulseDepth: 0.2,
    redSpread: 1,
    glitch: 0.55,
    roomLight: 0.85,
    voice: { rate: 0.9, pitch: 0.72, volume: 1 },
  },
};

export type EmotionState = EmotionProfile;

const clone = (p: EmotionProfile): EmotionProfile => ({
  ...p,
  body: [...p.body],
  rim: [...p.rim],
  eye: [...p.eye],
  emitter: [...p.emitter],
  light: [...p.light],
  voice: { ...p.voice },
});

export function createEmotionState(emotion: NemesisEmotion = "neutral"): EmotionState {
  return clone(EMOTION_PROFILES[emotion]);
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerpRgb = (a: RGB, b: RGB, t: number): RGB => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/**
 * Moves `state` toward the profile of `target`. Frame-rate independent: the
 * same wall-clock time gives the same result at 30 or 144 fps. The colour and
 * the red spread lag behind the eyes, so anger is seen to spread: eyes first,
 * outline next, body last.
 */
export function stepEmotion(state: EmotionState, target: NemesisEmotion, dt: number, speed = 1): EmotionState {
  const goal = EMOTION_PROFILES[target];
  const k = (rate: number) => 1 - Math.exp(-Math.max(0, dt) * rate * speed);
  const fast = k(5.5); // eyes, glitch
  const mid = k(2.8); // rim, emitter, light, posture
  const slow = k(0.95); // body tint and red spread

  state.eye = lerpRgb(state.eye, goal.eye, fast);
  state.eyeIntensity = lerp(state.eyeIntensity, goal.eyeIntensity, fast);
  state.glitch = lerp(state.glitch, goal.glitch, fast);

  state.rim = lerpRgb(state.rim, goal.rim, mid);
  state.emitter = lerpRgb(state.emitter, goal.emitter, mid);
  state.light = lerpRgb(state.light, goal.light, mid);
  state.tension = lerp(state.tension, goal.tension, mid);
  state.headDrop = lerp(state.headDrop, goal.headDrop, mid);
  state.roomLight = lerp(state.roomLight, goal.roomLight, mid);
  state.pulseHz = lerp(state.pulseHz, goal.pulseHz, mid);
  state.pulseDepth = lerp(state.pulseDepth, goal.pulseDepth, mid);

  state.body = lerpRgb(state.body, goal.body, slow);
  state.redSpread = lerp(state.redSpread, goal.redSpread, slow);
  state.energy = lerp(state.energy, goal.energy, slow);
  state.desaturation = lerp(state.desaturation, goal.desaturation, slow);

  state.voice.rate = lerp(state.voice.rate, goal.voice.rate, mid);
  state.voice.pitch = lerp(state.voice.pitch, goal.voice.pitch, mid);
  state.voice.volume = lerp(state.voice.volume, goal.voice.volume, mid);
  return state;
}

/** Distance (0..~1) between the current state and an emotion: used to know when a transition has landed. */
export function emotionDistance(state: EmotionState, target: NemesisEmotion): number {
  const goal = EMOTION_PROFILES[target];
  const rgb = (a: RGB, b: RGB) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / Math.sqrt(3);
  return Math.max(rgb(state.body, goal.body), rgb(state.eye, goal.eye), Math.abs(state.redSpread - goal.redSpread));
}

/**
 * The emotion an evaluation produces. Not random: a strong argument earns a
 * flicker of respect (remorse over what he was), a weak or evasive one earns
 * anger, and grudges accumulate into vengeance.
 */
export function emotionForVerdict(input: { ratio: number; grudges: number; evasive?: boolean }): NemesisEmotion {
  const { ratio, grudges, evasive } = input;
  if (evasive) return grudges >= 3 ? "vengeance" : "angry";
  if (ratio >= 0.82) return "remorse";
  if (ratio >= 0.6) return "neutral";
  if (ratio >= 0.38) return grudges >= 3 ? "vengeance" : "angry";
  return grudges >= 2 ? "vengeance" : "sad";
}

export function toCss(color: RGB): string {
  const c = color.map((v) => Math.round(Math.max(0, Math.min(1, v)) * 255));
  return `rgb(${c[0]} ${c[1]} ${c[2]})`;
}
