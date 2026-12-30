import { BoxGeometry, CylinderGeometry, SphereGeometry, type Object3D } from "three";

import type { Anchors } from "../body";
import {
  TORSO_H, TORSO_W, buttons, decal, checkers, disc, fabric, fill, lapels, line, local, onSuit, spark, pocket, poly, rect, seams, text, top, tricolor, zipper,
  type Draw, type TopSpec,
} from "../kit";
import { cloth, gold, leather, lit, metal, plastic, surface } from "../materials";
import type { Vec } from "../sdf";
import { group, mesh, type GarmentBuilder } from "../wear";

/** Pieza rígida sobre el pecho (`angle` en radianes, 0 = centro; `t` 0 = cintura, 1 = cuello). */
export const onChest = (a: Anchors, object: Object3D, angle: number, t: number, out = 0.034): { bone: "chest"; object: Object3D; at: Vec } => {
  object.rotation.set(0.42, angle * 0.62, 0);
  object.scale.setScalar(1.15);
  return { bone: "chest", object, at: local(a, "chest", onSuit(a, angle * 0.62, t, out)) };
};

/** Número delante y detrás, siempre legible y sin deformar. */
const numbers = (id: string, value: string, ink: string, outline: string, plate?: Draw): TopSpec["decals"] => (a) => [
  decal(a, `${id}:f`, [...(plate ? [plate] : []), text(value, ink, 128, 92, 150, outline)], { at: 0.42, width: 0.2, height: 0.14 }),
  decal(a, `${id}:b`, [text(value, ink, 128, 92, 158, outline)], { angle: Math.PI, at: 0.55, width: 0.26, height: 0.182 }),
];
const label = (a: Anchors, id: string, value: string, ink: string, outline?: string) =>
  decal(a, `${id}:l`, [text(value, ink, 128, 34, value.length > 7 ? 46 : 60, outline)], { angle: Math.PI, at: 0.6, width: 0.4, height: 0.1 });

export const limb = (key: string, ...draws: Draw[]) => fabric(`limb:${key}`, draws, "sport", 256, 256);

/* ---------- fútbol y ciclismo: camiseta, pantaloneta y medias ---------- */

interface Kit {
  id: string;
  body: string;
  second: string;
  trim: string;
  shorts: string;
  socks: string;
  number: string;
  ink: string;
  pattern?: Draw[];
  sleeve?: string;
  wrap?: boolean;
}

export const footballKit = ({ id, body, second, trim, shorts, socks, number, ink, pattern = [], sleeve = body, wrap }: Kit): GarmentBuilder => {
  const outline = ink === second ? trim : second;
  return top({
    id, wrap, decals: numbers(id, number, ink, outline),
    torso: fabric(id, [
      fill(body), ...pattern, seams("rgba(0,0,0,.2)"),
      // Cuello en V, escudo de la cima y número por delante y por detrás.
      ...(wrap ? [] : [line(trim, 13, [440, 66, 512, 138, 584, 66]), disc(second, 640, 142, 25), disc(trim, 640, 142, 19), spark(second, 640, 142, 24)]),
      rect(trim, 0, 402, 1024, 12),
    ], "sport"),
    sleeves: { to: 0.5, flare: 0.012, material: limb(`${id}:s`, fill(sleeve), rect(second, 54, 0, 10, 256), rect(second, 192, 0, 10, 256), rect(trim, 0, 212, 256, 44)) },
    trousers: { to: 0.46, flare: 0.022, material: limb(`${id}:p`, fill(shorts), rect(second, 52, 0, 14, 256), rect(second, 190, 0, 14, 256), rect(trim, 0, 226, 256, 16)) },
    socks: limb(`${id}:m`, fill(socks), rect(trim, 0, 26, 256, 32), rect(second, 0, 70, 256, 14)),
    collar: { material: cloth(trim) },
  });
};

const stripes = (color: string, width: number, gap: number): Draw => (ctx) => {
  for (let x = gap / 2; x < TORSO_W; x += width + gap) rect(color, x, 0, width, TORSO_H)(ctx);
};
const band = (color: string, y: number, h: number) => rect(color, 0, y, TORSO_W, h);
const sash = (color: string, w: number, shift = 0): Draw => (ctx) => {
  for (const x of [shift, shift - 1024, shift + 1024]) poly(color, 300 + x, 40, 300 + w + x, 40, 760 + w + x, 440, 760 + x, 440)(ctx);
};
const fade = (color: string, from: number, to: number): Draw => (ctx) => {
  const g = ctx.createLinearGradient(0, from, 0, to);
  g.addColorStop(0, "rgba(0,0,0,0)");
  g.addColorStop(1, color);
  ctx.fillStyle = g;
  ctx.fillRect(0, Math.min(from, to), TORSO_W, Math.abs(to - from));
};
const zigzag = (color: string, y: number, size: number, width: number): Draw => (ctx) => {
  const points: number[] = [];
  for (let x = 0, i = 0; x <= TORSO_W; x += size, i += 1) points.push(x, y + (i % 2 ? size * 0.6 : 0));
  line(color, width, points)(ctx);
};

