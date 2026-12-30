import {
  BoxGeometry, BufferAttribute, CapsuleGeometry, CatmullRomCurve3, ConeGeometry, CylinderGeometry, ExtrudeGeometry, Group, IcosahedronGeometry, LatheGeometry, PlaneGeometry,
  Shape, SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3, type Material, type Object3D,
} from "three";

import { surfacePoint } from "../body";
import { band, cape, checkers, crown, disc, fabric, fill, findPart, gloves, held, palmHeld, line, local, named, neckRing, onBack, spark, poly, rect, shoe, text, type Draw } from "../kit";
import { cloth, gem, glass, gold, leather, lit, metal, paint, plastic, surface } from "../materials";
import { clamp, mix, type Vec } from "../sdf";
import { group, mesh, type GarmentBuilder, type Motion } from "../wear";
import { TAU, leafShape, tube } from "./heads";

const card = (key: string, draws: Draw[], w = 256, h = 256, finish: Parameters<typeof fabric>[2] = "cloth") => fabric(`card:${key}`, draws, finish, w, h);
const lathe = (points: [number, number][], segments = 32) => new LatheGeometry(points.map(([r, y]) => new Vector2(Math.max(r, 0.0001), y)), segments);

/* ---------- cara (espacio unitario de la cabeza) ---------- */

/** Puntos sobre la frente curva: `x` y `y` en unidades de cabeza, `out` separa de la piel. */
const onFace = (x: number, y: number, out = 0.06): Vec => {
  const z = Math.sqrt(Math.max(0, 1 - x * x - y * y));
  const k = 1 + out;
  return [x * k, y * k, z * k];
};
/** Radio de la piel a cada altura: las mejillas sobresalen de la esfera. */
const skinRadius = (y: number) => Math.max(Math.sqrt(Math.max(0, 1 - y * y)), 1.03 * Math.sqrt(Math.max(0, 1 - ((y + 0.22) / 0.76) ** 2)));
const onCheek = (angle: number, y: number, r = 1.02): Vec => [Math.sin(angle) * skinRadius(y) * r, y, Math.cos(angle) * skinRadius(y) * r];
const EYE_X = 0.35, EYE_Y = 0.04;
const temples = (material: Material, y = 0.04): Object3D[] => [-1, 1].map((side) => mesh(tube([onFace(side * 0.72, y, 0.09), [side * 1.06, y + 0.02, 0.36], [side * 1.08, y + 0.03, -0.1], [side * 1.02, y - 0.16, -0.26]], 0.028, false, 24), material));

const lensOn = (geometry: ConstructorParameters<typeof ExtrudeGeometry>[0], depth: number) => new ExtrudeGeometry(geometry, { depth, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.015, bevelSegments: 3, curveSegments: 20 });

const spectacles = (shape: (s: Shape) => void, frame: Material, lens: Material, rim = 0.045): GarmentBuilder =>
  crown(() => {
    const parts = group(...temples(frame), [tube([onFace(-0.1, 0.03, 0.12), onFace(0, 0.06, 0.13), onFace(0.1, 0.03, 0.12)], 0.028, false, 8), frame]);
    for (const side of [-1, 1]) {
      const outline = new Shape();
      shape(outline);
      const points = outline.getPoints(28).map((p) => new Vector3(p.x, p.y, 0));
      points.pop();
      const eye = group([new TubeGeometry(new CatmullRomCurve3(points, true), 80, rim, 10, true), frame], [lensOn(outline, 0.01), lens, [0, 0, -0.012]]);
      eye.position.set(...onFace(side * EYE_X, EYE_Y, 0.1));
      eye.rotation.set(-0.02, side * 0.36, 0);
      parts.add(eye);
    }
    return parts;
  }, []);

const circle = (r: number) => (s: Shape) => { s.absarc(0, 0, r, 0, TAU, false); };
const heart = (s: Shape) => {
  s.moveTo(0, -0.31);
  s.bezierCurveTo(-0.5, 0.02, -0.3, 0.36, 0, 0.13);
  s.bezierCurveTo(0.3, 0.36, 0.5, 0.02, 0, -0.31);
};
const wayfarer = (s: Shape) => {
  s.moveTo(-0.3, 0.2);
  s.quadraticCurveTo(0, 0.25, 0.3, 0.2);
  s.quadraticCurveTo(0.31, -0.24, 0.02, -0.25);
  s.quadraticCurveTo(-0.29, -0.24, -0.3, 0.2);
};
const teardrop = (s: Shape) => {
  s.moveTo(-0.28, 0.19);
  s.quadraticCurveTo(0, 0.25, 0.27, 0.17);
  s.quadraticCurveTo(0.3, -0.16, 0.06, -0.3);
  s.quadraticCurveTo(-0.24, -0.26, -0.28, 0.19);
};

/** Pantalla curva de una pieza que sigue la cabeza. */
const wrapLens = (half: number, bottom: (t: number) => number, topEdge: (t: number) => number, r: number, material: Material) => {
  const geometry = new PlaneGeometry(1, 1, 48, 10);
  const p = geometry.getAttribute("position") as BufferAttribute;
  for (let i = 0; i < p.count; i += 1) {
    const u = p.getX(i) * 2, v = p.getY(i) + 0.5, angle = u * half;
    const y = mix(bottom(u), topEdge(u), v), k = r * skinRadius(y);
    p.setXYZ(i, Math.sin(angle) * k, y, Math.cos(angle) * k);
  }
  geometry.computeVertexNormals();
  return mesh(geometry, material);
};
const goggles = (frame: Material, lens: Material, strapMaterial: Material): GarmentBuilder => crown(() => {
  const bottom = (u: number) => -0.3 + 0.13 * Math.exp(-u * u * 30), topEdge = () => 0.29;
  const edge = (y: (u: number) => number) => tube(Array.from({ length: 21 }, (_, i): Vec => { const u = (i / 20) * 2 - 1, h = y(u), k = 1.13 * skinRadius(h); return [Math.sin(u * 0.86) * k, h, Math.cos(u * 0.86) * k]; }), 0.055, false, 60);
  const parts = group(wrapLens(0.86, bottom, topEdge, 1.13, lens), [edge(bottom), frame], [edge(topEdge), frame]);
  for (const side of [-1, 1]) parts.add(mesh(new CapsuleGeometry(0.06, 0.46, 6, 14), frame, [side * 0.86, 0, 0.73]));
  parts.add(mesh(band((a) => (Math.cos(a) < -0.6 ? 0.9 : 1.03), () => -0.09, () => 0.11, 0.035, 90), strapMaterial));
  return parts;
}, []);

