import { BufferAttribute, BufferGeometry } from "three";

/**
 * Modelado por campos de distancia. El personaje y su ropa se describen como
 * volúmenes que se funden entre sí; de ahí sale una malla cerrada de verdad.
 * La ropa es el mismo volumen del cuerpo, más grueso: por eso siempre encaja.
 */

export type Vec = readonly [number, number, number];
export type Field = (x: number, y: number, z: number) => number;
export interface Bounds {
  min: Vec;
  max: Vec;
}

export const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const smoothstep = (from: number, to: number, value: number) => {
  const t = clamp((value - from) / (to - from));
  return t * t * (3 - 2 * t);
};

/** Unión suave: `k` es el radio del empalme. */
export function smin(a: number, b: number, k: number) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}
export const smax = (a: number, b: number, k: number) => -smin(-a, -b, k);

export const ellipsoid = (c: Vec, r: Vec): Field => (x, y, z) => {
  const px = x - c[0], py = y - c[1], pz = z - c[2];
  const k0 = Math.hypot(px / r[0], py / r[1], pz / r[2]);
  const k1 = Math.hypot(px / (r[0] * r[0]), py / (r[1] * r[1]), pz / (r[2] * r[2]));
  return k1 < 1e-6 ? -Math.min(...r) : (k0 * (k0 - 1)) / k1;
};

/** Cápsula con un radio en cada extremo. */
export const capsule = (a: Vec, b: Vec, ra: number, rb = ra): Field => {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
  const length = bx * bx + by * by + bz * bz || 1e-9;
  return (x, y, z) => {
    const px = x - a[0], py = y - a[1], pz = z - a[2];
    const h = clamp((px * bx + py * by + pz * bz) / length);
    return Math.hypot(px - bx * h, py - by * h, pz - bz * h) - (ra + (rb - ra) * h);
  };
};

export const box = (c: Vec, half: Vec, round = 0.02): Field => (x, y, z) => {
  const qx = Math.abs(x - c[0]) - half[0] + round, qy = Math.abs(y - c[1]) - half[1] + round, qz = Math.abs(z - c[2]) - half[2] + round;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - round;
};

export const union = (k: number, ...fields: Field[]): Field => (x, y, z) => {
  let d = fields[0](x, y, z);
  for (let i = 1; i < fields.length; i += 1) d = smin(d, fields[i](x, y, z), k);
  return d;
};

const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]] as const;

