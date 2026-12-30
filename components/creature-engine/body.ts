import { Bone, BufferAttribute, BufferGeometry, Skeleton, Uint16BufferAttribute } from "three";

import anatomy from "@/lib/creature/anatomy.json";
import { TIERS, type TierProfile } from "@/lib/streak/tiers";
import { capsule, ellipsoid, smax, smin, smoothstep, union, type Field, type Vec } from "./sdf";

/**
 * Anatomía de la criatura: una sola masa de fuego con brazos y piernas que
 * salen de ella. Sin torso ni cuello. Las medidas vienen del mismo archivo que
 * usa Blender (art/creatures/source), así la ropa encaja en el modelo exportado.
 */
export interface Anchors {
  index: number;
  tier: TierProfile;
  /** Semiejes de la masa. */
  mass: Vec;
  ankle: number;
  /** Borde inferior y superior de la zona que viste un traje. */
  hip: number;
  chest: number;
  /** Centro de la masa: origen de sombreros, cascos y cara. */
  headY: number;
  shoulder: Vec;
  elbow: Vec;
  wrist: Vec;
  hand: Vec;
  armDir: Vec;
  legX: number;
  leg: { length: number; radius: number };
  arm: { length: number; radius: number; hand: number };
  height: number;
}

const unit = (v: readonly number[]): Vec => {
  const n = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / n, v[1] / n, v[2] / n];
};
export const ARM_DIR = unit(anatomy.armDir);
export const along = (from: Vec, dir: Vec, t: number): Vec => [from[0] + dir[0] * t, from[1] + dir[1] * t, from[2] + dir[2] * t];
const mirror = (v: Vec): Vec => [-v[0], v[1], v[2]];
const flip = (v: Vec, side: number): Vec => (side === 1 ? v : mirror(v));

const cache = new Map<number, Anchors>();
export function anchorsFor(index: number): Anchors {
  const known = cache.get(index);
  if (known) return known;
  const stage = anatomy.stages[index];
  const [rx, ry, rz] = stage.mass;
  const headY = stage.ankle + stage.leg.length + ry * 0.93;
  const [sx, sy, sz] = anatomy.shoulder;
  const shoulder: Vec = [rx * sx, headY + ry * sy, rz * sz];
  const anchors: Anchors = {
    index, tier: TIERS[index], mass: [rx, ry, rz], ankle: stage.ankle, headY, shoulder, armDir: ARM_DIR,
    hip: headY - ry * 0.95, chest: headY + ry * anatomy.neckline,
    elbow: along(shoulder, ARM_DIR, stage.arm.length * 0.5), wrist: along(shoulder, ARM_DIR, stage.arm.length),
    hand: along(shoulder, ARM_DIR, stage.arm.length + stage.arm.hand * 0.62),
    legX: stage.leg.x * rx, leg: stage.leg, arm: stage.arm, height: headY + ry * 0.4 + stage.tip.height * 1.02,
  };
  cache.set(index, anchors);
  return anchors;
}

/* ---------- volúmenes ---------- */

export function skullField(a: Anchors, extra = 0): Field {
  const [rx, ry, rz] = a.mass;
  return union(0.06, ellipsoid([0, a.headY, 0], [rx + extra, ry + extra, rz + extra]), ellipsoid([0, a.headY - ry * 0.24, rz * 0.03], [rx * 1.03 + extra, ry * 0.76 + extra, rz + extra]));
}

/** El borde superior de un traje sube hacia la espalda: delante pasa bajo la boca. */
export const NECK_SLOPE = 0.2;
export const neckline = (a: Anchors, z: number) => a.chest + (a.mass[2] - z) * NECK_SLOPE;

/** Punto de la piel en una dirección horizontal y a una altura dadas, separado `out`. */
export function surfacePoint(a: Anchors, angle: number, y: number, out = 0): Vec {
  const field = skullField(a);
  const dx = Math.sin(angle), dz = Math.cos(angle);
  let r = 0.8;
  for (let i = 0; i < 40; i += 1) r = Math.max(0, r - field(dx * r, y, dz * r) * 0.9);
  return [dx * (r + out), y, dz * (r + out)];
}