const FOOTBALL: Record<string, GarmentBuilder> = {
  fut_local: footballKit({ id: "fut_local", body: "#ffd21a", second: "#0b3f9c", trim: "#d3202c", shorts: "#0b3f9c", socks: "#d3202c", number: "10", ink: "#0b3f9c", pattern: [sash("#ffe26a", 34), sash("#ffe26a", 14, 58)] }),
  fut_visita: footballKit({ id: "fut_visita", body: "#12264f", second: "#ffcf1c", trim: "#d3202c", shorts: "#12264f", socks: "#12264f", number: "7", ink: "#ffcf1c", pattern: [zigzag("#1d3a78", 180, 64, 18), zigzag("#1d3a78", 260, 64, 18), zigzag("#1d3a78", 340, 64, 18)] }),
  fut_retro: footballKit({ id: "fut_retro", body: "#d8242e", second: "#ffcf1c", trim: "#0b3f9c", shorts: "#0b3f9c", socks: "#ffcf1c", number: "10", ink: "#ffffff", pattern: [band("#ffcf1c", 262, 20), band("#0b3f9c", 286, 14)] }),
  fut_azul: footballKit({ id: "fut_azul", body: "#1557c0", second: "#ffffff", trim: "#0b2c6b", shorts: "#ffffff", socks: "#1557c0", number: "9", ink: "#ffffff", pattern: [fade("#0b2c6b", 120, 440)] }),
  fut_cardenal: footballKit({ id: "fut_cardenal", body: "#d61f2b", second: "#ffffff", trim: "#8e0f18", shorts: "#ffffff", socks: "#d61f2b", number: "8", ink: "#ffffff", pattern: [rect("#ffffff", 150, 0, 26, 448), rect("#ffffff", 848, 0, 26, 448)] }),
  fut_verde: footballKit({ id: "fut_verde", body: "#0f8a45", second: "#ffffff", trim: "#0a5c2d", shorts: "#ffffff", socks: "#0f8a45", number: "11", ink: "#ffffff", wrap: true, pattern: [stripes("#ffffff", 128, 128)] }),
  fut_escarlata: footballKit({ id: "fut_escarlata", body: "#c9141f", second: "#171212", trim: "#171212", shorts: "#171212", socks: "#c9141f", number: "5", ink: "#ffffff", pattern: [sash("#8c0b14", 120)] }),
  fut_caribe: footballKit({ id: "fut_caribe", body: "#ffffff", second: "#d71f2d", trim: "#123f8f", shorts: "#123f8f", socks: "#ffffff", number: "9", ink: "#123f8f", wrap: true, pattern: [stripes("#d71f2d", 128, 128)] }),
  fut_cafetero: footballKit({ id: "fut_cafetero", body: "#ffd02b", second: "#c2202b", trim: "#5b2a14", shorts: "#c2202b", socks: "#ffd02b", number: "6", ink: "#c2202b", pattern: [zigzag("#c2202b", 320, 42, 14), zigzag("#5b2a14", 344, 42, 10)] }),
  fut_portero: top({
    id: "fut_portero", thick: 0.026, decals: numbers("fut_portero", "1", "#ffffff", "#141a1c"),
    torso: fabric("fut_portero", [fill("#141a1c"), zigzag("#b8f221", 190, 86, 26), zigzag("#46e08d", 250, 86, 18), line("#b8f221", 12, [440, 66, 512, 126, 584, 66])], "sport"),
    sleeves: { to: 0.94, material: limb("portero:s", fill("#141a1c"), rect("#b8f221", 0, 96, 256, 40), rect("#2b3538", 84, 126, 88, 70), rect("#46e08d", 0, 226, 256, 30)) },
    trousers: { to: 0.94, material: limb("portero:p", fill("#141a1c"), rect("#b8f221", 54, 0, 12, 256), rect("#b8f221", 190, 0, 12, 256), rect("#2b3538", 86, 96, 84, 66)) },
    collar: { material: cloth("#b8f221") },
  }),
  fut_dt: top({
    id: "fut_dt", thick: 0.026, decals: (a) => [label(a, "fut_dt", "PROFE", "#ffffff")],
    torso: fabric("fut_dt", [fill("#1b1f2b"), rect("#ffcf1c", 0, 116, 1024, 16), rect("#0b3f9c", 0, 132, 1024, 8), rect("#d3202c", 0, 140, 1024, 8), zipper("#ffcf1c", 40, 430), text("DT", "#ffcf1c", 610, 196, 46), pocket("#262b3a", 380, 270, 80, 54), pocket("#262b3a", 644, 270, 80, 54)], "sport"),
    sleeves: { to: 0.95, material: limb("dt:s", fill("#1b1f2b"), rect("#ffcf1c", 54, 0, 10, 256), rect("#ffcf1c", 192, 0, 10, 256)), cuff: cloth("#ffcf1c") },
    trousers: { to: 0.98, flare: 0.01, material: limb("dt:p", fill("#1b1f2b"), rect("#ffcf1c", 54, 0, 10, 256), rect("#ffcf1c", 192, 0, 10, 256)) },
    collar: { material: cloth("#1b1f2b"), kind: "stand" },
  }),
};

/* ---------- monos de competición ---------- */

interface Suit {
  id: string;
  base: string;
  panel: string;
  accent: string;
  number?: string;
  limbs?: string;
  glow?: number;
  finish?: "sport" | "shine" | "leather" | "metal";
  belt?: string;
  padded?: boolean;
  /** Letrero de espalda para equipos sin número. */
  boxes?: string;
  extra?: Draw[];
}

const plate: Draw = (ctx) => { ctx.beginPath(); ctx.roundRect(34, 6, 188, 164, 26); ctx.fillStyle = "#ffffff"; ctx.fill(); ctx.lineWidth = 7; ctx.strokeStyle = "#141519"; ctx.stroke(); };