const FACES: Record<string, GarmentBuilder> = {
  round: spectacles(circle(0.29), gold(), glass("#fff3d6", 0.16), 0.034),
  shades: spectacles(wayfarer, plastic("#17151a", { roughness: 0.2 }), surface({ color: "#241c22", roughness: 0.06, metalness: 0.6, transparent: true, opacity: 0.93 })),
  hearts: spectacles(heart, plastic("#e4262f"), surface({ color: "#ff5a6a", roughness: 0.08, metalness: 0.3, transparent: true, opacity: 0.8 })),
  aviators: spectacles(teardrop, gold(), surface({ color: "#5c3a12", roughness: 0.05, metalness: 0.8, transparent: true, opacity: 0.88 }), 0.026),
  sport: crown(() => group(...temples(plastic("#15171a"), 0.1), wrapLens(0.84, (u) => -0.24 + 0.14 * Math.exp(-u * u * 26) + 0.12 * Math.abs(u) ** 3, () => 0.2, 1.12, surface({ color: "#ff7a2a", emissive: "#7a1a40", emissiveIntensity: 0.4, roughness: 0.05, metalness: 0.75, transparent: true, opacity: 0.82, side: 2 })), [tube(Array.from({ length: 15 }, (_, i) => { const u = mix(-0.84, 0.84, i / 14); return [Math.sin(u) * 1.12, 0.21, Math.cos(u) * 1.12] as [number, number, number]; }), 0.038, false, 40), plastic("#15171a")]), []),
  visor: crown(() => group(...temples(metal("#5a5f66"), 0.05), wrapLens(0.9, () => -0.2, () => 0.2, 1.13, surface({ color: "#ff9a1e", emissive: "#ff8a10", emissiveIntensity: 0.35, roughness: 0.08, transparent: true, opacity: 0.42, side: 2 })), named("scan", mesh(new BoxGeometry(0.035, 0.36, 0.02), lit("#fff2c0", 2), [0, 0, 1.14])), ...[-1, 1].map((side) => mesh(new BoxGeometry(0.1, 0.34, 0.3), metal("#5a5f66"), [side * 0.97, 0, 0.5], [0, side * 0.2, 0]))), [], (o, m) => { const s = findPart(o, "scan"); if (s) { const a = Math.sin(m.time * 2.2) * 0.72; s.position.set(Math.sin(a) * 1.12, 0, Math.cos(a) * 1.12); s.rotation.y = a; } }),
  rally_goggles: goggles(plastic("#1b1c22"), surface({ color: "#ffb02e", roughness: 0.05, metalness: 0.5, transparent: true, opacity: 0.55, side: 2 }), card("strapco", [rect("#ffcd00", 0, 0, 256, 128), rect("#0a3a8f", 0, 128, 256, 64), rect("#d11a2a", 0, 192, 256, 64)])),
  lab_goggles: goggles(plastic("#e9eef0", { transparent: true, opacity: 0.92 }), glass("#cfeef0", 0.24), cloth("#3b9c7c")),
  mask: crown(() => {
    const cover = wrapLens(0.72, (u) => -0.74 + 0.16 * u * u, (u) => -0.16 - 0.1 * u * u, 1.09, cloth("#a9dcee", { side: 2 }));
    const folds = [-0.34, -0.46, -0.58].map((y) => mesh(tube(Array.from({ length: 11 }, (_, i) => { const u = mix(-0.64, 0.64, i / 10), k = 1.085 * skinRadius(y); return [Math.sin(u) * k, y, Math.cos(u) * k] as [number, number, number]; }), 0.014, false, 30), cloth("#7fbfd8")));
    return group(cover, ...folds, ...[-1, 1].flatMap((side) => [-0.26, -0.58].map((y) => mesh(tube([[side * 0.68, y, 0.78], [side * 0.98, y * 0.7, 0.36], [side * 1.06, -0.14, -0.02]], 0.018, false, 16), cloth("#ffffff")))));
  }, []),
  fut_paint: crown(() => {
    const parts = new Group();
    for (const side of [-1, 1]) for (const [i, color] of (["#ffcd00", "#0a3a8f", "#d11a2a"] as const).entries()) {
      const y = -0.2 - i * 0.075;
      parts.add(mesh(tube([onCheek(side * 0.62, y + 0.015, 1.045), onCheek(side * 0.76, y, 1.045), onCheek(side * 0.9, y - 0.005, 1.045)], 0.03, false, 12), surface({ color, roughness: 0.6 }), undefined, undefined, [1, 1, 1]));
    }
    return parts;
  }, []),
};

/* ---------- cuello ---------- */

interface NeckRing {
  material: Material;
  tube: number;
  out?: number;
  drop?: number;
  squash?: number;
}
/** Aros que rodean el cuello del traje y una pieza delantera apoyada en la superficie. */
const neckwear = (rings: NeckRing[], front?: () => Object3D, options: { angle?: number; drop?: number; out?: number; swing?: string } = {}): GarmentBuilder => (a) => {
  const { angle = 0, drop = 0.02, out = 0.05 } = options;
  const skinned = rings.map((ring) => ({ geometry: neckRing(a, ring.tube, ring.out ?? 0.03, ring.drop ?? 0, ring.squash ?? 1), material: ring.material }));
  if (!front) return { skinned };
  const object = front();
  const at = surfacePoint(a, angle, a.chest - drop, out);
  object.rotation.y = angle * 0.8;
  object.scale.setScalar((a.mass[0] / 0.5) * 1.12);
  return { skinned, attached: [{ bone: "chest", object: new Group().add(object), at: local(a, "chest", at) }], tick: options.swing ? (m) => swing(options.swing as string)(object, m) : undefined };
};
/** Medalla o colgante: cinta en V sobre el pecho y pieza que se balancea. */
const pendant = (face: Object3D, strap: Material): GarmentBuilder => neckwear([{ material: strap, tube: 0.0125, squash: 1.6 }], () => {
  const hanging = named("pendant", new Group().add(face.clone()));
  hanging.position.set(0, -0.052, 0.012);
  return group(...[-1, 1].map((side) => mesh(tube([[side * 0.085, 0.022, -0.026], [side * 0.05, -0.016, -0.006], [side * 0.006, -0.054, 0.012]], 0.0115, false, 14), strap)), hanging);
}, { swing: "pendant" });
const swing = (name: string) => (o: Object3D, m: Motion) => {
  const part = findPart(o, name);
  if (part) part.rotation.set(clamp(m.swayZ * 0.9 - Math.abs(m.lift) * 0.5, -0.9, 0.2), 0, clamp(m.swayX * 1.4, -0.9, 0.9) + Math.sin(m.time * 1.9) * 0.035);
};
const scarf = (main: Material, tip: Material): GarmentBuilder => neckwear(
  [{ material: main, tube: 0.042, out: 0.024, drop: -0.004 }, { material: tip, tube: 0.03, out: 0.034, drop: 0.036 }],
  () => {
    const tail = named("tail", group(...Array.from({ length: 5 }, (_, i) => mesh(new CapsuleGeometry(0.03, 0.026, 6, 14), i % 2 ? tip : main, [0.004 * i, -0.02 - i * 0.034, 0.004 * i], undefined, [1.5, 1, 0.55])), ...[-1, 0, 1].map((i) => mesh(new CylinderGeometry(0.006, 0.004, 0.034, 6), tip, [i * 0.024 + 0.016, -0.2, 0.018]))));
    return group([new SphereGeometry(0.044, 16, 12), main, [0, 0, 0]], tail);
  }, { angle: 0.42, drop: 0.012, out: 0.052, swing: "tail" });

const flagBands = (ctx: CanvasRenderingContext2D) => { const { width: w, height: h } = ctx.canvas; rect("#ffcd00", 0, 0, w, h / 2)(ctx); rect("#0a3a8f", 0, h / 2, w, h / 4)(ctx); rect("#d11a2a", 0, h * 0.75, w, h / 4)(ctx); };
const flagStripes = card("flagv", [(ctx) => { rect("#ffcd00", 0, 0, 128, 256)(ctx); rect("#0a3a8f", 128, 0, 64, 256)(ctx); rect("#d11a2a", 192, 0, 64, 256)(ctx); }]);

