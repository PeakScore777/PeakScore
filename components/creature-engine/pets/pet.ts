import { Group, Mesh, SkinnedMesh, type Bone, type Material, type Object3D, type Skeleton } from "three";

import type { SpeciesId } from "@/lib/creature/forms";
import type { PetVariant } from "@/lib/creature/lineage";
import type { Pose } from "../animator";
import { EXPRESSIONS, type Expression } from "../face";
import { clamp, mix, smoothstep } from "../sdf";
import { petModel, petSkeleton } from "./load";
import { gazeUniforms, paintPet, petEyes, petMaterial, petUniforms, surfaceOf } from "./materials";

export interface PetMotion {
  time: number;
  dt: number;
  swayX: number;
  lift: number;
  /** 0 = alas en reposo, 1 = aleteo pleno. */
  flight: number;
  /** 0 quieta, 1 a la carrera. */
  walk: number;
  /** Rugido, aullido o canto: abre la boca a voluntad. */
  roar: number;
  /** 1 encendida, 0 dormida. */
  vitality: number;
  look: { x: number; y: number };
  blink: number;
}
export const stillMotion = (time = 1.3): PetMotion => ({ time, dt: 0.016, swayX: 0, lift: 0, flight: 0, walk: 0, roar: 0, vitality: 1, look: { x: 0, y: 0 }, blink: 0 });

interface Body {
  /** Alto con cuernos u orejas y ancho con las alas abiertas, en unidades del modelo. */
  height: number;
  wide: number;
  /** Cuánto baja el cuerpo al tumbarse. */
  drop: number;
  /** Paso natural: trote corto, zancada larga o patas abiertas. */
  gait: "trote" | "salto" | "reptil" | "ave";
  /** Radio y altura del cráneo sobre el hueso de la cabeza: ahí se apoyan coronas y diademas. */
  crown: { y: number; z: number; r: number };
}

export const BODY: Record<SpeciesId, Body> = {
  dragon: { height: 1.45, wide: 2.3, drop: 0.17, gait: "trote", crown: { y: 0.24, z: 0.06, r: 0.3 } },
  fenix: { height: 1.42, wide: 1.95, drop: 0.2, gait: "ave", crown: { y: 0.2, z: 0.04, r: 0.29 } },
  kitsune: { height: 1.35, wide: 1.35, drop: 0.16, gait: "trote", crown: { y: 0.22, z: 0.05, r: 0.35 } },
  leon: { height: 1.35, wide: 1.2, drop: 0.15, gait: "salto", crown: { y: 0.18, z: 0.08, r: 0.33 } },
  lobo: { height: 1.35, wide: 1.2, drop: 0.21, gait: "salto", crown: { y: 0.2, z: 0.05, r: 0.32 } },
  salamandra: { height: 0.95, wide: 1.35, drop: 0.05, gait: "reptil", crown: { y: 0.14, z: 0.14, r: 0.27 } },
};

/** Cadena de huesos que llega tarde: cada eslabón persigue al anterior. */
class Chain {
  private readonly lag: number[];
  constructor(private readonly bones: readonly Bone[]) {
    this.lag = bones.map(() => 0);
  }
  update(dt: number, drive: number, pose: (i: number, lag: number, bone: Bone) => void) {
    this.bones.forEach((bone, i) => {
      this.lag[i] = mix(this.lag[i], i === 0 ? drive : this.lag[i - 1], 1 - Math.exp(-dt * 9));
      pose(i, this.lag[i], bone);
    });
  }
}

const SIDES = [["R", 1], ["L", -1]] as const;

/** Mascota mítica: un esqueleto por especie, el mismo director de animación y su propia forma de moverse. */
export class Pet {
  readonly root = new Group();
  readonly uniforms = petUniforms();
  readonly bones: Record<string, Bone>;
  readonly body: Body;
  /** Accesorio de cabeza, apoyado en el cráneo de la especie. */
  readonly headwear = new Group();
  private readonly gaze = gazeUniforms();
  private readonly skeleton: Skeleton;
  private readonly materials: Material[] = [];
  private readonly parts: { group: string; style?: string; mesh: Mesh }[] = [];
  private readonly rest: Record<string, { x: number; y: number; z: number }> = {};
  private readonly chains: Record<string, Chain> = {};
  private readonly plumes: { bone: Bone; angle: number; side: number; share: number }[] = [];
  private stride = 0;
  private asleep = 0;
  private fold = 0;
  private jaw = 0.1;
  private tails = 9;

