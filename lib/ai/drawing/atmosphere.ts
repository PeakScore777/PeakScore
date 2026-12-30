import { between, clamp, darker, dense, lerp, mix, r1, smooth, type Pt, type Rng } from "./kit";
import type { Pen, SceneBuilder } from "./scene";

/**
 * The soft brush: a stain with no edge. Smoke, mud, shade and light are made of many of these laid over each other, which is
 * what gives them volume; a hard outline round each one is what made them look like balls.
 */
export function brush(s: SceneBuilder, id: string, color: string, core = 0.5) { s.radial(id, [[0, color, 1], [core, color, 0.78], [0.8, color, 0.24], [1, color, 0]], [0.5, 0.5, 0.5]); return id; }
export function disc(x: number, y: number, rx: number, ry = rx): string {
  const k = 0.5523, n = r1; return `M ${n(x - rx)} ${n(y)} C ${n(x - rx)} ${n(y - ry * k)} ${n(x - rx * k)} ${n(y - ry)} ${n(x)} ${n(y - ry)} C ${n(x + rx * k)} ${n(y - ry)} ${n(x + rx)} ${n(y - ry * k)} ${n(x + rx)} ${n(y)} C ${n(x + rx)} ${n(y + ry * k)} ${n(x + rx * k)} ${n(y + ry)} ${n(x)} ${n(y + ry)} C ${n(x - rx * k)} ${n(y + ry)} ${n(x - rx)} ${n(y + ry * k)} ${n(x - rx)} ${n(y)} Z`;
}
export const dab = (pen: Pen, id: string, x: number, y: number, rx: number, ry: number, o = 1) => pen.fill(disc(x, y, rx, ry), "#888888", o, id);

/** Smoke tones from the fire (0) to the open air (4), each with its lit side. Call once per scene. */
export function smokeInks(s: SceneBuilder, tones: string[] = ["#2b2526", "#3d3535", "#5a504c", "#7d7169", "#a09389"], light = "#efe0c8") {
  tones.forEach((c, i) => { brush(s, "humo" + i, c, 0.62); brush(s, "humo-luz" + i, mix(c, light, 0.3 + i * 0.07), 0.3); brush(s, "humo-sombra" + i, darker(c, 0.42), 0.35); });
  brush(s, "brasa", "#ff8a2a", 0.2); brush(s, "resplandor", "#ffb45a", 0.12); s.linear("llama-a", [[0, "#7d1f12", 0], [0.22, "#b8361a", 0.75], [0.62, "#e8641c", 0.95], [1, "#ffb63d", 1]]); s.linear("llama-b", [[0, "#e8641c", 0.2], [0.4, "#ff9a2e", 0.95], [1, "#ffe27a", 1]]); s.linear("llama-c", [[0, "#ffd45a", 0.3], [0.5, "#fff0a8", 1], [1, "#fffbe6", 1]]);
}
/**
 * A rising column. Billows of very different sizes roll over each other; each has a shaded belly, a body, several lit crowns
 * turned to the light and torn edges. Near the fire it is dense and dark, with the glow on its belly; up in the wind it thins out.
 */