const NECKS: Record<string, GarmentBuilder> = {
  scarf: scarf(cloth("#d3372c", { bump: "knit" }), cloth("#f6ead6", { bump: "knit" })),
  fut_scarf: scarf(cloth("#ffcd00", { bump: "knit" }), cloth("#0a3a8f", { bump: "knit" })),
  bow: neckwear([{ material: cloth("#a3131f"), tube: 0.013 }], () => group([new SphereGeometry(0.026, 14, 10), cloth("#a3131f")], ...[-1, 1].map((side) => mesh(new ConeGeometry(0.056, 0.1, 4), surface({ color: "#d8232e", roughness: 0.35, coat: 0.5 }), [side * 0.054, 0, -0.006], [Math.PI / 4, 0, side * (Math.PI / 2)], [1, 1, 0.6]))), { drop: 0.008 }),
  poncho: neckwear([{ material: cloth("#d3202c"), tube: 0.026, out: 0.026 }], () => group([new ConeGeometry(0.15, 0.17, 3, 1), card("raboegallo", [fill("#d3202c"), (ctx) => { for (let y = 16; y < 256; y += 40) for (let x = 16; x < 256; x += 40) { disc("#ffffff", x, y, 6)(ctx); disc("#1b1517", x + 20, y + 20, 4)(ctx); } }]), [0, -0.05, -0.03], [Math.PI, Math.PI, 0], [1, 1, 0.42]], [new SphereGeometry(0.024, 14, 10), cloth("#b01822"), [0, -0.006, 0.02]]), { drop: 0.02, out: 0.045 }),
  hans: neckwear([{ material: surface({ color: "#2a2b30", roughness: 0.3, bump: "carbon", repeat: 4, coat: 0.8 }), tube: 0.034, out: 0.03, squash: 1.25 }], () => group(...[-1, 1].flatMap((side) => [mesh(new BoxGeometry(0.05, 0.13, 0.024), plastic("#d11f2a"), [side * 0.12, -0.05, -0.012], [0.2, side * 0.3, 0]), mesh(new CylinderGeometry(0.013, 0.013, 0.02, 12), metal(), [side * 0.12, -0.01, 0.006], [Math.PI / 2, 0, 0])])), { drop: 0.01 }),
  medal: pendant(group([new CylinderGeometry(0.052, 0.052, 0.016, 32), gold(), [0, -0.05, 0], [Math.PI / 2, 0, 0]], [new TorusGeometry(0.05, 0.008, 8, 32), gold({ roughness: 0.15 }), [0, -0.05, 0.004]], ...Array.from({ length: 8 }, (_, i) => mesh(new ConeGeometry(0.008, 0.024, 6), gold({ roughness: 0.15 }), [Math.sin((i / 8) * TAU) * 0.028, -0.05 + Math.cos((i / 8) * TAU) * 0.028, 0.011], [0, 0, (-i / 8) * TAU])), [new SphereGeometry(0.016, 14, 10), gem("#e4262f"), [0, -0.05, 0.01]]), flagStripes),
  gold_boot: pendant(group([new CylinderGeometry(0.056, 0.056, 0.018, 6), gold(), [0, -0.056, 0], [Math.PI / 2, 0, 0]], [new CylinderGeometry(0.044, 0.044, 0.02, 32), card("medal1", [fill("#c98a16"), disc("#ffe08a", 128, 128, 116), text("1", "#8a5a0c", 128, 136, 170)], 256, 256, "metal"), [0, -0.056, 0.001], [Math.PI / 2, Math.PI / 2, 0]]), cloth("#d3202c")),
  whistle: pendant(group([new CylinderGeometry(0.027, 0.027, 0.034, 20), plastic("#ffcd00"), [0, -0.035, 0], [0, 0, Math.PI / 2]], [new BoxGeometry(0.032, 0.02, 0.062), plastic("#ffcd00"), [0, -0.02, 0.032]], [new BoxGeometry(0.036, 0.007, 0.012), plastic("#17181c"), [0, -0.009, 0.014]], [new TorusGeometry(0.011, 0.003, 6, 14), metal(), [0, -0.004, 0]]), cloth("#17181c")),
  stethoscope: neckwear([{ material: plastic("#1c2b3a"), tube: 0.0125, out: 0.034 }], () => { const p = named("pendant", group([tube([[0, 0, 0], [0.008, -0.05, 0.012], [-0.012, -0.1, 0.01]], 0.0115, false, 20), plastic("#1c2b3a")], [new CylinderGeometry(0.038, 0.042, 0.018, 28), metal(), [-0.012, -0.125, 0.014], [Math.PI / 2, 0, 0]], [new CylinderGeometry(0.031, 0.031, 0.022, 28), plastic("#e2323c"), [-0.012, -0.125, 0.016], [Math.PI / 2, 0, 0]])); return group(p, ...[-1, 1].map((side) => mesh(new CapsuleGeometry(0.009, 0.06, 5, 10), metal(), [-0.22 + side * 0.018, -0.03, -0.045], [0.2, 0, side * 0.24]))); }, { angle: 0.26, swing: "pendant" }),
  camera: pendant(group([new BoxGeometry(0.14, 0.09, 0.05), leather("#26272c"), [0, -0.045, 0.01]], [new BoxGeometry(0.145, 0.024, 0.052), metal("#b9bec4"), [0, -0.008, 0.01]], [new CylinderGeometry(0.034, 0.038, 0.05, 28), metal("#33363c"), [0.008, -0.05, 0.055], [Math.PI / 2, 0, 0]], [new SphereGeometry(0.028, 18, 12), glass("#6a4a9a", 0.85), [0.008, -0.05, 0.072], undefined, [1, 1, 0.5]], [new BoxGeometry(0.036, 0.022, 0.03), metal("#b9bec4"), [0.008, 0.012, 0.01]], [new CylinderGeometry(0.008, 0.008, 0.012, 12), plastic("#e2323c"), [-0.046, 0.01, 0.01]]), leather("#7a4a22")),
  arrow_tie: neckwear([{ material: cloth("#ffffff"), tube: 0.014 }], () => group([new BoxGeometry(0.04, 0.03, 0.024), cloth("#0f1526")], [new ConeGeometry(0.034, 0.15, 4), cloth("#0f1526"), [0, -0.085, -0.004], [-0.25, Math.PI / 4, 0], [1, 1, 0.5]], [new BoxGeometry(0.056, 0.008, 0.012), gold(), [0, -0.07, 0.02]]), { drop: 0.012, out: 0.042 }),
};

/* ---------- manos ---------- */

const poleFlag = (material: Material, w: number, h: number) => () => {
  const cloths = named("cloth", mesh(new PlaneGeometry(w, h, 14, 6), material, [w / 2 + 0.01, 0.52, 0]));
  cloths.frustumCulled = false;
  return group([new CylinderGeometry(0.0085, 0.0085, 0.82, 10), plastic("#f4f1ec"), [0, 0.26, 0]], [new SphereGeometry(0.016, 12, 10), gold(), [0, 0.68, 0]], cloths);
};
const waveCloth = (o: Object3D, m: Motion) => {
  const part = findPart(o, "cloth") as ReturnType<typeof mesh> | undefined;
  if (!part) return;
  const p = part.geometry.getAttribute("position") as BufferAttribute;
  for (let i = 0; i < p.count; i += 1) { const t = (i % 15) / 14; p.setZ(i, Math.sin(m.time * 6 - t * 6) * 0.03 * t * (1 + m.power)); }
  p.needsUpdate = true;
  part.geometry.computeVertexNormals();
};

const ballSkin: Draw[] = [fill("#fbfaf6"), (ctx) => { for (let y = 0; y < 5; y += 1) for (let x = 0; x < 6; x += 1) { const cx = x * 86 + (y % 2 ? 43 : 0), cy = 26 + y * 51; ctx.fillStyle = "#1b1c22"; ctx.beginPath(); for (let k = 0; k < 5; k += 1) ctx.lineTo(cx + Math.sin((k / 5) * TAU) * 21, cy + Math.cos((k / 5) * TAU) * 17); ctx.fill(); line("#b9b9b4", 2, [cx, cy, cx + 43, cy + 51])(ctx); line("#b9b9b4", 2, [cx, cy, cx - 43, cy + 51])(ctx); } }];
const trophy = (height: number, ribbons?: string) => () => group(
  [lathe([[0.012, 0.1], [0.018, 0.14], [0.05, 0.17], [0.078, 0.25], [0.086, 0.32], [0.09, 0.325], [0.08, 0.325], [0.07, 0.25], [0, 0.2]]), gold()], [lathe([[0.06, 0], [0.06, 0.035], [0.05, 0.04], [0.016, 0.06], [0.014, 0.11]]), gold()], [new CylinderGeometry(0.066, 0.07, 0.04, 28), paint("#1b1517"), [0, -0.018, 0]],
  ...[-1, 1].map((side) => mesh(new TorusGeometry(0.045, 0.009, 8, 24, Math.PI * 1.2), gold(), [side * 0.085, 0.26, 0], [0, 0, side > 0 ? -Math.PI * 0.6 : Math.PI * 0.4])), [new IcosahedronGeometry(0.024, 0), gem("#e4262f"), [0, 0.26, 0.082]],
  ...(ribbons ? [mesh(new BoxGeometry(0.014, 0.13, 0.004), cloth(ribbons), [0.018, 0.075, 0.018], [0, 0, 0.2])] : []),
).translateY(height) as Object3D;

