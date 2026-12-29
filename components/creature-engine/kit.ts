import { LEVEL_ARM } from "@/lib/creature/grips";
import {
  BackSide, Bone, Box3, BufferAttribute, BufferGeometry, CatmullRomCurve3, CylinderGeometry, Group, PlaneGeometry, SphereGeometry, TorusGeometry, TubeGeometry, Vector3, type Material, type MeshStandardMaterial, type Object3D,
} from "three";

import { NECK_SLOPE, handField, neckline, restPositions, skin, skullField, sleeveField, surfacePoint, trouserField, type Anchors, type BoneName } from "./body";
import { cached } from "./cache";
import { canvasTexture, cloth, surface, weave, type Painter } from "./materials";
import { box, capsule, clamp, cylinderUV, ellipsoid, meshField, smax, smin, type Bounds, type Field, type Vec } from "./sdf";
import { poseArm } from "./posing";
import { group, mesh, type GarmentBuilder, type Motion, type Wear } from "./wear";

const SIDES = [1, -1] as const;

/** Convierte una posición del cuerpo en reposo a la del hueso que la lleva. */
export function local(a: Anchors, bone: BoneName, p: Vec): Vec {
  const rest = restPositions(a)[bone];
  return [p[0] - rest[0], p[1] - rest[1], p[2] - rest[2]];
}

/* ---------- telas pintadas ---------- */

/** El lienzo rodea el torso: x=512 es el centro del pecho, y=336 la cadera. */
export const TORSO_W = 1024;
export const TORSO_H = 448;
export const HIP_Y = 336;

export type Draw = (ctx: CanvasRenderingContext2D) => void;

