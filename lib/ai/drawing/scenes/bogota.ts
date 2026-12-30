import { Batch, air, balustrade, column, cornice, door, masonry, stone, wall, window } from "../architecture";
import { brush, clouds, dab, disc, fire, mottle, smoke, smokeInks } from "../atmosphere";
import { between, camera, clamp, darker, dense, ellipse, lerp, lighter, mix, move, organic, pick, poly, rng, smooth, type Pt } from "../kit";
import { POSES, bogotano, figure, vary, type Pose } from "../people";
import { SceneBuilder, type DrawScene } from "../scene";
import { streetcar } from "./streetcar";

/**
 * Bogotá, 9 April 1948, seen from a balcony at the north-west corner of the Plaza de Bolívar, looking south-east.
 * x = east, y = up, z = north, in metres. The cathedral closes the east side, the Capitolio the south side and the eastern hills
 * the horizon, as in the city; the exact place of the streetcar, the fires and the people is the illustrator's.
 */
const W = 1500, H = 900;
const cam = camera([-42, 8, 53], [30, 9.4, -23], 800, [800, 420]), at3 = (x: number, y: number, z: number) => cam.p([x, y, z]);
export const BOGOTA_LAYERS = [
  { title: "Bogotá y los cerros", parts: ["cielo", "cerros", "ciudad"] }, { title: "La Plaza de Bolívar", parts: ["plaza", "capitolio", "catedral", "estatua"] }, { title: "El tranvía", parts: ["tranvia"] },
  { title: "La multitud", parts: ["multitud", "balcon"] }, { title: "Edificios, humo e incendios", parts: ["edificios", "humo", "incendio"] },
];
export function bogota1948(): DrawScene {
  const s = new SceneBuilder({ id: "bogota-1948", concept: "El Bogotazo", family: "historica", w: W, h: H, layers: BOGOTA_LAYERS }), rnd = rng(1948), frame = poly([[0, 0], [W, 0], [W, H], [0, H]]);
  s.linear("sky", [[0, "#8f8a88"], [0.45, "#c3b39c"], [0.8, "#e9d3a8"], [1, "#f1dfba"]]); s.linear("ground", [[0, "#cdbb9d"], [0.4, "#b5a287"], [1, "#8a7966"]]); s.linear("hill", [[0, "#6d7a68"], [1, "#a7a78d"]]); s.linear("car", [[0, "#c2473a"], [1, "#7e251f"]]);
  smokeInks(s); brush(s, "nube-luz", "#f3e4c6"); brush(s, "nube-sombra", "#7c767a"); brush(s, "sombra", "#2a2025", 0.3); brush(s, "luz", "#ffe9bf", 0.2); brush(s, "monte-a", "#48573f"); brush(s, "monte-b", "#93a07a"); brush(s, "monte-c", "#5e6f55"); brush(s, "agua", "#efe3c8", 0.55); brush(s, "hollin", "#1f181a", 0.35);
  // Light: the sun is low behind the smoke, on the right; stone goes from warm to cool as it leaves it.
  s.linear("muro", [[0, "#fff0cf", 0.28], [0.45, "#fff0cf", 0], [1, "#3a2c33", 0.42]]); s.linear("muro-lado", [[0, "#2f2630", 0.36], [1, "#2f2630", 0]], [0, 0, 1, 0]); s.linear("vidrio", [[0, "#6f7580"], [0.5, "#34333d"], [1, "#211f27"]]); s.linear("bruma", [[0, "#e6d3ac", 0], [1, "#e6d3ac", 0.5]]); s.linear("suelo-luz", [[0, "#2a2025", 0], [1, "#2a2025", 0.46]]);
  const add = (id: string, part: string, layer: number, hull: Pt[], draw: (pen: Parameters<Parameters<typeof s.add>[3]>[0]) => void, weight?: number) => s.add(id, part, layer, (pen) => { pen.hull(hull.map(([x, y]) => [Math.max(0, Math.min(W, x)), Math.max(0, Math.min(H, y))] as Pt)); pen.within(frame, () => draw(pen)); }, weight ? { weight } : {});
  const horizon = at3(500, 8, -500)[1];

  // ── sky and hills ──
  add("cielo", "cielo", 0, [[0, 0], [W, 0], [W, 300], [0, 300]], (pen) => {
    pen.fill(poly([[0, 0], [W, 0], [W, horizon + 40], [0, horizon + 40]]), "#c3b39c", 1, "sky");
    clouds(pen, [0, 10, W, 270], 24, rnd); dab(pen, "luz", 1180, 330, 520, 210, 0.7);
  }, 60);
  const ridge: Pt[] = [[-20, 160], [70, 128], [150, 148], [230, 104], [300, 92], [352, 70], [402, 96], [470, 128], [540, 150], [600, 146], [668, 176], [742, 206], [830, 226], [930, 262], [1050, 292], [1200, 322], [1400, 345], [W + 20, 356]];
  add("cerros", "cerros", 0, [[0, 160], [352, 72], [900, 252], [W, 350], [W, 430], [0, 430]], (pen) => {
    const back = move(ridge, 60, -26); pen.fill(smooth([...back, [W + 20, 470], [-20, 470]], true, 0.6), "#a9ab9b", 0.8);
    const body: Pt[] = [...ridge, [W + 20, 480], [-20, 480]]; pen.line(smooth(ridge, false), 2.2, "#4d5a4c").fill(poly(dense(body, 4, true)), "#7e8a74", 1, "hill");
    // Spurs and gullies: the hills fold down towards the city.
    pen.within(smooth(body, true, 0.6), () => {
      const crest = (x: number) => { const i = Math.max(1, ridge.findIndex((p) => p[0] >= x)), a = ridge[i - 1], c = ridge[i]; return lerp(a[1], c[1], clamp((x - a[0]) / (c[0] - a[0]), 0, 1)); };
      for (let i = 0; i < 22; i += 1) { const x = between(rnd, 0, 1150), y = crest(x), l = between(rnd, 90, 210), d = between(rnd, -30, 60); for (let k = 0; k < 6; k += 1) { const t = k / 5; dab(pen, "monte-a", x + d * t + 10, y + 10 + l * t, 13 + 16 * t, 24, 0.5); dab(pen, "monte-b", x + d * t - 14 - 8 * t, y + 8 + l * t, 11 + 12 * t, 22, 0.42); } }
      mottle(pen, ["monte-a", "monte-c", "monte-b", "monte-a"], () => { const x = between(rnd, -10, 1300), y = crest(x) + 4 + 250 * rnd() ** 1.3, k = between(rnd, 4, 13); return { x, y, rx: k * 1.4, ry: k * 0.8, o: between(rnd, 0.35, 0.7) }; }, 260);
      // Woods as small crowns, only near the city, and the mist that lies on them.
      for (let i = 0; i < 150; i += 1) { const x = between(rnd, 560, 1200), y = Math.max(crest(x) + 26, between(rnd, 330, 440)), k = between(rnd, 3, 7); pen.fill(smooth(organic(x, y, k * 1.2, k, rnd, 0.2, 7)), pick(rnd, ["#5d6d52", "#6a7a5c", "#53624b"]), 0.7); }
      pen.fill(poly([[-10, 250], [W, 250], [W, 480], [-10, 480]]), "#e6d3ac", 1, "bruma");
    });
    // The sanctuary on the top.
    const c: Pt = [352, 71]; pen.fill(poly([[c[0] - 15, c[1]], [c[0] - 15, c[1] - 11], [c[0] - 4, c[1] - 11], [c[0] - 4, c[1] - 22], [c[0], c[1] - 28], [c[0] + 4, c[1] - 22], [c[0] + 4, c[1] - 11], [c[0] + 14, c[1] - 11], [c[0] + 14, c[1]]]), "#f1ead8").line(poly([[c[0] - 15, c[1]], [c[0] - 15, c[1] - 11], [c[0] - 4, c[1] - 11], [c[0] - 4, c[1] - 22], [c[0], c[1] - 28], [c[0] + 4, c[1] - 22], [c[0] + 4, c[1] - 11], [c[0] + 14, c[1] - 11], [c[0] + 14, c[1]]]), 1.2, "#5b5148");
  }, 80);

  // ── the town between the plaza and the hills ──
  const house = (b: Batch, x: number, z: number, wide: number, deep: number, tall: number, tint: string) => {
    const d = cam.depth([x, 0, z]), st = stone(tint, d + 40), A = wall(cam, [x, 0, z], [0, 0, -1], [-1, 0, 0]), B = wall(cam, [x, 0, z], [1, 0, 0], [0, 0, 1]);
    b.fill(poly(B.quad(0, 0, deep, tall)), darker(st.face, 0.16)); b.fill(poly(A.quad(0, 0, wide, tall)), st.face); b.line(poly(A.quad(0, 0, wide, tall)) + " " + poly(B.quad(0, 0, deep, tall)), 1, st.ink);
    const roof = [A.at(0, tall, 0.5), A.at(wide, tall, 0.5), cam.p([x + deep / 2, tall + 2.4, z - wide]), cam.p([x + deep / 2, tall + 2.4, z])]; b.fill(poly(roof), air("#a4553a", d + 40)); b.line(poly(roof), 1, st.ink); b.line(Array.from({ length: 7 }, (_, i) => poly([[lerp(roof[0][0], roof[1][0], i / 6), lerp(roof[0][1], roof[1][1], i / 6)], [lerp(roof[3][0], roof[2][0], i / 6), lerp(roof[3][1], roof[2][1], i / 6)]], false)).join(" "), 0.7, st.ink, 0.5);
    for (let u = 2; u < wide - 1; u += 3.4) for (let v = 1.4; v + 2 < tall; v += 3.6) { b.fill(poly(A.quad(u - 0.55, v, u + 0.55, v + 1.9)), st.glass); }
  };
  add("ciudad", "ciudad", 0, [at3(76, 18, 40), at3(140, 20, -160), at3(140, 0, -160), at3(76, 0, 40)], (pen) => {
    const b = new Batch(); for (const x of [190, 160, 132, 104]) for (let z = -230; z < 80; z += between(rnd, 13, 19)) house(b, x + between(rnd, -5, 5), z, between(rnd, 11, 17), 12, between(rnd, 5.5, 11), pick(rnd, ["#e8dcc2", "#d9c3a0", "#e0cbb5", "#cdbfa8", "#d6b48e"]));
    b.flush(pen);
  }, 90);

  // ── plaza floor ──
  add("plaza", "plaza", 1, [[0, 520], [W, 560], [W, H], [0, H]], (pen) => {
    pen.fill(poly([[0, horizon + 26], [W, horizon + 26], [W, H], [0, H]]), "#b5a287", 1, "ground");
    // Stone slabs laid in staggered courses: every one with its own tone near the eye, only the joints far away.
    const tones = ["#c4b08f", "#a99578", "#b8a384", "#9c896f", "#cbb898"], slabs = new Map<string, string[]>(), joints: string[] = [];
    for (let z = 74; z > -58; z -= 1.5) { const far = z < 8, st = far ? 6 : 2.1, off = (Math.round(z / 1.5) % 2) * st * 0.5; if (far && Math.round(z / 1.5) % 3) continue; for (let x = -92; x < 52; x += st) { const q = [at3(x + off, 0, z), at3(x + off + st, 0, z), at3(x + off + st, 0, z - 1.5), at3(x + off, 0, z - 1.5)]; if (cam.depth([x + off, 0, z]) < 6 || q.every(([u, v]) => u < -20 || u > W + 20 || v > H + 30)) continue; if (!far && rnd() < 0.62) { const c = pick(rnd, tones); slabs.set(c, [...(slabs.get(c) ?? []), poly(q)]); } joints.push(poly([q[0], q[1]], false), poly([q[1], q[2]], false)); } }
    for (const [c, d] of slabs) pen.fill(d.join(" "), c, 0.42); for (let i = 0; i < joints.length; i += 400) pen.line(joints.slice(i, i + 400).join(" "), 0.8, "#5f5043", 0.34);
    mottle(pen, ["sombra", "luz", "sombra"], () => { const x = between(rnd, -44, 44), z = between(rnd, -50, 46), q = at3(x, 0, z), k = cam.scale([x, 0, z]); return { x: q[0], y: q[1], rx: k * between(rnd, 2, 6), ry: k * between(rnd, 0.5, 1.3), o: between(rnd, 0.1, 0.26) }; }, 70);
    pen.line([poly([at3(52, 0, 70), at3(52, 0, -120)], false), poly([at3(52, 0.15, 70), at3(52, 0.15, -120)], false)].join(" "), 2, "#5d4f43", 0.7);
    // Rails set in the paving, polished by the wheels.
    for (const x of [-13.2, -11.7]) pen.fill(poly([at3(x - 0.16, 0, 47), at3(x + 0.2, 0, 47), at3(x + 0.2, 0, -56), at3(x - 0.16, 0, -56)]), "#4a413c", 0.7).line(poly([at3(x + 0.02, 0, 47), at3(x + 0.02, 0, -56)], false), 1.3, "#f4e8cf", 0.85);
    // Puddles of a rainy April afternoon: they hold the light of the sky.
    for (let i = 0; i < 17; i += 1) { const x = between(rnd, -36, 30), z = between(rnd, -30, 42), c = at3(x, 0, z), k = cam.scale([x, 0, z]), rx = k * between(rnd, 0.8, 2.2), ry = k * between(rnd, 0.16, 0.36), d = smooth(organic(c[0], c[1], rx, ry, rnd, 0.28, 12)); pen.fill(d, "#8d8478", 0.55).within(d, () => { dab(pen, "agua", c[0] + rx * 0.2, c[1] - ry * 0.2, rx * 0.9, ry * 0.9, 0.85); }); }
    // The long shadow of the smoke in front, and the fire on the stones.
    pen.fill(poly([[0, 600], [W, 600], [W, H], [0, H]]), "#2a2025", 1, "suelo-luz"); { const g = at3(-14, 0, 38), k = cam.scale([-14, 0, 38]); dab(pen, "resplandor", g[0], g[1], k * 13, k * 4.2, 0.62); }
  }, 60);

  add("humo-lejano", "humo", 4, [[1290, 150], [1500, 40], [1500, 330], [1290, 330]], (pen) => smoke(pen, [[1322, 352], [1336, 286], [1384, 216], [1460, 150], [1560, 96]], (t) => lerp(24, 120, t), rnd, 22, (t) => 2 + t * 2.4), 40);

  // ── Capitolio Nacional: long stone front, projecting Ionic portico, flat attic ──
  const cap = stone("#dccaa6", 105), C = wall(cam, [43, 0, -60], [-1, 0, 0], [0, 0, 1]), CW = 86;
  add("capitolio", "capitolio", 1, [C.at(0, 0), C.at(0, 23), C.at(CW * 0.83, 23), C.at(CW * 0.83, 0)], (pen) => {
    const b = new Batch();
    b.fill(poly(C.quad(0, 0, CW, 19)), cap.face); b.line(poly(C.quad(0, 0, CW, 19)), 1.8, cap.ink); masonry(b, C, 0, 0, CW, 3, 0.8, cap, rnd, 0.7);
    for (const [a, z] of [[2, 27], [59, 85]] as const) for (let u = a + 2.4; u < z; u += 4.9) { window(b, C, u, 3.4, 1.7, 3.9, cap, { hood: true, lw: 0.9 }); window(b, C, u, 11.3, 1.7, 3.5, cap, { arch: true, lw: 0.9 }); b.fill(poly(C.quad(u + 1.95, 3, u + 2.95, 17.4, 0.3)), cap.light); b.line(poly(C.quad(u + 1.95, 3, u + 2.95, 17.4, 0.3)), 0.8, cap.ink, 0.8); }
    cornice(b, C, 0, CW, 9.4, 0.8, 0.5, cap, 1); cornice(b, C, 0, CW, 17.6, 1.5, 0.9, cap, 1.3);
    balustrade(b, C, 0, CW, 19.2, 1.9, 0.6, cap, 0.95, 0.9); b.flush(pen); pen.fill(poly(C.quad(0, 0, CW, 21)), "#3a2c33", 1, "muro");
    // Portico.
    const a = 28.5, z = 57.5, out = 6; b.fill(poly(C.quad(a, 2.4, z, 17.4)), air("#4b3f3f", 100)); for (let u = a + 3.6; u < z - 2; u += 7.3) { window(b, C, u + 1.8, 2.6, 3, 8.6, { ...cap, glass: "#2c262b" }, { arch: true, bars: false }); door(b, C, u + 1.8, 2.6, 2.7, 6.6, cap); }
    b.fill(poly([C.at(a, 0, out), C.at(a, 2.4, out), C.at(a, 2.4, 0), C.at(a, 0, 0)]), cap.shadow);
    for (let k = 0; k < 6; k += 1) { const q = C.quad(a - 2, k * 0.4, z + 2, (k + 1) * 0.4, out + 3 - k * 0.55); b.fill(poly(q), k % 2 ? cap.light : cap.face); b.line(poly(q), 0.8, cap.ink, 0.85); }
    b.flush(pen);
    for (let i = 0; i < 8; i += 1) column(b, C, a + 1.4 + i * (z - a - 2.8) / 7, 2.4, 15, 0.92, out, cap, 1.1);
    b.fill(poly([C.at(a - 0.6, 15, out), C.at(a - 0.6, 22.6, out), C.at(a - 0.6, 22.6, 0), C.at(a - 0.6, 15, 0)]), cap.shadow);
    b.fill(poly(C.quad(a - 0.6, 15, z + 0.6, 22.6, out)), cap.face); b.line(poly(C.quad(a - 0.6, 15, z + 0.6, 22.6, out)), 1.6, cap.ink);
    const P0 = wall(cam, [43, 0, -60 + out], [-1, 0, 0], [0, 0, 1]); cornice(b, P0, a - 0.6, z + 0.6, 17.4, 1.2, 0.8, cap, 1.2); cornice(b, P0, a - 0.6, z + 0.6, 21.8, 0.9, 0.6, cap, 1.1);
    b.line(Array.from({ length: 14 }, (_, i) => poly(P0.quad(a + 1.2 + i * 2, 19.4, a + 2.5 + i * 2, 21.2))).join(" "), 0.7, cap.ink, 0.6);
    b.flush(pen);
    const pole = [C.at(43, 22.6, 3), C.at(43, 32, 3)] as const, k = cam.scale([0, 27, -60]); pen.line(poly([...pole], false), 2, cap.ink); [["#e8c23a", 0, 0.5], ["#2f4f8f", 0.5, 0.75], ["#b5382f", 0.75, 1]].forEach(([c, p, q]) => { const y = (t: number) => pole[1][1] + 1 + t * 2.6 * k, w = 4.6 * k; pen.fill(smooth([[pole[1][0], y(p as number)], [pole[1][0] + w * 0.4, y(p as number) + 2.4], [pole[1][0] + w, y(p as number) - 2], [pole[1][0] + w, y(q as number) - 2], [pole[1][0] + w * 0.4, y(q as number) + 2.4], [pole[1][0], y(q as number)]], true, 0.6), c as string); });
    { const q = C.at(16, 8), k2 = cam.scale([27, 8, -60]); dab(pen, "sombra", q[0], q[1], k2 * 12, k2 * 9, 0.2); const p2 = C.at(43, 10, out); dab(pen, "luz", p2[0], p2[1] - 30, k2 * 15, k2 * 9, 0.32); }
  }, 170);

  // ── the block south of the cathedral: chapel and archbishop's palace ──
  const row = stone("#e2c9a0", 80), E = wall(cam, [64, 0, 8], [0, 0, -1], [-1, 0, 0]);
  const pal = stone("#cfa27c", 95);
  add("edificios", "edificios", 1, [E.at(0, 0), E.at(0, 18), E.at(56, 18), E.at(56, 0)], (pen) => {
    const b = new Batch();
    b.fill(poly(E.quad(0, 0, 15, 17)), row.face); b.line(poly(E.quad(0, 0, 15, 17)), 1.6, row.ink); masonry(b, E, 0, 0, 15, 17, 1, row, rnd, 0.45);
    const gable: Pt[] = [E.at(0, 17), E.at(1.4, 19), E.at(4, 19.4), E.at(5.4, 22), E.at(7.5, 23.4), E.at(9.6, 22), E.at(11, 19.4), E.at(13.6, 19), E.at(15, 17)]; b.fill(smooth(gable, true, 0.5), row.face); b.line(smooth(gable, false, 0.5), 1.6, row.ink);
    window(b, E, 7.5, 0.4, 3.6, 7.6, row, { arch: true, bars: false }); door(b, E, 7.5, 0.4, 3.3, 5.7, row); window(b, E, 7.5, 11, 2.4, 3.4, row, { arch: true }); for (const u of [2.2, 4.4, 10.6, 12.8]) column(b, E, u, 0.4, 9, 0.42, 0.5, row, 0.8, 0); cornice(b, E, 0.8, 14.2, 9.1, 0.9, 0.7, row, 1);
    b.fill(poly(E.quad(16, 0, 56, 15)), pal.face); b.line(poly(E.quad(16, 0, 56, 15)), 1.6, pal.ink);
    for (let u = 18.6; u < 55; u += 4.1) { window(b, E, u, 0.3, 2, 3.6, pal, { arch: true, bars: false, lw: 0.8 }); window(b, E, u, 5.4, 1.5, 3, pal, { balcony: true, hood: true, lw: 0.8 }); window(b, E, u, 10.4, 1.4, 2.7, pal, { balcony: true, lw: 0.8 }); }
    cornice(b, E, 16, 56, 4.6, 0.5, 0.4, pal, 0.9); cornice(b, E, 16, 56, 14.4, 1.1, 0.8, pal, 1.2);
    b.flush(pen); pen.fill(poly(E.quad(0, 0, 56, 16)), "#3a2c33", 1, "muro");
  }, 90);

  // ── Catedral Primada: two storeys of orders, three doors, two towers ──
  const cat = stone("#dfcaa0", 74), D = wall(cam, [64, 0, 46], [0, 0, -1], [-1, 0, 0]), DW = 38;
  add("catedral", "catedral", 1, [D.at(0, 0), D.at(0, 49), D.at(DW, 49), D.at(DW, 0)], (pen) => {
    const b = new Batch(), north = wall(cam, [64, 0, 46], [1, 0, 0], [0, 0, 1]);
    b.fill(poly(north.quad(0, 0, 30, 26)), cat.shadow); b.line(poly(north.quad(0, 0, 30, 26)), 1.4, cat.ink);
    b.fill(poly(D.quad(0, 0, DW, 28)), cat.face); b.line(poly(D.quad(0, 0, DW, 28)), 2, cat.ink); masonry(b, D, 0, 1.6, DW, 28, 1.05, cat, rnd, 0.5);
    for (let k = 0; k < 4; k += 1) { const q = D.quad(-1, k * 0.4, DW + 1, (k + 1) * 0.4, 2.6 - k * 0.6); b.fill(poly(q), k % 2 ? cat.light : cat.face); b.line(poly(q), 0.8, cat.ink, 0.8); }
    for (const u of [10.6, 27.4]) { window(b, D, u, 1.7, 3.3, 8, cat, { arch: true, bars: false }); window(b, D, u, 18.4, 2.3, 4.6, cat, { arch: true, hood: true }); }
    window(b, D, 19, 1.7, 4.4, 10, cat, { arch: true, bars: false }); for (const u of [10.6, 27.4]) door(b, D, u, 1.7, 3, 6.3, cat); door(b, D, 19, 1.7, 4, 7.8, cat); window(b, D, 19, 18.2, 3, 5.4, cat, { arch: true }); for (const u of [4.4, 33.6]) { window(b, D, u, 5, 1.9, 3.8, cat, { hood: true }); window(b, D, u, 18.4, 1.9, 4.4, cat, { hood: true }); }
    b.flush(pen);
    for (const u of [1, 7.4, 8.4, 13.4, 14.8, 23.2, 24.6, 29.6, 30.6, 37]) { column(b, D, u, 1.6, 14, 0.62, 0.7, cat, 0.9, 0); column(b, D, u, 17, 25.4, 0.48, 0.5, cat, 0.8, 0); }
    cornice(b, D, 0, DW, 14.2, 1.7, 1.1, cat, 1.3); cornice(b, D, 0, DW, 25.6, 1.5, 1, cat, 1.3);
    // The balustrade over the lower order.
    balustrade(b, D, 9, 29, 15.9, 1.1, 0.9, cat, 0.62, 0.8);
    const ped: Pt[] = [D.at(11.4, 27.2, 0.6), D.at(12.4, 30.6, 0.6), D.at(15, 31.2, 0.6), D.at(16.2, 34, 0.6), D.at(19, 35.4, 0.6), D.at(21.8, 34, 0.6), D.at(23, 31.2, 0.6), D.at(25.6, 30.6, 0.6), D.at(26.6, 27.2, 0.6)]; b.fill(smooth(ped, true, 0.5), cat.face); b.line(smooth(ped, false, 0.5), 1.7, cat.ink); const clock = D.at(19, 30.6, 0.6), ck = cam.scale([64, 30, 27]); b.fill(smooth(ellipse(clock[0], clock[1], 1.25 * ck, 1.5 * ck, 0, 14)), cat.light); b.line(smooth(ellipse(clock[0], clock[1], 1.25 * ck, 1.5 * ck, 0, 14)), 1.2, cat.ink); b.line(poly([[clock[0], clock[1] - ck], clock, [clock[0] + 0.7 * ck, clock[1]]], false), 1.1, cat.ink);
    b.flush(pen); pen.fill(poly(D.quad(0, 0, DW, 28)), "#3a2c33", 1, "muro"); { const q = D.at(33, 9), kk = cam.scale([64, 9, 13]); dab(pen, "sombra", q[0], q[1], kk * 9, kk * 15, 0.34); const l2 = D.at(8, 20), k3 = cam.scale([64, 20, 38]); dab(pen, "luz", l2[0], l2[1], k3 * 13, k3 * 10, 0.4); }
    // Towers: a square belfry with its own depth, then a stepped dome with lantern and cross.
    for (const u0 of [0.4, DW - 9]) {
      const T = wall(cam, [64, 0, 46 - u0], [0, 0, -1], [-1, 0, 0]), N = wall(cam, [64, 0, 46 - u0], [1, 0, 0], [0, 0, 1]), w = 8.6;
      b.fill(poly(N.quad(0, 27, w, 38.6)), cat.shadow); b.line(poly(N.quad(0, 27, w, 38.6)), 1.3, cat.ink); b.fill(poly(T.quad(0, 27, w, 38.6)), cat.face); b.line(poly(T.quad(0, 27, w, 38.6)), 1.6, cat.ink); masonry(b, T, 0, 27, w, 38, 1, cat, rnd, 0.45);
      window(b, T, w / 2, 29, 2.6, 6.8, { ...cat, glass: "#2d2830" }, { arch: true, bars: false }); for (const u of [0.9, 2.2, w - 2.2, w - 0.9]) column(b, T, u, 27.4, 36.6, 0.42, 0.4, cat, 0.8, 0); cornice(b, T, -0.3, w + 0.3, 37, 1.5, 0.9, cat, 1.2); b.flush(pen); pen.fill(poly(T.quad(0, 27, w, 38.6)), "#2f2630", 1, "muro-lado"); { const bell = T.at(w / 2, 32.4), bk = cam.scale([64, 32, 46 - u0]); pen.fill(smooth([[bell[0] - bk * 0.75, bell[1] + bk * 0.7], [bell[0] - bk * 0.45, bell[1] - bk * 0.4], [bell[0], bell[1] - bk * 0.85], [bell[0] + bk * 0.45, bell[1] - bk * 0.4], [bell[0] + bk * 0.75, bell[1] + bk * 0.7]], true, 0.7), "#8a6a3a"); }
      const cx = 64 + w / 2, cz = 46 - u0 - w / 2, k = cam.scale([cx, 40, cz]), base = cam.p([cx, 38.6, cz]), prof: Array<[number, number]> = [[4.1, 0], [4.1, 1.2], [3.5, 1.4], [3.4, 3], [2.8, 4.6], [1.7, 5.9], [1.1, 6.2], [1.1, 8.2], [0.8, 8.8], [0.2, 9.9]];
      const L = prof.map(([r, y]): Pt => [base[0] - r * k, base[1] - y * k]), R = prof.map(([r, y]): Pt => [base[0] + r * k, base[1] - y * k]).reverse(); b.fill(poly([...L, ...R]), cat.light); b.fill(poly([...prof.map(([r, y]): Pt => [base[0] + r * k * 0.25, base[1] - y * k]), ...R]), cat.shadow, 0.6); b.line(poly([...L, ...R]), 1.5, cat.ink);
      b.line([1.3, 3, 4.6, 6.2, 8.2].map((y) => { const r = prof.reduce((a, q) => (Math.abs(q[1] - y) < Math.abs(a[1] - y) ? q : a))[0]; return poly([[base[0] - r * k, base[1] - y * k], [base[0] + r * k, base[1] - y * k]], false); }).join(" "), 0.9, cat.ink, 0.8); b.line([-0.5, 0.5].map((q) => poly(prof.slice(2, 6).map(([r, y]): Pt => [base[0] + r * q * k, base[1] - y * k]), false)).join(" "), 0.7, cat.ink, 0.6);
      b.line(poly([[base[0], base[1] - 9.9 * k], [base[0], base[1] - 12.4 * k]], false) + " " + poly([[base[0] - 0.7 * k, base[1] - 11.6 * k], [base[0] + 0.7 * k, base[1] - 11.6 * k]], false), 2, cat.ink); b.fill(poly([[base[0] - 0.45 * k, base[1] - 6.5 * k], [base[0] + 0.45 * k, base[1] - 6.5 * k], [base[0] + 0.45 * k, base[1] - 7.9 * k], [base[0] - 0.45 * k, base[1] - 7.9 * k]]), "#2d2830");
      b.flush(pen);
    }
    pen.hatch(north.quad(0, 0, 22, 26), 40, 8, rnd, 0.7, cat.ink, 0.22);
  }, 240);

  // ── fires and smoke behind and over the palace ──
  const F = (u: number, v: number) => E.at(u, v, 0.4);
  add("humo", "humo", 4, [[560, 0], [1180, 0], [1100, 380], [560, 380]], (pen) => {
    smoke(pen, [F(47, 14), [F(47, 24)[0] + 18, 270], [828, 190], [960, 104], [1130, 40], [1330, -40]], (t) => lerp(40, 190, t), rnd, 34, (t) => t * 4.3);
    smoke(pen, [F(27, 14), [F(27, 24)[0] + 14, 236], [706, 140], [812, 40], [960, -70]], (t) => lerp(52, 230, t), rnd, 42, (t) => t * 4.2);
  }, 130);
  add("incendio", "incendio", 4, [F(17, 1), F(17, 18), F(55, 18), F(55, 1)], (pen) => {
    const b = new Batch(); for (const u of [18.6, 22.7, 26.8, 30.9, 39.1, 43.2, 47.3]) for (const v of [5.4, 10.4]) if (rnd() < 0.86) b.fill(poly(E.quad(u - 0.8, v, u + 0.8, v + 2.9, 0.1)), "#ffb43a"); b.flush(pen);
    for (const u of [18.6, 22.7, 26.8, 30.9, 39.1, 43.2, 47.3]) for (const v of [6.4, 11.6]) { if (rnd() > 0.82) continue; if (rnd() < 0.3) { const o = F(u, v), kk = cam.scale([64, v, 8 - u]); dab(pen, "hollin", o[0], o[1] - 2 * kk, 1.5 * kk, 2.6 * kk, 0.7); continue; } const p = F(u, v), k = cam.scale([64, v, 8 - u]); dab(pen, "hollin", p[0] + 0.3 * k, p[1] - 3.6 * k, 1.7 * k, 3.2 * k, 0.8); fire(pen, p[0], p[1] + 0.4 * k, between(rnd, 1.5, 2.3) * k, between(rnd, 2, 6.2) * k, rnd, between(rnd, 0.05, 0.3)); }
    for (const u of [21, 28, 35, 45]) { const p = F(u, 15.2), k = cam.scale([64, 15, 8 - u]); fire(pen, p[0], p[1], between(rnd, 3.6, 8) * k, between(rnd, 3.4, 10.5) * k, rnd, between(rnd, 0.1, 0.3)); }
  }, 60);

  // ── Bolívar on his pedestal, middle of the square ──
  { const k = cam.scale([0, 0, 0]), o = at3(0, 0, 0), M = air("#5c6a5c", 60), st = stone("#cfc2a8", 64); add("estatua", "estatua", 1, [[o[0] - 3 * k, o[1]], [o[0] + 3 * k, o[1]], [o[0] + 2 * k, o[1] - 8 * k], [o[0] - 2 * k, o[1] - 8 * k]], (pen) => {
    const q = (pts: Pt[]) => pts.map(([x, y]) => [o[0] + x * k, o[1] - y * k] as Pt), block = (pts: Pt[], c: string) => pen.line(poly(q(pts)), 1.4, st.ink).fill(poly(q(pts)), c);
    block([[-3, 0], [3, 0], [3, 0.5], [-3, 0.5]], st.face); block([[-2.3, 0.5], [2.3, 0.5], [2.3, 1], [-2.3, 1]], st.light); block([[-1.3, 1], [1.3, 1], [1.05, 4.2], [-1.05, 4.2]], st.face); pen.fill(poly(q([[0.3, 1], [1.3, 1], [1.05, 4.2], [0.25, 4.2]])), st.shadow, 0.5); block([[-1.4, 4.2], [1.4, 4.2], [1.4, 4.7], [-1.4, 4.7]], st.light);
    figure(pen, { at: [o[0], o[1] - 4.7 * k], h: 3.1 * k, face: 1, pose: { ...POSES.stand, elbowA: [0.13, 0.68], handA: [0.1, 0.55] }, outfit: { coat: M, trousers: M, skin: M, hat: "none", hatColor: M, garment: "dress" }, detail: 1, ink: "#39423a" }, rnd);
  }); }

  // ── the streetcar, stopped on its rails and burning ──
  const x0 = -15.4, zA = 43.5, len = 11.2, tw = 2.3, S = wall(cam, [x0, 0, zA], [0, 0, -1], [-1, 0, 0]), N = wall(cam, [x0, 0, zA], [1, 0, 0], [0, 0, 1]);
  // ── the crowd: every person placed on the ground and scaled by the camera ──
  type Someone = { x: number; z: number; d: number }; const people: Someone[] = [], walls: Array<[number, number, number, number]> = [[x0 - 0.9, x0 + tw + 0.7, zA - len - 0.8, zA + 1], [-4, 4, -4, 4], [-14.6, -10.6, -6, 7]];
  const free = (x: number, z: number, r: number) => walls.every(([a, b, c, e]) => x < a || x > b || z < c || z > e) && people.every((p) => Math.hypot(p.x - x, p.z - z) > r);
  const put = (count: number, box: [number, number, number, number], gap: number) => { for (let i = 0, tries = 0; i < count && tries < count * 40; tries += 1) { const x = between(rnd, box[0], box[1]), z = between(rnd, box[2], box[3]), q = at3(x, 0, z); if (q[0] < 26 || q[0] > W - 26 || q[1] > H + 90 || !free(x, z, gap)) continue; people.push({ x, z, d: cam.depth([x, 0, z]) }); i += 1; } };
  put(34, [-39, -14, 24, 46], 1.05); put(26, [-34, -8, 2, 32], 1.2); for (let g = 0; g < 9; g += 1) { const cx = between(rnd, -30, 12), cz = between(rnd, 2, 40); put(6, [cx - 1.6, cx + 1.6, cz - 1.4, cz + 1.4], 0.62); } put(40, [-30, 8, -4, 40], 1.5); put(60, [-22, 34, -30, 34], 1.4); put(110, [-30, 60, -50, 44], 1.3); put(80, [30, 60, -46, 46], 1.1);
  people.sort((a, b) => b.d - a.d);
  const kinds: Array<[Pose, number]> = [[POSES.walk, 4], [POSES.stride, 4], [POSES.run, 3], [POSES.stand, 3], [POSES.raise, 3], [POSES.both, 1], [POSES.point, 1], [POSES.shout, 2], [POSES.carry, 1]], bag = kinds.flatMap(([p, n]) => Array.from({ length: n }, () => p));
  const drawCrowd = (name: string, crowd: Someone[], chunks: number) => { const size = Math.ceil(crowd.length / chunks);
  for (let c = 0; c < chunks; c += 1) {
    const group = crowd.slice(c * size, (c + 1) * size), hull: Pt[] = group.flatMap((p) => { const q = at3(p.x, 0, p.z), h = 1.7 * cam.scale([p.x, 0, p.z]); return [[q[0] - h * 0.2, q[1]], [q[0] + h * 0.2, q[1] - h]] as Pt[]; });
    add(name + "-" + (c + 1), "multitud", 3, hull, (pen) => { for (const p of group) {
      const q = at3(p.x, 0, p.z), h = between(rnd, 1.58, 1.82) * cam.scale([p.x, 0, p.z]), pose = vary(pick(rnd, bag), rnd), up = pose.handA[1] > 0.9, face: 1 | -1 = rnd() < 0.62 ? 1 : -1;
      if (h > 26) { pen.fill(poly([[q[0] - h * 0.07, q[1]], [q[0] + h * 0.08, q[1] + h * 0.01], [q[0] - h * 0.42, q[1] + h * 0.13], [q[0] - h * 0.56, q[1] + h * 0.1]]), "#241c20", 0.2); dab(pen, "sombra", q[0], q[1] + h * 0.01, h * 0.24, h * 0.055, 0.9); }
      else pen.fill(disc(q[0], q[1], h * 0.2, h * 0.04), "#241c20", 0.28);
      figure(pen, { at: q, h, face, pose, view: (() => { const v = rnd(); return v < 0.46 ? "side" : v < 0.74 ? "back" : "front"; })(), outfit: bogotano(rnd), detail: h > 58 ? 2 : h > 26 ? 1 : 0, build: between(rnd, 0.92, 1.14), haze: (col) => air(col, p.d + 6, 26, 260), prop: up && rnd() < 0.45 ? (rnd() < 0.4 ? "flag" : "stick") : "none", propColor: pick(rnd, ["#a8322a", "#b5382f", "#e3d6bd"]) }, rnd);
    } }, 40);
  }
  };
  // Whoever stands beyond the streetcar is painted before it; the rest, in front.
  const beyond = (p: Someone) => p.x > x0 + tw * 0.5 && p.d > cam.depth([x0 + tw, 0, zA - 1]);
  drawCrowd("multitud-fondo", people.filter((p) => beyond(p) && p.d > cam.depth([-12, 0, 0])), 5);
  brush(s, "llama-luz", "#ffd76a", 0.35);
  // A second car, stopped further back on the same line: the service ended for everybody.
  add("tranvia-lejano", "tranvias tranvia-lejano", 2, [at3(-13.6, 0, 6), at3(-13.6, 4, 6), at3(-13.6, 4, -5), at3(-13.6, 0, -5)], (pen) => streetcar(pen, cam, -13.6, 6, false), 24);
  drawCrowd("multitud-media", people.filter((p) => beyond(p) && !(p.d > cam.depth([-12, 0, 0]))), 2);
  add("tranvia", "tranvia", 2, [S.at(0, 0), S.at(0, 4), S.at(len, 4), S.at(len, 0), N.at(tw, 0), N.at(tw, 4)], (pen) => streetcar(pen, cam, x0, zA, true), 90);
  add("tranvia-fuego", "tranvia incendio", 4, [S.at(0, 2), S.at(0, 5.4), S.at(len, 5.4), S.at(len, 2)], (pen) => {
    const top = S.at(6.5, 3.8), k = cam.scale([x0, 3.6, zA - 6]); smoke(pen, [[top[0] - 14, top[1]], [top[0] - 20, top[1] - 70], [top[0] - 26, top[1] - 160], [top[0] + 4, top[1] - 270], [top[0] + 70, top[1] - 380], [top[0] + 170, top[1] - 520]], (t) => lerp(42, 118, t), rnd, 30, (t) => t * 4.2);
    for (const [u, v, w, h] of [[2.3, 3, 1.3, 1.7], [4.6, 3.8, 2.4, 2.3], [7.6, 3.9, 3, 2.8], [6.2, 3, 1.2, 1.6], [9.8, 3.1, 1.3, 1.6]]) { const p = S.at(u, v, 0.1); fire(pen, p[0], p[1], w * k, h * k, rnd); }
  }, 50);

  // ── street furniture: lamp standards, the overhead wire on its poles, an overturned cart as a barricade ──
  add("postes", "plaza", 2, [at3(-10, 0, 30), at3(-10, 8, 30), at3(-10, 8, -40), at3(-10, 0, -40)], (pen) => {
    const wire: Pt[] = []; for (const z of [27, 5, -17, -39]) { const a = at3(-9.6, 0, z), c = at3(-9.6, 7.4, z), arm = at3(-12.6, 7.1, z), k = cam.scale([-9.6, 3, z]), ink = air("#2c2529", cam.depth([-9.6, 3, z])); pen.line(poly([a, c], false), Math.max(1.6, k * 0.13), ink).line(poly([at3(-9.6, 6.4, z), arm], false) + " " + poly([c, arm], false), Math.max(1, k * 0.05), ink).fill(poly([[a[0] - k * 0.18, a[1]], [a[0] + k * 0.18, a[1]], [a[0] + k * 0.1, a[1] - k * 0.9], [a[0] - k * 0.1, a[1] - k * 0.9]]), ink); wire.push(arm); }
    for (let i = 0; i < wire.length - 1; i += 1) pen.line(smooth([wire[i], [lerp(wire[i][0], wire[i + 1][0], 0.45), lerp(wire[i][1], wire[i + 1][1], 0.45) + 5 - i], wire[i + 1]], false), 1.2, "#3a3236", 0.8);
  }, 14);
  for (const [i, x, z] of [[1, 16, 26], [2, 30, -8], [3, 8, -34], [4, 44, 30]] as const) { const k = cam.scale([x, 2, z]), d = cam.depth([x, 2, z]), ink = air("#26302b", d), o = at3(x, 0, z), P = (u: number, v: number): Pt => [o[0] + u * k, o[1] - v * k]; add("farol-" + i, "plaza", 2, [P(-0.6, 0), P(0.6, 0), P(0.6, 4.6), P(-0.6, 4.6)], (pen) => {
    pen.fill(poly([P(-0.32, 0), P(0.32, 0), P(0.24, 0.3), P(0.12, 0.5), P(0.09, 3.6), P(-0.09, 3.6), P(-0.12, 0.5), P(-0.24, 0.3)]), ink).line(smooth([P(-0.62, 3.75), P(-0.5, 3.45), P(0, 3.6), P(0.5, 3.45), P(0.62, 3.75)], false), Math.max(1, k * 0.07), ink); for (const [u, v] of [[-0.62, 3.95], [0.62, 3.95], [0, 4.3]]) { const g = P(u, v); pen.fill(disc(g[0], g[1], k * 0.2), air("#efe6cf", d)).line(disc(g[0], g[1], k * 0.2), Math.max(0.6, k * 0.03), ink); } }, 6); }
  add("barricada", "multitud", 3, [at3(-24, 0, 25), at3(-24, 1.6, 25), at3(-19, 1.6, 25), at3(-19, 0, 25)], (pen) => {
    const o = at3(-21.6, 0, 25), k = cam.scale([-21.6, 0, 25]), P = (u: number, v: number): Pt => [o[0] + u * k, o[1] - v * k], ink = "#2b2226"; dab(pen, "sombra", o[0], o[1], k * 2.9, k * 0.5, 0.95);
    const wheel = (u: number, v: number, r: number, sq: number) => { const c = P(u, v); pen.line(smooth(ellipse(c[0], c[1], r * k * sq, r * k, 8, 20)), k * 0.11, ink).line(smooth(ellipse(c[0], c[1], r * k * sq, r * k, 8, 20)), k * 0.06, "#8a6238").line(Array.from({ length: 6 }, (_, i) => { const a = i / 6 * Math.PI; return poly([[c[0] + Math.cos(a) * r * k * sq, c[1] + Math.sin(a) * r * k], [c[0] - Math.cos(a) * r * k * sq, c[1] - Math.sin(a) * r * k]], false); }).join(" "), k * 0.05, "#6f4d2c").fill(disc(c[0], c[1], k * 0.1), ink); };
    const plank = (a: Pt, c: Pt, w: number, col: string) => { const n = Math.hypot(c[0] - a[0], c[1] - a[1]), nx = -(c[1] - a[1]) / n * w * k, ny = (c[0] - a[0]) / n * w * k, q: Pt[] = [a, c, [c[0] + nx, c[1] + ny], [a[0] + nx, a[1] + ny]]; pen.line(poly(q), 1.6, ink).fill(poly(q), col).line(poly([[lerp(a[0], c[0], 0.1) + nx * 0.5, lerp(a[1], c[1], 0.1) + ny * 0.5], [lerp(a[0], c[0], 0.8) + nx * 0.5, lerp(a[1], c[1], 0.8) + ny * 0.5]], false), 0.8, ink, 0.5); };
    wheel(0.9, 1.05, 0.62, 0.9); for (let i = 0; i < 5; i += 1) plank(P(-1.5, 0.18 + i * 0.24), P(0.8, 0.42 + i * 0.24), 0.21, pick(rnd, ["#8b6741", "#7a5835", "#99764d"])); plank(P(-1.1, 0), P(-0.7, 1.7), 0.14, "#6f4f30"); plank(P(0.4, 0.05), P(0.6, 1.75), 0.14, "#6f4f30"); wheel(-1.35, 0.52, 0.5, 0.55); plank(P(0.7, 0.75), P(2.5, 0.05), 0.12, "#8b6741"); plank(P(1.2, 0.02), P(2.7, 0.35), 0.15, "#7a5835"); plank(P(-2.6, 0.02), P(-1.2, 0.5), 0.13, "#99764d");
    for (const [u, v, w, h, c] of [[1.3, 0.02, 0.6, 0.5, "#a07b4c"], [-2.2, 0.02, 0.5, 0.42, "#8a683f"]] as const) { const q = [P(u, v), P(u + w, v + 0.05), P(u + w - 0.04, v + h), P(u - 0.02, v + h - 0.04)]; pen.line(poly(q), 1.6, ink).fill(poly(q), c).line(poly([P(u, v + h * 0.5), P(u + w, v + h * 0.52)], false), 1.1, ink, 0.7); }
  }, 24);
  add("escombros", "multitud", 3, [[60, 640], [1440, 640], [1440, 880], [60, 880]], (pen) => { for (let i = 0; i < 46; i += 1) { const x = between(rnd, -38, 10), z = between(rnd, 4, 45), q = at3(x, 0, z), k = cam.scale([x, 0, z]); if ((q[0] > 340 && q[0] < 700 && q[1] < 690) || q[0] < 0 || q[0] > W || q[1] > H) continue; const r = k * between(rnd, 0.06, 0.2), stone0 = organic(q[0], q[1], r, r * 0.62, rnd, 0.3, 6); if (i % 3) pen.line(poly(stone0), 1, "#3c332e").fill(poly(stone0), pick(rnd, ["#8d7f6d", "#a4937c", "#766859"])); else pen.line(poly([[q[0] - r * 2, q[1]], [q[0] + r, q[1] - r * 0.7], [q[0] + r * 2, q[1]], [q[0] - r * 0.6, q[1] + r * 0.8]]), 0.8, "#6c6053").fill(poly([[q[0] - r * 2, q[1]], [q[0] + r, q[1] - r * 0.7], [q[0] + r * 2, q[1]], [q[0] - r * 0.6, q[1] + r * 0.8]]), "#efe6d2"); } }, 20);
  drawCrowd("multitud-frente", people.filter((p) => !beyond(p)), 3);
  // ── the balcony the scene is seen from: a dark iron rail and two neighbours looking out. It gives the square its distance. ──
  add("balcon", "balcon", 3, [[0, 812], [W, 812], [W, H], [0, H]], (pen) => {
    const ink = "#1c1619", rail = 846, rim = "#8b6f52"; brush(s, "contraluz", "#0f0b0d", 0.6);
    const watcher = (x: number, k: number, coat: string, hat: string, felt: boolean) => { const P = (u: number, v: number): Pt => [x + u * k, H + 40 - v * k];
      const back = [P(-0.52, 0), P(-0.5, 0.5), P(-0.36, 0.78), P(-0.13, 0.9), P(0.13, 0.9), P(0.37, 0.77), P(0.5, 0.48), P(0.53, 0)]; pen.line(smooth(back, true, 0.8), 2.4, ink).fill(smooth(back, true, 0.8), coat).line(smooth([P(0.15, 0.89), P(0.36, 0.76), P(0.49, 0.48), P(0.52, 0.1)], false, 0.8), 3, rim, 0.55).line(smooth([P(0, 0.84), P(0.01, 0.5), P(-0.01, 0.1)], false), 1.6, ink, 0.7).line(smooth([P(-0.3, 0.7), P(-0.26, 0.4), P(-0.3, 0.1)], false) + " " + smooth([P(0.32, 0.68), P(0.28, 0.42), P(0.33, 0.12)], false), 1.3, ink, 0.6);
      const nape = [P(-0.1, 0.86), P(-0.1, 1.08), P(0.1, 1.08), P(0.1, 0.86)]; pen.fill(poly(nape), "#8a5f45"); pen.line(smooth([P(-0.15, 0.88), P(0, 0.96), P(0.15, 0.88)], false), k * 0.05, darker(coat, 0.3));
      const head = [P(-0.155, 1.12), P(-0.15, 1.28), P(0, 1.38), P(0.15, 1.28), P(0.155, 1.12), P(0.09, 1.0), P(-0.09, 1.0)]; pen.fill(smooth(head), "#2b2024"); pen.fill(smooth([P(-0.19, 1.17), P(-0.165, 1.22), P(-0.15, 1.12), P(-0.165, 1.08)]), "#9a6c50").fill(smooth([P(0.19, 1.17), P(0.165, 1.22), P(0.15, 1.12), P(0.165, 1.08)]), "#b98563");
      if (felt) { pen.line(smooth([P(-0.33, 1.23), P(-0.15, 1.28), P(0.15, 1.28), P(0.33, 1.23), P(0.16, 1.2), P(-0.16, 1.2)]), 2, ink).fill(smooth([P(-0.33, 1.23), P(-0.15, 1.28), P(0.15, 1.28), P(0.33, 1.23), P(0.16, 1.2), P(-0.16, 1.2)]), darker(hat, 0.2)); const crown = [P(-0.19, 1.26), P(-0.18, 1.44), P(-0.07, 1.52), P(0, 1.48), P(0.07, 1.52), P(0.18, 1.44), P(0.19, 1.26)]; pen.line(smooth(crown, true, 0.7), 2, ink).fill(smooth(crown, true, 0.7), hat).fill(poly([P(-0.19, 1.26), P(0.19, 1.26), P(0.187, 1.33), P(-0.187, 1.33)]), ink, 0.75).line(smooth([P(0.08, 1.51), P(0.18, 1.43), P(0.19, 1.34)], false), 2.6, lighter(hat, 0.35), 0.7); }
      else { const veil = [P(0, 1.41), P(-0.14, 1.34), P(-0.18, 1.14), P(-0.17, 0.98), P(-0.34, 0.84), P(-0.5, 0.6), P(-0.53, 0.3), P(-0.36, 0.34), P(-0.16, 0.2), P(0.02, 0.08), P(0.2, 0.22), P(0.38, 0.32), P(0.53, 0.28), P(0.5, 0.6), P(0.34, 0.84), P(0.17, 0.98), P(0.18, 1.14), P(0.14, 1.34)]; pen.line(smooth(veil), 2.2, ink).fill(smooth(veil), mix(coat, "#1f181c", 0.6)).line([[-0.1, 1.02, -0.34, 0.5], [-0.05, 1.0, -0.12, 0.4], [0.06, 1.0, 0.12, 0.42], [0.11, 1.02, 0.36, 0.52]].map(([a, c, d, e]) => smooth([P(a, c), P((a + d) / 2 - 0.02, (c + e) / 2), P(d, e)], false)).join(" "), 1.5, "#0f0b0d", 0.7).line(smooth([P(0.03, 1.41), P(0.14, 1.34), P(0.18, 1.14), P(0.17, 0.98), P(0.34, 0.84), P(0.49, 0.6)], false), 2.6, rim, 0.6); } };
    dab(pen, "contraluz", 0, H + 40, 560, 120, 0.8); dab(pen, "contraluz", W, H + 40, 620, 150, 0.85);
    watcher(1332, 168, "#3a3238", "#5a4c42", true); watcher(1214, 148, "#4b3a3a", "#3a3035", false);
    const bars: string[] = [], curls: string[] = []; for (let x = 10; x < W; x += 30) bars.push(poly([[x, rail], [x, H]], false)); for (let x = 25; x < W; x += 60) curls.push(disc(x, rail + 24, 9, 11)); pen.line(bars.join(" "), 4.4, ink).line(curls.join(" "), 2.4, ink); pen.fill(poly([[0, rail - 8], [W, rail - 8], [W, rail + 5], [0, rail + 5]]), ink).line(poly([[0, rail - 7], [W, rail - 7]], false), 1.6, rim, 0.8);
  }, 40);
  return s.done();
}
export const BOGOTA_LABELS = [
  { part: "cerros", text: "Cerros orientales", long: "Cerros orientales", anchor: [520, 168], side: "left" }, { part: "catedral", text: "Catedral Primada", long: "Catedral Primada", anchor: [235, 205], side: "left" }, { part: "tranvia", text: "Tranvía", long: "Tranvía en llamas", anchor: [470, 620], side: "left" },
  { part: "edificios", text: "Edificios", long: "Edificios incendiados", anchor: [705, 425], side: "left" }, { part: "humo", text: "Humo", long: "Humo de los incendios", anchor: [900, 60], side: "right" }, { part: "capitolio", text: "Capitolio Nacional", long: "Capitolio Nacional", anchor: [1150, 352], side: "right" },
  { part: "estatua", text: "Plaza de Bolívar", long: "Plaza de Bolívar, con la estatua del Libertador", anchor: [872, 470], side: "right" }, { part: "multitud", text: "Multitud", long: "La multitud en las calles", anchor: [1010, 600], side: "right" },
] as const;