const HANDS: Record<string, GarmentBuilder> = {
  mittens: gloves({ material: cloth("#c8322b", { bump: "knit" }), cuff: cloth("#f6ead6", { bump: "knit" }), thick: 0.02 }),
  race_gloves: gloves({ material: leather("#17181c"), cuff: cloth("#d11f2a"), knuckles: plastic("#f4f1ec"), thick: 0.014 }),
  bike_gloves: gloves({ material: cloth("#15171a"), cuff: cloth("#ffd400"), thick: 0.01, long: 0.12 }),
  moto_gloves: gloves({ material: leather("#1a1b20"), cuff: leather("#ff6a00"), knuckles: surface({ color: "#3a3b42", roughness: 0.3, bump: "carbon", coat: 0.8 }), thick: 0.018, long: 0.34 }),
  neon_gloves: gloves({ material: leather("#121318"), cuff: lit("#ffab1f", 1), knuckles: lit("#ffab1f", 1.2) }),
  gold_gloves: gloves({ material: leather("#1b1517"), cuff: gold(), knuckles: gold(), thick: 0.016, long: 0.36 }),
  fut_gloves: gloves({ material: card("keeper", [fill("#f7f7f2"), rect("#b8f221", 0, 90, 256, 40), rect("#141a1c", 0, 150, 256, 30), (ctx) => { for (let x = 20; x < 256; x += 40) rect("#141a1c", x, 0, 6, 80)(ctx); }]), cuff: cloth("#141a1c"), thick: 0.034, long: 0.3, knuckles: plastic("#b8f221") }),
  surgical_gloves: gloves({ material: surface({ color: "#8fd6e8", roughness: 0.35, coat: 0.3 }), thick: 0.008, long: 0.3 }),
  work_gloves: gloves({ material: leather("#e8a33a"), cuff: cloth("#2f3a48"), thick: 0.018 }),
  space_gloves: gloves({ material: cloth("#f3f1ec"), cuff: metal("#c3c8cd"), thick: 0.026, long: 0.24, knuckles: plastic("#ff8a1e") }),
  fut_ball: palmHeld(() => mesh(new SphereGeometry(0.15, 32, 24), card("ball", ballSkin, 512, 256, "shine")), (o, m) => { o.rotation.y = m.time * 0.7 + m.power * 3; }, { sink: 0.06, out: 0.5, reach: 0.45, size: 0.9 }),
  fut_cup: palmHeld(trophy(0, "#ffcd00"), undefined, { yaw: 0.35, out: 0.6, reach: 0.1 }),
  race_cup: palmHeld(() => { const cup = trophy(0)(); cup.scale.setScalar(1.12); cup.add(mesh(new BoxGeometry(0.1, 0.035, 0.004), card("check", [checkers("#111", "#fff", 0, 0, 256, 256, 32)]), [0, -0.018, 0.071])); return cup; }, undefined, { yaw: 0.35, out: 0.6, reach: 0.1 }),
  checkered: held(poleFlag(card("checkflag", [checkers("#111214", "#ffffff", 0, 0, 256, 192, 32)], 256, 192), 0.36, 0.26), waveCloth, [0, 0, -0.18]),
  flag_co: held(poleFlag(card("flagco", [flagBands], 256, 192), 0.38, 0.26), waveCloth, [0, 0, -0.18]),
  wrench: held(() => { const jaw = new Shape(); jaw.moveTo(-0.05, 0); jaw.lineTo(-0.062, 0.07); jaw.lineTo(-0.024, 0.1); jaw.lineTo(-0.022, 0.05); jaw.lineTo(0.022, 0.05); jaw.lineTo(0.024, 0.1); jaw.lineTo(0.062, 0.07); jaw.lineTo(0.05, 0); jaw.closePath(); return group([new BoxGeometry(0.036, 0.34, 0.024), metal(), [0, 0.06, 0]], [new ExtrudeGeometry(jaw, { depth: 0.026, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.005, bevelSegments: 2 }), metal(), [0, 0.22, -0.013]], [new TorusGeometry(0.036, 0.014, 10, 24), metal(), [0, -0.13, 0]], [new BoxGeometry(0.04, 0.12, 0.028), plastic("#e4572e"), [0, -0.02, 0]]); }, undefined, [0, 0, -0.35]),
  gavel: held(() => group([new CylinderGeometry(0.013, 0.017, 0.3, 14), paint("#7a4220"), [0, 0.06, 0]], [new CylinderGeometry(0.05, 0.05, 0.15, 28), paint("#8f4e26"), [0, 0.22, 0], [0, 0, Math.PI / 2]], ...[-1, 1].flatMap((side) => [mesh(new CylinderGeometry(0.057, 0.057, 0.022, 28), paint("#7a4220"), [side * 0.078, 0.22, 0], [0, 0, Math.PI / 2]), mesh(new TorusGeometry(0.051, 0.006, 8, 28), gold(), [side * 0.05, 0.22, 0], [0, Math.PI / 2, 0])])), (o, m) => { o.rotation.z = -0.3 - m.power * 0.5; }),
  flask: palmHeld(() => group([lathe([[0, 0], [0.082, 0.004], [0.088, 0.02], [0.03, 0.13], [0.026, 0.19], [0.034, 0.2]]), glass("#dff6ff", 0.32)], named("liquid", mesh(lathe([[0, 0.008], [0.078, 0.012], [0.082, 0.022], [0.05, 0.088], [0, 0.088]]), surface({ color: "#58e08a", emissive: "#1fae5a", emissiveIntensity: 0.6, roughness: 0.15, transparent: true, opacity: 0.88 }))), ...[0, 1, 2, 3].map((i) => named(`b${i}`, mesh(new SphereGeometry(0.009 + i * 0.002, 10, 8), lit("#b8ffcf", 0.7), [0, 0.1, 0])))), (o, m) => { for (let i = 0; i < 4; i += 1) { const b = findPart(o, `b${i}`); if (b) { const t = (m.time * 0.45 + i * 0.27) % 1; b.position.set(Math.sin(i * 2.4 + m.time) * 0.018, 0.05 + t * 0.26, Math.cos(i * 1.9) * 0.016); b.scale.setScalar(1 - t * 0.7); } } const l = findPart(o, "liquid"); if (l) l.rotation.z = clamp(m.swayX * 0.4, -0.2, 0.2); }, { out: 0.5, reach: 0.2 }),
  brush: held(() => { const parts = group([new CylinderGeometry(0.011, 0.007, 0.34, 12), paint("#e4572e"), [0, 0.03, 0]], [new CylinderGeometry(0.016, 0.013, 0.05, 14), metal(), [0, 0.22, 0]], [new ConeGeometry(0.02, 0.085, 14), surface({ color: "#3fb7c9", roughness: 0.4 }), [0, 0.285, 0]]); const palette = new Shape(); palette.absellipse(0, 0, 0.15, 0.115, 0, TAU, false, 0); const wood = mesh(new ExtrudeGeometry(palette, { depth: 0.012, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.004 }), paint("#b9783e"), [-0.13, -0.03, 0.03], [-0.35, 0, 0.35]); (["#e4262f", "#ffcd00", "#3fae5a", "#1c5fd0", "#ffffff"] as const).forEach((color, i) => wood.add(mesh(new SphereGeometry(0.023, 14, 10), surface({ color, roughness: 0.25 }), [Math.cos(i * 1.05 + 0.4) * 0.095, Math.sin(i * 1.05 + 0.4) * 0.068, 0.02], undefined, [1, 1, 0.45]))); parts.add(wood); return parts; }, undefined, [0, 0, -0.25], 0.02),
  blueprint: held(() => group([new CylinderGeometry(0.03, 0.03, 0.4, 24), card("plan", [fill("#1f5fa8"), (ctx) => { for (let i = 0; i < 256; i += 32) { line("rgba(255,255,255,.35)", 2, [i, 0, i, 256])(ctx); line("rgba(255,255,255,.35)", 2, [0, i, 256, i])(ctx); } }, line("#ffffff", 5, [40, 200, 40, 110, 110, 60, 180, 110, 180, 200, 40, 200])]), [0, 0.08, 0]], [new CylinderGeometry(0.024, 0.024, 0.405, 20), plastic("#fdfaf3"), [0, 0.08, 0]], [new TorusGeometry(0.031, 0.006, 8, 24), cloth("#e4572e"), [0, 0.1, 0], [Math.PI / 2, 0, 0]], [new CylinderGeometry(0.024, 0.024, 0.34, 20), card("plan", []), [0.05, 0.05, -0.01], [0, 0, -0.16]]), undefined, [0, 0, -0.35], -0.14),
  laptop: palmHeld(() => { const screen = named("screen", group([new BoxGeometry(0.3, 0.2, 0.012), metal("#6a6f76"), [0, 0.1, 0]], [new BoxGeometry(0.276, 0.174, 0.004), fabric("card:code", [fill("#15171c"), ...Array.from({ length: 9 }, (_, i): Draw => rect(["#ffb52e", "#6fe0c0", "#ff7a5a", "#f4efe6"][i % 4], 18 + (i % 3) * 22, 18 + i * 25, 60 + ((i * 47) % 110), 11)), rect("#ffb52e", 200, 218, 12, 16)], "cloth", 256, 256, 0.9), [0, 0.1, 0.007]])); screen.rotation.x = -0.28; screen.position.set(0, 0.006, -0.1); return group([new BoxGeometry(0.3, 0.014, 0.2), metal("#6a6f76")], [new BoxGeometry(0.26, 0.004, 0.1), plastic("#1c1d22"), [0, 0.008, -0.02]], [new BoxGeometry(0.08, 0.003, 0.05), metal("#8a9097"), [0, 0.008, 0.062]], screen); }, undefined, { yaw: 0.35, out: 0.95, reach: 0.35, size: 0.85 }),
  pan: palmHeld(() => group([new CylinderGeometry(0.115, 0.09, 0.036, 36), metal("#33363c", { roughness: 0.4 }), [0.03, 0.11, 0.08]], [new CylinderGeometry(0.1, 0.1, 0.006, 36), plastic("#1c1d20"), [0.03, 0.128, 0.08]], [new CapsuleGeometry(0.014, 0.15, 6, 12), plastic("#8f1420"), [0.22, 0.118, 0.08], [0, 0, Math.PI / 2 + 0.12]], named("egg", group([new SphereGeometry(0.066, 24, 12), surface({ color: "#fffdf6", roughness: 0.3 }), [0.03, 0.134, 0.08], undefined, [1, 0.14, 0.9]], [new SphereGeometry(0.027, 18, 12), surface({ color: "#ffb31a", roughness: 0.2, coat: 1 }), [0.034, 0.144, 0.086], undefined, [1, 0.75, 1]]))), (o, m) => { const e = findPart(o, "egg"); if (e) { const hop = Math.max(0, m.lift) * 0.5 + Math.max(0, Math.sin(m.time * 0.9) - 0.93) * 1.8; e.position.y = hop; } }, { yaw: 0.5, out: 1.35, reach: 0.5, size: 0.9 }),
  microphone: held(() => group([new CylinderGeometry(0.02, 0.014, 0.2, 18), plastic("#1b1c22"), [0, 0.03, 0]], [new CylinderGeometry(0.024, 0.022, 0.018, 18), gold(), [0, 0.138, 0]], [new SphereGeometry(0.044, 24, 18), metal("#b9bec4", { bump: "carbon", repeat: 5, roughness: 0.45 }), [0, 0.18, 0]], [new TorusGeometry(0.044, 0.005, 8, 28), metal(), [0, 0.18, 0], [Math.PI / 2, 0, 0]]), undefined, [0.35, 0, -0.35]),
  news_mic: held(() => group([new CylinderGeometry(0.018, 0.015, 0.2, 16), plastic("#1b1c22"), [0, 0.02, 0]], [new BoxGeometry(0.085, 0.06, 0.085), card("news", [fill("#e4572e"), spark("#ffffff", 128, 120, 130)]), [0, 0.12, 0]], [new SphereGeometry(0.046, 20, 16), cloth("#26272c", { bump: "wool" }), [0, 0.195, 0], undefined, [1, 1.15, 1]]), undefined, [0.3, 0, -0.3]),
  book: palmHeld(() => group([new BoxGeometry(0.2, 0.26, 0.05), leather("#a3271f"), [0.02, 0.1, 0]], [new BoxGeometry(0.19, 0.245, 0.04), plastic("#fdf7ea"), [0.03, 0.1, 0]], [new BoxGeometry(0.13, 0.03, 0.054), gold(), [0.02, 0.16, 0]], [new BoxGeometry(0.1, 0.012, 0.053), gold(), [0.02, 0.12, 0]], [new BoxGeometry(0.014, 0.08, 0.004), cloth("#ffcd00"), [0.06, 0.0, 0.026]]), undefined, { yaw: 0.35, out: 0.5, reach: 0.15 }),
  seedling: palmHeld(() => group([new CylinderGeometry(0.075, 0.055, 0.1, 24), surface({ color: "#b8552c", roughness: 0.85 }), [0, 0.04, 0]], [new TorusGeometry(0.074, 0.011, 8, 28), surface({ color: "#c9653a", roughness: 0.85 }), [0, 0.088, 0], [Math.PI / 2, 0, 0]], [new CylinderGeometry(0.066, 0.066, 0.01, 24), cloth("#3a2417", { bump: "wool" }), [0, 0.088, 0]], named("plant", group([new CylinderGeometry(0.006, 0.008, 0.13, 8), cloth("#4f9a3a"), [0, 0.15, 0]], ...[0, 1, 2, 3, 4].map((i) => mesh(leafShape(), surface({ color: i % 2 ? "#5fb945" : "#7fd05a", roughness: 0.5 }), [0, 0.13 + i * 0.022, 0], [0.9 - i * 0.12, i * 1.9, 0], 0.2 + (i % 2) * 0.05))))), (o, m) => { const p = findPart(o, "plant"); if (p) p.rotation.set(Math.sin(m.time * 1.5) * 0.05, 0, clamp(m.swayX * 0.5, -0.4, 0.4)); }, { out: 0.5, reach: 0.2 }),
  extinguisher: palmHeld(() => group([new CapsuleGeometry(0.062, 0.18, 10, 28), paint("#d3202c"), [0.02, 0.0, 0]], [new CylinderGeometry(0.022, 0.03, 0.03, 16), metal(), [0.02, 0.155, 0]], [new BoxGeometry(0.025, 0.014, 0.1), plastic("#1b1c22"), [0.02, 0.18, 0.02]], [tube([[0.02, 0.16, 0.03], [0.1, 0.12, 0.07], [0.105, -0.02, 0.05]], 0.01, false, 20), plastic("#1b1c22")], [new ConeGeometry(0.022, 0.07, 14), plastic("#1b1c22"), [0.105, -0.05, 0.05]], [new CylinderGeometry(0.0635, 0.0635, 0.09, 28), card("ext", [fill("#fdf7ea"), rect("#ffcd00", 0, 0, 256, 60), text("ABC", "#d3202c", 128, 158, 100)]), [0.02, 0.0, 0]], [new CylinderGeometry(0.014, 0.014, 0.012, 14), gold(), [0.02, 0.16, 0.028], [Math.PI / 2, 0, 0]]), undefined, { yaw: 0.35, out: 0.55, reach: 0.1 }),
  toothbrush: held(() => group([new CapsuleGeometry(0.014, 0.32, 6, 14), plastic("#ffffff"), [0, 0.07, 0]], [new CapsuleGeometry(0.018, 0.1, 6, 14), plastic("#1c8fd0"), [0, -0.03, 0]], ...Array.from({ length: 10 }, (_, i) => mesh(new BoxGeometry(0.012, 0.016, 0.034), plastic(i % 2 ? "#6fd0ee" : "#ffffff"), [(i % 2 ? 1 : -1) * 0.007, 0.16 + Math.floor(i / 2) * 0.018, 0.026]))), undefined, [0, 0, -0.35]),
  briefcase: held(() => group([new BoxGeometry(0.24, 0.16, 0.06), leather("#6a3a1c"), [0, -0.19, 0.01]], [new BoxGeometry(0.244, 0.055, 0.064), leather("#7d4726"), [0, -0.135, 0.01]], [tube([[-0.055, -0.11, 0.01], [-0.05, -0.02, 0], [0, 0, 0], [0.05, -0.02, 0], [0.055, -0.11, 0.01]], 0.011, false, 24), leather("#4a2612")], ...[-1, 1].map((side) => mesh(new BoxGeometry(0.022, 0.03, 0.068), gold(), [side * 0.07, -0.162, 0.01])))),
  captain: (a) => ({ attached: [{ bone: "armL", object: group([new CylinderGeometry(a.arm.radius + 0.034, a.arm.radius + 0.034, 0.066, 32, 1, true), card("captain", [flagBands, text("C", "#ffffff", 200, 138, 130, "#17181c")], 512, 256), undefined, [0, 0.4, 0]]).rotateZ(-Math.atan2(a.armDir[0], -a.armDir[1])) as Object3D, at: [-a.armDir[0] * a.arm.length * 0.3, a.armDir[1] * a.arm.length * 0.3, a.armDir[2] * a.arm.length * 0.3] }] }),
};

