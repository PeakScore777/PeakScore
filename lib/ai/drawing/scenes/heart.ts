import { brush, dab, disc } from "../atmosphere";
import { between, clamp, darker, dense, ellipse, lerp, lighter, poly, ribbon, rng, smooth, type Pt } from "../kit";
import { SceneBuilder, type DrawScene, type Pen } from "../scene";

/**
 * The human heart cut open from the front: the patient's right is on the left of the drawing, as in every anatomy plate. Blue is
 * blood with little oxygen and red with much; the colours are a convention, not what is seen. The wall of the left ventricle is about
 * three times thicker than that of the right one, and that is drawn because it is what explains what each one does.
 */
export const HEART_LAYERS = [
  { title: "Vasos que llegan por detrás", parts: ["vena-cava", "venas-pulmonares"] }, { title: "La pared muscular", parts: ["miocardio", "tabique"] }, { title: "El lado derecho", parts: ["auricula-derecha", "ventriculo-derecho"] },
  { title: "El lado izquierdo", parts: ["auricula-izquierda", "ventriculo-izquierdo"] }, { title: "Las grandes arterias", parts: ["aorta", "arteria-pulmonar"] }, { title: "Las válvulas", parts: ["valvulas"] }, { title: "El recorrido de la sangre", parts: ["recorrido"] },
];
const INK = "#33141a", BLUE = "#5a78b8", RED = "#c93c36";
export function heart(): DrawScene {
  const s = new SceneBuilder({ id: "heart", concept: "El corazón en corte", family: "cientifica", w: 1000, h: 880, layers: HEART_LAYERS }), rnd = rng(72);
  brush(s, "sombra", "#3a0f16", 0.2); brush(s, "luz", "#ffd9c4", 0.2); brush(s, "grasa", "#f3cf7a", 0.45); brush(s, "hondo", "#1d1030", 0.25);
  s.radial("carne", [[0, "#e58773"], [0.45, "#c9534a"], [0.8, "#9b3036"], [1, "#6f1d28"]], [0.34, 0.26, 0.86]); s.radial("azul", [[0, "#3c4f8c"], [0.6, "#5671b4"], [1, "#8ea5d6"]], [0.55, 0.6, 0.62]); s.radial("rojo", [[0, "#8c1c22"], [0.6, "#b93330"], [1, "#df7763"]], [0.55, 0.6, 0.62]);
  /** A vessel: its wall, its colour, the light along it and, where it was cut, the hole. */
  const tube = (pen: Pen, path: Pt[], w: (t: number) => number, c: string, cut?: "start" | "end" | "both") => {
    const d = dense(path, 9), body = smooth(ribbon(d, w, false), true, 0.6); pen.line(body, 7, INK).fill(body, c);
    pen.within(body, () => { /* The light comes from the upper left: each strip moves along the normal as much as that side faces it, without jumps. */ const off = (k: number, f: number, col: string, o: number) => pen.fill(smooth(ribbon(d.map(([x, y], i): Pt => { const a = d[Math.max(0, i - 1)], b = d[Math.min(d.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l, q = w(i / (d.length - 1)) * k * clamp((nx * 0.75 + ny * 0.66) * 1.5, -1, 1); return [x - nx * q, y - ny * q]; }), (t) => w(t) * f, false), true, 0.6), col, o); off(0.36, 0.42, darker(c, 0.5), 0.42); off(-0.24, 0.24, lighter(c, 0.62), 0.55); off(-0.3, 0.07, "#fff4ee", 0.7); });
    for (const e of cut === "both" ? [0, 1] : cut === "start" ? [0] : cut === "end" ? [1] : []) { const p = d[e ? d.length - 1 : 0], q = d[e ? d.length - 3 : 2], ang = Math.atan2(p[1] - q[1], p[0] - q[0]) * 180 / Math.PI, r = w(e) / 2, o = ellipse(p[0], p[1], r * 0.34, r * 1.02, ang, 20), i = ellipse(p[0], p[1], r * 0.23, r * 0.76, ang, 18); pen.line(smooth(o), 5, INK).fill(smooth(o), lighter(c, 0.44)).fill(smooth(i), darker(c, 0.6)); }
  };
  // ── behind ──
  s.add("cava-inferior", "vena-cava", 0, (pen) => { tube(pen, [[338, 560], [322, 660], [306, 760], [300, 838]], (t) => lerp(78, 70, t), BLUE, "end"); });
  s.add("arteria-pulmonar-derecha", "arteria-pulmonar", 4, (pen) => { tube(pen, [[600, 292], [500, 278], [380, 262], [222, 268]], (t) => lerp(58, 48, t), BLUE, "end"); });
  s.add("aorta-descendente", "aorta", 4, (pen) => { tube(pen, [[690, 230], [708, 320], [710, 410]], () => 64, darker(RED, 0.14)); });
  s.add("cava-superior", "vena-cava", 0, (pen) => { tube(pen, [[332, 70], [336, 170], [344, 270], [356, 390]], (t) => lerp(70, 84, t), BLUE, "start"); });
  s.add("venas-derechas", "venas-pulmonares", 0, (pen) => { tube(pen, [[128, 398], [210, 408], [300, 424]], () => 44, RED, "start"); tube(pen, [[124, 486], [210, 480], [300, 470]], () => 42, RED, "start"); });
  s.add("venas-izquierdas", "venas-pulmonares", 0, (pen) => { tube(pen, [[892, 366], [810, 388], [716, 420]], () => 46, RED, "start"); tube(pen, [[900, 470], [812, 464], [716, 450]], () => 44, RED, "start"); });
  // ── the muscle ──
  const wall: Pt[] = [[332, 352], [276, 398], [250, 470], [262, 556], [312, 640], [396, 724], [500, 798], [604, 838], [662, 828], [728, 752], [782, 648], [796, 548], [772, 446], [716, 372], [626, 338], [500, 330], [410, 334]];
  s.add("pared", "miocardio", 1, (pen) => {
    pen.hull(wall); dab(pen, "sombra", 540, 846, 260, 26, 0.5); const d = smooth(wall); pen.line(d, 9, INK).fill(d, "#b8453f", 1, "carne");
    pen.within(d, () => { // Fibres that wind around the ventricles, fat in the groove, wet light.
      for (let i = 0; i < 120; i += 1) { const a = between(rnd, 0, 1), y = lerp(560, 836, a), x = between(rnd, 300, 790); pen.fill(smooth(ribbon(dense([[x, y], [x + 34, y - 22 - a * 14], [x + 70, y - 58 - a * 16]], 4), (t) => 3.4 * Math.sin(Math.PI * clamp(t, 0, 1)))), i % 3 ? "#7a1f27" : "#f0a08a", 0.34); }
      for (let i = 0; i < 26; i += 1) { const t = i / 25; dab(pen, "grasa", lerp(300, 770, t) + between(rnd, -12, 12), 352 + Math.sin(t * Math.PI) * -12 + between(rnd, -10, 16), between(rnd, 15, 30), between(rnd, 9, 17), 0.85); }
      dab(pen, "luz", 330, 470, 60, 120, 0.5); dab(pen, "luz", 420, 700, 90, 34, 0.35); dab(pen, "sombra", 760, 640, 80, 190, 0.7); dab(pen, "sombra", 640, 826, 150, 50, 0.6); });
  }, { weight: 90 });
  s.add("coronaria", "miocardio", 1, (pen) => { const v = (pts: Pt[], w: number, c: string) => { const d = smooth(ribbon(dense(pts, 7), (t) => w * (1 - t * 0.72))); pen.line(d, 2.4, INK).fill(d, c); }; v([[748, 430], [772, 520], [764, 620], [716, 720]], 9, "#d9584a"); v([[770, 540], [738, 590], [742, 650]], 6, "#d9584a"); v([[276, 520], [300, 610], [372, 688], [452, 744]], 9, "#d9584a"); v([[284, 548], [318, 640], [400, 716]], 6, BLUE); });
  /** A chamber is a hollow: darker at the bottom, with the edge of the cut lit and the muscular ridges inside. */
  const cavity = (id: string, part: string, layer: number, pts: Pt[], g: string, base: string, ridges: number) => s.add(id, part, layer, (pen) => { const d = smooth(pts), xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), b = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; pen.hull(pts).line(d, 17, "#f0b5a1").line(d, 7, INK).fill(d, base, 1, g); pen.within(d, () => { dab(pen, "hondo", (b[0] + b[2]) / 2 + 10, b[1] + 16, (b[2] - b[0]) * 0.62, (b[3] - b[1]) * 0.3, 0.6); for (let i = 0; i < ridges; i += 1) { const x = between(rnd, b[0], b[2]), y = between(rnd, lerp(b[1], b[3], 0.42), b[3]); pen.fill(smooth(ribbon(dense([[x, y], [x + between(rnd, -10, 18), y + 24], [x + between(rnd, -14, 26), y + 54]], 4), (t) => 8 * Math.sin(Math.PI * clamp(t, 0, 1)))), lighter(base, 0.34), 0.5); } pen.line(d, 9, "#ffffff", 0.16); }); }, { inside: "pared", weight: 34 });
  s.add("aorta", "aorta", 4, (pen) => {
    for (const [x, y, tx] of [[494, 152, 462], [552, 126, 546], [606, 142, 626]] as const) tube(pen, [[tx, 34], [lerp(tx, x, 0.5), 84], [x, y + 22]], () => 34, RED, "start");
    tube(pen, [[636, 566], [596, 474], [532, 408], [476, 340], [454, 262], [478, 182], [548, 142], [628, 158], [676, 212], [692, 278]], (t) => lerp(70, 64, t), RED); });
  cavity("auricula-derecha", "auricula-derecha", 2, [[322, 396], [296, 440], [294, 500], [322, 548], [372, 560], [424, 548], [444, 500], [436, 440], [404, 398], [360, 384]], "azul", BLUE, 4);
  cavity("ventriculo-derecho", "ventriculo-derecho", 2, [[372, 574], [392, 630], [446, 690], [516, 742], [566, 764], [560, 706], [542, 636], [534, 566], [546, 490], [560, 424], [528, 404], [490, 418], [478, 490], [452, 552], [410, 568]], "azul", BLUE, 14);
  cavity("auricula-izquierda", "auricula-izquierda", 3, [[626, 402], [604, 434], [612, 474], [652, 492], [704, 488], [734, 456], [730, 412], [692, 390]], "rojo", RED, 3);
  cavity("ventriculo-izquierdo", "ventriculo-izquierdo", 3, [[618, 512], [600, 566], [604, 646], [624, 716], [646, 752], [672, 716], [700, 640], [708, 566], [698, 510], [658, 502]], "rojo", RED, 10);
  s.add("tabique", "tabique", 3, (pen) => { const p: Pt[] = [[570, 520], [566, 600], [580, 690], [606, 770]], d = smooth(ribbon(dense(p, 6), () => 12)); pen.hull([[552, 510], [592, 510], [596, 620], [612, 700], [622, 780], [596, 782], [566, 690], [552, 600]]).fill(d, "#f0a08a", 0.55); });
  s.add("arteria-pulmonar", "arteria-pulmonar", 4, (pen) => { tube(pen, [[522, 436], [534, 374], [566, 318], [630, 280], [730, 266], [854, 288]], (t) => lerp(76, 46, t), BLUE, "end"); });
  // ── valves: cream leaflets, their cords and the papillary muscles that hold them ──
  s.add("valvulas-auriculoventriculares", "valvulas", 5, (pen) => {
    const leaf = (pts: Pt[]) => { const d = smooth(pts); pen.line(d, 5, INK).fill(d, "#f7e6c4").fill(smooth(pts.map(([x, y], i): Pt => [x + 2, y + (i % 2 ? 2 : 4)])), "#d8b684", 0.35); }, cord = (a: Pt, b: Pt) => pen.line(smooth([a, [(a[0] + b[0]) / 2 + 3, (a[1] + b[1]) / 2], b], false), 2.6, "#fbeccb"), muscle = (x: number, y: number, h: number, lean: number) => { const d = smooth([[x - 13, y + h], [x - 9, y + h * 0.4], [x - 4 + lean, y], [x + 6 + lean, y + 2], [x + 12, y + h * 0.42], [x + 15, y + h]]); pen.line(d, 5, INK).fill(d, "#c8574c").fill(disc(x - 3, y + h * 0.5, 4, h * 0.34), "#f0a08a", 0.7); };
    muscle(452, 648, 56, 0); muscle(508, 672, 60, 2); muscle(622, 640, 62, 0); muscle(676, 622, 66, 2); for (const x of [398, 410, 420]) cord([x, 604], [452, 650]); for (const x of [436, 446]) cord([x, 600], [508, 674]); for (const x of [634, 640]) cord([x, 556], [622, 642]); for (const x of [672, 680]) cord([x, 556], [678, 624]);
    leaf([[372, 556], [394, 566], [416, 588], [418, 612], [400, 604], [380, 580]]); leaf([[452, 548], [444, 568], [430, 588], [430, 612], [446, 602], [460, 576]]); leaf([[616, 498], [634, 510], [646, 534], [646, 562], [630, 550], [616, 522]]); leaf([[702, 496], [688, 510], [670, 534], [668, 562], [684, 550], [702, 522]]); });
  s.add("valvulas-semilunares", "valvulas", 5, (pen) => { const cup = (x: number, y: number, w: number, a: number) => { const c = Math.cos(a), q = Math.sin(a), T = (u: number, v: number): Pt => [x + u * c - v * q, y + u * q + v * c]; for (const k of [-1, 1]) { const d = smooth([T(w * k, -8), T(w * 0.72 * k, 9), T(w * 0.26 * k, 13), T(w * 0.03 * k, -1), T(w * 0.36 * k, -5)]); pen.line(d, 5, INK).fill(d, "#f7e6c4"); } }; cup(524, 410, 33, 0.14); cup(600, 486, 30, -0.62); });
  // ── the way of the blood ──
  s.add("recorrido", "recorrido", 6, (pen) => { const arrow = (pts: Pt[], c: string) => { const d = dense(pts, 8), e = d[d.length - 1], p = d[d.length - 5], l = Math.hypot(e[0] - p[0], e[1] - p[1]) || 1, u: Pt = [(e[0] - p[0]) / l, (e[1] - p[1]) / l], head = poly([[e[0] + u[0] * 17, e[1] + u[1] * 17], [e[0] - u[1] * 13, e[1] + u[0] * 13], [e[0] + u[1] * 13, e[1] - u[0] * 13]]); pen.line(smooth(d, false, 0.8), 13, "#ffffff", 0.95).line(head, 6, "#ffffff").line(smooth(d, false, 0.8), 7, c).fill(head, c); };
    arrow([[336, 120], [340, 220], [352, 330], [364, 430]], "#1f3f8f"); arrow([[312, 790], [324, 690], [338, 590], [350, 520]], "#1f3f8f"); arrow([[392, 500], [422, 570], [436, 640]], "#1f3f8f"); arrow([[528, 690], [508, 600], [510, 500], [530, 388]], "#1f3f8f"); arrow([[414, 266], [340, 262], [264, 266]], "#1f3f8f"); arrow([[590, 300], [690, 268], [806, 280]], "#1f3f8f");
    arrow([[868, 376], [780, 398], [696, 428]], "#a3151b"); arrow([[660, 452], [658, 520], [654, 610]], "#a3151b"); arrow([[634, 700], [620, 610], [600, 520]], "#a3151b"); arrow([[486, 356], [462, 310], [456, 254]], "#a3151b"); arrow([[494, 172], [552, 142], [630, 162]], "#a3151b"); });
  return s.done();
}
export const HEART_LABELS = [
  { part: "vena-cava", text: "Venas cavas", long: "Venas cavas: traen del cuerpo sangre con poco oxígeno", anchor: [322, 170], side: "left" }, { part: "auricula-derecha", text: "Aurícula derecha", long: "Aurícula derecha: recibe la sangre del cuerpo", anchor: [306, 470], side: "left" }, { part: "ventriculo-derecho", text: "Ventrículo derecho", long: "Ventrículo derecho: la empuja hacia los pulmones, que están cerca", anchor: [400, 634], side: "left" }, { part: "arteria-pulmonar", text: "Arteria pulmonar", long: "Arteria pulmonar: lleva a los pulmones sangre con poco oxígeno", anchor: [262, 256], side: "left" },
  { part: "aorta", text: "Aorta", long: "Aorta: reparte por el cuerpo sangre con mucho oxígeno", anchor: [672, 204], side: "right" }, { part: "venas-pulmonares", text: "Venas pulmonares", long: "Venas pulmonares: traen de los pulmones sangre con mucho oxígeno", anchor: [850, 470], side: "right" }, { part: "auricula-izquierda", text: "Aurícula izquierda", long: "Aurícula izquierda: recibe la sangre de los pulmones", anchor: [722, 430], side: "right" }, { part: "ventriculo-izquierdo", text: "Ventrículo izquierdo", long: "Ventrículo izquierdo: la empuja a todo el cuerpo", anchor: [696, 600], side: "right" }, { part: "miocardio", text: "Miocardio", long: "Miocardio: músculo; más grueso en el lado izquierdo, porque empuja más lejos", anchor: [754, 670], side: "right" }, { part: "valvulas", text: "Válvulas", long: "Válvulas: impiden que la sangre se devuelva", anchor: [402, 592], side: "left" },
] as const;
