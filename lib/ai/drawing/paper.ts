import { rng, smooth, type Pt } from "./kit";

/** Paper that is not even: the grain that shows through every wash. A data image, so the browser paints it once. */
export const GRAIN = "data:image/svg+xml," + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' width='900' height='600'><filter id='g' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='.55 .7' numOctaves='3' seed='11'/><feColorMatrix values='0 0 0 0 .22 0 0 0 0 .16 0 0 0 0 .14 0 0 0 1.5 -.78'/></filter><filter id='w' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='.006 .009' numOctaves='4' seed='3'/><feColorMatrix values='0 0 0 0 1 0 0 0 0 .97 0 0 0 0 .9 0 0 0 1.4 -.62'/></filter><rect width='900' height='600' filter='url(#g)' opacity='.34'/><rect width='900' height='600' filter='url(#w)' opacity='.42'/></svg>");
/**
 * The edge of a wash: a scene does not end in a ruler's line but where the brush stopped. Returns the paper that covers the border
 * (outer rectangle minus an irregular window) and the darker rim that the water leaves when it dries.
 */
export function washEdge(w: number, h: number, seed = 5): { paper: string; rim: string } {
  const rnd = rng(seed), pts: Pt[] = [], step = Math.max(16, w / 44), side = (n: number, at: (t: number) => Pt, nx: number, ny: number) => { for (let i = 0; i < n; i += 1) { const [x, y] = at((i + 0.5) / n), big = rnd() < 0.2 ? 1 : 0, d = 2 + rnd() * h * 0.009 + big * rnd() * h * 0.012; pts.push([x + nx * d, y + ny * d]); } };
  const a = Math.round(w / step), b = Math.round(h / step); side(a, (t) => [w * t, 0], 0, 1); side(b, (t) => [w, h * t], -1, 0); side(a, (t) => [w * (1 - t), h], 0, -1); side(b, (t) => [0, h * (1 - t)], 1, 0);
  const rim = smooth(pts, true, 0.9); return { paper: `M -3 -3 H ${w + 3} V ${h + 3} H -3 Z ${rim}`, rim };
}
