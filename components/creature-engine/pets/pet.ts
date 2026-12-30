import { Group, Mesh, SkinnedMesh, Vector3, type Bone, type Material, type Object3D, type Skeleton } from "three";

import { ACT_KEYS, EMOTES, RESTING, TIRED, WAKES, chargeAt, wakeAt, type Act, type Feeling, type PetPose } from "@/lib/creature/acting";
import type { SpeciesId } from "@/lib/creature/forms";
import type { PetVariant } from "@/lib/creature/lineage";
import { partVisible } from "@/lib/creature/stages";
import type { Pose } from "../animator";
import { EXPRESSIONS, type Expression } from "../face";
import { clamp, mix, smoothstep } from "../sdf";
import { petModel, petSkeleton } from "./load";
import { gazeUniforms, isPlush, paintPet, petEyes, petMaterial, petUniforms, surfaceOf } from "./materials";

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
  /** Fuerza las alas plegadas contra el cuerpo (0 libre, 1 plegadas del todo): cofres y espacios estrechos. */
  tuck?: number;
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
  fenix: { height: 1.42, wide: 2.5, drop: 0.2, gait: "ave", crown: { y: 0.2, z: 0.04, r: 0.29 } },
  kitsune: { height: 1.35, wide: 1.35, drop: 0.16, gait: "trote", crown: { y: 0.22, z: 0.05, r: 0.35 } },
  leon: { height: 1.35, wide: 1.2, drop: 0.15, gait: "salto", crown: { y: 0.18, z: 0.08, r: 0.33 } },
  lobo: { height: 1.35, wide: 1.2, drop: 0.21, gait: "salto", crown: { y: 0.2, z: 0.05, r: 0.32 } },
  salamandra: { height: 0.95, wide: 1.35, drop: 0.05, gait: "reptil", crown: { y: 0.14, z: 0.14, r: 0.27 } },
};

const DROWSY = { ...EXPRESSIONS.neutral, open: 0.84, joy: 0.45, smile: 1, tilt: -0.3, brow: 0.5 };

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

/** Cuánto se pliega una pata recogida. */
const LOAF = 1.25;
const SIDES = [["R", 1], ["L", -1]] as const;

/** Mascota mítica: un esqueleto por especie, el mismo director de animación y su propia forma de moverse. */
export class Pet {
  readonly root = new Group();
  readonly uniforms = petUniforms();
  readonly bones: Record<string, Bone>;
  readonly body: Body;
  /** Accesorio de cabeza, apoyado en el cráneo de la especie. */
  readonly headwear = new Group();
  private readonly gaze: ReturnType<typeof gazeUniforms>;
  private readonly skeleton: Skeleton;
  private readonly materials: Material[] = [];
  private readonly parts: { name: string; mesh: Mesh }[] = [];
  private variant: PetVariant;
  private readonly rest: Record<string, { x: number; y: number; z: number }> = {};
  private readonly chains: Record<string, Chain> = {};
  private readonly plumes: { bone: Bone; angle: number; side: number; share: number }[] = [];
  private stride = 0;
  private asleep = 0;
  private fold = 0;
  private jaw = 0.1;
  /** Gesto en curso, suavizado canal a canal. */
  private readonly act = Object.fromEntries(ACT_KEYS.map((key) => [key, 0])) as unknown as Act;
  /** Pose del estudio; null deja a la mascota a su aire. */
  pose: PetPose | null = null;
  /** Expresión elegida a mano: la actúa entera, no solo con los ojos. */
  feeling: Feeling | null = null;
  /** Cuánto se eleva la pose actual: la cámara lo necesita para no cortar la cabeza. */
  get hover() {
    return this.act.hover;
  }
  private waking = -1;
  /** Altura de cada pata sobre su suela, con el esqueleto en reposo. */
  private readonly soles: { bone: Bone; drop: number }[] = [];
  private readonly spot = new Vector3();
  stage = 0;

