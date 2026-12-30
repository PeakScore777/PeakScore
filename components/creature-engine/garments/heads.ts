import {
  BoxGeometry, CapsuleGeometry, CatmullRomCurve3, ConeGeometry, CylinderGeometry, ExtrudeGeometry, Group, IcosahedronGeometry, LatheGeometry,
  Shape, SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3, type Material, type Object3D,
} from "three";

import { band, crown, fabric, fill, findPart, headVolume, line, named, spark, poly, rect, text, type Draw } from "../kit";
import { cloth, gem, glass, gold, leather, lit, metal, paint, plastic, surface } from "../materials";
import { box, capsule, clamp, ellipsoid, mix, smax, smin, smoothstep, type Field, type Vec } from "../sdf";
import { group, mesh, type GarmentBuilder } from "../wear";

const TAU = Math.PI * 2;
/** Todo se diseña sobre una cabeza de radio 1; mirar al frente es +z. */

/** Perfil de torno de abajo arriba: la cara visible queda por fuera. */
const lathe = (points: [number, number][], segments = 56) => new LatheGeometry(points.map(([r, y]) => new Vector2(Math.max(r, 0.0001), y)), segments);
const tube = (points: readonly Vec[], radius: number, closed = false, segments = 60) =>
  new TubeGeometry(new CatmullRomCurve3(points.map((p) => new Vector3(...p)), closed), segments, radius, 8, closed);
const wrap = (key: string, draws: Draw[], finish: Parameters<typeof fabric>[2] = "cloth", w = 1024, h = 512, glow = 0) => fabric(`hat:${key}`, draws, finish, w, h, glow);

/** Costuras o cordones que siguen la cúpula de una gorra. */
const domeSeam = (r: number, from: number, angle: number) => {
  const points: [number, number, number][] = [];
  for (let i = 0; i <= 10; i += 1) {
    const t = mix(from, Math.PI / 2, i / 10);
    points.push([Math.cos(t) * Math.sin(angle) * r, Math.sin(t) * r, Math.cos(t) * Math.cos(angle) * r]);
  }
  return tube(points, 0.012, false, 16);
};

/* ---------- sombreros de ala ---------- */

interface Brimmed {
  material: Material;
  ribbon: Material;
  /** Copa: radio arriba, altura y hendidura. */
  topR: number;
  height: number;
  dent: number;
  brim: number;
  /** Cuánto se levanta el borde del ala. */
  curl: number;
  sideCurl?: number;
  extra?: Object3D[];
}
const brimmed = ({ material, ribbon, topR, height, dent, brim, curl, sideCurl = 0, extra = [] }: Brimmed) => {
  const base = 0.4;
  const hat = lathe([[0, base + height - dent], [topR * 0.55, base + height - dent * 0.7], [topR * 0.88, base + height], [topR, base + height - 0.05], [topR + 0.05, base + height - 0.16], [1.06, base + 0.06], [1.1, base], [1.12, base - 0.03]].reverse() as [number, number][]);
  const under = lathe([[brim, base + curl], [brim - 0.02, base + curl - 0.035], [mix(1.1, brim, 0.5), base - 0.05 + curl * 0.28], [1.0, base - 0.05]].reverse() as [number, number][]);
  const wing = lathe([[1.08, base], [mix(1.1, brim, 0.5), base + curl * 0.28], [brim, base + curl]].reverse() as [number, number][]);
  for (const geometry of [under, wing]) {
    const p = geometry.getAttribute("position");
    for (let i = 0; i < p.count; i += 1) {
      const x = p.getX(i), r = Math.hypot(x, p.getZ(i));
      if (r > 1.12) p.setY(i, p.getY(i) + ((x / r) ** 2) * sideCurl * smoothstep(1.1, brim, r));
    }
    geometry.computeVertexNormals();
  }
  return group([hat, material], [under, material], [wing, material], [lathe([[1.115, base], [1.1, base + 0.17], [1.07, base + 0.17]]), ribbon], ...extra);
};

/** Trenza de caña flecha con pintas negras: bandas que alternan sobre fondo crema. */
const vueltiao: Draw[] = [
  fill("#f1e3bd"),
  ...[0, 88, 176, 264, 352, 440].map((y): Draw => (ctx) => {
    rect("#1c1411", 0, y, 1024, 34)(ctx);
    for (let x = 0; x < 1024; x += 64) {
      poly("#f1e3bd", x + 6, y + 30, x + 32, y + 5, x + 58, y + 30, x + 44, y + 30, x + 32, y + 18, x + 20, y + 30)(ctx);
      rect("#1c1411", x + 20, y + 50, 24, 10)(ctx);
      rect("#1c1411", x + 27, y + 43, 10, 24)(ctx);
    }
    line("rgba(110,80,40,.5)", 2, [0, y + 78, 1024, y + 78], [8, 6])(ctx);
  }),
];

/* ---------- cascos ---------- */

type Marks = { key: string; shell: Draw[]; trim: string; visor: string; tint: number; finish?: "shine" | "metal"; glow?: number };

/** Hueco de la visera en la carcasa: ancho, alto y redondeo. */
const opening: Field = (x, y, z) => box([0, -0.07, 1.1], [0.86, 0.39, 0.9], 0.24)(x, y, z);