/** Extrae la superficie cero de `field` (surface nets) y la ajusta con Newton para que quede lisa. */
export function meshField(field: Field, { min, max }: Bounds, cell: number): BufferGeometry {
  const nx = Math.ceil((max[0] - min[0]) / cell) + 1, ny = Math.ceil((max[1] - min[1]) / cell) + 1, nz = Math.ceil((max[2] - min[2]) / cell) + 1;
  const at = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  const values = new Float32Array(nx * ny * nz);
  for (let k = 0; k < nz; k += 1)
    for (let j = 0; j < ny; j += 1)
      for (let i = 0; i < nx; i += 1) values[at(i, j, k)] = field(min[0] + i * cell, min[1] + j * cell, min[2] + k * cell);

  const ids = new Int32Array(nx * ny * nz).fill(-1);
  const positions: number[] = [];
  const normals: number[] = [];
  const corner = new Float32Array(8);
  const e = cell * 0.2;
  for (let k = 0; k < nz - 1; k += 1)
    for (let j = 0; j < ny - 1; j += 1)
      for (let i = 0; i < nx - 1; i += 1) {
        let mask = 0;
        for (let c = 0; c < 8; c += 1) {
          corner[c] = values[at(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))];
          if (corner[c] < 0) mask |= 1 << c;
        }
        if (mask === 0 || mask === 255) continue;
        let sx = 0, sy = 0, sz = 0, count = 0;
        for (const [a, b] of EDGES) {
          if ((corner[a] < 0) === (corner[b] < 0)) continue;
          const t = corner[a] / (corner[a] - corner[b]);
          sx += mix(a & 1, b & 1, t);
          sy += mix((a >> 1) & 1, (b >> 1) & 1, t);
          sz += mix(a >> 2, b >> 2, t);
          count += 1;
        }
        let x = min[0] + (i + sx / count) * cell, y = min[1] + (j + sy / count) * cell, z = min[2] + (k + sz / count) * cell;
        let gx = 0, gy = 1, gz = 0;
        for (let step = 0; step < 3; step += 1) {
          gx = field(x + e, y, z) - field(x - e, y, z);
          gy = field(x, y + e, z) - field(x, y - e, z);
          gz = field(x, y, z + e) - field(x, y, z - e);
          const length = Math.hypot(gx, gy, gz) || 1;
          const slope = Math.max(length / (2 * e), 0.35);
          gx /= length; gy /= length; gz /= length;
          if (step === 2) break;
          const move = clamp(field(x, y, z) / slope, -cell * 0.6, cell * 0.6);
          x -= gx * move; y -= gy * move; z -= gz * move;
        }
        ids[at(i, j, k)] = positions.length / 3;
        positions.push(x, y, z);
        normals.push(gx, gy, gz);
      }

  const index: number[] = [];
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) index.push(a, c, b, b, c, d);
    else index.push(a, b, c, b, d, c);
  };
  for (let k = 1; k < nz - 1; k += 1)
    for (let j = 1; j < ny - 1; j += 1)
      for (let i = 1; i < nx - 1; i += 1) {
        const inside = values[at(i, j, k)] < 0;
        if (inside !== values[at(i + 1, j, k)] < 0) quad(ids[at(i, j - 1, k - 1)], ids[at(i, j, k - 1)], ids[at(i, j - 1, k)], ids[at(i, j, k)], !inside);
        if (inside !== values[at(i, j + 1, k)] < 0) quad(ids[at(i - 1, j, k - 1)], ids[at(i - 1, j, k)], ids[at(i, j, k - 1)], ids[at(i, j, k)], !inside);
        if (inside !== values[at(i, j, k + 1)] < 0) quad(ids[at(i - 1, j - 1, k)], ids[at(i, j - 1, k)], ids[at(i - 1, j, k)], ids[at(i, j, k)], !inside);
      }

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("normal", new BufferAttribute(new Float32Array(normals), 3));
  geometry.setIndex(index);
  return geometry;
}

/**
 * Coordenadas de textura cilíndricas: u=0,5 es el centro del pecho y la costura
 * queda en la espalda. Los triángulos que la cruzan se duplican para no estirar.
 */
export function cylinderUV(source: BufferGeometry, yFrom: number, yTo: number, axis: readonly [number, number] = [0, 0]): BufferGeometry {
  const position = source.getAttribute("position"), normal = source.getAttribute("normal");
  const index = Array.from(source.getIndex()!.array);
  const p = Array.from(position.array), n = Array.from(normal.array);
  const uv: number[] = [];
  for (let i = 0; i < position.count; i += 1) {
    uv.push(0.5 + Math.atan2(position.getX(i) - axis[0], position.getZ(i) - axis[1]) / (2 * Math.PI), (position.getY(i) - yFrom) / (yTo - yFrom));
  }
  const copies = new Map<number, number>();
  for (let t = 0; t < index.length; t += 3) {
    const us = [0, 1, 2].map((c) => uv[index[t + c] * 2]);
    if (Math.max(...us) - Math.min(...us) < 0.5) continue;
    for (let c = 0; c < 3; c += 1) {
      const v = index[t + c];
      if (uv[v * 2] > 0.5) continue;
      let copy = copies.get(v);
      if (copy === undefined) {
        copy = uv.length / 2;
        copies.set(v, copy);
        p.push(p[v * 3], p[v * 3 + 1], p[v * 3 + 2]);
        n.push(n[v * 3], n[v * 3 + 1], n[v * 3 + 2]);
        uv.push(uv[v * 2] + 1, uv[v * 2 + 1]);
      }
      index[t + c] = copy;
    }
  }
  const result = new BufferGeometry();
  result.setAttribute("position", new BufferAttribute(new Float32Array(p), 3));
  result.setAttribute("normal", new BufferAttribute(new Float32Array(n), 3));
  result.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
  result.setIndex(index);
  source.dispose();
  return result;
}
