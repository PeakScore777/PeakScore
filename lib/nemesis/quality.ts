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
  /** Target frame time in ms the governor tries to keep. */
  targetFrameMs: number;
};

export const QUALITY_PROFILES: Record<QualityTier, QualityProfile> = {
  ultra: { tier: "ultra", dpr: [1, 1.5], shadows: true, shadowMapSize: 2048, antialias: true, particles: 220, dust: 520, maxPointLights: 6, boardTexture: 2048, anisotropy: 8, targetFrameMs: 16.7 },
  high: { tier: "high", dpr: [1, 1.25], shadows: true, shadowMapSize: 1024, antialias: true, particles: 160, dust: 360, maxPointLights: 5, boardTexture: 2048, anisotropy: 8, targetFrameMs: 16.7 },
  medium: { tier: "medium", dpr: [1, 1.1], shadows: true, shadowMapSize: 1024, antialias: true, particles: 100, dust: 200, maxPointLights: 4, boardTexture: 2048, anisotropy: 4, targetFrameMs: 20 },
  low: { tier: "low", dpr: [0.75, 1], shadows: false, shadowMapSize: 512, antialias: false, particles: 48, dust: 80, maxPointLights: 3, boardTexture: 1024, anisotropy: 1, targetFrameMs: 33.3 },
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
export function higherTier(t: QualityTier): QualityTier {
  return ORDER[Math.max(0, ORDER.indexOf(t) - 1)];
}

/**
 * Watches frame times and steps the tier down when the device cannot keep the
 * target, and (cautiously) back up when there is a lot of headroom. It uses a
 * trimmed average over a window, so one hitch (a GLB decode) never lowers the
 * quality, and it waits between changes so the picture does not flicker.
 */
export class QualityGovernor {
  private samples: number[] = [];
  private since = 0;
  private lowered = 0;
  readonly floor: QualityTier;
  constructor(public tier: QualityTier, private readonly cap: QualityTier = "ultra", floor: QualityTier = "low") {
    this.floor = floor;
  }

  /** frameMs: duration of the last frame. now: ms timestamp. Returns the new tier if it changed. */
  record(frameMs: number, now: number): QualityTier | null {
    if (frameMs > 1000) return null; // a tab that was hidden
    this.samples.push(frameMs);
    if (this.samples.length < 90) return null;
    if (now - this.since < 4000 && this.since !== 0) {
      this.samples.shift();
      return null;
    }
    const sorted = [...this.samples].sort((a, b) => a - b);
    const trimmed = sorted.slice(Math.floor(sorted.length * 0.1), Math.ceil(sorted.length * 0.9));
    const mean = trimmed.reduce((a, b) => a + b, 0) / trimmed.length;
    this.samples = [];
    const target = QUALITY_PROFILES[this.tier].targetFrameMs;
    if (mean > target * 1.25 && this.tier !== this.floor) {
      this.tier = lowerTier(this.tier);
      this.since = now;
      this.lowered += 1;
      return this.tier;
    }
    // raise only if we have never had to lower, and there is a lot of room
    if (this.lowered === 0 && mean < target * 0.55 && ORDER.indexOf(this.tier) > ORDER.indexOf(this.cap)) {
      this.tier = higherTier(this.tier);
      this.since = now;
      return this.tier;
    }
    return null;
  }
}