export function sleeveField(a: Anchors, side: 1 | -1, from: number, to: number, extra: number, flare = 0): Field {
  const s = flip(a.shoulder, side), d = flip(a.armDir, side);
  const { length, radius } = a.arm;
  const arm = capsule(along(s, d, from > 0 ? from * length : -0.07), along(s, d, to * length + 0.04), radius * (from > 0 ? 1 : 1.18) + extra, radius + extra + flare);
  const start = from * length, end = to * length;
  return (x, y, z) => {
    const t = (x - s[0]) * d[0] + (y - s[1]) * d[1] + (z - s[2]) * d[2];
    const body = smax(arm(x, y, z), t - end, 0.03);
    return from > 0 ? smax(body, start - t, 0.026) : body;
  };
}

/** Pernera: `to` = 0 en la cadera y 1 en el tobillo. */
export function trouserField(a: Anchors, side: 1 | -1, to: number, extra: number, flare = 0): Field {
  const { radius } = a.leg;
  const top = a.ankle + a.leg.length + 0.05, bottom = top + (a.ankle - top) * to;
  const leg = capsule([side * a.legX, top + 0.02, 0], [side * a.legX, a.ankle - 0.05, 0], radius * 1.12 + extra, radius + extra + flare);
  return (x, y, z) => smax(leg(x, y, z), bottom - y, 0.026);
}

/** Palma con tres dedos y pulgar: mismas proporciones que la malla de Blender. */
export function handField(a: Anchors, side: 1 | -1, extra = 0): Field {
  const h = flip(a.hand, side), f = flip(a.armDir, side), r = a.arm.hand;
  const k = f[2], front = unit([-f[0] * k, -f[1] * k, 1 - f[2] * k]);
  const cross: Vec = [f[1] * front[2] - f[2] * front[1], f[2] * front[0] - f[0] * front[2], f[0] * front[1] - f[1] * front[0]];
  const up = cross[1] > 0 ? 1 : -1;
  const palm = ellipsoid([r * 0.12, 0, 0], [r * 0.86 + extra, r * 0.84 + extra, r * 0.62 + extra]);
  const fingers = [-1, 0, 1].map((n) => capsule([r * 0.45, n * r * 0.4, 0], [r * (n === 0 ? 0.94 : 0.84), n * r * 0.5, r * 0.04], r * 0.32 + extra, r * 0.3 + extra));
  const thumb = capsule([-r * 0.1, up * r * 0.5, r * 0.2], [r * 0.3, up * r * 0.98, r * 0.42], r * 0.32 + extra, r * 0.3 + extra);
  return (x, y, z) => {
    const px = x - h[0], py = y - h[1], pz = z - h[2];
    const u = px * f[0] + py * f[1] + pz * f[2], v = px * cross[0] + py * cross[1] + pz * cross[2], w = px * front[0] + py * front[1] + pz * front[2];
    let d = palm(u, v, w);
    for (const finger of fingers) d = smin(d, finger(u, v, w), r * 0.16);
    return smin(d, thumb(u, v, w), r * 0.2);
  };
}

/* ---------- esqueleto ---------- */

export const BONES = ["hips", "chest", "head", "armR", "foreR", "gripR", "armL", "foreL", "gripL", "legR", "footR", "legL", "footL"] as const;
export type BoneName = (typeof BONES)[number];
export type Rig = Record<BoneName, Bone>;

const PARENT: Record<BoneName, BoneName | null> = {
  hips: null, chest: "hips", head: "chest", armR: "chest", foreR: "armR", gripR: "foreR", armL: "chest", foreL: "armL", gripL: "foreL",
  legR: "hips", footR: "legR", legL: "hips", footL: "legL",
};

