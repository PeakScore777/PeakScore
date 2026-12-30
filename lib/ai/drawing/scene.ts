/**
 * What a drawing IS in OmegaX. The model never sends SVG: it names a scene, a layer, a part or a validated operation, and
 * this document (objects with identity, layers, containers, anchors, build order) is what gets drawn, pointed, enlarged,
 * replayed and checked.
 */
import { boxOf, clamp, hatch, pathPoints, r1, within, type Box, type Pt, type Rng } from "./kit";

export type DrawFamily = "cientifica" | "historica" | "cartografia" | "matematica" | "fisica" | "texto";
/** line: drawn along its length. fill: washes in after its line. hatch: many short pen strokes. text: a symbol that belongs on the drawing. plate: a painted picture that appears under a brush (`d` is the way of the brush). */
export type DrawStroke = { k: "line" | "fill" | "hatch" | "text" | "plate"; d: string; /** plate: the picture and where it goes. */ src?: string; box?: Box; c: string; w?: number; o?: number; /** id in scene.clips */ clip?: string; /** id in scene.gradients, instead of a flat colour */ g?: string; dash?: string; /** A flow that travels along the line when it is finished. */ flow?: "conventional" | "electrons" | "flame" | "ember"; text?: string; size?: number };
export type DrawObject = {
  id: string;
  /** Tokens that can be pointed at ("nucleo", "mitocondria mitocondria-2"). */
  part: string;
  /** Build layer it enters with. */
  layer: number;
  strokes: DrawStroke[];
  /** Outline used for containment, zoom and hit tests. */
  hull: Pt[];
  /** Id of the object that must contain it. */
  inside?: string;
  /** Share of the drawing time of its layer (default: its ink). */
  weight?: number;
};
export type DrawGradient = { id: string; kind: "radial" | "linear"; stops: Array<[number, string, number?]>; /** radial: fx fy r; linear: x1 y1 x2 y2, all 0..1 of the shape. */ at?: number[] };
export type DrawScene = {
  id: string; concept: string; family: DrawFamily; w: number; h: number;
  objects: DrawObject[];
  layers: Array<{ title: string; parts: string[] }>;
  gradients: DrawGradient[];
  clips: Record<string, string>;
  /** Made of painted pictures: neighbours are never faded, a layer already contains what is under it. */
  painted?: boolean;
  /** Pictures of a sequence, to have them ready before it moves. */
  frames?: string[];
  /** Parts that must touch (a fibre and its kinetochore, a wire and its battery). */
  joins?: Array<{ a: string; b: string; max: number }>;
};

const INK = "#2b2530";
/** Collects one object at a time, in paint order. */
export class SceneBuilder {
  objects: DrawObject[] = []; gradients: DrawGradient[] = []; clips: Record<string, string> = {};
  constructor(readonly head: Pick<DrawScene, "id" | "concept" | "family" | "w" | "h" | "layers">) {}
  radial(id: string, stops: DrawGradient["stops"], at = [0.36, 0.3, 0.8]) { this.gradients.push({ id, kind: "radial", stops, at }); return id; }
  linear(id: string, stops: DrawGradient["stops"], at = [0, 0, 0, 1]) { this.gradients.push({ id, kind: "linear", stops, at }); return id; }
  add(id: string, part: string, layer: number, draw: (pen: Pen) => void, extra: Partial<Pick<DrawObject, "inside" | "hull" | "weight">> = {}) {
    const pen = new Pen(id, this.clips);
    draw(pen);
    const hull = extra.hull ?? pen.hullPoints();
    this.objects.push({ id, part, layer, strokes: pen.strokes, hull, ...(extra.inside ? { inside: extra.inside } : {}), ...(extra.weight ? { weight: extra.weight } : {}) });
  }
  done(joins?: DrawScene["joins"]): DrawScene { return { ...this.head, objects: this.objects, gradients: this.gradients, clips: this.clips, ...(joins ? { joins } : {}) }; }
}
export class Pen {
  strokes: DrawStroke[] = [];
  private clip?: string; private n = 0; private box: Pt[] = [];
  constructor(private id: string, private clips: Record<string, string>) {}
  private put(s: DrawStroke) { if (s.d || s.text) this.strokes.push(this.clip ? { ...s, clip: this.clip } : s); return this; }
  hullPoints(): Pt[] { if (this.box.length) return this.box; const pts = this.strokes.flatMap((s) => pathPoints(s.d)); if (!pts.length) return []; const b = boxOf(pts); return [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]]; }
  hull(pts: readonly Pt[]) { this.box = [...pts]; return this; }
  fill(d: string, c: string, o = 1, g?: string, flow?: DrawStroke["flow"]) { return this.put({ k: "fill", d, c, ...(o < 1 ? { o: Math.round(o * 100) / 100 } : {}), ...(g ? { g } : {}), ...(flow ? { flow } : {}) }); }
  line(d: string, w = 2, c = INK, o = 1, extra: Partial<DrawStroke> = {}) { return this.put({ k: "line", d, c, w, ...(o < 1 ? { o } : {}), ...extra }); }
  hatch(ring: readonly Pt[], angle: number, gap: number, rnd: Rng, w = 1, c = INK, o = 0.5, keep = 1) { for (const d of hatch(ring, angle, gap, rnd, keep)) this.put({ k: "hatch", d, c, w, o }); return this; }
  text(text: string, at: Pt, size: number, c = INK) { return this.put({ k: "text", d: `M ${r1(at[0])} ${r1(at[1])}`, c, text, size }); }
  /** Everything drawn inside `draw` stays within `d`. */
  within(d: string, draw: () => void) { const id = this.id + "-c" + this.n++; this.clips[id] = d; const before = this.clip; this.clip = id; draw(); this.clip = before; return this; }
}

