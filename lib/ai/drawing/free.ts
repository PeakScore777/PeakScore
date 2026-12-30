import { boxOf, clamp, dense, ellipse, lerp, move, poly, rng, smooth, within, type Pt } from "./kit";
import { SceneBuilder, objectsOf, type DrawObject, type DrawScene, type Pen } from "./scene";

/**
 * The operations a tutor may send: a closed vocabulary, never SVG. DRAW_*, FILL_REGION, CONNECT, TRANSFORM, ANIMATE, HIGHLIGHT,
 * COMPARE and ERASE change the drawing; REVEAL_LAYER, POINT_TO, ZOOM_TO, ZOOM_OUT and PAN_TO move the attention over it. They work
 * on an empty board (1000 × 640) and on top of a library scene (its own coordinates), always on objects with an id that lasts.
 */
export const DRAW_OPS = ["DRAW_PATH", "DRAW_LINE", "DRAW_CURVE", "DRAW_SHAPE", "DRAW_TEXT", "FILL_REGION", "REVEAL_LAYER", "HIGHLIGHT", "POINT_TO", "ZOOM_TO", "ZOOM_OUT", "PAN_TO", "ERASE", "CONNECT", "TRANSFORM", "ANIMATE", "COMPARE"] as const;
export type DrawOpName = (typeof DRAW_OPS)[number];
export const DRAW_COLORS = { azul: ["#2f5f9e", "#bcd6f2"], rojo: ["#a63a2c", "#f3b8aa"], verde: ["#34693a", "#b9dcae"], naranja: ["#a25f12", "#fbd394"], morado: ["#5c3f86", "#d6c6ec"], amarillo: ["#8a6a10", "#fbe695"], gris: ["#4d4a55", "#d9d7de"], cafe: ["#6b4526", "#ddbd98"], turquesa: ["#1f6b64", "#a9ddd4"], negro: ["#2b2530", "#c9c5cd"] } as const;
export type DrawColor = keyof typeof DRAW_COLORS;
const SHAPES = ["circulo", "elipse", "rectangulo", "triangulo", "rombo", "caja"] as const;
export type DrawOp = { op: DrawOpName; id?: string; points?: Array<[number, number]>; closed?: boolean; shape?: (typeof SHAPES)[number]; x?: number; y?: number; w?: number; h?: number; rot?: number; scale?: number; color?: DrawColor; label?: string; text?: string; size?: number; from?: string; to?: string; arrow?: boolean; dashed?: boolean; in?: string; layer?: number; part?: string; /** Which delivery brought it: drawn after the ones before. */ turn?: number };
export const FREE_W = 1000, FREE_H = 640, MAX_OBJECTS = 120;

