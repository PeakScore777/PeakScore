import { MathUtils } from "three";

import type { CreatureDna } from "@/lib/creature/dna";
import type { Carry } from "@/lib/creature/grips";
import type { Expression } from "./face";
import { clamp, mix, smoothstep } from "./sdf";

/** Postura completa. Los brazos: 0 = postura base, positivo = hacia arriba. */
export interface Pose {
  y: number;
  /** >0 estira, <0 aplasta; conserva el volumen. */
  stretch: number;
  yaw: number;
  pitch: number;
  roll: number;
  headYaw: number;
  headPitch: number;
  headRoll: number;
  hipRoll: number;
  chestYaw: number;
  armR: number;
  armL: number;
  armRFwd: number;
  armLFwd: number;
  foreR: number;
  foreL: number;
  legR: number;
  legL: number;
  spread: number;
  visor: number;
  power: number;
  /** Puños: 0 mano abierta, 1 cerrada. */
  fistR: number;
  fistL: number;
}
const ZERO: Pose = {
  y: 0, stretch: 0, yaw: 0, pitch: 0, roll: 0, headYaw: 0, headPitch: 0, headRoll: 0, hipRoll: 0, chestYaw: 0,
  armR: 0, armL: 0, armRFwd: 0, armLFwd: 0, foreR: 0, foreL: 0, legR: 0, legL: 0, spread: 0, visor: 0, power: 0, fistR: 0, fistL: 0,
};
export const emptyPose = (): Pose => ({ ...ZERO });
export const POSE_KEYS = Object.keys(ZERO) as (keyof Pose)[];

interface Action {
  seconds: number;
  face: Expression;
  /** `t` va de 0 a 1. Devuelve lo que suma a la postura de reposo. */
  pose: (t: number, s: number) => Partial<Pose>;
}

const TAU = Math.PI * 2;
/** Sube, se mantiene y baja: para que ningún gesto empiece ni termine de golpe. */
const hold = (t: number, enter = 0.18, leave = 0.8) => smoothstep(0, enter, t) * (1 - smoothstep(leave, 1, t));
const pulse = (t: number, from: number, to: number) => (t <= from || t >= to ? 0 : Math.sin(((t - from) / (to - from)) * Math.PI));

/** Salto con anticipación (se agacha), vuelo, aterrizaje aplastado y recuperación. */
const hop = (t: number, height: number): Partial<Pose> => {
  const crouch = pulse(t, 0, 0.26), air = pulse(t, 0.22, 0.7), land = pulse(t, 0.68, 0.98);
  return {
    y: air * height, stretch: -0.2 * crouch + 0.14 * pulse(t, 0.2, 0.46) - 0.2 * land,
    armR: -0.35 * crouch + 1.7 * air + 0.3 * land, armL: -0.35 * crouch + 1.7 * air + 0.3 * land,
    legR: 0.5 * air, legL: -0.35 * air, headPitch: 0.16 * crouch - 0.22 * air + 0.14 * land, power: air,
  };
};
const both = (value: number) => ({ armR: value, armL: value });

