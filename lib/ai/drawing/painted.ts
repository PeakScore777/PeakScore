import data from "./plates";
import pictures from "./ilustraciones";
import type { DrawObject, DrawScene, DrawStroke } from "./scene";
import type { Box, Pt } from "./kit";

/**
 * Pictures that were sculpted and lit in three dimensions (scripts/arte3d) instead of drawn with strokes. They reach the board the
 * same way as any other drawing: layer after layer, under a brush that follows the explanation, with the outline of every structure
 * so that it can be named, ringed and approached. Names and rings are never inside the picture: they are drawn over it.
 */
type Plate = { w: number; h: number; pasos: Array<{ f: string; b: number[] } | null>; partes: Record<string, number[][][]>; anclas: Record<string, number[]>; flujo?: { parte?: string; azul: number[][][]; rojo: number[][][] }; /** Moments of a scene that changes: how many, how many per unit of its time. */ cuadros?: { n: number; por: number } };
/** A history picture painted by the image model (scripts/omegax-ilustraciones.mjs). A portrait of a real person waits for the owner's approval. */
type Picture = Plate & { aprobada?: boolean; textos?: Record<string, string>; version?: string };
export const usablePictures = (all: Record<string, Picture>): Record<string, Picture> => Object.fromEntries(Object.entries(all).filter(([, p]) => p.aprobada !== false));
const PICTURES = usablePictures(pictures as unknown as Record<string, Picture>);
/** History goes first to its picture; the sculpted plate is what is left when there is none yet. */
const { "trench-1916": unfinished, ...finished } = data as unknown as Record<string, Plate>;
void unfinished; // Its render lost the wire and no man's land: the drawn trench, which has every part, stays until there is a picture.
const PLATES: Record<string, Plate> = { ...finished, ...PICTURES };
export const isPicture = (key: string): boolean => Object.hasOwn(PICTURES, key);
export const pictureText = (key: string, part: string): string | undefined => PICTURES[key]?.textos?.[part];
const fileOf = (f: string) => (f.startsWith("/") ? f : "/omegax/laminas/" + f);
export const isPainted = (key: string): boolean => Object.hasOwn(PLATES, key) && Array.isArray(PLATES[key].pasos);
export const paintedKeys = () => Object.keys(PLATES);
export const isFramed = (key: string): boolean => Boolean(PLATES[key]?.cuadros);
export const paintedSize = (key: string) => ({ w: PLATES[key].w, h: PLATES[key].h });
export const paintedAnchor = (key: string, part: string): [number, number] | null => { const f = PLATES[key]?.flujo, a = PLATES[key]?.anclas?.[part] ?? (f?.parte === part ? [...f.rojo, ...f.azul][1]?.[1] : undefined); return a ? [a[0], a[1]] : null; };
export const paintedFiles = (key: string): string[] => (PLATES[key]?.pasos ?? []).flatMap((p) => (p ? [fileOf(p.f)] : []));