// ── checks ──────────────────────────────────────────────────────────────────
export type DrawProblem = { code: "fuera-del-lienzo" | "fuera-de-su-contenedor" | "contenedor-tardio" | "contenedor-inexistente" | "id-repetido" | "trazo-invalido" | "union-rota" | "ancla-equivocada" | "capa-vacia" | "etiqueta-sin-parte"; id: string; detail: string };
const tokens = (part: string) => part.split(/\s+/).filter(Boolean);
export const objectsOf = (scene: DrawScene, part: string) => scene.objects.filter((o) => tokens(o.part).some((t) => t === part || t.startsWith(part + "-")));
const VALID = /^(?:[MLCQZ\s\d.-]|$)*$/;
/** Nothing is shown until this list is empty: the errors a student would see, found by geometry. */
export function validateDrawing(scene: DrawScene, labels: ReadonlyArray<{ part: string; anchor: readonly [number, number] }> = []): DrawProblem[] {
  const out: DrawProblem[] = [], seen = new Set<string>(), byId = new Map(scene.objects.map((o) => [o.id, o]));
  const bad = (code: DrawProblem["code"], id: string, detail: string) => out.push({ code, id, detail });
  for (const o of scene.objects) {
    if (seen.has(o.id)) bad("id-repetido", o.id, "dos objetos con el mismo id");
    seen.add(o.id);
    for (const s of o.strokes) if (!VALID.test(s.d) || /NaN|Infinity/.test(s.d)) { bad("trazo-invalido", o.id, s.d.slice(0, 40)); break; }
    if (o.hull.length) { const [x0, y0, x1, y1] = boxOf(o.hull); if (!o.strokes.every((s) => s.clip) && (x0 < -1 || y0 < -1 || x1 > scene.w + 1 || y1 > scene.h + 1)) bad("fuera-del-lienzo", o.id, [x0, y0, x1, y1].map(Math.round).join(", ")); }
    if (o.inside) {
      const box = byId.get(o.inside);
      if (!box) bad("contenedor-inexistente", o.id, o.inside);
      else {
        if (box.layer > o.layer) bad("contenedor-tardio", o.id, `${o.inside} entra en la capa ${box.layer} y ${o.id} en la ${o.layer}`);
        const off = o.hull.filter((p) => !within(p, box.hull)).length;
        if (off) bad("fuera-de-su-contenedor", o.id, `${off} de ${o.hull.length} puntos fuera de ${o.inside}`);
      }
    }
  }
  scene.layers.forEach((layer, i) => { if (!scene.objects.some((o) => o.layer === i)) bad("capa-vacia", layer.title, "ningún objeto entra con ella"); });
  for (const j of scene.joins ?? []) {
    const A = byId.get(j.a)?.hull ?? [], B = byId.get(j.b)?.hull ?? [];
    const gap = Math.min(...A.flatMap((p) => B.map((q) => Math.hypot(p[0] - q[0], p[1] - q[1]))));
    if (!(gap <= j.max)) bad("union-rota", j.a, `${j.a} y ${j.b} a ${Math.round(gap)} unidades`);
  }
  for (const l of labels) {
    const own = objectsOf(scene, l.part);
    if (!own.length) { bad("etiqueta-sin-parte", l.part, "nadie se llama así"); continue; }
    if (!own.some((o) => within(l.anchor, o.hull) || o.hull.some((p) => Math.hypot(p[0] - l.anchor[0], p[1] - l.anchor[1]) < scene.w * 0.02))) bad("ancla-equivocada", l.part, `el ancla ${l.anchor.map(Math.round).join(", ")} no cae sobre la estructura`);
  }
  return out;
}

