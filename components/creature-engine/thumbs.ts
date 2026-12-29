import { PerspectiveCamera } from "three";

import type { SpeciesId } from "@/lib/creature/forms";
import type { PetVariant } from "@/lib/creature/lineage";
import type { Look, Rarity, WardrobeItem } from "@/lib/streak/catalog";
import { emptyPose } from "./animator";
import { Character } from "./character";
import { ChestModel } from "./chest-model";
import { itemModel, shownOnBody } from "./item";
import { loadStage } from "./library";
import { loadPet } from "./pets/load";
import { Pet, stillMotion } from "./pets/pet";
import { createStage, type Stage } from "./stage";

type Job = { key: string; target: HTMLCanvasElement; draw: (studio: Studio) => void };

/** Un único renderizador fuera de pantalla para todas las miniaturas: una por hueco libre del navegador. */
class Studio {
  readonly stage: Stage;
  readonly camera = new PerspectiveCamera(24, 1, 0.1, 40);
  readonly canvas = document.createElement("canvas");
  private person: Character | null = null;
  constructor() {
    this.stage = createStage(this.canvas, { shadows: false, keep: true });
    this.stage.renderer.setSize(256, 256, false);
    this.stage.fire.intensity = 0.2;
  }
  get character() {
    if (!this.person) {
      this.person = new Character();
      this.stage.scene.add(this.person.root);
    }
    this.person.root.visible = true;
    return this.person;
  }
  hidePerson() {
    if (this.person) this.person.root.visible = false;
  }
  shoot(distance: number, y: number, yaw: number, lift: number) {
    this.camera.position.set(Math.sin(yaw) * distance, y + lift, Math.cos(yaw) * distance);
    this.camera.lookAt(0, y, 0);
    this.stage.renderer.render(this.stage.scene, this.camera);
  }
  dispose() {
    this.person?.dispose();
    this.stage.dispose();
  }
}

const YAW: Partial<Record<WardrobeItem["slot"], number>> = { back: Math.PI + 0.5, hat: -0.45, hands: -0.3, feet: -0.6 };

export class ThumbnailQueue {
  private studio: Studio | null = null;
  private jobs: Job[] = [];
  private readonly ready = new Map<string, HTMLCanvasElement>();
  private handle = 0;
  private failed = false;
  private dead = false;

  /** Devuelve una función para cancelar si la tarjeta desaparece antes. */
  item(target: HTMLCanvasElement, entry: WardrobeItem) {
    return this.push(target, `item:${entry.slot}:${entry.id}`, (studio) => {
      studio.hidePerson();
      const model = itemModel(entry);
      studio.stage.scene.add(model.root);
      studio.shoot(3.05, 0, YAW[entry.slot] ?? -0.32, entry.slot === "hat" || entry.slot === "feet" ? 0.7 : 0.35);
      studio.stage.scene.remove(model.root);
      model.dispose();
    }, shownOnBody(entry) ? 1 : undefined);
  }

  portrait(target: HTMLCanvasElement, tier: number, look: Look) {
    return this.push(target, `person:${tier}:${JSON.stringify(look)}`, (studio) => {
      const { character } = studio;
      character.setTier(tier);
      character.setLook(look);
      character.face.set("happy");
      character.face.snap();
      character.rig.armR.rotation.z = -0.35;
      character.rig.armL.rotation.z = 0.35;
      character.root.updateMatrixWorld(true);
      character.update({ time: 1.3, dt: 0, swayX: 0, swayZ: 0, lift: 0, power: 0, visor: 0 });
      studio.shoot(Math.max(4.4, character.height * 2.65), character.height * 0.5, -0.3, 0.4);
    }, tier);
  }

  /** Mascota mítica con su variante. Cada especie carga su modelo solo cuando su tarjeta se ve. */
  pet(target: HTMLCanvasElement, variant: PetVariant, tails: number) {
    return this.push(target, `pet:${variant.species}:${variant.id}:${tails}`, (studio) => {
      studio.hidePerson();
      const pet = new Pet(variant.species, variant), motion = stillMotion();
      pet.setTails(tails);
      for (let i = 0; i < 40; i += 1) pet.update(motion, emptyPose(), "happy");
      pet.root.rotation.y = 0.55;
      studio.stage.scene.add(pet.root);
      pet.root.updateMatrixWorld(true);
      const size = Math.max(pet.height * 1.12, pet.body.wide * 0.92);
      studio.shoot(size * 2.55, pet.height * 0.46, 0, 0.35);
      pet.dispose();
    }, undefined, variant.species);
  }

  chest(target: HTMLCanvasElement, rarity: Rarity) {
    return this.push(target, `chest:${rarity}`, (studio) => {
      studio.hidePerson();
      const model = new ChestModel(rarity);
      model.update(0.4, 0, 0.35);
      studio.stage.scene.add(model.root);
      studio.shoot(rarity === "mitica" ? 6.4 : 5.1, rarity === "mitica" ? 0.72 : 0.5, 0.42, 1);
      studio.stage.scene.remove(model.root);
      model.dispose();
    });
  }

  dispose() {
    this.dead = true;
    window.clearTimeout(this.handle);
    this.jobs = [];
    this.studio?.dispose();
    this.studio = null;
    this.ready.clear();
  }

  private push(target: HTMLCanvasElement, key: string, draw: Job["draw"], needs?: number, species?: SpeciesId) {
    const done = this.ready.get(key);
    if (done) {
      copy(done, target);
      return () => undefined;
    }
    const job: Job = { key, target, draw };
    let cancelled = false;
    const enqueue = () => {
      if (cancelled || this.dead) return;
      this.jobs.push(job);
      this.schedule();
    };
    // Los retratos esperan al modelo de su etapa.
    if (needs === undefined && !species) enqueue();
    else void Promise.all([needs !== undefined && loadStage(needs), species && loadPet(species)]).then(enqueue).catch(() => undefined);
    return () => {
      cancelled = true;
      this.jobs = this.jobs.filter((other) => other !== job);
    };
  }

  private schedule() {
    if (this.handle || this.failed || this.dead || this.jobs.length === 0) return;
    this.handle = window.setTimeout(() => {
      this.handle = 0;
      const start = performance.now();
      // Trabaja en ratos cortos para no quitarle cuadros a la mascota.
      do {
        const job = this.jobs.shift();
        if (job) this.run(job);
      } while (this.jobs.length > 0 && performance.now() - start < 9);
      this.schedule();
    }, 24);
  }

  private run({ key, target, draw }: Job) {
    let image = this.ready.get(key);
    if (!image) {
      try {
        this.studio ??= new Studio();
        draw(this.studio);
      } catch (error) {
        this.failed = true;
        console.error("[Racha] No se pudieron dibujar las miniaturas", error);
        return;
      }
      image = document.createElement("canvas");
      image.width = image.height = 200;
      image.getContext("2d")?.drawImage(this.studio.canvas, 0, 0, 200, 200);
      this.ready.set(key, image);
      if (this.ready.size > 180) this.ready.delete(this.ready.keys().next().value ?? "");
    }
    copy(image, target);
  }
}

function copy(from: HTMLCanvasElement, to: HTMLCanvasElement) {
  to.width = to.height = from.width;
  to.getContext("2d")?.drawImage(from, 0, 0);
  to.dataset.ready = "true";
}