const racingSuit = ({ id, base, panel, accent, number, limbs = base, glow = 0, finish = "sport", belt, padded, boxes, extra = [] }: Suit): GarmentBuilder =>
  top({
    id, thick: padded ? 0.032 : 0.024, decals: number ? numbers(id, number, "#141519", "#ffffff", plate) : boxes ? (a) => [label(a, id, boxes, "#ffffff")] : undefined,
    torso: fabric(id, [
      fill(base),
      // Paneles laterales, hombros y peto con vivos.
      poly(panel, 168, 40, 330, 40, 390, 210, 350, 448, 168, 448), poly(panel, 856, 40, 694, 40, 634, 210, 674, 448, 856, 448),
      line(accent, 11, [330, 40, 390, 210, 350, 448]), line(accent, 11, [694, 40, 634, 210, 674, 448]),
      rect(panel, 400, 330, 224, 118), rect(accent, 0, 322, 1024, 10),
      poly(panel, 0, 40, 110, 40, 60, 448, 0, 448), poly(panel, 1024, 40, 914, 40, 964, 448, 1024, 448),
      zipper("#cfd4d8", 60, 330), ...extra,
      spark(accent, 636, 112, 40),
    ], finish, TORSO_W, TORSO_H, glow),
    sleeves: { to: 0.97, material: limb(`${id}:s`, fill(limbs), rect(panel, 40, 0, 46, 256), rect(panel, 170, 0, 46, 256), rect(accent, 86, 0, 7, 256), rect(accent, 163, 0, 7, 256), rect(accent, 0, 74, 256, 12), rect(panel, 0, 220, 256, 36)) },
    trousers: { to: 1, thick: padded ? 0.024 : 0.016, material: limb(`${id}:p`, fill(limbs), rect(panel, 36, 0, 54, 256), rect(panel, 166, 0, 54, 256), rect(accent, 90, 0, 7, 256), rect(accent, 159, 0, 7, 256), ...(padded ? [rect("#1a1a1d", 88, 96, 80, 76), line(accent, 5, [96, 120, 160, 120, 160, 148, 96, 148])] : [])) },
    collar: { material: cloth(panel), kind: "stand" },
    belt: leather(belt ?? "#1b1719"),
    extras: (a) => padded ? [
      ...([1, -1] as const).map((side) => ({ bone: (side === 1 ? "armR" : "armL") as "armR", object: mesh(new SphereGeometry(a.arm.radius * 1.2 + 0.03, 20, 12, 0, Math.PI * 2, 0, 1.45), plastic(accent, { roughness: 0.25 }), undefined, [0, 0, side * -0.95]) as Object3D, at: [side * 0.02, 0.016, 0] as Vec })),
    ] : [],
  });

const cyclingKit = (id: string, body: string, side: string, accent: string, shorts: string, draws: Draw[], number = "1"): GarmentBuilder =>
  top({
    id, thick: 0.018, decals: (a) => [decal(a, `${id}:b`, [plate, text(number, "#15171a", 128, 92, 128)], { angle: Math.PI, at: 0.5, width: 0.22, height: 0.15 })],
    torso: fabric(id, [fill(body), ...draws, poly(side, 190, 40, 290, 40, 330, 448, 190, 448), poly(side, 834, 40, 734, 40, 694, 448, 834, 448), zipper("#30343a", 60, 230), text("RUTA", accent, 512, 268, 62), rect(accent, 0, 410, 1024, 10), pocket(body, 930, 280, 84, 110), pocket(body, 94, 280, 84, 110)], "sport"),
    sleeves: { to: 0.55, material: limb(`${id}:s`, fill(body), rect(accent, 0, 206, 256, 14), rect(side, 0, 220, 256, 36)) },
    trousers: { to: 0.5, thick: 0.011, material: limb(`${id}:p`, fill(shorts), rect(accent, 0, 216, 256, 14), rect("#ffffff22", 60, 0, 10, 256)) },
    socks: cloth("#f5f3ef"),
    collar: { material: cloth(side) },
  });

const dots = (color: string): Draw => (ctx) => {
  for (let y = 60; y < 440; y += 66) for (let x = 0; x < 1024; x += 78) disc(color, x + ((y / 66) % 2 >= 1 ? 39 : 0), y, 19)(ctx);
};

const RACING: Record<string, GarmentBuilder> = {
  race_suit: racingSuit({ id: "race_suit", base: "#f4f1ec", panel: "#d11f2a", accent: "#17181c", number: "11" }),
  kart_suit: racingSuit({ id: "kart_suit", base: "#ffc31f", panel: "#1b1c22", accent: "#e23b1c", number: "23", limbs: "#1b1c22" }),
  moto_suit: racingSuit({ id: "moto_suit", base: "#1a1b20", panel: "#ff6a00", accent: "#f7f3ea", number: "57", finish: "leather", padded: true }),
  rally_suit: racingSuit({ id: "rally_suit", base: "#1f4b8f", panel: "#f4f1ec", accent: "#ffcf1c", number: "4", extra: [line("#7a4a22", 9, [370, 400, 420, 380, 468, 408]), disc("#7a4a22", 640, 398, 9), disc("#7a4a22", 580, 418, 6)] }),
  bmx_kit: racingSuit({ id: "bmx_kit", base: "#ffcd00", panel: "#123f9c", accent: "#d3202c", number: "80" }),
  neon_suit: racingSuit({ id: "neon_suit", base: "#121318", panel: "#1f2129", accent: "#ffab1f", glow: 0.55, finish: "shine", extra: [line("#ff7a1a", 8, [420, 180, 470, 220, 554, 220, 604, 180]), line("#ffd24a", 6, [400, 290, 512, 316, 624, 290]), rect("#fff2c0", 0, 254, 1024, 9)] }),
  gold_suit: racingSuit({ id: "gold_suit", base: "#1b1517", panel: "#2a2022", accent: "#ffbe3a", finish: "leather", belt: "#3a2417", padded: true, extra: [line("#ffbe3a", 7, [420, 170, 512, 214, 604, 170]), line("#e08a12", 5, [430, 196, 512, 238, 594, 196]), spark("#ffd76a", 512, 280, 58)] }),
  champ_racing: racingSuit({ id: "champ_racing", base: "#fbf6ea", panel: "#c98a16", accent: "#241a17", number: "1", padded: true }),
  maillot: cyclingKit("maillot", "#ffd400", "#15171a", "#15171a", "#15171a", [band("#ffe766", 190, 30)]),
  escalador: cyclingKit("escalador", "#fdfbf6", "#e2562c", "#e2562c", "#15171a", [dots("#f0803c")], "7"),
  maillot_co: cyclingKit("maillot_co", "#ffcd00", "#d3202c", "#ffffff", "#123f9c", [rect("#0a3a8f", 0, 226, 1024, 90), rect("#d11a2a", 0, 316, 1024, 90)], "57"),
  pit_crew: racingSuit({ id: "pit_crew", base: "#c81e27", panel: "#17181c", accent: "#ffffff", boxes: "BOXES" }),
};

