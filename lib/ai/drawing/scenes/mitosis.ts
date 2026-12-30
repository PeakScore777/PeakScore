import { clamp, ellipse, lerp, poly, r1, rng, smooth, type Pt } from "../kit";
import { SceneBuilder, type DrawScene } from "../scene";
import { CELL_INK as C, centriole, dotPath, mito, palette } from "./cell";

/**
 * Cell division as ONE function of time: t = 0 interfase, 1 profase, 2 prometafase, 3 metafase, 4 anafase, 5 telofase,
 * 6 citocinesis, and every value in between is a valid drawing. The same six chromosomes (three homologous pairs, one of
 * each pair from each parent) keep their id, their colour and their sister chromatids from the first frame to the last, so
 * what the student sees is one cell changing, not seven pictures.
 */
export const STAGE_AT = { interfase: 0, profase: 1, prometafase: 2, metafase: 3, anafase: 4, telofase: 5, citocinesis: 6 } as const;
export type Stage = keyof typeof STAGE_AT;
const CX = 550, CY = 300, W = 1100, H = 600;
/** Value of a keyed quantity at t, eased between the two stages around it. */
const key = (values: readonly number[], t: number) => { const i = clamp(Math.floor(t), 0, 5), k = clamp(t - i, 0, 1); return lerp(values[i], values[i + 1], k * k * (3 - 2 * k)); };
const ramp = (t: number, a: number, b: number) => clamp((t - a) / (b - a), 0, 1);

type Chrom = { L: number; parent: 0 | 1; inter: [number, number]; pro: [number, number, number]; pm: [number, number, number]; y: number; cluster: [number, number] };
const SET: Chrom[] = [
  { L: 46, parent: 0, inter: [-52, -56], pro: [-66, -50, 24], pm: [-62, -118, 28], y: -164, cluster: [-6, -56] },
  { L: 36, parent: 1, inter: [44, -66], pro: [38, -76, -38], pm: [54, -84, -20], y: -82, cluster: [26, -30] },
  { L: 27, parent: 0, inter: [74, 4], pro: [86, -4, 12], pm: [-40, -26, 14], y: -18, cluster: [-24, -14] },
  { L: 36, parent: 0, inter: [28, 62], pro: [38, 66, 62], pm: [66, 34, -34], y: 46, cluster: [22, 14] },
  { L: 46, parent: 1, inter: [-46, 56], pro: [-46, 58, -28], pm: [-54, 74, -8], y: 128, cluster: [-14, 40] },
  { L: 27, parent: 1, inter: [-76, -4], pro: [-10, 0, 80], pm: [36, 122, 18], y: 200, cluster: [16, 62] },
];
const TINT = [["#d95c4a", "#7d2218", "#ffc9bd"], ["#4a86cf", "#1d3f73", "#cfe4ff"]] as const;

/** Half length, reach and height of the cell body: two lobes that move apart; the pinch is the geometry of the lobes, not a trick. */
function body(t: number): { ring: Pt[]; c: number; r: number; b: number; waist: number } {
  const c = key([0, 0, 0, 0, 76, 186, 244], t), r = key([306, 306, 316, 330, 316, 252, 228], t), b = key([266, 266, 268, 268, 246, 226, 214], t), ring: Pt[] = [];
  const profile = (x: number) => { const u = (Math.abs(x) - c) / r; return Math.max(8, b * Math.sqrt(Math.max(0, 1 - u * u))); };
  const N = 30, side: Pt[] = [];
  for (let i = 0; i <= N; i += 1) { const th = lerp(0, Math.PI, i / N), x = c + r * Math.cos(th); if (x > 9) side.push([x, i === 0 ? 0 : profile(x)]); }
  side.push([0, profile(0)]);
  const skin = (x: number, y: number): Pt => { const a = Math.atan2(y, x), f = 1 + (0.012 * Math.sin(3 * a + 1) + 0.01 * Math.sin(5 * a + 0.4)) * (1 - ramp(t, 4, 5)); return [CX + x * f, CY + y * f]; };
  const last = side.length - 1;
  side.forEach(([x, y]) => ring.push(skin(x, y))); for (let i = last - 1; i > 0; i -= 1) ring.push(skin(-side[i][0], side[i][1]));
  side.forEach(([x], i) => { if (i === 0) ring.push(skin(-side[0][0], 0)); else ring.push(skin(-x, -side[i][1])); }); for (let i = last - 1; i > 0; i -= 1) ring.push(skin(side[i][0], -side[i][1]));
  return { ring, c, r, b, waist: profile(0) };
}
const boxCell = (k = 1): Pt[] => ellipse(0, 0, 1, 1, 0, 60).map(([x, y]) => [CX + Math.sign(x) * Math.abs(x) ** 0.42 * 448 * k, CY + Math.sign(y) * Math.abs(y) ** 0.42 * (292 - (1 - k) * 100) * (k < 1 ? k ** 0.6 : 1)] as Pt);