/* ---------- espalda: origen en la superficie, hacia -z, para un torso de radio 0,2 ---------- */

const backpack = (body: Material, flap: Material, buckle: Material, extras: Object3D[] = []) => () => group(
  [new CapsuleGeometry(0.115, 0.1, 10, 28), body, [0, -0.01, -0.075], undefined, [1.15, 1, 0.72]], [new CapsuleGeometry(0.075, 0.075, 8, 24), flap, [0, -0.055, -0.15], [0, 0, Math.PI / 2], [0.7, 1, 0.55]], [new SphereGeometry(0.122, 28, 14, 0, TAU, 0, 1.35), flap, [0, 0.05, -0.078], undefined, [1.13, 0.86, 0.76]],
  [new TorusGeometry(0.028, 0.008, 8, 18), flap, [0, 0.165, -0.05]], ...[-1, 1].map((side) => mesh(new BoxGeometry(0.018, 0.05, 0.012), buckle, [side * 0.055, 0.002, -0.166])), ...extras,
);
const bounce = (o: Object3D, m: Motion) => { o.position.y = clamp(-m.lift * 0.05, -0.035, 0.035); o.rotation.set(clamp(-m.lift * 0.14, -0.14, 0.14), 0, clamp(m.swayX * 0.22, -0.2, 0.2)); };

