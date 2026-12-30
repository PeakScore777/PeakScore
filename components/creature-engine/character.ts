import { Group, Mesh, SkinnedMesh, type BufferGeometry, type CanvasTexture, type Object3D, type Skeleton } from "three";

import anatomy from "@/lib/creature/anatomy.json";
import { SLOTS, type GarmentSlot, type Look } from "@/lib/streak/catalog";
import { TIERS, type FireColors } from "@/lib/streak/tiers";
import { anchorsFor, buildRig, type Anchors, type BoneName, type Rig } from "./body";
import { Face } from "./face";
import { FLAME_COLORS, fireSkin, fireUniforms, paintFire } from "./fire";
import { GARMENTS } from "./garments";
import { tierOrnaments } from "./garments/ornaments";
import { stageModel } from "./library";
import { canvasTexture, paintTexture, prepare } from "./materials";
import type { Hides, Motion, Wear } from "./wear";

export const glowTexture = (): CanvasTexture => {
  const texture = canvasTexture("glow", 128, 128, (ctx, w) => {
    const g = ctx.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.25, "rgba(255,255,255,.55)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, w);
  });
  paintTexture(texture);
  return texture;
};

const WEARABLE = SLOTS.filter((slot) => slot.id !== "color").map((slot) => slot.id as GarmentSlot);

/**
 * Criatura base: esqueleto, piel de fuego, capas de llama, cara y equipo.
 * No sabe quién la dibuja ni en qué página vive.
 */
export class Character {
  /** Origen en el suelo, entre los pies. */
  readonly root = new Group();
  readonly face = new Face(anatomy.face);
  readonly flame = fireUniforms();
  anchors: Anchors = anchorsFor(0);
  rig!: Rig;
  headRoot = new Group();
  /** Altura total en la etapa actual, con llama o con lo que la cubra. */
  height = 1.4;
  private readonly body = new Group();
  private skeleton: Skeleton | null = null;
  private tier = -1;
  private look: Look = {};
  private wears: Wear[] = [];
  private worn = new Map<GarmentSlot, string>();
  private release: () => void = () => undefined;
  private readonly skins = [fireSkin(this.flame, false), fireSkin(this.flame, true)] as const;
  private tint: FireColors | null = null;

  constructor() {
    this.root.add(this.body);
  }

  get tierIndex() {
    return this.tier;
  }

  /** La etapa debe estar cargada en la biblioteca antes de mostrarla. */
  setTier(index: number) {
    if (index === this.tier || !stageModel(index)) return;
    this.tier = index;
    this.rebuild();
  }

  setLook(look: Look) {
    if (SLOTS.every(({ id }) => look[id] === this.look[id])) return;
    this.look = look;
    if (this.tier >= 0) this.rebuild();
  }

  /** El hielo tiñe el fuego mientras dura. */
  setTint(colors: FireColors | null) {
    this.tint = colors;
    if (this.tier >= 0) this.repaint();
  }

  private repaint() {
    paintFire(this.flame, this.tint ?? ((this.look.color && FLAME_COLORS[this.look.color]) || TIERS[this.tier].colors));
  }

  bone(name: BoneName): Object3D {
    return this.rig[name];
  }

  update(motion: Motion) {
    this.flame.uTime.value = motion.time;
    this.flame.uHue.value = this.look.color === "rainbow" ? motion.time * 0.9 : 0;
    this.flame.uWind.value.set(-motion.swayX * 0.42, -motion.lift * 0.24, -motion.swayZ * 0.36);
    for (const wear of this.wears) wear.tick?.(motion);
  }

  dispose() {
    this.release();
    this.clear();
    this.face.dispose();
    this.skins.forEach((material) => material.dispose());
  }

  private clear() {
    this.skeleton?.dispose();
    this.body.traverse((node) => {
      if (node instanceof Mesh && !node.geometry.userData.shared) node.geometry.dispose();
    });
    this.body.clear();
    this.headRoot = new Group();
    this.wears = [];
    this.worn.clear();
  }

  private rebuild() {
    const model = stageModel(this.tier);
    if (!model) return;
    this.clear();
    const a = (this.anchors = anchorsFor(this.tier));
    this.repaint();
    this.flame.uCenter.value.set(0, a.headY, 0);
    this.flame.uMass.value.set(...a.mass);

    const { rig, skeleton } = buildRig(a);
    this.rig = rig;
    this.skeleton = skeleton;
    this.body.add(rig.hips);
    const ry = a.mass[1];
    this.headRoot.position.set(0, ry * 0.3, 0);
    rig.head.add(this.headRoot);

    for (const slot of WEARABLE) {
      const id = this.look[slot];
      const build = id ? GARMENTS[slot]?.[id] : undefined;
      if (!id || !build) continue;
      this.wears.push(build(a));
      this.worn.set(slot, id);
    }
    const hidden = new Set<Hides>(this.wears.flatMap((wear) => wear.hides ?? []));
    const flame = !hidden.has("flame");
    this.addSkinned(flame ? model.skin : model.covered, this.skins[this.tier === 3 && !this.look.color ? 1 : 0]);
    const face = this.addSkinned(model.face, this.face.material);
    if (face) {
      face.castShadow = face.receiveShadow = false;
      face.renderOrder = 2;
    }
    this.height = flame ? a.height : a.headY + ry * 1.32;

    const ornaments = tierOrnaments(a, hidden, this.worn);
    if (ornaments) this.wears.push(ornaments);
    for (const wear of this.wears) this.mount(wear);
    // Primero se retiene lo nuevo y luego se suelta lo anterior: lo común no se repinta.
    const release = prepare(this.body);
    this.release();
    this.release = release;
  }

  private addSkinned(geometry: BufferGeometry, material: Mesh["material"]) {
    if (!this.skeleton) return null;
    const skinned = new SkinnedMesh(geometry, material);
    skinned.bind(this.skeleton, this.body.matrixWorld.clone().identity());
    skinned.castShadow = skinned.receiveShadow = true;
    skinned.frustumCulled = false;
    this.body.add(skinned);
    return skinned;
  }

  private mount(wear: Wear) {
    for (const part of wear.skinned ?? []) this.addSkinned(part.geometry, part.material);
    for (const { bone, object, at } of wear.attached ?? []) {
      if (at) object.position.set(...at);
      this.rig[bone].add(object);
    }
    if (wear.crown) {
      wear.crown.scale.set(...this.anchors.mass);
      this.headRoot.add(wear.crown);
    }
  }
}