/** Centre line of one sister chromatid. */
function chromatid(c: Chrom, i: number, s: -1 | 1, t: number): { line: Pt[]; kin: Pt } {
  const cond = key([0, 1, 1, 1, 1, 0.55, 0], t), vee = key([0, 0, 0, 0, 1, 0.6, 0], t), apart = key([0, 0, 0, 0, 186, 246, 244], t);
  const x = key([c.inter[0], c.pro[0], c.pm[0], 0, 0, c.cluster[0] * 0.8, c.inter[0] * 0.62], t), y = key([c.inter[1], c.pro[1], c.pm[1], c.y, c.y * 0.86, c.cluster[1] * 0.9, c.inter[1] * 0.72], t);
  const rot = key([c.pro[2], c.pro[2], c.pm[2], 0, 0, 0, 0], t) * Math.PI / 180, L = c.L * key([1, 0.88, 0.94, 0.86, 0.9, 0.8, 0.8], t), cos = Math.cos(rot), sin = Math.sin(rot), pts: Pt[] = [];
  const grow = key([1, 1, 1, 1, 1, 0.72, 0.68], t);
  for (let k = 0; k <= 12; k += 1) {
    const u = k / 6 - 1, a = Math.abs(u);
    const rod: Pt = [s * (6.6 + a ** 1.6 * 9), u * L], v: Pt = [-s * a * L * 1.02 * (1 - 0.12 * a), u * L * 0.44];
    const th: Pt = [(Math.sin(u * 5.2 + i * 1.7 + s * 0.25) * 30 + u * 16 + s * 3) * grow, (Math.cos(u * 4.1 + i * 2.3) * 24 + Math.sin(u * 9 + i) * 9) * grow];
    const q: Pt = [lerp(rod[0], v[0], vee), lerp(rod[1], v[1], vee)], px = lerp(th[0], q[0], cond), py = lerp(th[1], q[1], cond);
    pts.push([CX + s * apart + x + px * cos - py * sin, CY + y + px * sin + py * cos]);
  }
  const m = pts[6];
  return { line: pts, kin: [m[0] + s * (8 * cos) * cond, m[1] + s * 8 * sin * cond] };
}

