import { Group, Vector3 } from "three";

import type { SpeciesId } from "@/lib/creature/forms";
import type { PetVariant } from "@/lib/creature/lineage";
import type { Pose } from "./animator";
import type { Expression } from "./face";
import { Pet } from "./pets/pet";
import { clamp, mix, smoothstep } from "./sdf";

/**
 * Espacio que ocupa cada especie, medido sobre los vértices reales con el esqueleto aplicado (tools/b7.mjs),
 * en unidades del modelo. `fold` es la mitad del ancho con las alas plegadas y las colas sueltas, `open` con las alas abiertas.
 * `back` y `front` son lo que sobresale por detrás (cola) y por delante (hocico).
 */
export const PET_SPACE: Record<SpeciesId, { fold: number; open: number; back: number; front: number; sink: number }> = {
  dragon: { fold: 0.58, open: 1.4, back: 1.35, front: 0.8, sink: 0 },
  fenix: { fold: 0.68, open: 1.42, back: 1.15, front: 0.56, sink: 0.3 },
  kitsune: { fold: 1.0, open: 1.0, back: 0.8, front: 0.78, sink: 0 },
  leon: { fold: 0.55, open: 0.55, back: 0.75, front: 0.65, sink: 0 },
  lobo: { fold: 0.5, open: 0.5, back: 0.9, front: 0.85, sink: 0 },
  salamandra: { fold: 0.54, open: 0.54, back: 1.05, front: 0.72, sink: 0 },
};

/** Cofre: mitad del ancho y del fondo (con holgura) y su altura con la tapa abierta. */
export const CHEST_KEEP = { half: 0.8, back: 0.95, front: 0.55, height: 1.1 } as const;

/** Lo que la mascota hace en cada momento de la apertura. */
export type PetPhase = "enter" | "ready" | "charging" | "opening" | "reveal" | "done";

const WINGED: ReadonlySet<SpeciesId> = new Set(["dragon", "fenix"]);

/**
 * La mascota que acompaña la apertura de un cofre. Tiene su propio espacio: se coloca a un lado (o delante en pantallas estrechas),
 * mantiene las alas plegadas mientras está cerca de la caja y solo las despliega cuando ya está en una zona despejada.
 */
export class ChestPet {
  readonly root = new Group();
  readonly pet: Pet;
  private readonly spot = new Vector3();
  private scale = 0.6;
  private mode: "side" | "front" = "side";
  private restX = 1.4;
  private restZ = 0.42;
  private stageX = 2;
  private stageZ = 0.42;
  private arrival = 0;
  private wary = 0;
  private stage = 0;
  private unfurl = 0;
  private celebrating = 0;
  /** Mitad del ancho de escena que hace falta para ver a la mascota entera en cualquiera de sus posiciones. */
  spanHalf = 1.3;

  constructor(readonly species: SpeciesId, variant: PetVariant, stage = 0) {
    this.pet = new Pet(species, variant);
    this.pet.setStage(stage);
    this.root.add(this.pet.root);
    this.layout(1.6, 1);
  }

  /** Reparte el espacio según la proporción de la pantalla y el ancho que va a ocupar el cofre. */
  layout(aspect: number, chestHalf: number) {
    const space = PET_SPACE[this.species], gap = 0.16;
    this.mode = aspect < 0.85 ? "front" : "side";
    this.scale = this.mode === "front" ? 0.44 : 0.6;
    const s = this.scale;
    if (this.mode === "side") {
      this.restX = CHEST_KEEP.half * chestHalf + gap + space.fold * s;
      this.restZ = 0.42;
      this.stageX = CHEST_KEEP.half * chestHalf + gap + space.open * s + 0.1;
      this.stageZ = 0;
      this.spanHalf = Math.max(1.3, Math.max(this.restX + space.fold * s, this.stageX + space.open * s) + 0.14);
    } else {
      // Delante y a un lado: no tapa el cofre y las alas abiertas caben en la columna central.
      this.restX = Math.max(0.5, CHEST_KEEP.half * 0.7);
      this.restZ = CHEST_KEEP.front + gap + space.back * s;
      // En tableta hay sitio al lado del rótulo del premio; en móvil, solo en el centro.
      this.stageX = aspect > 0.6 ? 0.9 : 0;
      this.stageZ = CHEST_KEEP.front + gap + space.back * s;
      this.spanHalf = Math.max(1.3, this.restX + space.fold * s + 0.1, this.stageX + space.open * s + (this.stageX > 0 ? 0.5 : 0.2));
    }
  }