/* ---------- profesiones ---------- */

interface Coat {
  id: string;
  coat: string;
  shirt: string;
  tie?: string;
  pants: string;
  draws?: Draw[];
  long?: number;
  finish?: "cloth" | "sport";
  sleeve?: string;
  extras?: TopSpec["extras"];
}
export const coat = ({ id, coat: color, shirt, tie, pants, draws = [], long = -0.12, finish = "cloth", sleeve = color, extras }: Coat): GarmentBuilder =>
  top({
    id, hem: long, thick: 0.026, flare: 0.018,
    torso: fabric(id, [fill(color), seams(), lapels(color, shirt, tie), ...draws], finish),
    sleeves: { to: 0.93, flare: 0.008, material: cloth(sleeve), cuff: cloth(shirt) },
    trousers: { to: 1, material: cloth(pants), flare: 0.006 },
    collar: { material: cloth(shirt) }, extras,
  });

const scrubs = (id: string, color: string, dark: string, draws: Draw[]): GarmentBuilder =>
  top({
    id, hem: -0.06, flare: 0.015,
    torso: fabric(id, [fill(color), seams(), poly("#f7d9b5", 450, 40, 574, 40, 512, 148), line(dark, 14, [444, 48, 512, 154, 580, 48]), pocket(color, 624, 180), pocket(color, 400, 296, 84, 70), pocket(color, 624, 296, 84, 70), ...draws]),
    sleeves: { to: 0.55, flare: 0.014, material: cloth(color), cuff: cloth(dark) },
    trousers: { to: 1, flare: 0.012, material: cloth(color) },
  });

const pens = (a: Anchors) => onChest(a, group(
  [new CylinderGeometry(0.007, 0.007, 0.07, 8), plastic("#1c5fd0"), [0, 0.02, 0]],
  [new CylinderGeometry(0.007, 0.007, 0.07, 8), plastic("#d3202c"), [0.02, 0.016, 0]],
), 0.62, 0.72);
const idCard = (color: string) => (a: Anchors) => onChest(a, group(
  [new BoxGeometry(0.075, 0.05, 0.008), plastic("#ffffff"), [0, 0, 0]], [new BoxGeometry(0.075, 0.014, 0.009), plastic(color), [0, 0.018, 0.001]],
  [new BoxGeometry(0.02, 0.022, 0.01), plastic("#ff9a2b"), [-0.02, -0.008, 0.001]],
), -0.5, 0.7);

const reflective = (y: number): Draw => (ctx) => {
  rect("#c7ccd1", 0, y, 1024, 30)(ctx);
  rect("#f4f7f9", 0, y + 8, 1024, 14)(ctx);
};

