/**
 * The hand of the OmegaX drawing engine: curves, ribbons, hatching, washes, a perspective camera and people, all computed.
 * Pure and deterministic (a seed gives the same drawing for ever), absolute coordinates only, so the same path can be
 * drawn as a stroke, measured, clipped and checked for containment.
 */
export type Pt = readonly [number, number];
export type P3 = readonly [number, number, number];
export type Box = [number, number, number, number];
export type Rng = () => number;

export const r1 = (n: number) => Math.round(n * 10) / 10;
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
export function rng(seed: number): Rng {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const between = (rnd: Rng, a: number, b: number) => a + (b - a) * rnd();
export const pick = <T,>(rnd: Rng, list: readonly T[]): T => list[Math.floor(rnd() * list.length) % list.length];

// ── colour ──────────────────────────────────────────────────────────────────
const channels = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
export const mix = (a: string, b: string, t: number) => { const p = channels(a), q = channels(b); return "#" + p.map((v, i) => Math.round(lerp(v, q[i], clamp(t, 0, 1))).toString(16).padStart(2, "0")).join(""); };
export const darker = (c: string, t: number) => mix(c, "#1f1a24", t);
export const lighter = (c: string, t: number) => mix(c, "#fffdf6", t);

// ── paths ───────────────────────────────────────────────────────────────────
const at = (p: Pt) => `${r1(p[0])} ${r1(p[1])}`;
export const poly = (pts: readonly Pt[], closed = true) => pts.length ? "M " + pts.map(at).join(" L ") + (closed ? " Z" : "") : "";
/** A smooth curve THROUGH the points (Catmull-Rom as cubic Béziers): how a hand joins them. */
export function smooth(pts: readonly Pt[], closed = true, tension = 1): string {
  const n = pts.length;
  if (n < 3) return poly(pts, false);
  const get = (i: number) => closed ? pts[(i + n) % n] : pts[clamp(i, 0, n - 1)];
  let d = "M " + at(pts[0]);
  for (let i = 0; i < (closed ? n : n - 1); i += 1) {
    const [a, b, c, e] = [get(i - 1), get(i), get(i + 1), get(i + 2)], k = tension / 6;
    d += ` C ${at([b[0] + (c[0] - a[0]) * k, b[1] + (c[1] - a[1]) * k])} ${at([c[0] - (e[0] - b[0]) * k, c[1] - (e[1] - b[1]) * k])} ${at(c)}`;
  }
  return d + (closed ? " Z" : "");
}
export const line = (a: Pt, b: Pt) => `M ${at(a)} L ${at(b)}`;
/** A ruled line made by a hand: a barely visible bow. */
export function handLine(a: Pt, b: Pt, rnd: Rng, amp = 0.012): string {
  const dx = b[0] - a[0], dy = b[1] - a[1], k = (rnd() - 0.5) * 2 * amp, t = between(rnd, 0.35, 0.65);
  return `M ${at(a)} Q ${at([a[0] + dx * t - dy * k, a[1] + dy * t + dx * k])} ${at(b)}`;
}
export function ellipse(cx: number, cy: number, rx: number, ry: number, rot = 0, n = 24, from = 0, to = 360): Pt[] {
  const c = Math.cos(rot * Math.PI / 180), s = Math.sin(rot * Math.PI / 180), full = Math.abs(to - from) >= 360;
  return Array.from({ length: full ? n : n + 1 }, (_, i) => { const t = (from + (to - from) * i / n) * Math.PI / 180, x = rx * Math.cos(t), y = ry * Math.sin(t); return [cx + x * c - y * s, cy + x * s + y * c] as Pt; });
}
/** An outline with a hand in it: radii wander slowly, never spike. */
export function organic(cx: number, cy: number, rx: number, ry: number, rnd: Rng, amount = 0.05, n = 16, rot = 0): Pt[] {
  const waves = [2, 3, 5].map((k) => ({ k, a: between(rnd, 0.3, 1) * amount / Math.sqrt(k), p: rnd() * 6.28 }));
  return ellipse(cx, cy, rx, ry, rot, n).map(([x, y], i) => { const t = i / n * 6.283, f = 1 + waves.reduce((s, w) => s + w.a * Math.sin(w.k * t + w.p), 0); return [cx + (x - cx) * f, cy + (y - cy) * f] as Pt; });
}
export const move = (pts: readonly Pt[], dx: number, dy: number, s = 1, rot = 0, ox = 0, oy = 0): Pt[] => { const c = Math.cos(rot * Math.PI / 180) * s, q = Math.sin(rot * Math.PI / 180) * s; return pts.map(([x, y]) => [ox + (x - ox) * c - (y - oy) * q + dx, oy + (x - ox) * q + (y - oy) * c + dy] as Pt); };
export const boxOf = (pts: readonly Pt[]): Box => [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))];
/** Every coordinate pair written in a path (all paths here are absolute M/L/C/Q/Z): enough to bound it. */
export function pathPoints(d: string): Pt[] { const v = (d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number), out: Pt[] = []; for (let i = 0; i + 1 < v.length; i += 2) out.push([v[i], v[i + 1]]); return out; }
export function within(p: Pt, ring: readonly Pt[]): boolean {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xi, yi] = ring[i], [xj, yj] = ring[j]; if ((yi > p[1]) !== (yj > p[1]) && p[0] < (xj - xi) * (p[1] - yi) / (yj - yi) + xi) hit = !hit; }
  return hit;
}
/** Points along a curve through `pts`, evenly enough to offset it. */
export function dense(pts: readonly Pt[], per = 8, closed = false): Pt[] {
  const n = pts.length, get = (i: number) => closed ? pts[(i + n) % n] : pts[clamp(i, 0, n - 1)], out: Pt[] = [];
  for (let i = 0; i < (closed ? n : n - 1); i += 1) for (let k = 0; k < per; k += 1) {
    const t = k / per, [a, b, c, e] = [get(i - 1), get(i), get(i + 1), get(i + 2)];
    const f = (q: 0 | 1) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - e[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + e[q]) * t * t * t);
    out.push([f(0), f(1)]);
  }
  if (!closed) out.push(pts[n - 1]);
  return out;
}
/** A ribbon of varying width along a centre line (a cisterna, a limb, a strap). `width(t)` for t in 0..1. Returns its closed outline. */
export function ribbon(centre: readonly Pt[], width: (t: number) => number, caps = true): Pt[] {
  const n = centre.length, L: Pt[] = [], R: Pt[] = [];
  for (let i = 0; i < n; i += 1) {
    const a = centre[Math.max(0, i - 1)], b = centre[Math.min(n - 1, i + 1)], len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, w = width(i / (n - 1)) / 2;
    const nx = -(b[1] - a[1]) / len * w, ny = (b[0] - a[0]) / len * w;
    L.push([centre[i][0] + nx, centre[i][1] + ny]); R.push([centre[i][0] - nx, centre[i][1] - ny]);
  }
  const cap = (i: number, j: number): Pt[] => { if (!caps) return []; const e = centre[i], q = centre[j], len = Math.hypot(e[0] - q[0], e[1] - q[1]) || 1, w = width(i ? 1 : 0) / 2, ux = (e[0] - q[0]) / len * w, uy = (e[1] - q[1]) / len * w; return [-60, -30, 0, 30, 60].map((deg) => { const c = Math.cos(deg * Math.PI / 180), t = Math.sin(deg * Math.PI / 180); return [e[0] + ux * c - uy * t, e[1] + uy * c + ux * t] as Pt; }); };
  return [...cap(0, 1).reverse(), ...L, ...cap(n - 1, n - 2).reverse(), ...R.reverse()];
}
/** Parallel pen strokes inside a polygon, with the small irregularities of a hand. One path per chunk, so they can be drawn in order. */
export function hatch(ring: readonly Pt[], angle: number, gap: number, rnd: Rng, keep = 1, chunk = 14): string[] {
  const a = angle * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), turned = ring.map(([x, y]) => [x * c + y * s, -x * s + y * c] as Pt), [, y0, , y1] = boxOf(turned), out: string[] = [];
  let part = "", count = 0;
  for (let y = y0 + gap * 0.6; y < y1; y += gap * between(rnd, 0.8, 1.2)) {
    const xs: number[] = [];
    for (let i = 0, j = turned.length - 1; i < turned.length; j = i++) { const p = turned[i], q = turned[j]; if ((p[1] > y) !== (q[1] > y)) xs.push(p[0] + (y - p[1]) * (q[0] - p[0]) / (q[1] - p[1])); }
    xs.sort((p, q) => p - q);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      if (rnd() > keep) continue;
      const w = xs[i + 1] - xs[i]; if (w < gap * 0.6) continue;
      const x0 = xs[i] + w * between(rnd, 0.02, 0.1), x1 = xs[i + 1] - w * between(rnd, 0.02, 0.14), dy = between(rnd, -0.12, 0.12) * gap;
      part += (part ? " " : "") + line([x0 * c - y * s, x0 * s + y * c], [x1 * c - (y + dy) * s, x1 * s + (y + dy) * c]);
      if (++count % chunk === 0) { out.push(part); part = ""; }
    }
  }
  if (part) out.push(part);
  return out;
}

