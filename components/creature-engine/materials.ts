import {
  CanvasTexture, DoubleSide, MeshPhysicalMaterial, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace,
  type Mesh, type MeshStandardMaterialParameters, type Object3D, type Texture,
} from "three";


/* ---------- telas, cueros, metales ---------- */

const materials = new Map<string, MeshStandardMaterial>();

export type Painter = (ctx: CanvasRenderingContext2D, w: number, h: number) => void;

interface Sheet {
  texture: CanvasTexture;
  canvas: HTMLCanvasElement;
  w: number;
  h: number;
  paint: Painter;
  painted: boolean;
  /** Cuántos modelos visibles la llevan puesta, y cuándo se usó por última vez. */
  pins: number;
  used: number;
}
const sheets = new Map<string, Sheet>();
const bySheet = new WeakMap<Texture, Sheet>();
/** Telas pintadas que se conservan sin que nadie las lleve puestas. */
const SPARE_SHEETS = 36;
let clock = 0;

/** Declara una tela. No ocupa memoria hasta que `prepare` la pinta. */
export function canvasTexture(key: string, w: number, h: number, paint: Painter, color = true): CanvasTexture {
  const known = sheets.get(key);
  if (known) return known.texture;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const texture = new CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.anisotropy = 4;
  if (color) texture.colorSpace = SRGBColorSpace;
  const sheet: Sheet = { texture, canvas, w, h, paint, painted: false, pins: 0, used: 0 };
  sheets.set(key, sheet);
  bySheet.set(texture, sheet);
  return texture;
}

export function paintTexture(texture: Texture) {
  const sheet = bySheet.get(texture);
  if (!sheet) return;
  sheet.used = clock += 1;
  if (sheet.painted) return;
  sheet.canvas.width = sheet.w;
  sheet.canvas.height = sheet.h;
  const ctx = sheet.canvas.getContext("2d");
  if (ctx) sheet.paint(ctx, sheet.w, sheet.h);
  sheet.painted = true;
  texture.needsUpdate = true;
}

/** Libera las telas que hace más tiempo que no se ven. */
function trim() {
  const spare = [...sheets.values()].filter((sheet) => sheet.painted && sheet.pins === 0).sort((a, b) => a.used - b.used);
  for (const sheet of spare.slice(0, Math.max(0, spare.length - SPARE_SHEETS))) {
    sheet.texture.dispose();
    sheet.canvas.width = sheet.canvas.height = 1;
    sheet.painted = false;
  }
}

/** Pinta las telas de un modelo y las retiene. Devuelve la función que las suelta. */
export function prepare(root: Object3D): () => void {
  const held = new Set<Sheet>();
  root.traverse((node) => {
    const material = (node as Partial<Mesh>).material;
    for (const entry of Array.isArray(material) ? material : material ? [material] : []) {
      const { map, bumpMap, emissiveMap } = entry as Partial<MeshStandardMaterial>;
      for (const texture of [map, bumpMap, emissiveMap]) {
        const sheet = texture && bySheet.get(texture);
        if (!texture || !sheet || held.has(sheet)) continue;
        paintTexture(texture);
        sheet.pins += 1;
        held.add(sheet);
      }
    }
  });
  let released = false;
  return () => {
    if (released) return;
    released = true;
    held.forEach((sheet) => { sheet.pins -= 1; });
    trim();
  };
}

type Weave = "cloth" | "knit" | "leather" | "carbon" | "straw" | "wool";

const speckle = (ctx: CanvasRenderingContext2D, w: number, h: number, count: number, spread: number, size: number) => {
  for (let i = 0; i < count; i += 1) {
    const v = 128 + (Math.random() - 0.5) * spread;
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(Math.random() * w, Math.random() * h, size, size);
  }
};

