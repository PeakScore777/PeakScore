import {
  BoxGeometry, CapsuleGeometry, ConeGeometry, CylinderGeometry, Group, IcosahedronGeometry, LatheGeometry, SphereGeometry, TorusGeometry, Vector2, type Material, type Object3D,
} from "three";

import type { Anchors } from "../body";
import { band, crown, disc, fabric, fill, findPart, gloves, headVolume, held, palmHeld, line, local, named, poly, pocket, rect, seams, spark, text, top, zipper, type Draw } from "../kit";
import { cloth, gem, glass, gold, leather, lit, metal, paint, plastic, surface } from "../materials";
import { box, ellipsoid, mix, smax, smin, type Vec } from "../sdf";
import { group, mesh, type GarmentBuilder } from "../wear";
import { TAU, leafShape, tube } from "./heads";
import { coat, footballKit, limb, onChest } from "./tops";

/**
 * Mundos: fantasía, naturaleza, deportes y oficios que se sumaron después.
 * Cada ficha es una entrada de datos; ninguna necesita un componente propio.
 */
const lathe = (points: [number, number][], segments = 40) => new LatheGeometry(points.map(([r, y]) => new Vector2(Math.max(r, 0.0001), y)), segments);
const card = (key: string, draws: Draw[], w = 256, h = 256, finish: Parameters<typeof fabric>[2] = "cloth") => fabric(`world:${key}`, draws, finish, w, h);
const stars = (color: string, count: number, seed = 0): Draw => (ctx) => {
  for (let i = 0; i < count; i += 1) spark(color, (i * 211 + seed * 37) % 1024, 60 + ((i * 97 + seed * 53) % 350), 12 + ((i * 7) % 5) * 7)(ctx);
};
const plates = (dark: string, light: string, rows: number): Draw => (ctx) => {
  const h = 448 / rows;
  for (let r = 0; r < rows; r += 1) { rect(r % 2 ? dark : light, 0, r * h, 1024, h - 5)(ctx); for (let x = 0; x < 1024; x += 64) rect("rgba(0,0,0,.16)", x + (r % 2 ? 32 : 0), r * h, 5, h - 5)(ctx); }
};
/** Hombreras rígidas que acompañan al brazo. */
const pauldrons = (material: Material, trim: Material, size = 1.34) => (a: Anchors) => ([1, -1] as const).map((side) => ({
  bone: (side === 1 ? "armR" : "armL") as "armR",
  object: group([new SphereGeometry(a.arm.radius * size + 0.026, 24, 14, 0, TAU, 0, 1.35), material, undefined, [0, 0, side * -0.85]], [new TorusGeometry(a.arm.radius * size + 0.024, 0.011, 8, 32), trim, [side * 0.013, 0.012, 0], [Math.PI / 2, 0, side * -0.85, ] as Vec]) as Object3D,
  at: [side * 0.012, 0.01, 0] as Vec,
}));
const emblem = (object: Object3D, t = 0.6) => (a: Anchors) => [onChest(a, object, 0, t)];