// ── the clock of the drawing ────────────────────────────────────────────────
/** When each stroke starts and how long it takes, in ms, for the objects of one layer (or any list). Lines take time by their length; washes overlap the end of their line. */
export type Beat = { object: number; stroke: number; at: number; dur: number };
const inkOf = (s: DrawStroke) => { const p = pathPoints(s.d); let l = 0; for (let i = 1; i < p.length; i += 1) l += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (s.k === "plate") return 40; return s.k === "line" ? Math.sqrt(l) + 2 : s.k === "hatch" ? 3 : 4; };
export function schedule(scene: DrawScene, indexes: readonly number[], total: number): Beat[] {
  const beats: Beat[] = []; let at = 0;
  for (const object of indexes) {
    const o = scene.objects[object], costs = o.strokes.map(inkOf), sum = costs.reduce((a, b) => a + b, 0) || 1, k = (o.weight ?? sum) / sum;
    o.strokes.forEach((_, stroke) => { const dur = costs[stroke] * k; beats.push({ object, stroke, at, dur }); at += dur * 0.72; });
  }
  const end = Math.max(1, ...beats.map((b) => b.at + b.dur)), f = total / end;
  // No stroke is so quick that it pops, none outlives the sentence.
  return beats.map((b) => { const start = b.at * f, dur = clamp(b.dur * f, 90, scene.objects[b.object].strokes[b.stroke].k === "plate" ? 3_200 : 1600); return { ...b, at: Math.round(Math.min(start, total - Math.min(dur, total))), dur: Math.round(Math.min(dur, total)) }; });
}
export function boxOfPart(scene: DrawScene, part: string): Box | null {
  const own = objectsOf(scene, part).filter((o) => o.hull.length); if (!own.length) return null; const all = boxOf(own.flatMap((o) => o.hull)), area = (b: Box) => (b[2] - b[0]) * (b[3] - b[1]);
  // Two trams at both ends of a square: getting closer to "the tram" is getting closer to the nearest one, not to the square.
  const first = boxOf(own[0].hull); return scene.painted && area(all) > area(first) * 2.5 ? first : all;
}
/** The camera on a part: its surroundings stay in view, the proportions of the drawing are kept and it never leaves the picture. */
/** `view`: the window of the scene that is shown when nothing is enlarged (a tall screen crops the sides of a wide picture). */
export function cameraFor(scene: DrawScene, part: string | undefined, margin = 1.7, view: Box = [0, 0, scene.w, scene.h]): Box {
  const box = part ? boxOfPart(scene, part) : null;
  if (!box) return view;
  // A small part needs its surroundings to be recognised; a large one only a little air.
  const ratio = view[2] / view[3], span = Math.max(box[2] - box[0], (box[3] - box[1]) * ratio), w = clamp(span * clamp(margin - span / scene.w, 1.12, margin), scene.w * 0.26, Math.min(scene.w, scene.h * ratio)), h = w / ratio;
  return [clamp((box[0] + box[2]) / 2 - w / 2, 0, scene.w - w), clamp((box[1] + box[3]) / 2 - h / 2, 0, scene.h - h), w, h].map(r1) as Box;
}
/** Static markup (tests, captures, first paint without script). */
export function toSvg(scene: DrawScene, upTo = Infinity): string {
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;"), pre = scene.id + "-";
  const grad = scene.gradients.map((g) => { const a = g.at!, stops = g.stops.map(([o, c, q]) => `<stop offset="${o}" stop-color="${c}"${q === undefined ? "" : ` stop-opacity="${q}"`}/>`).join(""); return g.kind === "radial" ? `<radialGradient id="${pre}${g.id}" cx="${a[0]}" cy="${a[1]}" r="${a[2]}">${stops}</radialGradient>` : `<linearGradient id="${pre}${g.id}" x1="${a[0]}" y1="${a[1]}" x2="${a[2]}" y2="${a[3]}">${stops}</linearGradient>`; }).join("");
  const clips = Object.entries(scene.clips).map(([id, d]) => `<clipPath id="${pre}${id}"><path d="${d}"/></clipPath>`).join("");
  const body = scene.objects.filter((o) => o.layer < upTo).map((o) => `<g data-part="${o.part}">` + o.strokes.map((s) => {
    const clip = s.clip ? ` clip-path="url(#${pre}${s.clip})"` : "", op = s.o === undefined ? "" : ` opacity="${s.o}"`;
    if (s.k === "text") { const [x, y] = pathPoints(s.d)[0]; return `<text x="${x}" y="${y}" dy="0.35em" text-anchor="middle" font-size="${s.size}" font-weight="700" fill="${s.c}">${esc(s.text!)}</text>`; }
    if (s.k === "plate") return `<image href="${s.src}" x="${s.box![0]}" y="${s.box![1]}" width="${s.box![2]}" height="${s.box![3]}" preserveAspectRatio="none"/>`;
    return s.k === "fill" ? `<path d="${s.d}" fill="${s.g ? `url(#${pre}${s.g})` : s.c}"${op}${clip}/>` : `<path d="${s.d}" fill="none" stroke="${s.c}" stroke-width="${s.w}" stroke-linecap="round" stroke-linejoin="round"${s.dash ? ` stroke-dasharray="${s.dash}"` : ""}${op}${clip}/>`;
  }).join("") + "</g>").join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${scene.w} ${scene.h}" width="${scene.w}" height="${scene.h}"><defs>${grad}${clips}</defs>${body}</svg>`;
}