const fullShell = () => headVolume("full", (x, y, z) => {
  const outer = smin(ellipsoid([0, 0.02, 0], [1.2, 1.2, 1.2])(x, y, z), ellipsoid([0, -0.54, 0.42], [0.86, 0.4, 0.94])(x, y, z), 0.2);
  const inner = smin(ellipsoid([0, 0, 0], [1.075, 1.08, 1.075])(x, y, z), ellipsoid([0, -0.4, 0.16], [0.98, 0.7, 0.98])(x, y, z), 0.16);
  const shell = smax(outer, -inner, 0.05);
  // Los brazos salen por debajo: el borde inferior solo baja en la mentonera.
  return smax(smax(shell, -opening(x, y, z), 0.05), -0.46 - 0.42 * smoothstep(0.1, 0.8, z) - y, 0.05);
}, 1.5, 0.05);

const visorPatch = (r: number, half = 0.92, from = 1.24, span = 0.88) => new SphereGeometry(r, 48, 20, Math.PI / 2 - half, half * 2, from, span);

/** Casco integral: carcasa cerrada, ventilaciones, bisagras, correa y visera que se levanta. */
const fullHelmet = ({ key, shell, trim, visor, tint, finish = "shine", glow = 0 }: Marks): GarmentBuilder =>
  crown(() => {
    const trimPaint = plastic(trim, { roughness: 0.35 });
    const dark = plastic("#141416", { roughness: 0.6 });
    const visorGroup = named("visor", group(
      [visorPatch(1.225), glass(visor, tint), undefined, undefined, [1, 1, 1.02]],
      [tube(Array.from({ length: 13 }, (_, i) => { const t = mix(-0.92, 0.92, i / 12); return [Math.sin(t) * 1.17, 0.4, Math.cos(t) * 1.17] as [number, number, number]; }), 0.026, false, 40), dark],
      [new BoxGeometry(0.16, 0.05, 0.05), trimPaint, [0, -0.52, 1.12]],
    ));
    const parts = group(
      [fullShell(), wrap(key, shell, finish, 1024, 512, glow)], visorGroup,
    );
    for (const side of [-1, 1]) {
      parts.add(
        mesh(new CylinderGeometry(0.17, 0.19, 0.07, 28), trimPaint, [side * 1.2, -0.06, 0.12], [0, 0, Math.PI / 2]),
        mesh(new CylinderGeometry(0.07, 0.07, 0.09, 6), metal(), [side * 1.21, -0.06, 0.12], [0, 0, Math.PI / 2]),
        // Tomas de aire en la mentonera y en la coronilla.
        mesh(new CapsuleGeometry(0.045, 0.16, 6, 12), dark, [side * 0.36, -0.68, 1.25], [0, side * 0.35, Math.PI / 2 + side * 0.25]),
        mesh(new CapsuleGeometry(0.05, 0.24, 6, 12), dark, [side * 0.34, 1.0, 0.6], [0.95, 0, 0], [1, 1, 0.5]),
      );
    }
    for (let i = -1; i <= 1; i += 1) parts.add(mesh(new BoxGeometry(0.12, 0.028, 0.05), dark, [i * 0.16, -0.62, 1.345]));
    // Alerón trasero.
    parts.add(mesh(new CapsuleGeometry(0.05, 0.62, 6, 16), trimPaint, [0, 0.56, -1.1], [0, 0, Math.PI / 2], [1, 1, 1.9]));
    return parts;
  }, ["flame", "ornament"], (object, m) => {
    const visorGroup = findPart(object, "visor");
    if (visorGroup) visorGroup.rotation.x = -m.visor * 0.98;
  });

const stripe = (color: string, x: number, w: number): Draw => rect(color, x, 0, w, 512);
const flash = (color: string, ...points: number[]): Draw => (ctx) => {
  poly(color, ...points)(ctx);
  poly(color, ...points.map((v, i) => (i % 2 ? v : 1024 - v)))(ctx);
};

const openHelmet = (key: string, field: Field, material: Material, extras: () => Object3D[], hides: Parameters<typeof crown>[1] = ["flame", "ornament"], tick?: Parameters<typeof crown>[2]): GarmentBuilder =>
  crown(() => group([headVolume(key, field, 1.65, 0.052), material], ...extras()), hides, tick);

const strap = (color: string) => [-1, 1].map((side) => mesh(tube([[side * 1.04, 0.1, 0.28], [side * 1.03, -0.26, 0.42], [side * 0.72, -0.58, 0.72], [0, -0.68, 0.94]], 0.03, false, 24), cloth(color)));

const dome = (r: number, cut: number, thickness = 0.1): Field => (x, y, z) => smax(smax(Math.hypot(x, y, z) - r, -(Math.hypot(x, y, z) - r + thickness), 0.03), cut - y, 0.04);

/* ---------- coronas ---------- */

