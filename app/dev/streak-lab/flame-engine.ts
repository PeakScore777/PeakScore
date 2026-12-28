/**
 * Motor de la mascota de racha (canvas 2D, sin dependencias).
 *
 * Unidades del mundo: la ilustración original `streak-frozen.webp` se trata
 * como un lienzo de 768×768. El origen es la base de la llama dentro del hielo
 * y el eje Y crece hacia arriba para la física. La llama viva comparte silueta
 * y ojos con la llama del hielo, así que al romperse el bloque es el MISMO
 * personaje el que sale.
 *
 * El motor es el único reloj: no hay temporizadores en React, de modo que una
 * celebración antigua nunca puede pisar a una nueva.
 */

import { ANCHORS, GARMENTS } from "./flame-outfits";
import type { GarmentSlot, Look } from "./streak-catalog";

export type StreakPhase = "frozen" | "celebrating" | "active";

export interface FlameEngineOptions {
  reducedMotion: boolean;
  onPhase: (phase: StreakPhase) => void;
  /** Etapa recién alcanzada al evolucionar; null cuando termina su anuncio. */
  onEvolve: (tierIndex: number | null) => void;
}

type Vec = readonly [number, number];
type Rgb = readonly [number, number, number];
type Mode = "loading" | "ice" | "charging" | "alive" | "freezing";
type Mood = "calm" | "happy" | "laugh" | "grabbed" | "dizzy" | "sleepy" | "scared";
type ParticleKind = "ember" | "star" | "chip" | "snow" | "puff" | "confetti";

interface Particle {
  kind: ParticleKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  spin: number;
  age: number;
  life: number;
  color: Rgb;
}

interface Shard {
  sprite: HTMLCanvasElement;
  /** Centro del fragmento en reposo (unidades, Y hacia arriba). */
  hx: number;
  hy: number;
  w: number;
  h: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  spin: number;
  flip: number;
  flipSpeed: number;
  age: number;
  /** Punto de partida cuando el hielo se vuelve a formar. */
  sx: number;
  sy: number;
  sr: number;
  delay: number;
}

interface Palette {
  outerTop: Rgb;
  outerBottom: Rgb;
  line: Rgb;
  mid: Rgb;
  innerTop: Rgb;
  innerBottom: Rgb;
  eye: Rgb;
  spark: Rgb;
}

/* ---------------------------------------------------------------- */
/* Constantes                                                         */
/* ---------------------------------------------------------------- */

const ART = 768;
/** Píxeles reales por unidad en las texturas del hielo (nitidez en retina). */
const RES = 1.5;
const BASE_X = 384;
const BASE_Y = 605;
const FLAME_H = 418;
const GRAVITY = 2700;
const STEP = 1 / 120;

const ICE_CENTER: Vec = [384, 400];
const EYE_L: Vec = [337, 487];
const EYE_R: Vec = [431, 487];

// Siluetas (puntos de Bézier cúbica) calcadas de la llama del hielo.
const OUTER: readonly Vec[] = [
  [384, 605],
  [290, 605], [200, 548], [200, 446],
  [200, 372], [252, 326], [312, 293],
  [302, 312], [304, 326], [316, 334],
  [352, 306], [412, 262], [401, 187],
  [458, 214], [494, 262], [494, 326],
  [494, 352], [484, 368], [491, 388],
  [498, 410], [517, 408], [522, 384],
  [549, 408], [563, 438], [563, 470],
  [563, 552], [478, 605], [384, 605],
];

const INNER: readonly Vec[] = [
  [374, 590],
  [300, 590], [248, 552], [248, 490],
  [248, 446], [274, 414], [311, 392],
  [305, 408], [309, 419], [318, 424],
  [350, 408], [408, 384], [413, 331],
  [410, 392], [492, 408], [492, 492],
  [492, 554], [442, 590], [374, 590],
];

const TIPS: readonly { at: Vec; spread: number; rise: number; speed: number; seed: number }[] = [
  { at: [312, 293], spread: 46, rise: 46, speed: 1.5, seed: 0.3 },
  { at: [401, 187], spread: 84, rise: 64, speed: 1.15, seed: 0 },
  { at: [522, 384], spread: 40, rise: 40, speed: 1.75, seed: 0.62 },
];

const ICE_PALETTE: Palette = {
  outerTop: [142, 207, 244], outerBottom: [92, 170, 226], line: [74, 142, 208], mid: [168, 220, 247],
  innerTop: [214, 240, 252], innerBottom: [180, 224, 247], eye: [31, 60, 105], spark: [150, 212, 248],
};

/** La llama evoluciona con los días: color, tamaño e intensidad. */
export const TIERS = [
  { from: 0, name: "Chispa", scale: 0.86, heat: 0.0 },
  { from: 7, name: "Llama", scale: 0.96, heat: 0.12 },
  { from: 30, name: "Hoguera", scale: 1.04, heat: 0.24 },
  { from: 100, name: "Volcán", scale: 1.1, heat: 0.34 },
  { from: 365, name: "Leyenda", scale: 1.15, heat: 0.42 },
] as const;

const TIER_PALETTES: readonly Palette[] = [
  {
    outerTop: [255, 196, 20], outerBottom: [255, 160, 0], line: [240, 138, 0], mid: [255, 222, 48],
    innerTop: [255, 250, 214], innerBottom: [255, 238, 150], eye: [92, 42, 0], spark: [255, 190, 20],
  },
  {
    outerTop: [255, 158, 18], outerBottom: [255, 118, 0], line: [230, 92, 0], mid: [255, 200, 36],
    innerTop: [255, 247, 205], innerBottom: [255, 228, 130], eye: [92, 34, 0], spark: [255, 160, 16],
  },
  {
    outerTop: [255, 112, 32], outerBottom: [244, 62, 22], line: [208, 40, 10], mid: [255, 166, 34],
    innerTop: [255, 242, 196], innerBottom: [255, 212, 112], eye: [90, 22, 4], spark: [255, 118, 28],
  },
  {
    outerTop: [255, 70, 84], outerBottom: [214, 24, 82], line: [172, 12, 70], mid: [255, 128, 62],
    innerTop: [255, 236, 200], innerBottom: [255, 196, 122], eye: [84, 8, 30], spark: [255, 82, 88],
  },
  {
    outerTop: [176, 84, 255], outerBottom: [108, 44, 232], line: [82, 26, 190], mid: [255, 104, 178],
    innerTop: [255, 240, 214], innerBottom: [255, 206, 170], eye: [52, 14, 96], spark: [196, 110, 255],
  },
];

/** Lo que cambia de cuerpo en cada etapa, no solo de color. */
interface Form {
  /** Cuánto suben o bajan las puntas izquierda, central y derecha. */
  tips: Rgb;
  eyes: number;
  /** Segunda llama por detrás. */
  mane: number;
  /** Brasas en órbita. */
  orbit: number;
  wings: number;
}

const FORMS: readonly Form[] = [
  { tips: [-46, -92, -40], eyes: 1.24, mane: 0, orbit: 0, wings: 0 },
  { tips: [0, 0, 0], eyes: 1, mane: 0, orbit: 0, wings: 0 },
  { tips: [34, 14, 30], eyes: 1, mane: 0, orbit: 1, wings: 0 },
  { tips: [44, 26, 44], eyes: 1, mane: 1, orbit: 1, wings: 0 },
  { tips: [44, 40, 44], eyes: 1.04, mane: 1, orbit: 1, wings: 1 },
];

function mixForm(a: Form, b: Form, t: number): Form {
  return {
    tips: mix(a.tips, b.tips, t),
    eyes: lerp(a.eyes, b.eyes, t),
    mane: lerp(a.mane, b.mane, t),
    orbit: lerp(a.orbit, b.orbit, t),
    wings: lerp(a.wings, b.wings, t),
  };
}

/** Silueta de luz durante la evolución. */
const GLOW: Palette = {
  outerTop: [255, 238, 150], outerBottom: [255, 226, 110], line: [255, 190, 40], mid: [255, 248, 206],
  innerTop: [255, 254, 240], innerBottom: [255, 250, 222], eye: [255, 240, 190], spark: [255, 206, 70],
};

const SKINS: Record<string, Palette> = {
  mint: {
    outerTop: [70, 222, 160], outerBottom: [12, 178, 128], line: [6, 134, 98], mid: [150, 244, 186],
    innerTop: [245, 255, 244], innerBottom: [206, 250, 218], eye: [6, 62, 52], spark: [52, 208, 148],
  },
  ocean: {
    outerTop: [48, 176, 255], outerBottom: [22, 106, 240], line: [14, 74, 190], mid: [104, 220, 255],
    innerTop: [242, 252, 255], innerBottom: [200, 238, 255], eye: [10, 36, 92], spark: [56, 170, 255],
  },
  gum: {
    outerTop: [255, 128, 190], outerBottom: [248, 72, 156], line: [198, 36, 116], mid: [255, 178, 214],
    innerTop: [255, 246, 250], innerBottom: [255, 220, 236], eye: [98, 10, 58], spark: [255, 110, 180],
  },
  night: {
    outerTop: [74, 78, 150], outerBottom: [32, 34, 84], line: [16, 17, 50], mid: [126, 108, 226],
    innerTop: [232, 228, 255], innerBottom: [186, 176, 250], eye: [20, 18, 58], spark: [140, 120, 255],
  },
  gold: {
    outerTop: [255, 214, 82], outerBottom: [214, 146, 12], line: [152, 94, 0], mid: [255, 238, 150],
    innerTop: [255, 253, 236], innerBottom: [255, 240, 186], eye: [84, 50, 0], spark: [255, 212, 70],
  },
};