const CAREERS: Record<string, GarmentBuilder> = {
  med_coat: coat({ id: "med_coat", coat: "#fbfcfc", shirt: "#8fd0e8", tie: "#1c5f8c", pants: "#2c5c7c", draws: [pocket("#f0f4f5", 640, 176), rect("#e2323c", 632, 196, 16, 44), rect("#e2323c", 618, 210, 44, 16), pocket("#f0f4f5", 380, 312, 100, 90), pocket("#f0f4f5", 644, 312, 100, 90)], extras: (a) => [pens(a)] }),
  sci_coat: coat({ id: "sci_coat", coat: "#f7f8f4", shirt: "#3b9c7c", pants: "#39424c", draws: [pocket("#eceee8", 640, 170), pocket("#eceee8", 380, 312, 100, 90), pocket("#eceee8", 644, 312, 100, 90), disc("#5fd46a", 356, 250, 22), disc("#a9ec7c", 372, 270, 11), disc("#5fd46a", 700, 390, 15)], extras: (a) => [pens(a), idCard("#3b9c7c")(a)] }),
  vet_scrubs: scrubs("vet_scrubs", "#3aa78c", "#1f6f5c", [disc("#fff", 400, 336, 17), disc("#fff", 380, 314, 8), disc("#fff", 393, 304, 8), disc("#fff", 409, 304, 8), disc("#fff", 421, 315, 8)]),
  nurse_scrubs: scrubs("nurse_scrubs", "#e8596b", "#9d2438", [rect("#fff", 617, 196, 14, 40), rect("#fff", 604, 209, 40, 14)]),
  dentist: scrubs("dentist", "#4aa8d8", "#1d6795", [poly("#fff", 380, 306, 424, 306, 420, 344, 410, 362, 402, 340, 394, 362, 384, 344)]),
  engineer: top({
    id: "engineer", hem: -0.04, thick: 0.028,
    torso: fabric("engineer", [fill("#ff7a12"), seams(), reflective(220), reflective(352), rect("#c7ccd1", 372, 40, 28, 200), rect("#f4f7f9", 380, 40, 12, 200), rect("#c7ccd1", 624, 40, 28, 200), rect("#f4f7f9", 632, 40, 12, 200), rect("#c7ccd1", 118, 40, 28, 200), rect("#c7ccd1", 878, 40, 28, 200), poly("#2d5f9e", 440, 40, 584, 40, 512, 170), zipper("#30343a", 170, 430), pocket("#e4640a", 400, 266, 76, 70), pocket("#e4640a", 624, 266, 76, 70)]),
    sleeves: { to: 0.94, material: fabric("limb:eng:s", [fill("#2d5f9e")], "cloth", 256, 256), cuff: cloth("#24507f") },
    trousers: { to: 1, material: cloth("#3a4350"), flare: 0.008 }, belt: leather("#6a3f1d"),
    extras: (a) => [onChest(a, group([new BoxGeometry(0.04, 0.075, 0.025), plastic("#17181c")], [new CylinderGeometry(0.004, 0.004, 0.06, 6), plastic("#17181c"), [0.012, 0.06, 0]], [new BoxGeometry(0.026, 0.018, 0.027), lit("#8ff06a", 0.8), [0, 0.014, 0.001]]), -0.62, 0.76)],
  }),
  law_suit: coat({ id: "law_suit", coat: "#23201f", shirt: "#fdfaf3", tie: "#a81824", pants: "#23201f", long: -0.05, draws: [poly("#a81824", 620, 172, 660, 172, 650, 152, 640, 166, 630, 152)], extras: (a) => [onChest(a, group([new CylinderGeometry(0.014, 0.014, 0.006, 18), gold(), undefined, [Math.PI / 2, 0, 0]]), -0.62, 0.8)] }),
  architect: top({
    id: "architect", wrap: false, thick: 0.026,
    torso: fabric("architect", [fill("#8a6a4c"), seams(), (ctx) => { for (let i = 0; i < 1024; i += 32) line("rgba(60,36,20,.28)", 3, [i, 0, i, 448])(ctx); for (let i = 0; i < 448; i += 32) line("rgba(255,236,200,.16)", 3, [0, i, 1024, i])(ctx); }, lapels("#8a6a4c", "#1d1b1c"), pocket("#7a5b3f", 640, 180, 70, 24), buttons("#3a2417", 512, 280, 58, 2)]),
    sleeves: { to: 0.93, material: fabric("limb:arch:s", [fill("#8a6a4c"), rect("#4a2f1b", 88, 110, 80, 62)], "cloth", 256, 256), cuff: cloth("#1d1b1c") },
    trousers: { to: 1, material: cloth("#33302f") }, collar: { material: cloth("#1d1b1c"), kind: "stand" },
  }),
  designer: top({
    id: "designer", wrap: false, flare: 0.012,
    torso: fabric("designer", [fill("#fbf4e6"), (ctx) => { for (let y = 30; y < 448; y += 44) rect("#1f2a44", 0, y, 1024, 18)(ctx); }, poly("#e4572e", 372, 150, 652, 150, 676, 448, 348, 448), rect("#e4572e", 384, 40, 22, 120), rect("#e4572e", 618, 40, 22, 120), pocket("#c9431d", 512, 256, 150, 84), disc("#ffd23a", 420, 214, 14), disc("#3fb7c9", 612, 380, 17), disc("#ffffff", 440, 390, 10), disc("#ffd23a", 592, 196, 8)]),
    sleeves: { to: 0.62, material: fabric("limb:des:s", [fill("#fbf4e6"), (ctx) => { for (let y = 10; y < 256; y += 52) rect("#1f2a44", 0, y, 256, 22)(ctx); }], "cloth", 256, 256) },
    trousers: { to: 1, flare: 0.015, material: cloth("#35528c") }, collar: { material: cloth("#fbf4e6") },
  }),
  dev_hoodie: top({
    id: "dev_hoodie", thick: 0.034, decals: (a) => [label(a, "dev_hoodie", "</>", "#ffb52e")],
    torso: fabric("dev_hoodie", [fill("#26282e"), seams(), text("{ }", "#ffb52e", 512, 196, 96), pocket("#1e2025", 512, 274, 190, 96), line("#f4efe6", 7, [478, 60, 474, 150]), line("#f4efe6", 7, [546, 60, 550, 140])]),
    sleeves: { to: 0.96, material: cloth("#26282e"), cuff: cloth("#ffb52e"), flare: 0.012 },
    trousers: { to: 1, flare: 0.01, material: cloth("#4a6a94") }, collar: { material: cloth("#33363e"), kind: "hood" },
  }),
  chef_coat: top({
    id: "chef_coat", hem: -0.05, thick: 0.026,
    torso: fabric("chef_coat", [fill("#fdfcf8"), seams("rgba(0,0,0,.16)"), line("rgba(0,0,0,.35)", 4, [592, 40, 592, 330]), buttons("#d3202c", 470, 130, 52, 4), buttons("#d3202c", 556, 130, 52, 4), rect("#c21f2b", 0, 330, 1024, 118), line("#ffffff", 6, [0, 348, 1024, 348]), pocket("#a81824", 512, 366, 120, 70)]),
    sleeves: { to: 0.9, material: cloth("#fdfcf8"), cuff: cloth("#c21f2b"), flare: 0.01 },
    trousers: { to: 1, material: fabric("limb:chef:p", [checkers("#2a2a2c", "#f0eee8", 0, 0, 256, 256, 21)], "cloth", 256, 256) },
    collar: { material: cloth("#c21f2b"), kind: "stand" },
  }),
  stage_jacket: top({
    id: "stage_jacket", thick: 0.028, hem: 0,
    torso: fabric("stage_jacket", [fill("#8f1420"), lapels("#8f1420", "#1a1517"), (ctx) => { for (let i = 0; i < 260; i += 1) disc(i % 3 ? "#ffcf4a" : "#fff2c0", (i * 197) % 1024, 60 + ((i * 131) % 370), 2 + (i % 4))(ctx); }], "shine"),
    sleeves: { to: 0.95, material: leather("#8f1420"), cuff: gold() },
    trousers: { to: 1, material: leather("#1a1517") }, belt: leather("#3a2417"),
    extras: (a) => ([1, -1] as const).map((side) => ({ bone: (side === 1 ? "armR" : "armL") as "armR", object: group(
      [new SphereGeometry(a.arm.radius * 1.2 + 0.03, 18, 10, 0, Math.PI * 2, 0, 1.2), gold(), undefined, [0, 0, side * -0.9]],
      ...Array.from({ length: 9 }, (_, i) => mesh(new CylinderGeometry(0.0045, 0.003, 0.07, 5), gold(), [side * (0.082 + Math.sin((i / 8) * Math.PI) * 0.02), -0.014, (i - 4) * 0.019])),
    ) as Object3D, at: [side * 0.005, 0.005, 0] as Vec })),
  }),
  space_suit: top({
    id: "space_suit", thick: 0.044,
    torso: fabric("space_suit", [fill("#f3f1ec"), seams("rgba(0,0,0,.3)"), rect("#ff8a1e", 0, 330, 1024, 14), rect("#c9ccd0", 400, 150, 224, 134), line("#7d8288", 6, [400, 150, 624, 150, 624, 284, 400, 284, 400, 150]), disc("#e2323c", 440, 190, 15), disc("#ffcf1c", 486, 190, 15), disc("#3fae5a", 532, 190, 15), rect("#20303c", 430, 222, 164, 44), line("#6fe0c0", 5, [438, 246, 470, 246, 484, 230, 500, 258, 514, 246, 586, 246]), tricolor(676, 120, 66, 44)]),
    sleeves: { to: 0.95, flare: 0.012, material: fabric("limb:space:s", [fill("#f3f1ec"), rect("#ff8a1e", 0, 60, 256, 18), rect("#d9d7d1", 0, 120, 256, 8), rect("#d9d7d1", 0, 146, 256, 8), rect("#d9d7d1", 0, 172, 256, 8)], "cloth", 256, 256), cuff: metal("#aab0b6") },
    trousers: { to: 1, thick: 0.034, material: fabric("limb:space:p", [fill("#f3f1ec"), rect("#ff8a1e", 0, 190, 256, 18), rect("#d9d7d1", 0, 90, 256, 8), rect("#d9d7d1", 0, 116, 256, 8), rect("#d9d7d1", 0, 142, 256, 8)], "cloth", 256, 256) },
    collar: { material: metal("#c3c8cd"), kind: "stand" },
  }),
  aviator: top({
    id: "aviator", hem: -0.05, thick: 0.026,
    torso: fabric("aviator", [fill("#1b2740"), seams(), lapels("#1b2740", "#ffffff", "#111522"), buttons("#ffc845", 476, 264, 44, 3), buttons("#ffc845", 548, 264, 44, 3), line("#ffc845", 8, [600, 190, 640, 180, 680, 190]), disc("#ffc845", 640, 184, 11), pocket("#17213a", 384, 176, 70, 26)]),
    sleeves: { to: 0.95, material: fabric("limb:avi:s", [fill("#1b2740"), rect("#ffc845", 0, 184, 256, 10), rect("#ffc845", 0, 204, 256, 10), rect("#ffc845", 0, 224, 256, 10)], "cloth", 256, 256) },
    trousers: { to: 1, material: cloth("#1b2740") },
    extras: (a) => ([1, -1] as const).map((side) => ({ bone: "chest" as const, object: group([new BoxGeometry(0.08, 0.014, 0.055), cloth("#111522")], [new BoxGeometry(0.01, 0.017, 0.056), gold(), [0.014, 0, 0]], [new BoxGeometry(0.01, 0.017, 0.056), gold(), [-0.008, 0, 0]]) as Object3D, at: local(a, "chest", [side * (a.shoulder[0] + 0.02), a.shoulder[1] + a.arm.radius * 1.2 + 0.034, a.shoulder[2]]) })),
  }),
  fire_coat: top({
    id: "fire_coat", hem: -0.12, flare: 0.02, thick: 0.034, decals: (a) => [label(a, "fire_coat", "BOMBEROS", "#d8e021")],
    torso: fabric("fire_coat", [fill("#2a2624"), rect("#d8e021", 0, 214, 1024, 40), rect("#d4d8dc", 0, 226, 1024, 16), rect("#d8e021", 0, 388, 1024, 40), rect("#d4d8dc", 0, 400, 1024, 16), rect("rgba(0,0,0,.5)", 500, 60, 24, 388), ...[120, 180, 290, 350].map((y): Draw => rect("#c9ccd0", 486, y, 52, 13)), pocket("#211d1b", 396, 282, 92, 80), pocket("#211d1b", 628, 282, 92, 80)]),
    sleeves: { to: 0.94, flare: 0.012, material: fabric("limb:fire:s", [fill("#2a2624"), rect("#d8e021", 0, 160, 256, 44), rect("#d4d8dc", 0, 174, 256, 16)], "cloth", 256, 256) },
    trousers: { to: 1, thick: 0.026, flare: 0.012, material: fabric("limb:fire:p", [fill("#2a2624"), rect("#d8e021", 0, 180, 256, 36), rect("#d4d8dc", 0, 191, 256, 14)], "cloth", 256, 256) },
    collar: { material: cloth("#c3261f"), kind: "stand" },
  }),
  agronomist: top({
    id: "agronomist", wrap: false,
    torso: fabric("agronomist", [fill("#e7e0cd"), (ctx) => { for (let x = 0; x < 1024; x += 64) rect("rgba(190,60,30,.55)", x, 0, 22, 448)(ctx); for (let y = 0; y < 448; y += 64) rect("rgba(190,60,30,.4)", 0, y, 1024, 22)(ctx); }, poly("#3f6b9d", 392, 170, 632, 170, 660, 300, 1024, 320, 1024, 448, 0, 448, 0, 320, 364, 300), rect("#3f6b9d", 398, 40, 30, 140), rect("#3f6b9d", 596, 40, 30, 140), disc("#ffc845", 413, 182, 12), disc("#ffc845", 611, 182, 12), pocket("#355c88", 512, 200, 120, 80), line("#4caf50", 8, [512, 206, 512, 176]), disc("#4caf50", 500, 178, 10), disc("#4caf50", 526, 172, 11)]),
    sleeves: { to: 0.6, material: fabric("limb:agro:s", [fill("#e7e0cd"), ...[0, 64, 128, 192].map((x): Draw => rect("rgba(190,60,30,.55)", x, 0, 22, 256)), ...[0, 64, 128, 192].map((y): Draw => rect("rgba(190,60,30,.4)", 0, y, 256, 22))], "cloth", 256, 256), cuff: cloth("#e7e0cd") },
    trousers: { to: 1, flare: 0.012, material: cloth("#3f6b9d") },
  }),
  reporter: top({
    id: "reporter", thick: 0.028, decals: (a) => [label(a, "reporter", "PRENSA", "#ffffff", "#5a4526")],
    torso: fabric("reporter", [fill("#a48a5c"), seams(), poly("#f6f1e6", 436, 40, 588, 40, 540, 448, 484, 448), pocket("#957b4f", 390, 176, 86, 56), pocket("#957b4f", 634, 176, 86, 56), pocket("#957b4f", 390, 290, 92, 84), pocket("#957b4f", 634, 290, 92, 84)]),
    sleeves: { to: 0.6, material: cloth("#f6f1e6"), cuff: cloth("#e4dccb") }, trousers: { to: 1, material: cloth("#4a4f58") },
    extras: (a) => [idCard("#e4572e")(a)],
  }),
  teacher: top({
    id: "teacher", hem: -0.05, thick: 0.03,
    torso: fabric("teacher", [fill("#2f7a5e"), poly("#fdf7ea", 430, 40, 594, 40, 512, 220), line("#1f5a44", 14, [430, 40, 512, 226, 594, 40]), line("#1f5a44", 5, [512, 226, 512, 448]), buttons("#f2c14a", 528, 258, 50, 3), pocket("#28694f", 390, 290, 90, 80), pocket("#28694f", 634, 290, 90, 80)], "wool"),
    sleeves: { to: 0.95, material: fabric("limb:teach:s", [fill("#2f7a5e"), rect("#8a5a34", 86, 104, 84, 70)], "wool", 256, 256), cuff: cloth("#1f5a44") },
    trousers: { to: 1, material: cloth("#7a5c42") }, collar: { material: cloth("#fdf7ea") },
  }),
};