const peaks = (count: number, sharp: number, low: number, high: number) => (angle: number) => {
  const wave = Math.abs(Math.cos((angle * count) / 2 + (count % 2 ? Math.PI / 2 : 0)));
  const front = 1 + 0.35 * Math.pow(Math.max(0, -Math.cos(angle)), 3);
  return low + (high - low) * Math.pow(wave, sharp) * front;
};
const kingCrown = (material: Material, jewels: string[]) => {
  const count = 8;
  const height = peaks(count, 2.6, 0.62, 1.12);
  const rim = band((_, t) => 1.0 + t * 0.12, () => 0.3, height, 0.075, 192);
  const parts = group([rim, material], [new TorusGeometry(1.06, 0.055, 12, 80), material, [0, 0.33, 0], [Math.PI / 2, 0, 0]], [new TorusGeometry(1.07, 0.035, 10, 80), material, [0, 0.56, 0], [Math.PI / 2, 0, 0]]);
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * TAU;
    const x = Math.sin(angle), z = Math.cos(angle), front = i === 0;
    const y = height(Math.PI - angle);
    parts.add(
      mesh(new IcosahedronGeometry(front ? 0.14 : 0.09, 0), gem(jewels[i % jewels.length]), [x * 1.19, 0.45, z * 1.19], [0, angle, 0], [1, 1.25, 0.6]),
      mesh(new SphereGeometry(0.068, 16, 12), material, [x * 1.17, y + 0.04, z * 1.17]),
    );
  }
  return parts;
};

const leafShape = () => {
  const shape = new Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(0.13, 0.14, 0, 0.42);
  shape.quadraticCurveTo(-0.13, 0.14, 0, 0);
  return new ExtrudeGeometry(shape, { depth: 0.02, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 8 });
};
const laurel = (material: Material) => {
  const parts = group([tube(Array.from({ length: 25 }, (_, i) => { const t = 0.34 + (i / 24) * (TAU - 0.68); return [Math.sin(t) * 1.09, 0.4 + 0.1 * Math.cos(t), Math.cos(t) * 1.09] as [number, number, number]; }), 0.03), material]);
  const leaf = leafShape();
  for (const side of [-1, 1]) for (let i = 0; i < 10; i += 1) for (const row of [0, 1]) {
    const angle = side * (0.36 + i * 0.27);
    const piece = mesh(leaf, material, [Math.sin(angle) * 1.1, 0.4 + 0.1 * Math.cos(angle), Math.cos(angle) * 1.1], undefined, 0.9 + (i % 3) * 0.06);
    piece.rotation.set(0, angle, 0);
    piece.rotateX(row ? 0.5 : 0.12);
    piece.rotateZ(side * (row ? 0.35 : 1.25));
    parts.add(piece);
  }
  parts.add(mesh(new IcosahedronGeometry(0.12, 0), gem("#e4262f"), [0, 0.52, 1.1], undefined, [1, 1.3, 0.6]));
  return parts;
};

/* ---------- gorras y gorros ---------- */

const brimPlate = (key: string, length: number, drop: number) => headVolume(`brim:${key}:${length}:${drop}`, (x, y, z) => {
  const outline = Math.hypot(x / 0.94, (z - 0.72) / length) - 0.86;
  const bend = 0.3 - drop * clamp(z - 0.9, 0, 1) - x * x * 0.17;
  return smax(smax(outline * 0.8, Math.abs(y - bend) - 0.032, 0.03), 1.02 - Math.hypot(x, z), 0.02) * 0.8;
}, 1.75, 0.045);

const cap = (key: string, draws: Draw[], brimColor: string, button: string, emblem?: Object3D) => crown(() => {
  const parts = group(
    [headVolume("capdome", (x, y, z) => smax(ellipsoid([0, 0.02, 0], [1.1, 1.14, 1.1])(x, y, z), 0.26 - y, 0.05), 1.3, 0.05), wrap(key, draws)],
    [brimPlate("cap", 0.86, 0.26), cloth(brimColor)], [new SphereGeometry(0.08, 16, 10), cloth(button), [0, 1.16, 0], undefined, [1, 0.6, 1]],
    [new TorusGeometry(1.085, 0.03, 8, 64), cloth(brimColor), [0, 0.3, 0], [Math.PI / 2, 0, 0]],
  );
  for (let i = 0; i < 6; i += 1) parts.add(mesh(domeSeam(1.125, 0.28, (i / 6) * TAU + Math.PI / 6), cloth(brimColor)));
  if (emblem) parts.add(emblem.clone());
  return parts;
});

const beanie = (key: string, draws: Draw[], pom: Material, cuff: Material) => crown(() => group(
  [headVolume("beanie", (x, y, z) => smax(smin(ellipsoid([0, 0.06, 0], [1.12, 1.22, 1.12])(x, y, z), ellipsoid([0, 0.9, -0.1], [0.6, 0.5, 0.6])(x, y, z), 0.2), 0.2 - y, 0.05), 1.55, 0.055), wrap(key, draws, "wool")],
  [new TorusGeometry(1.06, 0.125, 14, 64), cuff, [0, 0.3, 0], [Math.PI / 2, 0, 0], [1, 1, 1.5]], [new IcosahedronGeometry(0.27, 3), pom, [0, 1.46, -0.1]],
));

