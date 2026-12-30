import { clamp, darker, ellipse, lerp, lighter, mix, poly, smooth, type Camera, type P3, type Pt } from "./kit";
import type { Pen } from "./scene";

/**
 * Buildings drawn on real planes in perspective: a wall is a plane with its own (along, up) coordinates in metres, and doors,
 * windows, columns and cornices are measured on it. `Batch` joins what shares a pen so a façade is a few paths, not hundreds.
 */
export class Batch {
  private groups = new Map<string, { k: "fill" | "line"; c: string; w: number; o: number; g?: string; d: string[] }>();
  fill(d: string, c: string, o = 1, g?: string) { return this.put("fill", d, c, 0, o, g); }
  line(d: string, w: number, c: string, o = 1) { return this.put("line", d, c, w, o); }
  private put(k: "fill" | "line", d: string, c: string, w: number, o: number, g?: string) { const id = [k, c, w, o, g].join(); const at = this.groups.get(id); if (at) at.d.push(d); else this.groups.set(id, { k, c, w, o, g, d: [d] }); return this; }
  /** Groups come out in the order their first piece was drawn. */
  flush(pen: Pen) { for (const g of this.groups.values()) for (let i = 0; i < g.d.length; i += 60) { const d = g.d.slice(i, i + 60).join(" "); if (g.k === "fill") pen.fill(d, g.c, g.o, g.g); else pen.line(d, g.w, g.c, g.o); } this.groups.clear(); return pen; }
}
export type Wall = { at: (u: number, v: number, out?: number) => Pt; depth: (u: number, v?: number) => number; quad: (u0: number, v0: number, u1: number, v1: number, out?: number) => Pt[] };
/** `origin` is the lower corner at u = 0; `along` the unit direction of u; `normal` points at the viewer. */
export function wall(cam: Camera, origin: P3, along: P3, normal: P3): Wall {
  const to = (u: number, v: number, out = 0): P3 => [origin[0] + along[0] * u + normal[0] * out, origin[1] + v, origin[2] + along[2] * u + normal[2] * out];
  const at = (u: number, v: number, out = 0) => cam.p(to(u, v, out));
  return { at, depth: (u, v = 0) => cam.depth(to(u, v)), quad: (u0, v0, u1, v1, out = 0) => [at(u0, v0, out), at(u1, v0, out), at(u1, v1, out), at(u0, v1, out)] };
}
export const HAZE = "#d8c9b0";
/** Air between the eye and the thing: far things lose contrast and take the colour of the sky. */
export const air = (c: string, depth: number, from = 35, to = 420) => mix(c, HAZE, clamp((depth - from) / (to - from), 0, 0.85));

export type Stone = { face: string; light: string; shadow: string; ink: string; glass: string };
export const stone = (c: string, depth: number, ink = "#3a3036"): Stone => ({ face: air(c, depth), light: air(lighter(c, 0.45), depth), shadow: air(darker(c, 0.32), depth), ink: air(ink, depth, 35, 700), glass: air("#3b3a44", depth) });