/** The way of the brush over a box: broad diagonal passes, a little uneven, that leave nothing uncovered. */
export function brushPath([x, y, w, h]: Box): { d: string; width: number } {
  const n = Math.max(4, Math.min(9, Math.round((w + h) / 210))), step = (w + h) / n, pts: Pt[] = [];
  for (let i = 0; i <= n; i += 1) { const s = i * step, a: Pt = [x + Math.min(s, w), y + Math.max(0, s - w)], b: Pt = [x + Math.max(0, s - h), y + Math.min(s, h)], j = ((i * 7919) % 13) - 6; pts.push(...(i % 2 ? [b, [a[0] + j, a[1]] as Pt] : [a, [b[0] - j, b[1]] as Pt])); }
  return { d: "M " + pts.map((p) => p.map((v) => Math.round(v * 10) / 10).join(" ")).join(" L "), width: Math.ceil(step * 1.5) };
}
const plate = (f: string, b: number[]): DrawStroke => { const box = b as unknown as Box, { d, width } = brushPath(box); return { k: "plate", d, c: "#ffffff", w: width, src: fileOf(f), box }; };
const arrow = (pts: number[][], c: string): DrawStroke[] => {
  const e = pts[pts.length - 1], q = pts[pts.length - 2], l = Math.hypot(e[0] - q[0], e[1] - q[1]) || 1, u = [(e[0] - q[0]) / l, (e[1] - q[1]) / l], r = (v: number) => Math.round(v * 10) / 10, mid = pts.length === 3 ? `Q ${r(2 * pts[1][0] - (pts[0][0] + e[0]) / 2)} ${r(2 * pts[1][1] - (pts[0][1] + e[1]) / 2)} ${r(e[0])} ${r(e[1])}` : "L " + pts.slice(1).map((p) => p.map(r).join(" ")).join(" L "), d = `M ${r(pts[0][0])} ${r(pts[0][1])} ${mid}`;
  const head = `M ${r(e[0] + u[0] * 24)} ${r(e[1] + u[1] * 24)} L ${r(e[0] - u[1] * 13)} ${r(e[1] + u[0] * 13)} L ${r(e[0] + u[1] * 13)} ${r(e[1] - u[0] * 13)} Z`;
  return [{ k: "line", d, c: "#ffffff", w: 13 }, { k: "line", d: head, c: "#ffffff", w: 6 }, { k: "line", d, c, w: 7, flow: "conventional" }, { k: "fill", d: head, c }];
};
/** The document of a painted scene: one object per layer that holds the picture, and one per structure that holds its outline. */
export function paintedScene(key: string, head: Pick<DrawScene, "concept" | "family" | "layers">): DrawScene {
  const p = PLATES[key], layerOf = (part: string) => Math.max(0, head.layers.findIndex((l) => l.parts.some((q) => q === part || part.startsWith(q + "-")))), objects: DrawObject[] = [];
  p.pasos.forEach((s, i) => { if (s) objects.push({ id: "lamina-" + i, part: "", layer: i, strokes: [plate(PICTURES[key]?.version ? s.f + "?v=" + PICTURES[key].version : s.f, s.b)], hull: [], weight: 90 }); });
  for (const [part, rings] of Object.entries(p.partes)) rings.forEach((r, i) => objects.push({ id: i ? `${part}--${i + 1}` : part + "--1", part: `${part} ${part}-${i + 1}`, layer: layerOf(part), strokes: [], hull: r.map(([x, y]): Pt => [x, y]) }));
  if (p.flujo) objects.push({ id: p.flujo.parte ?? "recorrido", part: p.flujo.parte ?? "recorrido", layer: layerOf(p.flujo.parte ?? "recorrido"), strokes: [...p.flujo.azul.flatMap((a) => arrow(a, "#1f3f9a")), ...p.flujo.rojo.flatMap((a) => arrow(a, "#a3151b"))], hull: [...p.flujo.azul, ...p.flujo.rojo].flat().map(([x, y]): Pt => [x, y]) });
  return { id: key, concept: head.concept, family: head.family, w: p.w, h: p.h, layers: head.layers, gradients: [], clips: {}, objects, painted: true };
}

const frameFile = (key: string, i: number) => `/omegax/laminas/${key}-t${String(i).padStart(2, "0")}.webp`;
/**
 * A scene that changes in time (a cell that divides, pieces that fall): the same objects, places and names as its drawing, but what
 * is seen is the sculpted sequence. Two consecutive moments are mixed, so it flows between them. `keep`: signs that are still drawn.
 */
export function framedScene(key: string, scene: DrawScene, t: number, keep: readonly string[]): DrawScene {
  const c = PLATES[key].cuadros!, at = Math.min(c.n - 1, Math.max(0, t * c.por)), i = Math.min(c.n - 2, Math.floor(at)), k = Math.round((at - i) * 100) / 100, box: Box = [0, 0, scene.w, scene.h], make = (n: number, o: number, id: string): DrawStroke => ({ ...plate("", box as unknown as number[]), src: frameFile(key, n), text: id, ...(o < 1 ? { o: Math.max(0.001, o) } : {}) });
  const seen = (s: DrawStroke[]) => Math.max(0.001, ...s.map((x) => x.o ?? 1));
  return { ...scene, painted: true, gradients: [], clips: {}, frames: Array.from({ length: c.n }, (_, n) => frameFile(key, n)),
    objects: [{ id: "cuadro", part: "", layer: 0, hull: [], weight: 90, strokes: [make(i, 1, "a"), make(i + 1, k, "b")] }, ...scene.objects.map((o): DrawObject => (keep.includes(o.id) ? o : { ...o, strokes: [{ k: "line", d: "M 0 0", c: "none", w: 0, o: seen(o.strokes) }] }))] };
}