const flapWings = (o: Object3D, m: Motion) => {
  for (const side of [-1, 1]) { const w = findPart(o, side > 0 ? "wingR" : "wingL"); if (w) w.rotation.y = side * (0.42 + Math.sin(m.time * (2 + m.power * 9)) * (0.12 + m.power * 0.4) - Math.max(0, m.lift) * 0.3); }
};
export const featherWings = (materials: Material[], rows: number, scale = 1) => () => {
  const parts = new Group();
  const feather = new Shape();
  feather.moveTo(0, 0);
  feather.bezierCurveTo(0.07, 0.08, 0.06, 0.26, 0.012, 0.36);
  feather.bezierCurveTo(-0.03, 0.28, -0.045, 0.1, 0, 0);
  const geometry = new ExtrudeGeometry(feather, { depth: 0.012, bevelEnabled: true, bevelSize: 0.009, bevelThickness: 0.009, bevelSegments: 2, curveSegments: 10 });
  for (const side of [-1, 1]) {
    const wing = named(side > 0 ? "wingR" : "wingL", new Group());
    for (let r = 0; r < rows; r += 1) for (let i = 0; i < 6 - r; i += 1) {
      const angle = 0.35 + i * 0.32 + r * 0.1;
      wing.add(mesh(geometry, materials[r % materials.length], [side * (0.05 + i * 0.025), 0.05 - i * 0.022, r * 0.02], [0, 0, side * -angle], [1, (1.35 - i * 0.12 - r * 0.32) * scale, 1]));
    }
    wing.position.set(side * 0.05, 0.02, -0.03);
    parts.add(wing);
  }
  return parts;
};

const tank = (body: Material, bandMaterial: Material, nozzle: Material) => () => {
  const parts = group([new BoxGeometry(0.12, 0.2, 0.05), nozzle, [0, 0, -0.04]]);
  for (const side of [-1, 1]) {
    parts.add(mesh(new CapsuleGeometry(0.064, 0.16, 10, 24), body, [side * 0.078, 0.01, -0.09]), mesh(new CylinderGeometry(0.067, 0.067, 0.03, 28), bandMaterial, [side * 0.078, 0.05, -0.09]), mesh(new CylinderGeometry(0.034, 0.056, 0.06, 22), nozzle, [side * 0.078, -0.155, -0.09]));
    const flame = named(`flame${side}`, group([new ConeGeometry(0.042, 0.17, 16), lit("#ff9a1e", 1.4), [0, -0.085, 0], [Math.PI, 0, 0]], [new ConeGeometry(0.022, 0.1, 12), lit("#fff2c0", 1.6), [0, -0.05, 0], [Math.PI, 0, 0]]));
    flame.position.set(side * 0.078, -0.18, -0.09);
    parts.add(flame);
  }
  return parts;
};
const burn = (o: Object3D, m: Motion) => { for (const side of [-1, 1]) { const f = findPart(o, `flame${side}`); if (f) f.scale.set(1, 0.35 + Math.random() * 0.12 + Math.max(0, m.lift) * 0.9 + m.power * 0.9, 1); } };

const capeCloth = (key: string, draws: Draw[], glow = 0, finish: Parameters<typeof fabric>[2] = "cloth") => fabric(`cape:${key}`, draws, finish, 512, 512, glow);
const strapDark = leather("#26221f");