const officerCap = (top: string, bandColor: string, emblem: string) => crown(() => group(
  [lathe([[0, 1.02], [0.9, 1.06], [1.34, 0.98], [1.4, 0.88], [1.3, 0.76], [1.12, 0.62], [1.1, 0.3]].reverse() as [number, number][]), cloth(top)],
  [lathe([[1.12, 0.3], [1.135, 0.46], [1.13, 0.6]]), cloth(bandColor)], [new TorusGeometry(1.36, 0.028, 8, 64), cloth(bandColor), [0, 0.93, 0], [Math.PI / 2, 0, 0]],
  [brimPlate("officer", 0.68, 0.5), paint("#12131a")], [tube(Array.from({ length: 11 }, (_, i) => { const t = mix(-1.15, 1.15, i / 10); return [Math.sin(t) * 1.16, 0.37, Math.cos(t) * 1.16] as [number, number, number]; }), 0.028), gold()],
  [new CylinderGeometry(0.15, 0.15, 0.05, 28), gold(), [0, 0.62, 1.2], [Math.PI / 2 - 0.2, 0, 0]], [new IcosahedronGeometry(0.08, 0), gem(emblem), [0, 0.63, 1.24]],
  ...[-1, 1].map((side) => mesh(new CapsuleGeometry(0.035, 0.26, 4, 10), gold(), [side * 0.28, 0.64, 1.16], [0, side * 0.25, Math.PI / 2 - side * 0.15], [1, 1, 0.6])),
));

const headphones = (shell: Material, pad: Material, accent: Material, mic: boolean) => crown(() => {
  const parts = group([new TorusGeometry(1.17, 0.075, 12, 48, Math.PI), shell, [0, 0.02, 0]], [new TorusGeometry(1.1, 0.055, 10, 40, Math.PI * 0.6), pad, [0, 0.02, 0], [0, 0, Math.PI * 0.2]]);
  for (const side of [-1, 1]) parts.add(
    mesh(new CylinderGeometry(0.36, 0.4, 0.2, 36), shell, [side * 1.18, -0.08, 0], [0, 0, (side * -Math.PI) / 2]), mesh(new TorusGeometry(0.31, 0.105, 14, 36), pad, [side * 1.07, -0.08, 0], [0, Math.PI / 2, 0]),
    mesh(new TorusGeometry(0.25, 0.028, 8, 36), accent, [side * 1.285, -0.08, 0], [0, Math.PI / 2, 0]), mesh(new CylinderGeometry(0.12, 0.12, 0.04, 24), accent, [side * 1.285, -0.08, 0], [0, 0, Math.PI / 2]),
  );
  if (mic) parts.add(mesh(tube([[1.2, -0.2, 0.12], [1.12, -0.52, 0.62], [0.72, -0.62, 1.0]], 0.028, false, 24), pad), mesh(new CapsuleGeometry(0.065, 0.08, 6, 14), pad, [0.68, -0.63, 1.03], [0, 0.6, Math.PI / 2]));
  return parts;
}, []);