export const WORLD_TOPS: Record<string, GarmentBuilder> = {
  // Fantasía
  wizard_robe: top({
    id: "wizard_robe", hem: -0.16, flare: 0.05, thick: 0.03,
    torso: fabric("wizard_robe", [fill("#4b2a8c"), stars("#ffd76a", 22), poly("#3a1f70", 440, 40, 584, 40, 560, 448, 464, 448), line("#ffc23a", 9, [440, 40, 464, 448]), line("#ffc23a", 9, [584, 40, 560, 448]), rect("#ffc23a", 0, 418, 1024, 14)], "shine"),
    sleeves: { to: 0.96, flare: 0.045, material: cloth("#4b2a8c"), cuff: cloth("#ffc23a") }, collar: { material: cloth("#ffc23a") },
    belt: leather("#6a3f1d"), extras: emblem(group([new IcosahedronGeometry(0.03, 0), gem("#4ad0ff")], [new TorusGeometry(0.036, 0.009, 8, 24), gold()]), 0.74),
  }),
  samurai_armor: top({
    id: "samurai_armor", hem: -0.1, flare: 0.045, thick: 0.034,
    torso: fabric("samurai_armor", [plates("#9c1c22", "#c12a2a", 7), line("#ffc23a", 7, [0, 60, 1024, 60]), ...[256, 512, 768].map((x): Draw => line("#ffc23a", 6, [x, 60, x, 440], [18, 14]))], "leather"),
    sleeves: { to: 0.6, flare: 0.02, material: fabric("limb:samurai", [plates("#9c1c22", "#c12a2a", 5)], "leather", 256, 256), cuff: gold() },
    trousers: { to: 1, flare: 0.014, material: cloth("#26222c") }, belt: leather("#26222c"), extras: pauldrons(leather("#c12a2a"), gold()),
  }),
  knight_armor: top({
    id: "knight_armor", thick: 0.032,
    torso: fabric("knight_armor", [fill("#cfd6df"), poly("#e9eef4", 420, 40, 604, 40, 512, 330), line("#8d97a5", 8, [512, 60, 512, 440]), line("#8d97a5", 7, [330, 300, 512, 350, 694, 300]), rect("#ffc23a", 0, 392, 1024, 18), ...[380, 460, 564, 644].map((x): Draw => disc("#8d97a5", x, 372, 8))], "metal"),
    sleeves: { to: 0.95, material: metal("#b9c2cd"), cuff: gold() }, trousers: { to: 1, material: metal("#a9b2be") }, belt: leather("#6a3f1d"), extras: pauldrons(metal("#dbe2ea"), gold(), 1.42),
  }),
  toga: top({
    id: "toga", hem: -0.12, flare: 0.04, thick: 0.032, wrap: false,
    torso: fabric("toga", [fill("#fdf9ee"), ...Array.from({ length: 11 }, (_, i): Draw => line("rgba(150,120,80,.22)", 6, [120 + i * 90, 40, 40 + i * 90, 448])), poly("#e9c25a", 300, 40, 350, 40, 760, 448, 700, 448), line("#b8862a", 5, [325, 40, 730, 448]), rect("#e9c25a", 0, 414, 1024, 12)]),
    collar: { material: cloth("#e9c25a") }, extras: (a) => [onChest(a, group([new CylinderGeometry(0.03, 0.03, 0.014, 24), gold(), undefined, [Math.PI / 2, 0, 0]], [new IcosahedronGeometry(0.017, 0), gem("#e4262f"), [0, 0, 0.008]]), -0.62, 0.9)],
  }),
  // Naturaleza
  forest: top({
    id: "forest", hem: -0.08, flare: 0.03, thick: 0.028,
    torso: fabric("forest", [fill("#4d7a34"), ...Array.from({ length: 46 }, (_, i): Draw => { const x = (i * 173) % 1024, y = 90 + ((i * 71) % 350); return poly(["#6ba043", "#3b6428", "#86b850"][i % 3], x, y, x + 26, y + 30, x, y + 66, x - 26, y + 30); }), line("#6a4422", 14, [330, 40, 700, 448])]),
    sleeves: { to: 0.6, flare: 0.02, material: cloth("#6a4422"), cuff: cloth("#86b850") }, belt: leather("#6a4422"),
    extras: (a) => [onChest(a, group(...[0, 1, 2, 3, 4].map((i) => mesh(new SphereGeometry(0.018, 12, 8), plastic("#ffffff"), [Math.cos((i / 5) * TAU) * 0.024, Math.sin((i / 5) * TAU) * 0.024, 0], undefined, [1, 1, 0.5])), [new SphereGeometry(0.014, 12, 8), plastic("#ffc23a"), [0, 0, 0.006]]), -0.5, 0.82)],
  }),
  ocean: top({
    id: "ocean", thick: 0.022,
    torso: fabric("ocean", [fill("#1b7fb8"), (ctx) => { for (let y = 60; y < 448; y += 34) for (let x = 0; x < 1080; x += 44) { ctx.beginPath(); ctx.arc(x + ((y / 34) % 2 >= 1 ? 22 : 0), y, 24, 0, Math.PI); ctx.lineWidth = 5; ctx.strokeStyle = "rgba(150,240,255,.5)"; ctx.stroke(); } }, rect("#7ff0e0", 0, 404, 1024, 12)], "shine"),
    sleeves: { to: 0.6, material: surface({ color: "#1b7fb8", roughness: 0.35, coat: 0.5 }), cuff: surface({ color: "#7ff0e0", roughness: 0.3 }) }, trousers: { to: 0.9, material: surface({ color: "#145f94", roughness: 0.35, coat: 0.5 }) },
    extras: emblem(group([new SphereGeometry(0.03, 20, 14), surface({ color: "#fdf6ff", roughness: 0.12, coat: 1 })], [new TorusGeometry(0.036, 0.008, 8, 24), gold()]), 0.72),
  }),
  // Deportes
  basket_kit: footballKit({ id: "basket_kit", body: "#ff6a1e", second: "#ffffff", trim: "#1c2440", shorts: "#1c2440", socks: "#ffffff", number: "24", ink: "#ffffff", pattern: [rect("#1c2440", 150, 0, 40, 448), rect("#1c2440", 834, 0, 40, 448)] }),
  tennis_kit: footballKit({ id: "tennis_kit", body: "#ffffff", second: "#2f9a5a", trim: "#d8f23a", shorts: "#ffffff", socks: "#ffffff", number: "1", ink: "#2f9a5a", pattern: [rect("#2f9a5a", 0, 250, 1024, 26), rect("#d8f23a", 0, 282, 1024, 10)] }),
  swim_kit: top({
    id: "swim_kit", thick: 0.018,
    torso: fabric("swim_kit", [fill("#123f9c"), poly("#1fb6e8", 0, 260, 256, 210, 512, 280, 768, 210, 1024, 260, 1024, 330, 768, 280, 512, 350, 256, 280, 0, 330), zipper("#dfe6ea", 60, 230)], "shine"),
    sleeves: { to: 0.5, material: surface({ color: "#123f9c", roughness: 0.4, coat: 0.3 }), cuff: surface({ color: "#1fb6e8", roughness: 0.4 }) }, trousers: { to: 0.55, material: surface({ color: "#123f9c", roughness: 0.4, coat: 0.3 }) },
  }),
  box_robe: top({
    id: "box_robe", hem: -0.13, flare: 0.03, thick: 0.034,
    torso: fabric("box_robe", [fill("#c21f2b"), poly("#ffd76a", 430, 40, 594, 40, 530, 448, 494, 448), poly("#7d1018", 446, 40, 578, 40, 520, 448, 504, 448), rect("#ffd76a", 0, 414, 1024, 14)], "shine"),
    sleeves: { to: 0.95, flare: 0.02, material: surface({ color: "#c21f2b", roughness: 0.4, coat: 0.4 }), cuff: cloth("#ffd76a") }, collar: { material: cloth("#ffd76a"), kind: "hood" }, belt: cloth("#ffd76a"),
  }),
  // Oficios y carreras
  astronomer: coat({ id: "astronomer", coat: "#1c2250", shirt: "#cfd8ff", pants: "#161b3f", draws: [stars("#ffe08a", 26, 3), line("rgba(200,215,255,.6)", 4, [350, 170, 400, 230, 380, 300, 440, 340]), ...[[350, 170], [400, 230], [380, 300], [440, 340]].map(([x, y]): Draw => disc("#ffffff", x, y, 8))] }),
  mechanic: top({
    id: "mechanic", wrap: false,
    torso: fabric("mechanic", [fill("#c7ccd3"), poly("#24589c", 380, 150, 644, 150, 676, 280, 1024, 300, 1024, 448, 0, 448, 0, 300, 348, 280), rect("#24589c", 390, 40, 30, 120), rect("#24589c", 604, 40, 30, 120), disc("#ffc23a", 405, 164, 12), disc("#ffc23a", 619, 164, 12), pocket("#1d4a86", 512, 190, 120, 74), disc("rgba(30,24,20,.5)", 400, 360, 22), disc("rgba(30,24,20,.4)", 650, 330, 14)]),
    sleeves: { to: 0.55, material: cloth("#c7ccd3"), cuff: cloth("#a8aeb6") }, trousers: { to: 1, flare: 0.01, material: cloth("#24589c") }, belt: leather("#6a3f1d"),
  }),
  welder: top({
    id: "welder", hem: -0.08, thick: 0.034,
    torso: fabric("welder", [fill("#5b6470"), poly("#a4652e", 360, 90, 664, 90, 700, 448, 324, 448), line("#6f4119", 6, [372, 110, 340, 430], [12, 9]), line("#6f4119", 6, [652, 110, 684, 430], [12, 9]), pocket("#8f5524", 512, 260, 150, 80)], "leather"),
    sleeves: { to: 0.95, material: leather("#a4652e"), cuff: leather("#7a4720") }, trousers: { to: 1, material: cloth("#3b424c") }, collar: { material: leather("#7a4720"), kind: "stand" },
  }),
  director: top({
    id: "director", thick: 0.026, decals: undefined,
    torso: fabric("director", [fill("#1d1d22"), poly("#f4f1ea", 446, 40, 578, 40, 536, 448, 488, 448), ...[0, 1, 2, 3].map((i): Draw => rect(i % 2 ? "#1d1d22" : "#f4f1ea", 628 + i * 22, 180, 22, 16)), pocket("#2a2a31", 388, 276, 88, 80), pocket("#2a2a31", 636, 276, 88, 80)]),
    sleeves: { to: 0.95, material: cloth("#1d1d22"), cuff: cloth("#f4f1ea") }, trousers: { to: 1, material: cloth("#5b5f6a") }, collar: { material: cloth("#d3202c"), kind: "stand" },
  }),
  biologist: top({
    id: "biologist", hem: -0.03, thick: 0.028,
    torso: fabric("biologist", [fill("#c8b27a"), seams(), poly("#f4efe0", 446, 40, 578, 40, 512, 170), pocket("#b59d63", 388, 180, 90, 64), pocket("#b59d63", 636, 180, 90, 64), pocket("#b59d63", 388, 300, 96, 84), pocket("#b59d63", 636, 300, 96, 84), poly("#4d9a4a", 620, 196, 652, 176, 660, 214, 628, 226)]),
    sleeves: { to: 0.58, material: cloth("#c8b27a"), cuff: cloth("#a78f58") }, trousers: { to: 0.6, flare: 0.016, material: cloth("#a78f58") }, socks: cloth("#f4efe0"), belt: leather("#6a3f1d"),
  }),
  finance: coat({ id: "finance", coat: "#22416e", shirt: "#ffffff", tie: "#2f9a5a", pants: "#22416e", long: -0.05, draws: [...Array.from({ length: 24 }, (_, i): Draw => line("rgba(255,255,255,.1)", 3, [i * 44, 40, i * 44, 448])), line("#7fe0a0", 6, [610, 200, 630, 188, 646, 196, 668, 168])] }),
  historian: top({
    id: "historian", hem: -0.04, thick: 0.028,
    torso: fabric("historian", [fill("#8a5a34"), poly("#f3e7cc", 440, 40, 584, 40, 512, 200), line("#5a3a1e", 26, [300, 40, 740, 448]), pocket("#75491f", 386, 290, 96, 84), pocket("#75491f", 640, 290, 96, 84), disc("#ffc23a", 520, 246, 16)], "leather"),
    sleeves: { to: 0.95, material: leather("#8a5a34"), cuff: cloth("#f3e7cc") }, trousers: { to: 1, material: cloth("#c9b083") }, collar: { material: cloth("#f3e7cc") }, belt: leather("#4a2c14"),
  }),
  psychologist: top({
    id: "psychologist", hem: -0.05, thick: 0.03,
    torso: fabric("psychologist", [fill("#7d6bc4"), poly("#fdf8ff", 440, 40, 584, 40, 512, 230), line("#5f4ea6", 12, [440, 40, 512, 236, 584, 40]), line("#5f4ea6", 5, [512, 236, 512, 448]), pocket("#6f5db6", 390, 290, 90, 80), pocket("#6f5db6", 634, 290, 90, 80), (ctx) => { ctx.font = "900 78px serif"; ctx.fillStyle = "#ffd76a"; ctx.textAlign = "center"; ctx.fillText("Ψ", 636, 226); }], "wool"),
    sleeves: { to: 0.95, material: cloth("#7d6bc4", { bump: "wool" }), cuff: cloth("#5f4ea6") }, trousers: { to: 1, material: cloth("#4a4560") }, collar: { material: cloth("#fdf8ff") },
  }),
  polyglot: top({
    id: "polyglot", thick: 0.026,
    torso: fabric("polyglot", [fill("#1fa3a0"), ...(["Hola", "Hello", "Olá", "Salut", "Ciao", "你好", "Hallo", "こんにちは"] as const).map((word, i): Draw => text(word, i % 2 ? "#ffffff" : "#ffe08a", 130 + ((i * 211) % 800), 130 + ((i * 83) % 260), 40)), rect("#157a78", 0, 402, 1024, 14)]),
    sleeves: { to: 0.55, flare: 0.012, material: cloth("#ffffff"), cuff: cloth("#157a78") }, trousers: { to: 1, material: cloth("#33405c") }, collar: { material: cloth("#157a78") },
  }),
  coach_pe: top({
    id: "coach_pe", thick: 0.026,
    torso: fabric("coach_pe", [fill("#e2322c"), rect("#ffffff", 0, 170, 1024, 40), rect("#1c2440", 0, 210, 1024, 14), zipper("#ffffff", 50, 430)], "sport"),
    sleeves: { to: 0.95, material: limb("coach:s", fill("#e2322c"), rect("#ffffff", 54, 0, 12, 256), rect("#ffffff", 190, 0, 12, 256)), cuff: cloth("#1c2440") }, trousers: { to: 1, flare: 0.012, material: limb("coach:p", fill("#1c2440"), rect("#ffffff", 54, 0, 12, 256), rect("#ffffff", 190, 0, 12, 256)) }, collar: { material: cloth("#1c2440"), kind: "stand" },
  }),
  robotics: top({
    id: "robotics", thick: 0.03,
    torso: fabric("robotics", [fill("#eef2f6"), poly("#39c6e8", 330, 40, 420, 40, 460, 260, 440, 448, 330, 448), poly("#39c6e8", 694, 40, 604, 40, 564, 260, 584, 448, 694, 448), rect("#1c2733", 440, 190, 144, 96), line("#5ff0c0", 6, [452, 240, 480, 240, 492, 214, 510, 266, 526, 240, 572, 240]), disc("#ff7a1e", 470, 312, 11), disc("#5ff0c0", 512, 312, 11), disc("#ffd23a", 554, 312, 11)], "shine"),
    sleeves: { to: 0.95, material: plastic("#eef2f6"), cuff: lit("#39c6e8", 0.7) }, trousers: { to: 1, material: plastic("#c9d2db") }, collar: { material: lit("#39c6e8", 0.7), kind: "stand" },
  }),
  logistics: top({
    id: "logistics", hem: -0.03, thick: 0.028,
    torso: fabric("logistics", [fill("#8a5a2e"), rect("#ffd23a", 0, 230, 1024, 34), rect("#f4f7f9", 0, 240, 1024, 14), poly("#fff6e2", 446, 40, 578, 40, 512, 150), pocket("#744a22", 390, 290, 90, 76), pocket("#744a22", 634, 290, 90, 76)]),
    sleeves: { to: 0.55, material: cloth("#fff6e2"), cuff: cloth("#ffd23a") }, trousers: { to: 1, material: cloth("#4a3a2c") }, belt: leather("#2c2119"),
  }),
  electrician: top({
    id: "electrician", hem: -0.03, thick: 0.03,
    torso: fabric("electrician", [fill("#24589c"), poly("#ffd23a", 540, 120, 470, 250, 512, 250, 484, 360, 566, 220, 522, 220, 560, 120), rect("#ffd23a", 0, 392, 1024, 16)]),
    sleeves: { to: 0.94, material: cloth("#24589c"), cuff: cloth("#ffd23a") }, trousers: { to: 1, material: cloth("#1b4478") }, collar: { material: cloth("#ffd23a") }, belt: leather("#3a2a1c"),
    extras: (a) => ([1, -1] as const).map((side) => ({ bone: "hips" as const, object: group([new BoxGeometry(0.075, 0.1, 0.04), leather("#6a3f1d")], [new CylinderGeometry(0.009, 0.009, 0.08, 8), plastic(side > 0 ? "#e2322c" : "#ffd23a"), [-0.016, 0.06, 0]], [new CylinderGeometry(0.008, 0.008, 0.07, 8), metal(), [0.016, 0.055, 0]]) as Object3D, at: local(a, "hips", [side * a.mass[0] * 0.74, a.headY - a.mass[1] * 0.86, a.mass[2] * 0.52]) })),
  }),
};