// ── perspective ─────────────────────────────────────────────────────────────
export type Camera = { p: (v: P3) => Pt; depth: (v: P3) => number; scale: (v: P3) => number };
/** A real pinhole camera: x to the right, y up, z away. `focal` in picture units. */
export function camera(eye: P3, look: P3, focal: number, centre: Pt): Camera {
  const sub = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a: P3, b: P3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const norm = (a: P3): P3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const f = norm(sub(look, eye)), right = norm([f[2], 0, -f[0]]), up: P3 = [f[1] * right[2] - f[2] * right[1], f[2] * right[0] - f[0] * right[2], f[0] * right[1] - f[1] * right[0]];
  const depth = (v: P3) => Math.max(0.3, dot(sub(v, eye), f)), scale = (v: P3) => focal / depth(v);
  return { depth, scale, p: (v) => { const d = sub(v, eye), k = scale(v); return [centre[0] + dot(d, right) * k, centre[1] - dot(d, up) * k]; } };
}
/** Between two versions of the same path: every coordinate travels in a straight line (same commands, same count). */
export function tween(a: string, b: string, t: number): string { if (t >= 1 || a === b) return b; const v = (a.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number); let i = 0; const n = (b.match(/-?\d+(?:\.\d+)?/g) ?? []).length; if (n !== v.length) return b; return b.replace(/-?\d+(?:\.\d+)?/g, (q) => String(r1(lerp(v[i++], Number(q), t)))); }