export function smoke(pen: Pen, path: Pt[], width: (t: number) => number, rnd: Rng, count = 26, tone: (t: number) => number = (t) => t * 4, glow = 0.5) {
  const road = dense(path, 14), at = (t: number) => road[Math.round(clamp(t, 0, 1) * (road.length - 1))];
  // A veil behind everything joins the billows into one body and gives the column its ragged, transparent border.
  for (let i = 0; i < 16; i += 1) { const t = 1 - i / 15, p = at(t), w = width(t); dab(pen, "humo" + clamp(Math.round(tone(t)), 0, 4), p[0] + between(rnd, -0.25, 0.25) * w, p[1] + between(rnd, -0.2, 0.2) * w, w * between(rnd, 0.62, 0.86), w * between(rnd, 0.45, 0.66), lerp(0.75, 0.32, t)); }
  for (let i = 0; i < count; i += 1) {
    const t = clamp((1 - i / (count - 1)) ** 1.45 + between(rnd, -0.03, 0.03), 0, 1), p = at(t), w = width(t), k = rnd() ** 1.6, r = w * lerp(0.2, 0.46, 1 - k), side = between(rnd, -1, 1), x = p[0] + side * (w * 0.52 - r * 0.45), y = p[1] + between(rnd, -0.3, 0.3) * w, g = clamp(Math.round(tone(t) + between(rnd, -0.6, 0.6)), 0, 4), thin = lerp(1, 0.55, clamp((t - 0.55) / 0.45, 0, 1));
    dab(pen, "humo-sombra" + g, x + r * 0.12, y + r * 0.3, r * 1.08, r * 0.86, 0.75 * thin);
    dab(pen, "humo" + g, x, y, r * 1.06, r * 0.9, 0.96 * thin);
    // Crowns: smaller lumps on the lit side, each a little apart, so the surface is knobbly.
    for (let q = 0; q < 4; q += 1) { const a = -2.5 + q * 0.6 + between(rnd, -0.35, 0.35), d = r * between(rnd, 0.22, 0.56), s = r * between(rnd, 0.24, 0.62); dab(pen, q % 2 ? "humo" + clamp(g + 1, 0, 4) : "humo-luz" + g, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.85, s, s * 0.84, (q % 2 ? 0.7 : 0.5) * thin); }
    dab(pen, "humo-sombra" + g, x + r * between(rnd, 0.15, 0.45), y + r * between(rnd, 0.1, 0.5), r * 0.34, r * 0.2, 0.5 * thin);
    if (t < 0.24 && glow) dab(pen, "brasa", x + r * 0.1, y + r * 0.42, r * 0.7, r * 0.42, glow * (1 - t / 0.24));
  }
  // Wisps that the wind tears off.
  for (let i = 0; i < 7; i += 1) { const t = between(rnd, 0.35, 1), p = at(t), w = width(t), d = rnd() < 0.5 ? -1 : 1; dab(pen, "humo" + clamp(Math.round(tone(t)) + 1, 0, 4), p[0] + d * w * between(rnd, 0.5, 0.78), p[1] + between(rnd, -0.3, 0.3) * w, w * between(rnd, 0.16, 0.34), w * between(rnd, 0.05, 0.12), 0.4); }
}
/** Tongues of fire over a glow: uneven heights, each an S with its own heat from the base to a transparent tip, a few of them loose; they flicker. */
export function fire(pen: Pen, x: number, y: number, w: number, h: number, rnd: Rng, lean = 0.16, glow = true) {
  if (glow) { dab(pen, "resplandor", x + lean * h * 0.4, y - h * 0.45, w * 1.1 + h * 0.5, h * 1.15, 0.5); dab(pen, "brasa", x, y - h * 0.12, w * 0.75, h * 0.34, 0.75); }
  const n = Math.max(3, Math.min(7, Math.round(w / h * 3.4) + 1)), tongues = Array.from({ length: n }, (_, i) => ({ u: (i + 0.5) / n + between(rnd, -0.07, 0.07), t: lerp(0.42, 1.12, rnd() ** 1.3) * (1 - Math.abs((i + 0.5) / n - 0.5) * 0.7), q: between(rnd, -1, 1) })).sort((a, b) => b.t - a.t);
  const tongue = (f: (typeof tongues)[number], k: number, g: string, o: number) => {
    const cx = x + (f.u - 0.5) * w * (0.7 + k * 0.3), b = w / n * 0.95 * (0.5 + k * 0.5), H = h * f.t * k, bend = lean * H, s = f.q * b * 0.45;
    const foot = y + f.q * h * 0.05; pen.fill(smooth([[cx - b * 0.55, foot], [cx - b * 0.75 + s * 0.4, y - H * 0.18], [cx - b * 0.34 + s, y - H * 0.42], [cx - b * 0.3 - s * 0.6 + bend * 0.6, y - H * 0.68], [cx + bend * 1.15 + s * 0.8, y - H], [cx + b * 0.14 + bend * 0.7 - s * 0.2, y - H * 0.7], [cx + b * 0.42 + bend * 0.4 + s * 0.7, y - H * 0.44], [cx + b * 0.72 - s * 0.3, y - H * 0.2], [cx + b * 0.52, foot], [cx, foot + b * 0.22]], true, 1), "#ee7a1f", o, g, f.t > 0.7 ? "flame" : undefined);
  };
  for (const [k, g, o] of [[1, "llama-a", 0.95], [0.7, "llama-b", 0.95], [0.4, "llama-c", 0.95]] as const) for (const f of tongues) tongue(f, k, g, o);
  // Loose tongues and sparks.
  for (let i = 0; i < 3; i += 1) { const px = x + between(rnd, -0.4, 0.6) * w + lean * h, py = y - h * between(rnd, 0.85, 1.35), r = Math.max(0.9, h * between(rnd, 0.012, 0.03)); pen.fill(disc(px, py, r, r * 1.5), "#ffc35a", 0.95, undefined, "ember"); }
}
/** Clouds with depth: bellies in shade, crowns in light, no contour. Needs brushes nube-luz and nube-sombra. */
export function clouds(pen: Pen, box: [number, number, number, number], count: number, rnd: Rng) {
  for (let i = 0; i < count; i += 1) { const x = between(rnd, box[0], box[2]), y = lerp(box[1], box[3], rnd() ** 0.8), k = lerp(1, 0.4, (y - box[1]) / (box[3] - box[1])), l = between(rnd, 90, 230) * k, t = l * between(rnd, 0.1, 0.2); for (let q = 0; q < 6; q += 1) { const px = x + (q - 2.5) * l * 0.3 + between(rnd, -14, 14), lift = between(rnd, -0.7, 0.7) * t, r = l * between(rnd, 0.2, 0.52); dab(pen, "nube-sombra", px, y + t * 0.5 + lift, r * 1.15, t * between(rnd, 0.8, 1.4), 0.26); dab(pen, "nube-luz", px - r * 0.1, y - t * 0.45 + lift, r * 0.8, t * between(rnd, 0.6, 1.3), 0.32); } }
}
/** Ground, earth and stone that are not one flat colour. */
export function mottle(pen: Pen, ids: readonly string[], place: () => { x: number; y: number; rx: number; ry: number; o: number }, count: number) { for (let i = 0; i < count; i += 1) { const p = place(); dab(pen, ids[i % ids.length], p.x, p.y, p.rx, p.ry, p.o); } }
