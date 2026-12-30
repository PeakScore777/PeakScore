import { between, dense, ellipse, line, lerp, move, organic, poly, ribbon, rng, smooth, within as within2, type Pt, type Rng } from "../kit";
import { brush, dab } from "../atmosphere";
import { SceneBuilder, type DrawScene, type Pen } from "../scene";

/** Original OmegaX drawings of cells and organelles: every structure is built from its anatomy, not from a stock shape. */
export const CELL_INK = {
  ink: "#33283a", rim: "#e6a77e", rimInk: "#9a5a3a", cyto: "#fdebd3", nucleus: "#8f9fdb", nucInk: "#39407f", nucleolus: "#5b5aa8", chrom: "#5d6cbd",
  rer: "#79bfae", rerInk: "#22695c", ser: "#a7d3a0", serInk: "#3f7a45", mito: "#e8836c", mitoIn: "#fbd3bd", mitoInk: "#8c2f24", golgi: "#f3c256", golgiInk: "#8f5f0c",
  lyso: "#c995d3", lysoInk: "#6d3579", ribo: "#5a3b52", plant: "#6fb35a", plantInk: "#2d5d2b", wall: "#a9c77f", vac: "#bfe0ee", vacInk: "#3f7f9d",
};
const at = (pts: readonly Pt[], x: number, y: number, rot = 0, s = 1) => move(pts, x, y, s, rot);

/** A mitochondrion around the origin: outer membrane, inner membrane folded in cristae, matrix, light. `half` length, `h` half height. */
function mitoShapes(half: number, h: number, folds: number, rnd: Rng) {
  const bend = (p: Pt): Pt => [p[0], p[1] + (p[0] / half) ** 2 * h * 0.34 - h * 0.12];
  const edge = (x: number, k: number) => k * Math.sqrt(Math.max(0, 1 - Math.abs(x / (half * (k / h) ** 0.25)) ** 3.2));
  const cap = (k: number, L: number) => ellipse(0, 0, 1, 1, 0, 36).map(([cx, sy]) => bend([Math.sign(cx) * Math.abs(cx) ** 0.62 * L, Math.sign(sy) * Math.abs(sy) ** 0.8 * k]));
  const outer = cap(h, half), rim = cap(h * 0.84, half - h * 0.17), inner: Pt[] = [], a = half - h * 0.36, k = h * 0.74, step = (2 * a) / (folds + 1);
  // Cristae alternate: the odd ones hang from one side and the even ones rise from the other, so the matrix winds between them.
  const side = (dir: 1 | -1) => {
    for (let q = 1; q <= folds; q += 1) {
      const i = dir > 0 ? q : folds + 1 - q; if ((i % 2 === 1) !== (dir > 0)) continue;
      const x = -a + i * step, s = step * 0.24, y0 = -dir * edge(x, k), tip = lerp(y0, -y0, between(rnd, 0.68, 0.8));
      inner.push([x - dir * s * 2.1, y0], [x - dir * s * 1.05, lerp(y0, tip, 0.12)], [x - dir * s, lerp(y0, tip, 0.5)], [x - dir * s * 0.95, lerp(y0, tip, 0.88)], [x, tip], [x + dir * s * 0.95, lerp(y0, tip, 0.88)], [x + dir * s, lerp(y0, tip, 0.5)], [x + dir * s * 1.05, lerp(y0, tip, 0.12)], [x + dir * s * 2.1, y0]);
    }
  };
  side(1); inner.push([a * 1.02, -k * 0.35], [a * 1.06, k * 0.2]); side(-1); inner.push([-a * 1.02, k * 0.35], [-a * 1.06, -k * 0.2]);
  return { outer, rim, inner: inner.map(bend) };
}
export function mito(pen: Pen, x: number, y: number, half: number, h: number, rot: number, folds: number, rnd: Rng) {
  const m = mitoShapes(half, h, folds, rnd), T = (p: readonly Pt[]) => at(p, x, y, rot), O = T(m.outer), I = T(m.inner);
  pen.hull(O).fill(smooth(at(O, 4, 7)), CELL_INK.ink, 0.13).line(smooth(O), 2.4, CELL_INK.mitoInk).fill(smooth(O), CELL_INK.mito, 1, "mito")
    .line(smooth(I), 1.7, CELL_INK.mitoInk).fill(smooth(I), CELL_INK.mitoIn, 1, "matrix");
  if (half > 44) pen.within(smooth(I), () => { const g: Pt[] = []; for (let i = 0; i < 26; i += 1) g.push([between(rnd, -half, half), between(rnd, -h, h)]); pen.fill(dotPath(T(g), 1.5), CELL_INK.mitoInk, 0.55); const [lo] = T([[0, h * 0.7]]); dab(pen, "sombra-org", lo[0], lo[1], half, h * 0.6, 0.14); });
  pen.within(smooth(O), () => { pen.line(smooth(T(ribbon(dense([[-half * 0.7, -h * 0.86], [0, -h * 0.98], [half * 0.7, -h * 0.72]]), () => 1)).slice(1, 18), false), 3, "#fff4ea", 0.6); });
}
const vesicle = (pen: Pen, x: number, y: number, r: number, fill: string, ink: string, g?: string) => pen.fill(smooth(ellipse(x + 1.5, y + 3, r, r, 0, 10)), CELL_INK.ink, 0.12).line(smooth(ellipse(x, y, r, r, 0, 12)), 1.7, ink).fill(smooth(ellipse(x, y, r, r, 0, 12)), fill, 1, g).fill(smooth(ellipse(x - r * 0.32, y - r * 0.36, r * 0.3, r * 0.2, -30, 8)), "#ffffff", 0.75);

