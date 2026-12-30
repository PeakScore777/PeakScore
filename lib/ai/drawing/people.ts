import { between, clamp, darker, dense, ellipse, lerp, lighter, mix, move, pick, poly, ribbon, smooth, type Pt, type Rng } from "./kit";
import type { Pen } from "./scene";

/**
 * People built from a skeleton: joints first, then cloth over them, then the shadow side and the folds. Every figure has its
 * own pose, build and clothes, so a crowd is made of different persons and not of one stamp repeated.
 * Units of the body: 1 = its height, feet at y = 0, y grows upwards, +x is where the figure faces.
 */
export type Pose = { lean: number; hip: Pt; neck: Pt; kneeA: Pt; footA: Pt; kneeB: Pt; footB: Pt; elbowA: Pt; handA: Pt; elbowB: Pt; handB: Pt; head?: number };
const P = (lean: number, kneeA: Pt, footA: Pt, kneeB: Pt, footB: Pt, elbowA: Pt, handA: Pt, elbowB: Pt, handB: Pt, extra: Partial<Pose> = {}): Pose => ({ lean, hip: [0, 0.52], neck: [lean, 0.84], kneeA, footA, kneeB, footB, elbowA, handA, elbowB, handB, ...extra });
/** A = the arm and leg nearer to the viewer, B = the far ones. */
export const POSES = {
  stand: P(0, [0.05, 0.27], [0.06, 0], [-0.05, 0.27], [-0.07, 0.01], [0.12, 0.66], [0.11, 0.47], [-0.12, 0.66], [-0.12, 0.47]),
  walk: P(0.03, [0.1, 0.28], [0.17, 0.01], [-0.03, 0.27], [-0.19, 0.05], [-0.1, 0.66], [-0.17, 0.5], [0.13, 0.66], [0.21, 0.53]),
  stride: P(0.05, [-0.02, 0.27], [-0.21, 0.05], [0.12, 0.3], [0.19, 0.01], [0.14, 0.67], [0.24, 0.58], [-0.09, 0.66], [-0.16, 0.51]),
  run: P(0.11, [0.17, 0.36], [0.12, 0.11], [-0.03, 0.27], [-0.27, 0.16], [-0.09, 0.68], [0.02, 0.58], [0.21, 0.69], [0.28, 0.82]),
  raise: P(0.02, [0.06, 0.27], [0.09, 0], [-0.05, 0.27], [-0.09, 0.01], [0.15, 0.97], [0.12, 1.16], [-0.12, 0.66], [-0.09, 0.48]),
  both: P(0.01, [0.06, 0.27], [0.1, 0], [-0.05, 0.27], [-0.1, 0.01], [0.16, 0.95], [0.15, 1.12], [-0.15, 0.95], [-0.17, 1.12]),
  point: P(0.03, [0.08, 0.27], [0.12, 0], [-0.04, 0.27], [-0.1, 0.01], [0.16, 0.8], [0.32, 0.86], [-0.11, 0.66], [-0.08, 0.5]),
  shout: P(-0.01, [0.06, 0.27], [0.09, 0], [-0.06, 0.27], [-0.09, 0.01], [0.15, 0.72], [0.1, 0.88], [-0.13, 0.67], [-0.15, 0.49]),
  carry: P(0.04, [0.09, 0.28], [0.15, 0.01], [-0.03, 0.27], [-0.16, 0.04], [0.1, 0.66], [0.2, 0.66], [-0.07, 0.66], [0.14, 0.7]),
  // Seated on something low: the hip comes down and the thighs lie forward.
  sit: P(0.03, [0.19, 0.33], [0.2, 0], [0.16, 0.31], [0.1, 0.01], [0.11, 0.47], [0.21, 0.42], [-0.05, 0.46], [0.17, 0.4], { hip: [0, 0.29], neck: [0.04, 0.62] }),
  doze: P(0.1, [0.18, 0.34], [0.24, 0], [0.15, 0.31], [0.16, 0.01], [0.09, 0.44], [0.17, 0.35], [0.03, 0.43], [0.13, 0.33], { hip: [0, 0.29], neck: [0.09, 0.59] }),
  periscope: P(0.03, [0.07, 0.27], [0.1, 0], [-0.04, 0.27], [-0.1, 0.01], [0.13, 0.68], [0.17, 0.86], [0.1, 0.66], [0.17, 0.78]),
} satisfies Record<string, Pose>;
export type Hat = "fedora" | "straw" | "cap" | "helmet" | "none" | "hair";
export type Outfit = { coat: string; trousers: string; skin: string; hat: Hat; hatColor: string; garment: "suit" | "ruana" | "shirt" | "tunic" | "dress" | "coat"; /** Black mantilla or shawl over head and shoulders. */ shawl?: string };
export type Figure = { at: Pt; h: number; face: 1 | -1; pose: Pose; outfit: Outfit; /** Where he looks: along the picture, to the viewer or away. */ view?: "side" | "front" | "back"; /** 0 far, 1 middle, 2 near */ detail: 0 | 1 | 2; build?: number; ink?: string; haze?: (c: string) => string; prop?: "stick" | "flag" | "banner" | "none"; propColor?: string };