  constructor(readonly species: SpeciesId, variant: PetVariant) {
    const model = petModel(species);
    if (!model) throw new Error(`La mascota ${species} no está cargada`);
    this.body = BODY[species];
    const { root, skeleton, bones } = petSkeleton(model);
    this.bones = bones;
    this.skeleton = skeleton;
    this.root.add(root);
    for (const [name, bone] of Object.entries(bones)) this.rest[name] = { x: bone.position.x, y: bone.position.y, z: bone.position.z };
    const shared = new Map<string, Material>();
    for (const { name, geometry } of model.parts) {
      const eyes = name === "eyes", surface = eyes ? "eyes" : surfaceOf(name);
      let material = shared.get(surface);
      if (!material) {
        material = eyes ? petEyes(this.uniforms, this.gaze) : petMaterial(this.uniforms, surfaceOf(name));
        shared.set(surface, material);
        this.materials.push(material);
      }
      const mesh = new SkinnedMesh(geometry, material);
      mesh.bind(skeleton, this.root.matrixWorld.clone().identity());
      mesh.frustumCulled = false;
      mesh.castShadow = mesh.receiveShadow = !eyes;
      mesh.renderOrder = eyes ? 2 : 0;
      this.root.add(mesh);
      const [group, style] = name.split("-");
      this.parts.push({ group, style, mesh });
    }
    const chain = (prefix: string) => {
      const list: Bone[] = [];
      while (bones[`${prefix}${list.length}`]) list.push(bones[`${prefix}${list.length}`]);
      if (list.length > 0) this.chains[prefix] = new Chain(list);
    };
    chain("tail");
    for (let i = 0; i < 9; i += 1) { chain(`t${i}_`); chain(`plume${i}_`); }
    for (const [k, side] of SIDES) for (const [row, count, a0, a1] of [["prim", 7, 2.05, 0.75], ["sec", 7, 3, 2.2]] as const)
      for (let i = 0; i < count; i += 1) if (bones[`${row}${i}${k}`]) this.plumes.push({ bone: bones[`${row}${i}${k}`], angle: mix(a0, a1, i / (count - 1)), side, share: row === "prim" ? 0.72 : 0.86 });
    const { crown } = this.body;
    this.headwear.position.set(0, crown.y, crown.z);
    this.headwear.scale.setScalar(crown.r);
    bones.head.add(this.headwear);
    this.setVariant(variant);
  }

  /** Cambia colores y piezas sin recargar el modelo. */
  setVariant(variant: PetVariant) {
    paintPet(this.uniforms, variant.palette, variant.pattern, this.species === "dragon" ? 0.4 : 0);
    for (const { group, style, mesh } of this.parts) if (style) mesh.visible = variant.parts[group] === style;
    this.setTails(this.tails);
  }

  setTails(count: number) {
    this.tails = count;
    for (const { group, mesh } of this.parts) if (/^tail\d$/.test(group)) mesh.visible = Number(group.slice(4)) < count;
  }

  wearCrown(piece: Object3D | null) {
    this.headwear.clear();
    if (piece) this.headwear.add(piece);
  }

  get height() {
    return this.body.height;
  }

  /** Lleva la vitalidad a su valor sin transición: miniaturas y fotografías. */
  settle(vitality: number) {
    this.asleep = 1 - smoothstep(0.1, 0.4, vitality);
    this.fold = vitality < 0.6 ? 1 : 0;
  }

  update(m: PetMotion, p: Pose, expression: Expression) {
    const { bones, body, uniforms: u } = this, { time, dt } = m;
    u.uTime.value = time;
    const k = 1 - Math.exp(-dt * 3.2);
    u.uLife.value = mix(u.uLife.value, m.vitality, dt === 0 ? 1 : k);
    this.asleep = mix(this.asleep, 1 - smoothstep(0.1, 0.4, m.vitality), k);
    const z = smoothstep(0, 1, this.asleep), awake = 1 - z;
    const breath = Math.sin(time * mix(1.9, 0.9, z));

    this.stride += dt * m.walk * (body.gait === "salto" ? 13 : 11);
    const go = Math.min(1, m.walk), air = p.y > 0.08 || m.lift > 0.3 ? 1 : 0;
    const bob = Math.abs(Math.sin(this.stride)) * 0.035 * go;
    const rise = Math.max(0, p.armR, p.armL);
    bones.root.position.y = this.rest.root.y + bob - body.drop * z + breath * 0.004;
    bones.hips.rotation.set(-0.04 * rise * awake, 0, p.hipRoll * 0.45 * awake);
    bones.chest.rotation.set(-p.stretch * 0.4 + (body.gait === "salto" ? Math.sin(this.stride) * 0.12 * go : 0), p.chestYaw * 0.4 + (body.gait === "reptil" ? Math.sin(this.stride) * 0.22 * go : 0), -p.hipRoll * 0.3);
    bones.chest.scale.setScalar(1 + breath * mix(0.012, 0.024, z) + Math.max(0, p.power) * 0.02);
    const tuck = { x: body.gait === "ave" ? 0.32 : body.gait === "reptil" ? 0.1 : 0.24, y: 0.3 };
    bones.neck.rotation.set(mix(p.headPitch * 0.5 - m.look.y * 0.08 - m.roar * 0.25, tuck.x, z), mix(p.headYaw * 0.5 + m.look.x * 0.16, tuck.y, z), p.headRoll * 0.35 * awake);
    bones.head.rotation.set(mix(p.headPitch * 0.7 - m.look.y * 0.12 - m.roar * 0.2, tuck.x * 0.45, z), mix(p.headYaw * 0.55 + m.look.x * 0.2, tuck.y * 0.6, z), mix(p.headRoll * 0.85, 0.07, z));

    if (body.gait === "ave") this.poseBird(p, go, air, z);
    else this.poseLegs(p, go, air, z);
    this.poseEars(m, p, z);
    this.poseTails(m, z, go);
    this.poseWings(m, p, z);
    this.poseFace(m, expression, z);
  }

