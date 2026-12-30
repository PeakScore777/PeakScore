import {
  BufferAttribute, BoxGeometry, CapsuleGeometry, ConeGeometry, CylinderGeometry, Group, IcosahedronGeometry, Mesh, MeshBasicMaterial, PlaneGeometry, SphereGeometry, TorusGeometry,
  type BufferGeometry, type MeshStandardMaterial, type Object3D,
} from "three";

import type { Rarity } from "@/lib/streak/catalog";
import { cached } from "./cache";
import { featherWings } from "./garments/details";
import { fabric, fill, line, rect, type Draw } from "./kit";
import { gem, glass, gold, lit, metal, plastic, prepare, surface } from "./materials";
import { box, meshField, smax, type Bounds, type Field } from "./sdf";
import { group, mesh } from "./wear";

export interface ChestStyle {
  /** Color de la luz, de los rayos y del nombre de la rareza. */
  glow: string;
  sparks: readonly string[];
  /** Golpes necesarios para que ceda. */
  taps: number;
  /** Segundos de tensión antes de que salte la tapa. */
  charge: number;
  confetti: number;
  shake: number;
}

/** Colores saturados: tienen que leerse igual sobre la interfaz blanca y la oscura. */
export const CHEST_STYLES: Record<Rarity, ChestStyle> = {
  comun: { glow: "#8fb4e0", sparks: ["#b9d2f0", "#6f9fd8", "#ffd23a"], taps: 1, charge: 0.55, confetti: 0, shake: 0.012 },
  poco: { glow: "#57cf2e", sparks: ["#8be05a", "#3aa81e", "#ffd23a"], taps: 2, charge: 0.7, confetti: 18, shake: 0.018 },
  rara: { glow: "#2f9bea", sparks: ["#6cc4ff", "#1f86de", "#1b4fc4"], taps: 2, charge: 0.9, confetti: 34, shake: 0.026 },
  epica: { glow: "#a83aff", sparks: ["#c987ff", "#8f1fef", "#ffc21a"], taps: 3, charge: 1.15, confetti: 56, shake: 0.036 },
  legendaria: { glow: "#ffa51a", sparks: ["#ffd23a", "#ff9a14", "#f4480c"], taps: 3, charge: 1.5, confetti: 90, shake: 0.05 },
  mitica: { glow: "#ff3d7a", sparks: ["#ffc21a", "#ff3d7a", "#22b4f0", "#8f3cff"], taps: 4, charge: 1.9, confetti: 120, shake: 0.06 },
};

const W = 0.76, D = 0.5, H = 0.56, LID = 0.44;
const CELL = 0.034;

/** Textura por la cara dominante: la veta sigue horizontal en frente, lados y tapa. */
function boxUV(geometry: BufferGeometry): BufferGeometry {
  const p = geometry.getAttribute("position"), n = geometry.getAttribute("normal");
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i += 1) {
    const side = Math.abs(n.getX(i)) > 0.7;
    uv[i * 2] = (side ? p.getZ(i) : p.getX(i)) * 0.6 + 0.5;
    uv[i * 2 + 1] = (Math.abs(n.getY(i)) > 0.8 ? p.getZ(i) : p.getY(i)) * 1.1;
  }
  geometry.setAttribute("uv", new BufferAttribute(uv, 2));
  return geometry;
}

const outerBase = (extra: number): Field => {
  const solid = box([0, H / 2, 0], [W + extra, H / 2 + extra, D + extra], 0.05 + extra);
  // Se abre un poco hacia arriba, como un cofre de verdad.
  return (x, y, z) => { const k = 0.94 + 0.06 * (y / H); return solid(x / k, y, z / k) * 0.94; };
};
const outerLid = (extra: number): Field => (x, y, z) => {
  const barrel = Math.hypot(y / (LID / D), z) - (D + extra);
  return smax(smax(barrel * 0.86, Math.abs(x) - W - extra, 0.05), -y - (extra > 0 ? extra : 0), 0.02);
};
const boundsBase: Bounds = { min: [-0.98, -0.1, -0.72], max: [0.98, 0.72, 0.72] };
const boundsLid: Bounds = { min: [-0.98, -0.12, -0.72], max: [0.98, 0.64, 0.72] };

/** Herrajes: el mismo volumen, más grueso, solo donde pasa la banda. */
const straps = (outer: Field, centers: number[], half: number): Field => (x, y, z) => smax(outer(x, y, z), Math.min(...centers.map((c) => Math.abs(x - c))) - half, 0.012);

