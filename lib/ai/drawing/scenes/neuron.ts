import { between, dense, ellipse, lerp, move, organic, ribbon, rng, smooth, type Pt, type Rng } from "../kit";
import { SceneBuilder, type DrawScene } from "../scene";
import { CELL_INK as C, dotPath, mito, nucleus, palette } from "./cell";

const N = { body: "#f3c98b", ink: "#7a4a1c", light: "#ffe9c4", sheath: "#cfd6f0", sheathInk: "#4d5a94", end: "#ee9a7f" };
/** A dendrite and its branches: tapered ribbons that split like a tree. */
function tree(from: Pt, angle: number, len: number, w: number, depth: number, rnd: Rng, out: Pt[][]) {
  const pts: Pt[] = [from]; let a = angle; const steps = 4;
  for (let k = 0; k < steps; k += 1) { a += between(rnd, -0.2, 0.2); const p = pts[pts.length - 1]; pts.push([p[0] + Math.cos(a) * len / steps, p[1] + Math.sin(a) * len / steps]); }
  out.push(ribbon(dense(pts, 4), (t) => lerp(w, w * 0.56, t)));
  if (depth <= 0) return;
  const tip = pts[pts.length - 1], turn = between(rnd, 0.32, 0.52);
  tree(tip, a - turn, len * between(rnd, 0.62, 0.8), w * 0.56, depth - 1, rnd, out); tree(tip, a + turn * between(rnd, 0.8, 1.2), len * between(rnd, 0.6, 0.78), w * 0.54, depth - 1, rnd, out);
}
export const NEURON_LAYERS = [
  { title: "Soma", parts: ["soma", "membrana"] }, { title: "Núcleo y orgánulos", parts: ["nucleo", "mitocondria", "golgi", "reticulo-rugoso"] }, { title: "Dendritas", parts: ["dendritas"] },
  { title: "Axón y mielina", parts: ["axon", "cono-axonico", "mielina", "glia"] }, { title: "Nodos y terminales", parts: ["nodo-ranvier", "terminales"] }, { title: "Dirección del impulso", parts: ["impulso"] },
];
export function neuron(): DrawScene {
  const s = new SceneBuilder({ id: "neuron", concept: "La neurona", family: "cientifica", w: 1280, h: 600, layers: NEURON_LAYERS }), rnd = rng(77);
  palette(s); s.radial("soma", [[0, "#fff4df"], [0.75, N.body], [1, N.body]], [0.46, 0.44, 0.52]); s.linear("sheath", [[0, "#f4f6ff"], [0.5, N.sheath], [1, "#93a0d0"]]);
  const cx = 286, cy = 292, dirs = [-2.72, -2.02, -1.25, 2.62, 1.92, 1.18, Math.PI + 0.02], branches: Pt[][] = [];
  for (const a of dirs) tree([cx + Math.cos(a) * 62, cy + Math.sin(a) * 58], a, between(rnd, 90, 104), 27, 2, rnd, branches);
  const axis = dense([[cx + 60, cy + 6], [440, 306], [560, 292], [720, 300], [880, 322], [1010, 318], [1066, 312]], 14), at = (t: number) => axis[Math.round(t * (axis.length - 1))];
  const cone = ribbon(dense([[cx + 40, cy + 2], [cx + 92, cy + 8], [cx + 130, cy + 13]], 6), (t) => lerp(92, 17, t ** 0.6), false);
  s.add("dendritas", "dendritas", 2, (pen) => { for (const b of branches) pen.line(smooth(b), 2.6, N.ink); for (const b of branches) pen.fill(smooth(b), N.body); for (const b of branches) pen.line(smooth(b.slice(6, Math.floor(b.length / 2) - 5).map(([x, y]) => [x - 1, y - 1.5] as Pt), false), 1.6, N.light, 0.6); pen.hull(branches.flat()); });
  s.add("axon", "axon", 3, (pen) => { const r = ribbon(axis, () => 15); pen.hull(r).line(smooth(r), 2.4, N.ink).fill(smooth(r), N.body).line(smooth(axis.filter((_, i) => i % 5 === 0).map(([x, y]) => [x, y - 3] as Pt), false), 2, N.light, 0.8); });
  const soma = organic(cx, cy, 92, 82, rnd, 0.07, 18);
  s.add("soma", "soma membrana", 0, (pen) => { pen.hull(soma).fill(smooth(move(soma, 5, 9)), C.ink, 0.12).line(smooth(soma), 3.2, N.ink).fill(smooth(soma), N.body, 1, "soma"); });
  s.add("union-dendritas", "dendritas", 2, (pen) => { for (const a of dirs) { const p = [62, 72, 82, 92, 106].map((d): Pt => [cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.96]); pen.fill(smooth(ribbon(p, (t) => lerp(26, 22, t), false)), N.body); } });
  s.add("cono-axonico", "cono-axonico axon", 3, (pen) => { pen.hull(cone).line(smooth(cone.slice(0, cone.length / 2), false), 2.6, N.ink).line(smooth(cone.slice(cone.length / 2), false), 2.6, N.ink).fill(smooth(cone, true, 0.6), N.body); });
  nucleus(s, cx - 10, cy - 4, 41, 1, "soma", rnd);
  s.add("mitocondria", "mitocondria", 1, (pen) => mito(pen, cx + 6, cy + 57, 20, 9, -8, 3, rnd), { inside: "soma" });
  s.add("reticulo-rugoso", "reticulo-rugoso", 1, (pen) => { const rows = [54, 63].map((r) => ellipse(cx - 10, cy - 4, r, r * 0.95, 0, 12, 150, 226)); for (const r of rows) pen.line(smooth(r, false), 5, C.rerInk).line(smooth(r, false), 2.6, C.rer); pen.fill(dotPath(ellipse(cx - 10, cy - 4, 58.6, 55.6, 0, 11, 152, 224), 1.6), C.ribo).hull(rows.flat()); }, { inside: "soma" });
  s.add("golgi", "golgi", 1, (pen) => { const arcs = [0, 1, 2].map((k) => ellipse(cx + 42, cy - 22, 17 + k * 6.5, 21 + k * 6.5, 0, 9, -52 + k * 5, 40 - k * 4)); for (const a of arcs) pen.line(smooth(a, false), 5.4, C.golgiInk).line(smooth(a, false), 3, C.golgi); pen.hull(arcs.flat()); }, { inside: "soma" });
  // Myelin: six wrapped segments with a bare gap (node of Ranvier) between them.
  const cuts = [0.12, 0.262, 0.402, 0.542, 0.682, 0.822, 0.955], sheaths = cuts.slice(0, -1).map((a, i) => { const from = Math.round((a + 0.019) * (axis.length - 1)), to = Math.round((cuts[i + 1] - 0.019) * (axis.length - 1)); return axis.slice(from, to + 1); });
  sheaths.forEach((run, i) => s.add("mielina-" + (i + 1), "mielina mielina-" + (i + 1), 3, (pen) => {
    const shape = (w: number) => ribbon(run, (t) => w * (0.82 + 0.18 * Math.sin(Math.PI * t)) * (t < 0.02 || t > 0.98 ? 0.86 : 1)), outer = shape(48);
    pen.hull(outer).fill(smooth(move(outer, 4, 7)), C.ink, 0.12).line(smooth(outer), 2.6, N.sheathInk).fill(smooth(outer), N.sheath, 1, "sheath");
    for (const k of [0.33, 0.2, -0.2, -0.33]) pen.line(smooth(run.slice(1, -1).filter((_, q) => q % 3 === 0).map((p) => [p[0], p[1] + 48 * k] as Pt), false), 1.3, N.sheathInk, 0.6);
    pen.line(smooth(run.slice(2, -2).filter((_, q) => q % 3 === 0).map((p) => [p[0], p[1] - 19] as Pt), false), 3, "#ffffff", 0.85);
  }));
  s.add("glia", "glia", 3, (pen) => { const all: Pt[] = []; sheaths.forEach((run) => { const m = run[Math.floor(run.length * 0.45)], e = ellipse(m[0], m[1] - 25, 17, 7.5, 0, 12); all.push(...e); pen.line(smooth(e), 2, C.nucInk).fill(smooth(e), C.nucleus, 1, "nucleus"); }); pen.hull(all.slice(0, 12)); });
  s.add("nodo-ranvier", "nodo-ranvier", 4, (pen) => { const p = at(cuts[3]); pen.line(smooth(ellipse(p[0], p[1], 15, 30, 0, 16)), 3, "#d0463a", 1, { dash: "7 6" }).hull(ellipse(p[0], p[1], 15, 30, 0, 16)); });
  const ends: Pt[][] = [], knobs: Pt[] = [], root = axis[axis.length - 1];
  for (const [a, l] of [[-1.02, 118], [-0.52, 132], [-0.06, 128], [0.4, 134], [0.92, 122]] as const) { const tip: Pt = [root[0] + Math.cos(a) * l, root[1] + Math.sin(a) * l]; ends.push(ribbon(dense([root, [root[0] + Math.cos(a * 0.6) * l * 0.45, root[1] + Math.sin(a * 0.6) * l * 0.5], tip], 6), (t) => lerp(13, 8, t))); knobs.push(tip); }
  s.add("terminales", "terminales", 4, (pen) => { for (const e of ends) pen.line(smooth(e), 2.4, N.ink); for (const k of knobs) pen.line(smooth(organic(k[0], k[1], 19, 16, rnd, 0.06, 12)), 2.4, N.ink); for (const e of ends) pen.fill(smooth(e), N.body); for (const k of knobs) { pen.fill(smooth(ellipse(k[0], k[1], 18, 15.5, 0, 12)), N.end); pen.fill(dotPath(Array.from({ length: 7 }, (_, i): Pt => [k[0] + Math.cos(i * 2.4) * 2.6 * Math.sqrt(i) * 1.5, k[1] + Math.sin(i * 2.4) * 2.6 * Math.sqrt(i) * 1.3]), 2.6), "#fff3da"); } pen.hull(knobs.flatMap((k) => ellipse(k[0], k[1], 18, 15, 0, 8))); });
  s.add("impulso", "impulso", 5, (pen) => { const y = 404; pen.line(smooth([[420, y], [560, y - 5], [760, y + 2], [968, y + 13]], false), 5, "#d0463a", 1, { flow: "conventional" }).line("M 948 400 L 976 418 L 946 430", 5, "#d0463a").hull([[420, y - 12], [976, y - 12], [976, y + 28], [420, y + 28]]); });
  return s.done();
}
export const NEURON_LABELS = [
  { part: "dendritas", text: "Dendritas", long: "Dendritas: reciben señales", anchor: [166, 238], side: "left" }, { part: "soma", text: "Soma", long: "Soma o cuerpo celular", anchor: [236, 350], side: "left" }, { part: "nucleo", text: "Núcleo", long: "Núcleo", anchor: [250, 296], side: "left" },
  { part: "cono-axonico", text: "Cono axónico", long: "Cono axónico: donde nace el impulso", anchor: [388, 304], side: "left" }, { part: "mielina", text: "Vaina de mielina", long: "Vaina de mielina: aísla y acelera el impulso", anchor: [790, 292], side: "right" }, { part: "nodo-ranvier", text: "Nodo de Ranvier", long: "Nodo de Ranvier: el impulso salta de uno a otro", anchor: [705, 299], side: "right" },
  { part: "axon", text: "Axón", long: "Axón: conduce el impulso", anchor: [1056, 313], side: "right" }, { part: "terminales", text: "Terminales", long: "Terminales axónicos: liberan neurotransmisores", anchor: [1176, 250], side: "right" }, { part: "impulso", text: "Impulso", long: "Dirección del impulso: del soma a los terminales", anchor: [760, 406], side: "right" },
] as const;