const BACKS: Record<string, GarmentBuilder> = {
  bag: onBack(backpack(cloth("#d3372c"), cloth("#ffb52e"), metal()), bounce, cloth("#a3271f")),
  mochila: onBack(() => group([lathe([[0, -0.13], [0.1, -0.125], [0.122, -0.04], [0.112, 0.07], [0.1, 0.09]], 40), card("mochila", [fill("#f3ead7"), ...[24, 96, 168, 224].map((y, i): Draw => (ctx) => { rect(i % 2 ? "#8a4a22" : "#2a1d17", 0, y, 256, 12)(ctx); for (let x = 0; x < 256; x += 32) poly(i % 2 ? "#c9803c" : "#2a1d17", x, y + 46, x + 16, y + 18, x + 32, y + 46, x + 16, y + 34)(ctx); })], 256, 256, "wool"), [0.02, -0.03, -0.09], undefined, [1, 1, 0.8]], [new TorusGeometry(0.1, 0.013, 10, 36), cloth("#8a4a22", { bump: "knit" }), [0.02, 0.058, -0.09], [Math.PI / 2, 0, 0], [1, 0.8, 1]], ...[-0.05, 0, 0.05].map((x) => mesh(new CylinderGeometry(0.008, 0.012, 0.06, 8), cloth("#2a1d17"), [0.02 + x, -0.18, -0.09]))), bounce, cloth("#8a4a22", { bump: "knit" })),
  trek: onBack(() => { const p = backpack(cloth("#6d6b3c"), cloth("#8a5a30"), metal(), [mesh(new CylinderGeometry(0.044, 0.044, 0.28, 24), cloth("#e4572e"), [0, 0.2, -0.075], [0, 0, Math.PI / 2]), ...[-0.07, 0.07].map((x) => mesh(new TorusGeometry(0.046, 0.008, 8, 24), leather("#3a2417"), [x, 0.2, -0.075], [0, Math.PI / 2, 0])), mesh(new CapsuleGeometry(0.028, 0.08, 6, 16), metal("#8fb0b8"), [0.15, -0.05, -0.07]), mesh(new TorusGeometry(0.052, 0.009, 8, 28), cloth("#f0dfbf"), [-0.145, -0.02, -0.075], [0, Math.PI / 2, 0])])(); return p; }, bounce, leather("#3a2417")),
  cape: cape(cloth("#c8202b", { side: 2 }), "#7d1018", { clasp: gold() }),
  champion_cape: cape(capeCloth("champion", [fill("#1b1517"), (ctx) => { const g = ctx.createLinearGradient(0, 280, 0, 512); g.addColorStop(0, "rgba(255,120,20,0)"); g.addColorStop(1, "rgba(255,150,30,.95)"); ctx.fillStyle = g; ctx.fillRect(0, 280, 512, 232); }, spark("#ffbe3a", 256, 190, 130), line("#ffbe3a", 10, [6, 0, 6, 506, 506, 506, 506, 0])]), "#ff7a14", { clasp: gem("#e4262f"), collar: gold(), length: 0.96 }),
  fut_flag: cape(capeCloth("colombia", [flagBands], 0, "sport"), "#ffcd00", { width: 0.5, length: 0.86 }),
  check_cape: cape(capeCloth("checkers", [checkers("#111214", "#fbfaf6", 0, 0, 512, 512, 64), rect("#d11f2a", 0, 0, 512, 34)], 0, "sport"), "#d11f2a", { clasp: metal(), width: 0.3 }),
  jetpack: onBack(tank(paint("#e4572e"), gold(), metal("#4a4f56")), burn, strapDark),
  space_pack: onBack(() => { const p = group([new BoxGeometry(0.27, 0.28, 0.12), paint("#f3f1ec"), [0, 0.01, -0.08]], [new BoxGeometry(0.2, 0.05, 0.125), plastic("#ff8a1e"), [0, 0.09, -0.081]], ...[-1, 1].map((side) => mesh(new CapsuleGeometry(0.036, 0.17, 8, 18), metal("#c3c8cd"), [side * 0.15, 0, -0.09])), ...[0, 1, 2].map((i) => named(`led${i}`, mesh(new SphereGeometry(0.013, 12, 10), lit(["#8ff06a", "#ffd24a", "#ff5a2a"][i], 1.4), [-0.05 + i * 0.05, -0.05, -0.143]))), [tube([[0.12, 0.13, -0.08], [0.19, 0.17, 0.05], [0.15, 0.13, 0.2]], 0.014, false, 24), plastic("#8a9097")]); return p; }, (o, m) => { bounce(o, m); for (let i = 0; i < 3; i += 1) { const l = findPart(o, `led${i}`); if (l) l.scale.setScalar(Math.sin(m.time * 3 + i * 1.6) > 0 ? 1.15 : 0.7); } }, plastic("#ff8a1e")),
  wing: onBack(() => group([new BoxGeometry(0.62, 0.018, 0.13), surface({ color: "#24252a", roughness: 0.25, bump: "carbon", repeat: 4, coat: 1 }), [0, 0.13, -0.16], [0.18, 0, 0]], [new BoxGeometry(0.62, 0.012, 0.05), paint("#d11f2a"), [0, 0.158, -0.21], [0.42, 0, 0]], ...[-1, 1].flatMap((side) => [mesh(new BoxGeometry(0.014, 0.13, 0.18), paint("#f4f1ec"), [side * 0.315, 0.125, -0.16]), mesh(new BoxGeometry(0.016, 0.024, 0.182), paint("#d11f2a"), [side * 0.315, 0.16, -0.16]), mesh(new BoxGeometry(0.02, 0.15, 0.035), metal("#5a5f66"), [side * 0.09, 0.05, -0.1], [-0.55, 0, 0])]), [new BoxGeometry(0.23, 0.13, 0.045), surface({ color: "#24252a", roughness: 0.3, bump: "carbon", coat: 0.8 }), [0, -0.02, -0.03]]), (o, m) => { o.rotation.x = clamp(m.lift * 0.12, -0.12, 0.12); }, strapDark),
  neon_pack: onBack(() => group([new CapsuleGeometry(0.1, 0.1, 10, 26), plastic("#17181d"), [0, 0, -0.06], undefined, [1.1, 1, 0.55]], named("beacon", mesh(new TorusGeometry(0.066, 0.013, 12, 40), lit("#ffab1f", 1.6), [0, 0.02, -0.125])), [new SphereGeometry(0.03, 18, 12), lit("#ff5a1a", 1.6), [0, 0.02, -0.122]], ...[-1, 1].map((side) => mesh(new CapsuleGeometry(0.009, 0.15, 5, 10), lit("#ffd24a", 1.2), [side * 0.094, 0, -0.095]))), (o, m) => { bounce(o, m); const b = findPart(o, "beacon"); if (b) b.scale.setScalar(1 + 0.16 * Math.max(0, Math.sin(m.time * 4))); }, plastic("#24262c")),
  wings_gold: onBack(featherWings([gold(), surface({ color: "#fff0b8", metalness: 0.6, roughness: 0.3 })], 3), flapWings),
  guitar: onBack(() => { const g = group([new CylinderGeometry(0.115, 0.115, 0.05, 36), paint("#c2571c"), [0, -0.085, 0], [Math.PI / 2, 0, 0]], [new CylinderGeometry(0.086, 0.086, 0.05, 32), paint("#c2571c"), [0, 0.045, 0], [Math.PI / 2, 0, 0]], [new CylinderGeometry(0.098, 0.098, 0.052, 32), paint("#e8953a"), [0, -0.085, 0], [Math.PI / 2, 0, 0]], [new CylinderGeometry(0.034, 0.034, 0.056, 24), plastic("#1b1210"), [0, -0.01, 0], [Math.PI / 2, 0, 0]], [new BoxGeometry(0.032, 0.34, 0.026), paint("#4a2612"), [0, 0.26, -0.012]], [new BoxGeometry(0.055, 0.09, 0.022), paint("#2a1610"), [0, 0.46, -0.012]], [new BoxGeometry(0.07, 0.014, 0.012), plastic("#1b1210"), [0, -0.125, -0.028]], ...[-1, 1].flatMap((side) => [0, 1, 2].map((i) => mesh(new CylinderGeometry(0.006, 0.006, 0.02, 8), gold(), [side * 0.034, 0.43 + i * 0.026, -0.012], [0, 0, Math.PI / 2])))); g.position.set(0, 0.0, -0.05); g.rotation.z = 0.62; return new Group().add(g); }, bounce, leather("#7a4a22")),
  plan_tube: onBack(() => { const t = group([new CylinderGeometry(0.052, 0.052, 0.44, 28), leather("#26272c")], [new CylinderGeometry(0.056, 0.056, 0.05, 28), plastic("#e4572e"), [0, 0.21, 0]], [new CylinderGeometry(0.056, 0.056, 0.05, 28), plastic("#e4572e"), [0, -0.21, 0]], [new CylinderGeometry(0.03, 0.03, 0.14, 20), plastic("#fdfaf3"), [0, 0.28, 0]]); t.position.set(0, 0.05, -0.075); t.rotation.z = -0.55; return new Group().add(t); }, bounce, leather("#26272c")),
  hose: onBack(() => group([new CylinderGeometry(0.075, 0.075, 0.27, 28), paint("#ffcd00"), [-0.05, 0.02, -0.09]], [new SphereGeometry(0.075, 24, 12, 0, TAU, 0, Math.PI / 2), paint("#ffcd00"), [-0.05, 0.155, -0.09]], [new CylinderGeometry(0.018, 0.018, 0.06, 14), metal(), [-0.05, 0.25, -0.09]], ...[0, 1, 2].map((i) => mesh(new TorusGeometry(0.066, 0.017, 10, 32), cloth("#e9e2d0"), [0.09, -0.02, -0.06 - i * 0.032])), [new ConeGeometry(0.022, 0.09, 14), gold(), [0.12, -0.12, -0.12], [0.4, 0, Math.PI]]), bounce, cloth("#d3202c")),
};