export function restPositions(a: Anchors): Record<BoneName, Vec> {
  const ry = a.mass[1], base = a.ankle + a.leg.length;
  const grip = along(a.hand, a.armDir, a.arm.hand * 0.3), leg: Vec = [a.legX, base + 0.02, 0], foot: Vec = [a.legX, a.ankle, 0];
  return {
    hips: [0, base, 0], chest: [0, a.headY - ry * 0.62, 0], head: [0, a.headY - ry * 0.3, 0],
    armR: a.shoulder, foreR: a.elbow, gripR: grip, armL: mirror(a.shoulder), foreL: mirror(a.elbow), gripL: mirror(grip),
    legR: leg, footR: foot, legL: mirror(leg), footL: mirror(foot),
  };
}

export function buildRig(a: Anchors): { rig: Rig; skeleton: Skeleton } {
  const rest = restPositions(a);
  const rig = {} as Rig;
  for (const name of BONES) {
    const bone = new Bone();
    bone.name = name;
    const parent = PARENT[name];
    const origin: Vec = parent ? rest[parent] : [0, 0, 0];
    bone.position.set(rest[name][0] - origin[0], rest[name][1] - origin[1], rest[name][2] - origin[2]);
    if (parent) rig[parent].add(bone);
    rig[name] = bone;
  }
  rig.hips.updateMatrixWorld(true);
  return { rig, skeleton: new Skeleton(BONES.map((name) => rig[name])) };
}

/** Mismos pesos que `Stage.weights` en Blender: la ropa se dobla con el cuerpo. */
export function skin(geometry: BufferGeometry, a: Anchors): BufferGeometry {
  const position = geometry.getAttribute("position");
  const indices = new Uint16Array(position.count * 4), weights = new Float32Array(position.count * 4);
  const w = new Float32Array(BONES.length);
  const base = a.ankle + a.leg.length;
  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
    const t = (y - a.headY) / a.mass[1];
    const head = smoothstep(-0.62, -0.2, t), hips = (1 - smoothstep(-1, -0.66, t)) * (1 - head);
    w.fill(0);
    w[2] = head;
    w[0] = hips;
    w[1] = Math.max(0, 1 - head - hips);
    const side = x >= 0 ? 1 : -1, first = side === 1 ? 3 : 6, leg = side === 1 ? 9 : 11;
    const d = flip(a.armDir, side), s = flip(a.shoulder, side);
    const qx = x - s[0], qy = y - s[1], qz = z - s[2];
    const reach = qx * d[0] + qy * d[1] + qz * d[2], u = reach / a.arm.length;
    const radial = Math.hypot(qx - d[0] * reach, qy - d[1] * reach, qz - d[2] * reach) / a.arm.radius;
    const on = smoothstep(-0.1, 0.38, u) * (u < 0.9 ? 1 - smoothstep(2.4, 3.6, radial) : 1);
    const fore = smoothstep(0.38, 0.68, u), at = 1 + (a.arm.hand * 0.95) / a.arm.length, grip = smoothstep(at - 0.12, at + 0.12, u);
    for (let b = 0; b < 3; b += 1) w[b] *= 1 - on;
    w[first] = on * (1 - fore);
    w[first + 1] = on * fore * (1 - grip);
    w[first + 2] = on * fore * grip;
    const down = (1 - smoothstep(base - 0.055, base + 0.035, y)) * (1 - on), foot = 1 - smoothstep(a.ankle - 0.03, a.ankle + 0.03, y);
    for (let b = 0; b < 9; b += 1) w[b] *= 1 - down;
    w[leg] = down * (1 - foot);
    w[leg + 1] = down * foot;
    const best = Array.from(w.keys()).sort((p, q) => w[q] - w[p]).slice(0, 4);
    const total = best.reduce((sum, b) => sum + w[b], 0) || 1;
    best.forEach((b, slot) => {
      indices[i * 4 + slot] = b;
      weights[i * 4 + slot] = w[b] / total;
    });
  }
  geometry.setAttribute("skinIndex", new Uint16BufferAttribute(indices, 4));
  geometry.setAttribute("skinWeight", new BufferAttribute(weights, 4));
  return geometry;
}