  /** Vuelve a empezar la llegada: por ejemplo al repetir la escena. */
  reset() {
    this.arrival = 0;
    this.wary = 0;
    this.stage = 0;
    this.unfurl = 0;
    this.celebrating = 0;
  }

  get position() {
    return this.root.position;
  }

  step(dt: number, clock: number, phase: PetPhase, phaseTime: number, pose: Pose, face: Expression, busy: boolean, blink: number, reduced: boolean) {
    const { pet, species } = this, space = PET_SPACE[species], s = this.scale, winged = WINGED.has(species);
    this.arrival += dt;
    const walk = clamp(this.arrival / 0.95), enter = smoothstep(0, 1, walk);
    const wary = phase === "charging" ? clamp(phaseTime / 0.4) : 0;
    this.wary = mix(this.wary, wary, 1 - Math.exp(-dt * 6));
    // La celebración final lleva a la mascota a una zona despejada antes de desplegar nada.
    const done = phase === "done" && !reduced;
    this.celebrating = mix(this.celebrating, done ? 1 : 0, 1 - Math.exp(-dt * 2.4));
    const travel = smoothstep(0.05, 0.95, this.celebrating);
    this.stage = travel;
    const arrived = clamp((travel - 0.96) / 0.04);
    this.unfurl = mix(this.unfurl, arrived > 0 && done ? 1 : 0, 1 - Math.exp(-dt * (done ? 2.2 : 4)));

    const x = mix(mix(this.restX + 3, this.restX, enter) + this.wary * 0.14, this.stageX, this.stage);
    const z = mix(this.restZ, this.stageZ, this.stage);
    const step = Math.sin(this.arrival * 15) * (walk < 1 ? 1 : 0);
    // Se eleva solo cuando va a abrir las alas, y el ave baja del todo las puntas por debajo del suelo.
    const lift = this.unfurl * (winged ? 0.3 + space.sink : 0.0) * s + pose.y * 0.62 + Math.abs(step) * 0.03;
    this.root.position.set(x, lift, z);
    this.root.scale.setScalar(s);
    const aim = this.mode === "side" ? -mix(1.25, 0.6, enter) : -mix(0.9, 0.25, enter);
    this.root.rotation.set(0, pose.yaw + mix(aim, this.mode === "side" ? -0.35 : 0.1, this.stage), pose.roll);

    const flying = this.unfurl;
    const stride = walk < 1 ? 1 : 0;
    pet.update({
      time: clock, dt, swayX: 0, lift: Math.max(0, pose.y) * 0.6 + this.unfurl * 0.5,
      flight: winged ? flying * (0.5 + 0.35 * Math.sin(clock * 1.3) ** 2) : 0, walk: stride,
      roar: species === "dragon" || species === "leon" || species === "lobo" ? flying * smoothstep(0.55, 0.9, Math.sin(clock * 1.4) * 0.5 + 0.5) : 0,
      vitality: 1,
      // Las alas viajan plegadas pegadas al cuerpo mientras haya una caja cerca.
      tuck: winged ? 1 - this.unfurl : 0,
      look: { x: phase === "ready" ? -0.7 : 0, y: phase === "ready" ? 0 : 0.2 }, blink,
    }, pose, busy ? "excited" : face);
    this.root.updateMatrixWorld(true);
  }

  dispose() {
    this.pet.dispose();
    this.root.removeFromParent();
  }
}