/* ---------- pies ---------- */

const neonTick = (_: Object3D[], m: Motion) => { neonSole.emissiveIntensity = 0.9 + Math.max(0, -m.lift) * 1.4 + Math.sin(m.time * 3) * 0.15; };
const neonSole = lit("#ffab1f", 1.01);

const FEET: Record<string, GarmentBuilder> = {
  sneakers: shoe({ id: "sneakers", upper: cloth("#e4572e"), sole: plastic("#ffffff"), toe: plastic("#ffffff"), laces: "#ffffff", accent: cloth("#ffcd00") }),
  boots: shoe({ id: "boots", upper: leather("#6a3a1c"), sole: plastic("#2a1610"), shaft: 0.07, soleHeight: 0.034, laces: "#e8c98a", accent: leather("#8f5630") }),
  skates: shoe({ id: "skates", upper: leather("#fbfaf6"), sole: metal("#8a9097"), shaft: 0.06, laces: "#e4262f", accent: cloth("#e4262f"), studs: undefined, extras: (r) => [[-0.75, 1.7], [0.75, 1.7], [-0.75, -0.7], [0.75, -0.7]].map(([x, z]) => named("wheel", mesh(new CylinderGeometry(0.032, 0.032, 0.03, 18), plastic("#ffb02e"), [x * r, 0.008, z * r], [0, 0, Math.PI / 2]))) }),
  alpargatas: shoe({ id: "alpargatas", upper: cloth("#fbf6ea"), sole: cloth("#c9a25e", { bump: "straw" }), accent: flagStripes }),
  trekboots: shoe({ id: "trekboots", upper: leather("#8a5a30"), sole: plastic("#2a2417"), toe: plastic("#3a2f1c"), shaft: 0.06, soleHeight: 0.04, laces: "#e4572e", accent: cloth("#6d6b3c") }),
  race_boots: shoe({ id: "race_boots", upper: leather("#d11f2a"), sole: plastic("#17181c"), toe: leather("#f4f1ec"), shaft: 0.08, soleHeight: 0.018, accent: leather("#f4f1ec"), laces: "#ffffff" }),
  moto_boots: shoe({ id: "moto_boots", upper: leather("#1a1b20"), sole: plastic("#0f1013"), toe: plastic("#ff6a00"), shaft: 0.12, soleHeight: 0.032, accent: plastic("#ff6a00"), extras: (r) => [0, 1, 2].map((i) => mesh(new BoxGeometry(r * 0.9, 0.018, 0.02), metal(), [0, 0.07 + i * 0.045, r * (1.75 - i * 0.28)], [-0.5, 0, 0])) }),
  cleats: shoe({ id: "cleats", upper: plastic("#fbfaf6", { roughness: 0.25 }), sole: plastic("#15171a"), accent: plastic("#e4572e"), soleHeight: 0.02, extras: (r, side) => [mesh(new CylinderGeometry(0.02, 0.02, 0.014, 18), metal(), [side * r * 0.75, r * 1.42, r * 0.95], [0.5, 0, side * -0.75])] }),
  neon_shoes: shoe({ id: "neon_shoes", upper: cloth("#17181d"), sole: neonSole, accent: neonSole, laces: "#ffd24a", soleHeight: 0.036, tick: neonTick }),
  gold_boots: shoe({ id: "gold_boots", upper: leather("#1b1517"), sole: gold(), toe: gold(), shaft: 0.09, accent: gold(), extras: (r) => [mesh(new IcosahedronGeometry(0.026, 0), gem("#e4262f"), [0, 0.13, r * 1.26])] }),
  fut_boots: shoe({ id: "fut_boots", upper: surface({ color: "#ffcd00", roughness: 0.35, coat: 0.4 }), sole: plastic("#0a3a8f"), accent: plastic("#d11a2a"), laces: "#ffffff", soleHeight: 0.018, studs: plastic("#ffffff") }),
  fut_boots_black: shoe({ id: "fut_boots_black", upper: leather("#17181c"), sole: plastic("#17181c"), accent: plastic("#ffffff"), laces: "#ffffff", soleHeight: 0.018, studs: metal() }),
  fut_boots_gold: shoe({ id: "fut_boots_gold", upper: gold({ roughness: 0.32 }), sole: plastic("#17181c"), accent: plastic("#ffffff"), laces: "#17181c", soleHeight: 0.018, studs: gold() }),
  loafers: shoe({ id: "loafers", upper: paint("#2a1712"), sole: plastic("#120b09"), accent: leather("#4a2c20"), soleHeight: 0.022, extras: (r) => [mesh(new BoxGeometry(r * 0.8, 0.012, 0.02), gold(), [0, r * 1.52, r * 0.95], [0.5, 0, 0])] }),
  clogs: shoe({ id: "clogs", upper: plastic("#ffffff", { roughness: 0.4 }), sole: plastic("#dfe6e8"), accent: plastic("#8fd0e8"), soleHeight: 0.036, extras: (r) => [-0.4, 0, 0.4].map((x) => mesh(new SphereGeometry(0.009, 10, 8), plastic("#8fd0e8"), [x * r, r * 1.42 - Math.abs(x) * 0.02, r * 1.4])) }),
  work_boots: shoe({ id: "work_boots", upper: leather("#c98a3c"), sole: plastic("#2a2417"), toe: metal("#8a9097"), shaft: 0.075, soleHeight: 0.04, laces: "#2a2417", accent: leather("#8a5a20") }),
  rain_boots: shoe({ id: "rain_boots", upper: plastic("#ffc31f", { roughness: 0.25 }), sole: plastic("#17181c"), shaft: 0.11, soleHeight: 0.034, accent: plastic("#e0a010") }),
  space_boots: shoe({ id: "space_boots", upper: cloth("#f3f1ec"), sole: metal("#8a9097"), shaft: 0.1, soleHeight: 0.05, accent: plastic("#ff8a1e"), extras: (r) => [mesh(new BoxGeometry(r * 1.5, 0.03, 0.03), plastic("#ff8a1e"), [0, r * 1.42, r * 1.3], [0.4, 0, 0])] }),
};

export { BACKS, FACES, FEET, HANDS, NECKS };
