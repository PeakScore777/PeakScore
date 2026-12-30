/**
 * Graphics quality. One look, scaled: the profiles change resolution, shadows,
 * particles and light count, never the art direction.
 *
 * Everything that has to be loaded (textures, particle buffers, samples) is
 * decided when a scene opens. While playing, only the resolution moves.
 */
export type QualityTier = "ultra" | "high" | "medium" | "low";

export type QualityProfile = {
  tier: QualityTier;
  /** [min, max] devicePixelRatio handed to the renderer. */
  dpr: [number, number];
  shadows: boolean;
  shadowMapSize: 512 | 1024 | 2048;
  antialias: boolean;
  /** Particles around Nemesis and dust in the room. */
  particles: number;
  dust: number;
  /** Dynamic point lights allowed in the room (the rest are emissive meshes). */
  maxPointLights: number;
  /** Canvas texture size of the wall board. */
  boardTexture: 1024 | 2048;
  /** Anisotropy for the floor texture. */
  anisotropy: 1 | 4 | 8;
  /** One layer of depth under the glass of her body instead of two, and the light copy of the character. */
  lite: boolean;
  /** Target frame time in ms the governor tries to keep. */
  targetFrameMs: number;
};

export const QUALITY_PROFILES: Record<QualityTier, QualityProfile> = {
  ultra: { tier: "ultra", dpr: [1, 1.5], shadows: true, shadowMapSize: 2048, antialias: true, particles: 220, dust: 520, maxPointLights: 6, boardTexture: 2048, anisotropy: 8, lite: false, targetFrameMs: 16.7 },
  high: { tier: "high", dpr: [1, 1.25], shadows: true, shadowMapSize: 1024, antialias: true, particles: 160, dust: 360, maxPointLights: 5, boardTexture: 2048, anisotropy: 8, lite: false, targetFrameMs: 16.7 },
  medium: { tier: "medium", dpr: [1, 1.1], shadows: true, shadowMapSize: 1024, antialias: true, particles: 100, dust: 200, maxPointLights: 4, boardTexture: 2048, anisotropy: 4, lite: true, targetFrameMs: 22 },
  low: { tier: "low", dpr: [0.75, 1], shadows: false, shadowMapSize: 512, antialias: false, particles: 48, dust: 80, maxPointLights: 3, boardTexture: 1024, anisotropy: 1, lite: true, targetFrameMs: 33.3 },
};

export type DeviceInfo = {
  cores: number;
  memoryGb: number;
  coarsePointer: boolean;
  saveData: boolean;
  width: number;
  height: number;
  dpr: number;
  /** WebGL renderer string when known ("software" renderers are detected). */
  gpu?: string;
};

export type DeviceClass = "desktop" | "laptop" | "tablet" | "phone";

export function classifyDevice(d: DeviceInfo): DeviceClass {
  const short = Math.min(d.width, d.height);
  if (d.coarsePointer && short < 600) return "phone";
  if (d.coarsePointer && short < 1100) return "tablet";
  if (d.cores >= 8 && d.memoryGb >= 8 && d.width >= 1600) return "desktop";
  return "laptop";
}

export function chooseTier(d: DeviceInfo): QualityTier {
  if (/swiftshader|software|llvmpipe/i.test(d.gpu ?? "")) return "low";
  const cls = classifyDevice(d);
  if (d.saveData) return "low";
  if (cls === "phone") return d.cores >= 8 && d.memoryGb >= 6 ? "medium" : "low";
  if (cls === "tablet") return d.cores >= 6 && d.memoryGb >= 4 ? "medium" : "low";
  if (cls === "desktop") return "ultra";
  return d.cores >= 6 && d.memoryGb >= 8 ? "high" : "medium";
}

const ORDER: QualityTier[] = ["ultra", "high", "medium", "low"];

export function lowerTier(t: QualityTier): QualityTier {
  return ORDER[Math.min(ORDER.length - 1, ORDER.indexOf(t) + 1)];
}