export const ACTIONS = {
  wave: { seconds: 2, face: "happy", pose: (t) => { const k = hold(t); return { armR: 2.05 * k, foreR: (0.35 + Math.sin(t * TAU * 4) * 0.5) * k, headRoll: -0.16 * k, hipRoll: 0.07 * k, chestYaw: 0.1 * k, armL: -0.12 * k }; } },
  jump: { seconds: 1.15, face: "excited", pose: (t) => hop(t, 0.52) },
  flip: { seconds: 1.45, face: "excited", pose: (t) => ({ ...hop(t, 0.95), pitch: -TAU * smoothstep(0.24, 0.68, t) }) },
  spin: { seconds: 1.2, face: "happy", pose: (t) => ({ ...hop(t, 0.24), yaw: TAU * smoothstep(0.15, 0.75, t), ...both(0.7 * hold(t)) }) },
  turn: { seconds: 0.7, face: "happy", pose: (t) => ({ yaw: TAU * smoothstep(0, 0.9, t), y: 0.12 * Math.sin(t * Math.PI), stretch: -0.12 * pulse(t, 0, 0.25) + 0.08 * pulse(t, 0.25, 0.7) - 0.08 * pulse(t, 0.75, 1), ...both(0.4 * Math.sin(t * Math.PI)), power: Math.sin(t * Math.PI) * 0.7 }) },
  dance: { seconds: 3.4, face: "happy", pose: (t, s) => { const k = hold(t, 0.1, 0.9), b = s * TAU * 1.6; return { hipRoll: Math.sin(b) * 0.2 * k, y: Math.abs(Math.sin(b)) * 0.07 * k, stretch: Math.cos(b * 2) * 0.045 * k, armR: (0.9 + Math.sin(b) * 0.8) * k, armL: (0.9 - Math.sin(b) * 0.8) * k, foreR: 0.5 * k, foreL: 0.5 * k, headRoll: -Math.sin(b) * 0.17 * k, legR: Math.max(0, Math.sin(b)) * 0.4 * k, legL: Math.max(0, -Math.sin(b)) * 0.4 * k, chestYaw: Math.cos(b) * 0.2 * k, power: 0.3 * k }; } },
  cheer: { seconds: 2.5, face: "excited", pose: (t) => { const h = hop((t * 2.6) % 1, 0.4), k = 1 - smoothstep(0.86, 1, t); return { ...h, ...both(mix(1.85, 1.6, Math.abs(Math.sin(t * 20))) * k), y: (h.y ?? 0) * k, stretch: (h.stretch ?? 0) * k, power: 0.7 * k }; } },
  flex: { seconds: 2.1, face: "determined", pose: (t) => { const k = hold(t), p = Math.sin(t * TAU * 3) * 0.12; return { ...both((0.75 + p * 0.4) * k), foreR: (1.55 + p) * k, foreL: (1.55 + p) * k, fistR: k, fistL: k, stretch: 0.03 * k + p * 0.12 * k, chestYaw: 0.18 * k, headPitch: -0.1 * k, spread: 0.12 * k }; } },
  stretch: { seconds: 2.6, face: "content", pose: (t) => { const k = hold(t, 0.35, 0.7); return { ...both(2.15 * k), stretch: 0.13 * k, headPitch: -0.22 * k, roll: Math.sin(t * TAU) * 0.05 * k }; } },
  curious: { seconds: 2.2, face: "curious", pose: (t) => { const k = hold(t); return { headRoll: 0.3 * k, headYaw: Math.sin(t * TAU) * 0.35 * k, pitch: 0.1 * k, armR: 0.3 * k, foreR: 1.4 * k, armRFwd: 0.7 * k }; } },
  laugh: { seconds: 1.7, face: "excited", pose: (t, s) => { const k = hold(t), b = Math.sin(s * 26); return { pitch: 0.1 * k, y: Math.abs(b) * 0.025 * k, stretch: b * 0.03 * k, headPitch: -0.16 * k, ...both(-0.1 * k), foreR: 1.3 * k, foreL: 1.3 * k, armRFwd: 0.6 * k, armLFwd: 0.6 * k }; } },
  surprised: { seconds: 1.1, face: "surprised", pose: (t) => ({ y: 0.16 * pulse(t, 0.05, 0.4), stretch: 0.1 * pulse(t, 0.04, 0.35) - 0.1 * pulse(t, 0.36, 0.6), ...both(1.1 * hold(t, 0.12, 0.7)), headPitch: -0.12 * hold(t) }) },
  wink: { seconds: 1.4, face: "wink", pose: (t) => { const k = hold(t); return { headRoll: -0.22 * k, armR: 0.65 * k, foreR: 1.25 * k, armRFwd: 0.4 * k, hipRoll: 0.08 * k }; } },
  admire: { seconds: 2, face: "happy", pose: (t) => { const k = hold(t); return { headPitch: 0.24 * k, headYaw: Math.sin(t * TAU) * 0.4 * k, chestYaw: Math.sin(t * TAU) * 0.25 * k, armR: 0.25 * k, armL: 0.25 * k }; } },
  visor: { seconds: 2.4, face: "wink", pose: (t) => { const k = hold(t, 0.2, 0.75); return { visor: smoothstep(0.12, 0.3, t) * (1 - smoothstep(0.74, 0.92, t)), armR: 1.5 * k, foreR: 1.1 * k, armRFwd: 0.5 * k, headRoll: -0.1 * k }; } },
  land: { seconds: 0.75, face: "surprised", pose: (t) => ({ stretch: -0.32 * pulse(t, 0, 0.42) + 0.12 * pulse(t, 0.4, 0.75), ...both(0.95 * (1 - smoothstep(0.2, 0.9, t))), spread: 0.3 * pulse(t, 0, 0.5) }) },
  dizzy: { seconds: 1.9, face: "surprised", pose: (t, s) => { const k = 1 - smoothstep(0.55, 1, t); return { roll: Math.sin(s * 9) * 0.13 * k, headRoll: Math.sin(s * 9 + 0.9) * 0.24 * k, ...both(0.5 * k) }; } },
  sad: { seconds: 2.4, face: "sad", pose: (t) => { const k = hold(t); return { headPitch: 0.34 * k, stretch: -0.07 * k, ...both(-0.2 * k), headRoll: Math.sin(t * TAU) * 0.08 * k }; } },
  kick: { seconds: 1.3, face: "determined", pose: (t) => ({ legR: -0.8 * pulse(t, 0.05, 0.35) + 1.35 * pulse(t, 0.32, 0.72), pitch: -0.16 * pulse(t, 0.3, 0.7), armL: 0.9 * hold(t), armR: 0.4 * hold(t), chestYaw: -0.3 * pulse(t, 0.05, 0.35) + 0.3 * pulse(t, 0.35, 0.8), power: pulse(t, 0.3, 0.7) }) },
  race: { seconds: 2.4, face: "determined", pose: (t, s) => { const k = hold(t, 0.15, 0.85); return { pitch: 0.14 * k, armRFwd: 1.25 * k, armLFwd: 1.25 * k, foreR: 0.4 * k, foreL: 0.4 * k, roll: Math.sin(s * 3.2) * 0.16 * k, y: Math.abs(Math.sin(s * 34)) * 0.008 * k, headYaw: -Math.sin(s * 3.2) * 0.2 * k, stretch: -0.06 * k, power: 0.6 * k }; } },
  greet: { seconds: 1.9, face: "happy", pose: (t) => { const k = hold(t, 0.15, 0.85), h = hop(clamp(t * 1.8), 0.22); return { ...h, armR: (h.armR ?? 0) + 1.5 * k, foreR: (0.4 + Math.sin(t * TAU * 5) * 0.55) * k, headRoll: -0.18 * k }; } },
  look: { seconds: 2.8, face: "curious", pose: (t) => { const k = hold(t, 0.12, 0.88), s = Math.sin(t * TAU); return { headYaw: s * 0.62 * k, chestYaw: s * 0.16 * k, headPitch: -0.08 * k, y: 0.03 * pulse(t, 0.1, 0.5), stretch: 0.05 * k }; } },
  yawn: { seconds: 2.4, face: "asleep", pose: (t) => { const k = hold(t, 0.35, 0.65); return { headPitch: -0.28 * k, armR: 1.4 * k, foreR: 1.2 * k, stretch: 0.1 * k, headRoll: 0.1 * k }; } },
  hush: { seconds: 1.3, face: "sad", pose: (t) => { const k = hold(t); return { headPitch: 0.2 * k, stretch: -0.06 * k, ...both(-0.2 * k) }; } },
  recover: { seconds: 0.9, face: "content", pose: (t) => ({ stretch: -0.1 * pulse(t, 0, 0.5) + 0.05 * pulse(t, 0.5, 1), headPitch: 0.1 * pulse(t, 0, 0.7), headRoll: Math.sin(t * 26) * 0.1 * (1 - t) }) },
  cast: { seconds: 2.1, face: "determined", pose: (t) => { const g = smoothstep(0, 0.14, t) * (1 - smoothstep(0.4, 0.48, t)), r = smoothstep(0.4, 0.47, t) * (1 - smoothstep(0.72, 1, t)); return { armRFwd: 1.35 * g + 1.2 * r, armLFwd: 1.35 * g + 0.2 * r, foreR: 0.7 * g + 0.1 * r, foreL: 0.7 * g, armR: 0.3 * g + 0.75 * r, armL: 0.3 * g + 0.4 * r, stretch: -0.13 * g + 0.1 * r, pitch: -0.08 * g + 0.16 * r, chestYaw: 0.2 * g - 0.35 * r, headPitch: 0.1 * g - 0.1 * r, power: 0.5 * g + r }; } },
  guard: { seconds: 3.4, face: "determined", pose: (t) => { const k = hold(t, 0.08, 0.9); return { ...both(0.95 * k), armRFwd: 0.5 * k, armLFwd: 0.5 * k, foreR: 0.35 * k, foreL: 0.35 * k, stretch: -0.05 * k, spread: 0.4 * k, power: 0.4 * k }; } },
  dash: { seconds: 2.3, face: "excited", pose: (t, s) => { const c = pulse(t, 0, 0.18), k = smoothstep(0.16, 0.22, t) * (1 - smoothstep(0.84, 0.95, t)), b = Math.sin(s * 34); return { stretch: -0.2 * c - 0.05 * k, pitch: 0.2 * k, legR: b * 1.05 * k, legL: -b * 1.05 * k, armRFwd: (0.4 - b * 0.9) * k, armLFwd: (0.4 + b * 0.9) * k, fistR: k, fistL: k, y: Math.abs(b) * 0.04 * k, power: k }; } },
  whirl: { seconds: 3.1, face: "excited", pose: (t) => { const k = hold(t, 0.12, 0.86); return { yaw: TAU * 7 * smoothstep(0.04, 0.92, t), ...both(1.15 * k), stretch: 0.1 * k, y: 0.16 * k, power: k }; } },
  soar: { seconds: 4.9, face: "excited", pose: (t) => { const k = hold(t, 0.12, 0.88), c = pulse(t, 0, 0.12); return { stretch: -0.2 * c + 0.05 * k, ...both(0.75 * k), pitch: 0.12 * k, legR: -0.35 * k, legL: -0.2 * k, power: k }; } },
  inhale: { seconds: 2.6, face: "determined", pose: (t) => { const g = smoothstep(0, 0.25, t) * (1 - smoothstep(0.3, 0.38, t)), r = smoothstep(0.32, 0.4, t) * (1 - smoothstep(0.84, 0.98, t)); return { headPitch: -0.55 * g + 0.12 * r, stretch: 0.12 * g - 0.1 * r, pitch: -0.1 * g + 0.05 * r, ...both(1.1 * g + 0.5 * r), power: 0.4 * g + r }; } },
  slash: { seconds: 2.8, face: "determined", pose: (t) => { const k = hold(t, 0.12, 0.88), a = pulse(t, 0.3, 0.46), b = pulse(t, 0.53, 0.7); return { armR: (0.9 + a * 0.9) * k, armRFwd: 0.7 * k, foreR: 0.3 * k, armL: 0.35 * k, armLFwd: b * 0.8, chestYaw: (b - a) * 0.4, pitch: (a + b) * 0.12, spread: 0.25 * k, fistR: k, legR: a * 0.4, power: a + b }; } },
  nova: { seconds: 2.9, face: "effort", pose: (t) => { const g = smoothstep(0, 0.3, t) * (1 - smoothstep(0.37, 0.41, t)), r = smoothstep(0.38, 0.42, t) * (1 - smoothstep(0.65, 0.95, t)); return { stretch: -0.16 * g + 0.1 * r, armRFwd: 0.9 * g, armLFwd: 0.9 * g, foreR: 1.2 * g, foreL: 1.2 * g, ...both(1.7 * r - 0.1 * g), headPitch: 0.16 * g - 0.18 * r, spread: 0.3 * r, power: g * 0.4 + r }; } },
  howl: { seconds: 2.8, face: "determined", pose: (t) => { const g = pulse(t, 0, 0.26), r = smoothstep(0.2, 0.3, t) * (1 - smoothstep(0.76, 0.96, t)); return { headPitch: 0.25 * g - 0.62 * r, stretch: -0.09 * g + 0.07 * r, chestYaw: Math.sin(t * TAU * 2) * 0.05 * r, power: r * 0.7 }; } },
  rebirth: { seconds: 4.9, face: "content", pose: (t) => { const g = smoothstep(0, 0.22, t) * (1 - smoothstep(0.42, 0.48, t)), r = smoothstep(0.48, 0.54, t) * (1 - smoothstep(0.84, 1, t)); return { headPitch: 0.45 * g - 0.3 * r, stretch: -0.16 * g + 0.08 * r, ...both(-0.4 * g + 1.7 * r), power: r }; } },
} as const satisfies Record<string, Action>;
export type ActionName = keyof typeof ACTIONS;