/** Rough reticulum: ONE folded sheet that goes back and forth around the nucleus, with ribosomes on both faces. */
function roughSheet(cx: number, cy: number, r0: number, gap: number, ends: number[], squash = 0.94): Pt[] {
  const centre: Pt[] = [], on = (R: number, deg: number): Pt => [cx + R * Math.cos(deg * Math.PI / 180), cy + R * squash * Math.sin(deg * Math.PI / 180)];
  for (let i = 0; i + 1 < ends.length; i += 1) {
    const R = r0 + gap * i, a = ends[i], b = ends[i + 1], dir = Math.sign(b - a);
    for (let k = 0; k <= 60; k += 1) centre.push(on(R, lerp(a, b, k / 60)));
    if (i + 2 < ends.length) for (let k = 1; k < 6; k += 1) { const t = k / 6 * Math.PI, mid = R + gap / 2; centre.push(on(mid - Math.cos(t) * gap / 2, b + dir * Math.sin(t) * gap * 0.5 / mid * 57.3)); }
  }
  return centre;
}
function rough(pen: Pen, centre: Pt[], width: number, rnd: Rng) {
  const ring = ribbon(centre, (t) => width * (0.92 + 0.22 * Math.sin(t * 37)));
  pen.fill(poly(at(ring, 3, 5)), CELL_INK.ink, 0.12).line(poly(ring), 1.9, CELL_INK.rerInk).fill(poly(ring), CELL_INK.rer, 1, "rer"); { const lumen = ribbon(centre, (t) => width * (0.4 + 0.12 * Math.sin(t * 37))); pen.fill(poly(lumen), "#d9f4ea", 0.9).line(poly(lumen), 0.8, CELL_INK.rerInk, 0.45); }
  const dots: Pt[] = []; let gone = 0;
  for (let i = 2; i < centre.length - 2; i += 1) { gone += Math.hypot(centre[i][0] - centre[i - 1][0], centre[i][1] - centre[i - 1][1]); if (gone < 13) continue; gone = 0; const a = centre[i - 1], b = centre[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, w = width / 2 + 2.4, k = rnd() > 0.5 ? 1 : -1; dots.push([centre[i][0] - (b[1] - a[1]) / l * w * k, centre[i][1] + (b[0] - a[0]) / l * w * k]); }
  return dots;
}
export const dotPath = (dots: readonly Pt[], r: number) => dots.map((d) => poly(ellipse(d[0], d[1], r, r, 0, 7))).join(" ");
/** Smooth reticulum: a net of tubes. */
function tubes(pen: Pen, roads: Pt[][], w: number) {
  for (const road of roads) pen.line(smooth(road, false), w + 3.4, CELL_INK.serInk);
  for (const road of roads) pen.line(smooth(road, false), w, CELL_INK.ser);
  for (const road of roads) pen.line(smooth(road, false), w * 0.42, "#dff3d8", 0.95); for (const road of roads) pen.line(smooth(at(road, -1.2, -1.6), false), w * 0.16, "#ffffff", 0.75);
}
export function nucleus(s: SceneBuilder, cx: number, cy: number, r: number, layer: number, cell: string, rnd: Rng) {
  const outer = organic(cx, cy, r, r * 0.95, rnd, 0.02, 20), inner = move(outer, 0, 0, 0.93, 0, cx, cy);
  s.add("nucleo", "nucleo", layer, (pen) => {
    pen.hull(outer).fill(smooth(at(outer, 5, 9)), CELL_INK.ink, 0.14).line(smooth(outer), 2.8, CELL_INK.nucInk).fill(smooth(outer), "#b9c3ec").line(smooth(inner), 1.8, CELL_INK.nucInk).fill(smooth(inner), CELL_INK.nucleus, 1, "nucleus");
    // Nuclear pores: the double envelope closes on itself, so there is a real gap.
    for (let i = 0; i < 13; i += 1) { const t = i / 13 * 360 + 9, [p] = ellipse(cx, cy, r * 0.965, r * 0.917, 0, 1, t, t + 0.01), o = Math.atan2(p[1] - cy, p[0] - cx) * 57.3; pen.fill(smooth(ellipse(p[0], p[1], r * 0.062, r * 0.036, o, 10)), "#eef0ff").line(smooth(ellipse(p[0], p[1], r * 0.062, r * 0.036, o, 10)), 1.3, CELL_INK.nucInk); }
  }, { inside: cell });
  s.add("cromatina", "nucleo cromatina", layer, (pen) => {
    pen.hull(ellipse(cx, cy, r * 0.82, r * 0.78)).within(smooth(move(outer, 0, 0, 0.88, 0, cx, cy)), () => {
      // Loose chromatin fills the nucleus; the packed one gathers against the envelope and round the nucleolus, never in front of a pore.
      for (let i = 0; i < 13; i += 1) { const t = (i + 0.5) / 13 * 6.283 + 0.157, d = r * 0.84; dab(pen, "hetero", cx + Math.cos(t) * d, cy + Math.sin(t) * d * 0.95, r * between(rnd, 0.12, 0.17), r * between(rnd, 0.08, 0.12), 0.8); }
      dab(pen, "hetero", cx + r * 0.24, cy - r * 0.14, r * 0.42, r * 0.38, 0.6); dab(pen, "eu", cx - r * 0.3, cy - r * 0.3, r * 0.5, r * 0.4, 0.5);
      for (let i = 0; i < 16; i += 1) { const t = i / 16 * 6.283 + between(rnd, -0.1, 0.1), d = r * between(rnd, 0.32, 0.72), x = cx + Math.cos(t) * d, y = cy + Math.sin(t) * d, bend = between(rnd, 0.6, 1.4), road = dense(Array.from({ length: 8 }, (_, k): Pt => [x + (k - 3.5) * r * 0.07 * Math.cos(t + bend) + Math.sin(k * 1.9 + i) * r * 0.05, y + (k - 3.5) * r * 0.07 * Math.sin(t + bend) + Math.cos(k * 2.3 + i) * r * 0.05]), 4); pen.line(smooth(road, false), r * 0.034, CELL_INK.chrom, 0.85).line(smooth(at(road, -0.7, -0.9), false), r * 0.01, "#e6eaff", 0.8); }
    });
  }, { inside: "nucleo" });
  const nx = cx + r * 0.24, ny = cy - r * 0.14, core = organic(nx, ny, r * 0.27, r * 0.25, rnd, 0.06, 14);
  s.add("nucleolo", "nucleolo", layer, (pen) => { pen.hull(core).line(smooth(core), 1.6, "#2f2c6b", 0.5).fill(smooth(core), CELL_INK.nucleolus, 1, "nucleolus").fill(dotPath(Array.from({ length: 12 }, () => { const a = rnd() * 6.28, d = r * 0.17 * Math.sqrt(rnd()); return [nx + Math.cos(a) * d, ny + Math.sin(a) * d] as Pt; }), r * 0.026), "#cfd0ff", 0.55); }, { inside: "nucleo" });
}
function golgi(pen: Pen, x: number, y: number, rot: number, size: number) {
  const all: Pt[] = [];
  // The outermost, convex cisterna is the cis face (towards the reticulum); the innermost, concave one is the trans face, where the cargo leaves.
  for (let i = 0; i < 5; i += 1) {
    const R = size * (0.84 + i * 0.2), span = 41 - i * 3.6 - (i % 2) * 2.5, arc = dense(ellipse(0, size * 1.1, R, R * 0.86, 0, 9, 270 - span, 270 + span), 3), ring = at(ribbon(arc, (t) => size * (0.086 + 0.075 * Math.abs(2 * t - 1) ** 6)), x, y, rot);
    all.push(...ring);
    pen.fill(poly(at(ring, 3, 5)), CELL_INK.ink, 0.11).line(smooth(ring), 2, CELL_INK.golgiInk).fill(smooth(ring), CELL_INK.golgi, 1, i < 1 ? "golgi-trans" : i > 3 ? "golgi-cis" : "golgi").line(smooth(at(arc.slice(4, -4), x, y - size * 0.022, rot).filter((_, k) => k % 3 === 0), false), 1.5, "#fff6d6", 0.8);
  }
  for (const [vx, vy, r] of [[-0.98, 0.42, 0.075], [0.98, 0.44, 0.08], [-0.42, 0.62, 0.1], [0.06, 0.52, 0.085], [0.44, 0.7, 0.105], [0.02, 0.86, 0.095], [0.06, -0.86, 0.055], [-0.36, -0.8, 0.05], [0.44, -0.78, 0.05]] as const) { const [p] = at([[vx * size, vy * size]], x, y, rot); vesicle(pen, p[0], p[1], r * size, CELL_INK.golgi, CELL_INK.golgiInk, "golgi"); all.push(...ellipse(p[0], p[1], r * size, r * size, 0, 6)); }
  pen.hull(all);
}
/** One centriole: a short cylinder whose wall is nine triplets. */
export function centriole(pen: Pen, x: number, y: number, len: number, r: number, rot: number) {
  const body: Pt[] = [...ellipse(-len, 0, r * 0.42, r, 0, 12, 90, 270), ...ellipse(len, 0, r * 0.42, r, 0, 12, -90, 90)], T = (p: readonly Pt[]) => at(p, x, y, rot);
  pen.fill(poly(T(at(body, 2, 3))), CELL_INK.ink, 0.12).line(poly(T(body)), 1.7, CELL_INK.ink).fill(poly(T(body)), "#d9cfe6");
  for (const k of [-0.62, -0.2, 0.24, 0.66]) pen.line(line(...(T([[-len - r * 0.3, k * r], [len - r * 0.1, k * r]]) as [Pt, Pt])), 1.3, CELL_INK.ink, 0.65);
  pen.fill(smooth(T(ellipse(len, 0, r * 0.42, r, 0, 12))), "#f5f0fb").line(smooth(T(ellipse(len, 0, r * 0.42, r, 0, 12))), 1.5, CELL_INK.ink).fill(dotPath(T(ellipse(len, 0, r * 0.29, r * 0.7, 0, 9)), 1.5), CELL_INK.ink);
}
export function palette(s: SceneBuilder) {
  s.radial("cyto", [[0, "#fffaf0"], [0.55, CELL_INK.cyto], [1, "#f4cfa8"]], [0.42, 0.36, 0.72]);
  s.radial("nucleus", [[0, "#e3e8ff"], [0.5, "#a9b6ea"], [1, "#6c7cc6"]]); s.radial("nucleolus", [[0, "#9a98dc"], [0.6, CELL_INK.nucleolus], [1, "#3a387f"]]);
  s.linear("mito", [[0, "#f6ab90"], [0.55, CELL_INK.mito], [1, "#c4523f"]]); s.linear("matrix", [[0, "#fff0e3"], [1, "#f4b99e"]]);
  s.radial("rer", [[0, "#a9e0d0"], [1, "#5da894"]], [0.4, 0.3, 0.8]); s.linear("golgi", [[0, "#ffe19a"], [0.6, CELL_INK.golgi], [1, "#d99a2b"]]);
  s.linear("golgi-cis", [[0, "#fff0c0"], [1, "#f1cd77"]]); s.linear("golgi-trans", [[0, "#f3b94a"], [1, "#c07f1c"]]);
  brush(s, "sombra-org", "#4a2f3c", 0.2); brush(s, "luz-org", "#ffffff", 0.2); brush(s, "hetero", "#3f4a9c", 0.45); brush(s, "eu", "#dfe5ff", 0.3);
  s.radial("lyso", [[0, "#f0d3f4"], [0.6, CELL_INK.lyso], [1, "#995ba6"]]); s.radial("plastid", [[0, "#b8e08f"], [0.6, CELL_INK.plant], [1, "#447f38"]]); s.radial("vac", [[0, "#f2fbff"], [0.6, "#d3ebf5"], [1, "#9fcbe0"]], [0.38, 0.3, 0.85]);
}

export const ANIMAL_LAYERS = [
  { title: "Contorno celular", parts: ["membrana"] }, { title: "Citoplasma", parts: ["citoplasma"] }, { title: "Núcleo y nucléolo", parts: ["nucleo", "nucleolo"] },
  { title: "Retículo endoplasmático", parts: ["reticulo-rugoso", "reticulo-liso"] }, { title: "Mitocondrias", parts: ["mitocondria"] }, { title: "Aparato de Golgi", parts: ["golgi"] },
  { title: "Ribosomas, lisosomas y citoesqueleto", parts: ["ribosomas", "lisosoma", "centrosoma", "citoesqueleto"] },
];
export function animalCell(): DrawScene {
  const s = new SceneBuilder({ id: "animal-cell", concept: "Célula animal", family: "cientifica", w: 1100, h: 790, layers: ANIMAL_LAYERS }), rnd = rng(11);
  palette(s);
  // The outline is drawn by hand: a flattened, slightly lobed cell, never an oval.
  const hand: Pt[] = [[548, 24], [672, 40], [778, 26], [890, 72], [968, 168], [1040, 262], [1074, 388], [1046, 506], [1000, 612], [890, 690], [768, 742], [640, 748], [520, 770], [382, 752], [262, 706], [150, 652], [76, 546], [30, 424], [48, 300], [116, 214], [170, 118], [286, 66], [410, 50]];
  const inner = move(hand, 0, 0, 0.967, 0, 550, 398), ring = dense(hand, 6, true), innerRing = dense(inner, 6, true);
  s.add("membrana", "membrana", 0, (pen) => {
    pen.hull(ring).line(smooth(hand), 4.2, CELL_INK.rimInk).fill(smooth(hand), CELL_INK.rim).line(smooth(inner), 2, CELL_INK.rimInk, 0.85);
    // Two layers of phospholipids, tails facing tails, with proteins through them. Drawn much thicker than it is, so that it can be seen.
    const R = dense(hand, 12, true), step = 7.2, outside: Pt[] = [], insideHeads: Pt[] = [], tails: string[] = [], proteins: Array<[Pt, Pt]> = []; let gone = 0, count = 0;
    for (let i = 1; i < R.length; i += 1) { const l = Math.hypot(R[i][0] - R[i - 1][0], R[i][1] - R[i - 1][1]); gone += l; if (gone < step) continue; gone = 0; count += 1; const a = R[i], q: Pt = [550 + (a[0] - 550) * 0.967, 398 + (a[1] - 398) * 0.967], P = (t: number): Pt => [lerp(a[0], q[0], t), lerp(a[1], q[1], t)]; if (count % 31 < 2) { if (count % 31 === 0) proteins.push([P(-0.22), P(1.22)]); continue; } outside.push(P(0.14)); insideHeads.push(P(0.86)); tails.push(line(P(0.24), P(0.47)), line(P(0.76), P(0.53))); }
    pen.fill(smooth(hand) + " " + smooth(inner), "#fbe3cb", 0.001); for (let i = 0; i < tails.length; i += 160) pen.line(tails.slice(i, i + 160).join(" "), 2, "#fff0df", 0.9);
    pen.fill(dotPath(outside, 3), "#b9623a").fill(dotPath(insideHeads, 2.7), "#b9623a").fill(dotPath(at(outside, -0.8, -0.9), 1.1), "#ffe3cf", 0.9);
    for (const [a, c] of proteins) pen.line(line(a, c), 15, "#4c3d78").line(line(a, c), 11, "#8f7cc4").line(line([lerp(a[0], c[0], 0.05) - 2, lerp(a[1], c[1], 0.05) - 2], [lerp(a[0], c[0], 0.7) - 2, lerp(a[1], c[1], 0.7) - 2]), 2.4, "#d9cff2", 0.8);
    pen.fill(smooth(inner), "#fffaf0");
  });
  s.add("citoplasma", "citoplasma", 1, (pen) => {
    pen.hull(innerRing).fill(smooth(inner), CELL_INK.cyto, 1, "cyto").within(smooth(inner), () => {
      pen.fill(dotPath(Array.from({ length: 120 }, () => [between(rnd, 60, 1050), between(rnd, 50, 750)] as Pt), 1.8), "#d99f73", 0.5);
    });
  }, { inside: "membrana" });
  // The cytoskeleton: microtubules grow out of the centrosome and end before the membrane; under it, a thin mesh of actin. They used
  // to be faint nameless rays that crossed the whole cell.
  s.add("citoesqueleto", "citoesqueleto", 6, (pen) => {
    pen.hull(innerRing).within(smooth(move(hand, 0, 0, 0.955, 0, 550, 398)), () => {
      const from: Pt = [346, 236], wall = dense(move(hand, 0, 0, 0.93, 0, 550, 398), 5, true);
      for (let i = 0; i < 17; i += 1) { const a = i / 17 * 6.283 + 0.12, far = wall.reduce((best, p) => { const d = Math.abs(Math.atan2(Math.sin(Math.atan2(p[1] - from[1], p[0] - from[0]) - a), Math.cos(Math.atan2(p[1] - from[1], p[0] - from[0]) - a))); return d < best.d ? { d, p } : best; }, { d: 9, p: wall[0] }).p, k = between(rnd, 0.8, 0.97), end: Pt = [lerp(from[0], far[0], k), lerp(from[1], far[1], k)], bow = between(rnd, -0.09, 0.09), mid: Pt = [lerp(from[0], end[0], 0.5) - (end[1] - from[1]) * bow, lerp(from[1], end[1], 0.5) + (end[0] - from[0]) * bow], start: Pt = [lerp(from[0], end[0], 30 / Math.max(60, Math.hypot(end[0] - from[0], end[1] - from[1]))), lerp(from[1], end[1], 30 / Math.max(60, Math.hypot(end[0] - from[0], end[1] - from[1])))], road = smooth([start, mid, end], false); pen.line(road, 4.6, "#8f7a4a", 0.62).line(road, 2.8, "#e9d79c", 0.95); }
      const mesh = dense(move(hand, 0, 0, 0.945, 0, 550, 398), 3, true); pen.line(mesh.filter((_, i) => i % 2 === 0).map((p, i) => { const q = mesh[(i * 2 + 4) % mesh.length]; return line([lerp(p[0], 550, 0.012), lerp(p[1], 398, 0.012)], [lerp(q[0], 550, 0.03), lerp(q[1], 398, 0.03)]); }).join(" "), 1.3, "#b0683e", 0.55);
    });
  }, { inside: "membrana" });
  const cx = 452, cy = 432, r = 142;
  nucleus(s, cx, cy, r, 2, "citoplasma", rnd);
  let dots: Pt[] = [];
  s.add("reticulo-rugoso", "reticulo-rugoso", 3, (pen) => { const sheet = roughSheet(cx, cy, r + 24, 26, [-60, 72, -52, 56, -40, 38]), on = (R: number, deg: number): Pt => [cx + R * Math.cos(deg * Math.PI / 180), cy + R * 0.95 * Math.sin(deg * Math.PI / 180)]; /* The first sheet is born from the outer membrane of the nuclear envelope. */ const centre = [on(r - 1, -74), on(r + 9, -71), on(r + 19, -66), ...sheet]; dots = rough(pen, centre, 14, rnd); pen.hull(ribbon(centre, () => 14)); }, { inside: "citoplasma" });
  s.add("reticulo-liso", "reticulo-liso", 3, (pen) => {
    // A net of tubes with three-way junctions, joined to the last fold of the rough reticulum.
    const J: Record<string, Pt> = { z: [628, 566], a: [640, 610], b: [596, 640], c: [668, 652], d: [548, 632], e: [574, 684], f: [632, 694], g: [502, 652], h: [524, 696], i: [688, 700], j: [462, 692], k: [590, 722], l: [482, 722], m: [648, 726] }, link = (p: string, q: string, bow = 7): Pt[] => { const a = J[p], c = J[q]; return [a, [lerp(a[0], c[0], 0.5) + (c[1] - a[1]) / 40 * bow * 0.4, lerp(a[1], c[1], 0.5) - (c[0] - a[0]) / 40 * bow * 0.4], c]; };
    const roads: Pt[][] = (["za", "ab", "ac", "bd", "be", "cf", "ef", "dg", "gh", "eh", "ci", "gj", "hl", "ek", "fm", "fi", "jl"] as const).map((n, i) => link(n[0], n[1], i % 2 ? 8 : -7));
    tubes(pen, roads, 9.5); pen.hull(ellipse(576, 670, 112, 54));
  }, { inside: "citoplasma" });
  ([[212, 340, 86, 37, -62, 6], [262, 588, 84, 36, 24, 6], [846, 560, 92, 40, -28, 7], [520, 150, 78, 34, 12, 5], [938, 384, 70, 32, 74, 5]] as const).forEach(([x, y, half, h, rot, folds], i) => s.add("mitocondria-" + (i + 1), "mitocondria mitocondria-" + (i + 1), 4, (pen) => mito(pen, x, y, half, h, rot, folds, rnd), { inside: "citoplasma" }));
  s.add("golgi", "golgi", 5, (pen) => golgi(pen, 800, 214, 222, 116), { inside: "citoplasma" });
  s.add("ribosomas", "ribosomas", 6, (pen) => {
    const free: Pt[] = []; for (const [x, y] of [[740, 640], [744, 470], [368, 678], [330, 178]] as const) for (let k = 0; k < 6; k += 1) free.push([x + between(rnd, -26, 26), y + between(rnd, -20, 20)]);
    pen.hull(dots); for (const [x, y, q] of [[668, 92, 1], [190, 512, -1], [968, 486, 1]] as const) { const m = dense([[x - 34, y + 8 * q], [x - 14, y - 9 * q], [x + 8, y + 7 * q], [x + 34, y - 6 * q]], 4); pen.line(smooth(m, false), 1.6, "#7d6aa8", 0.9); free.push(...m.filter((_, i) => i % 2 === 0).map(([a, c]) => [a, c - 2] as Pt)); }
    pen.fill(dotPath(at(dots, 1, 1.2), 3.6), "#2b1c2b", 0.35).fill(dotPath(dots, 3.3), CELL_INK.ribo).fill(dotPath(at(dots, -0.9, -1), 1.2), "#c9a9bd", 0.9).fill(dotPath(free, 3.5), CELL_INK.ribo);
  });
  ([[384, 118, 30], [770, 690, 25], [128, 432, 27], [868, 452, 24]] as const).forEach(([x, y, q], i) => s.add("lisosoma-" + (i + 1), "lisosoma lisosoma-" + (i + 1), 6, (pen) => { pen.hull(ellipse(x, y, q, q)); vesicle(pen, x, y, q, CELL_INK.lyso, CELL_INK.lysoInk, "lyso"); pen.fill(dotPath(Array.from({ length: 9 }, () => { const a = rnd() * 6.28, d = q * 0.62 * Math.sqrt(rnd()); return [x + Math.cos(a) * d, y + Math.sin(a) * d] as Pt; }), 2.6), CELL_INK.lysoInk, 0.75); }, { inside: "citoplasma" }));
  s.add("centrosoma", "centrosoma", 6, (pen) => { dab(pen, "luz-org", 342, 234, 62, 54, 0.75); dab(pen, "sombra-org", 342, 236, 52, 46, 0.26); centriole(pen, 324, 246, 21, 13, 4); centriole(pen, 362, 222, 19, 13, 94); pen.hull(ellipse(342, 234, 46, 40)); }, { inside: "citoplasma" });
  return s.done();
}
export const ANIMAL_LABELS = [
  { part: "membrana", text: "Membrana plasmática", long: "Membrana plasmática: delimita la célula y regula lo que entra y sale", anchor: [1040, 505], side: "right" },
  { part: "citoplasma", text: "Citoplasma", long: "Citoplasma", anchor: [180, 215], side: "left" },
  { part: "nucleo", text: "Núcleo", long: "Núcleo: guarda la mayor parte del ADN", anchor: [352, 480], side: "left" },
  { part: "nucleolo", text: "Nucléolo", long: "Nucléolo: fabrica las subunidades de los ribosomas", anchor: [486, 412], side: "right" },
  { part: "reticulo-rugoso", text: "Retículo rugoso", long: "Retículo endoplasmático rugoso: sintetiza proteínas", anchor: [665, 480], side: "right" },
  { part: "reticulo-liso", text: "Retículo liso", long: "Retículo endoplasmático liso: sintetiza lípidos", anchor: [463, 692], side: "left" },
  { part: "golgi", text: "Aparato de Golgi", long: "Aparato de Golgi: modifica y empaca proteínas", anchor: [890, 208], side: "right" },
  { part: "mitocondria", text: "Mitocondria", long: "Mitocondria: respiración celular y ATP", anchor: [226, 594], side: "left" },
  { part: "ribosomas", text: "Ribosomas", long: "Ribosomas: arman proteínas", anchor: [633, 356], side: "right" },
  { part: "lisosoma", text: "Lisosoma", long: "Lisosoma: digestión celular", anchor: [128, 432], side: "left" },
  { part: "centrosoma", text: "Centrosoma", long: "Centrosoma: dos centriolos; organiza los microtúbulos", anchor: [318, 236], side: "left" },
  { part: "citoesqueleto", text: "Citoesqueleto", long: "Citoesqueleto (microtúbulos): da forma y sirve de riel", anchor: [900, 301], side: "right" },
] as const;

export const PLANT_LAYERS = [
  { title: "Pared celular", parts: ["pared"] }, { title: "Membrana y citoplasma", parts: ["membrana", "citoplasma"] }, { title: "Núcleo y nucléolo", parts: ["nucleo", "nucleolo"] }, { title: "Vacuola central", parts: ["vacuola"] },
  { title: "Cloroplastos", parts: ["cloroplasto"] }, { title: "Mitocondrias y retículo", parts: ["mitocondria", "reticulo-rugoso", "reticulo-liso"] }, { title: "Aparato de Golgi y otras estructuras", parts: ["golgi"] },
];
/** A chloroplast: double membrane, stacks of thylakoids joined by lamellae, stroma. */
export function chloroplast(pen: Pen, x: number, y: number, half: number, h: number, rot: number) {
  const outer = ellipse(0, 0, 1, 1, 0, 28).map(([a, b]) => [Math.sign(a) * Math.abs(a) ** 0.8 * half, b * h] as Pt), T = (p: readonly Pt[]) => at(p, x, y, rot), O = T(outer);
  pen.hull(O).fill(smooth(at(O, 4, 6)), CELL_INK.ink, 0.13).line(smooth(O), 2.4, CELL_INK.plantInk).fill(smooth(O), CELL_INK.plant, 1, "plastid").line(smooth(T(move(outer, 0, 0, 0.89))), 1.3, CELL_INK.plantInk, 0.85);
  const stacks = Math.max(3, Math.round(half / 17)), dx = half * 1.42 / (stacks - 1);
  for (let i = 0; i < stacks - 1; i += 1) pen.line(line(...(T([[-half * 0.71 + dx * i, (i % 2 ? 1 : -1) * h * 0.12], [-half * 0.71 + dx * (i + 1), (i % 2 ? 1 : -1) * h * 0.12]]) as [Pt, Pt])), 2, CELL_INK.plantInk, 0.8);
  for (let i = 0; i < stacks; i += 1) { const gx = -half * 0.71 + dx * i, n = Math.abs(i - (stacks - 1) / 2) > (stacks - 1) / 2 - 0.6 ? 3 : 5; for (let k = 0; k < n; k += 1) { const c = T(ellipse(gx, (k - (n - 1) / 2) * h * 0.24, dx * 0.31, h * 0.1, 0, 12)); pen.fill(smooth(c), "#3f7a35").line(smooth(c), 1.2, "#1f4720"); } }
  pen.line(smooth(T(ellipse(0, 0, half * 0.86, h * 0.86, 0, 8, 200, 290)), false), 2.6, "#efffdc", 0.7);
}
export function plantCell(): DrawScene {
  const s = new SceneBuilder({ id: "plant-cell", concept: "Célula vegetal", family: "cientifica", w: 1100, h: 790, layers: PLANT_LAYERS }), rnd = rng(23);
  palette(s); s.linear("wall", [[0, "#cfe2a6"], [1, "#8fb365"]]);
  const hand: Pt[] = [[70, 118], [190, 58], [420, 36], [680, 40], [920, 62], [1036, 128], [1062, 300], [1056, 500], [1026, 664], [906, 732], [660, 754], [400, 752], [180, 730], [66, 660], [38, 480], [42, 280]];
  const wallIn = move(hand, 0, 0, 0.944, 0, 550, 395), mem = move(hand, 0, 0, 0.922, 0, 550, 395), cyt = move(hand, 0, 0, 0.905, 0, 550, 395);
  s.add("pared", "pared", 0, (pen) => { pen.hull(dense(hand, 6, true)).line(smooth(hand), 4.6, CELL_INK.plantInk).fill(smooth(hand), CELL_INK.wall, 1, "wall"); for (const k of [0.984, 0.968]) pen.line(smooth(move(hand, 0, 0, k, 0, 550, 395)), 1.4, CELL_INK.plantInk, 0.45); pen.line(smooth(wallIn), 2.4, CELL_INK.plantInk).fill(smooth(wallIn), "#fffdf2"); });
  s.add("membrana", "membrana", 1, (pen) => { pen.hull(dense(mem, 6, true)).line(smooth(mem), 3.4, CELL_INK.rimInk).fill(smooth(mem), CELL_INK.rim); }, { inside: "pared" });
  s.add("citoplasma", "citoplasma", 1, (pen) => { pen.hull(dense(cyt, 6, true)).fill(smooth(cyt), "#f3f3d2").fill(smooth(cyt), CELL_INK.cyto, 0.75, "cyto").within(smooth(cyt), () => pen.fill(dotPath(Array.from({ length: 90 }, () => [between(rnd, 80, 1020), between(rnd, 70, 720)] as Pt), 1.8), "#a9a56a", 0.55)); }, { inside: "membrana" });
  nucleus(s, 266, 262, 112, 2, "citoplasma", rnd);
  const vac: Pt[] = [[470, 166], [620, 142], [790, 170], [900, 250], [928, 390], [890, 520], [780, 594], [610, 612], [450, 590], [352, 520], [348, 440], [420, 372], [436, 262]];
  s.add("vacuola", "vacuola", 3, (pen) => { pen.hull(dense(vac, 6, true)).fill(smooth(at(vac, 4, 7)), CELL_INK.ink, 0.08).line(smooth(vac), 2.6, CELL_INK.vacInk).fill(smooth(vac), CELL_INK.vac, 1, "vac").line(smooth(move(vac, 0, 0, 0.965, 0, 640, 380)), 1.2, CELL_INK.vacInk, 0.6).line(smooth([[486, 230], [560, 194], [660, 182]], false), 7, "#ffffff", 0.75); }, { inside: "citoplasma" });
  ([[606, 104, 72, 29, -2], [838, 122, 74, 31, 14], [978, 330, 72, 30, 88], [950, 588, 70, 29, 122], [724, 672, 78, 32, 2], [372, 658, 74, 31, 8]] as const).forEach(([x, y, a, b, rot], i) => s.add("cloroplasto-" + (i + 1), "cloroplasto cloroplasto-" + (i + 1), 4, (pen) => chloroplast(pen, x, y, a, b, rot), { inside: "citoplasma" }));
  ([[136, 556, 56, 27, 66, 5], [548, 666, 56, 25, -4, 5]] as const).forEach(([x, y, half, h, rot, folds], i) => s.add("mitocondria-" + (i + 1), "mitocondria mitocondria-" + (i + 1), 5, (pen) => mito(pen, x, y, half, h, rot, folds, rnd), { inside: "citoplasma" }));
  let dots: Pt[] = [];
  s.add("reticulo-rugoso", "reticulo-rugoso", 5, (pen) => { const centre = roughSheet(266, 262, 132, 21, [66, 152, 74, 138]); dots = rough(pen, centre, 11, rnd); pen.fill(dotPath(dots, 2.8), CELL_INK.ribo).hull(ribbon(centre, () => 11)); }, { inside: "citoplasma" });
  s.add("reticulo-liso", "reticulo-liso", 5, (pen) => { tubes(pen, [[[398, 118], [440, 96], [486, 110], [510, 88]], [[440, 96], [430, 74], [388, 78]], [[398, 118], [376, 100], [388, 78]]], 8); pen.hull(ellipse(442, 98, 66, 26)); }, { inside: "citoplasma" });
  s.add("golgi", "golgi", 6, (pen) => golgi(pen, 262, 556, 12, 60), { inside: "citoplasma" });
  return s.done();
}
export const PLANT_LABELS = [
  { part: "pared", text: "Pared celular", long: "Pared celular: rigidez y forma", anchor: [1052, 610], side: "right" }, { part: "membrana", text: "Membrana plasmática", long: "Membrana plasmática", anchor: [79, 330], side: "left" },
  { part: "citoplasma", text: "Citoplasma", long: "Citoplasma", anchor: [160, 640], side: "left" }, { part: "nucleo", text: "Núcleo", long: "Núcleo", anchor: [196, 230], side: "left" }, { part: "nucleolo", text: "Nucléolo", long: "Nucléolo", anchor: [292, 246], side: "left" },
  { part: "vacuola", text: "Vacuola central", long: "Vacuola central: guarda agua y da turgencia", anchor: [860, 420], side: "right" }, { part: "cloroplasto", text: "Cloroplasto", long: "Cloroplasto: fotosíntesis", anchor: [890, 136], side: "right" },
  { part: "mitocondria", text: "Mitocondria", long: "Mitocondria", anchor: [118, 530], side: "left" }, { part: "reticulo-rugoso", text: "Retículo rugoso", long: "Retículo endoplasmático rugoso", anchor: [205, 420], side: "left" }, { part: "golgi", text: "Aparato de Golgi", long: "Aparato de Golgi", anchor: [240, 545], side: "right" },
] as const;

export const MITO_LAYERS = [
  { title: "Membrana externa", parts: ["membrana-externa"] }, { title: "Espacio entre membranas", parts: ["espacio-intermembranoso"] }, { title: "Membrana interna y crestas", parts: ["membrana-interna", "crestas"] }, { title: "Matriz", parts: ["matriz"] }, { title: "ADN y ribosomas", parts: ["adn-mitocondrial", "ribosomas"] },
];
export function mitochondrion(): DrawScene {
  const s = new SceneBuilder({ id: "mitochondria", concept: "La mitocondria", family: "cientifica", w: 1100, h: 620, layers: MITO_LAYERS }), rnd = rng(5);
  palette(s); s.linear("gap", [[0, "#ffd9c2"], [1, "#f0a487"]]);
  const m = mitoShapes(500, 236, 11, rnd), T = (p: readonly Pt[]) => at(p, 550, 306), O = T(m.outer), R = T(m.rim), I = T(m.inner);
  s.add("membrana-externa", "membrana-externa", 0, (pen) => { pen.hull(O).fill(smooth(at(O, 7, 12)), CELL_INK.ink, 0.12).line(smooth(O), 5, CELL_INK.mitoInk).fill(smooth(O), CELL_INK.mito, 1, "mito").line(smooth(ellipse(550, 330, 440, 254, 0, 10, 208, 300), false), 9, "#ffe9dc", 0.55); });
  s.add("espacio-intermembranoso", "espacio-intermembranoso", 1, (pen) => { pen.hull(R).line(smooth(R), 2.4, CELL_INK.mitoInk).fill(smooth(R), "#fbc6ab", 1, "gap"); }, { inside: "membrana-externa" });
  s.add("membrana-interna", "membrana-interna crestas", 2, (pen) => { pen.hull(I).line(smooth(I), 12, CELL_INK.mitoInk).line(smooth(I), 7, "#f29a7e").fill(smooth(I), "#fff3e8"); }, { inside: "espacio-intermembranoso" });
  s.add("matriz", "matriz", 3, (pen) => { pen.hull(I).within(smooth(I), () => { pen.fill(smooth(I), CELL_INK.mitoIn, 1, "matrix").line(smooth(I), 9, "#d9745c", 0.35).fill(dotPath(Array.from({ length: 130 }, () => [between(rnd, 100, 1000), between(rnd, 90, 520)] as Pt), 2), "#c5674f", 0.4); }); }, { inside: "espacio-intermembranoso" });
  // Free matrix, away from every fold: the DNA ring and the ribosomes must sit in it, not on a crista.
  const clear = (x: number, y: number, r: number) => ellipse(x, y, r, r, 0, 12).every((p) => within2(p, I));
  const spots: Pt[] = []; for (let i = 0; i < 9000 && spots.length < 44; i += 1) { const p: Pt = [between(rnd, 90, 1010), between(rnd, 90, 540)]; if (clear(p[0], p[1], 13) && spots.every((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) > 26)) spots.push(p); }
  let home: Pt = spots[0], best = 0; for (let x = 160; x < 940; x += 12) for (let y = 130; y < 500; y += 12) { let r = 8; while (r < 60 && clear(x, y, r)) r += 4; if (r > best) { best = r; home = [x, y]; } }
  const R0 = Math.min(34, (best - 6) / 1.2), loop = ellipse(home[0], home[1], R0, R0 * 0.78, -18, 26).map((p, i) => [p[0] + Math.sin(i * 1.9) * R0 * 0.16, p[1] + Math.cos(i * 1.9) * R0 * 0.16] as Pt);
  s.add("adn-mitocondrial", "adn-mitocondrial", 4, (pen) => { pen.hull(loop).line(smooth(loop), 5.4, CELL_INK.nucInk).line(smooth(loop), 2, "#c9d2ff"); }, { inside: "matriz" });
  s.add("ribosomas", "ribosomas", 4, (pen) => { const free = spots.filter((p) => Math.hypot(p[0] - home[0], p[1] - home[1]) > R0 * 1.6); pen.hull(free).fill(dotPath(free, 5), CELL_INK.ribo).fill(dotPath(at(free, 0, 5.4), 3.4), "#8b6480"); });
  return s.done();
}