/* ---------- clásica y Colombia ---------- */

const CLASSIC: Record<string, GarmentBuilder> = {
  tee: top({ id: "tee", hem: -0.02, torso: fabric("tee", [fill("#ff8a1a"), seams(), spark("#ffffff", 512, 230, 110), rect("#e56e06", 0, 392, 1024, 10)]), sleeves: { to: 0.48, flare: 0.012, material: cloth("#ff8a1a"), cuff: cloth("#e56e06") }, collar: { material: cloth("#e56e06") } }),
  hoodie: top({ id: "hoodie", hem: -0.04, thick: 0.034, torso: fabric("hoodie", [fill("#39322f"), seams(), spark("#ffb52e", 512, 186, 80), pocket("#2e2826", 512, 266, 200, 100), line("#f6ead6", 7, [480, 60, 474, 150]), line("#f6ead6", 7, [544, 60, 550, 140])]), sleeves: { to: 0.96, flare: 0.012, material: cloth("#39322f"), cuff: cloth("#2a2422") }, collar: { material: cloth("#463d39"), kind: "hood" } }),
  suit: top({ id: "suit", hem: -0.05, thick: 0.026, torso: fabric("suit", [fill("#39404d"), seams(), lapels("#39404d", "#ffffff", "#c8232c"), poly("#ffffff", 620, 172, 660, 172, 648, 152, 634, 164), buttons("#1d2129", 512, 276, 50, 2)]), sleeves: { to: 0.94, material: cloth("#39404d"), cuff: cloth("#ffffff") }, trousers: { to: 1, material: cloth("#39404d") }, collar: { material: cloth("#ffffff") } }),
  hero: top({ id: "hero", thick: 0.016, torso: fabric("hero", [fill("#d3202c"), poly("#ffc21c", 430, 150, 594, 150, 628, 206, 512, 312, 396, 206), poly("#d3202c", 446, 164, 578, 164, 606, 206, 512, 292, 418, 206), spark("#ffc21c", 512, 222, 78), line("#8f1018", 8, [250, 60, 330, 448]), line("#8f1018", 8, [774, 60, 694, 448])], "shine"), sleeves: { to: 0.97, material: surface({ color: "#d3202c", roughness: 0.4, coat: 0.4 }) }, trousers: { to: 1, material: surface({ color: "#7d1018", roughness: 0.4, coat: 0.4 }) }, belt: gold() }),
};