interface Running {
  name: ActionName;
  time: number;
  speed: number;
  priority: Priority;
}

/** Estado sostenido: lo que hace mientras dura la situación. */
export type Mood = "idle" | "asleep" | "held" | "falling" | "petted" | "charging";

/** Quién puede interrumpir a quién. Lo igual o más importante reemplaza; lo menor espera su turno. */
export const PRIORITY = { idle: 0, reaction: 1, event: 2, power: 3, transform: 4 } as const;
export type Priority = (typeof PRIORITY)[keyof typeof PRIORITY];

/** Gestos de reposo y qué rasgo del ADN los hace más frecuentes. */
const IDLE_ACTIONS: readonly [ActionName, keyof CreatureDna][] = [
  ["look", "curiosidad"], ["curious", "curiosidad"], ["wave", "alegria"], ["laugh", "alegria"], ["dance", "alegria"], ["jump", "energia"], ["spin", "energia"],
  ["flex", "valentia"], ["wink", "valentia"], ["stretch", "dominio"], ["yawn", "dominio"],
];

/**
 * Director de animación. Mezcla cuatro capas: respiración y peso (siempre),
 * estado sostenido, un gesto con prioridad y lo que añade quien lo usa
 * (mirada, muelles). La postura final siempre se alcanza suavizada, así que
 * cualquier interrupción se funde en lugar de cortar.
 */