const COLOR_ALIAS: Record<string, DrawColor> = { blue: "azul", red: "rojo", green: "verde", orange: "naranja", purple: "morado", yellow: "amarillo", gray: "gris", grey: "gris", brown: "cafe", teal: "turquesa", black: "negro", "café": "cafe" };
const word = (v: unknown, n: number) => (typeof v === "string" ? v.replace(/[<>{}\[\]\n]/g, "").trim().slice(0, n) : "");
const ident = (v: unknown) => { const s = word(v, 32).toLowerCase().replace(/[^a-z0-9_-]/g, ""); return s || undefined; };
/** What arrived from the model, cleaned: unknown operations, wild numbers and markup never get through. */
export function sanitizeDrawOps(raw: unknown): DrawOp[] {
  if (!Array.isArray(raw)) return [];
  const num = (v: unknown, lo: number, hi: number) => (Number.isFinite(Number(v)) && v !== null && v !== "" ? clamp(Number(v), lo, hi) : undefined);
  return raw.slice(0, 40).flatMap((item): DrawOp[] => {
    if (!item || typeof item !== "object") return [];
    const o = item as Record<string, unknown>, op = DRAW_OPS.find((name) => name === String(o.op ?? "").toUpperCase()); if (!op) return [];
    const points = Array.isArray(o.points) ? o.points.slice(0, 40).flatMap((p): Array<[number, number]> => { const x = num((p as unknown[])?.[0], -20, 1600), y = num((p as unknown[])?.[1], -20, 1000); return Array.isArray(p) && x !== undefined && y !== undefined ? [[x, y]] : []; }) : undefined;
    const color = typeof o.color === "string" ? (o.color in DRAW_COLORS ? o.color as DrawColor : COLOR_ALIAS[o.color.toLowerCase()]) : undefined, shape = SHAPES.find((s) => s === o.shape);
    const out: DrawOp = { op }; const set = <K extends keyof DrawOp>(k: K, v: DrawOp[K] | undefined | "") => { if (v !== undefined && v !== "") out[k] = v as DrawOp[K]; };
    set("id", ident(o.id)); if (points?.length) out.points = points; if (o.closed === true) out.closed = true; set("shape", shape); set("color", color); set("label", word(o.label, 40)); set("text", word(o.text, 60));
    set("x", num(o.x, -1600, 1600)); set("y", num(o.y, -1000, 1000)); set("w", num(o.w, 4, 1500)); set("h", num(o.h, 4, 1000)); set("rot", num(o.rot, -360, 360)); set("scale", num(o.scale, 0.2, 4)); set("size", num(o.size, 16, 60));
    set("from", ident(o.from)); set("to", ident(o.to)); set("in", ident(o.in)); set("part", ident(o.part)); set("layer", num(o.layer, 1, 12)); if (o.arrow === true) out.arrow = true; if (o.dashed === true) out.dashed = true;
    const ok = op === "DRAW_PATH" || op === "DRAW_CURVE" ? out.id && (points?.length ?? 0) >= 3 : op === "DRAW_LINE" ? out.id && (points?.length ?? 0) >= 2 : op === "DRAW_SHAPE" ? out.id && shape && out.x !== undefined && out.y !== undefined && out.w && (out.h || shape === "circulo") : op === "DRAW_TEXT" ? out.id && out.text && out.x !== undefined && out.y !== undefined
      : op === "FILL_REGION" ? out.id && color : op === "CONNECT" || op === "COMPARE" ? out.from && out.to && out.from !== out.to : op === "TRANSFORM" ? out.id : op === "ANIMATE" ? out.id && (points?.length ?? 0) >= 1 : op === "ERASE" || op === "HIGHLIGHT" ? out.id : op === "REVEAL_LAYER" ? out.layer : op === "ZOOM_OUT" ? true : out.part ?? out.id;
    return ok ? [out] : [];
  });
}
/** Where the attention ends after a list of operations (the last one wins). */
export function attention(ops: readonly DrawOp[]): { pointed?: string; zoom?: string; layer?: number } | null {
  type Look = { pointed?: string; zoom?: string; layer?: number };
  let out: Look | null = null;
  for (const o of ops) {
    const part = o.part ?? o.id;
    if (o.op === "POINT_TO") out = { ...(out as Look | null ?? {}), pointed: part, zoom: undefined }; else if (o.op === "ZOOM_TO" || o.op === "PAN_TO") out = { ...(out as Look | null ?? {}), pointed: part, zoom: part }; else if (o.op === "ZOOM_OUT") out = { ...(out as Look | null ?? {}), pointed: undefined, zoom: undefined }; else if (o.op === "REVEAL_LAYER") out = { ...(out as Look | null ?? {}), layer: o.layer };
  }
  return out;
}

/**
 * The same drawing with the shortest history: what was erased is forgotten, a shape drawn again counts once and its moves are
 * added up. A class of hundreds of strokes keeps every object that is on the board and nothing else.
 */