const shapes = {
  base: () => cached("chest:base", () => boxUV(meshField((x, y, z) => smax(outerBase(0)(x, y, z), -box([0, H * 0.62, 0], [W - 0.09, H * 0.54, D - 0.09], 0.03)(x, y, z), 0.02), boundsBase, CELL))),
  lid: () => cached("chest:lid", () => boxUV(meshField((x, y, z) => smax(outerLid(0)(x, y, z), -smax(smax((Math.hypot(y / (LID / D), z) - (D - 0.08)) * 0.86, Math.abs(x) - W + 0.08, 0.03), -y - 0.05, 0.02), 0.02), boundsLid, CELL))),
  baseBands: () => cached("chest:bb", () => meshField((x, y, z) => Math.min(smax(straps(outerBase(0.028), [-0.46, 0.46], 0.055)(x, y, z), -box([0, H * 0.62, 0], [W - 0.085, H * 0.7, D - 0.085], 0.03)(x, y, z), 0.01), smax(smax(outerBase(0.026)(x, y, z), H - 0.09 - y, 0.01), -box([0, H * 0.62, 0], [W - 0.085, H * 0.7, D - 0.085], 0.03)(x, y, z), 0.01)), boundsBase, 0.03)),
  baseCorners: () => cached("chest:bc", () => meshField((x, y, z) => smax(smax(outerBase(0.036)(x, y, z), Math.max(W - 0.13 - Math.abs(x), D - 0.15 - Math.abs(z)), 0.02), -box([0, H * 0.62, 0], [W - 0.085, H * 0.7, D - 0.085], 0.03)(x, y, z), 0.01), boundsBase, 0.03)),
  lidBands: () => cached("chest:lb", () => meshField((x, y, z) => smax(Math.min(straps(outerLid(0.028), [-0.46, 0.46], 0.055)(x, y, z), smax(outerLid(0.03)(x, y, z), W - 0.055 - Math.abs(x), 0.012), smax(outerLid(0.024)(x, y, z), y - 0.06, 0.012)), -smax(smax((Math.hypot(y / (LID / D), z) - (D - 0.075)) * 0.86, Math.abs(x) - W + 0.075, 0.03), -y - 0.05, 0.02), 0.01), boundsLid, 0.03)),
};

const planks = (key: string, base: string, dark: string, light: string): MeshStandardMaterial => fabric(`chest:${key}`, [
  fill(base),
  (ctx) => {
    for (let row = 0; row < 4; row += 1) {
      const y = row * 128;
      rect(row % 2 ? base : light, 0, y, 512, 128)(ctx);
      for (let i = 0; i < 11; i += 1) line(`${dark}55`, 2 + (i % 3), [0, y + 10 + i * 11, 130, y + 14 + i * 11 + Math.sin(i + row) * 6, 330, y + 8 + i * 11, 512, y + 10 + i * 11])(ctx);
      rect(dark, 0, y, 512, 9)(ctx);
      rect(`${light}`, 0, y + 9, 512, 4)(ctx);
    }
  },
] satisfies Draw[], "shine", 512, 512);
const enamel = (key: string, base: string, light: string, dark: string): MeshStandardMaterial => fabric(`chest:${key}`, [
  fill(base),
  (ctx) => {
    for (let row = 0; row < 2; row += 1) for (let col = 0; col < 4; col += 1) {
      const x = col * 128, y = row * 256;
      line(dark, 8, [x + 14, y + 14, x + 114, y + 14, x + 114, y + 242, x + 14, y + 242, x + 14, y + 14])(ctx);
      line(light, 4, [x + 22, y + 234, x + 22, y + 22, x + 106, y + 22])(ctx);
    }
  },
] satisfies Draw[], "shine", 512, 512);

interface Skin {
  wood: MeshStandardMaterial;
  trim: MeshStandardMaterial;
  lock: MeshStandardMaterial;
  jewel: string;
}
const skinFor = (rarity: Rarity): Skin => {
  switch (rarity) {
    case "comun": return { wood: planks("comun", "#97a3b5", "#6c7789", "#b2bccb"), trim: metal("#dfe4ea", { roughness: 0.36 }), lock: metal("#c3cad2"), jewel: "#3aa0f0" };
    case "poco": return { wood: planks("poco", "#2f8a34", "#124a1a", "#45a848"), trim: metal("#c3c8cd", { roughness: 0.34 }), lock: gold(), jewel: "#8cf060" };
    case "rara": return { wood: enamel("rara", "#1d5fc4", "#5aa4ff", "#0c2f70"), trim: metal("#dfe6ee"), lock: gold(), jewel: "#4ab8ff" };
    case "epica": return { wood: enamel("epica", "#6a22b8", "#b06aff", "#340a66"), trim: gold(), lock: gold(), jewel: "#c86aff" };
    case "legendaria": return { wood: enamel("legendaria", "#b01a1c", "#ff6a3a", "#54080a"), trim: gold(), lock: gold(), jewel: "#ffb52e" };
    case "mitica": return { wood: enamel("mitica", "#fbf4ea", "#ffffff", "#e0a83a"), trim: gold(), lock: gold({ roughness: 0.12 }), jewel: "#ff5a8a" };
  }
};