export class Animator {
  mood: Mood = "idle";
  /** Etapas jóvenes se mueven más rápido. */
  tempo = 1;
  calm = false;
  readonly pose = emptyPose();
  face: Expression = "neutral";
  blink = 0;
  /** Cómo sostiene la mano derecha lo que lleva; null si va vacía. */
  carry: Carry | null = null;
  /** Gestos propios de la ropa puesta; se mezclan con los de reposo. */
  special: readonly ActionName[] = [];
  private action: Running | null = null;
  /** Pose fija del estudio: el gesto se detiene en su mejor instante. */
  still: { name: ActionName; at: number } | null = null;
  /** Expresión elegida a mano; manda sobre la del gesto. */
  mask: Expression | null = null;
  private time = Math.random() * 20;
  private nextBlink = 1.4;
  private nextIdle = 4;
  private last: ActionName | null = null;
  private readonly target = emptyPose();
  private shift = 0;
  private dna: CreatureDna = { energia: 0.6, curiosidad: 0.6, valentia: 0.5, alegria: 0.6, dominio: 0.4 };

  setDna(dna: CreatureDna) {
    this.dna = dna;
  }

  /** Devuelve si el gesto empezó: uno en curso más importante lo rechaza. */
  play(name: ActionName, priority: Priority = PRIORITY.reaction, speed = 1): boolean {
    if (this.action && this.action.priority > priority) return false;
    this.action = { name, time: 0, speed, priority };
    // Una criatura enérgica descansa menos entre gestos.
    this.nextIdle = ACTIONS[name].seconds / speed + (2 + Math.random() * 6) * mix(1.5, 0.6, this.dna.energia);
    return true;
  }