export function compactOps(ops: readonly DrawOp[]): DrawOp[] {
  const last = new Map<string, number>(), erased = new Map<string, number>(), key = (o: DrawOp) => (o.op === "CONNECT" ? o.id ?? `u-${o.from}-${o.to}` : o.id ?? "");
  ops.forEach((o, i) => { if (o.op === "ERASE") erased.set(key(o), i); else if (o.op.startsWith("DRAW_") || o.op === "CONNECT") last.set(key(o), i); });
  const out: DrawOp[] = [], moves = new Map<string, number>();
  ops.forEach((o, i) => {
    const id = key(o), start = last.get(id);
    if (o.op === "ERASE" || (id && (erased.get(id) ?? -1) > i) || (o.in && (erased.get(o.in) ?? -1) > i)) return;
    if (o.op === "COMPARE") { out.push(o); return; }
    if (start === undefined || i < start) return;
    if (o.op === "TRANSFORM" || o.op === "ANIMATE") {
      const at = moves.get(id), before = at === undefined ? undefined : out[at];
      if (before && o.op === "TRANSFORM" && before.op === "TRANSFORM") { out[at!] = { ...o, x: (before.x ?? 0) + (o.x ?? 0), y: (before.y ?? 0) + (o.y ?? 0), scale: (before.scale ?? 1) * (o.scale ?? 1), rot: ((before.rot ?? 0) + (o.rot ?? 0)) % 360 }; return; }
      if (before && o.op === "ANIMATE" && before.op === "ANIMATE" && !o.scale && !o.rot) { out[at!] = { ...before, points: o.points, turn: o.turn }; return; }
      moves.set(id, out.length);
    }
    out.push(o);
  });
  const alive = [...new Set(out.filter((o) => o.op.startsWith("DRAW_") || o.op === "CONNECT").map(key))].slice(-MAX_OBJECTS), keep = new Set(alive);
  return out.filter((o) => o.op === "COMPARE" || keep.has(key(o)));
}

type Item = { id: string; ring: Pt[]; open: boolean; curved: boolean; color: DrawColor; label?: string; in?: string; turn: number; arrow?: boolean; dashed?: boolean; text?: string; size?: number; depth?: number; strong?: boolean };
const centre = (ring: readonly Pt[]): Pt => { const b = boxOf(ring); return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; };
const outlineOf = (it: Item) => (it.curved && !it.open ? dense(it.ring, 6, true) : it.ring);
/** Pulls a shape into its container (or into the board) instead of drawing it where it cannot be. */
function settle(ring: Pt[], home: readonly Pt[] | null, W: number, H: number): Pt[] {
  let out = ring; const goal: Pt = home ? centre(home) : [W / 2, H / 2], bad = (r: Pt[]) => r.some((p) => (home ? !within(p, home) : p[0] < 6 || p[1] < 6 || p[0] > W - 6 || p[1] > H - 6));
  for (let i = 0; i < 24 && bad(out); i += 1) { const c = centre(out); out = move(out, (goal[0] - c[0]) * 0.12, (goal[1] - c[1]) * 0.12, i > 5 ? 0.93 : 1, 0, c[0], c[1]); }
  return bad(out) ? move(out, goal[0] - centre(out)[0], goal[1] - centre(out)[1], 0.6, 0, ...centre(out)) : out;
}
function arrowHead(pen: Pen, a: Pt, b: Pt, c: string, w: number) { const t = Math.atan2(b[1] - a[1], b[0] - a[0]), k = 9 + w * 2.4; pen.line(poly([[b[0] - k * Math.cos(t - 0.45), b[1] - k * Math.sin(t - 0.45)], b, [b[0] - k * Math.cos(t + 0.45), b[1] - k * Math.sin(t + 0.45)]], false), w, c); }