  private poseLegs(p: Pose, go: number, air: number, z: number) {
    const { bones, body, stride } = this, reptile = body.gait === "reptil", swing = reptile ? 0.42 : body.gait === "salto" ? 0.8 : 0.62;
    for (const [k, side] of SIDES) {
      const phase = body.gait === "salto" ? side * 0.25 : side * 1.5708, front = Math.sin(stride + phase) * go * swing;
      const back = Math.sin(stride + (body.gait === "salto" ? Math.PI + side * 0.25 : -side * 1.5708)) * go * swing;
      const wave = clamp(side === 1 ? p.armR : p.armL, 0, 2) * 0.62 + (side === 1 ? p.armRFwd : p.armLFwd) * 0.35;
      const bend = clamp(side === 1 ? p.foreR : p.foreL, 0, 1.6) * 0.25, kick = side === 1 ? p.legR : p.legL;
      // Al dormir se recuestan hacia delante, con las patas bajo el pecho.
      const lie = reptile ? 0 : 1.38;
      bones[`front${k}`].rotation.set(mix(-wave - front - kick * 0.5 - air * 0.55, -lie, z), reptile ? side * mix(front * 0.8, -0.5, z) : 0, reptile ? side * 0.32 * z : -side * 0.1 * z);
      bones[`paw${k}`].rotation.set(mix(wave * 0.45 - bend + Math.max(0, front) * 0.6 + air * 0.35, 0.12, z), 0, 0);
      bones[`back${k}`].rotation.set(mix(-back + kick * 0.4 + air * 0.55, -lie, z), 0, reptile ? side * 0.32 * z : -side * 0.16 * z);
      bones[`foot${k}`].rotation.set(mix(Math.max(0, back) * 0.6 - air * 0.3, 0.1, z), 0, 0);
    }
  }

  private poseBird(p: Pose, go: number, air: number, z: number) {
    const { bones, stride } = this;
    for (const [k, side] of SIDES) {
      const step = Math.sin(stride + side * 1.5708) * go * 0.7;
      bones[`back${k}`].rotation.set(mix(-step - (side === 1 ? p.legR : p.legL) * 0.6 + air * 0.5, -1.25, z), 0, 0);
      bones[`foot${k}`].rotation.set(mix(step * 0.5 - air * 0.4, 1.0, z), 0, 0);
    }
  }

  private poseEars(m: PetMotion, p: Pose, z: number) {
    const { bones } = this;
    if (!bones.earR) return;
    const droop = z * 0.5 + (1 - m.vitality) * 0.12, flick = Math.max(0, Math.sin(m.time * 0.9) - 0.94) * 5;
    for (const [k, side] of SIDES) bones[`ear${k}`].rotation.set(-m.lift * 0.3 - m.walk * 0.2 + flick * (side === 1 ? 0.6 : 0), 0, side * -(droop + Math.sin(m.time * 1.7 + side) * 0.03 + p.headRoll * 0.2 * side));
  }

  private poseTails(m: PetMotion, z: number, go: number) {
    const { time, dt } = m, drive = -m.swayX;
    this.chains.tail?.update(dt, drive, (i, lag, bone) => {
      const wag = Math.sin(time * (1.4 + go * 4) - i * 0.75) * mix(0.17, 0.02, z);
      // Dormida, la cola rodea el cuerpo.
      bone.rotation.set(Math.sin(time * 1.6 - i * 0.6) * 0.05 * (1 - z) + m.lift * 0.12 + z * (this.body.gait === "reptil" ? 0 : [0.26, 0.04, -0.08, -0.1, 0][i] ?? 0), wag + lag * 0.5 + z * 0.62, 0);
    });
    for (let c = 0; c < 9; c += 1) {
      const side = c === 0 ? 0 : c % 2 ? 1 : -1, rank = Math.ceil(c / 2);
      this.chains[`t${c}_`]?.update(dt, drive, (i, lag, bone) => {
        const own = Math.sin(time * (1.1 + c * 0.07) - i * 0.8 + c * 1.9), lean = Math.cos(time * (0.8 + c * 0.05) - i * 0.6 + c * 2.7);
        bone.rotation.set(own * 0.07 * (1 - z * 0.8) + m.lift * 0.16 - z * (i === 0 ? 0.85 : 0.12) + go * 0.1, 0, lean * 0.08 * (1 - z * 0.8) + lag * 0.35 + z * side * rank * 0.03);
      });
      this.chains[`plume${c}_`]?.update(dt, drive, (i, lag, bone) => {
        const own = Math.sin(time * 1.5 - i * 0.9 + c * 0.8);
        bone.rotation.set(own * 0.09 + m.lift * 0.22 + z * (i === 0 ? 0.18 : 0.12), Math.sin(time * 1.1 - i * 0.7 + c) * 0.06 + lag * 0.4 + (c - 2) * -0.1 * z, 0);
      });
    }
  }