const leafCrown = (material: Material[], count: number, jewels: () => Object3D[]) => crown(() => {
  const parts = group([new TorusGeometry(1.07, 0.045, 8, 60), leather("#6a4422"), [0, 0.4, 0], [Math.PI / 2, 0, 0]], ...jewels());
  const leaf = leafShape();
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * TAU, piece = mesh(leaf, material[i % material.length], [Math.sin(angle) * 1.09, 0.4 + (i % 3) * 0.03, Math.cos(angle) * 1.09], undefined, 1.05 + (i % 4) * 0.14);
    piece.rotation.set(0, angle, 0);
    piece.rotateZ(((i % 3) - 1) * 0.75);
    piece.rotateX(0.2);
    parts.add(piece);
  }
  return parts;
}, ["ornament"]);

export const WORLD_HATS: Record<string, GarmentBuilder> = {
  wizard_hat: crown(() => {
    const felt = card("wizard", [fill("#4b2a8c"), stars("#ffd76a", 16, 5)], 1024, 512), parts = group(
      [lathe([[1.1, 0.34], [1.84, 0.4], [1.87, 0.44], [1.82, 0.47], [1.06, 0.5]], 56), cloth("#3a1f70")],
      [new TorusGeometry(1.05, 0.085, 10, 56), gold(), [0, 0.56, 0], [Math.PI / 2, 0, 0], [1, 1, 1.4]], [new BoxGeometry(0.34, 0.3, 0.08), gold(), [0, 0.57, 1.08], [-0.1, 0, 0]], [new IcosahedronGeometry(0.1, 0), gem("#4ad0ff"), [0, 0.57, 1.14]],
    );
    // Punta doblada en cuatro tramos: se mece al moverse.
    let holder: Group = parts;
    for (let i = 0; i < 4; i += 1) {
      const r0 = [1.05, 0.76, 0.5, 0.27][i], r1 = [0.76, 0.5, 0.27, 0.03][i], h = [0.52, 0.46, 0.4, 0.38][i], next = named(`tip${i}`, new Group());
      next.position.y = i === 0 ? 0.5 : [0.52, 0.46, 0.4][i - 1];
      next.add(mesh(lathe([[r0, -[0.02, 0.17, 0.25, 0.2][i]], [r0, -0.02], [mix(r0, r1, 0.5) * 0.97, h * 0.5], [r1, h + 0.02], ...(i === 3 ? [[0, h + 0.03] as [number, number]] : [])]), felt));
      holder.add(next);
      holder = next;
    }
    return parts;
  }, undefined, (o, m) => { for (let i = 1; i < 4; i += 1) { const part = findPart(o, `tip${i}`); if (part) part.rotation.set(-m.swayZ * 0.3, 0, [0, -0.16, -0.42, -0.62][i] - m.swayX * 0.4 + Math.sin(m.time * 1.6 - i) * 0.04); } }),
  samurai_helmet: crown(() => {
    const lacquer = paint("#a81c22"), parts = group(
      [headVolume("kabuto", (x, y, z) => smax(Math.hypot(x, (y - 0.04) * 0.96, z) - 1.16, 0.26 - y, 0.05), 1.4, 0.05), lacquer], [new SphereGeometry(0.13, 16, 10), gold(), [0, 1.2, 0], undefined, [1, 0.5, 1]],
      [new TorusGeometry(1.15, 0.05, 8, 56), gold(), [0, 0.3, 0], [Math.PI / 2, 0, 0]],
    );
    for (let i = 0; i < 10; i += 1) { const a = (i / 10) * TAU; parts.add(mesh(tube(Array.from({ length: 8 }, (_, k): Vec => { const t = mix(0.24, 1.5, k / 7); return [Math.sin(a) * Math.cos(t) * 1.18, Math.sin(t) * 1.18 + 0.05, Math.cos(a) * Math.cos(t) * 1.18]; }), 0.02, false, 14), gold())); }
    // Láminas que cubren la nuca y cuernos dorados.
    for (let row = 0; row < 3; row += 1) parts.add(mesh(band((a) => (Math.cos(a) < -0.42 ? 0.6 : 1.17 + row * 0.12), () => 0.18 - row * 0.2, () => 0.36 - row * 0.2, 0.05, 90), row % 2 ? lacquer : leather("#7d1016")));
    for (const side of [-1, 1]) parts.add(mesh(tube([[side * 0.16, 0.62, 1.12], [side * 0.5, 0.92, 1.12], [side * 0.72, 1.36, 0.98], [side * 0.66, 1.78, 0.86]], 0.065, false, 30), gold(), undefined, undefined, [1, 1, 0.99]));
    parts.add(mesh(new CylinderGeometry(0.17, 0.17, 0.06, 28), gold(), [0, 0.66, 1.1], [Math.PI / 2 - 0.42, 0, 0]));
    return parts;
  }),
  knight_helmet: crown(() => {
    const steel = metal("#d3dae3"), parts = group(
      [headVolume("knight", (x, y, z) => smax(smax(smin(Math.hypot(x, y, z) - 1.19, ellipsoid([0, -0.4, 0.2], [1.06, 0.62, 1.06])(x, y, z), 0.12), -(Math.hypot(x, y, z) - 1.08), 0.03), Math.max(-0.62 - y, -box([0, -0.12, 1.2], [0.8, 0.42, 0.8], 0.16)(x, y, z)), 0.04), 1.5, 0.05), steel],
      [new CapsuleGeometry(0.07, 1.3, 6, 16), gold(), [0, 0.86, 0.2], [Math.PI / 2 - 0.3, 0, 0]],
    );
    const plumes = named("plume", new Group());
    for (let i = 0; i < 6; i += 1) plumes.add(mesh(new CapsuleGeometry(0.13 - i * 0.008, 0.34, 8, 14), cloth(i % 2 ? "#e2322c" : "#c21f2b"), [0, 0.18 - i * 0.02, -i * 0.17], [-0.5 - i * 0.2, 0, 0]));
    plumes.position.set(0, 1.14, 0.12);
    parts.add(plumes);
    for (const side of [-1, 1]) parts.add(mesh(new CylinderGeometry(0.15, 0.15, 0.08, 20), gold(), [side * 1.16, 0.06, 0.14], [0, 0, Math.PI / 2]));
    return parts;
  }, undefined, (o, m) => { const p = findPart(o, "plume"); if (p) p.rotation.set(-m.swayZ * 0.4 + Math.sin(m.time * 2) * 0.03, 0, -m.swayX * 0.4); }),
  leaf_crown: leafCrown([cloth("#5b9a3a"), cloth("#86b850"), cloth("#3f7a2c")], 26, () => [-0.5, 0, 0.55].map((a, i) => { const f = group(...[0, 1, 2, 3, 4].map((k) => mesh(new SphereGeometry(0.075, 12, 8), plastic(["#ffffff", "#ffd23a", "#ffffff"][i]), [Math.cos((k / 5) * TAU) * 0.1, Math.sin((k / 5) * TAU) * 0.1, 0], undefined, [1, 1, 0.45])), [new SphereGeometry(0.06, 12, 8), plastic("#ff9a1e"), [0, 0, 0.03]]); f.position.set(Math.sin(a) * 1.16, 0.5, Math.cos(a) * 1.16); f.rotation.y = a; return f; })),
  ocean_crown: crown(() => {
    const coral = surface({ color: "#38c0e8", roughness: 0.22, coat: 1 }), parts = group([band(() => 1.06, () => 0.28, () => 0.46, 0.06), gold()]);
    for (let i = -3; i <= 3; i += 1) {
      const a = i * 0.36, tall = 0.78 - Math.abs(i) * 0.1, at: Vec = [Math.sin(a) * 1.08, 0.42, Math.cos(a) * 1.08];
      const wave = mesh(leafShape(), coral, at, undefined, [2, tall * 2.5, 3]);
      wave.rotation.set(-0.12, a, 0, "YXZ");
      parts.add(wave, mesh(new SphereGeometry(0.075, 16, 12), surface({ color: "#fdf6ff", roughness: 0.1, coat: 1 }), [at[0] * 1.03, 0.37, at[2] * 1.03]));
    }
    return parts;
  }, ["ornament"]),
  swim_cap: crown(() => group([headVolume("swim", (x, y, z) => smax(ellipsoid([0, 0.02, 0], [1.08, 1.1, 1.08])(x, y, z), 0.3 - y - z * 0.05, 0.05), 1.3, 0.05), card("swimcap", [fill("#ff6a1e"), rect("#ffffff", 490, 0, 44, 512), rect("#ffffff", 0, 420, 1024, 24)], 1024, 512, "shine")])),
  mech_cap: crown(() => group([headVolume("mechcap", (x, y, z) => smax(ellipsoid([0, 0.02, 0], [1.1, 1.08, 1.1])(x, y, z), 0.28 - y, 0.05), 1.3, 0.05), cloth("#24589c")], [new TorusGeometry(1.085, 0.05, 8, 60), cloth("#e2322c"), [0, 0.32, 0], [Math.PI / 2, 0, 0]], [new CylinderGeometry(0.62, 0.72, 0.06, 40, 1, false, -1.1, 2.2), cloth("#1b4478"), [0, 0.34, 0.78], [0.16, 0, 0], [1.1, 1, 1.05]], [new TorusGeometry(0.13, 0.05, 6, 8), metal(), [0, 0.66, 0.96], [-0.5, 0, 0]])),
  weld_mask: crown(() => {
    const shell = surface({ color: "#2f353d", roughness: 0.42, coat: 0.5 });
    const mask = named("visor", group(
      [headVolume("weldmask", (x, y, z) => smax(smax(smax(ellipsoid([0, -0.06, 0.1], [1.12, 1.06, 1.2])(x, y, z), -ellipsoid([0, -0.06, 0.06], [1.04, 1.0, 1.1])(x, y, z), 0.03), Math.max(0.36 - z, -0.5 - y), 0.05), -box([0, 0.08, 1.2], [0.56, 0.26, 0.5], 0.08)(x, y, z), 0.04), 1.4, 0.05), shell],
      [new BoxGeometry(1.2, 0.6, 0.06), plastic("#17181c"), [0, 0.08, 1.2]], [new BoxGeometry(1.0, 0.42, 0.05), glass("#2fd07a", 0.55), [0, 0.08, 1.23]],
      ...[-0.44, -0.54].map((y) => mesh(new BoxGeometry(0.5, 0.035, 0.06), plastic("#ffb01e"), [0, y, 1.18])),
    ));
    return group(mask, [band(() => 1.07, () => 0.2, () => 0.36, 0.05), leather("#a4652e")], ...[-1, 1].map((side) => mesh(new CylinderGeometry(0.13, 0.13, 0.1, 20), plastic("#ffb01e"), [side * 1.12, 0.24, 0.1], [0, 0, Math.PI / 2])));
  }, undefined, (o, m) => { const v = findPart(o, "visor"); if (v) v.rotation.x = m.power > 0.8 ? 0 : -1.3; }),
};