export const MITOSIS_LAYERS = [
  { title: "Célula", parts: ["membrana", "citoplasma"] }, { title: "Núcleo", parts: ["nucleo", "nucleolo"] }, { title: "Cromosomas", parts: ["cromosomas", "cromatina", "cromatidas"] },
  { title: "Centrosomas", parts: ["centrosomas"] }, { title: "Huso mitótico", parts: ["huso", "microtubulos", "cinetocoros"] }, { title: "División del citoplasma", parts: ["surco", "placa", "placa-celular"] },
];
export function mitosisAt(t: number, plant = false): DrawScene {
  const s = new SceneBuilder({ id: "mitosis", concept: "La mitosis", family: "cientifica", w: W, h: H, layers: MITOSIS_LAYERS.filter((_, i) => !plant || i !== 3) });
  palette(s); s.linear("wall", [[0, "#cfe2a6"], [1, "#8fb365"]]);
  const cell = body(t), ring = plant ? boxCell() : cell.ring, inner = plant ? boxCell(0.955) : ring.map(([x, y]) => { const k = 0.968; const lobe = CX + Math.sign(x - CX) * cell.c; return [lobe + (x - lobe) * k, CY + (y - CY) * k] as Pt; });
  if (plant) s.add("pared", "pared", 0, (pen) => { pen.hull(ring).line(smooth(ring), 4.6, C.plantInk).fill(smooth(ring), C.wall, 1, "wall").line(smooth(boxCell(0.98)), 1.4, C.plantInk, 0.5); });
  s.add("membrana", "membrana", 0, (pen) => { const m = plant ? boxCell(0.965) : ring; pen.hull(m).line(smooth(m), 4, C.rimInk).fill(smooth(m), C.rim); }, plant ? { inside: "pared" } : {});
  s.add("citoplasma", "citoplasma", 0, (pen) => { pen.hull(inner).line(smooth(inner), 1.6, C.rimInk, 0.7).fill(smooth(inner), "#fffaf0").fill(smooth(inner), C.cyto, 1, "cyto"); }, { inside: "membrana" });
  // Organelles are shared out between the two daughters: division is not only about the nucleus.
  ([[-0.6, -0.4, 40], [-0.62, 0.42, -32], [0.6, -0.42, -38], [0.62, 0.4, 30]] as const).forEach(([ux, uy, rot], i) => s.add("mitocondria-" + (i + 1), "mitocondria", 0, (pen) => {
    const side = Math.sign(ux), x = plant ? CX + ux * 545 : CX + side * cell.c + ux * cell.r * 0.94, y = CY + uy * (plant ? 500 : cell.b * 1.3); mito(pen, x, y, 35, 16, rot, 4, rng(40 + i));
  }, { inside: "citoplasma" }));
  // ── nucleus: whole, then in fragments that shrink away, then two new ones ──
  const fill = 1 - ramp(t, 1.15, 1.8), old = 1 - ramp(t, 1.05, 2.6), reborn = ramp(t, 4.35, 5.6), sx = 168, sy = 150;
  s.add("nucleo", "nucleo", 1, (pen) => {
    const whole = ellipse(CX, CY, sx, sy, 0, 30); pen.hull(whole).fill(smooth(whole), C.nucleus, 0.9 * fill, "nucleus").fill(smooth(ellipse(CX, CY, sx - 9, sy - 9, 0, 30)), "#ffffff", 0.1 * fill);
    const N = 14, open = lerp(0.36, 1.03, clamp(old * 1.25, 0, 1)), out = 1 + (1 - fill) * 0.05 + (1 - old) * 0.12;
    for (let i = 0; i < N; i += 1) { const m = i / N * 360 + (1 - old) * (i % 2 ? 9 : -7), half = 180 / N * open, drift = out + (i % 3) * 0.05 * (1 - old), o = clamp(old * 1.8, 0, 1); for (const [k, w] of [[1, 3.4], [0.945, 2]] as const) pen.line(smooth(ellipse(CX, CY, sx * k * drift, sy * k * drift, 0, 5, m - half, m + half), false), w, C.nucInk, r1(o * 10) / 10 || 0.001); }
  }, t < 3 ? { inside: "citoplasma" } : {});
  s.add("nucleolo", "nucleolo", 1, (pen) => { const k = Math.max(0.02, 1 - ramp(t, 0.1, 0.95)), q = ellipse(CX + 36, CY - 14, 30 * k, 27 * k, 0, 14); pen.hull(q).line(smooth(q), 2 * k + 0.01, "#2f2c6b", k).fill(smooth(q), C.nucleolus, k, "nucleolus"); }, { inside: "nucleo" });
  for (const side of [-1, 1] as const) s.add("nucleo-hijo-" + (side < 0 ? "a" : "b"), "nucleo nucleos-hijos", 1, (pen) => {
    const nx = CX + side * key([0, 0, 0, 0, 214, 246, 244], t), k = lerp(1.04, 1, reborn), rx = lerp(92, 100, ramp(t, 5, 6)) * k, ry = lerp(98, 104, ramp(t, 5, 6)) * k, all = ellipse(nx, CY, rx, ry, 0, 26);
    pen.hull(all).fill(smooth(all), C.nucleus, Math.max(0.001, 0.85 * ramp(t, 4.7, 5.9)), "nucleus");
    const N = 9, half = 180 / N * lerp(0.25, 1.04, reborn); for (let i = 0; i < N; i += 1) for (const [q, w] of [[1, 3], [0.93, 1.8]] as const) pen.line(smooth(ellipse(nx, CY, rx * q, ry * q, 0, 4, i * 40 - half, i * 40 + half), false), w, C.nucInk, Math.max(0.001, clamp(reborn * 1.6, 0, 1)));
    const n = ramp(t, 5.4, 6), nu = ellipse(nx + 24, CY - 20, 18 * Math.max(0.02, n), 16 * Math.max(0.02, n), 0, 12); pen.line(smooth(nu), 1.8, "#2f2c6b", Math.max(0.001, n)).fill(smooth(nu), C.nucleolus, Math.max(0.001, n), "nucleolus");
  });
  // ── poles ──
  const px = key([26, 112, 236, 262, 318, 338, 330], t), py = key([-196, -186, -42, 0, 0, 0, -92], t), poles: Pt[] = [[CX - px, CY + py], [CX + px, CY + (t >= 5 ? py : -py * lerp(-1, 1, ramp(t, 0, 1)))]];
  if (!plant && t >= 5) poles[1] = [CX + px, CY + py];
  const fibres = ramp(t, 1.35, 2), kfade = 1 - ramp(t, 4.4, 5.1), polar = Math.min(ramp(t, 2.1, 3), 1 - ramp(t, 5.1, 5.95));
  const chroms = SET.map((c, i) => [chromatid(c, i, -1, t), chromatid(c, i, 1, t)] as const);
  s.add("huso-polar", "huso microtubulos", 4, (pen) => {
    pen.hull([poles[0], [CX, CY - 200], poles[1], [CX, CY + 200]]);
    for (const k of [-1, -0.62, -0.22, 0.22, 0.62, 1]) { const bow = k * lerp(236, plant ? 210 : Math.max(20, cell.waist * 0.62), ramp(t, 3.4, 5.6)); const a: Pt = plant ? [poles[0][0], poles[0][1] + k * 46] : poles[0], b: Pt = plant ? [poles[1][0], poles[1][1] + k * 46] : poles[1]; pen.line(smooth([a, [lerp(a[0], CX, 0.5), lerp(a[1], CY + bow, 0.76)], [CX, CY + bow], [lerp(b[0], CX, 0.5), lerp(b[1], CY + bow, 0.76)], b], false), 2, "#5b9c8f", Math.max(0.001, 0.75 * polar)); }
  });
  s.add("huso-cinetocoros", "huso microtubulos", 4, (pen) => {
    pen.hull([...poles, ...chroms.flatMap(([a, b]) => [a.kin, b.kin])]);
    chroms.forEach((pair, i) => ([0, 1] as const).forEach((q) => { const from = poles[q], to = pair[q].kin, g = clamp(fibres * 1.5 - (i % 3) * 0.2, 0, 1), end: Pt = [lerp(from[0], to[0], g), lerp(from[1], to[1], g)], a: Pt = plant ? [from[0], from[1] + clamp((to[1] - from[1]) * 0.24, -46, 46)] : from; for (const d of [-3, 3]) { const mid: Pt = [lerp(a[0], end[0], 0.5), lerp(a[1], end[1], 0.5) + d * 1.6 + (end[1] - CY) * 0.09]; pen.line(smooth([a, mid, [end[0], end[1] + d * 0.5]], false), 2, "#2c7567", Math.max(0.001, g > 0.02 ? 0.95 * kfade : 0)); } }));
  });
  if (!plant) (["a", "b"] as const).forEach((side, q) => s.add("centrosoma-" + side, "centrosomas", 3, (pen) => {
    const [x, y] = poles[q], astr = ramp(t, 0.3, 1) * (1 - ramp(t, 5.2, 6) * 0.7);
    pen.line(Array.from({ length: 11 }, (_, k) => { const a = k / 11 * 6.283 + 0.3, len = 34 + (k % 3) * 11; return poly([[x + Math.cos(a) * 15, y + Math.sin(a) * 15], [x + Math.cos(a) * len, y + Math.sin(a) * len]], false); }).join(" "), 1.7, "#5b9c8f", Math.max(0.001, 0.8 * astr));
    centriole(pen, x - 2, y + 7, 11, 6.5, 0); centriole(pen, x + 3, y - 9, 10, 6.5, 90); pen.hull(ellipse(x, y, 20, 20, 0, 12));
  }, { inside: "citoplasma" }));
  // ── chromosomes: the same twelve chromatids at every moment ──
  const width = key([4.6, 14.5, 16, 17, 16, 9.5, 4.6], t), light = key([0.35, 0.8, 0.85, 0.85, 0.85, 0.6, 0.35], t);
  SET.forEach((c, i) => ([0, 1] as const).forEach((q) => {
    const { line: pts, kin } = chroms[i][q], [tint, ink, shine] = TINT[c.parent], d = smooth(pts, false);
    s.add(`cromosoma-${i + 1}-${q ? "b" : "a"}`, `cromosomas cromatina cromatidas cromosoma-${i + 1}`, 2, (pen) => { pen.hull(pts).line(d, width + 4, ink).line(d, width, tint).line(smooth(pts.map(([x, y]) => [x - width * 0.16, y - width * 0.18] as Pt), false), Math.max(0.8, width * 0.18), shine, light); }, { inside: "citoplasma" });
    s.add(`cinetocoro-${i + 1}-${q ? "b" : "a"}`, "cinetocoros", 4, (pen) => { const o = Math.min(ramp(t, 0.7, 1), 1 - ramp(t, 5, 5.7)), k = ellipse(kin[0], kin[1], 5.4, 7, 0, 10); pen.hull(k).line(smooth(k), 1.4, C.ink, Math.max(0.001, o)).fill(smooth(k), "#ffd257", Math.max(0.001, o)); });
  }));
  // ── division of the cytoplasm ──
  if (!plant) s.add("surco", "surco", 5, (pen) => {
    const o = ramp(t, 4.3, 5), y = cell.waist, spread = 40; const arc = (sign: number): Pt[] => cell.ring.filter(([x, yy]) => Math.abs(x - CX) < spread && Math.sign(yy - CY) === sign).sort((a, b) => a[0] - b[0]);
    for (const sign of [-1, 1] as const) { const p = arc(sign); while (p.length < 3) p.push([CX + p.length * 6, CY + sign * y]); pen.line(smooth(p, false), 9, "#c0392b", Math.max(0.001, 0.9 * o)); pen.line(poly([[CX - 13, CY + sign * (y + 44)], [CX, CY + sign * (y + 18)], [CX + 13, CY + sign * (y + 44)]], false) + " " + poly([[CX, CY + sign * (y + 18)], [CX, CY + sign * Math.min(y + 74, 292)]], false), 4, "#c0392b", Math.max(0.001, o)); }
    const far = Math.min(y + 40, 296); pen.hull([[CX - 14, CY - far], [CX + 14, CY - far], [CX + 14, CY + far], [CX - 14, CY + far]]);
  });
  else s.add("placa", "placa placa-celular", 5, (pen) => {
    const g = ramp(t, 4.8, 6), o = Math.max(0.001, ramp(t, 4.6, 5)), reach = 262 * g, spots = Array.from({ length: 13 }, (_, k): Pt => [CX + ((k * 37) % 13 - 6) * (1 - g) * 3, CY + (k - 6) * 41 * lerp(0.35, 1, g)]);
    pen.hull([[CX - 7, CY - Math.max(20, reach)], [CX + 7, CY - Math.max(20, reach)], [CX + 7, CY + Math.max(20, reach)], [CX - 7, CY + Math.max(20, reach)]]).fill(dotPath(spots, 7), "#d8a02c", Math.max(0.001, o * (1 - g * 0.8)));
    const slab: Pt[] = [[CX - 6, CY - reach], [CX + 6, CY - reach], [CX + 6, CY + reach], [CX - 6, CY + reach]]; pen.line(poly(slab), 2.4, C.plantInk, Math.max(0.001, g > 0.02 ? 1 : 0)).fill(poly(slab), C.wall, Math.max(0.001, g > 0.02 ? 1 : 0), "wall");
  }, { inside: "citoplasma" });
  // A plant cell has no centrosomes: that layer does not exist and the later ones move up.
  if (plant) for (const o of s.objects) if (o.layer > 3) o.layer -= 1;
  return s.done();
}
type Label = { part: string; text: string; long: string; anchor: [number, number]; side: "left" | "right" };
/** Only what this stage really has, anchored on where it is at that moment. */
export function mitosisLabels(stage: Stage, plant = false): Label[] {
  const t = STAGE_AT[stage], scene = mitosisAt(t, plant), hull = (id: string) => scene.objects.find((o) => o.id === id)?.hull ?? [[0, 0]], kin = (i: number, q: "a" | "b") => { const h = hull(`cromosoma-${i}-${q}`); return h[Math.min(6, h.length - 1)] as [number, number]; };
  const mid = (id: string): [number, number] => { const h = hull(id); return [h.reduce((a, p) => a + p[0], 0) / h.length, h.reduce((a, p) => a + p[1], 0) / h.length]; };
  const rim = (deg: number): [number, number] => { const h = hull(plant ? "membrana" : "membrana"), a = deg * Math.PI / 180, lobe = CX + Math.sign(Math.cos(a)) * (plant ? 0 : body(t).c); let best = h[0], d = 9; for (const p of h) { const q = Math.abs(Math.atan2(p[1] - CY, p[0] - lobe) - a), e = Math.min(q, 6.283 - q); if (e < d && Math.sign(p[0] - CX) === Math.sign(Math.cos(a))) { d = e; best = p; } } return [best[0], best[1]]; };
  const L = (part: string, text: string, long: string, anchor: [number, number], side: Label["side"]): Label => ({ part, text, long, anchor, side });
  const out: Label[] = [L("membrana", "Membrana plasmática", "Membrana plasmática", rim(-140), "left")];
  if (plant) out.push(L("pared", "Pared celular", "Pared celular: rígida, no se estrangula", [998, CY + 190], "right"));
  const env = (deg: number): [number, number] => [CX + 168 * Math.cos(deg * Math.PI / 180), CY + 150 * Math.sin(deg * Math.PI / 180)];
  const centro = (long: string, side: "a" | "b" = "a"): Label[] => plant ? [] : [L("centrosomas", stage === "interfase" ? "Centrosomas" : "Centrosoma", long, mid("centrosoma-" + side), side === "a" ? "left" : "right")];
  if (stage === "interfase") out.push(...centro("Centrosomas ya duplicados"), L("nucleo", "Núcleo", "Núcleo con doble envoltura", env(165), "left"), L("nucleolo", "Nucléolo", "Nucléolo", mid("nucleolo"), "right"), L("cromatina", "Cromatina", "Cromatina: ADN ya duplicado y sin condensar", kin(4, "b"), "right"));
  if (stage === "profase") out.push(...centro("Centrosomas que se separan hacia los polos"), L("nucleo", "Envoltura nuclear", "Envoltura nuclear todavía completa", env(158), "left"), L("cromosomas", "Cromosoma duplicado", "Cromosoma condensado: dos cromátidas hermanas", kin(3, "b"), "right"), L("cinetocoros", "Cinetocoro", "Cinetocoro: donde se unirá el huso", mid("cinetocoro-4-b"), "right"));
  if (stage === "prometafase") out.push(...centro("Centrosoma, cerca del polo"), L("nucleo", "Envoltura rota", "Envoltura nuclear que se fragmenta", mid("nucleo").map((v, i) => i ? v + 162 : v - 60) as [number, number], "left"), L("huso", "Microtúbulos", "Microtúbulos que se unen a los cinetocoros", [CX - 140, CY - 58], "left"), L("cromosomas", "Cromosomas", "Cromosomas que empiezan a moverse", kin(4, "b"), "right"), L("cinetocoros", "Cinetocoro", "Cinetocoro", mid("cinetocoro-2-b"), "right"));
  if (stage === "metafase") out.push(...centro("Centrosoma en el polo"), L("huso", "Huso mitótico", "Huso mitótico", [CX - 130, CY + 78], "left"), L("cromosomas", "Cromosomas en el ecuador", "Cromosomas alineados en el plano ecuatorial", kin(1, "b"), "right"), L("cinetocoros", "Cinetocoro", "Cinetocoro: une el cromosoma al huso", mid("cinetocoro-3-b"), "right"));
  if (stage === "anafase") out.push(...centro("Centrosoma en el polo"), L("huso", "Huso mitótico", "Huso: se acorta hacia los polos y alarga la célula", [CX, CY + 236 * 0.62 + 1], "right"), L("cromatidas", "Cromátidas separadas", "Cromátidas hermanas: cada una viaja a un polo", kin(1, "b"), "right"), L("cinetocoros", "Cinetocoro", "Cinetocoro: va adelante, jalado por el huso", mid("cinetocoro-5-a"), "left"));
  if (stage === "telofase") out.push(L("nucleos-hijos", "Núcleo nuevo", "Núcleo nuevo: la envoltura se vuelve a formar", [CX - 246, CY + 98], "left"), L("cromosomas", "Cromosomas", "Cromosomas que se descondensan", kin(2, "b"), "right"));
  if (stage === "citocinesis") out.push(L("nucleos-hijos", "Núcleo hijo", "Núcleo hijo con la misma información genética", [CX - 244, CY + 104], "left"), L("cromatina", "Cromatina", "Cromatina: ADN otra vez sin condensar", kin(4, "b"), "right"));
  if (!plant && (stage === "telofase" || stage === "citocinesis")) out.push(L("surco", "Surco de segmentación", "Surco de segmentación: un anillo estrangula la célula", [CX + 4, CY - body(t).waist - 2], "right"));
  if (plant && (stage === "telofase" || stage === "citocinesis")) out.push(L("placa-celular", "Placa celular", "Placa celular: vesículas que forman la nueva pared", [CX, CY + (stage === "telofase" ? 14 : 170)], "right"));
  return out;
}