  private poseWings(m: PetMotion, p: Pose, z: number) {
    const { bones, species } = this;
    if (!bones.wingR) return;
    const arms = Math.max(p.armR, p.armL), bird = species === "fenix";
    // Reposo activo: a medio abrir. Los gestos de brazos se vuelven gestos de alas.
    const want = m.vitality < 0.6 ? 1 : clamp((bird ? 0.4 : 0.34) - m.flight - clamp(arms + 0.3, 0, 1) * 0.8 - p.power * 0.6);
    this.fold = mix(this.fold, Math.max(want, z), 1 - Math.exp(-m.dt * 5));
    const f = this.fold, beat = m.time * mix(1.6, 10.5, m.flight), reach = mix(0.05, 0.55, m.flight) * (1 - f * 0.8);
    for (const [k, side] of SIDES) {
      const raise = clamp(((side === 1 ? p.armR : p.armL) + 0.3) * 0.3, -0.05, 0.5) * (1 - f) * (1 - m.flight * 0.75) - m.flight * (bird ? 0.42 : 0.15);
      const up = Math.sin(beat) * reach + raise - m.lift * 0.15 * (1 - f), follow = Math.sin(beat - 0.9) * reach * 0.8, last = Math.sin(beat - 1.7) * reach * 0.7;
      const wing = bones[`wing${k}`], fore = bones[`fore${k}`];
      wing.rotation.order = "YXZ";
      if (bird) {
        // Plegada: el ala gira hacia el costado y las remiges se alinean una sobre otra.
        wing.rotation.set(0, side * f * 1.32, side * (up - f * 0.62));
        fore.rotation.set(0, 0, side * (follow - f * 0.36));
        bones[`hand${k}`].rotation.set(0, 0, side * (last - f * 0.2));
        for (const { bone, angle, side: s, share } of this.plumes) if (s === side) bone.rotation.set(0, 0, s * (f * (angle - share) + Math.sin(beat - 2) * reach * 0.08));
      } else {
        wing.rotation.set(0, side * f * 0.95, side * (up - f * 0.12));
        fore.rotation.set(0, side * f * 0.35, side * (follow - f * 0.1));
        for (let i = 0; i < 3; i += 1) bones[`fin${i}${k}`].rotation.set(0, 0, side * (last * (1 - i * 0.2) - f * [1.75, 1.4, 1.0][i]));
      }
    }
  }

  private poseFace(m: PetMotion, expression: Expression, z: number) {
    const goal = EXPRESSIONS[expression], k = m.dt === 0 ? 1 : 1 - Math.exp(-m.dt * 15), { gaze: g } = this;
    const lids = mix(Math.min(goal.open, mix(0.5, 1, m.vitality)), 0, smoothstep(0.35, 0.8, z));
    g.uOpen.value = mix(g.uOpen.value, lids * (1 - m.blink * 0.96), Math.max(k, m.blink));
    g.uJoy.value = mix(g.uJoy.value, z > 0.4 ? 0 : Math.max(goal.joy, goal.wink * 0.6), k);
    g.uTilt.value = mix(g.uTilt.value, goal.tilt, k);
    g.uBrow.value = mix(g.uBrow.value, goal.brow * 0.6, k);
    g.uSize.value = mix(g.uSize.value, 0.98 * Math.min(1.08, goal.size), k);
    (g.uGaze.value).set(m.look.x, m.look.y);
    const open = Math.max(0.13 * clamp(goal.smile), goal.mouth * 0.36, m.roar * 0.62) * (1 - z);
    this.jaw = mix(this.jaw, open, k);
    this.bones.jaw.rotation.x = this.jaw;
    if (this.bones.head) this.headwear.visible = this.headwear.children.length > 0;
  }

  dispose() {
    this.root.removeFromParent();
    this.skeleton.dispose();
    this.materials.forEach((material) => material.dispose());
  }
}