  constructor(readonly species: SpeciesId, variant: PetVariant) {
    const model = petModel(species);
    if (!model) throw new Error(`La mascota ${species} no está cargada`);
    this.body = BODY[species];
    this.gaze = gazeUniforms(species !== "fenix" && species !== "salamandra");
    const { root, skeleton, bones } = petSkeleton(model);
    this.bones = bones;
    this.skeleton = skeleton;
    this.root.add(root);
    for (const [name, bone] of Object.entries(bones)) this.rest[name] = { x: bone.position.x, y: bone.position.y, z: bone.position.z };
    for (const name of ["pawR", "pawL", "footR", "footL"]) if (bones[name]) this.soles.push({ bone: bones[name], drop: bones[name].getWorldPosition(this.spot).y });
    const shared = new Map<string, Material>();
    for (const { name, geometry } of model.parts) {
      const eyes = name === "eyes", plush = isPlush(name), surface = eyes ? "eyes" : `${surfaceOf(name)}${plush ? "+" : ""}`;
      let material = shared.get(surface);
      if (!material) {
        material = eyes ? petEyes(this.uniforms, this.gaze) : petMaterial(this.uniforms, surfaceOf(name), plush);
        shared.set(surface, material);
        this.materials.push(material);
      }
      const mesh = new SkinnedMesh(geometry, material);
      mesh.bind(skeleton, this.root.matrixWorld.clone().identity());
      mesh.frustumCulled = false;
      mesh.castShadow = mesh.receiveShadow = !eyes;
      mesh.renderOrder = eyes ? 2 : 0;
      this.root.add(mesh);
      this.parts.push({ name, mesh });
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
    this.variant = variant;
    this.setVariant(variant);
  }

  /** Linaje: cambia colores y estilo de las piezas. No toca la etapa. */
  setVariant(variant: PetVariant) {
    this.variant = variant;
    paintPet(this.uniforms, variant.palette, variant.pattern, this.species === "dragon" ? 0.4 : 0);
    this.dress();
  }

  /** Evolución 0–4: enseña las piezas esculpidas de esa etapa. No toca el linaje ni la escala. */
  setStage(stage: number) {
    this.stage = Math.max(0, Math.min(4, Math.round(stage)));
    this.uniforms.uStage.value = this.stage;
    this.dress();
  }

  private dress() {
    for (const { name, mesh } of this.parts) mesh.visible = partVisible(name, this.variant.parts, this.stage);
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

  /** Despierta con la animación propia de su especie. */
  reignite() {
    this.waking = 0;
    this.uniforms.uFlow.value.set(...WAKES[this.species].flow);
  }
  get reigniting() {
    return this.waking >= 0;
  }
  /** Porcentaje de energía recuperada: 100 en cuanto deja de reactivarse. */
  get charge() {
    return this.reigniting ? chargeAt(this.waking) : 100;
  }

  /** Junta emoción, pose, cansancio y reactivación en un solo gesto y lo alcanza sin saltos. */
  private stepAct(m: PetMotion, expression: Expression) {
    const { species, act, uniforms: u } = this, feeling = this.feeling ?? (expression in EMOTES[species] ? (expression as Feeling) : null);
    const wake = WAKES[species], waking = this.waking >= 0;
    if (waking) {
      this.waking += m.dt / wake.seconds;
      u.uLife.value = clamp(this.waking / 0.7);
      u.uSpread.value = 1 - smoothstep(0.75, 1, this.waking);
      this.asleep = 1 - smoothstep(0.08, 0.4, this.waking);
      if (this.waking >= 1) {
        this.waking = -1;
        u.uSpread.value = 0;
      }
    }
    // Una emoción suelta en plena vida se insinúa; elegida en el estudio se actúa del todo.
    const emotion = !waking && feeling ? EMOTES[species][feeling] : undefined, force = this.feeling ? (this.pose && this.pose.id !== "libre" ? 0.55 : 1) : 0.5;
    const tired = waking ? 0 : smoothstep(0.75, 0.5, m.vitality) * smoothstep(0.2, 0.4, m.vitality), rest = waking ? 0 : smoothstep(0.35, 0.15, m.vitality);
    const now = waking ? wakeAt(wake, this.waking < 0 ? 1 : this.waking) : undefined, k = m.dt === 0 ? 1 : 1 - Math.exp(-m.dt * (waking ? 16 : 7));
    for (const key of ACT_KEYS) {
      const body = this.pose?.act[key] ?? 0, mood = (emotion?.[key] ?? 0) * force;
      // Con una pose elegida, la cara y los adornos siguen la emoción; las patas y el tronco, la pose.
      const goal = now ? now[key] ?? 0 : (body !== 0 && Math.sign(body) !== Math.sign(mood) ? body : body + mood) * (1 - tired) * (1 - rest) + (TIRED[species][key] ?? 0) * tired + (RESTING[species][key] ?? 0) * rest;
      act[key] = mix(act[key], goal, k);
    }
    return { flight: waking && this.waking > 0.45 && this.waking < 0.92 ? wake.flight ?? 0 : this.pose?.flight ?? 0, walk: this.pose?.walk ?? 0 };
  }

  /** Las patas pisan el suelo: si una pose las hunde o las deja en el aire, el cuerpo entero se corrige. */
  private plant(z: number) {
    if (this.body.gait === "reptil" && z > 0.5) return;
    const { act, bones } = this, weight = clamp((Math.abs(act.crouch) + Math.abs(act.lean) + Math.abs(act.back) + Math.abs(act.frontR)) * 6 * (1 - z) + act.loaf * 3 + (this.body.gait === "reptil" ? 0 : z * 3)) * (1 - clamp(act.hover * 12));
    if (weight < 0.01) return;
    bones.root.updateMatrixWorld(true);
    this.root.updateWorldMatrix(true, false);
    let low = Infinity;
    for (const { bone, drop } of this.soles) {
      this.spot.set(0, -drop, 0).applyMatrix4(bone.matrixWorld);
      low = Math.min(low, this.root.worldToLocal(this.spot).y);
    }
    bones.root.position.y -= low * weight;
  }

  /** Suma el gesto al esqueleto, ya colocado por la respiración, el paso y el equilibrio. */
  private applyAct(m: PetMotion) {
    const { bones, act: a, species, uniforms: u } = this, bird = this.body.gait === "ave", reptile = this.body.gait === "reptil";
    bones.root.position.y += a.hover - a.crouch;
    bones.hips.rotation.x += a.lean;
    bones.hips.rotation.z += a.roll;
    bones.chest.rotation.y += a.bend;
    bones.neck.rotation.x += a.neck;
    bones.neck.rotation.y += a.turn * 0.45;
    bones.head.rotation.x += a.nod;
    bones.head.rotation.y += a.turn * 0.55;
    bones.head.rotation.z += a.tilt;
    for (const [k, side] of SIDES) {
      if (bones[`front${k}`]) {
        bones[`front${k}`].rotation.x -= (side === 1 ? a.frontR : a.frontL) + a.lean;
        bones[`paw${k}`].rotation.x += a.paw * (side === 1 ? 1 : 0.3);
      }
      bones[`back${k}`].rotation.x -= a.back + a.lean;
      bones[`foot${k}`].rotation.x += bird ? a.foot + a.lean * 0.6 : a.foot;
      if (a.loaf && !bird && !reptile) for (const [upper, lower] of [["front", "paw"], ["back", "foot"]]) {
        bones[`${upper}${k}`].rotation.x -= a.loaf * LOAF;
        bones[`${lower}${k}`].rotation.x += a.loaf * LOAF;
      }
      const ear = bones[`ear${k}`];
      if (ear) {
        ear.rotation.x += a.ear;
        ear.rotation.z -= side * a.droop;
      }
      const wing = bones[`wing${k}`];
      if (wing) wing.rotation.z += side * a.wing * (1 - this.fold);
    }
    const wag = Math.sin(m.time * 9) * 0.28 * a.wag;
    for (let i = 0; bones[`tail${i}`]; i += 1) {
      const bone = bones[`tail${i}`];
      bone.rotation.x += a.tail * (i === 0 ? 0.9 : 0.4) - (i === 0 ? a.lean * 0.8 : 0);
      bone.rotation.y += a.curl * (reptile ? 0.95 : 0.8) + wag * (0.4 + i * 0.2) - (i === 0 ? a.bend * 0.6 : 0);
    }
    for (let c = 0; c < 9; c += 1) {
      const side = c === 0 ? 0 : c % 2 ? 1 : -1, rank = Math.ceil(c / 2), first = bones[`t${c}_0`], plume = bones[`plume${c}_0`];
      if (first) {
        // Las colas se abren por pares sin salir del abanico que ocupan nueve.
        first.rotation.x += a.tail - a.lean * 0.8;
        first.rotation.z -= side * a.fan * (0.2 + rank * 0.07) * (this.stage === 4 ? 0.5 : 1);
        first.rotation.y += a.curl * 0.6;
        bones[`t${c}_1`].rotation.z += wag * 0.5 + side * a.curl * 0.1;
        bones[`t${c}_2`].rotation.z += Math.sin(m.time * 9 - 0.7) * 0.2 * a.wag;
      }
      if (plume) {
        plume.rotation.x += a.tail - a.lean * 0.5;
        plume.rotation.y += (c - 2) * -a.fan * 0.16;
        bones[`plume${c}_1`].rotation.x += a.tail * 0.3 + a.fan * 0.08;
      }
    }
    u.uPuff.value = a.puff * (species === "leon" ? 0.045 : species === "fenix" ? 0.018 : 0.02);
    u.uShake.value = a.shake;
  }

  update(motion: PetMotion, p: Pose, expression: Expression) {
    const extra = this.stepAct(motion, expression);
    const m = extra.flight || extra.walk ? { ...motion, flight: Math.max(motion.flight, extra.flight), walk: Math.max(motion.walk, extra.walk) } : motion;
    const { bones, body, uniforms: u } = this, { time, dt } = m;
    u.uTime.value = time;
    const k = 1 - Math.exp(-dt * 3.2);
    if (!this.reigniting) {
      u.uLife.value = mix(u.uLife.value, m.vitality, dt === 0 ? 1 : k);
      this.asleep = mix(this.asleep, 1 - smoothstep(0.1, 0.4, m.vitality), k);
    }
    const z = smoothstep(0, 1, this.asleep), awake = 1 - z;
    const breath = Math.sin(time * mix(1.9, 0.9, z));

    this.stride += dt * m.walk * (body.gait === "salto" ? 13 : 11);
    const go = Math.min(1, m.walk), air = p.y > 0.08 || m.lift > 0.3 ? 1 : 0;
    const bob = Math.abs(Math.sin(this.stride)) * 0.035 * go;
    const rise = Math.max(0, p.armR, p.armL);
    bones.root.position.y = this.rest.root.y + bob - body.drop * z + breath * 0.004;
    bones.hips.rotation.set(-0.04 * rise * awake, 0, p.hipRoll * 0.45 * awake);
    bones.chest.rotation.set(-p.stretch * 0.4 + (body.gait === "salto" ? Math.sin(this.stride) * 0.12 * go : 0), p.chestYaw * 0.4 + (body.gait === "reptil" ? Math.sin(this.stride) * 0.22 * go : 0), -p.hipRoll * 0.3);
    bones.chest.scale.setScalar(1 + breath * mix(0.012, 0.034, z) + Math.max(0, p.power) * 0.02);
    const tuck = { x: body.gait === "ave" ? 0.32 : body.gait === "reptil" ? 0.1 : 0.24, y: 0.3 };
    bones.neck.rotation.set(mix(p.headPitch * 0.5 - m.look.y * 0.08 - m.roar * 0.25, tuck.x, z), mix(p.headYaw * 0.5 + m.look.x * 0.16, tuck.y, z), p.headRoll * 0.35 * awake);
    bones.head.rotation.set(mix(p.headPitch * 0.7 - m.look.y * 0.12 - m.roar * 0.2, tuck.x * 0.45, z), mix(p.headYaw * 0.55 + m.look.x * 0.2, tuck.y * 0.6, z), mix(p.headRoll * 0.85, 0.07, z));

    if (body.gait === "ave") this.poseBird(p, go, air, z);
    else this.poseLegs(p, go, air, z);
    this.poseEars(m, p, z);
    this.poseTails(m, z, go);
    this.poseWings(m, p, z);
    this.poseFace(m, this.feeling ?? expression, z);
    this.applyAct(m);
    this.plant(z);
  }

  private poseLegs(p: Pose, go: number, air: number, z: number) {
    const { bones, body, stride } = this, reptile = body.gait === "reptil", swing = reptile ? 0.42 : body.gait === "salto" ? 0.8 : 0.62;
    for (const [k, side] of SIDES) {
      const phase = body.gait === "salto" ? side * 0.25 : side * 1.5708, front = Math.sin(stride + phase) * go * swing;
      const back = Math.sin(stride + (body.gait === "salto" ? Math.PI + side * 0.25 : -side * 1.5708)) * go * swing;
      const wave = clamp(side === 1 ? p.armR : p.armL, 0, 2) * 0.62 + (side === 1 ? p.armRFwd : p.armLFwd) * 0.35;
      const bend = clamp(side === 1 ? p.foreR : p.foreL, 0, 1.6) * 0.25, kick = side === 1 ? p.legR : p.legL;
      // Al dormir recogen las patas bajo el pecho, con las plantas en el suelo.
      const lie = reptile ? 0 : LOAF;
      bones[`front${k}`].rotation.set(mix(-wave - front - kick * 0.5 - air * 0.55, -lie, z), reptile ? side * mix(front * 0.8, -0.5, z) : 0, reptile ? side * 0.32 * z : -side * 0.1 * z);
      bones[`paw${k}`].rotation.set(mix(wave * 0.45 - bend + Math.max(0, front) * 0.6 + air * 0.35, lie, z), 0, 0);
      bones[`back${k}`].rotation.set(mix(-back + kick * 0.4 + air * 0.55, -lie, z), 0, reptile ? side * 0.32 * z : -side * 0.16 * z);
      bones[`foot${k}`].rotation.set(mix(Math.max(0, back) * 0.6 - air * 0.3, lie, z), 0, 0);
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
    const droop = z * 0.22 + (1 - m.vitality) * 0.06, flick = Math.max(0, Math.sin(m.time * 0.9) - 0.94) * 5;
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
    const want = Math.max(m.tuck ?? 0, m.vitality < 0.6 && !this.reigniting ? 1 : clamp((bird ? 0.4 : 0.34) - m.flight - clamp(arms + 0.3, 0, 1) * 0.8 - p.power * 0.6 + this.act.shut - this.act.open));
    this.fold = mix(this.fold, Math.max(want, z), 1 - Math.exp(-m.dt * 5));
    const f = this.fold, beat = m.time * mix(1.6, 10.5, m.flight), reach = mix(0.05, 0.55, m.flight) * (1 - f * 0.8);
    for (const [k, side] of SIDES) {
      const raise = clamp(((side === 1 ? p.armR : p.armL) + 0.3) * 0.3, -0.05, 0.5) * (1 - f) * (1 - m.flight * 0.75) - m.flight * (bird ? 0.42 : 0.15);
      const up = Math.sin(beat) * reach + raise - m.lift * 0.15 * (1 - f), follow = Math.sin(beat - 0.9) * reach * 0.8, last = Math.sin(beat - 1.7) * reach * 0.7;
      const wing = bones[`wing${k}`], fore = bones[`fore${k}`];
      wing.rotation.order = "YXZ";
      if (bird) {
        // Plegada: el ala gira hacia el costado y las remiges se alinean una sobre otra.
        wing.rotation.set(f * 0.08, side * f * 1.15, side * (up - f * 0.03));
        fore.rotation.set(0, side * f * 0.52, side * (follow - f * 0.07));
        bones[`hand${k}`].rotation.set(0, 0, side * (last - f * 0.2));
        for (const { bone, angle, side: s, share } of this.plumes) if (s === side) bone.rotation.set(0, 0, s * (f * (angle - share) + Math.sin(beat - 2) * reach * 0.08));
      } else {
        wing.rotation.set(f * 0.11, side * f * 0.89, side * (up - f * 0.35));
        fore.rotation.set(f * 0.24, side * f * 0.47, side * (follow + f * 0.77));
        for (let i = 0; i < 3; i += 1) bones[`fin${i}${k}`].rotation.set(0, 0, side * (last * (1 - i * 0.2) - f * [1.66, 1.33, 1.0][i]));
      }
    }
  }

  private poseFace(m: PetMotion, expression: Expression, z: number) {
    // Con poca energía no está triste ni enfadada: tiene sueño y sonríe con los ojos a medio abrir.
    const drowsy = !this.reigniting && !this.feeling && m.vitality > 0.3 && m.vitality < 0.7;
    const goal = drowsy ? DROWSY : EXPRESSIONS[expression], k = m.dt === 0 ? 1 : 1 - Math.exp(-m.dt * 15), { gaze: g } = this;
    const lids = mix(Math.min(goal.open, mix(0.74, 1, m.vitality)), 0, smoothstep(0.35, 0.8, z));
    g.uOpen.value = mix(g.uOpen.value, lids * (1 - m.blink * 0.96), Math.max(k, m.blink));
    g.uJoy.value = mix(g.uJoy.value, z > 0.4 ? 0 : Math.max(goal.joy, 0), k);
    g.uWink.value = mix(g.uWink.value, z > 0.4 ? 0 : goal.wink, k);
    g.uTilt.value = mix(g.uTilt.value, goal.tilt, k);
    g.uBrow.value = mix(g.uBrow.value, goal.brow * 0.6, k);
    g.uSize.value = mix(g.uSize.value, 0.98 * Math.min(1.08, goal.size * (this.stage === 0 ? 1.05 : 1)), k);
    (g.uGaze.value).set(m.look.x, m.look.y);
    const open = Math.max(0.13 * clamp(goal.smile), goal.mouth * 0.36, m.roar * 0.62, this.act.jaw * 0.62) * (1 - z);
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