/** Cofre completo: caja hueca, tapa con bisagra real, herrajes, cerradura y luz interior. */
export class ChestModel {
  readonly root = new Group();
  readonly style: ChestStyle;
  private readonly hinge = new Group();
  private readonly lock = new Group();
  private readonly core: MeshBasicMaterial;
  private readonly seam: MeshBasicMaterial;
  private readonly beam: MeshBasicMaterial;
  private readonly extras: Object3D | null;
  private readonly keyhole: MeshStandardMaterial;
  private readonly release: () => void;

  constructor(readonly rarity: Rarity) {
    const style = (this.style = CHEST_STYLES[rarity]);
    const skin = skinFor(rarity);
    const additive = (opacity: number) => new MeshBasicMaterial({ color: style.glow, transparent: true, opacity, depthWrite: false, side: 2 });
    this.core = additive(0);
    this.seam = additive(0);
    this.beam = additive(0);
    this.keyhole = lit(style.glow, 0.5).clone();

    const base = group([shapes.base(), skin.wood], [shapes.baseCorners(), skin.trim], [shapes.baseBands(), skin.trim]);
    const rivet = new SphereGeometry(0.024, 12, 8);
    for (const x of [-0.46, 0.46]) for (const y of [0.1, 0.3, 0.5]) base.add(mesh(rivet, skin.lock, [x, y, D + 0.022]));
    for (const side of [-1, 1]) base.add(mesh(new TorusGeometry(0.1, 0.02, 10, 28), skin.lock, [side * (W + 0.05), 0.34, 0], [0, Math.PI / 2, 0]), mesh(new CapsuleGeometry(0.03, 0.12, 6, 12), skin.trim, [side * (W + 0.035), 0.43, 0], [Math.PI / 2, 0, 0]));
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) base.add(mesh(new SphereGeometry(0.085, 18, 12), skin.trim, [x * (W - 0.08), 0, z * (D - 0.08)], undefined, [1, 0.7, 1]));

    const lid = group([shapes.lid(), skin.wood], [shapes.lidBands(), skin.trim]);
    for (const x of [-0.46, 0.46]) for (const a of [0.35, 0.85, 1.35]) lid.add(mesh(rivet, skin.lock, [x, Math.sin(a) * (LID + 0.025), Math.cos(a) * (D + 0.025)]));
    lid.position.z = D;
    this.hinge.position.set(0, H + 0.01, -D);
    this.hinge.add(lid);
    for (const x of [-0.46, 0.46]) this.root.add(mesh(new CylinderGeometry(0.035, 0.035, 0.16, 16), skin.trim, [x, H, -D - 0.035], [0, 0, Math.PI / 2]));

    // Cerradura con escudo, gema y ojo luminoso.
    this.lock.add(
      mesh(new BoxGeometry(0.26, 0.27, 0.05), skin.trim), mesh(new BoxGeometry(0.2, 0.21, 0.07), skin.lock),
      mesh(new CylinderGeometry(0.032, 0.032, 0.09, 18), this.keyhole, [0, -0.01, 0.005], [Math.PI / 2, 0, 0]), mesh(new BoxGeometry(0.026, 0.075, 0.09), this.keyhole, [0, -0.055, 0.005]),
      mesh(new IcosahedronGeometry(0.055, 0), gem(skin.jewel), [0, 0.15, 0.03], undefined, [1, 1, 0.6]),
    );
    this.lock.position.set(0, H - 0.02, D + 0.045);
    this.root.add(base, this.hinge, this.lock);

    const inside = new Mesh(new PlaneGeometry(W * 1.76, D * 1.7), this.core);
    inside.rotation.x = -Math.PI / 2;
    inside.position.y = H * 0.55;
    const slit = new Mesh(new BoxGeometry(W * 2.04, 0.03, D * 2.06), this.seam);
    slit.position.y = H + 0.012;
    const shaft = new Mesh(new CylinderGeometry(1.15, 0.5, 2.6, 36, 1, true), this.beam);
    shaft.position.y = H + 1.3;
    shaft.scale.z = 0.7;
    // El haz se desvanece por transparencia, así sirve sobre blanco y sobre negro.
    const height = shaft.geometry.getAttribute("position"), fade = new Float32Array(height.count * 4).fill(1);
    for (let i = 0; i < height.count; i += 1) fade[i * 4 + 3] = height.getY(i) < 0 ? 1 : 0;
    shaft.geometry.setAttribute("color", new BufferAttribute(fade, 4));
    this.beam.vertexColors = true;
    for (const item of [inside, slit, shaft]) item.renderOrder = 4;
    this.root.add(inside, slit, shaft);