/** A projecting moulding with its underside in shadow. */
export function cornice(b: Batch, w: Wall, u0: number, u1: number, v: number, h: number, out: number, s: Stone, lw = 1.2) {
  b.fill(poly(w.quad(u0, v - h * 0.55, u1, v)), s.shadow, 0.75);
  b.fill(poly([w.at(u0, v, out), w.at(u1, v, out), w.at(u1, v, 0), w.at(u0, v, 0)]), s.shadow);
  b.fill(poly(w.quad(u0 - out * 0.4, v, u1 + out * 0.4, v + h, out)), s.light); b.line(poly(w.quad(u0 - out * 0.4, v, u1 + out * 0.4, v + h, out)), lw, s.ink);
  b.line(poly([w.at(u0 - out * 0.4, v + h * 0.45, out), w.at(u1 + out * 0.4, v + h * 0.45, out)], false), lw * 0.6, s.ink, 0.6);
  // Dentils: the row of small blocks that throws a broken shadow under a classical cornice.
  const step = h * 0.62, n = Math.floor((u1 - u0) / step); if (h > 0.75 && n < 180) { const d: string[] = []; for (let i = 0; i < n; i += 1) d.push(poly(w.quad(u0 + i * step, v - h * 0.3, u0 + (i + 0.55) * step, v, out * 0.5))); b.fill(d.join(" "), s.light, 0.9); }
}
/** A panelled double door in its arch, half in the dark. */
export function door(b: Batch, w: Wall, u: number, v: number, wide: number, tall: number, s: Stone, wood = "#5a3b28", lw = 0.8) {
  const a = u - wide / 2, z = u + wide / 2, c = mix(wood, s.face, 0.12), top = v + tall; b.fill(poly(w.quad(a, v, z, top)), c); b.fill(poly(w.quad(a, v, a + wide * 0.1, top)) + " " + poly(w.quad(a, top - tall * 0.06, z, top)), "#17141b", 0.5);
  const panels: string[] = []; for (const k of [0, 1]) for (let r = 0; r < 3; r += 1) panels.push(poly(w.quad(a + wide * (0.12 + k * 0.42), v + tall * (0.06 + r * 0.31), a + wide * (0.46 + k * 0.42), v + tall * (0.31 + r * 0.31)))); b.fill(panels.join(" "), darker(c, 0.25)); b.line(panels.join(" "), lw * 0.6, s.ink, 0.8); b.line(poly([w.at(u, v), w.at(u, top)], false), lw * 1.3, "#17141b");
}
/** A balustrade: rail, base and turned balusters. */
export function balustrade(b: Batch, w: Wall, u0: number, u1: number, v: number, h: number, out: number, s: Stone, gap = 0.7, lw = 0.8) { const d: string[] = []; for (let u = u0 + gap * 0.3; u < u1; u += gap) d.push(poly(w.quad(u, v, u + gap * 0.42, v + h * 0.82, out))); b.fill(poly(w.quad(u0, v, u1, v + h, out)), s.shadow, 0.55); b.fill(d.join(" "), s.light); b.fill(poly(w.quad(u0, v + h * 0.8, u1, v + h, out)), s.light); b.line(poly(w.quad(u0, v + h * 0.8, u1, v + h, out)), lw, s.ink); }
export function window(b: Batch, w: Wall, u: number, v: number, wide: number, tall: number, s: Stone, opt: { arch?: boolean; hood?: boolean; bars?: boolean; balcony?: boolean; lit?: string; lw?: number } = {}) {
  const lw = opt.lw ?? 1, a = u - wide / 2, z = u + wide / 2, head = opt.arch ? wide / 2 : 0;
  const frame = (g: number): Pt[] => opt.arch ? [w.at(a - g, v), w.at(a - g, v + tall - head), ...Array.from({ length: 9 }, (_, i): Pt => { const t = Math.PI * (1 - i / 8); return w.at(u + Math.cos(t) * (wide / 2 + g), v + tall - head + Math.sin(t) * (head + g)); }), w.at(z + g, v + tall - head), w.at(z + g, v)] : w.quad(a - g, v - g * 0.4, z + g, v + tall + g);
  b.fill(poly(frame(wide * 0.16)), s.light); b.line(poly(frame(wide * 0.16)), lw * 0.8, s.ink, 0.8);
  b.fill(poly(frame(0)), opt.lit ?? s.glass); b.line(poly(frame(0)), lw, s.ink);
  // The reveal: one side and the head of the opening are in shadow, which gives the wall its thickness.
  if (!opt.arch) b.fill(poly([w.at(a, v), w.at(a + wide * 0.14, v), w.at(a + wide * 0.14, v + tall - wide * 0.12), w.at(z, v + tall - wide * 0.12), w.at(z, v + tall), w.at(a, v + tall)]), "#17141b", 0.5);
  if (opt.bars !== false) b.line([poly([w.at(u, v), w.at(u, v + tall - head * 0.1)], false), poly([w.at(a, v + tall * 0.62), w.at(z, v + tall * 0.62)], false)].join(" "), lw * 0.9, s.light, 0.75);
  if (opt.hood) cornice(b, w, a - wide * 0.25, z + wide * 0.25, v + tall + wide * 0.28, wide * 0.2, 0.35, s, lw * 0.8);
  if (opt.balcony) { const g = wide * 0.34, top = v + 1.05; b.fill(poly(w.quad(a - g, v - 0.28, z + g, v, 0.7)), s.light); b.line(poly(w.quad(a - g, v - 0.28, z + g, v, 0.7)), lw * 0.8, s.ink); const rails: string[] = [poly([w.at(a - g, top, 0.7), w.at(z + g, top, 0.7)], false)]; for (let k = 0; k <= 8; k += 1) { const x = lerp(a - g, z + g, k / 8); rails.push(poly([w.at(x, v, 0.7), w.at(x, top, 0.7)], false)); } b.line(rails.join(" "), lw * 0.9, "#26232b", 0.9); }
}
/** A round column: shaft with entasis, flutes in light and shadow, base and scrolled capital. */
export function column(b: Batch, w: Wall, u: number, v0: number, v1: number, r: number, out: number, s: Stone, lw = 1, flutes = 4) {
  const cap = r * 1.15, base = r * 0.7, bot = v0 + base, top = v1 - cap, side = (k: number): Pt[] => [w.at(u + r * k, bot, out), w.at(u + r * k * 0.98, lerp(bot, top, 0.4), out), w.at(u + r * k * 0.86, top, out)];
  const shaft = [...side(-1), ...side(1).reverse()]; b.fill(poly(shaft), s.light); b.fill(poly([...side(0.15), ...side(1).reverse()]), s.shadow, 0.62); b.fill(poly([...side(-1), ...side(-0.72).reverse()]), s.shadow, 0.3);
  b.line(poly(shaft), lw, s.ink); if (flutes) b.line(Array.from({ length: flutes }, (_, i) => poly(side(lerp(-0.62, 0.7, i / (flutes - 1))), false)).join(" "), lw * 0.5, s.ink, 0.5);
  b.fill(poly(w.quad(u - r * 1.28, v0, u + r * 1.28, bot, out)), s.light); b.line(poly(w.quad(u - r * 1.28, v0, u + r * 1.28, bot, out)), lw * 0.8, s.ink);
  b.fill(poly(w.quad(u - r * 1.3, top + cap * 0.55, u + r * 1.3, v1, out)), s.light); b.line(poly(w.quad(u - r * 1.3, top + cap * 0.55, u + r * 1.3, v1, out)), lw * 0.8, s.ink);
  for (const k of [-1, 1]) { const c = w.at(u + r * 1.02 * k, top + cap * 0.3, out), e = Math.abs(w.at(u, top + cap * 0.62, out)[1] - w.at(u, top, out)[1]) * 0.5; b.fill(smooth(ellipse(c[0], c[1], e, e, 0, 8)), s.light); b.line(smooth(ellipse(c[0], c[1], e, e, 0, 8)), lw * 0.8, s.ink); }
}
/** Courses of stone, broken and irregular, only where the light rakes the wall. */
export function masonry(b: Batch, w: Wall, u0: number, v0: number, u1: number, v1: number, course: number, s: Stone, rnd: () => number, keep = 0.4, lw = 0.6) {
  const d: string[] = [];
  for (let v = v0 + course; v < v1; v += course) for (let u = u0; u < u1; u += course * 2.2) { if (rnd() > keep) continue; const z = Math.min(u1, u + course * (1 + rnd() * 1.4)); d.push(poly([w.at(u, v), w.at(z, v)], false)); if (rnd() < 0.5) d.push(poly([w.at(z, v), w.at(z, Math.max(v0, v - course))], false)); }
  if (d.length) b.line(d.join(" "), lw, s.ink, 0.35);
}