export const HATS: Record<string, GarmentBuilder> = {
  // Clásica
  cap: cap("cap", [fill("#ff8a1a"), rect("#e56e06", 0, 330, 1024, 20)], "#e56e06", "#ffffff", mesh(leafShape(), cloth("#ffffff"), [0, 0.44, 1.06], [-0.42, 0, 0], [1.25, 1, 1])),
  beanie: beanie("beanie", [fill("#c8322b"), rect("#f6ead6", 0, 108, 1024, 34), rect("#f6ead6", 0, 170, 1024, 12)], cloth("#f6ead6", { bump: "wool" }), cloth("#f6ead6", { bump: "knit" })),
  grad: crown(() => group(
    [headVolume("gradcap", (x, y, z) => smax(ellipsoid([0, 0, 0], [1.1, 1.12, 1.1])(x, y, z), 0.28 - y, 0.04), 1.3, 0.055), cloth("#1e1c22")],
    [new BoxGeometry(2.3, 0.075, 2.3), cloth("#1e1c22"), [0, 1.16, 0], [0, Math.PI / 4, 0]], [new BoxGeometry(2.34, 0.03, 2.34), gold(), [0, 1.13, 0], [0, Math.PI / 4, 0]], [new CylinderGeometry(0.09, 0.09, 0.06, 18), gold(), [0, 1.22, 0]],
    named("tassel", (() => { const t = group([tube([[0, 0.02, 0], [0.5, 0.05, 0.42], [1.02, 0, 0.86], [1.08, -0.34, 0.92]], 0.022, false, 24), gold()], [new SphereGeometry(0.075, 14, 10), gold(), [1.08, -0.36, 0.92]], [new ConeGeometry(0.12, 0.36, 14), gold({ roughness: 0.6 }), [1.08, -0.56, 0.92]]); t.position.y = 1.22; return t; })()),
  ), undefined, (o, m) => { const t = findPart(o, "tassel"); if (t) t.rotation.set(m.swayZ * 0.6, m.swayX * 0.8 + Math.sin(m.time * 1.7) * 0.05, -m.swayX * 0.4); }),
  crown: crown(() => kingCrown(gold(), ["#e4262f", "#ffb02e", "#e4262f", "#fff1c9"]), ["layers", "ornament"]),

  // Colombia
  aguadeno: crown(() => brimmed({ material: wrap("palm", [fill("#f4ead0")], "cloth"), ribbon: cloth("#17120f"), topR: 0.84, height: 0.72, dent: 0.2, brim: 1.72, curl: 0.06, sideCurl: 0.16 })),
  vueltiao: crown(() => { const m = surface({ map: wrap("vueltiao", vueltiao).map, roughness: 0.8, bump: "straw", repeat: 4 }); return brimmed({ material: m, ribbon: cloth("#1c1411"), topR: 0.86, height: 0.62, dent: 0.13, brim: 1.95, curl: 0.24, sideCurl: 0.2 }); }),
  explorer: crown(() => brimmed({
    material: leather("#8a5a30"), ribbon: leather("#4a2c14"), topR: 0.8, height: 0.66, dent: 0.22, brim: 1.78, curl: 0.1, sideCurl: 0.24,
    extra: [["#d9232e", 0], ["#ffc81c", 0.12], ["#0d4bb0", 0.24]].map(([color, shift]) => mesh(leafShape(), cloth(color as string), [1.08, 0.5, 0.18 - (shift as number)], [-0.3 - (shift as number), 0.5, -0.32], [1.1, 2.1 - (shift as number), 1])),
  })),
  cumbia: crown(() => { const m = surface({ map: wrap("vueltiao", vueltiao).map, roughness: 0.8, bump: "straw", repeat: 4 }); return brimmed({ material: m, ribbon: cloth("#d3202c"), topR: 0.84, height: 0.6, dent: 0.12, brim: 1.8, curl: 0.2, sideCurl: 0.3 }); }),

  // Automovilismo, moto, kart
  race_helmet: fullHelmet({ key: "race", trim: "#17181c", visor: "#2b1a12", tint: 0.21, shell: [fill("#f7f4ee"), flash("#d11f2a", 0, 0, 512, 0, 512, 120, 390, 130, 300, 190, 210, 300, 0, 330), flash("#17181c", 0, 340, 200, 312, 290, 210, 306, 226, 220, 350, 0, 380), stripe("#ffffff", 486, 52), flash("#17181c", 300, 420, 512, 440, 512, 470, 280, 470), text("RACING", "#ffffff", 512, 104, 46, "#17181c")] }),
  kart_helmet: fullHelmet({ key: "kart", trim: "#e23b1c", visor: "#241a12", tint: 0.19, shell: [fill("#ffc31f"), stripe("#1b1c22", 440, 144), stripe("#e23b1c", 460, 104), flash("#1b1c22", 0, 260, 300, 330, 300, 380, 0, 330), flash("#e23b1c", 0, 350, 300, 400, 300, 430, 0, 400), text("23", "#1b1c22", 200, 200, 92, "#ffffff"), text("23", "#1b1c22", 824, 200, 92, "#ffffff")] }),
  moto_helmet: fullHelmet({ key: "moto", trim: "#ff6a00", visor: "#ff8a1e", tint: 0.20, shell: [fill("#1a1b20"), flash("#ff6a00", 0, 60, 430, 40, 330, 130, 0, 160), flash("#ffb52e", 0, 172, 310, 146, 250, 200, 0, 220), flash("#f7f3ea", 0, 350, 260, 340, 330, 430, 0, 420), spark("#ffb52e", 512, 96, 74)] }),
  neon_helmet: fullHelmet({ key: "neon", trim: "#ffab1f", visor: "#ff9a1e", tint: 0.18, glow: 0.45, shell: [fill("#121318"), line("#ffab1f", 12, [0, 200, 220, 200, 330, 110, 700, 110, 804, 200, 1024, 200]), line("#ff6a1a", 8, [0, 236, 230, 236, 300, 330, 300, 420]), line("#ff6a1a", 8, [1024, 236, 794, 236, 724, 330, 724, 420]), line("#fff2c0", 6, [512, 0, 512, 96])] }),
  champ_helmet: fullHelmet({ key: "champ", trim: "#c98a16", visor: "#3a2408", tint: 0.23, shell: [fill("#fbf6ea"), stripe("#e0a020", 430, 164), stripe("#fff0b8", 490, 44), flash("#e0a020", 0, 220, 260, 200, 320, 300, 200, 370, 0, 370), text("1", "#fbf6ea", 170, 290, 110, "#8a5a0c"), text("1", "#fbf6ea", 854, 290, 110, "#8a5a0c")] }),
  rally_helmet: openHelmet("rally", (x, y, z) => smax(dome(1.19, -0.44, 0.12)(x, y, z), -box([0, -0.62, 1.0], [0.92, 0.98, 1.0], 0.2)(x, y, z), 0.05), wrap("rally", [fill("#1f4b8f"), stripe("#ffffff", 456, 112), stripe("#ffcf1c", 476, 72), text("4", "#fff", 180, 220, 130, "#17181c"), text("4", "#fff", 844, 220, 130, "#17181c")], "shine"), () => [
    mesh(brimPlate("rally", 0.62, 0.1), plastic("#ffcf1c"), [0, 0.12, 0.08], [-0.1, 0, 0]), ...strap("#17181c"),
    mesh(tube([[-1.12, -0.36, 0.4], [-0.98, -0.62, 0.74], [-0.55, -0.72, 1.06]], 0.026, false, 20), plastic("#17181c")), mesh(new SphereGeometry(0.075, 14, 10), plastic("#17181c"), [-0.5, -0.72, 1.08]),
  ]),
  bmx_helmet: openHelmet("bmx", (x, y, z) => smax(smin(dome(1.17, -0.3, 0.12)(x, y, z), smax(ellipsoid([0, -0.56, 0.5], [0.96, 0.32, 1.0])(x, y, z), -ellipsoid([0, -0.42, 0.2], [0.97, 0.66, 1.0])(x, y, z), 0.05), 0.1), -box([0, -0.12, 1.0], [0.86, 0.38, 0.94], 0.2)(x, y, z), 0.05), wrap("bmx", [fill("#ffcd00"), rect("#123f9c", 400, 0, 224, 300), rect("#d3202c", 456, 0, 112, 300), rect("#ffffff", 490, 0, 44, 300), rect("#123f9c", 0, 330, 1024, 182), rect("#ffffff", 0, 372, 1024, 12), text("BMX", "#ffffff", 512, 412, 44)], "shine"), () => [
    mesh(brimPlate("bmx", 0.95, -0.12), paint("#123f9c"), [0, 0.2, 0], [-0.12, 0, 0]), ...[-1, 1].map((side) => mesh(new CylinderGeometry(0.1, 0.1, 0.05, 18), metal(), [side * 1.14, 0.3, 0.3], [0, 0, Math.PI / 2])),
  ]),
  pit_headset: headphones(plastic("#c81e27"), leather("#17181c"), plastic("#ffffff"), true),

  // Ciclismo
  aero_helmet: openHelmet("aero", (x, y, z) => {
    const shell = smin(ellipsoid([0, 0.06, 0], [1.13, 1.16, 1.15])(x, y, z), ellipsoid([0, 0.34, -0.86], [0.56, 0.58, 0.82])(x, y, z), 0.3);
    const cut = smax(shell, 0.2 - 0.14 * z - y, 0.06);
    let d = smax(cut, -ellipsoid([0, 0, 0], [1.03, 1.04, 1.03])(x, y, z), 0.03);
    // Canales de aire longitudinales.
    for (const lane of [0, 0.42, -0.42]) d = smax(d, -capsule([lane, 1.02, 0.66], [lane * 0.8, 1.3, -0.5], 0.09)(x, y, z), 0.04);
    return d;
  }, wrap("aero", [fill("#ffd400"), stripe("#15171a", 430, 26), stripe("#15171a", 568, 26), stripe("#123f9c", 496, 14), stripe("#d3202c", 514, 14), spark("#15171a", 236, 150, 70), spark("#15171a", 788, 150, 70)], "shine"), () => strap("#15171a")),

  // Campeón
  laurel: crown(() => laurel(gold()), ["ornament"]),
  champion_crown: crown(() => { const parts = kingCrown(gold(), ["#ffcd00", "#1650c8", "#e4262f"]); const wings = leafShape(); for (const side of [-1, 1]) for (let i = 0; i < 4; i += 1) parts.add(mesh(wings, gold(), [side * 1.14, 0.42 + i * 0.05, 0.1 - i * 0.05], [0, side * 1.2, side * -(0.55 + i * 0.22)], [1.5, 2 - i * 0.22, 1.5])); return parts; }, ["layers", "ornament"]),

  // Fútbol
  fut_band: crown(() => group([band(() => 1.03, () => 0.28, () => 0.52, 0.05), wrap("vincha", [rect("#ffcd00", 0, 0, 512, 32), rect("#0a3a8f", 0, 32, 512, 16), rect("#d11a2a", 0, 48, 512, 16)], "wool", 512, 64)]), ["ornament"]),
  fut_beanie: beanie("hincha", [fill("#ffcd00"), rect("#0a3a8f", 0, 124, 1024, 44), rect("#d11a2a", 0, 168, 1024, 50)], cloth("#ffcd00", { bump: "wool" }), wrap("hinchacuff", [fill("#ffcd00")], "wool")),
  fut_jester: crown(() => {
    const parts = group([headVolume("jester", (x, y, z) => smax(ellipsoid([0, 0.02, 0], [1.1, 1.12, 1.1])(x, y, z), 0.24 - y, 0.05), 1.3, 0.055), wrap("jester", [rect("#ffcd00", 0, 0, 342, 512), rect("#0a3a8f", 342, 0, 341, 512), rect("#d11a2a", 683, 0, 341, 512)])], [new TorusGeometry(1.09, 0.07, 12, 64), cloth("#ffffff"), [0, 0.28, 0], [Math.PI / 2, 0, 0]]);
    ([["#ffcd00", -1.2], ["#0a3a8f", 0], ["#d11a2a", 1.2]] as const).forEach(([color, x], i) => {
      const horn = named(`horn${i}`, new Group());
      const points: [number, number, number][] = [[0, 0, 0], [x * 0.34, 0.52, 0], [x * 0.85, 0.72, 0.05], [x * 1.15, i === 1 ? 1.0 : 0.38, i === 1 ? 0.35 : 0.1]];
      for (let s = 0; s < 30; s += 1) { const p = new CatmullRomCurve3(points.map((q) => new Vector3(...q))).getPoint(s / 29); horn.add(mesh(new SphereGeometry(mix(0.44, 0.12, s / 29), 16, 10), cloth(color), [p.x, p.y, p.z])); }
      horn.add(mesh(new SphereGeometry(0.13, 16, 12), gold(), points[3]));
      horn.position.set(x * 0.34, 0.84, 0);
      parts.add(horn);
    });
    return parts;
  }, undefined, (o, m) => { for (let i = 0; i < 3; i += 1) { const h = findPart(o, `horn${i}`); if (h) h.rotation.set(m.swayZ * 0.5, 0, -m.swayX * 0.6 + Math.sin(m.time * 2.1 + i) * 0.05 - m.lift * 0.12 * (i - 1)); } }),

  // Profesiones
  hard_hat: openHelmet("hard", (x, y, z) => {
    const shell = smax(ellipsoid([0, 0.04, 0], [1.14, 1.16, 1.18])(x, y, z), 0.3 - y, 0.05);
    const lip = smax(smax(Math.hypot(x / 1.22, (z - 0.12) / 1.42) - 1, Math.abs(y - 0.31 + Math.max(0, z - 1) * 0.12) - 0.035, 0.03) * 0.9, 0.98 - Math.hypot(x, z), 0.03);
    const ridge = capsule([0, 1.16, 0.5], [0, 1.18, -0.6], 0.09)(x, y, z);
    return smin(smin(shell, lip, 0.05), smin(ridge, Math.min(capsule([0.34, 1.08, 0.5], [0.34, 1.1, -0.6], 0.06)(x, y, z), capsule([-0.34, 1.08, 0.5], [-0.34, 1.1, -0.6], 0.06)(x, y, z)), 0.03), 0.06);
  }, paint("#ffc31f"), () => [mesh(new CylinderGeometry(0.16, 0.16, 0.03, 24), plastic("#ffffff"), [0, 0.66, 1.03], [Math.PI / 2 - 0.42, 0, 0]), mesh(leafShape(), plastic("#ff7a12"), [0, 0.56, 1.09], [-0.42, 0, 0], 0.5), ...strap("#33363c")]),
  arch_helmet: openHelmet("hardw", (x, y, z) => {
    const shell = smax(ellipsoid([0, 0.04, 0], [1.14, 1.14, 1.16])(x, y, z), 0.3 - y, 0.05);
    const lip = smax(smax(Math.hypot(x / 1.2, (z - 0.16) / 1.38) - 1, Math.abs(y - 0.31) - 0.035, 0.03) * 0.9, 0.98 - Math.hypot(x, z), 0.03);
    return smin(smin(shell, lip, 0.05), capsule([0, 1.12, 0.6], [0, 1.12, -0.7], 0.11)(x, y, z), 0.08);
  }, paint("#fbfaf6"), () => [mesh(new BoxGeometry(0.4, 0.13, 0.03), plastic("#e4572e"), [0, 0.6, 1.07], [-0.42, 0, 0]), ...strap("#33363c")]),
  surgeon_cap: crown(() => group([headVolume("surgeon", (x, y, z) => smax(ellipsoid([0, 0.08, -0.06], [1.12, 1.12, 1.16])(x, y, z), 0.24 - y, 0.06), 1.35, 0.055), wrap("surgeon", [fill("#7fc4dc"), ...Array.from({ length: 24 }, (_, i): Draw => line("#ffffff", 5, [(i * 173) % 1024, 40 + ((i * 97) % 230), ((i * 173) % 1024) + 18, 40 + ((i * 97) % 230)])), ...Array.from({ length: 24 }, (_, i): Draw => line("#ffffff", 5, [((i * 173) % 1024) + 9, 31 + ((i * 97) % 230), ((i * 173) % 1024) + 9, 49 + ((i * 97) % 230)]))])], [new TorusGeometry(1.07, 0.06, 10, 64), cloth("#5aa9c4"), [0, 0.28, 0], [Math.PI / 2, 0, 0]], ...[-1, 1].map((side) => mesh(tube([[0, 0.3, -1.13], [side * 0.16, 0.16, -1.24], [side * 0.22, -0.12, -1.2]], 0.034, false, 14), cloth("#5aa9c4"))))),
  chef_hat: crown(() => group([headVolume("toque", (x, y, z) => { const a = Math.atan2(x, z); const puff = ellipsoid([0, 1.12, 0], [1.24, 0.6, 1.24])(x, y, z) - 0.04 * Math.cos(a * 11); return smin(puff * 0.9, smax(Math.hypot(x, z) - 1.0, Math.abs(y - 0.7) - 0.4, 0.05), 0.12); }, 1.95, 0.06), cloth("#fffefa")], [lathe([[1.06, 0.26], [1.1, 0.3], [1.1, 0.74], [1.04, 0.78]]), cloth("#fffefa")], [new TorusGeometry(1.09, 0.028, 8, 64), cloth("#c21f2b"), [0, 0.36, 0], [Math.PI / 2, 0, 0]])),
  fedora: crown(() => brimmed({ material: cloth("#2a2523", { bump: "wool" }), ribbon: cloth("#a81824"), topR: 0.78, height: 0.72, dent: 0.24, brim: 1.55, curl: -0.02, sideCurl: 0.2 })),
  press_hat: crown(() => brimmed({ material: cloth("#8a7450", { bump: "wool" }), ribbon: cloth("#33291c"), topR: 0.8, height: 0.68, dent: 0.2, brim: 1.5, curl: 0, sideCurl: 0.16, extra: [mesh(new BoxGeometry(0.42, 0.3, 0.02), wrap("press", [fill("#fffdf6"), text("PRENSA", "#c21f2b", 128, 96, 56)], "cloth", 256, 192), [0.82, 0.72, 0.72], [-0.16, 0.85, 0.12])] })),
  beret: crown(() => group([headVolume("beret", (x, y, z) => smin(smax(ellipsoid([0.2, 0.78, -0.08], [1.36, 0.4, 1.28])(x, y, z), 0.34 - y, 0.08), smax(ellipsoid([0, 0.1, 0], [1.08, 1.0, 1.08])(x, y, z), Math.abs(y - 0.5) - 0.22, 0.04), 0.1), 1.65, 0.055), cloth("#c23a2c", { bump: "wool" })], [new CapsuleGeometry(0.035, 0.12, 4, 8), cloth("#c23a2c"), [0.2, 1.24, -0.06]], [new TorusGeometry(1.06, 0.05, 10, 64), leather("#2a1a16"), [0, 0.3, 0], [Math.PI / 2, 0, 0]])),
  headphones: headphones(plastic("#2b2d33"), leather("#17181c"), lit("#ff9a1e", 1.1), true),
  dj_headphones: headphones(gold(), leather("#8f1420"), plastic("#fff2c0"), false),
  pilot_cap: officerCap("#1b2740", "#0f1526", "#e4262f"),
  fire_helmet: openHelmet("fire", (x, y, z) => {
    const shell = smax(ellipsoid([0, 0.06, 0], [1.13, 1.16, 1.16])(x, y, z), 0.3 - y, 0.05);
    const lip = smax(smax(Math.hypot(x / 1.34, (z + 0.24) / 1.62) - 1, Math.abs(y - 0.3 - Math.max(0, z) * 0.06 + Math.max(0, -z - 0.8) * 0.26) - 0.036, 0.03) * 0.85, 0.98 - Math.hypot(x, z), 0.03);
    let d = smin(shell, lip, 0.07);
    for (const lane of [0, 0.5, -0.5]) d = smin(d, capsule([lane * 0.8, 1.02 - Math.abs(lane) * 0.24, 0.72], [lane, 1.12 - Math.abs(lane) * 0.22, -0.8], 0.06)(x, y, z), 0.04);
    return d;
  }, paint("#d3202c"), () => [mesh(new BoxGeometry(0.56, 0.62, 0.05), gold(), [0, 0.82, 1.08], [-0.28, 0, 0]), mesh(new BoxGeometry(0.44, 0.48, 0.06), wrap("firebadge", [fill("#1b1517"), text("119", "#ffcf4a", 128, 150, 100), spark("#ff7a1a", 128, 70, 70)], "shine", 256, 256), [0, 0.82, 1.09], [-0.28, 0, 0]), mesh(lathe([[1.17, 0.36], [1.185, 0.42], [1.17, 0.48]]), lit("#d8e021", 0.5)), ...strap("#17181c")]),
  space_helmet: crown(() => {
    const white = paint("#f3f1ec"), orange = plastic("#ff8a1e");
    const parts = group([headVolume("space", (x, y, z) => smax(smax(smax(Math.hypot(x, y, z) - 1.3, -(Math.hypot(x, y, z) - 1.17), 0.04), -ellipsoid([0, 0.02, 1.0], [0.98, 0.86, 0.92])(x, y, z), 0.06), -0.46 - 0.2 * smoothstep(0, 0.9, z) - y, 0.05), 1.45, 0.052), white], named("visor", group([new SphereGeometry(1.24, 48, 28, Math.PI / 2 - 0.92, 1.84, 0.82, 1.52), glass("#ffb648", 0.24)])), [new TorusGeometry(1.1, 0.085, 14, 56), metal("#c3c8cd"), [0, -0.55, 0.02], [Math.PI / 2 + 0.11, 0, 0]], [new TorusGeometry(0.93, 0.05, 10, 56), orange, [0, 0.02, 0.84], undefined, [1.02, 0.88, 1]]);
    for (const side of [-1, 1]) parts.add(mesh(new CylinderGeometry(0.27, 0.3, 0.16, 28), orange, [side * 1.27, 0, -0.05], [0, 0, (side * -Math.PI) / 2]), mesh(new CylinderGeometry(0.14, 0.14, 0.2, 20), metal(), [side * 1.29, 0, -0.05], [0, 0, Math.PI / 2]), mesh(new CylinderGeometry(0.016, 0.016, 0.5, 8), metal(), [side * 1.32, 0.42, -0.05]), mesh(new SphereGeometry(0.05, 12, 10), lit(side > 0 ? "#ff5a2a" : "#ffd24a"), [side * 1.32, 0.68, -0.05]));
    return parts;
  }, ["flame", "ornament"], (o, m) => { const v = findPart(o, "visor"); if (v) v.rotation.x = -m.visor * 1.15; }),
};

export { TAU, leafShape, tube };