const COLOMBIA: Record<string, GarmentBuilder> = {
  ruana: top({
    id: "ruana", hem: -0.02, flare: 0.13, thick: 0.05,
    torso: fabric("ruana", [fill("#8a5a34"), band("#f0dfbf", 110, 22), band("#5a3218", 150, 46), zigzag("#f0dfbf", 158, 44, 9), band("#f0dfbf", 214, 14), band("#c98a3c", 250, 34), band("#5a3218", 320, 54), zigzag("#c98a3c", 332, 44, 9), band("#f0dfbf", 392, 12), line("#5a3218", 12, [512, 40, 512, 150])], "wool"),
    sleeves: { to: 0.5, flare: 0.045, material: fabric("limb:ruana:s", [fill("#8a5a34"), rect("#f0dfbf", 0, 90, 256, 18), rect("#5a3218", 0, 120, 256, 50), rect("#f0dfbf", 0, 184, 256, 14)], "wool", 256, 256) },
    trousers: { to: 1, flare: 0.012, material: cloth("#f1e8d6") },
  }),
  tricolor: top({
    id: "tricolor", thick: 0.024, decals: (a) => [label(a, "tricolor", "COLOMBIA", "#0a3a8f", "#ffffff")],
    torso: fabric("tricolor", [fill("#fbf6ea"), sash("#ffcd00", 110, -40), sash("#0a3a8f", 56, 70), sash("#d11a2a", 56, 126), zipper("#c7ccd1", 60, 420), spark("#0a3a8f", 620, 130, 36)], "sport"),
    sleeves: { to: 0.95, material: limb("tricolor:s", fill("#fbf6ea"), rect("#ffcd00", 0, 80, 256, 36), rect("#0a3a8f", 0, 116, 256, 18), rect("#d11a2a", 0, 134, 256, 18)), cuff: cloth("#0a3a8f") },
    trousers: { to: 1, flare: 0.01, material: limb("tricolor:p", fill("#0a3a8f"), rect("#ffcd00", 50, 0, 12, 256), rect("#ffcd00", 194, 0, 12, 256)) },
    collar: { material: cloth("#0a3a8f"), kind: "stand" },
  }),
  expedition: top({
    id: "expedition", hem: -0.04, thick: 0.03,
    torso: fabric("expedition", [fill("#6d6b3c"), seams(), poly("#e9dfc6", 440, 40, 584, 40, 530, 448, 494, 448), pocket("#5c5a30", 386, 170, 86, 62), pocket("#5c5a30", 638, 170, 86, 62), pocket("#5c5a30", 386, 288, 96, 86), pocket("#5c5a30", 638, 288, 96, 86), tricolor(600, 128, 56, 28)]),
    sleeves: { to: 0.6, material: cloth("#e9dfc6"), cuff: cloth("#d6c9a8") }, trousers: { to: 1, flare: 0.014, material: cloth("#8a744c") }, belt: leather("#5a3218"),
    extras: (a) => [onChest(a, group([new CylinderGeometry(0.03, 0.03, 0.014, 24), gold(), undefined, [Math.PI / 2, 0, 0]], [new CylinderGeometry(0.024, 0.024, 0.016, 24), plastic("#ffffff"), undefined, [Math.PI / 2, 0, 0]], [new BoxGeometry(0.005, 0.034, 0.02), plastic("#d3202c"), undefined, [0, 0, 0.6]]), -0.62, 0.6)],
  }),
  champion_co: top({
    id: "champion_co", thick: 0.028, decals: (a) => [label(a, "champion_co", "CAMPEÓN", "#0a3a8f")],
    torso: fabric("champion_co", [fill("#ffcd00"), poly("#0a3a8f", 0, 250, 512, 330, 1024, 250, 1024, 350, 512, 430, 0, 350), poly("#d11a2a", 0, 350, 512, 430, 1024, 350, 1024, 448, 0, 448), zipper("#ffffff", 60, 430), spark("#0a3a8f", 616, 150, 44)], "shine"),
    sleeves: { to: 0.96, material: limb("champion:s", fill("#ffcd00"), rect("#ffffff", 52, 0, 12, 256), rect("#ffffff", 192, 0, 12, 256)), cuff: cloth("#d11a2a") },
    trousers: { to: 1, flare: 0.01, material: limb("champion:p", fill("#0a3a8f"), rect("#ffffff", 52, 0, 12, 256), rect("#ffffff", 192, 0, 12, 256)) },
    collar: { material: cloth("#d11a2a"), kind: "stand" },
  }),
  cumbiero: top({
    id: "cumbiero", hem: -0.04, flare: 0.014,
    torso: fabric("cumbiero", [fill("#fffdf6"), seams("rgba(0,0,0,.14)"), buttons("#e9dfc6", 512, 150, 56, 4), ...[452, 476, 548, 572].map((x): Draw => line("rgba(0,0,0,.14)", 4, [x, 60, x, 430])), rect("#d11a2a", 0, 396, 1024, 22)]),
    sleeves: { to: 0.92, flare: 0.016, material: cloth("#fffdf6"), cuff: cloth("#d11a2a") }, trousers: { to: 1, flare: 0.012, material: cloth("#fffdf6") }, collar: { material: cloth("#fffdf6") },
  }),
};

export const TOPS: Record<string, GarmentBuilder> = { ...CLASSIC, ...COLOMBIA, ...RACING, ...FOOTBALL, ...CAREERS };