const WEAVES: Record<Weave, Painter> = {
  cloth: (ctx, w, h) => {
    for (let y = 0; y < h; y += 4) for (let x = 0; x < w; x += 4) {
      const v = (x / 4 + y / 4) % 2 ? 150 : 106;
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, 3, 3);
    }
  },
  knit: (ctx, w, h) => {
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    for (let x = 0; x < w; x += 16) for (let y = -8; y < h; y += 12) {
      ctx.strokeStyle = "#e6e6e6";
      ctx.beginPath();
      ctx.moveTo(x + 2, y);
      ctx.lineTo(x + 8, y + 9);
      ctx.lineTo(x + 14, y);
      ctx.stroke();
    }
  },
  wool: (ctx, w, h) => speckle(ctx, w, h, 5200, 190, 3),
  leather: (ctx, w, h) => speckle(ctx, w, h, 2600, 90, 5),
  carbon: (ctx, w, h) => {
    for (let y = 0; y < h; y += 16) for (let x = 0; x < w; x += 16) {
      const v = (x / 16 + y / 16) % 2 ? 190 : 70;
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, 15, 15);
    }
  },
  straw: (ctx, w, h) => {
    for (let y = 0; y < h; y += 10) for (let x = 0; x < w; x += 20) {
      const shift = (y / 10) % 2 ? 10 : 0;
      ctx.fillStyle = "#d8d8d8";
      ctx.fillRect(x + shift, y, 18, 8);
    }
  },
};

export function weave(kind: Weave, repeat = 1): CanvasTexture {
  return canvasTexture(`weave:${kind}:${repeat}`, 256, 256, (ctx, w, h) => {
    ctx.fillStyle = "#808080";
    ctx.fillRect(0, 0, w, h);
    WEAVES[kind](ctx, w, h);
  }, false);
}

interface Look3D extends Omit<MeshStandardMaterialParameters, "color"> {
  color?: string;
  bump?: Weave;
  repeat?: number;
  coat?: number;
}

/** Material cacheado: la misma receta comparte programa y texturas entre prendas. */
export function surface({ bump, repeat = 3, coat, map, emissiveMap, ...rest }: Look3D): MeshStandardMaterial {
  const key = JSON.stringify([bump, repeat, coat, map?.uuid, emissiveMap?.uuid, rest]);
  const cached = materials.get(key);
  if (cached) return cached;
  const base: MeshStandardMaterialParameters = { roughness: 0.78, metalness: 0, ...rest, ...(map && { map }), ...(emissiveMap && { emissiveMap }) };
  if (bump) {
    const texture = weave(bump, repeat);
    texture.repeat.set(repeat * 2, repeat);
    base.bumpMap = texture;
    base.bumpScale = bump === "knit" || bump === "straw" ? 3 : 1.2;
  }
  const material = coat ? new MeshPhysicalMaterial({ ...base, clearcoat: coat, clearcoatRoughness: 0.12 }) : new MeshStandardMaterial(base);
  materials.set(key, material);
  return material;
}

export const cloth = (color: string, extra: Look3D = {}) => surface({ color, bump: "cloth", repeat: 5, roughness: 0.86, ...extra });
export const leather = (color: string, extra: Look3D = {}) => surface({ color, bump: "leather", roughness: 0.55, ...extra });
export const plastic = (color: string, extra: Look3D = {}) => surface({ color, roughness: 0.3, ...extra });
export const paint = (color: string, extra: Look3D = {}) => surface({ color, roughness: 0.32, coat: 1, ...extra });
export const metal = (color = "#c9ced4", extra: Look3D = {}) => surface({ color, metalness: 0.95, roughness: 0.28, ...extra });
export const gold = (extra: Look3D = {}) => surface({ color: "#ffbe3a", metalness: 0.82, roughness: 0.26, emissive: "#c97a08", emissiveIntensity: 0.42, ...extra });
export const lit = (color: string, power = 1.6) => surface({ color, emissive: color, emissiveIntensity: power, roughness: 0.4 });
export const gem = (color: string) => surface({ color, roughness: 0.05, metalness: 0.1, coat: 1, emissive: color, emissiveIntensity: 0.45, flatShading: true });
export const glass = (color: string, opacity = 0.35) => surface({ color, roughness: 0.04, metalness: 0.25, transparent: true, opacity, side: DoubleSide, depthWrite: false, coat: 1 });

/** Libera la memoria de vídeo al salir. Las telas quedan declaradas para la próxima visita. */
export function disposeMaterials() {
  materials.forEach((material) => material.dispose());
  sheets.forEach((sheet) => {
    sheet.texture.dispose();
    sheet.canvas.width = sheet.canvas.height = 1;
    sheet.painted = false;
  });
}