function hsl(h: number, sat: number, l: number): Rgb {
  const f = (n: number) => {
    const k = (((n + h / 30) % 12) + 12) % 12;
    return 255 * (l - sat * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
  };
  return [f(0), f(8), f(4)];
}

function skinPalette(id: string, time: number): Palette | null {
  if (id !== "rainbow") return SKINS[id] ?? null;
  const h = time * 46 - 60;
  return {
    outerTop: hsl(h, 0.95, 0.62), outerBottom: hsl(h + 75, 0.92, 0.57), line: hsl(h + 75, 0.8, 0.38), mid: hsl(h + 38, 1, 0.72),
    innerTop: [255, 253, 246], innerBottom: hsl(h + 38, 1, 0.91), eye: [58, 24, 84], spark: hsl(h, 0.95, 0.62),
  };
}

const EVOLVE_REVEAL = 1.95;
const EVOLVE_END = 4.4;

export function tierIndexFor(streak: number): number {
  let index = 0;
  TIERS.forEach((tier, i) => {
    if (streak >= tier.from) index = i;
  });
  return index;
}

/* ---------------------------------------------------------------- */
/* Utilidades                                                         */
/* ---------------------------------------------------------------- */

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const rand = (lo: number, hi: number) => lo + Math.random() * (hi - lo);
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const css = (c: Rgb, alpha = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${alpha})`;
const smooth = (t: number) => {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
};

function mixPalette(a: Palette, b: Palette, t: number): Palette {
  return {
    outerTop: mix(a.outerTop, b.outerTop, t),
    outerBottom: mix(a.outerBottom, b.outerBottom, t),
    line: mix(a.line, b.line, t),
    mid: mix(a.mid, b.mid, t),
    innerTop: mix(a.innerTop, b.innerTop, t),
    innerBottom: mix(a.innerBottom, b.innerBottom, t),
    eye: mix(a.eye, b.eye, t),
    spark: mix(a.spark, b.spark, t),
  };
}

const FROST: Palette = {
  outerTop: [226, 243, 253], outerBottom: [200, 230, 249], line: [140, 192, 234], mid: [238, 248, 254],
  innerTop: [250, 253, 255], innerBottom: [234, 246, 253], eye: [48, 58, 84], spark: [200, 230, 250],
};

/** Del fuego al hielo pasando por escarcha blanca (mezclarlos directamente da gris). */
function chillPalette(warm: Palette, t: number): Palette {
  return t < 0.4 ? mixPalette(warm, FROST, t / 0.4) : mixPalette(FROST, ICE_PALETTE, (t - 0.4) / 0.6);
}

function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(w));
  canvas.height = Math.max(1, Math.round(h));
  return canvas;
}

function silhouette(points: readonly Vec[]): Path2D {
  const path = new Path2D();
  path.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i + 2 < points.length; i += 3) {
    path.bezierCurveTo(points[i][0], points[i][1], points[i + 1][0], points[i + 1][1], points[i + 2][0], points[i + 2][1]);
  }
  return path;
}

/** Resorte amortiguado escalar. */
class Spring {
  value: number;
  velocity = 0;
  constructor(value: number, private stiffness: number, private damping: number) {
    this.value = value;
  }
  step(target: number, dt: number) {
    this.velocity += ((target - this.value) * this.stiffness - this.velocity * this.damping) * dt;
    this.value += this.velocity * dt;
  }
}

/* ---------------------------------------------------------------- */
/* Motor                                                              */
/* ---------------------------------------------------------------- */

const WEAR_ORDER: readonly GarmentSlot[] = ["back", "feet", "top", "neck", "face", "hat"];

export class FlameEngine {
  private ctx: CanvasRenderingContext2D;
  private raf = 0;
  private last = 0;
  private acc = 0;
  private time = 0;
  private disposed = false;

  private width = 1;
  private height = 1;
  private dpr = 1;
  private unit = 1;
  private baseUnit = 1;
  private groundFrac = new Spring(0.86, 60, 15);
  private zoom = new Spring(1, 130, 21);

  private mode: Mode = "loading";
  private pending: "celebrate" | "active" | null = null;
  private modeTime = 0;
  private phase: StreakPhase = "frozen";
  private celebrationLeft = 0;
  private celebrationLength = 2.8;
  private streak = 0;
  private particlesOn = true;

  // Hielo
  private iceArt: HTMLCanvasElement | null = null;
  private iceLayer: HTMLCanvasElement | null = null;
  private shards: Shard[] = [];
  private cracks: { a: Vec; b: Vec; at: number }[] = [];
  private crack = 0;
  private crackTarget = 0;
  private iceShake = 0;
  private iceTilt = new Spring(0, 190, 11);
  private iceSquash = new Spring(1, 260, 13);
  private innerGlow = 0;

  // Cuerpo de la llama
  private x = 0;
  private y = 0;
  private vx = 0;
  private vy = 0;
  private squash = new Spring(1, 250, 12);
  private lean = new Spring(0, 120, 11);
  private lagX = new Spring(0, 92, 7);
  private lagY = new Spring(0, 120, 9);
  private size = new Spring(0.9, 90, 12);
  private lookX = new Spring(0, 110, 17);
  private lookY = new Spring(0, 110, 17);
  private heat = 0;
  private flare = 0;
  private chill = 0;
  private palette: Palette = TIER_PALETTES[0];
  private form: Form = FORMS[0];
  /** Etapa que se ve; `streak` puede ir por delante hasta que evoluciona. */
  private shown = 0;
  private evolveQueued = false;
  /** Segundos de evolución en curso; -1 si no hay ninguna. */
  private evolveTime = -1;
  private look: Look = {};
  private wearPop: Partial<Record<GarmentSlot, number>> = {};
  private tipClock = TIPS.map((t) => t.seed);

  // Expresión y comportamiento
  private mood: Mood = "calm";
  private moodLeft = 0;
  private blink = 0;
  private nextBlink = 2;
  private idle = 0;
  private nextIdle = 4;
  private homeWait = 0;
  private pokes = 0;
  private pokeWindow = 0;
  private petting = 0;
  private anticipate = 0;
  private firstLanding = false;

  // Puntero
  private pointer = { x: 0, y: 260, inside: false, down: false, moved: 0, px: 0, py: 0 };
  private held = false;
  private grab: Vec = [0, 0];

  // Efectos
  private particles: Particle[] = [];
  private rings: { x: number; y: number; age: number; life: number; size: number; color: Rgb }[] = [];
  private flash = 0;
  private shake = 0;
  private hitStop = 0;
  private emberDebt = 0;
  private snowDebt = 0;

  constructor(private canvas: HTMLCanvasElement, private options: FlameEngineOptions) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D no disponible");
    this.ctx = ctx;
  }

  /* ---------------- API pública ---------------- */

  async load(iceSrc: string) {
    const image = new Image();
    image.src = iceSrc;
    await image.decode();
    if (this.disposed) return;
    this.iceArt = this.prepareIce(image);
    this.buildFracture();
    this.mode = "ice";
    const pending = this.pending;
    this.pending = null;
    if (pending === "celebrate") this.wake();
    if (pending === "active") this.goActive();
  }

  start() {
    this.last = performance.now();
    const loop = (now: number) => {
      if (this.disposed) return;
      const elapsed = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      if (this.hitStop > 0) {
        this.hitStop -= elapsed;
      } else {
        this.acc += elapsed;
        while (this.acc >= STEP) {
          this.step(STEP);
          this.acc -= STEP;
        }
      }
      this.draw();
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
  }

  resize(width: number, height: number) {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.baseUnit = Math.min((this.height * 0.8) / 560, (this.width * 0.86) / 520);
    this.unit = this.baseUnit * this.zoom.value;
  }

  setReducedMotion(reduced: boolean) {
    this.options.reducedMotion = reduced;
  }

  setStreak(streak: number) {
    this.streak = streak;
    const next = tierIndexFor(streak);
    if (this.mode === "alive" && next > this.shown) {
      this.evolveQueued = true;
      return;
    }
    this.stopEvolving();
    this.shown = next;
  }

  setLook(look: Look) {
    for (const slot of WEAR_ORDER) {
      if (look[slot] && look[slot] !== this.look[slot]) {
        this.wearPop[slot] = 1;
        if (this.mode === "alive") {
          this.emit("star", 5, this.x, this.y - ANCHORS[slot][1] + 20, 420, this.palette.spark);
          this.setMood("happy", 0.9);
          this.squash.velocity += 2.6;
        }
      }
    }
    if (look.color !== this.look.color && this.mode === "alive") this.ignite(0.35);
    this.look = look;
  }

  /** Repite la evolución hacia la etapa actual desde la anterior. */
  replayEvolution() {
    const target = tierIndexFor(this.streak);
    if (this.mode !== "alive") {
      this.goActive();
    }
    if (target === 0 || this.mode !== "alive") return;
    this.stopEvolving();
    this.shown = target - 1;
    this.form = FORMS[this.shown];
    this.evolveQueued = true;
  }

  /** Retrato fijo para las miniaturas: mismo dibujo que la llama viva. */
  static portrait(canvas: HTMLCanvasElement, streak: number, look: Look) {
    const engine = new FlameEngine(canvas, { reducedMotion: true, onPhase: () => {}, onEvolve: () => {} });
    const tier = tierIndexFor(streak);
    engine.shown = tier;
    engine.form = FORMS[tier];
    engine.look = look;
    engine.time = 1.1;
    engine.palette = (look.color && skinPalette(look.color, 1.1)) || TIER_PALETTES[tier];
    engine.size.value = TIERS[tier].scale;
    const ctx = engine.ctx;
    const k = canvas.height / 610;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(k, 0, 0, k, canvas.width / 2, canvas.height * 0.93);
    engine.drawFlame();
  }

  setCelebrationMs(ms: number) {
    this.celebrationLength = ms / 1000;
  }

  setParticles(on: boolean) {
    this.particlesOn = on;
    if (!on) this.particles = [];
  }

  /** Despierta la llama: el hielo tiembla, se agrieta y revienta. */
  wake() {
    if (this.mode === "loading") {
      this.pending = "celebrate";
      return;
    }
    if (this.mode === "alive") {
      this.celebrate();
      return;
    }
    if (this.mode === "charging") return;
    if (this.options.reducedMotion) {
      this.burst();
      return;
    }
    this.shards.forEach((s) => this.resetShard(s));
    this.mode = "charging";
    this.modeTime = 0;
  }

  /** Repite la celebración sin volver a pasar por el hielo. */
  celebrate() {
    if (this.mode !== "alive") {
      this.wake();
      return;
    }
    this.held = false;
    if (this.evolveTime >= 0) {
      // Una sola secuencia a la vez: la evolución espera a que acabe el número.
      const revealed = this.evolveTime >= EVOLVE_REVEAL;
      this.stopEvolving();
      this.evolveQueued = !revealed;
    }
    this.celebrationLeft = this.celebrationLength;
    this.setPhase("celebrating");
    this.anticipate = this.options.reducedMotion ? 0 : 0.22;
    this.setMood("happy", 0.4);
    if (this.options.reducedMotion) this.ignite(0.4);
  }

  goActive() {
    if (this.mode === "loading") {
      this.pending = "active";
      return;
    }
    if (this.mode !== "alive") {
      this.becomeAlive();
      this.shards.forEach((s) => (s.age = 99));
      this.squash.value = 0.7;
    }
    this.celebrationLeft = 0;
    this.anticipate = 0;
    this.setPhase("active");
  }

  freeze() {
    this.pending = null;
    this.stopEvolving();
    this.shown = tierIndexFor(this.streak);
    this.celebrationLeft = 0;
    this.anticipate = 0;
    this.held = false;
    this.setPhase("frozen");
    if (this.mode === "alive") {
      this.mode = this.options.reducedMotion ? "ice" : "freezing";
      this.modeTime = 0;
      this.crack = 0;
      this.crackTarget = 0;
      this.innerGlow = 0;
      this.scatterShards();
      this.setMood("scared", 9);
    } else if (this.mode === "charging" || this.mode === "ice") {
      this.mode = "ice";
      this.crackTarget = 0;
      this.crack = 0;
      this.innerGlow = 0;
    }
  }

  /** Toque desde teclado o lector de pantalla. */
  poke() {
    if (this.mode === "ice") this.hitIce(0, 210);
    else if (this.mode === "alive") this.pokeFlame(0, 200);
  }

  pointerMove(clientX: number, clientY: number): boolean {
    const [ux, uy] = this.toWorld(clientX, clientY);
    const p = this.pointer;
    const moved = p.inside ? Math.hypot(ux - p.x, uy - p.y) : 0;
    p.x = ux;
    p.y = uy;
    p.inside = true;
    this.idle = 0;
    if (this.mood === "sleepy") this.setMood("happy", 0.8);
    const over = this.hit(ux, uy);
    if (p.down) p.moved += moved;
    if (this.mode === "alive" && !p.down && over) {
      // Acariciarla: mover el cursor por encima sin pulsar.
      this.petting = Math.min(900, this.petting + moved);
      if (this.petting > 520 && this.mood !== "laugh") this.setMood("happy", 0.7);
    }
    if (this.mode === "alive" && p.down && !this.held && p.moved > 14 && !(this.evolveTime >= 0 && this.evolveTime < EVOLVE_REVEAL)) {
      this.held = true;
      this.setMood("grabbed", 99);
    }
    return over;
  }

  /** Devuelve true si se ha tocado la mascota (para bloquear el scroll táctil). */
  pointerDown(clientX: number, clientY: number): boolean {
    const [ux, uy] = this.toWorld(clientX, clientY);
    this.pointer.x = ux;
    this.pointer.y = uy;
    this.pointer.inside = true;
    this.idle = 0;
    if (!this.hit(ux, uy)) return false;
    this.pointer.down = true;
    this.pointer.moved = 0;
    if (this.mode === "ice") {
      this.hitIce(ux, uy);
    } else if (this.mode === "alive") {
      this.grab = [ux - this.x, uy - this.y];
      this.squash.velocity -= 3;
    }
    return true;
  }

  hitTest(clientX: number, clientY: number): boolean {
    const [ux, uy] = this.toWorld(clientX, clientY);
    return this.hit(ux, uy);
  }

  pointerUp() {
    const p = this.pointer;
    if (!p.down) return;
    p.down = false;
    if (this.mode !== "alive") return;
    if (this.held) {
      this.held = false;
      this.vx = clamp(this.vx, -1900, 1900);
      this.vy = clamp(this.vy, -1900, 1700);
      this.setMood(Math.hypot(this.vx, this.vy) > 900 ? "scared" : "laugh", 0.7);
    } else {
      this.pokeFlame(p.x, p.y);
    }
  }

  pointerLeave() {
    this.pointer.inside = false;
    if (this.pointer.down) this.pointerUp();
  }

  /* ---------------- Transiciones ---------------- */

  private stopEvolving() {
    this.evolveQueued = false;
    if (this.evolveTime < 0) return;
    this.evolveTime = -1;
    this.options.onEvolve(null);
  }

  private setPhase(phase: StreakPhase) {
    if (this.phase === phase) return;
    this.phase = phase;
    this.options.onPhase(phase);
  }

  private setMood(mood: Mood, seconds: number) {
    this.mood = mood;
    this.moodLeft = seconds;
  }

  private becomeAlive() {
    this.shown = tierIndexFor(this.streak);
    this.form = FORMS[this.shown];
    this.mode = "alive";
    this.modeTime = 0;
    this.x = 0;
    this.y = 0;
    this.vx = 0;
    this.vy = 0;
    this.chill = 0;
    this.crack = 0;
    this.crackTarget = 0;
    this.innerGlow = 0;
    this.idle = 0;
    this.nextIdle = 4;
    this.size.value = 1;
    this.size.velocity = 0;
    // Con el fuego encendido, la nieve se derrite en un momento.
    for (const p of this.particles) if (p.kind === "snow") p.life = Math.min(p.life, p.age + rand(0.2, 0.9));
  }

  private burst() {
    this.becomeAlive();
    this.celebrationLeft = this.celebrationLength;
    this.setPhase("celebrating");
    if (this.options.reducedMotion) {
      this.shards.forEach((s) => (s.age = 99));
      return;
    }
    this.flash = 1;
    this.shake = 1;
    this.hitStop = 0.07;
    this.squash.value = 0.62;
    this.squash.velocity = 9;
    this.vy = 1060;
    this.firstLanding = true;
    this.setMood("laugh", 1.6);
    this.ring(0, 210, 430, [120, 196, 245]);
    this.ring(0, 210, 300, [255, 200, 60]);
    for (const s of this.shards) {
      this.resetShard(s);
      const dx = s.hx;
      const dy = s.hy - 170;
      const d = Math.hypot(dx, dy) || 1;
      const power = rand(520, 1050) * (1.25 - Math.min(0.7, d / 700));
      s.vx = (dx / d) * power + rand(-90, 90);
      s.vy = (dy / d) * power * 0.8 + rand(260, 620);
      s.spin = rand(-9, 9);
      s.flipSpeed = rand(-11, 11);
    }
    this.emit("chip", 26, 0, 210, 900, [170, 220, 250]);
    this.emit("puff", 10, 0, 90, 340, [214, 236, 250]);
    this.emit("star", 10, 0, 220, 760, [255, 206, 70]);
  }

  private ignite(power: number) {
    this.flare = Math.max(this.flare, power);
    this.heat = 1;
    if (this.options.reducedMotion) return;
    this.ring(this.x, this.y + 200, 300 + power * 130, this.palette.spark);
    this.emit("star", 8 + power * 10, this.x, this.y + 220, 680, this.palette.spark);
    this.emit("ember", 12 + power * 14, this.x, this.y + 230, 620, this.palette.spark);
  }

  private hitIce(ux: number, uy: number) {
    this.crackTarget = Math.min(1, this.crackTarget + 0.34);
    this.iceShake = 1;
    this.iceTilt.velocity += clamp(-ux / 150, -1, 1) * 1.6;
    this.iceSquash.velocity -= 1.6;
    this.innerGlow = Math.max(this.innerGlow, this.crackTarget);
    this.emit("chip", 9, ux, uy, 460, [160, 214, 248]);
    if (this.crackTarget >= 1) this.burst();
  }

  private pokeFlame(ux: number, uy: number) {
    if (this.evolveTime >= 0 && this.evolveTime < EVOLVE_REVEAL) return;
    this.pokes += 1;
    this.pokeWindow = 1.1;
    this.squash.velocity -= 8;
    this.lean.velocity += clamp((this.x - ux) / 120, -1, 1) * 2.4;
    if (this.y < 4) this.vy = 620 + Math.min(4, this.pokes) * 60;
    this.vx += clamp(this.x - ux, -130, 130) * 1.4;
    this.heat = Math.min(1, this.heat + 0.34);
    this.setMood("laugh", 0.9);
    this.emit("star", 5, ux, uy, 420, this.palette.spark);
    this.emit("ember", 6, ux, uy, 360, this.palette.spark);
    if (this.pokes >= 5) {
      this.pokes = 0;
      this.vy = 1250;
      this.ignite(1);
    }
  }

  /* ---------------- Simulación ---------------- */

  private step(dt: number) {
    this.time += dt;
    this.modeTime += dt;
    const calm = this.options.reducedMotion;

    // La cámara se aleja al celebrar: deja aire para el salto y sitio al número.
    const party = this.phase === "celebrating";
    this.groundFrac.step(party ? 0.68 : 0.86, dt);
    const room = [0.96, 0.94, 0.88, 0.78, 0.75][this.shown];
    this.zoom.step(party ? 0.74 : this.mode === "alive" ? room : 1, dt);
    this.unit = this.baseUnit * this.zoom.value;
    this.flash = Math.max(0, this.flash - dt * 3.4);
    this.shake = Math.max(0, this.shake - dt * 2.6);
    this.flare = Math.max(0, this.flare - dt * 0.7);
    this.heat = Math.max(0, this.heat - dt * 0.42);
    this.petting = Math.max(0, this.petting - dt * 260);
    this.pokeWindow -= dt;
    if (this.pokeWindow <= 0) this.pokes = 0;

    const goal = (this.look.color && skinPalette(this.look.color, this.time)) || TIER_PALETTES[this.shown];
    if (this.evolveTime < 0 || this.evolveTime >= EVOLVE_REVEAL) {
      this.form = mixForm(this.form, FORMS[this.shown], 1 - Math.exp(-dt * 7));
    }
    for (const slot of WEAR_ORDER) this.wearPop[slot] = Math.max(0, (this.wearPop[slot] ?? 0) - dt * 2.4);
    this.palette = mixPalette(this.palette, goal, 1 - Math.exp(-dt * 6));

    this.updateFace(dt);
    if (this.mode === "ice" || this.mode === "charging") this.updateIce(dt);
    if (this.mode === "freezing") this.updateFreezing(dt);
    if (this.mode === "alive") this.updateAlive(dt, calm);
    this.updateEffects(dt, calm);
  }

  private updateFace(dt: number) {
    if (this.moodLeft > 0) {
      this.moodLeft -= dt;
      if (this.moodLeft <= 0) this.mood = "calm";
    }
    this.nextBlink -= dt;
    if (this.nextBlink <= 0) {
      this.blink = 1;
      this.nextBlink = Math.random() < 0.2 ? 0.22 : rand(1.8, 4.6);
    }
    this.blink = Math.max(0, this.blink - dt * 7);

    const p = this.pointer;
    let tx = Math.sin(this.time * 0.55) * 0.35;
    let ty = 0;
    if (p.inside) {
      tx = clamp((p.x - this.x) / 330, -1, 1);
      ty = clamp((p.y - this.y - 130) / 330, -1, 1);
    }
    if (this.mode === "alive" && !this.held && this.y > 30) ty = 0.6;
    this.lookX.step(tx, dt);
    this.lookY.step(ty, dt);
  }

  private updateIce(dt: number) {
    if (this.mode === "charging") {
      // Tres golpes desde dentro, cada uno más fuerte.
      const beats = [0.25, 0.75, 1.2];
      beats.forEach((beat, i) => {
        if (this.modeTime - dt < beat && this.modeTime >= beat) {
          this.crackTarget = Math.max(this.crackTarget, (i + 1) * 0.31);
          this.iceShake = 0.7 + i * 0.3;
          this.iceSquash.velocity -= 1.3 + i * 0.7;
          this.iceTilt.velocity += (i % 2 ? -1 : 1) * (0.9 + i * 0.4);
          this.emit("chip", 6 + i * 4, rand(-120, 120), rand(150, 330), 420, [160, 214, 248]);
        }
      });
      this.innerGlow = lerp(this.innerGlow, clamp(this.modeTime / 1.4, 0, 1), 1 - Math.exp(-dt * 8));
      if (this.modeTime > 1.2) this.iceShake = Math.max(this.iceShake, 0.8);
      if (this.modeTime > 1.6) {
        this.burst();
        return;
      }
    } else {
      this.innerGlow = lerp(this.innerGlow, this.crackTarget * 0.75, 1 - Math.exp(-dt * 3));
    }
    this.crack += (this.crackTarget - this.crack) * (1 - Math.exp(-dt * 16));
    this.iceShake = Math.max(0, this.iceShake - dt * 2.6);
    const p = this.pointer;
    this.iceTilt.step(p.inside && this.mode === "ice" ? clamp(p.x / 500, -1, 1) * 0.035 : 0, dt);
    this.iceSquash.step(1 + Math.sin(this.time * 1.5) * 0.008, dt);
  }

  private updateFreezing(dt: number) {
    const t = this.modeTime;
    this.chill = smooth(t / 0.55);
    this.x *= Math.exp(-dt * 9);
    this.y *= Math.exp(-dt * 11);
    this.vx = 0;
    this.vy = 0;
    this.lean.step(Math.sin(t * 70) * 0.05 * (1 - this.chill), dt);
    this.squash.step(0.97, dt);
    this.lagX.step(0, dt);
    this.lagY.step(0, dt);
    this.size.step(1, dt);
    for (const s of this.shards) {
      const u = clamp((t - 0.28 - s.delay) / 0.55, 0, 1);
      const e = 1 - Math.pow(1 - u, 3);
      s.x = lerp(s.sx, s.hx, e);
      s.y = lerp(s.sy, s.hy, e);
      s.rot = s.sr * (1 - e);
      s.flip = (1 - e) * 3;
      s.age = u > 0 ? 0 : 99;
    }
    if (t > 1.24) {
      this.mode = "ice";
      this.modeTime = 0;
      this.x = 0;
      this.y = 0;
      this.flash = 0.45;
      this.iceSquash.velocity = -2.2;
      this.mood = "calm";
      this.moodLeft = 0;
      this.emit("chip", 14, 0, 60, 420, [170, 220, 250]);
      this.emit("puff", 8, 0, 20, 300, [220, 239, 251]);
    }
  }

  private updateAlive(dt: number, calm: boolean) {
    const tier = TIERS[this.shown];
    this.chill = Math.max(0, this.chill - dt * 0.9);
    this.idle += dt;

    if (this.celebrationLeft > 0) {
      this.celebrationLeft -= dt;
      this.heat = Math.max(this.heat, 0.55);
      if (this.celebrationLeft <= 0) this.setPhase("active");
    }

    if (this.anticipate > 0) {
      this.anticipate -= dt;
      this.squash.step(0.7, dt * 1.6);
      if (this.anticipate <= 0) {
        this.vy = 1080;
        this.squash.velocity = 9;
        this.firstLanding = true;
        this.setMood("laugh", 1.4);
        this.ignite(0.5);
      }
    }

    if (this.evolveQueued && this.celebrationLeft <= 0) {
      this.evolveQueued = false;
      this.evolveTime = 0;
      this.held = false;
      this.setMood("scared", 0.5);
    }
    if (this.evolveTime >= 0) this.updateEvolution(dt, calm);
    const floating = this.evolveTime >= 0 && this.evolveTime < EVOLVE_REVEAL;

    const limit = Math.max(60, this.width / 2 / this.unit - 170);
    const ceiling = Math.max(120, (this.height * this.groundFrac.value) / this.unit - 330 * this.size.value);
    if (floating) {
      this.x *= Math.exp(-dt * 6);
      this.vx = 0;
      const hover = 74 * smooth(this.evolveTime / 0.8);
      this.vy = (hover - this.y) * 8;
      this.y += this.vy * dt;
    } else if (this.held) {
      // Un resorte tira de la llama hacia el dedo: se estira y cuelga.
      const tx = clamp(this.pointer.x - this.grab[0], -limit - 60, limit + 60);
      const ty = clamp(this.pointer.y - this.grab[1], -20, ceiling);
      this.vx += ((tx - this.x) * 300 - this.vx * 20) * dt;
      this.vy += ((ty - this.y) * 300 - this.vy * 20) * dt;
      this.x += this.vx * dt;
      this.y = Math.max(-14, this.y + this.vy * dt);
      this.heat = Math.max(this.heat, 0.3);
    } else {
      this.vy -= GRAVITY * dt;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      if (Math.abs(this.x) > limit) {
        this.x = Math.sign(this.x) * limit;
        if (Math.abs(this.vx) > 220) {
          this.lean.velocity += Math.sign(this.vx) * 3;
          this.emit("ember", 8, this.x + Math.sign(this.x) * 150, this.y + 180, 420, this.palette.spark);
        }
        this.vx *= -0.55;
      }
      if (this.y > ceiling && this.vy > 0) this.vy *= Math.exp(-dt * 26);
      if (this.y <= 0) {
        this.y = 0;
        this.land(-this.vy);
      }
      const grounded = this.y < 1;
      if (grounded) {
        this.vx *= Math.exp(-dt * 9);
        // Si la lanzas lejos, vuelve a su sitio a saltitos.
        if (Math.abs(this.x) > 16 && Math.abs(this.vx) < 60 && !calm) {
          this.homeWait += dt;
          if (this.homeWait > 0.42) {
            this.homeWait = 0;
            this.vy = 560;
            this.vx = clamp(-this.x / 0.41, -520, 520);
            this.squash.velocity = 4;
          }
        }
        if (calm) this.x *= Math.exp(-dt * 6);
      } else {
        this.homeWait = 0;
      }
    }

    this.behave(dt, calm);

    const breathe = Math.sin(this.time * (this.mood === "sleepy" ? 1.3 : 2.4)) * (this.mood === "sleepy" ? 0.035 : 0.016);
    const stretch = this.held ? clamp(Math.hypot(this.vx, this.vy) / 5200, 0, 0.26) + 0.05 : clamp(this.vy / 7600, -0.1, 0.17);
    if (this.anticipate <= 0) this.squash.step(1 + breathe + stretch, dt);
    this.squash.value = clamp(this.squash.value, 0.5, 1.55);
    this.lean.step(clamp(this.vx * 0.00034, -0.42, 0.42) + this.lookX.value * 0.045, dt);
    this.lagX.step(clamp(-this.vx * 0.13, -190, 190), dt);
    this.lagY.step(clamp(-this.vy * 0.045, -80, 60), dt);
    const nap = this.mood === "sleepy" ? 0.9 : 1;
    this.size.step(tier.scale * nap * (1 + this.flare * 0.16 + this.heat * 0.03), dt);
  }

  private updateEvolution(dt: number, calm: boolean) {
    const before = this.evolveTime;
    this.evolveTime += dt;
    const t = this.evolveTime;
    if (calm && before < EVOLVE_REVEAL) this.evolveTime = EVOLVE_REVEAL;
    const target = tierIndexFor(this.streak);
    if (before < EVOLVE_REVEAL) {
      // La silueta parpadea entre la forma vieja y la nueva, cada vez más rápido.
      const p = clamp((t - 0.7) / (EVOLVE_REVEAL - 0.7), 0, 1);
      const flip = 0.5 - 0.5 * Math.cos(p * p * 38);
      this.form = mixForm(FORMS[this.shown], FORMS[target], clamp(flip * (0.35 + p), 0, 1));
      this.heat = Math.max(this.heat, 0.3 + p * 0.7);
      this.shake = Math.max(this.shake, p * 0.35);
      if (this.particlesOn && !calm && Math.random() < dt * 34) {
        // Chispas que la llama absorbe.
        const a = rand(0, Math.PI * 2);
        this.push({
          kind: "star", x: this.x + Math.cos(a) * 360, y: this.y + 200 + Math.sin(a) * 360,
          vx: -Math.cos(a) * 1150, vy: -Math.sin(a) * 1150, size: rand(12, 24), rot: rand(0, 6), spin: 0, age: 0, life: 0.6,
          color: GLOW.spark,
        });
      }
    }
    if (before < EVOLVE_REVEAL && this.evolveTime >= EVOLVE_REVEAL) {
      this.shown = target;
      this.options.onEvolve(target);
      this.palette = (this.look.color && skinPalette(this.look.color, this.time)) || TIER_PALETTES[target];
      if (!calm) {
        this.flash = 1;
        this.shake = 1;
        this.hitStop = 0.06;
        this.vy = 640;
        this.squash.value = 0.7;
        this.squash.velocity = 9;
        this.firstLanding = true;
        this.ring(this.x, this.y + 200, 430, this.palette.spark);
        this.ring(this.x, this.y + 200, 290, [255, 214, 90]);
        this.emit("star", 16, this.x, this.y + 210, 900, this.palette.spark);
        this.emit("ember", 24, this.x, this.y + 210, 760, this.palette.spark);
      }
      this.setMood("laugh", 1.8);
    }
    if (this.evolveTime >= EVOLVE_END) {
      this.evolveTime = -1;
      this.options.onEvolve(null);
    }
  }

  private behave(dt: number, calm: boolean) {
    if (this.held || this.celebrationLeft > 0 || this.evolveTime >= 0) return;
    this.nextIdle -= dt;
    if (this.idle > 14 && this.mood === "calm" && this.y < 1) {
      this.mood = "sleepy";
      this.moodLeft = 0;
    }
    if (this.nextIdle > 0 || this.mood !== "calm" || calm || this.y > 1) return;
    this.nextIdle = rand(3.2, 6.5);
    const roll = Math.random();
    if (roll < 0.4) {
      this.vy = 520;
      this.squash.velocity = 4;
      this.setMood("happy", 0.7);
    } else if (roll < 0.7) {
      this.lean.velocity += rand(-1, 1) > 0 ? 2.6 : -2.6;
      this.squash.velocity -= 3;
    } else {
      this.heat = 1;
      this.squash.velocity += 4;
      this.emit("ember", 9, this.x, this.y + 330, 340, this.palette.spark);
    }
  }

  private land(impact: number) {
    this.vy = 0;
    if (impact < 90) return;
    this.squash.velocity -= clamp(impact * 0.0085, 0, 12);
    if (impact > 520) {
      this.vy = impact * 0.3;
      this.emit("puff", 5, this.x, 6, 260, [250, 232, 200]);
    }
    if (impact > 1350 && !this.firstLanding) this.setMood("dizzy", 1.5);
    if (this.firstLanding && impact > 500) {
      this.firstLanding = false;
      this.shake = Math.max(this.shake, 0.6);
      this.ring(this.x, 14, 460, this.palette.spark, true);
      this.emit("confetti", 34, this.x, 120, 1050, this.palette.spark);
      this.emit("star", 9, this.x, 150, 820, this.palette.spark);
      this.setMood("happy", 1.4);
    }
  }

  private updateEffects(dt: number, calm: boolean) {
    for (const s of this.shards) {
      if (this.mode !== "alive" || s.age > 3) continue;
      s.age += dt;
      s.vy -= 2300 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.rot += s.spin * dt;
      s.flip += s.flipSpeed * dt;
      const floor = Math.min(s.w, s.h) * 0.3 - 20;
      if (s.y < floor && s.vy < 0) {
        s.y = floor;
        s.vy *= -0.34;
        s.vx *= 0.62;
        s.spin *= 0.5;
        s.flipSpeed *= 0.35;
      }
    }

    for (const r of this.rings) r.age += dt;
    this.rings = this.rings.filter((r) => r.age < r.life);

    for (const p of this.particles) {
      p.age += dt;
      p.rot += p.spin * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === "ember") {
        p.vy += (190 - p.vy) * dt * 2.2;
        p.vx += Math.sin(p.age * 5 + p.rot) * 160 * dt - p.vx * dt * 1.8;
      } else if (p.kind === "star") {
        p.vx *= Math.exp(-dt * 3.4);
        p.vy *= Math.exp(-dt * 3.4);
      } else if (p.kind === "chip" || p.kind === "confetti") {
        p.vy -= (p.kind === "chip" ? 1900 : 1250) * dt;
        p.vx *= Math.exp(-dt * (p.kind === "chip" ? 0.4 : 1.5));
        if (p.y < 0 && p.vy < 0) {
          p.y = 0;
          p.vy *= -0.3;
          p.vx *= 0.6;
          p.spin *= 0.4;
        }
      } else if (p.kind === "snow") {
        p.x += Math.sin(p.age * 1.2 + p.rot) * 16 * dt;
      } else {
        p.vx *= Math.exp(-dt * 3);
        p.vy *= Math.exp(-dt * 3);
      }
    }
    this.particles = this.particles.filter((p) => p.age < p.life);

    if (!this.particlesOn || calm) return;
    if (this.mode === "ice" || this.mode === "charging") {
      this.snowDebt += dt * 7;
      const halfW = this.width / 2 / this.unit;
      const top = (this.height * this.groundFrac.value) / this.unit;
      while (this.snowDebt > 1) {
        this.snowDebt -= 1;
        this.push({
          kind: "snow", x: rand(-halfW, halfW), y: top + 10, vx: rand(-14, 14), vy: -rand(50, 110),
          size: rand(3, 8), rot: rand(0, 6), spin: 0, age: 0, life: 12, color: [176, 218, 246],
        });
      }
    }
    if (this.mode === "alive") {
      const tier = TIERS[this.shown];
      const rate = this.mood === "sleepy" ? 1.5 : 5 + tier.heat * 16 + this.heat * 16;
      this.emberDebt += dt * rate;
      while (this.emberDebt > 1) {
        this.emberDebt -= 1;
        const a = rand(-1, 1);
        this.push({
          kind: "ember", x: this.x + a * 170, y: this.y + rand(90, 330) - Math.abs(a) * 90, vx: a * 60 + this.vx * 0.2,
          vy: rand(80, 200), size: rand(5, 13), rot: rand(0, 6), spin: 1, age: 0, life: rand(0.8, 1.7),
          color: Math.random() < 0.5 ? this.palette.mid : this.palette.spark,
        });
      }
    }
  }

  private push(p: Particle) {
    if (this.particles.length < 170) this.particles.push(p);
  }

  private emit(kind: ParticleKind, count: number, x: number, y: number, speed: number, color: Rgb) {
    if (!this.particlesOn || this.options.reducedMotion) return;
    const party: readonly Rgb[] = [color, this.palette.mid, [255, 255, 255], [90, 190, 255], [255, 112, 146]];
    for (let i = 0; i < count; i += 1) {
      const a = rand(0, Math.PI * 2);
      const v = speed * rand(0.35, 1);
      const up = kind === "confetti" || kind === "chip" ? speed * 0.45 : 0;
      // Las estrellas nacen en corona para no taparle la cara.
      const crown = kind === "star" ? 120 : 0;
      this.push({
        kind, x: x + Math.cos(a) * crown, y: y + Math.sin(a) * crown,
        vx: Math.cos(a) * v,
        vy: kind === "puff" ? Math.abs(Math.sin(a)) * v * 0.3 : Math.sin(a) * v + up,
        size: kind === "puff" ? rand(26, 58) : kind === "star" ? rand(16, 34) : kind === "ember" ? rand(6, 14) : rand(9, 19),
        rot: rand(0, 6),
        spin: kind === "star" ? rand(-2, 2) : rand(-12, 12),
        age: 0,
        life: kind === "puff" ? rand(0.4, 0.8) : kind === "star" ? rand(0.5, 1) : rand(0.9, 1.8),
        color: kind === "confetti" ? (party[i % party.length][0] === 255 && party[i % party.length][2] === 255 ? color : party[i % party.length]) : color,
      });
    }
  }

  private ring(x: number, y: number, size: number, color: Rgb, flat = false) {
    if (this.options.reducedMotion) return;
    this.rings.push({ x, y: flat ? -1 : y, age: 0, life: 0.62, size, color });
  }

  /* ---------------- Hielo: preparación ---------------- */

  /**
   * Copia la ilustración original y borra únicamente sus ojos pintados,
   * rellenándolos con el hielo de alrededor: los ojos se dibujan aparte para
   * que también dentro del bloque parpadee y te siga con la mirada.
   */
  private prepareIce(image: HTMLImageElement): HTMLCanvasElement {
    const side = ART * RES;
    const art = makeCanvas(side, side);
    const ctx = art.getContext("2d", { willReadFrequently: true });
    if (!ctx) return art;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image, 0, 0, side, side);
    const pixels = ctx.getImageData(0, 0, side, side);
    const data = pixels.data;
    for (let i = 3; i < data.length; i += 4) if (data[i] < 26) data[i] = 0;
    const rx = Math.round(21 * RES);
    const ry = Math.round(33 * RES);
    for (const eye of [EYE_L, EYE_R]) {
      const ex = Math.round(eye[0] * RES);
      const ey = Math.round(eye[1] * RES);
      for (let y = ey - ry; y <= ey + ry; y += 1) {
        const a = (y * side + ex - rx) * 4;
        const b = (y * side + ex + rx) * 4;
        for (let x = ex - rx + 1; x < ex + rx; x += 1) {
          const t = (x - ex + rx) / (rx * 2);
          const at = (y * side + x) * 4;
          for (let c = 0; c < 3; c += 1) data[at + c] = lerp(data[a + c], data[b + c], t);
        }
      }
    }
    ctx.putImageData(pixels, 0, 0);
    return art;
  }

  /** Red de fractura radial. Las grietas SON los bordes de los fragmentos. */
  private buildFracture() {
    const art = this.iceArt;
    if (!art) return;
    let seed = 7;
    const random = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    const radii = [0, 74, 156, 250, 420];
    const sectors = 11;
    const grid: Vec[][] = radii.map((radius, r) =>
      Array.from({ length: sectors }, (_, s) => {
        const a = ((s + (r % 2) * 0.45 + (random() - 0.5) * 0.55) / sectors) * Math.PI * 2;
        const d = radius * (r === 0 || r === radii.length - 1 ? 1 : 0.82 + random() * 0.36);
        return [ICE_CENTER[0] + Math.cos(a) * d, ICE_CENTER[1] + Math.sin(a) * d] as const;
      }),
    );
    this.shards = [];
    this.cracks = [];
    for (let r = 0; r < radii.length - 1; r += 1) {
      for (let s = 0; s < sectors; s += 1) {
        const n = (s + 1) % sectors;
        const quad = [grid[r][s], grid[r][n], grid[r + 1][n], grid[r + 1][s]];
        const shard = this.cutShard(art, quad);
        if (shard) this.shards.push(shard);
        this.cracks.push({ a: grid[r][s], b: grid[r + 1][s], at: (r + random() * 0.8) / 4.4 });
        if (r > 0 && random() < 0.72) this.cracks.push({ a: grid[r][s], b: grid[r][n], at: (r + 0.4 + random() * 0.7) / 4.4 });
      }
    }
  }

  private cutShard(art: HTMLCanvasElement, quad: readonly Vec[]): Shard | null {
    const x0 = Math.floor(Math.min(...quad.map((q) => q[0]))) - 2;
    const y0 = Math.floor(Math.min(...quad.map((q) => q[1]))) - 2;
    const w = Math.ceil(Math.max(...quad.map((q) => q[0]))) + 2 - x0;
    const h = Math.ceil(Math.max(...quad.map((q) => q[1]))) + 2 - y0;
    const sprite = makeCanvas(w * RES, h * RES);
    const ctx = sprite.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;
    ctx.scale(RES, RES);
    ctx.beginPath();
    quad.forEach(([x, y], i) => (i ? ctx.lineTo(x - x0, y - y0) : ctx.moveTo(x - x0, y - y0)));
    ctx.closePath();
    ctx.save();
    ctx.clip();
    ctx.drawImage(art, -x0, -y0, ART, ART);
    ctx.restore();
    ctx.globalCompositeOperation = "source-atop";
    ctx.strokeStyle = "rgba(255,255,255,.85)";
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.strokeStyle = "rgba(74,142,208,.7)";
    ctx.lineWidth = 1.6;
    ctx.stroke();
    const data = ctx.getImageData(0, 0, sprite.width, sprite.height).data;
    let solid = 0;
    for (let i = 3; i < data.length; i += 16) if (data[i] > 60) solid += 1;
    if (solid < 90) return null;
    const hx = x0 + w / 2 - BASE_X;
    const hy = BASE_Y - (y0 + h / 2);
    return {
      sprite, hx, hy, w, h, x: hx, y: hy, vx: 0, vy: 0, rot: 0, spin: 0, flip: 0, flipSpeed: 0,
      age: 99, sx: 0, sy: 0, sr: 0, delay: 0,
    };
  }

  private resetShard(s: Shard) {
    s.x = s.hx;
    s.y = s.hy;
    s.vx = 0;
    s.vy = 0;
    s.rot = 0;
    s.flip = 0;
    s.age = 0;
  }

  private scatterShards() {
    for (const s of this.shards) {
      const a = Math.atan2(s.hy - 180, s.hx) + rand(-0.4, 0.4);
      const d = rand(520, 860);
      s.sx = Math.cos(a) * d;
      s.sy = 180 + Math.sin(a) * d;
      s.sr = rand(-4, 4);
      // El hielo crece de abajo hacia arriba.
      s.delay = clamp(s.hy / 520, 0, 1) * 0.3;
      s.age = 99;
    }
  }

  /* ---------------- Geometría ---------------- */

  private toWorld(clientX: number, clientY: number): Vec {
    const r = this.canvas.getBoundingClientRect();
    const gy = this.height * this.groundFrac.value;
    return [(clientX - r.left - this.width / 2) / this.unit, (gy - (clientY - r.top)) / this.unit];
  }

  private hit(ux: number, uy: number): boolean {
    if (this.mode === "ice") return Math.abs(ux) < 245 && uy > -40 && uy < 510;
    if (this.mode !== "alive") return false;
    const s = this.size.value;
    const dx = (ux - this.x) / (205 * s);
    const dy = (uy - this.y - 185 * s) / (245 * s);
    return dx * dx + dy * dy < 1;
  }

  /** Deforma un punto de la ilustración: ondas que suben, puntas que lamen e inercia. */
  private warp(p: Vec, amount: number, phase: number): Vec {
    const lx = p[0] - BASE_X;
    const up = BASE_Y - p[1];
    const h = clamp(up / FLAME_H, 0, 1.15);
    const hh = h * h;
    const life = (1 - this.chill) * (this.mood === "sleepy" ? 0.45 : 1) * (this.options.reducedMotion ? 0.35 : 1);
    const amp = amount * life * (1 + this.heat * 0.7 + this.flare * 0.8);
    const t = this.time * (1 + this.heat * 0.5) + phase;
    let x = lx + Math.sin(h * 5.4 - t * 5.6) * 20 * amp * hh + Math.sin(h * 9 - t * 8.7) * 7 * amp * h;
    let y = up + Math.sin(t * 4.1 + lx * 0.012) * 7 * amp * h;
    TIPS.forEach((tip, i) => {
      const dx = p[0] - tip.at[0];
      const dy = p[1] - tip.at[1];
      const w = Math.exp(-(dx * dx + dy * dy) / (2 * tip.spread * tip.spread));
      if (w < 0.01) return;
      y += this.form.tips[i] * w;
      const c = this.time * tip.speed * (1 + this.heat * 0.6) + this.tipClock[i] + phase * 0.3;
      const lick = 0.5 - 0.5 * Math.cos(c * Math.PI * 2);
      y += (lick - 0.35) * tip.rise * amp * w;
      x += Math.sin(c * Math.PI * 2 + 1.3) * tip.rise * 0.3 * amp * w;
    });
    x += this.lagX.value * hh * 0.9;
    y += this.lagY.value * hh;
    return [x, y];
  }

  private tracePath(points: readonly Vec[], amount: number, phase: number, scale = 1, pivotY = 0) {
    const ctx = this.ctx;
    const q = points.map((p) => {
      const [x, y] = this.warp(p, amount, phase);
      return [x * scale, -(pivotY + (y - pivotY) * scale)] as const;
    });
    ctx.beginPath();
    ctx.moveTo(q[0][0], q[0][1]);
    for (let i = 1; i + 2 < q.length; i += 3) {
      ctx.bezierCurveTo(q[i][0], q[i][1], q[i + 1][0], q[i + 1][1], q[i + 2][0], q[i + 2][1]);
    }
    ctx.closePath();
  }

  /* ---------------- Dibujo ---------------- */

  private draw() {
    const { ctx, unit, dpr } = this;
    const gy = this.height * this.groundFrac.value;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    const shakeX = this.shake * Math.sin(this.time * 95) * 7;
    const shakeY = this.shake * Math.cos(this.time * 83) * 6;
    const k = unit * dpr;
    ctx.setTransform(k, 0, 0, k, (this.width / 2 + shakeX) * dpr, (gy + shakeY) * dpr);

    this.drawAmbient();
    this.drawParticles(true);
    for (const r of this.rings) this.drawRing(r);
    if (this.evolveTime >= 0) this.drawRays();

    const icy = this.mode === "ice" || this.mode === "charging";
    if (icy) {
      this.drawIce();
    } else if (this.mode !== "loading") {
      this.drawFlame();
      this.drawShards();
      if (this.mode === "freezing" && this.modeTime > 0.55) {
        // Los fragmentos no llevan ojos: se dibujan encima mientras se cierra el bloque.
        ctx.save();
        ctx.globalAlpha = smooth((this.modeTime - 0.55) / 0.08);
        ctx.translate(-BASE_X, -BASE_Y);
        this.drawFrozenFace(ctx);
        ctx.restore();
      }
    }
    this.drawParticles(false);

    if (this.flash > 0) {
      const g = ctx.createRadialGradient(0, -210, 20, 0, -210, 560);
      g.addColorStop(0, `rgba(255,255,255,${this.flash})`);
      g.addColorStop(0.5, `rgba(255,250,232,${this.flash * 0.7})`);
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g;
      ctx.fillRect(-600, -800, 1200, 1200);
    }
  }

  private drawAmbient() {
    const { ctx } = this;
    const icy = this.mode === "ice" || this.mode === "charging" || this.mode === "loading";
    const cold = icy ? 1 - this.innerGlow : this.chill;
    const color = cold > 0.4 ? mix(FROST.mid, [150, 210, 250], (cold - 0.4) / 0.6) : mix(this.palette.mid, FROST.mid, cold / 0.4);
    const pulse = 1 + Math.sin(this.time * 2.2) * 0.03 + this.heat * 0.06 + this.flare * 0.2;
    const radius = 470 * pulse;
    const cx = icy ? 0 : this.x;
    const cy = icy ? -210 : -this.y - 200;
    const g = ctx.createRadialGradient(cx, cy, 30, cx, cy, radius);
    g.addColorStop(0, css(color, 0.36));
    g.addColorStop(0.55, css(color, 0.13));
    g.addColorStop(1, css(color, 0));
    ctx.fillStyle = g;
    ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
    // Se desvanece antes del borde inferior para que no se vea un corte.
    const bottom = (this.height * (1 - this.groundFrac.value)) / this.unit + 12;
    const fade = ctx.createLinearGradient(0, bottom - 190, 0, bottom - 10);
    fade.addColorStop(0, "rgba(0,0,0,0)");
    fade.addColorStop(1, "rgba(0,0,0,1)");
    ctx.globalCompositeOperation = "destination-out";
    ctx.fillStyle = fade;
    ctx.fillRect(cx - radius, bottom - 190, radius * 2, radius * 2);
    ctx.globalCompositeOperation = "source-over";

    if (this.mode === "loading") return;
    const lift = icy ? 0 : clamp(this.y / 620, 0, 1);
    const w = (icy ? 230 : 172 * this.size.value * (2 - clamp(this.squash.value, 0.7, 1.3))) * (1 - lift * 0.5);
    const shadow = mix([196, 122, 30], [84, 140, 190], cold);
    ctx.fillStyle = css(shadow, 0.2 * (1 - lift * 0.65));
    ctx.beginPath();
    ctx.ellipse(cx, icy ? 24 : 4, w, w * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawRing(r: (typeof this.rings)[number]) {
    const { ctx } = this;
    const t = r.age / r.life;
    const e = 1 - Math.pow(1 - t, 3);
    ctx.strokeStyle = css(r.color, (1 - t) * 0.75);
    ctx.lineWidth = 34 * (1 - t) + 1;
    ctx.beginPath();
    if (r.y < 0) ctx.ellipse(r.x, 0, r.size * e, r.size * e * 0.16, 0, 0, Math.PI * 2);
    else ctx.arc(r.x, -r.y, r.size * e, 0, Math.PI * 2);
    ctx.stroke();
  }

  private drawIce() {
    const { ctx, iceArt } = this;
    if (!iceArt) return;
    this.iceLayer ??= makeCanvas(ART * RES, ART * RES);
    const layer = this.iceLayer.getContext("2d");
    if (!layer) return;
    layer.setTransform(RES, 0, 0, RES, 0, 0);
    layer.globalCompositeOperation = "source-over";
    layer.clearRect(0, 0, ART, ART);
    layer.drawImage(iceArt, 0, 0, ART, ART);
    layer.globalCompositeOperation = "source-atop";

    // La llama se enciende dentro del bloque: misma silueta, ya con su color.
    const beat = this.innerGlow * (0.86 + 0.14 * Math.sin(this.time * (5 + this.innerGlow * 9)));
    if (beat > 0.01) {
      const halo = layer.createRadialGradient(384, 420, 120, 384, 420, 340);
      halo.addColorStop(0, `rgba(255,244,196,${0.75 * beat})`);
      halo.addColorStop(1, "rgba(255,244,196,0)");
      layer.fillStyle = halo;
      layer.fillRect(0, 0, ART, ART);
      // El color crece desde el vientre con un borde blanco: así nunca se mezcla
      // el amarillo con el azul (que daría verde).
      const pal = this.palette;
      const reach = 60 + beat * 440;
      const bloom = (core: Rgb, rim: Rgb) => {
        const fill = layer.createRadialGradient(384, 500, 0, 384, 500, reach);
        fill.addColorStop(0, css(core, 0.96));
        fill.addColorStop(0.62, css(rim, 0.94));
        fill.addColorStop(0.84, "rgba(255,252,238,.8)");
        fill.addColorStop(1, "rgba(255,255,255,0)");
        return fill;
      };
      layer.fillStyle = bloom(pal.mid, pal.outerTop);
      layer.fill(silhouette(OUTER));
      layer.fillStyle = bloom(pal.innerTop, pal.innerBottom);
      layer.fill(silhouette(INNER));
      // Velo de cristal por encima, para que siga estando DENTRO del hielo.
      layer.globalAlpha = 0.22 * beat;
      layer.drawImage(iceArt, 0, 0, ART, ART);
      layer.globalAlpha = 1;
    }

    // Reflejo que sigue al cursor y barrido periódico sobre el cristal.
    const sweep = this.pointer.inside ? 384 + this.pointer.x * 0.9 : ((this.time * 0.16) % 1) * 1700 - 420;
    const shine = layer.createLinearGradient(sweep - 90, 0, sweep + 90, 70);
    shine.addColorStop(0, "rgba(255,255,255,0)");
    shine.addColorStop(0.5, "rgba(255,255,255,.42)");
    shine.addColorStop(1, "rgba(255,255,255,0)");
    layer.fillStyle = shine;
    layer.fillRect(0, 0, ART, ART);

    this.drawFrozenFace(layer);

    if (this.crack > 0.01) {
      const reach = this.crack * 1.05;
      const lines = new Path2D();
      for (const c of this.cracks) {
        const u = clamp((reach - c.at) / 0.16, 0, 1);
        if (u <= 0) continue;
        lines.moveTo(c.a[0], c.a[1]);
        lines.lineTo(lerp(c.a[0], c.b[0], u), lerp(c.a[1], c.b[1], u));
      }
      layer.lineCap = "round";
      layer.strokeStyle = `rgba(${this.innerGlow > 0.4 ? "255,176,40" : "255,255,255"},.6)`;
      layer.lineWidth = 10;
      layer.stroke(lines);
      layer.strokeStyle = "rgba(255,255,255,.98)";
      layer.lineWidth = 4;
      layer.stroke(lines);
      layer.strokeStyle = "rgba(48,104,168,.55)";
      layer.lineWidth = 1.2;
      layer.stroke(lines);
    }

    const jitter = this.iceShake * this.iceShake * Math.sin(this.time * 88);
    ctx.save();
    ctx.translate(jitter * 9, 24);
    ctx.rotate(this.iceTilt.value + jitter * 0.012);
    ctx.scale(2 - this.iceSquash.value, this.iceSquash.value);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(this.iceLayer, -BASE_X, -BASE_Y - 24, ART, ART);
    ctx.restore();
  }

  private drawFrozenFace(layer: CanvasRenderingContext2D) {
    const dx = this.lookX.value * 7;
    const dy = -this.lookY.value * 6;
    // Dormida: párpados a media asta. Cuanto más se agrieta, más despierta.
    const open = clamp(0.62 + this.crackTarget * 0.6, 0, 1.12) * (1 - Math.sin(this.blink * Math.PI));
    layer.fillStyle = css(ICE_PALETTE.eye);
    for (const [ex, ey] of [EYE_L, EYE_R]) {
      layer.beginPath();
      layer.ellipse(ex + dx, ey + dy, 13.5, Math.max(2.4, 26 * open), 0, 0, Math.PI * 2);
      layer.fill();
    }
  }

  private drawFlame() {
    const { ctx } = this;
    const glow = this.evolveTime >= 0 && this.evolveTime < EVOLVE_REVEAL ? smooth((this.evolveTime - 0.25) / 0.6) : 0;
    let pal = this.chill > 0.001 ? chillPalette(this.palette, this.chill) : this.palette;
    if (glow > 0) pal = mixPalette(pal, GLOW, glow);
    const wear = (1 - this.chill) * (1 - glow);
    const sq = this.squash.value;
    const s = this.size.value;
    ctx.save();
    ctx.translate(this.x, -this.y);
    if (this.held) {
      // Cuelga del punto por el que la agarras.
      const swing = clamp(this.vx * 0.00032, -0.5, 0.5);
      ctx.translate(this.grab[0], -this.grab[1]);
      ctx.rotate(swing);
      ctx.translate(-this.grab[0], this.grab[1]);
    }
    ctx.transform(1, 0, -this.lean.value * 0.8, 1, 0, 0);
    ctx.scale(s / Math.sqrt(sq), s * sq);

    this.drawAura(pal);
    this.drawGarment("back", wear, 0, 0);
    if (this.look.feet) ctx.translate(0, -28 * wear);

    // Cuerpo
    this.tracePath(OUTER, 1, 0);
    let g = ctx.createLinearGradient(0, -430, 0, 0);
    g.addColorStop(0, css(pal.outerTop));
    g.addColorStop(1, css(pal.outerBottom));
    ctx.fillStyle = g;
    ctx.fill();
    ctx.save();
    ctx.clip();

    // Capa intermedia, desfasada para que el fuego tenga profundidad
    this.tracePath(OUTER, 1.25, -0.22, 0.83, 40);
    g = ctx.createLinearGradient(0, -380, 0, -20);
    g.addColorStop(0, css(mix(pal.mid, pal.outerTop, 0.35)));
    g.addColorStop(0.55, css(pal.mid));
    g.addColorStop(1, css(mix(pal.mid, pal.outerBottom, 0.25)));
    ctx.fillStyle = g;
    ctx.fill();

    // Volumen: luz cenital a la izquierda y rebote abajo a la derecha
    g = ctx.createRadialGradient(-95, -235, 10, -60, -190, 250);
    g.addColorStop(0, "rgba(255,255,255,.5)");
    g.addColorStop(0.5, "rgba(255,255,255,.1)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(-400, -640, 800, 680);
    g = ctx.createRadialGradient(-20, -190, 140, -10, -170, 262);
    g.addColorStop(0, css(pal.line, 0));
    g.addColorStop(1, css(pal.line, 0.5));
    ctx.fillStyle = g;
    ctx.fillRect(-400, -640, 800, 680);

    // Vientre claro con paralaje: gira la cabeza hacia donde mira
    const px = this.lookX.value * 13;
    const py = -this.lookY.value * 9;
    ctx.translate(px, py);
    this.tracePath(INNER, 0.8, -0.4);
    g = ctx.createLinearGradient(0, -280, 0, -15);
    g.addColorStop(0, css(pal.innerTop));
    g.addColorStop(1, css(pal.innerBottom));
    ctx.fillStyle = g;
    ctx.fill();
    ctx.translate(-px * 0.5, -py * 0.5);
    this.drawGarment("top", wear, 0, 0);
    ctx.restore();

    this.tracePath(OUTER, 1, 0);
    ctx.strokeStyle = css(pal.line);
    ctx.lineWidth = 5;
    ctx.lineJoin = "round";
    ctx.stroke();

    // Brillo de vinilo
    ctx.strokeStyle = "rgba(255,255,255,.75)";
    ctx.lineWidth = 11;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(-14, -160, 150, Math.PI * 1.02, Math.PI * 1.19);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-14, -160, 150, Math.PI * 1.25, Math.PI * 1.27);
    ctx.stroke();

    if (this.mode !== "freezing" || this.modeTime < 0.55) {
      ctx.save();
      ctx.globalAlpha *= 1 - glow;
      this.drawFace(pal, px * 1.75, py * 1.75);
      ctx.restore();
    }
    this.drawGarment("neck", wear, px * 0.5, py * 0.5);
    this.drawGarment("face", wear, px * 1.9, py * 1.9);
    // El sombrero acompaña a la coronilla y rebota con la inercia.
    this.drawGarment("hat", wear, px * 1.2 + this.lagX.value * 0.12, py * 1.2 - this.lagY.value * 0.28);
    if (this.look.feet) ctx.translate(0, 28 * wear);
    this.drawGarment("feet", wear, 0, 0);
    ctx.restore();
  }

  private drawGarment(slot: GarmentSlot, alpha: number, ox: number, oy: number) {
    const id = this.look[slot];
    const paint = id ? GARMENTS[slot][id] : undefined;
    if (!paint || alpha <= 0.01) return;
    const { ctx } = this;
    const [ax, ay] = ANCHORS[slot];
    const pop = this.wearPop[slot] ?? 0;
    const scale = 1 + Math.sin(pop * Math.PI * 2.5) * pop * 0.24;
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.translate(ax + ox, ay + oy);
    if (slot === "hat") ctx.rotate(-0.05 + clamp(this.lagX.value * 0.0012, -0.2, 0.2));
    ctx.scale(scale, scale);
    paint(ctx, { time: this.time, sway: this.lagX.value, rise: this.vy });
    ctx.restore();
  }

  /** Todo lo que crece alrededor del cuerpo en las etapas altas. */
  private drawAura(pal: Palette) {
    const { ctx, form } = this;
    const warm = 1 - this.chill;
    if (form.wings > 0.01) {
      const flap = Math.sin(this.time * 4.2) * 0.13 + clamp(this.vy / 3200, -0.3, 0.35);
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(side * 120, -190);
        ctx.scale(side * form.wings, form.wings);
        ctx.rotate(-flap);
        ctx.globalAlpha *= warm;
        for (const [k, color] of [[1, pal.outerBottom], [0.72, pal.mid]] as const) {
          ctx.save();
          ctx.scale(k, k);
          ctx.beginPath();
          ctx.moveTo(-20, 40);
          ctx.bezierCurveTo(40, -40, 110, -120, 214, -150);
          ctx.bezierCurveTo(196, -110, 200, -92, 226, -72);
          ctx.bezierCurveTo(190, -62, 178, -44, 190, -8);
          ctx.bezierCurveTo(152, -16, 134, 4, 132, 40);
          ctx.bezierCurveTo(90, 28, 40, 70, -20, 60);
          ctx.closePath();
          ctx.fillStyle = css(color);
          ctx.fill();
          if (k === 1) {
            ctx.strokeStyle = css(pal.line);
            ctx.lineWidth = 5;
            ctx.lineJoin = "round";
            ctx.stroke();
          }
          ctx.restore();
        }
        ctx.restore();
      }
    }
    if (form.mane > 0.01) {
      ctx.save();
      ctx.globalAlpha *= 0.5 * form.mane * warm;
      this.tracePath(OUTER, 1.7, 0.45, 1 + 0.17 * form.mane, 60);
      const g = ctx.createLinearGradient(0, -520, 0, 0);
      g.addColorStop(0, css(pal.mid));
      g.addColorStop(1, css(pal.outerTop));
      ctx.fillStyle = g;
      ctx.fill();
      ctx.restore();
    }
    if (form.orbit > 0.01) {
      for (let i = 0; i < 3; i += 1) {
        const a = this.time * 1.5 + (i * Math.PI * 2) / 3;
        const r = (12 + 5 * Math.sin(a)) * form.orbit * warm;
        const x = Math.cos(a) * 246;
        const y = -150 + Math.sin(a) * 46 - i * 26;
        ctx.fillStyle = css(pal.spark);
        ctx.beginPath();
        ctx.moveTo(x, y - r * 1.9);
        ctx.quadraticCurveTo(x + r * 1.3, y, x, y + r);
        ctx.quadraticCurveTo(x - r * 1.3, y, x, y - r * 1.9);
        ctx.fill();
      }
    }
  }

  /** Rayos de luz giratorios durante la evolución. */
  private drawRays() {
    const { ctx } = this;
    const t = this.evolveTime;
    const power = Math.min(smooth((t - 0.2) / 0.9), 1 - smooth((t - EVOLVE_REVEAL - 0.6) / 1.2));
    if (power <= 0) return;
    const color = t < EVOLVE_REVEAL ? GLOW.spark : this.palette.spark;
    ctx.save();
    ctx.translate(this.x, -this.y - 200);
    ctx.rotate(t * 0.7);
    const g = ctx.createRadialGradient(0, 0, 60, 0, 0, 600);
    g.addColorStop(0, css(color, 0.6 * power));
    g.addColorStop(1, css(color, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    for (let i = 0; i < 12; i += 1) {
      const a = (i * Math.PI) / 6;
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a - 0.11) * 620, Math.sin(a - 0.11) * 620);
      ctx.lineTo(Math.cos(a + 0.11) * 620, Math.sin(a + 0.11) * 620);
      ctx.closePath();
    }
    ctx.fill();
    ctx.restore();
  }

  private drawFace(pal: Palette, ox: number, oy: number) {
    const { ctx } = this;
    ctx.save();
    ctx.translate(ox, oy);
    const mood = this.mood;
    const eyes: readonly Vec[] = [EYE_L, EYE_R].map((e) => [e[0] - BASE_X, e[1] - BASE_Y - 6] as const);
    const shut = 1 - Math.sin(this.blink * Math.PI) * (mood === "calm" || mood === "grabbed" ? 1 : 0);

    const blush = mood === "happy" || mood === "laugh" ? 0.5 : 0.24;
    ctx.fillStyle = `rgba(255,96,72,${blush * (1 - this.chill)})`;
    for (const sx of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(sx * 82, -84, 20, 12, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = css(pal.eye);
    ctx.fillStyle = css(pal.eye);
    ctx.lineWidth = 9;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    eyes.forEach(([ex, ey], i) => {
      const side = i === 0 ? -1 : 1;
      ctx.beginPath();
      if (mood === "happy" || mood === "laugh") {
        ctx.arc(ex, ey + 9, 17, Math.PI * 1.12, Math.PI * 1.88);
        ctx.stroke();
      } else if (mood === "sleepy") {
        ctx.arc(ex, ey - 4, 16, Math.PI * 0.14, Math.PI * 0.86);
        ctx.stroke();
      } else if (mood === "dizzy") {
        ctx.moveTo(ex + side * 13, ey - 14);
        ctx.lineTo(ex - side * 11, ey);
        ctx.lineTo(ex + side * 13, ey + 14);
        ctx.stroke();
      } else {
        const big = this.form.eyes * (mood === "scared" || mood === "grabbed" ? 1.18 : 1);
        ctx.ellipse(ex, ey, 14.5 * big, Math.max(2.6, 26 * big * shut), 0, 0, Math.PI * 2);
        ctx.fill();
        if (shut > 0.5) {
          ctx.fillStyle = "rgba(255,255,255,.95)";
          ctx.beginPath();
          ctx.ellipse(ex + 4 + this.lookX.value * 3, ey - 11 - this.lookY.value * 3, 5.2, 7, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = css(pal.eye);
        }
      }
    });

    const my = -88;
    ctx.beginPath();
    if (mood === "laugh") {
      ctx.moveTo(-21, my - 5);
      ctx.quadraticCurveTo(0, my - 1, 21, my - 5);
      ctx.bezierCurveTo(20, my + 26, -20, my + 26, -21, my - 5);
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = "#ff6b6b";
      ctx.beginPath();
      ctx.ellipse(0, my + 18, 14, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (mood === "grabbed" || mood === "scared") {
      ctx.ellipse(0, my + 3, 8, 10, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (mood === "sleepy") {
      const r = 5 + Math.sin(this.time * 1.3) * 2.5;
      ctx.ellipse(0, my + 2, r, r, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (mood === "dizzy") {
      ctx.lineWidth = 7;
      ctx.moveTo(-18, my + 2);
      ctx.quadraticCurveTo(-9, my - 8, 0, my + 2);
      ctx.quadraticCurveTo(9, my + 12, 18, my + 2);
      ctx.stroke();
    } else {
      ctx.lineWidth = 7;
      const w = mood === "happy" ? 17 : 12;
      ctx.moveTo(-w, my - 3);
      ctx.quadraticCurveTo(0, my + (mood === "happy" ? 15 : 9), w, my - 3);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawShards() {
    const { ctx } = this;
    for (const s of this.shards) {
      const fade = 1 - smooth((s.age - 0.75) / 0.6);
      if (fade <= 0) continue;
      const c = Math.cos(s.flip);
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.translate(s.x, -s.y);
      ctx.rotate(s.rot);
      ctx.scale((c < 0 ? -1 : 1) * Math.max(0.14, Math.abs(c)), 1);
      ctx.drawImage(s.sprite, -s.w / 2, -s.h / 2, s.w, s.h);
      ctx.restore();
    }
  }

  private drawParticles(behind: boolean) {
    const { ctx } = this;
    for (const p of this.particles) {
      const back = p.kind === "snow" || p.kind === "puff" || p.kind === "ember";
      if (back !== behind) continue;
      const t = p.age / p.life;
      const y = -p.y;
      ctx.save();
      ctx.translate(p.x, y);
      if (p.kind === "ember") {
        const r = p.size * (1 - t);
        ctx.fillStyle = css(p.color, 0.95);
        ctx.beginPath();
        ctx.moveTo(0, -r * 1.7);
        ctx.quadraticCurveTo(r * 1.2, 0, 0, r);
        ctx.quadraticCurveTo(-r * 1.2, 0, 0, -r * 1.7);
        ctx.fill();
      } else if (p.kind === "star") {
        const r = p.size * Math.sin(Math.min(1, t * 1.25) * Math.PI) * 1.1;
        ctx.rotate(p.rot * 0.3);
        ctx.fillStyle = css(p.color);
        ctx.beginPath();
        for (let i = 0; i < 4; i += 1) {
          const a = (i * Math.PI) / 2;
          ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          ctx.lineTo(Math.cos(a + Math.PI / 4) * r * 0.26, Math.sin(a + Math.PI / 4) * r * 0.26);
        }
        ctx.closePath();
        ctx.fill();
      } else if (p.kind === "chip" || p.kind === "confetti") {
        ctx.globalAlpha = 1 - smooth((t - 0.65) / 0.35);
        ctx.rotate(p.rot);
        ctx.scale(Math.cos(p.rot * 1.7) * 0.8 + 0.2, 1);
        ctx.fillStyle = css(p.color);
        ctx.beginPath();
        if (p.kind === "chip") {
          ctx.moveTo(0, -p.size);
          ctx.lineTo(p.size * 0.8, p.size * 0.3);
          ctx.lineTo(-p.size * 0.6, p.size * 0.7);
          ctx.closePath();
        } else {
          ctx.roundRect(-p.size * 0.5, -p.size * 0.5, p.size, p.size, p.size * 0.28);
        }
        ctx.fill();
      } else {
        const puff = p.kind === "puff";
        ctx.fillStyle = css(p.color, puff ? 0.55 * (1 - t) : 0.75 * smooth(t * 8) * (1 - smooth((t - 0.8) / 0.2)));
        ctx.beginPath();
        ctx.arc(0, 0, puff ? p.size * (0.6 + t) : p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }
}
