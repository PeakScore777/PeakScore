/**
 * Key points of a plot, computed from the formulas themselves (never typed by
 * the model and never read off an image): vertices (local extrema), roots,
 * y-intercepts and intersections between curves. A plot shows them so the
 * student never has to guess where a parabola turns or two curves meet.
 */
export type PlotKeyPoint = { kind: "vertex" | "root" | "y-intercept" | "intersection"; x: number; y: number; label: string };
type Fn = (x: number) => number;

const round = (value: number) => Math.round(value * 100) / 100 + 0;
const fmt = (value: number) => (Number.isInteger(round(value)) ? String(round(value)) : round(value).toFixed(2).replace(/\.?0+$/, "")).replace("-", "−");

function bisect(f: Fn, a: number, b: number): number {
  let lo = a, hi = b, flo = f(lo);
  for (let i = 0; i < 60; i += 1) {
    const mid = (lo + hi) / 2;
    const fm = f(mid);
    if (!Number.isFinite(fm)) return mid;
    if (Math.sign(fm) === Math.sign(flo)) { lo = mid; flo = fm; } else hi = mid;
  }
  return (lo + hi) / 2;
}

function crossings(f: Fn, x0: number, x1: number, samples = 400): number[] {
  const out: number[] = [];
  let prevX = x0, prev = f(x0);
  for (let i = 1; i <= samples; i += 1) {
    const x = x0 + ((x1 - x0) * i) / samples;
    const y = f(x);
    if (Number.isFinite(prev) && Number.isFinite(y) && prev !== 0 && Math.sign(prev) !== Math.sign(y) && Math.abs(prev - y) < 1e6) out.push(bisect(f, prevX, x));
    else if (y === 0 && Number.isFinite(y)) out.push(x);
    prevX = x; prev = y;
  }
  return out;
}

export function analyzePlot(fns: Array<{ f: Fn | null; label?: string }>, xr: [number, number], yr: [number, number], max = 8): PlotKeyPoint[] {
  const points: PlotKeyPoint[] = [];
  const inView = (x: number, y: number) => x >= xr[0] && x <= xr[1] && y >= yr[0] && y <= yr[1];
  const add = (kind: PlotKeyPoint["kind"], x: number, y: number, prefix: string) => {
    if (!inView(x, y) || points.some((p) => Math.abs(p.x - x) < (xr[1] - xr[0]) * 0.02 && Math.abs(p.y - y) < (yr[1] - yr[0]) * 0.02)) return;
    points.push({ kind, x: round(x), y: round(y), label: `${prefix}(${fmt(x)}; ${fmt(y)})` });
  };
  const usable = fns.filter((fn): fn is { f: Fn; label?: string } => typeof fn.f === "function");
  for (const { f } of usable) {
    // Vertex = where the slope changes sign (central difference).
    const h = (xr[1] - xr[0]) / 4000;
    const slope = (x: number) => (f(x + h) - f(x - h)) / (2 * h);
    for (const x of crossings(slope, xr[0] + h * 2, xr[1] - h * 2, 800)) {
      const y = f(x);
      // A real turning point: curvature is not ~0 and the value is finite.
      if (Number.isFinite(y) && Math.abs(slope(x - h * 8)) > 1e-6 && Math.abs(slope(x + h * 8)) > 1e-6) add("vertex", x, y, "V");
    }
  }
  for (let i = 0; i < usable.length; i += 1) for (let j = i + 1; j < usable.length; j += 1) {
    const diff: Fn = (x) => usable[i].f(x) - usable[j].f(x);
    for (const x of crossings(diff, xr[0], xr[1])) add("intersection", x, usable[i].f(x), "");
  }
  for (const { f } of usable) {
    for (const x of crossings(f, xr[0], xr[1])) add("root", x, 0, "");
    const y0 = f(0);
    if (Number.isFinite(y0) && xr[0] <= 0 && xr[1] >= 0) add("y-intercept", 0, y0, "");
  }
  // Order of importance when there are too many to read: vertex, intersection, root, y-intercept.
  const rank = { vertex: 0, intersection: 1, root: 2, "y-intercept": 3 } as const;
  return points.sort((a, b) => rank[a.kind] - rank[b.kind]).slice(0, max);
}