const ball = (key: string, draws: Draw[], r = 0.15) => palmHeld(() => mesh(new SphereGeometry(r, 32, 24), card(key, draws, 512, 256)), (o, m) => { o.rotation.y = m.time * 0.7 + m.power * 3; }, { sink: 0.06, out: 0.5, reach: 0.45, size: 0.9 });

export const WORLD_HANDS: Record<string, GarmentBuilder> = {
  staff: held(() => group([new CylinderGeometry(0.017, 0.021, 0.72, 12), leather("#7a4a24"), [0, 0.16, 0]], [new TorusGeometry(0.07, 0.018, 8, 24, Math.PI * 1.5), gold(), [0, 0.57, 0], [0, 0, Math.PI * 0.25 + Math.PI]], named("orb", mesh(new IcosahedronGeometry(0.052, 1), gem("#4ad0ff"), [0, 0.57, 0]))), (o, m) => { const p = findPart(o, "orb"); if (p) p.scale.setScalar(1 + Math.sin(m.time * 3) * 0.08 + m.power * 0.3); }),
  fan: held(() => group(...Array.from({ length: 9 }, (_, i) => mesh(new BoxGeometry(0.046, 0.26, 0.006), card(i % 2 ? "fan1" : "fan0", [fill(i % 2 ? "#c12a2a" : "#fdf3dc"), disc(i % 2 ? "#fdf3dc" : "#c12a2a", 128, 70, 30)]), [Math.sin((i - 4) * 0.2) * 0.16, 0.04 + Math.cos((i - 4) * 0.2) * 0.16, 0.002 * i], [0, 0, (4 - i) * 0.2])), [new CylinderGeometry(0.018, 0.018, 0.04, 12), gold(), [0, 0.03, 0.01], [Math.PI / 2, 0, 0]]), undefined, [0, 0, -0.75]),
  shield_round: held(() => group([lathe([[0.18, -0.012], [0.19, 0], [0.17, 0.02], [0.1, 0.044], [0, 0.05]]), card("shield", [fill("#24589c"), rect("#ffd23a", 112, 0, 32, 256)]), [0.02, 0.06, 0.06], [Math.PI / 2, 0, 0]], [new TorusGeometry(0.185, 0.018, 10, 40), metal(), [0.02, 0.06, 0.06]], [new SphereGeometry(0.045, 20, 14), gold(), [0.02, 0.06, 0.1], undefined, [1, 1, 0.7]]), undefined, [0, 0.35, 0], -0.42),
  lyre: held(() => group(...[-1, 1].map((side) => mesh(tube([[0, 0, 0], [side * 0.1, 0.04, 0], [side * 0.11, 0.16, 0], [side * 0.07, 0.26, 0], [side * 0.12, 0.33, 0]], 0.016, false, 30), gold())), [new CylinderGeometry(0.01, 0.01, 0.2, 10), gold(), [0, 0.27, 0], [0, 0, Math.PI / 2]], [new SphereGeometry(0.06, 20, 14), gold(), [0, 0.03, 0], undefined, [1.2, 0.8, 0.5]], ...[-2, -1, 0, 1, 2].map((i) => mesh(new CylinderGeometry(0.0025, 0.0025, 0.22, 5), metal(), [i * 0.024, 0.16, 0.01]))), undefined, [0, 0, -0.2], 0.05),
  shell: palmHeld(() => group(...Array.from({ length: 9 }, (_, i) => mesh(new CapsuleGeometry(0.02, 0.17, 6, 10), surface({ color: i % 2 ? "#ffb7c4" : "#ffe3e0", roughness: 0.25, coat: 0.8 }), [Math.sin((i - 4) * 0.2) * 0.1, 0.05 + Math.cos((i - 4) * 0.2) * 0.1, -Math.abs(i - 4) * 0.004], [0, 0, (4 - i) * 0.2])), [new SphereGeometry(0.036, 18, 14), surface({ color: "#fdf6ff", roughness: 0.08, coat: 1 }), [0, 0.06, 0.045]]), undefined, { yaw: 0.3, out: 0.8, reach: 0.15 }),
  basket_ball: ball("basket", [fill("#e8722a"), line("#2a1a14", 7, [0, 128, 512, 128]), ...[0, 128, 256, 384].map((x): Draw => line("#2a1a14", 7, [x + 4, 0, x + 4, 256])), ...[64, 320].map((x): Draw => (ctx) => { ctx.beginPath(); ctx.ellipse(x, 128, 44, 96, 0, 0, TAU); ctx.lineWidth = 7; ctx.strokeStyle = "#2a1a14"; ctx.stroke(); })]),
  racket: held(() => group([new CylinderGeometry(0.015, 0.018, 0.2, 14), leather("#1c2440"), [0, 0, 0]], [new TorusGeometry(0.105, 0.013, 10, 40), paint("#2f9a5a"), [0, 0.25, 0], undefined, [1, 1.22, 1]], ...[-1, 1].map((side) => mesh(tube([[0, 0.09, 0], [side * 0.05, 0.13, 0], [side * 0.08, 0.17, 0]], 0.009, false, 10), paint("#2f9a5a"))), ...[-3, -2, -1, 0, 1, 2, 3].flatMap((i) => [mesh(new CylinderGeometry(0.0018, 0.0018, 0.22 * Math.sqrt(1 - (i / 4) ** 2), 4), plastic("#ffffff"), [i * 0.026, 0.25, 0]), mesh(new CylinderGeometry(0.0018, 0.0018, 0.2 * Math.sqrt(1 - (i / 4.2) ** 2), 4), plastic("#ffffff"), [0, 0.25 + i * 0.031, 0], [0, 0, Math.PI / 2])]), [new SphereGeometry(0.036, 18, 14), cloth("#d8f23a", { bump: "wool" }), [0.15, 0.33, 0.04]])),
  box_gloves: gloves({ material: surface({ color: "#d3202c", roughness: 0.28, coat: 0.8 }), cuff: cloth("#ffffff"), thick: 0.05, long: 0.3 }),
  telescope: held(() => { const t = group([new CylinderGeometry(0.052, 0.044, 0.24, 24), paint("#22306e"), [0, 0.1, 0]], [new CylinderGeometry(0.036, 0.034, 0.16, 24), gold(), [0, -0.09, 0]], [new CylinderGeometry(0.06, 0.06, 0.03, 24), gold(), [0, 0.22, 0]], [new CylinderGeometry(0.05, 0.05, 0.006, 24), glass("#a9d8ff", 0.6), [0, 0.236, 0]], [new CylinderGeometry(0.03, 0.022, 0.04, 20), plastic("#17181c"), [0, -0.18, 0]]); return group(t).translateY(0.04) as Object3D; }, undefined, [0.5, 0, -0.65], -0.1),
  tire: held(() => group([new TorusGeometry(0.12, 0.052, 16, 40), surface({ color: "#1d1e22", roughness: 0.85, bump: "leather" }), [0.03, 0.1, 0.05]], [new CylinderGeometry(0.082, 0.082, 0.05, 28), metal(), [0.03, 0.1, 0.05], [Math.PI / 2, 0, 0]], ...[0, 1, 2, 3, 4].map((i) => mesh(new CylinderGeometry(0.012, 0.012, 0.06, 6), plastic("#3a3d44"), [0.03 + Math.cos((i / 5) * TAU) * 0.045, 0.1 + Math.sin((i / 5) * TAU) * 0.045, 0.05], [Math.PI / 2, 0, 0])))),
  torch: held(() => group([new CylinderGeometry(0.018, 0.02, 0.2, 14), leather("#a4652e"), [0, 0.02, 0]], [tube([[0, 0.12, 0], [0, 0.2, 0], [0.03, 0.26, 0.04], [0.07, 0.28, 0.09]], 0.012, false, 20), metal()], named("spark", group([new ConeGeometry(0.02, 0.1, 12), lit("#6ad8ff", 1.8), [0.1, 0.285, 0.135], [Math.PI / 2 - 0.2, 0, -0.75]], [new SphereGeometry(0.018, 10, 8), lit("#fff6c0", 2), [0.085, 0.283, 0.11]]))), (o, m) => { const s = findPart(o, "spark"); if (s) s.visible = Math.sin(m.time * 31) > -0.75; }),
  clapper: palmHeld(() => { const stripes = [0, 1, 2, 3, 4, 5].map((i): Draw => poly(i % 2 ? "#17181c" : "#ffffff", i * 50 - 20, 0, i * 50 + 30, 0, i * 50, 256, i * 50 - 50, 256)); return group([new BoxGeometry(0.28, 0.18, 0.018), card("clap", [fill("#1d1e24"), text("ACCIÓN", "#ffffff", 128, 90, 44), line("#ffffff", 4, [20, 120, 236, 120]), text("7", "#ffd23a", 70, 190, 70), text("1", "#ffd23a", 186, 190, 70)]), [0.03, 0.08, 0.03]], named("arm", group([new BoxGeometry(0.28, 0.04, 0.02), card("clapbar", stripes), [0.14, 0.02, 0]]))); }, (o, m) => { const a = findPart(o, "arm"); if (a) { a.position.set(-0.11, 0.17, 0.03); a.rotation.z = 0.16 + Math.max(0, Math.sin(m.time * 1.3)) * 0.2 + m.power * 0.3; } }, { yaw: 0.35, out: 1, reach: 0.15, size: 0.9 }),
  net: held(() => group([new CylinderGeometry(0.011, 0.013, 0.44, 12), paint("#a4652e"), [0, 0.06, 0]], [new TorusGeometry(0.095, 0.009, 8, 32), metal(), [0, 0.37, 0], [0.4, 0, 0]], [new ConeGeometry(0.092, 0.2, 24, 4, true), surface({ color: "#f4fff0", transparent: true, opacity: 0.5, roughness: 0.8, side: 2 }), [0, 0.33, -0.1], [-1.2, 0, 0]], named("bug", group(...[-1, 1].map((side) => mesh(new SphereGeometry(0.03, 12, 8), plastic("#ff8a1e"), [side * 0.026, 0, 0], [0, side * 0.5, 0], [1, 1.2, 0.15])), [new CapsuleGeometry(0.006, 0.04, 4, 8), plastic("#2a1a14")]))), (o, m) => { const b = findPart(o, "bug"); if (b) { b.position.set(0.13 + Math.sin(m.time * 1.4) * 0.05, 0.42 + Math.cos(m.time * 1.9) * 0.04, 0.08); b.children.slice(0, 2).forEach((w, i) => { w.rotation.y = (i ? 1 : -1) * (0.5 + Math.sin(m.time * 16) * 0.6); }); } }),
  chart: palmHeld(() => group([new BoxGeometry(0.27, 0.2, 0.014), card("chart", [fill("#ffffff"), ...[60, 96, 80, 130, 168].map((h, i): Draw => rect(["#3aa8e0", "#2f9a5a"][i % 2], 26 + i * 44, 232 - h, 30, h)), line("#ff7a1e", 9, [36, 150, 84, 118, 128, 132, 172, 84, 224, 44])]), [0.03, 0.1, 0.03]], [new BoxGeometry(0.29, 0.22, 0.01), plastic("#22416e"), [0.03, 0.1, 0.022]]), undefined, { yaw: 0.35, out: 1, reach: 0.15, size: 0.9 }),
  magnifier: held(() => group([new CylinderGeometry(0.016, 0.02, 0.18, 14), leather("#6a3f1d"), [0, 0.0, 0]], [new TorusGeometry(0.085, 0.014, 10, 36), gold(), [0, 0.18, 0]], [new CylinderGeometry(0.08, 0.08, 0.01, 32), glass("#cfeef0", 0.34), [0, 0.18, 0], [Math.PI / 2, 0, 0]])),
  notebook: palmHeld(() => group([new BoxGeometry(0.19, 0.25, 0.03), leather("#5f4ea6"), [0.02, 0.09, 0]], [new BoxGeometry(0.18, 0.235, 0.024), plastic("#fffaf0"), [0.03, 0.09, 0]], ...Array.from({ length: 6 }, (_, i) => mesh(new TorusGeometry(0.018, 0.004, 6, 14), metal(), [-0.075, 0.0 + i * 0.037, 0], [Math.PI / 2, 0, 0])), [new CylinderGeometry(0.007, 0.007, 0.2, 8), plastic("#ffc23a"), [0.1, 0.12, 0.024], [0, 0, 0.25]]), undefined, { yaw: 0.35, out: 0.7, reach: 0.15 }),
  globe: palmHeld(() => group(named("earth", mesh(new SphereGeometry(0.115, 32, 24), card("globe", [fill("#3aa8e8"), ...[[60, 90, 44, 50], [90, 160, 26, 44], [250, 80, 60, 36], [270, 150, 36, 50], [390, 90, 70, 44], [440, 180, 34, 22]].map(([x, y, w, h]): Draw => (ctx) => { ctx.beginPath(); ctx.ellipse(x, y, w, h, 0.3, 0, TAU); ctx.fillStyle = "#5fb84a"; ctx.fill(); })], 512, 256, "shine"), [0.02, 0.15, 0.03])), [new TorusGeometry(0.135, 0.009, 8, 36, Math.PI * 1.1), gold(), [0.02, 0.15, 0.03], [0, 0, -1.9]], [new CylinderGeometry(0.05, 0.06, 0.02, 24), paint("#7a4220"), [0.02, 0.0, 0.03]]), (o, m) => { const e = findPart(o, "earth"); if (e) e.rotation.y = m.time * 0.6; }, { yaw: 0.25, out: 0.75, reach: 0.02, sink: 0.12, size: 0.95 }),
  robot: palmHeld(() => group([new BoxGeometry(0.13, 0.1, 0.1), plastic("#eef2f6"), [0.02, 0.14, 0.03]], [new BoxGeometry(0.1, 0.055, 0.01), plastic("#1c2733"), [0.02, 0.145, 0.082]], named("eyes", group(...[-1, 1].map((side) => mesh(new SphereGeometry(0.011, 10, 8), lit("#5ff0c0", 1.8), [0.02 + side * 0.024, 0.146, 0.088])))), [new BoxGeometry(0.1, 0.085, 0.075), plastic("#39c6e8"), [0.02, 0.045, 0.03]], [new CylinderGeometry(0.004, 0.004, 0.05, 6), metal(), [0.02, 0.21, 0.03]], [new SphereGeometry(0.012, 10, 8), lit("#ff7a1e", 1.6), [0.02, 0.24, 0.03]], ...[-1, 1].map((side) => mesh(new CapsuleGeometry(0.014, 0.05, 4, 10), metal(), [0.02 + side * 0.07, 0.05, 0.03], [0, 0, side * 0.4]))), (o, m) => { const e = findPart(o, "eyes"); if (e) e.scale.y = Math.sin(m.time * 1.1) > 0.97 ? 0.15 : 1; }, { yaw: 0.3, out: 0.5, reach: 0.2 }),
  parcel: palmHeld(() => group([new BoxGeometry(0.25, 0.19, 0.19), card("parcel", [fill("#c99556"), rect("#e8c78a", 104, 0, 48, 256), rect("#ffffff", 168, 150, 66, 56), ...[0, 1, 2, 3, 4].map((i): Draw => rect("#17181c", 178 + i * 10, 160, 4 + (i % 2) * 3, 34))]), [0.03, 0.08, 0.05]]), undefined, { yaw: 0.35, out: 1, reach: 0.4, size: 0.85 }),
  bulb: palmHeld(() => group([new SphereGeometry(0.075, 28, 20), surface({ color: "#fff2b0", emissive: "#ffd23a", emissiveIntensity: 0.9, roughness: 0.08, coat: 1 }), [0, 0.2, 0], undefined, [1, 1.12, 1]], [new CylinderGeometry(0.034, 0.042, 0.06, 20), surface({ color: "#fff2b0", emissive: "#ffd23a", emissiveIntensity: 0.7, roughness: 0.1 }), [0, 0.12, 0]], ...[0, 1, 2].map((i) => mesh(new TorusGeometry(0.03, 0.008, 8, 24), metal(), [0, 0.08 - i * 0.018, 0], [Math.PI / 2, 0, 0])), [new SphereGeometry(0.018, 12, 8), plastic("#17181c"), [0, 0.02, 0]]), undefined, { out: 0.15, reach: 0.1, sink: 0.08 }),
};

