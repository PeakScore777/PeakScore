import type { Box } from "./kit";
import type { DrawScene, DrawStroke } from "./scene";

/**
 * A finished picture is flattened. A scene of seven thousand strokes with soft edges is too much to paint again on every frame, so
 * what is already drawn and does not move becomes one bitmap per run of strokes, in the same place of the stack; the strokes that
 * are being drawn and the ones that move (fire, current) stay alive between the bitmaps. When the student gets closer, the part
 * he looks at is flattened again at that size, so nothing is ever seen blurred for longer than the camera takes to stop.
 */
export const HEAVY = 1_500;
const ENOUGH = 140;
type Run = { objects: Array<[number, number, number]>; strokes: number };

/** Runs of consecutive strokes that can be flattened: finished, still and long enough to be worth it. */
export function runsOf(scene: DrawScene, done: (object: number) => boolean): Run[] {
  const out: Run[] = []; let run: Run = { objects: [], strokes: 0 };
  const close = () => { if (run.strokes >= ENOUGH) out.push(run); run = { objects: [], strokes: 0 }; };
  scene.objects.forEach((o, i) => {
    if (!done(i)) { close(); return; }
    let from = 0; o.strokes.forEach((s, k) => { if (!s.flow) return; if (k > from) { run.objects.push([i, from, k]); run.strokes += k - from; } close(); from = k + 1; });
    if (o.strokes.length > from) { run.objects.push([i, from, o.strokes.length]); run.strokes += o.strokes.length - from; }
  });
  close(); return out;
}

const NS = "http://www.w3.org/2000/svg";
/** Flattens the finished part of a drawing. `view`: the window of the scene to flatten; `width`: its size on the screen, in device pixels. */
export function bake(scene: DrawScene, nodes: ReadonlyArray<{ g: SVGGElement; strokes: SVGElement[] }>, done: (object: number) => boolean, view: Box, width: number, markup: (s: DrawStroke) => string, defs: (clips: Set<string>) => string, opt: { /** Runs in the same task that places the plates, so there is never a frame with both or with none. */ before?: () => void; placed?: () => void; /** false: over other plates that already cover the strokes. */ cover?: boolean } = {}): () => void {
  const undo: Array<() => void> = []; let stopped = false;
  const stop = () => { stopped = true; for (const f of undo.splice(0)) f(); };
  const W = Math.min(3_200, Math.max(200, Math.round(width))), H = Math.round(W * view[3] / view[2]);
  (async () => {
    const plates: Array<{ run: Run; url: string }> = [];
    for (const run of runsOf(scene, done)) {
      const clips = new Set<string>(), parts: string[] = []; for (const [i, a, b] of run.objects) for (let k = a; k < b; k += 1) { const s = scene.objects[i].strokes[k]; if (s.clip) clips.add(s.clip); parts.push(markup(s)); }
      const source = URL.createObjectURL(new Blob([`<svg xmlns="${NS}" width="${W}" height="${H}" viewBox="${view.join(" ")}">${defs(clips)}${parts.join("")}</svg>`], { type: "image/svg+xml" })), picture = new Image(); picture.src = source;
      try { await picture.decode(); } catch { URL.revokeObjectURL(source); continue; }
      if (stopped) { URL.revokeObjectURL(source); break; }
      const canvas = document.createElement("canvas"); canvas.width = W; canvas.height = H; canvas.getContext("2d")?.drawImage(picture, 0, 0, W, H); URL.revokeObjectURL(source);
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/png")); canvas.width = canvas.height = 0; if (!blob) continue;
      const url = URL.createObjectURL(blob); undo.push(() => URL.revokeObjectURL(url)); if (stopped) { stop(); break; }
      const warm = new Image(); warm.src = url; try { await warm.decode(); } catch { continue; } plates.push({ run, url }); if (stopped) break;
      // The browser paints between one plate and the next: flattening is never one long stop.
      await new Promise((r) => setTimeout(r, 0));
    }
    if (stopped) return stop();
    opt.before?.();
    for (const { run, url } of plates) {
      const [i, , end] = run.objects[run.objects.length - 1], last = nodes[i]?.strokes[end - 1]; if (!last) continue;
      const image = document.createElementNS(NS, "image"); image.setAttribute("href", url); image.setAttribute("x", String(view[0])); image.setAttribute("y", String(view[1])); image.setAttribute("width", String(view[2])); image.setAttribute("height", String(view[3])); image.setAttribute("preserveAspectRatio", "none"); image.setAttribute("data-plate", String(run.strokes)); image.setAttribute("pointer-events", "none");
      last.after(image); undo.push(() => image.remove()); if (opt.cover === false) continue;
      for (const [o, a, b] of run.objects) for (let k = a; k < b; k += 1) { const el = nodes[o]?.strokes[k]; if (el) el.style.display = "none"; }
      undo.push(() => { for (const [o, a, b] of run.objects) for (let k = a; k < b; k += 1) { const el = nodes[o]?.strokes[k]; if (el) el.style.display = ""; } });
    }
    opt.placed?.();
  })();
  return stop;
}