    this.extras = this.decorate(rarity, skin, lid);
    this.release = prepare(this.root);
  }

  /** `open` 0–1 gira la tapa sobre la bisagra; `heat` enciende cerradura y rendija. */
  update(time: number, open: number, heat: number) {
    this.hinge.rotation.x = -open * 1.95;
    this.keyhole.emissiveIntensity = 0.5 + heat * 2.6 + Math.sin(time * 3) * 0.15;
    this.seam.opacity = heat * 0.75 * (1 - open);
    this.core.opacity = Math.min(1, heat * 0.4 + open * heat);
    this.beam.opacity = open * heat * (0.3 + Math.sin(time * 5) * 0.03);
    // La cerradura salta al abrirse.
    this.lock.rotation.x = open * 0.5;
    this.lock.position.y = H - 0.02 - open * 0.05;
    const extras = this.extras;
    if (extras) for (const side of [-1, 1]) {
      const wing = extras.getObjectByName(side > 0 ? "wingR" : "wingL");
      if (wing) wing.rotation.y = side * (0.3 + Math.sin(time * 2.6) * 0.14 + open * 0.45 + heat * Math.sin(time * 22) * 0.08);
    }
  }

  dispose() {
    this.release();
    this.root.traverse((node) => {
      if (node instanceof Mesh && !node.geometry.userData.shared) node.geometry.dispose();
    });
    for (const material of [this.core, this.seam, this.beam, this.keyhole]) material.dispose();
  }

  private decorate(rarity: Rarity, skin: Skin, lid: Group): Object3D | null {
    if (rarity === "comun") return null;
    // Gemas del frente a partir de poco común.
    for (const x of [-0.24, 0.24]) this.root.add(mesh(new IcosahedronGeometry(rarity === "poco" ? 0.045 : 0.06, 0), gem(skin.jewel), [x, 0.24, D + 0.012], undefined, [1, 1.3, 0.5]));
    if (rarity === "poco") return null;
    lid.add(mesh(new IcosahedronGeometry(0.08, 0), gem(skin.jewel), [0, LID * 0.72, D * 0.72], [-0.7, 0, 0], [1.2, 1.2, 0.6]), mesh(new TorusGeometry(0.1, 0.02, 10, 30), skin.trim, [0, LID * 0.71, D * 0.71], [-0.75, 0, 0]));
    if (rarity === "rara") return null;
    // Crestas de llama en la tapa: épica con puntas, legendaria con lenguas de fuego.
    const count = rarity === "epica" ? 5 : 7;
    const ember = rarity === "legendaria" ? lit("#ff8a14", 1.2) : gold();
    for (let i = 0; i < count; i += 1) {
      const x = (i / (count - 1) - 0.5) * W * 1.7, tall = 0.16 + (1 - Math.abs(x) / W) * (rarity === "epica" ? 0.12 : 0.24);
      lid.add(mesh(new ConeGeometry(0.06, tall, rarity === "epica" ? 4 : 10), i % 2 && rarity === "legendaria" ? lit("#ffd24a", 1.2) : ember, [x, LID + tall * 0.42, 0], [0, 0, -x * 0.35], [1, 1, 0.7]));
    }
    for (const side of [-1, 1]) for (const z of [-1, 1]) lid.add(mesh(new ConeGeometry(0.05, 0.2, 8), gold(), [side * (W + 0.03), 0.12, z * (D - 0.12)], [0, 0, side * -0.9]));
    if (rarity !== "mitica") return null;
    const wings = featherWings([surface({ color: "#fffaf0", roughness: 0.3, emissive: "#ffd6e0", emissiveIntensity: 0.35 }), gold(), surface({ color: "#ffb8cc", roughness: 0.3, emissive: "#ff5a8a", emissiveIntensity: 0.4 })], 3, 2.1)();
    wings.position.set(0, H * 0.7, -D * 0.6);
    wings.scale.setScalar(1.55);
    this.root.add(wings, mesh(new SphereGeometry(0.1, 24, 16), glass("#ffe0ea", 0.8), [0, H + LID + 0.36, 0]), mesh(new TorusGeometry(0.24, 0.014, 8, 48), plastic("#ffffff", { emissive: "#ff8ab0", emissiveIntensity: 0.9 }), [0, H + LID + 0.36, 0], [Math.PI / 2 - 0.3, 0, 0]));
    return wings;
  }
}