/**
 * Resolution that follows the device. It looks at the real time between frames,
 * not at what the browser says about the hardware.
 *
 *  - a moving average decides, over a window, so one hitch changes nothing;
 *  - two thresholds: it goes down above the target and only comes back up when
 *    there is clear room (hysteresis), and going up asks for three times longer;
 *  - each time that going up had to be undone, the next attempt waits twice as
 *    long; after three it settles;
 *  - when the smallest resolution is not enough, `economy` asks the scene to drop
 *    the glow, the most expensive pass that can go without touching the drawing.
 *
 * Only the size of the buffers moves: canvas, room and textures stay.
 */
export class DynamicResolution {
  scale = 1;
  economy = false;
  changes = 0;
  private samples: number[] = [];
  private last = 0;
  private patience = 6000;
  private raised = false;
  private undone = 0;
  constructor(private readonly targetMs: number, private readonly min = 0.6, private readonly step = 0.12) {}

  /** Returns true when scale or economy changed. `now` in ms. */
  record(frameMs: number, now: number): boolean {
    if (frameMs > 600) {
      this.samples = []; // a hidden tab or a load: it says nothing about the scene
      return false;
    }
    if (!this.last) this.last = now;
    this.samples.push(frameMs);
    if (this.samples.length < 45) return false;
    if (this.samples.length > 90) this.samples.shift();
    const since = now - this.last;
    if (since < 1500) return false;
    const sorted = [...this.samples].sort((a, b) => a - b);
    const core = sorted.slice(Math.floor(sorted.length * 0.1), Math.ceil(sorted.length * 0.9));
    const mean = core.reduce((a, b) => a + b, 0) / core.length;
    if (mean > this.targetMs * 1.18) {
      if (this.scale > this.min + 1e-3) {
        // far from the target it goes down in bigger steps
        this.scale = Math.max(this.min, this.scale - this.step * (mean > this.targetMs * 1.7 ? 2 : 1));
        if (this.raised) {
          this.undone += 1;
          this.patience *= 2;
        }
      } else if (!this.economy) this.economy = true;
      else return false;
      return this.commit(now, false);
    }
    // a display with vsync never shows less than its period: "room" is being on target without a late frame
    const late = sorted[Math.floor(sorted.length * 0.95)] > this.targetMs * 1.3;
    if (!late && mean < this.targetMs * 1.06 && since > this.patience && this.undone < 3) {
      if (this.scale >= 1 && !this.economy) return false;
      if (this.scale >= 0.8 && this.economy) this.economy = false;
      else this.scale = Math.min(1, this.scale + this.step);
      return this.commit(now, true);
    }
    return false;
  }
  private commit(now: number, raised: boolean): true {
    this.samples = [];
    this.last = now;
    this.raised = raised;
    this.changes += 1;
    return true;
  }
}

/** Milliseconds that a megapixel of a shader like hers costs, measured on the device. */
export type ProbeResult = { msPerMp: number };

/** What the probe says goes over what the device claims: a "gaming" phone that is hot, or a modest one that is not. */
export function tierFromProbe(guess: QualityTier, probe: ProbeResult | null, cls: DeviceClass): QualityTier {
  if (!probe || !Number.isFinite(probe.msPerMp)) return guess;
  const ms = probe.msPerMp;
  const measured: QualityTier = ms < 0.9 ? "ultra" : ms < 2.4 ? "high" : ms < 6 ? "medium" : "low";
  // memory and heat also matter on what is held in the hand: never over medium there
  const cap = cls === "phone" || cls === "tablet" ? "medium" : "ultra";
  const worst = ORDER.indexOf(measured) < ORDER.indexOf(cap) ? cap : measured;
  // one step at most above the guess
  return ORDER.indexOf(worst) < ORDER.indexOf(guess) - 1 ? ORDER[ORDER.indexOf(guess) - 1] : worst;
}