export const fill = (color: string): Draw => (ctx) => {
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
};
export const rect = (color: string, x: number, y: number, w: number, h: number): Draw => (ctx) => {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
};
export const poly = (color: string, ...points: number[]): Draw => (ctx) => {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
  ctx.fill();
};
export const line = (color: string, width: number, points: number[], dash: number[] = []): Draw => (ctx) => {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = dash.length ? "butt" : "round";
  ctx.lineJoin = "round";
  ctx.setLineDash(dash);
  ctx.beginPath();
  for (let i = 0; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
  ctx.stroke();
  ctx.restore();
};
export const disc = (color: string, x: number, y: number, r: number): Draw => (ctx) => {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
};
export const text = (value: string, color: string, x: number, y: number, size: number, outline?: string): Draw => (ctx) => {
  ctx.font = `900 ${size}px "Arial Black", Arial, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  if (outline) {
    ctx.lineWidth = size * 0.16;
    ctx.lineJoin = "round";
    ctx.strokeStyle = outline;
    ctx.strokeText(value, x, y);
  }
  ctx.fillStyle = color;
  ctx.fillText(value, x, y);
};
/** Chispa: emblema neutral de las prendas. Ninguna pieza lleva marcas de la plataforma. */
export const spark = (color: string, x: number, y: number, size: number): Draw => (ctx) => {
  const k = size * 0.62;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x + k * 0.1, y - k);
  ctx.bezierCurveTo(x + k * 0.2, y - k * 0.35, x + k * 0.8, y - k * 0.2, x + k * 0.72, y + k * 0.35);
  ctx.bezierCurveTo(x + k * 0.62, y + k * 0.95, x - k * 0.62, y + k * 0.95, x - k * 0.7, y + k * 0.35);
  ctx.bezierCurveTo(x - k * 0.75, y - k * 0.05, x - k * 0.4, y - k * 0.15, x - k * 0.36, y - k * 0.5);
  ctx.bezierCurveTo(x - k * 0.12, y - k * 0.42, x + k * 0.1, y - k * 0.62, x + k * 0.1, y - k);
  ctx.fill();
};
export const seams = (color = "rgba(0,0,0,.28)"): Draw => (ctx) => {
  for (const x of [250, 774]) line(color, 3, [x, 60, x, 420], [10, 7])(ctx);
  line(color, 3, [0, HIP_Y + 46, 1024, HIP_Y + 46], [10, 7])(ctx);
};
export const zipper = (color = "#d9dde0", from = 60, to = 420): Draw => (ctx) => {
  rect("rgba(0,0,0,.35)", 504, from, 16, to - from)(ctx);
  ctx.fillStyle = color;
  for (let y = from; y < to; y += 9) ctx.fillRect(506 + ((y / 9) % 2) * 5, y, 7, 5);
};
export const buttons = (color: string, x = 512, from = 150, step = 52, count = 4): Draw => (ctx) => {
  for (let i = 0; i < count; i += 1) {
    disc("rgba(0,0,0,.3)", x + 1, from + i * step + 3, 10)(ctx);
    disc(color, x, from + i * step, 9)(ctx);
    disc("rgba(0,0,0,.4)", x - 3, from + i * step, 1.8)(ctx);
    disc("rgba(0,0,0,.4)", x + 3, from + i * step, 1.8)(ctx);
  }
};
export const pocket = (color: string, x: number, y: number, w = 74, h = 66): Draw => (ctx) => {
  rect(color, x - w / 2, y, w, h)(ctx);
  line("rgba(0,0,0,.35)", 3, [x - w / 2, y, x - w / 2, y + h, x + w / 2, y + h, x + w / 2, y])(ctx);
  line("rgba(255,255,255,.35)", 2, [x - w / 2 + 5, y + 6, x + w / 2 - 5, y + 6], [6, 4])(ctx);
};
/** Solapas con camisa y corbata. */
export const lapels = (jacket: string, shirt: string, tie?: string): Draw => (ctx) => {
  poly(shirt, 432, 40, 592, 40, 512, 250)(ctx);
  if (tie) {
    poly(tie, 498, 84, 526, 84, 532, 108, 492, 108)(ctx);
    poly(tie, 498, 106, 526, 106, 538, 206, 512, 240, 486, 206)(ctx);
  }
  poly(jacket, 424, 40, 452, 40, 512, 250, 470, 214, 446, 170, 470, 150, 420, 130)(ctx);
  poly(jacket, 600, 40, 572, 40, 512, 250, 554, 214, 578, 170, 554, 150, 604, 130)(ctx);
  line("rgba(0,0,0,.45)", 4, [446, 60, 420, 130, 470, 150, 446, 170, 512, 250, 578, 170, 554, 150, 604, 130, 578, 60])(ctx);
  line("rgba(0,0,0,.45)", 4, [512, 250, 512, 420])(ctx);
};
export const tricolor = (x: number, y: number, w: number, h: number): Draw => (ctx) => {
  rect("#ffcd00", x, y, w, h / 2)(ctx);
  rect("#0a3a8f", x, y + h / 2, w, h / 4)(ctx);
  rect("#d11a2a", x, y + (h * 3) / 4, w, h / 4)(ctx);
};
export const checkers = (a: string, b: string, x: number, y: number, w: number, h: number, size: number): Draw => (ctx) => {
  for (let j = 0; j * size < h; j += 1) for (let i = 0; i * size < w; i += 1) rect((i + j) % 2 ? a : b, x + i * size, y + j * size, size, size)(ctx);
};

const paintAll = (draws: Draw[]): Painter => (ctx) => draws.forEach((draw) => draw(ctx));

type Finish = "cloth" | "sport" | "shine" | "wool" | "leather" | "metal";
const FINISH: Record<Finish, { roughness: number; metalness?: number; bump?: Parameters<typeof weave>[0]; coat?: number }> = {
  cloth: { roughness: 0.88, bump: "cloth" },
  sport: { roughness: 0.62, bump: "cloth" },
  shine: { roughness: 0.42, coat: 0.4 },
  wool: { roughness: 0.98, bump: "knit" },
  leather: { roughness: 0.5, bump: "leather" },
  metal: { roughness: 0.3, metalness: 0.8 },
};

/** Tela pintada a mano: `draws` se pinta una vez y se reutiliza en todas las etapas. */
export function fabric(key: string, draws: Draw[], finish: Finish = "cloth", w = TORSO_W, h = TORSO_H, glow = 0): MeshStandardMaterial {
  const map = canvasTexture(`fabric:${key}`, w, h, paintAll(draws));
  const { bump, ...rest } = FINISH[finish];
  return surface({ ...rest, map, bump, repeat: 6, color: "#ffffff", ...(glow > 0 && { emissive: "#ffffff", emissiveMap: map, emissiveIntensity: glow }) });
}

/* ---------- prendas que siguen al cuerpo ---------- */

/** Altura donde la camisa se encuentra con el pantalón. */
export const waistline = (a: Anchors) => a.headY - a.mass[1] * 0.85;
/** Punto sobre el traje: `angle` 0 = frente, `t` 0 = cintura y 1 = cuello. */
export const onSuit = (a: Anchors, angle: number, t: number, out = 0.024): Vec => {
  const low = waistline(a);
  let y = low + (a.chest - low) * t;
  for (let i = 0; i < 3; i += 1) y = low + (neckline(a, surfacePoint(a, angle, y)[2]) - low) * t;
  return surfacePoint(a, angle, y, out);
};

/**
 * UV del torso. El dibujo del pecho y el de la espalda conservan su proporción;
 * los costados toman el color lateral del diseño. Con `wrap` el estampado da la
 * vuelta completa sin interrumpirse.
 */
function suitUV(geometry: BufferGeometry, a: Anchors, wrap: boolean): BufferGeometry {
  const PX = 1150, TOP = 78;
  const position = geometry.getAttribute("position"), uv = geometry.getAttribute("uv") as BufferAttribute;
  const low = waistline(a), rise = (HIP_Y - TOP) / (a.chest - low);
  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i), z = position.getZ(i);
    // La envoltura cilíndrica ya separó la costura: u > 1 marca la copia del otro lado.
    const turn = (uv.getX(i) - 0.5) * 2 * Math.PI;
    const side = turn >= 0 ? 1 : -1, r = Math.hypot(x, z * (a.mass[0] / a.mass[2])), arc = Math.abs(turn) * r, half = Math.PI * r;
    let px = arc * PX;
    if (!wrap) {
      const zone = Math.min(262, half * PX * 0.45);
      if (half * PX - px < zone) px = 512 - (half * PX - px);
      else if (px > zone) px = zone + ((px - zone) / Math.max(1, half * PX - 2 * zone)) * (512 - 2 * zone);
    }
    const slope = (a.mass[2] - z) * NECK_SLOPE;
    const top = a.chest + slope, y = position.getY(i);
    const v = y > low ? HIP_Y - ((y - low) / (top - low)) * (HIP_Y - TOP) : HIP_Y + (low - y) * rise;
    uv.setXY(i, 0.5 + (side * px) / TORSO_W, 1 - v / TORSO_H);
  }
  return geometry;
}

/** Aro que sigue el cuello del traje: más alto por detrás. */
export function neckRing(a: Anchors, tube: number, out = 0.02, drop = 0, squash = 1): BufferGeometry {
  return cached(`ring:${a.index}:${tube}:${out}:${drop}:${squash}`, () => {
    const points = Array.from({ length: 40 }, (_, i) => {
      const angle = (i / 40) * Math.PI * 2;
      let p = surfacePoint(a, angle, a.chest);
      for (let k = 0; k < 3; k += 1) p = surfacePoint(a, angle, neckline(a, p[2]) - drop, out);
      return new Vector3(...p);
    });
    const ring = new TubeGeometry(new CatmullRomCurve3(points, true), 96, tube, 10, true);
    if (squash !== 1) {
      const p = ring.getAttribute("position");
      const curve = new CatmullRomCurve3(points, true);
      const center = new Vector3();
      for (let i = 0; i <= 96; i += 1) {
        curve.getPointAt((i / 96) % 1, center);
        for (let k = 0; k <= 10; k += 1) { const n = i * 11 + k; p.setY(n, center.y + (p.getY(n) - center.y) * squash); }
      }
      ring.computeVertexNormals();
    }
    return skin(ring, a);
  });
}

/** Estampado aparte (número, letrero, escudo) pegado a la curva del traje. */
export function decal(a: Anchors, key: string, draws: Draw[], options: { angle?: number; at?: number; width: number; height: number; out?: number }): { geometry: BufferGeometry; material: Material } {
  const { angle = 0, at = 0.5, width, height, out = 0.03 } = options;
  const W = 256, H = Math.round((256 * height) / width);
  const map = canvasTexture(`decal:${key}`, W, H, (ctx) => { ctx.clearRect(0, 0, W, H); draws.forEach((draw) => draw(ctx)); });
  const geometry = cached(`decal:${a.index}:${angle}:${at}:${width}:${height}:${out}`, () => {
    const plane = new PlaneGeometry(1, 1, 14, 8);
    const p = plane.getAttribute("position"), center = onSuit(a, angle, at), radius = Math.hypot(center[0], center[2]);
    for (let i = 0; i < p.count; i += 1) {
      const q = surfacePoint(a, angle + (p.getX(i) * width) / radius, center[1] + p.getY(i) * height, out);
      p.setXYZ(i, ...q);
    }
    plane.computeVertexNormals();
    return skin(plane, a);
  });
  return { geometry, material: surface({ map, transparent: true, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }) };
}

/** Reasigna UV a lo largo de una extremidad: u rodea, v va del arranque (1) al extremo (0). */
function limbUV(geometry: BufferGeometry, from: Vec, dir: Vec, length: number): BufferGeometry {
  const position = geometry.getAttribute("position");
  const uv = new Float32Array(position.count * 2);
  const axis = new Vector3(...dir).normalize();
  const front = new Vector3(0, 0, 1).addScaledVector(axis, -axis.z).normalize();
  const sideways = new Vector3().crossVectors(axis, front);
  const p = new Vector3();
  for (let i = 0; i < position.count; i += 1) {
    p.set(position.getX(i) - from[0], position.getY(i) - from[1], position.getZ(i) - from[2]);
    const t = p.dot(axis);
    uv[i * 2] = 0.5 + Math.atan2(p.dot(sideways), p.dot(front)) / (2 * Math.PI);
    uv[i * 2 + 1] = 1 - t / length;
  }
  geometry.setAttribute("uv", new BufferAttribute(uv, 2));
  return geometry;
}

export interface TopSpec {
  id: string;
  torso: Material;
  thick?: number;
  /** Menor que -0,08: abrigo o bata que cae sobre las piernas. */
  hem?: number;
  flare?: number;
  sleeves?: { to: number; material: Material; cuff?: Material; flare?: number };
  trousers?: { to: number; material: Material; flare?: number; thick?: number };
  socks?: Material;
  collar?: { material: Material; kind?: "crew" | "stand" | "hood" };
  belt?: Material;
  /** El estampado rodea el cuerpo sin costados lisos. */
  wrap?: boolean;
  decals?: (a: Anchors) => { geometry: BufferGeometry; material: Material }[];
  extras?: (a: Anchors) => Wear["attached"];
}

const flat = (geometry: BufferGeometry) => {
  geometry.computeBoundingSphere();
  return geometry;
};

export function top(spec: TopSpec): GarmentBuilder {
  const thick = Math.max(0.018, spec.thick ?? 0.02);
  return (a) => {
    const i = a.index, [rx, ry, rz] = a.mass, low = waistline(a);
    const skinned: NonNullable<Wear["skinned"]> = [];
    const long = Math.min(0, (spec.hem ?? 0) + 0.06), flare = spec.flare ?? 0;
    const bottom = long < 0 ? Math.max(a.ankle * 0.7, a.headY - ry + long * 0.9) : low;
    const whole: Bounds = { min: [-rx - 0.12, 0, -rz - 0.14], max: [rx + 0.12, a.headY + ry * 0.2, rz + 0.14] };
    skinned.push({
      material: spec.torso,
      geometry: cached(`suit:${i}:${thick}:${long}:${flare}:${spec.wrap ?? false}`, () => {
        const shell = skullField(a, thick);
        const skirt: Field = (x, y, z) => { const k = 0.83 + clamp((low - y) / 0.2) * (0.05 + flare * 2); return (Math.hypot(x / (rx * k), z / (rz * k)) - 1) * rz * k * 0.9; };
        const field: Field = (x, y, z) => {
          let d = shell(x, y, z);
          if (long < 0) d = smin(d, smax(skirt(x, y, z), y - low - 0.02, 0.05), 0.04);
          return smax(smax(d, bottom - y, 0.02), y - neckline(a, z), 0.02);
        };
        return flat(skin(suitUV(cylinderUV(meshField(field, whole, 0.0235), 0, 1), a, spec.wrap ?? false), a));
      }),
    });
    const limb = (key: string, field: Field, from: Vec, dir: Vec, length: number, bounds: Bounds, cell = 0.0165) =>
      cached(key, () => flat(skin(limbUV(meshField(field, bounds, cell), from, dir, length), a)));
    const reach = a.hand[0] + a.arm.hand;
    for (const side of SIDES) {
      if (spec.sleeves) {
        const { to, material, cuff, flare: wide = 0 } = spec.sleeves;
        const s: Vec = [a.shoulder[0] * side, a.shoulder[1], a.shoulder[2]], d: Vec = [a.armDir[0] * side, a.armDir[1], a.armDir[2]];
        const bounds: Bounds = { min: [side > 0 ? rx * 0.55 : -reach, 0, -0.16], max: [side > 0 ? reach : -rx * 0.55, a.headY + 0.05, 0.34] };
        const length = a.arm.length * to, extra = thick * 0.75;
        skinned.push({ material, geometry: limb(`sleeve:${i}:${side}:${to}:${thick}:${wide}`, sleeveField(a, side, 0, to, extra, wide * 0.8), s, d, length, bounds) });
        if (cuff) skinned.push({ material: cuff, geometry: limb(`cuff:${i}:${side}:${to}:${thick}:${wide}`, sleeveField(a, side, to - 0.16, to + 0.03, extra + 0.006 + wide * 0.8), s, d, length, bounds) });
      }
      if (spec.trousers) {
        const { to, material, flare: wide = 0, thick: leg = 0.013 } = spec.trousers;
        const field = trouserField(a, side, to, leg, wide * 0.8), hips = skullField(a, thick - 0.004);
        const waist = low + 0.012;
        const bounds: Bounds = { min: [side > 0 ? -0.02 : -rx - 0.08, 0, -rz - 0.08], max: [side > 0 ? rx + 0.08 : 0.02, waist + 0.04, rz + 0.1] };
        skinned.push({ material, geometry: limb(`leg:${i}:${side}:${to}:${leg}:${wide}:${thick}`, (x, y, z) => smax(smax(smin(field(x, y, z), hips(x, y, z), 0.045), y - waist, 0.012), -side * x - 0.003, 0.006), [side * a.legX, waist, 0], [0, -1, 0], waist - a.ankle * 0.9, bounds, 0.02) });
      }
      if (spec.socks) {
        const sock = trouserField(a, side, 1.4, 0.01), upTo = a.ankle + a.leg.length * 0.55;
        skinned.push({ material: spec.socks, geometry: limb(`sock:${i}:${side}`, (x, y, z) => smax(sock(x, y, z), y - upTo, 0.012), [side * a.legX, upTo, 0], [0, -1, 0], a.leg.length * 0.7, { min: [side > 0 ? 0 : -0.45, 0, -0.2], max: [side > 0 ? 0.45 : 0, a.hip + 0.1, 0.2] }) });
      }
    }
    if (spec.collar) {
      const { material, kind = "crew" } = spec.collar;
      skinned.push({ material, geometry: neckRing(a, kind === "hood" ? 0.038 : kind === "stand" ? 0.02 : 0.016, thick - 0.004, kind === "stand" ? -0.012 : 0.004, kind === "stand" ? 1.9 : 1.1) });
    }
    skinned.push(...(spec.decals?.(a) ?? []));
    const attached: NonNullable<Wear["attached"]> = [...(spec.extras?.(a) ?? [])];
    if (spec.belt) {
      const strapShell = skullField(a, thick + 0.008);
      skinned.push({ material: spec.belt, geometry: cached(`belt:${i}:${thick}`, () => flat(skin(cylinderUV(meshField((x, y, z) => smax(strapShell(x, y, z), Math.abs(y - low - 0.008) - 0.02, 0.01), whole, 0.02), 0, 1), a))) });
      const at = surfacePoint(a, 0, low + 0.008, thick + 0.014);
      attached.push({ bone: "chest", object: mesh(new CylinderGeometry(0.034, 0.034, 0.016, 6), surface({ color: "#ffc14d", metalness: 0.9, roughness: 0.25 }), undefined, [Math.PI / 2 - 0.5, 0, 0]), at: local(a, "chest", at) });
    }
    return { skinned, attached };
  };
}

/* ---------- calzado ---------- */

export interface ShoeSpec {
  id: string;
  upper: Material;
  sole: Material;
  accent?: Material;
  /** Altura de la caña respecto al tobillo. */
  shaft?: number;
  soleHeight?: number;
  toe?: Material;
  laces?: string;
  studs?: Material;
  extras?: (r: number, side: 1 | -1) => Object3D[];
  tick?: (shoes: Object3D[], motion: Motion) => void;
}

export function shoe(spec: ShoeSpec): GarmentBuilder {
  return (a) => {
    const r = a.leg.radius, shaft = Math.min(spec.shaft ?? 0, a.leg.length * 0.55), sole = spec.soleHeight ?? 0.026;
    const studs = spec.studs ? 0.016 : 0;
    const upper = cached(`shoe:${a.index}:${shaft}`, () => {
      const foot = ellipsoid([0, r * 0.72, r * 0.5], [r * 1.34, r * 0.92, r * 1.85]);
      const heel = ellipsoid([0, r * 0.82, -r * 0.18], [r * 1.24, r * 1.0, r * 1.2]);
      const leg = capsule([0, r * 0.8, -r * 0.05], [0, a.ankle + 0.03 + shaft, -r * 0.02], r * 1.22, r * 1.26);
      const field: Field = (x, y, z) => smax(smax(smin(smin(foot(x, y, z), heel(x, y, z), 0.04), leg(x, y, z), 0.05), y - (a.ankle + 0.045 + shaft), 0.02), 0.012 - y, 0.012);
      return limbUV(meshField(field, { min: [-0.24, -0.02, -0.26], max: [0.24, a.ankle + 0.12 + shaft, 0.38] }, 0.017), [0, a.ankle + 0.045 + shaft, 0], [0, -1, 0], a.ankle + shaft);
    });
    const soleGeometry = cached(`sole:${a.index}:${sole}`, () => {
      const plate: Field = (x, y, z) => {
        const front = Math.hypot(x / 1.05, z - r * 1.05) - r * 1.32, back = Math.hypot(x, z + r * 0.35) - r * 1.2;
        const outline = smin(front, back, 0.1);
        return smax(outline, Math.abs(y - sole / 2) - sole / 2 - 0.004, 0.012);
      };
      return meshField(plate, { min: [-0.24, -0.03, -0.3], max: [0.24, 0.09, 0.42] }, 0.014);
    });
    const toe = spec.toe && cached(`toe:${a.index}`, () => {
      const foot = ellipsoid([0, r * 0.72, r * 0.5], [r * 1.34 + 0.008, r * 0.92 + 0.008, r * 1.85 + 0.008]);
      return meshField((x, y, z) => smax(smax(foot(x, y, z), r * 1.45 - z, 0.01), 0.014 - y, 0.01), { min: [-0.2, -0.01, 0], max: [0.2, 0.2, 0.36] }, 0.014);
    });
    const shoes: Object3D[] = [];
    const attached = SIDES.map((side) => {
      const item = group([upper, spec.upper], [soleGeometry, spec.sole]);
      if (toe && spec.toe) item.add(mesh(toe, spec.toe));
      if (spec.accent) {
        for (const x of SIDES) item.add(mesh(new TorusGeometry(r * 0.62, 0.0105, 8, 20, Math.PI * 1.05), spec.accent, [x * r * 1.24, r * 0.55, r * 0.35], [0, Math.PI / 2, 0], [1.25, 1, 1]));
        item.add(mesh(new TorusGeometry(r * 1.27, 0.0135, 8, 28), spec.accent, [0, a.ankle + 0.03 + shaft, -r * 0.02], [Math.PI / 2, 0, 0]));
      }
      if (spec.laces) {
        const cord = cloth(spec.laces);
        for (let n = 0; n < 3; n += 1) item.add(mesh(new TorusGeometry(r * 0.55, 0.0105, 6, 14, Math.PI), cord, [0, r * (1.4 - n * 0.09), r * (0.66 + n * 0.34)], [-0.3, 0, 0], [1.1, 0.5, 1]));
      }
      if (spec.studs) for (const [x, z] of [[-0.7, 1.9], [0.7, 1.9], [-0.8, 0.9], [0.8, 0.9], [-0.6, -0.8], [0.6, -0.8]]) item.add(mesh(new CylinderGeometry(0.015, 0.01, 0.026, 8), spec.studs, [x * r, -0.006, z * r]));
      for (const extra of spec.extras?.(r, side) ?? []) item.add(extra);
      item.position.set(0, -a.ankle + studs, 0);
      shoes.push(item);
      const holder = new Group().add(item);
      return { bone: (side === 1 ? "footR" : "footL") as BoneName, object: holder as Object3D };
    });
    return { attached, tick: spec.tick && ((motion) => spec.tick?.(shoes, motion)) };
  };
}

/* ---------- guantes y objetos en la mano ---------- */

export interface GloveSpec {
  material: Material;
  cuff?: Material;
  thick?: number;
  /** Placas de los nudillos. */
  knuckles?: Material;
  long?: number;
}

export function gloves({ material, cuff, thick = 0.013, knuckles, long = 0.22 }: GloveSpec): GarmentBuilder {
  return (a) => {
    const skinned: NonNullable<Wear["skinned"]> = [];
    const attached: NonNullable<Wear["attached"]> = [];
    for (const side of SIDES) {
      const reach = a.hand[0] + a.arm.hand * 1.5;
      const bounds: Bounds = { min: [side > 0 ? 0.3 : -reach, 0, -0.12], max: [side > 0 ? reach : -0.3, a.headY + 0.1, 0.42] };
      skinned.push({
        material,
        geometry: cached(`glove:${a.index}:${side}:${thick}:${long}`, () => {
          const hand = handField(a, side, thick * 0.9 + 0.005), wrist = sleeveField(a, side, 1 - long * 1.7, 1.15, thick * 1.1 + 0.012);
          return skin(limbUV(meshField((x, y, z) => smin(hand(x, y, z), wrist(x, y, z), 0.03), bounds, 0.0135), [a.wrist[0] * side, a.wrist[1], a.wrist[2]], [a.armDir[0] * side, a.armDir[1], a.armDir[2]], a.arm.hand * 2), a);
        }),
      });
      if (cuff) skinned.push({ material: cuff, geometry: cached(`glovecuff:${a.index}:${side}:${thick}:${long}`, () => skin(limbUV(meshField(sleeveField(a, side, 1 - long * 1.7, 1 - long * 1.7 + 0.26, thick * 1.1 + 0.022), bounds, 0.0175), [a.wrist[0] * side, a.wrist[1], a.wrist[2]], [a.armDir[0] * side, a.armDir[1], a.armDir[2]], 0.1), a)) });
      if (knuckles) {
        const r = a.arm.hand + thick;
        const plates = new Group();
        for (let n = 0; n < 3; n += 1) plates.add(mesh(new SphereGeometry(r * 0.24, 14, 10), knuckles, [side * r * 0.34, (1 - n) * r * 0.5 - r * 0.06, r * 0.42], undefined, [1.1, 0.9, 0.7]));
        attached.push({ bone: side === 1 ? "foreR" : "foreL", object: plates, at: local(a, side === 1 ? "foreR" : "foreL", [a.hand[0] * side, a.hand[1], a.hand[2]]) });
      }
    }
    return { skinned, attached };
  };
}

/** Objeto en la mano derecha del dibujo. Se diseña con el puño en el origen y en unidades de mano. */
export const held = (build: () => Object3D, tick?: (object: Object3D, motion: Motion) => void, tilt: Vec = [0, 0, 0], slide = 0): GarmentBuilder => (a) => {
  const object = build(), r = a.arm.hand;
  object.scale.setScalar(r / 0.092);
  object.rotation.set(...tilt);
  // El hueco del puño: los dedos cerrados pasan por delante del mango y la palma queda detrás.
  const d = new Vector3(...a.armDir), front = new Vector3(0, 0, 1).addScaledVector(d, -a.armDir[2]).normalize();
  const at = new Vector3(a.hand[0] + r * 0.35, a.hand[1], a.hand[2] + r * 0.55).addScaledVector(d, -r * 0.2).addScaledVector(front, r * (0.1 + slide));
  return { attached: [{ bone: "foreR", object: new Group().add(object), at: local(a, "foreR", [at.x, at.y, at.z]) }], tick: tick && ((motion) => tick(object, motion)) };
};

/** Orientación del antebrazo en la postura de carga: con ella se deja el objeto derecho sobre la palma. */
const levelFore = (() => {
  const upper = new Bone(), fore = new Bone();
  poseArm(upper, fore, 1, LEVEL_ARM.raise, LEVEL_ARM.fwd, LEVEL_ARM.bend);
  return upper.quaternion.clone().multiply(fore.quaternion);
})();

/**
 * Objeto que descansa sobre la palma (perfiles `tray`, `stand` y `cup` de lib/creature/grips.ts).
 * Su base real se mide y se apoya en la palma: nada se hunde ni flota. `out` y `reach` lo desplazan hacia
 * fuera del cuerpo y hacia las yemas, y `sink` lo asienta en una mano ahuecada, todo en radios de mano.
 */
export const palmHeld = (build: () => Object3D, tick?: (object: Object3D, motion: Motion) => void, options: { yaw?: number; out?: number; reach?: number; sink?: number; size?: number } = {}): GarmentBuilder => (a) => {
  const { yaw = 0, out = 0, reach = 0, sink = 0, size = 1 } = options;
  const object = build(), r = a.arm.hand;
  // Las partes móviles ocupan su sitio antes de medir la base.
  tick?.(object, { time: 0, dt: 0, swayX: 0, swayZ: 0, lift: 0, power: 0, visor: 0 });
  object.updateMatrixWorld(true);
  const box = new Box3().setFromObject(object), base = new Vector3((box.min.x + box.max.x) / 2, box.min.y, (box.min.z + box.max.z) / 2);
  const seat = new Group().add(object);
  seat.position.copy(base).negate();
  const holder = new Group().add(new Group().add(seat));
  const turn = holder.children[0];
  turn.scale.setScalar((r / 0.092) * size);
  turn.rotation.y = yaw;
  // Ejes de la mano en la postura de carga: palma arriba, dedos al frente.
  const inverse = levelFore.clone().invert();
  const up = new Vector3(0, 1, 0).applyQuaternion(inverse), fingers = new Vector3(...a.armDir), side = new Vector3(1, 0, 0).applyQuaternion(inverse);
  holder.quaternion.copy(inverse);
  const at = new Vector3(...a.hand).addScaledVector(up, r * (PALM_TOP - sink)).addScaledVector(fingers, r * reach).addScaledVector(side, r * out);
  return { attached: [{ bone: "foreR", object: holder, at: local(a, "foreR", [at.x, at.y, at.z]) }], tick: tick && ((motion) => tick(object, motion)) };
};
/** Altura de la palma sobre el centro de la mano, en radios de mano. */
const PALM_TOP = 0.68;

/** Algo colgado de la espalda. Se diseña con el origen en la superficie de la espalda, hacia -z. */
export const onBack = (build: () => Object3D, tick?: (object: Object3D, motion: Motion) => void, straps?: Material): GarmentBuilder => (a) => {
  const object = build();
  const [rx, ry] = a.mass;
  object.scale.setScalar((rx / 0.5) * 1.42);
  const at = surfacePoint(a, Math.PI, a.headY - ry * 0.34, 0.016);
  const attached: NonNullable<Wear["attached"]> = [{ bone: "chest", object: new Group().add(object), at: local(a, "chest", at) }];
  if (straps) for (const side of SIDES) {
    // La correa abraza la raíz del brazo, donde de verdad se sujeta una mochila.
    const strap = mesh(new TorusGeometry(a.arm.radius * 2.05, 0.016, 8, 32), straps);
    strap.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), new Vector3(side * a.armDir[0], a.armDir[1] + 0.25, a.armDir[2] - 0.12).normalize());
    attached.push({ bone: "chest", object: new Group().add(strap), at: local(a, "chest", [side * (a.shoulder[0] + a.armDir[0] * 0.022), a.shoulder[1] + 0.012, a.shoulder[2]]) });
  }
  return { attached, tick: tick && ((motion) => tick(object, motion)) };
};

/* ---------- capas y banderas ---------- */

/** Paño que nace en los hombros y reacciona a saltos y giros. */
export function cape(outer: MeshStandardMaterial, inner: string, options: { length?: number; width?: number; clasp?: Material; collar?: Material } = {}): GarmentBuilder {
  return (a) => {
    const COLS = 16, ROWS = 14;
    const [rx, ry, rz] = a.mass;
    const start = a.headY - ry * 0.2, length = (start - 0.07) * (options.length ?? 0.9);
    const geometry = new PlaneGeometry(1, 1, COLS, ROWS);
    const outside = mesh(geometry, outer), inside = mesh(geometry, surface({ color: inner, roughness: 0.7, side: BackSide, bump: "cloth" }));
    const position = geometry.getAttribute("position") as BufferAttribute;
    const drape = (m: Motion) => {
      for (let r = 0; r <= ROWS; r += 1) {
        const t = r / ROWS, y = -length * t;
        // Cae recta desde el ecuador de la masa: nunca entra en el cuerpo.
        const k = 0.985 + t * 0.08;
        for (let c = 0; c <= COLS; c += 1) {
          const u = 1 - (c / COLS) * 2, angle = u * (1.18 + (options.width ?? 0.2) * t);
          const fold = Math.sin(u * 11 + 0.6) * 0.026 * t * (1 + t);
          const wave = Math.sin(m.time * 2.4 - t * 4.2 + u * 1.6) * (0.014 + m.power * 0.06 + Math.abs(m.lift) * 0.06) * t;
          const out = 0.034 + t * (0.05 + Math.max(0, m.lift) * 0.24) + fold + wave, flow = t * t;
          position.setXYZ(r * (COLS + 1) + c,
            Math.sin(angle) * (rx * k + out) - m.swayX * flow * 0.6,
            y + flow * (Math.max(0, -m.lift) * 0.34 + m.power * 0.05),
            -Math.cos(angle) * (rz * k + out) - flow * (0.03 + Math.max(0, -m.lift) * 0.18 + Math.max(0, m.swayZ) * 0.5));
        }
      }
      position.needsUpdate = true;
      geometry.computeVertexNormals();
    };
    const still: Motion = { time: 0, dt: 0, swayX: 0, swayZ: 0, lift: 0, power: 0, visor: 0 };
    drape(still);
    outside.frustumCulled = inside.frustumCulled = false;
    const holder = new Group().add(inside, outside);
    const skinned = [{ geometry: neckRing(a, options.collar ? 0.026 : 0.013, 0.036, 0.006), material: (options.collar ?? options.clasp ?? outer) as Material }];
    if (options.clasp) for (const side of SIDES) {
      const at = surfacePoint(a, side * 1.12, a.headY - ry * 0.22, 0.04);
      holder.add(mesh(new SphereGeometry(0.036, 16, 12), options.clasp, [at[0], at[1] - start, at[2]]));
    }
    return { attached: [{ bone: "chest", object: holder, at: local(a, "chest", [0, start, 0]) }], skinned, tick: drape };
  };
}

/* ---------- piezas en el espacio unitario de la cabeza ---------- */

/** Banda de altura variable que rodea la cabeza: coronas, vinchas, cintas. */
export function band(radius: (angle: number, t: number) => number, bottom: (angle: number) => number, topEdge: (angle: number) => number, thickness = 0.05, segments = 120): BufferGeometry {
  const rows = 6;
  const p: number[] = [], uv: number[] = [], index: number[] = [];
  const ring = (rows + 1) * 2;
  for (let s = 0; s <= segments; s += 1) {
    const angle = (s / segments) * Math.PI * 2;
    const sin = Math.sin(angle), cos = Math.cos(angle);
    for (let j = 0; j < ring; j += 1) {
      const outside = j <= rows;
      const t = outside ? j / rows : (ring - 1 - j) / rows;
      const y = bottom(angle) + (topEdge(angle) - bottom(angle)) * t;
      const r = radius(angle, t) + (outside ? thickness : 0);
      p.push(-sin * r, y, -cos * r);
      uv.push(s / segments, t);
    }
  }
  for (let s = 0; s < segments; s += 1) for (let j = 0; j < ring; j += 1) {
    const a = s * ring + j, b = s * ring + ((j + 1) % ring), c = a + ring, d = b + ring;
    index.push(a, c, b, b, c, d);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(p), 3));
  geometry.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** Volumen modelado en espacio de cabeza (radio 1). */
export const headVolume = (key: string, field: Field, reach = 1.4, cell = 0.05): BufferGeometry =>
  cached(`hat:${key}`, () => cylinderUV(meshField(field, { min: [-reach, -reach, -reach], max: [reach, reach, reach] }, cell), -1.25, 1.25));

export const crown = (build: () => Object3D, hides: Wear["hides"] = ["flame", "ornament"], tick?: (object: Object3D, motion: Motion) => void): GarmentBuilder => () => {
  const object = build();
  return { crown: object, hides, tick: tick && ((motion) => tick(object, motion)) };
};

export const findPart = (object: Object3D, name: string) => object.getObjectByName(name);
export const named = <T extends Object3D>(name: string, object: T): T => {
  object.name = name;
  return object;
};
export { box };