  get current(): ActionName | null {
    return this.action?.name ?? null;
  }

  /** Sorteo con peso: el carácter decide qué hace cuando nadie la mira. */
  private pick(): ActionName {
    const pool = [...IDLE_ACTIONS.map(([name, trait]) => [name, 0.25 + this.dna[trait] ** 2] as const), ...this.special.map((name) => [name, 1.3] as const)].filter(([name]) => name !== this.last);
    let roll = Math.random() * pool.reduce((sum, [, weight]) => sum + weight, 0);
    for (const [name, weight] of pool) if ((roll -= weight) <= 0) return name;
    return "look";
  }

  stop() {
    this.action = null;
  }

  get busy() {
    return this.action !== null;
  }

  update(dt: number) {
    const rate = this.tempo * mix(0.86, 1.14, this.dna.energia) * (this.calm ? 0.35 : 1);
    this.time += dt * rate;
    const s = this.time, p = this.target, scale = this.calm ? 0.35 : mix(1.2, 0.85, this.dna.dominio);
    Object.assign(p, ZERO);

    // Respiración, peso que cambia de pierna y cabeza que nunca está quieta del todo.
    const breath = Math.sin(s * 2.1);
    this.shift = mix(this.shift, Math.sin(s * 0.37) + Math.sin(s * 0.23 + 2) * 0.6, 1 - Math.exp(-dt * 2));
    p.stretch = breath * 0.016;
    p.armR = -0.42 + breath * 0.045;
    p.armL = -0.42 + Math.sin(s * 2.1 + 0.4) * 0.045;
    p.foreR = p.foreL = 0.16;
    p.fistR = p.fistL = 0.22 + breath * 0.05;
    p.hipRoll = this.shift * 0.035 * scale;
    p.headRoll = (Math.sin(s * 0.83) * 0.035 - this.shift * 0.03) * scale;
    p.headYaw = (Math.sin(s * 0.51) * 0.09 + Math.sin(s * 0.29 + 1) * 0.07) * scale;
    p.headPitch = Math.sin(s * 0.67 + 2) * 0.035 * scale;
    this.face = "neutral";

    if (this.mood === "asleep") {
      p.headPitch = 0.3 + breath * 0.03;
      p.headRoll = 0.12;
      p.armR = p.armL = -0.5;
      this.face = "asleep";
    } else if (this.mood === "held") {
      const kick = Math.sin(s * 11) * scale;
      p.armR = 1.5 + kick * 0.16;
      p.armL = 1.5 - kick * 0.16;
      p.legR = 0.42 + kick * 0.3;
      p.legL = 0.42 - kick * 0.3;
      p.stretch = 0.07;
      p.headPitch = -0.14;
      this.face = "surprised";
    } else if (this.mood === "falling") {
      p.armR = 1.9 + Math.sin(s * 24) * 0.2 * scale;
      p.armL = 1.9 - Math.sin(s * 24) * 0.2 * scale;
      p.legR = 0.5;
      p.legL = -0.3;
      p.power = 0.8;
      this.face = "scared";
    } else if (this.mood === "petted") {
      p.headRoll = Math.sin(s * 3.4) * 0.12 * scale;
      p.headPitch = 0.1;
      p.stretch = -0.035 + Math.sin(s * 6.8) * 0.012;
      p.armR = p.armL = -0.2;
      p.foreR = p.foreL = 0.9;
      this.face = "content";
    } else if (this.mood === "charging") {
      p.stretch = -0.16 + Math.sin(s * 46) * 0.012 * scale;
      p.armR = p.armL = -0.6;
      p.foreR = p.foreL = 0.5;
      p.headPitch = 0.12;
      p.power = 0.4;
      this.face = "determined";
    } else if (!this.action && !this.calm && !this.still) {
      this.nextIdle -= dt;
      if (this.nextIdle <= 0) {
        this.last = this.pick();
        this.play(this.last, PRIORITY.idle);
      }
    }

    if (this.still) {
      const { name, at } = this.still, action: Action = ACTIONS[name], extra = action.pose(at, at * action.seconds);
      for (const key of POSE_KEYS) p[key] += extra[key] ?? 0;
      this.face = action.face;
      this.action = null;
    } else if (this.action) {
      const { name, speed } = this.action;
      const action: Action = ACTIONS[name];
      this.action.time += dt * speed;
      const t = clamp(this.action.time / action.seconds);
      const extra = action.pose(t, this.action.time);
      const bounce = mix(0.86, 1.2, this.dna.energia);
      for (const key of POSE_KEYS) p[key] += (extra[key] ?? 0) * (key === "y" ? bounce : 1) * (this.calm && (key === "y" || key === "yaw" || key === "pitch") ? 0.12 : 1);
      if (this.mood === "idle" && t < 0.92) this.face = action.face;
      if (t >= 1) this.action = null;
    }

    if (this.carry) {
      // Lo que lleva no se suelta nunca: ni al saltar, ni en el aire, ni con un gesto que use ese brazo.
      const { arm, fist } = this.carry;
      p.fistR = fist;
      if (arm) {
        p.armRFwd = arm.fwd;
        p.armR = arm.raise;
        p.foreR = arm.bend;
      }
    }
    if (this.mask) this.face = this.mask;

    // Una vuelta completa termina donde empezó: se resta el giro para no desenrollarlo.
    for (const key of ["yaw", "pitch"] as const) if (Math.abs(this.pose[key] - p[key]) > Math.PI) this.pose[key] += Math.round((p[key] - this.pose[key]) / TAU) * TAU;
    const quick = 1 - Math.exp(-dt * 20), soft = 1 - Math.exp(-dt * 13);
    for (const key of POSE_KEYS) this.pose[key] = mix(this.pose[key], p[key], key === "y" || key === "yaw" || key === "pitch" || key === "stretch" ? quick : soft);

    this.nextBlink -= dt;
    if (this.nextBlink <= 0) this.nextBlink = Math.random() < 0.2 ? 0.28 : 1.8 + Math.random() * 3.4;
    this.blink = this.mood === "asleep" || this.still || this.mask ? 0 : clamp(1 - Math.abs(this.nextBlink - 0.08) / 0.08);
  }
}

/** Muelle amortiguado para lo que cuelga y persigue al cuerpo. */
export class Spring {
  value = 0;
  velocity = 0;
  constructor(private readonly stiffness: number, private readonly damping: number) {}
  step(target: number, dt: number) {
    const h = Math.min(dt, 1 / 30);
    this.velocity += ((target - this.value) * this.stiffness - this.velocity * this.damping) * h;
    this.value = MathUtils.clamp(this.value + this.velocity * h, -2, 2);
    return this.value;
  }
}