export type FreeLabel = { part: string; text: string; long: string; anchor: [number, number]; side?: "left" | "right" };
/** Applies the operations in order and returns the drawing with everything where it finally is. `base` = a library scene they were drawn over. */
export function composeDrawing(id: string, title: string, ops: readonly DrawOp[], base?: DrawScene): { scene: DrawScene; labels: FreeLabel[] } {
  const W = base?.w ?? FREE_W, H = base?.h ?? FREE_H, items = new Map<string, Item>(), firstLayer = base ? base.layers.length : 0;
  const ringOf = (name?: string): readonly Pt[] | null => { if (!name) return null; const own = items.get(name); if (own) return outlineOf(own); const o = base ? objectsOf(base, name)[0] : undefined; return o?.hull.length ? o.hull : null; };
  for (const o of ops) {
    const color = o.color ?? "negro", turn = o.turn ?? 0;
    const put = (ring: Pt[], extra: Partial<Item> = {}) => { const home = ringOf(o.in); items.set(o.id!, { id: o.id!, ring: settle(ring, home, W, H), open: false, curved: true, color, turn, ...(o.label ? { label: o.label } : {}), ...(home ? { in: o.in } : {}), ...(o.dashed ? { dashed: true } : {}), ...extra }); };
    if (o.op === "DRAW_PATH") put(o.points!, { curved: false, open: !o.closed }); else if (o.op === "DRAW_CURVE") put(o.points!, { open: !o.closed, ...(o.arrow ? { arrow: true } : {}) }); else if (o.op === "DRAW_LINE") put(o.points!, { curved: false, open: true, ...(o.arrow ? { arrow: true } : {}) });
    else if (o.op === "DRAW_TEXT") put([[o.x!, o.y!]], { open: true, text: o.text, size: o.size ?? 26 });
    else if (o.op === "DRAW_SHAPE") { const x = o.x!, y = o.y!, w = o.w!, h = o.h ?? w, r = o.rot ?? 0, box: Pt[] = [[x - w / 2, y - h / 2], [x + w / 2, y - h / 2], [x + w / 2, y + h / 2], [x - w / 2, y + h / 2]]; const s = o.shape!; put(s === "circulo" ? ellipse(x, y, w / 2, w / 2, 0, 20) : s === "elipse" ? ellipse(x, y, w / 2, h / 2, r, 20) : move(s === "triangulo" ? [[x, y - h / 2], [x + w / 2, y + h / 2], [x - w / 2, y + h / 2]] : s === "rombo" ? [[x, y - h / 2], [x + w / 2, y], [x, y + h / 2], [x - w / 2, y]] : box, 0, 0, 1, r, x, y), { curved: s === "circulo" || s === "elipse", ...(s === "caja" ? { depth: Math.min(w, h) * 0.24 } : {}) }); }
    else if (o.op === "FILL_REGION") { const it = items.get(o.id!); if (it) items.set(o.id!, { ...it, color, open: it.ring.length < 3 }); }
    else if (o.op === "HIGHLIGHT") { const it = items.get(o.id!); if (it) items.set(o.id!, { ...it, strong: true }); } else if (o.op === "COMPARE") for (const k of [o.from!, o.to!]) { const it = items.get(k); if (it) items.set(k, { ...it, strong: true }); }
    else if (o.op === "ERASE") { items.delete(o.id!); for (const [k, it] of items) if (it.in === o.id) items.delete(k); }
    else if (o.op === "TRANSFORM" || o.op === "ANIMATE") { const it = items.get(o.id!); if (it) { const c = centre(it.ring), last = o.points?.[o.points.length - 1], dx = o.op === "ANIMATE" && last ? last[0] - c[0] : o.x ?? 0, dy = o.op === "ANIMATE" && last ? last[1] - c[1] : o.y ?? 0; items.set(o.id!, { ...it, ring: settle(move(it.ring, dx, dy, o.scale ?? 1, o.rot ?? 0, c[0], c[1]), ringOf(it.in), W, H) }); } }
    else if (o.op === "CONNECT") {
      const A = ringOf(o.from), B = ringOf(o.to); if (!A || !B) continue;
      // Edge to edge: the arrow never starts or ends inside what it joins.
      const a = centre(A), b = centre(B), exit = (ring: readonly Pt[], p: Pt, q: Pt): Pt => { let t = 0; while (t < 1 && (within([lerp(p[0], q[0], t), lerp(p[1], q[1], t)], ring))) t += 0.01; const d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; t += 9 / d; return [lerp(p[0], q[0], Math.min(t, 0.98)), lerp(p[1], q[1], Math.min(t, 0.98))]; }; const p = exit(A, a, b), q = exit(B, b, a), n = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, bow = Math.min(26, n * 0.1);
      const key = o.id ?? `u-${o.from}-${o.to}`; items.set(key, { id: key, ring: [p, [(p[0] + q[0]) / 2 - (q[1] - p[1]) / n * bow, (p[1] + q[1]) / 2 + (q[0] - p[0]) / n * bow], q], open: true, curved: true, color, turn, arrow: true, ...(o.label ? { label: o.label } : {}), ...(o.dashed ? { dashed: true } : {}) });
    }
  }
  const turns = [...new Set([...items.values()].map((it) => it.turn))].sort((a, b) => a - b), s = new SceneBuilder({ id: base?.id ?? "drawing", concept: title || base?.concept || id, family: base?.family ?? "cientifica", w: W, h: H, layers: [...(base?.layers ?? []), ...turns.map((_, i) => ({ title: "Paso " + (i + 1), parts: [...items.values()].filter((it) => it.turn === turns[i]).map((it) => it.id) }))] });
  if (base) { s.objects.push(...base.objects); s.gradients.push(...base.gradients); Object.assign(s.clips, base.clips); }
  const rnd = rng(7), labels: FreeLabel[] = [];
  for (const c of new Set([...items.values()].map((it) => it.color))) s.radial("lib-" + c, [[0, "#fffdf6"], [0.55, DRAW_COLORS[c][1]], [1, DRAW_COLORS[c][1]]], [0.34, 0.28, 0.9]);
  for (const it of items.values()) {
    const [ink] = DRAW_COLORS[it.color], outline = outlineOf(it), d = it.curved ? smooth(it.ring, !it.open) : poly(it.ring, !it.open), w = it.strong ? 5 : 3, layer = firstLayer + turns.indexOf(it.turn);
    const extra: Partial<Pick<DrawObject, "inside">> = it.in && (items.has(it.in) || base?.objects.some((o) => o.id === it.in)) ? { inside: it.in } : {};
    s.add(it.id, it.id, layer, (pen) => {
      if (it.text) { const wide = it.text.length * it.size! * 0.27; pen.text(it.text, [clamp(it.ring[0][0], wide + 8, W - wide - 8), it.ring[0][1]], it.size!, ink).hull([[it.ring[0][0] - wide, it.ring[0][1] - it.size! / 2], [it.ring[0][0] + wide, it.ring[0][1] - it.size! / 2], [it.ring[0][0] + wide, it.ring[0][1] + it.size! / 2], [it.ring[0][0] - wide, it.ring[0][1] + it.size! / 2]].map(([x, y]) => [clamp(x, 0, W), clamp(y, 0, H)] as Pt)); return; }
      if (it.open) { pen.line(d, w + 1, ink, 1, it.dashed ? { dash: "12 9" } : {}); if (it.arrow) arrowHead(pen, it.ring[it.ring.length - 2], it.ring[it.ring.length - 1], ink, w + 1); pen.hull(it.ring); return; }
      if (!it.in) pen.fill(it.curved ? smooth(move(it.ring, 5, 8)) : poly(move(it.ring, 5, 8)), "#1f1a24", 0.1);
      if (it.depth) { const k = it.depth, [a, b, c] = it.ring; const top: Pt[] = [a, [a[0] + k, a[1] - k * 0.7], [b[0] + k, b[1] - k * 0.7], b], side: Pt[] = [b, [b[0] + k, b[1] - k * 0.7], [c[0] + k, c[1] - k * 0.7], c]; pen.line(poly(top), w, ink).fill(poly(top), "#fffdf6").fill(poly(top), DRAW_COLORS[it.color][1], 0.5).line(poly(side), w, ink).fill(poly(side), DRAW_COLORS[it.color][1]).fill(poly(side), ink, 0.28); }
      pen.line(d, w, ink, 1, it.dashed ? { dash: "12 9" } : {}).fill(d, DRAW_COLORS[it.color][1], 1, "lib-" + it.color);
      const b = boxOf(outline); if ((b[2] - b[0]) * (b[3] - b[1]) > 5_000) pen.within(d, () => { pen.hatch([[lerp(b[0], b[2], 0.62), b[3]], [b[2], b[3]], [b[2], lerp(b[1], b[3], 0.4)]], 45, 10, rnd, 1.2, ink, 0.3); });
      pen.hull(outline);
    }, extra);
    if (it.label) { const c = centre(outline), inside = !it.open && within(c, outline), on = inside ? c : it.ring[Math.floor(it.ring.length / 2)]; labels.push({ part: it.id, text: it.label, long: it.label, anchor: [on[0], on[1]] }); }
  }
  return { scene: s.done(base?.joins), labels };
}