let fine = 5;
const taper = (a: Pt, b: Pt, c: Pt, w0: number, w1: number, w2: number) => ribbon(dense([a, b, c], fine), (t) => (t < 0.5 ? lerp(w0, w1, t * 2) : lerp(w1, w2, t * 2 - 1)));

export function figure(pen: Pen, f: Figure, rnd: Rng) {
  const { h, pose: p, outfit: o } = f, tone = f.haze ?? ((c: string) => c), ink = tone(f.ink ?? "#2b2530"), b = f.build ?? 1, tiny = h < 46, view = f.view ?? "side", w = clamp(h * 0.0062, 0.5, 1.7), all: Pt[] = [];
  // A distant person needs fewer points: the drawing stays light and looks the same at its size.
  fine = h > 90 ? 4 : h > 46 ? 2 : 1;
  if (h < 34) {
    // Far away: four paths, still a person with their own pose, clothes and hat.
    const q = (pts: readonly Pt[]) => poly(pts.map(([x, y]) => [f.at[0] + x * h * f.face, f.at[1] - y * h] as Pt)), n = p.neck, wide = o.garment === "ruana" ? 0.15 : 0.1, limb = (a: Pt, m: Pt, z: Pt, k: number) => q(ribbon([a, m, z], () => k, false));
    pen.fill(limb(p.hip, p.kneeB, p.footB, 0.075) + " " + limb(p.hip, p.kneeA, p.footA, 0.08), tone(o.trousers));
    pen.fill(q([[n[0] - 0.03, n[1]], [n[0] - 0.09, n[1] - 0.04], [p.hip[0] - wide, 0.46], [p.hip[0] + wide, 0.46], [n[0] + 0.09, n[1] - 0.04], [n[0] + 0.03, n[1]]]) + " " + limb([n[0] + 0.07, n[1] - 0.04], p.elbowA, p.handA, 0.055) + " " + limb([n[0] - 0.07, n[1] - 0.04], p.elbowB, p.handB, 0.05), tone(o.coat));
    pen.fill(q(ellipse(n[0] + 0.012, n[1] + 0.07, 0.048, 0.058, 0, 7)), tone(o.skin)); pen.fill(q([[n[0] - 0.075, n[1] + 0.1], [n[0] - 0.04, n[1] + 0.105], [n[0] - 0.03, n[1] + 0.16], [n[0] + 0.05, n[1] + 0.155], [n[0] + 0.06, n[1] + 0.105], [n[0] + 0.095, n[1] + 0.09]]), tone(o.hat === "hair" ? "#2a2024" : o.hatColor));
    return all;
  }
  const T = (pts: readonly Pt[]): Pt[] => { const out = pts.map(([x, y]) => [f.at[0] + x * h * f.face, f.at[1] - y * h] as Pt); all.push(...out); return out; };
  const shape = (pts: readonly Pt[], c: string, round = true, line = w) => { const q = T(pts), d = round && !tiny ? smooth(q, true, 0.9) : poly(q); if (f.detail > 0) pen.line(d, line, tone(darker(c, 0.62))); pen.fill(d, tone(c)); return q; };
  // The side the light comes from: a pale edge that rounds the form.
  const shine = (pts: readonly Pt[], c: string, k = 0.35) => { if (f.detail > 1) pen.fill(smooth(T(pts), true, 0.9), tone(lighter(c, 0.4)), k); };
  const shade = (pts: readonly Pt[], k = 0.2) => { if (f.detail > 0) pen.fill(tiny ? poly(T(pts)) : smooth(T(pts), true, 0.9), tone("#241d2b"), k); };
  const fold = (...pts: Pt[]) => { if (f.detail > 1) pen.line(smooth(T(pts), false), w * 0.7, ink, 0.7); };
  const hip = p.hip, neck = p.neck, base = hip[1], mid = lerp(hip[1], neck[1], 0.33), sh = 0.105 * b, shoulderA: Pt = [neck[0] + sh * 0.62, neck[1] - 0.035], shoulderB: Pt = [neck[0] - sh * 0.62, neck[1] - 0.035], hipA: Pt = [hip[0] + 0.035, hip[1]], hipB: Pt = [hip[0] - 0.035, hip[1]];
  const dark = darker(o.trousers, 0.28), coatDark = darker(o.coat, 0.25);
  const shoe = (foot: Pt, knee: Pt) => { const s: Pt[] = [[foot[0] - 0.026, foot[1] + 0.03], [foot[0] + 0.02, foot[1] + 0.034], [foot[0] + 0.075, foot[1] + 0.012], [foot[0] + 0.072, foot[1] - 0.004], [foot[0] - 0.028, foot[1] - 0.004]]; void knee; shape(s, "#2c2320", true, w * 0.7); };
  const leg = (hp: Pt, knee: Pt, foot: Pt, c: string, near: boolean) => { shoe(foot, knee); const top: Pt = [foot[0], foot[1] + 0.03], r = taper(hp, knee, top, 0.1 * b, 0.076 * b, 0.056 * b); shape(r, c); if (near) { shade(taper([hp[0] - 0.026, hp[1]], [knee[0] - 0.02, knee[1]], [top[0] - 0.016, top[1]], 0.045 * b, 0.032 * b, 0.02 * b), 0.2); fold([knee[0] - 0.03, knee[1] + 0.012], [knee[0] + 0.022, knee[1] - 0.006]); fold([foot[0] - 0.02, foot[1] + 0.06], [foot[0] + 0.022, foot[1] + 0.05]); if (o.garment === "tunic") for (const k of [0.3, 0.5, 0.7]) fold([lerp(top[0], knee[0], k) - 0.028, lerp(top[1], knee[1], k) + 0.008], [lerp(top[0], knee[0], k) + 0.028, lerp(top[1], knee[1], k) - 0.01]); } };
  const arm = (s: Pt, e: Pt, q: Pt, c: string) => { shape(ellipse(q[0], q[1], 0.021, 0.024, 0, 8), o.skin, true, w * 0.7); const cuff: Pt = [lerp(e[0], q[0], 0.88), lerp(e[1], q[1], 0.88)]; shape(taper(s, e, cuff, 0.068 * b, 0.056 * b, 0.044 * b), c); fold([e[0] - 0.018, e[1] + 0.006], [e[0] + 0.018, e[1] - 0.006]); };
  const coatLong = o.garment === "coat", long = o.garment === "dress" || coatLong, poncho = o.garment === "ruana";
  if (!poncho || p.handB[1] > mid - 0.02) arm(shoulderB, p.elbowB, p.handB, coatDark);
  leg(hipB, p.kneeB, p.footB, long && !coatLong ? o.skin : dark, false); leg(hipA, p.kneeA, p.footA, long && !coatLong ? o.skin : o.trousers, true);
  // ── torso ──
  if (poncho) {
    const cape: Pt[] = [[neck[0] - 0.035, neck[1] + 0.012], [neck[0] - 0.1 * b, neck[1] - 0.05], [lerp(neck[0], hip[0], 0.6) - 0.165 * b, mid], [hip[0] - 0.15 * b, base - 0.045], [hip[0] - 0.05, base - 0.065], [hip[0] + 0.06, base - 0.058], [hip[0] + 0.155 * b, base - 0.035], [lerp(neck[0], hip[0], 0.6) + 0.165 * b, mid + 0.005], [neck[0] + 0.1 * b, neck[1] - 0.05], [neck[0] + 0.035, neck[1] + 0.012]];
    shape(cape, o.coat); shade([[neck[0] - 0.05, neck[1] - 0.03], cape[1], cape[2], cape[3], [hip[0] - 0.05, base - 0.06], [hip[0] - 0.045, mid]], 0.2);
    if (f.detail > 0) for (const k of [0.09, 0.125]) pen.line(smooth(T([[hip[0] - 0.15 * b, base - 0.045 + k], [hip[0], base - 0.065 + k], [hip[0] + 0.155 * b, base - 0.035 + k]]), false), w * 1.4, tone(lighter(o.coat, 0.55)), 0.8);
    fold([neck[0] + 0.03, neck[1] - 0.06], [hip[0] + 0.05, mid - 0.02], [hip[0] + 0.07, base - 0.03]); fold([neck[0] - 0.02, neck[1] - 0.07], [hip[0] - 0.03, mid]);
  } else {
    const hem = long ? base - 0.25 : o.garment === "shirt" ? base - 0.02 : base - 0.075, flare = long ? 0.13 : 0.098 * b;
    const jacket: Pt[] = [[neck[0] - 0.034, neck[1] + 0.008], [neck[0] - sh, neck[1] - 0.026], [neck[0] - sh * 0.96, neck[1] - 0.1], [lerp(neck[0], hip[0], 0.7) - 0.073 * b, mid], [hip[0] - flare, hem + 0.012], [hip[0], hem - 0.008], [hip[0] + flare, hem + 0.006], [lerp(neck[0], hip[0], 0.7) + 0.075 * b, mid], [neck[0] + sh * 0.98, neck[1] - 0.1], [neck[0] + sh, neck[1] - 0.026], [neck[0] + 0.034, neck[1] + 0.008]];
    shape(jacket, o.coat); shade([jacket[1], jacket[2], jacket[3], jacket[4], [hip[0] - 0.035, hem + 0.004], [hip[0] - 0.02, mid + 0.015], [neck[0] - 0.05, neck[1] - 0.06]], 0.22);
    shine([[neck[0] + sh * 0.72, neck[1] - 0.034], [neck[0] + sh * 0.98, neck[1] - 0.034], [neck[0] + sh * 0.93, neck[1] - 0.11], [lerp(neck[0], hip[0], 0.7) + 0.066 * b, mid], [hip[0] + flare * 0.92, hem + 0.02], [hip[0] + flare * 0.7, hem + 0.02], [lerp(neck[0], hip[0], 0.7) + 0.045 * b, mid]], o.coat);
    if (view === "back") { fold([neck[0], neck[1] - 0.03], [lerp(neck[0], hip[0], 0.5), mid + 0.06], [hip[0], hem + 0.01]); fold([hip[0] - 0.05, base + 0.05], [hip[0] + 0.05, base + 0.055]); }
    if (o.garment === "coat" && f.detail > 1) { fold([neck[0] + 0.02, neck[1] - 0.02], [hip[0] + 0.03, mid], [hip[0] + 0.03, hem + 0.02]); pen.line(poly(T([[hip[0] - 0.074, mid - 0.015], [hip[0] + 0.076, mid - 0.012]]), false), w * 3, tone(darker(o.coat, 0.3))); }
    if (o.garment === "suit" && f.detail > 1 && view === "front") { pen.fill(poly(T([[neck[0] - 0.034, neck[1]], [neck[0] + 0.034, neck[1]], [neck[0] + 0.004, neck[1] - 0.15]])), tone("#f2ede2")); pen.line(poly(T([[neck[0], neck[1] - 0.012], [neck[0] + 0.003, neck[1] - 0.13]]), false), w * 2, tone("#7a2b2b")); fold([neck[0] - 0.036, neck[1]], [neck[0] + 0.003, neck[1] - 0.15], [hip[0] + 0.004, hem + 0.01]); fold([neck[0] + 0.036, neck[1]], [neck[0] + 0.003, neck[1] - 0.15]); }
    if (o.garment === "suit" && f.detail > 1 && view === "side") { pen.fill(poly(T([[neck[0] + 0.012, neck[1]], [neck[0] + 0.052, neck[1] - 0.005], [neck[0] + 0.048, neck[1] - 0.13]])), tone("#f2ede2")); pen.line(poly(T([[neck[0] + 0.036, neck[1] - 0.012], [neck[0] + 0.045, neck[1] - 0.11]]), false), w * 1.5, tone("#7a2b2b")); fold([neck[0] + 0.048, neck[1] - 0.13], [hip[0] + 0.05, mid - 0.02], [hip[0] + 0.045, hem]); }
    if (o.garment === "tunic") {
      const y = mid - 0.02, cx = lerp(neck[0], hip[0], 0.75), web = "#b5a77c", strap = (pts: Pt[], k: number) => { pen.line(smooth(T(pts), false), w * (k + 1.2), tone(darker(web, 0.6))).line(smooth(T(pts), false), w * k, tone(web)); };
      if (f.detail > 0) strap([[cx - 0.076 * b, y], [cx, y - 0.008], [cx + 0.078 * b, y + 0.002]], 3);
      if (f.detail > 1) {
        // 1908-pattern webbing: braces, cartridge carriers, haversack; collar, pocket and buttons of the service dress.
        strap([[neck[0] + 0.062, neck[1] - 0.026], [cx + 0.05, mid + 0.05], [cx + 0.052, y]], 2); if (view !== "side") strap([[neck[0] - 0.062, neck[1] - 0.026], [cx - 0.05, mid + 0.05], [cx - 0.052, y]], 2);
        const box = (x: number, yy: number, ww: number, hh: number, c: string) => { const q: Pt[] = [[x, yy], [x + ww, yy], [x + ww, yy + hh], [x, yy + hh]]; shape(q, c, false, w * 0.7); fold([x, yy + hh * 0.6], [x + ww, yy + hh * 0.6]); };
        if (view !== "back") { box(cx + 0.022, y + 0.004, 0.026, 0.036, web); box(cx + 0.05, y + 0.004, 0.024, 0.036, web); box(neck[0] + 0.02, neck[1] - 0.105, 0.04, 0.036, darker(o.coat, 0.06)); pen.fill(T([[neck[0] + 0.005, neck[1] - 0.04], [neck[0] + 0.006, neck[1] - 0.08], [neck[0] + 0.008, neck[1] - 0.12]]).map(([x, yy]) => poly(ellipse(x, yy, Math.max(0.8, h * 0.004), Math.max(0.8, h * 0.004), 0, 6))).join(" "), tone("#c9a552")); }
        box(cx - 0.092 * b, base - 0.03, 0.06, 0.066, darker(web, 0.12)); fold([neck[0] - 0.02, neck[1] + 0.004], [neck[0] + 0.03, neck[1] - 0.004]);
      }
    }
    fold([lerp(neck[0], hip[0], 0.6) - 0.03, mid + 0.035], [lerp(neck[0], hip[0], 0.6) + 0.04, mid + 0.02]); fold([hip[0] + 0.03, base + 0.04], [hip[0] + 0.07, base + 0.02]);
  }
  // ── head ──
  const hx = neck[0] + 0.012, hy = neck[1] + 0.074; shape([[neck[0] - 0.024, neck[1] - 0.012], [neck[0] + 0.024, neck[1] - 0.012], [neck[0] + 0.026, neck[1] + 0.03], [neck[0] - 0.022, neck[1] + 0.03]], darker(o.skin, 0.12), false, w * 0.7);
  shape([[hx - 0.045, hy + 0.012], [hx - 0.03, hy + 0.055], [hx + 0.012, hy + 0.066], [hx + 0.045, hy + 0.04], [hx + 0.048, hy + 0.008], [hx + 0.058, hy - 0.008], [hx + 0.044, hy - 0.022], [hx + 0.034, hy - 0.05], [hx + 0.004, hy - 0.056], [hx - 0.026, hy - 0.03]], o.skin, true, w * 0.8);
  const hairC = o.shawl ? o.shawl : pick(rnd, ["#2a2024", "#33261f", "#4a3a30", "#2a2024", "#6b625c"]);
  if (view === "back") { if (f.detail > 0) pen.fill(smooth(T([[hx - 0.05, hy - 0.005], [hx - 0.042, hy + 0.05], [hx, hy + 0.068], [hx + 0.046, hy + 0.048], [hx + 0.053, hy - 0.004], [hx + 0.034, hy - 0.034], [hx - 0.03, hy - 0.034]]), true, 0.9), tone(hairC)); }
  else if (view === "front") {
    shape(ellipse(hx, hy, 0.046, 0.062, 0, 12), o.skin, true, w * 0.8); pen.fill(smooth(T([[hx - 0.048, hy + 0.004], [hx - 0.044, hy + 0.05], [hx, hy + 0.068], [hx + 0.044, hy + 0.05], [hx + 0.048, hy + 0.004], [hx + 0.036, hy + 0.03], [hx, hy + 0.04], [hx - 0.036, hy + 0.03]]), true, 0.9), tone(hairC));
    if (f.detail > 1) { pen.fill(T([[hx - 0.018, hy + 0.006], [hx + 0.018, hy + 0.006]]).map(([x, y]) => poly(ellipse(x, y, h * 0.0052, h * 0.0044, 0, 6))).join(" "), tone("#2a2024")); fold([hx - 0.027, hy + 0.02], [hx - 0.01, hy + 0.022]); fold([hx + 0.01, hy + 0.022], [hx + 0.027, hy + 0.02]); fold([hx + 0.003, hy + 0.004], [hx + 0.007, hy - 0.016], [hx - 0.001, hy - 0.018]); fold([hx - 0.013, hy - 0.034], [hx + 0.013, hy - 0.034]); shade([[hx - 0.046, hy + 0.01], [hx - 0.022, hy + 0.012], [hx - 0.018, hy - 0.05], [hx - 0.036, hy - 0.036]], 0.18); }
  } else {
    if (f.detail > 0) pen.fill(smooth(T([o.hat === "none" || o.hat === "hair" ? [hx + 0.043, hy + 0.034] : [hx + 0.022, hy + 0.05], o.hat === "none" || o.hat === "hair" ? [hx + 0.018, hy + 0.069] : [hx - 0.006, hy + 0.067], [hx - 0.042, hy + 0.05], [hx - 0.052, hy + 0.004], [hx - 0.036, hy - 0.034], [hx - 0.022, hy - 0.026], [hx - 0.018, hy + 0.012], [hx - 0.004, hy + 0.032]]), true, 0.9), tone(hairC));
    if (f.detail > 1) { pen.fill(poly(T(ellipse(hx - 0.012, hy + 0.0, 0.008, 0.013, 0, 7))), tone(darker(o.skin, 0.18))); pen.fill(poly(T(ellipse(hx + 0.03, hy + 0.012, 0.0055, 0.005, 0, 6))), tone("#2a2024")); fold([hx + 0.018, hy + 0.024], [hx + 0.038, hy + 0.024]); fold([hx + 0.028, hy - 0.028], [hx + 0.043, hy - 0.027]); shade([[hx - 0.03, hy - 0.02], [hx + 0.0, hy - 0.008], [hx + 0.006, hy - 0.052], [hx - 0.02, hy - 0.036]], 0.2); }
  }
  if (o.shawl) shape([[hx + 0.03, hy + 0.05], [hx - 0.005, hy + 0.075], [hx - 0.05, hy + 0.052], [hx - 0.062, hy - 0.02], [neck[0] - 0.12 * b, neck[1] - 0.08], [neck[0] - 0.11 * b, mid - 0.02], [neck[0] + 0.02, mid - 0.06], [neck[0] + 0.1 * b, neck[1] - 0.09], [neck[0] + 0.05, neck[1] + 0.0], [hx - 0.012, hy - 0.03], [hx - 0.008, hy + 0.03]], o.shawl);
  const tilt = 6; const hat = (pts: Pt[], c: string) => shape(move(pts, hx, hy + 0.04, 1, -tilt), c, true, w * 0.85);
  if (o.hat === "fedora" || o.hat === "straw") { hat([[-0.046, 0], [-0.045, 0.05], [-0.02, 0.066], [0.006, 0.055], [0.034, 0.064], [0.048, 0.03], [0.049, 0]], o.hatColor); if (f.detail > 0) pen.line(smooth(T(move([[-0.047, 0.012], [0, 0.006], [0.049, 0.012]], hx, hy + 0.04, 1, -tilt)), false), w * 2, tone(darker(o.hatColor, 0.6))); hat(ellipse(0.004, 0, o.hat === "straw" ? 0.098 : 0.084, 0.017, 0, 14), darker(o.hatColor, 0.08)); }
  if (o.hat === "cap") hat([[-0.052, 0.002], [-0.05, 0.03], [-0.01, 0.048], [0.04, 0.034], [0.056, 0.008], [0.082, -0.002], [0.05, -0.006]], o.hatColor);
  if (o.hat === "helmet") { hat([[-0.054, 0], [-0.045, 0.034], [0, 0.052], [0.045, 0.034], [0.056, 0]], o.hatColor); hat(ellipse(0.002, 0, 0.098, 0.014, 0, 14), darker(o.hatColor, 0.12)); shine(move([[-0.02, 0.012], [-0.012, 0.038], [0.014, 0.043], [0.022, 0.034], [0.0, 0.03]], hx, hy + 0.04, 1, -tilt), o.hatColor, 0.5); fold([hx - 0.03, hy + 0.03], [hx - 0.012, hy - 0.045], [hx + 0.02, hy - 0.052]); }
  // ── near arm and what it holds ──
  if (f.prop && f.prop !== "none") {
    const q = p.handA, up = q[1] > 0.7, a: Pt = up ? [q[0] - 0.05, q[1] - 0.22] : [q[0] - 0.02, q[1] + 0.12], z: Pt = up ? [q[0] + 0.07, q[1] + 0.5] : [q[0] + 0.1, q[1] - 0.36];
    pen.line(poly(T([a, z]), false), w * 2.2, ink).line(poly(T([a, z]), false), w * 1.1, tone("#8a5c33"));
    if (f.prop === "flag") { const c = f.propColor ?? "#a8322a", r = between(rnd, -0.02, 0.03); shape([[z[0], z[1]], [z[0] + 0.12, z[1] + 0.03 + r], [z[0] + 0.24, z[1] - 0.01], [z[0] + 0.35, z[1] + 0.03], [z[0] + 0.33, z[1] - 0.17], [z[0] + 0.21, z[1] - 0.21 + r], [z[0] + 0.1, z[1] - 0.17], [z[0] - 0.03, z[1] - 0.2]], c); fold([z[0] + 0.12, z[1] + 0.02], [z[0] + 0.1, z[1] - 0.16]); }
  }
  if (!poncho || p.handA[1] > mid - 0.02) arm(shoulderA, p.elbowA, p.handA, o.coat);
  return all;
}
const SUITS = ["#4a4450", "#5a4c42", "#3c4654", "#6d5a48", "#2f2f38", "#7a6a58", "#54493f"], RUANAS = ["#8a4a34", "#6e5a46", "#4e5a5c", "#a0764a", "#5d3b3a"], SKINS = ["#c98f66", "#b87b54", "#d6a37c", "#a86c48"], PANTS = ["#4d4640", "#3a3a44", "#66594b", "#2e2b30", "#75664f"];
/** A person of Bogotá in 1948, never the same twice. */
export function bogotano(rnd: Rng): Outfit {
  const k = rnd(), garment = k < 0.4 ? "suit" : k < 0.52 ? "coat" : k < 0.7 ? "ruana" : k < 0.82 ? "shirt" : "dress", shawl = garment === "dress" && rnd() < 0.5 ? pick(rnd, ["#29242b", "#3d3036", "#4a3f46"]) : undefined;
  const hat: Hat = garment === "dress" ? "hair" : rnd() < 0.66 ? (garment === "ruana" && rnd() < 0.6 ? "straw" : "fedora") : rnd() < 0.4 ? "cap" : "hair";
  return { garment, ...(shawl ? { shawl } : {}), coat: garment === "ruana" ? pick(rnd, RUANAS) : garment === "shirt" ? "#e4dac6" : garment === "dress" ? pick(rnd, ["#7d5a66", "#58627a", "#8c7a5c", "#6a4a44", "#9a8a78"]) : garment === "coat" ? pick(rnd, ["#4b4640", "#5d5346", "#3b3e48", "#6e6355"]) : pick(rnd, SUITS), trousers: pick(rnd, PANTS), skin: pick(rnd, SKINS), hat, hatColor: hat === "straw" ? "#dcc592" : mix(pick(rnd, SUITS), "#8d7a62", 0.35) };
}
/** Small differences of posture on top of a pose. */
export function vary(pose: Pose, rnd: Rng, amount = 0.025): Pose { const j = (p: Pt, k = 1): Pt => [p[0] + between(rnd, -amount, amount) * k, p[1] + between(rnd, -amount, amount) * k]; return { ...pose, neck: j(pose.neck, 0.4), kneeA: j(pose.kneeA, 0.6), kneeB: j(pose.kneeB, 0.6), elbowA: j(pose.elbowA), elbowB: j(pose.elbowB), handA: j(pose.handA, 1.4), handB: j(pose.handB, 1.4) }; }
