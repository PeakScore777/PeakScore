import { Color, Group, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry, type Texture, Vector3 } from "three";

import { RARITY_ORDER, type Chest, type Look, type WardrobeItem } from "@/lib/streak/catalog";
import { Animator, PRIORITY } from "./animator";
import { ChestPet } from "./chest-pet";
import { carryFor } from "@/lib/creature/grips";
import type { SpeciesId } from "@/lib/creature/forms";
import type { PetVariant } from "@/lib/creature/lineage";
import { glowTexture, Character } from "./character";
import { ChestModel, CHEST_STYLES } from "./chest-model";
import { Fireball, Shield, Tornado } from "./effects";
import { Ground } from "./ground";
import { itemModel, shownOnBody, type ItemModel } from "./item";
import { Particles } from "./particles";
import { applyPose } from "./posing";
import { Runtime } from "./runtime";
import { Rays } from "./scenery";
import { clamp, mix, smoothstep } from "./sdf";
import { SoundBoard } from "./sound";
import { createStage } from "./stage";
import { TIERS } from "@/lib/streak/tiers";

/** Lo que la interfaz necesita saber para rotular cada momento. */
export type ChestMoment = "enter" | "ready" | "charging" | "opening" | "reveal" | "done";

interface ChestOptions {
  chest: Chest;
  tier: number;
  look: Look;
  /** Mascota mítica seleccionada: acompaña la apertura en lugar de la llama. */
  pet?: { species: SpeciesId; variant: PetVariant; stage: number } | null;
  dark: boolean;
  sound: SoundBoard;
  /** Reclama el premio en el servidor. La tapa solo se abre si responde que sí. */
  claim: () => Promise<boolean>;
  onMoment: (moment: ChestMoment, item: WardrobeItem | null, hits: number) => void;
}

/**
 * Cada rareza tiene su propia puesta en escena, no el mismo efecto con otro color:
 * común rueda desde un lado · poco común cae y rebota · rara se arma con cristales ·
 * épica sale de un remolino · legendaria llega como meteoro · mítica rompe un cascarón de luz.
 */
const ENTRANCE = { comun: 0.95, poco: 1.15, rara: 1.35, epica: 1.75, legendaria: 1.7, mitica: 2.2 } as const;

const easeOutBack = (t: number) => 1 + 2.4 * Math.pow(t - 1, 3) + 1.4 * Math.pow(t - 1, 2);

/** Escena de apertura: presentación, golpes, tensión, bisagra, revelación y celebración. */
export class ChestEngine extends Runtime {
  private readonly chest: ChestModel;
  private readonly holder = new Group();
  private readonly particles = new Particles();
  private readonly ground = new Ground(1.25);
  private readonly vortex = new Tornado();
  private readonly meteor = new Fireball();
  private readonly shell = new Shield();
  private readonly spot = new Vector3();
  private arrived = false;
  private readonly rays: Rays;
  private readonly rays2: Rays;
  private readonly flash: Mesh<PlaneGeometry, MeshBasicMaterial>;
  private readonly buddy: Character | null;
  private readonly petBuddy: ChestPet | null;
  private readonly buddyHolder = new Group();
  private readonly animator = new Animator();
  private readonly items: WardrobeItem[];
  private readonly rank: number;
  private moment: ChestMoment = "enter";
  private time = 0;
  private hits = 0;
  private kick = 0;
  private heat = 0;
  private open = 0;
  private granted: boolean | null = null;
  private index = -1;
  private model: ItemModel | null = null;
  private turn = 0;
  private turnSpeed = 1;
  private drag: { x: number } | null = null;
  private away = 0;
  private punch = 0;
  private fast = false;

  constructor(canvas: HTMLCanvasElement, private readonly options: ChestOptions) {
    super(createStage(canvas, { shadows: true }), new PerspectiveCamera(30, 1, 0.1, 60), canvas);
    const { chest } = options;
    const style = CHEST_STYLES[chest.rarity];
    this.rank = RARITY_ORDER.indexOf(chest.rarity);
    // Lo mejor siempre al final.
    this.items = [...chest.items].sort((a, b) => RARITY_ORDER.indexOf(a.rarity) - RARITY_ORDER.indexOf(b.rarity) || b.name.length - a.name.length);
    this.chest = new ChestModel(chest.rarity);
    this.ground.tint(style.glow);
    this.ground.setTheme(options.dark);
    // El remolino y el cascarón toman los colores del cofre.
    for (const effect of [this.vortex, this.shell]) {
      const [a, b, c] = [style.sparks[0], style.glow, style.sparks[style.sparks.length - 1]];
      effect.uniforms.uCore.value = new Color(a).lerp(new Color("#ffffff"), 0.35);
      effect.uniforms.uMid.value = new Color(b);
      effect.uniforms.uTip.value = new Color(c);
    }
    this.rays = new Rays(8, 12);
    this.rays2 = new Rays(6, 7);
    for (const rays of [this.rays, this.rays2]) rays.mesh.material.color.set(style.glow);
    this.flash = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: glowTexture() as Texture, color: style.glow, transparent: true, opacity: 0, depthWrite: false, depthTest: false }));
    this.flash.renderOrder = 9;
    this.holder.add(this.chest.root);
    this.buddy = options.pet ? null : new Character();
    this.petBuddy = options.pet ? new ChestPet(options.pet.species, options.pet.variant, options.pet.stage) : null;
    this.buddy?.setTier(options.tier);
    this.buddy?.setLook(options.look);
    this.animator.tempo = TIERS[options.tier].tempo;
    this.animator.carry = carryFor(options.look.hands);
    this.buddyHolder.add(this.buddy ? this.buddy.root : this.petBuddy!.root);
    this.buddyHolder.visible = false;
    this.buddyHolder.scale.setScalar(this.petBuddy ? 1 : 0.62 * TIERS[options.tier].scale);
    this.stage.fire.color.set(style.glow);
    this.stage.scene.add(this.ground.root, this.vortex.root, this.meteor.root, this.shell.root, this.holder, this.particles.root, this.rays.mesh, this.rays2.mesh, this.flash, this.buddyHolder);
    this.holder.visible = false;
  }

  /** Toque, clic o tecla: golpea el cofre o pasa a la siguiente prenda. */
  hit() {
    this.options.sound.unlock();
    if (this.moment === "ready") {
      this.hits += 1;
      this.kick = 1;
      this.options.sound.play("knock");
      this.particles.burst({ at: [0, 0.6, 0.6], count: 10 + this.hits * 6, colors: this.chest.style.sparks, speed: 1.5, gravity: 3, life: 0.6, size: 0.05 });
      if (this.hits >= this.chest.style.taps) this.charge();
      else this.tell("ready");
    } else if (this.moment === "reveal" && this.time > 0.9) this.next();
  }

  /** Salta la animación; el premio se reclama igual. */
  skip() {
    if (this.moment === "enter" || this.moment === "ready") {
      this.hits = this.chest.style.taps;
      this.settle();
      this.charge();
    }
    this.fast = true;
  }

  pointerDown(x: number) {
    this.drag = { x };
  }
  pointerMove(x: number) {
    if (!this.drag || !this.model) return;
    this.turn += (x - this.drag.x) * 0.012;
    this.turnSpeed = 0;
    this.drag.x = x;
  }
  pointerUp() {
    this.drag = null;
    this.turnSpeed = 1;
  }

  protected override onResize() {
    this.particles.setScale(this.height * Math.min(window.devicePixelRatio || 1, 2) * 1.8);
    // La escena sube un poco para dejar sitio al rótulo y a los botones.
    this.camera.setViewOffset(this.width, this.height, 0, this.height * 0.13, this.width, this.height);
    this.petBuddy?.layout(this.camera.aspect, this.chestHalf());
  }

  /** Mitad del ancho del cofre en este momento (se encoge al mostrar el premio). */
  private chestHalf() {
    return this.grow * mix(1, 0.76, this.away);
  }
  protected override onQuality() {
    if (this.particles) this.particles.density = [1, 0.6, 0.35][this.quality];
  }

  override dispose() {
    super.dispose();
    this.model?.dispose();
    this.chest.dispose();
    this.buddy?.dispose();
    this.petBuddy?.dispose();
    this.particles.dispose();
    this.ground.dispose();
    for (const effect of [this.vortex, this.meteor, this.shell]) effect.dispose();
    this.rays.dispose();
    this.rays2.dispose();
    this.flash.geometry.dispose();
    this.flash.material.dispose();
    this.stage.dispose();
  }

  private arrival = 0;
  private wary = 0;

  private tell(moment: ChestMoment) {
    // La mascota se acerca en cuanto el cofre está en su sitio, sea cual sea su rareza.
    if (moment === "ready" && !this.reduced && !this.buddyHolder.visible) this.buddyHolder.visible = true;
    if (moment !== this.moment) this.time = 0;
    this.moment = moment;
    this.options.onMoment(moment, this.items[this.index] ?? null, this.hits);
  }

  private charge() {
    this.tell("charging");
    this.options.sound.play("charge");
    this.granted = null;
    void this.options.claim().then((ok) => {
      this.granted = ok;
    });
  }

  private next() {
    const { sound } = this.options;
    if (this.model) {
      this.stage.scene.remove(this.model.root);
      this.model.dispose();
      this.model = null;
    }
    this.index += 1;
    const entry = this.items[this.index];
    if (!entry) {
      this.index = this.items.length - 1;
      this.show(this.items[this.index]);
      this.tell("done");
      return;
    }
    this.show(entry);
    this.turn = -0.5;
    this.punch = 1;
    this.time = 0;
    const last = this.index === this.items.length - 1;
    this.tell(last ? "done" : "reveal");
    sound.play(this.rank >= 4 && last ? "legend" : this.rank >= 3 ? "epic" : "reward");
    const { style } = this.chest;
    this.particles.burst({ at: [0, 1.5, 0], count: 26 + this.rank * 14, colors: style.sparks, speed: 2 + this.rank * 0.3, spread: 0.3, life: 0.9, size: 0.06 });
    if (last) this.particles.confetti([0, 1.9, 0.2], style.confetti, style.sparks, 2.4 + this.rank * 0.25);
    if (last && !this.reduced) this.animator.play(this.rank >= 5 ? "flip" : this.rank >= 4 ? "cheer" : this.rank === 3 ? "dance" : this.rank === 2 ? "jump" : "admire", PRIORITY.event);
  }

  private show(entry: WardrobeItem) {
    this.worn = shownOnBody(entry);
    this.model = itemModel(entry, 1);
    this.stage.scene.add(this.model.root);
  }

  protected step(dt: number) {
    this.time += dt;
    const { style } = this.chest;
    const t = this.time, calm = this.reduced;
    let shake = 0;

    if (this.moment === "enter") {
      this.enter(t, calm);
    } else if (this.moment === "ready") {
      // Se impacienta: un brinco cada poco para invitar a tocarlo.
      const beat = (t * 0.55) % 1, wiggle = calm ? 0 : smoothstep(0.7, 0.76, beat) * (1 - smoothstep(0.92, 1, beat));
      this.holder.rotation.z = Math.sin(t * 38) * 0.035 * wiggle;
      this.holder.position.y = Math.abs(Math.sin(t * 19)) * 0.05 * wiggle;
      this.heat = mix(this.heat, (this.hits / style.taps) * 0.6 + 0.08 + wiggle * 0.1, 1 - Math.exp(-dt * 6));
    } else if (this.moment === "charging") {
      const k = this.fast ? 1 : clamp(t / style.charge);
      this.heat = mix(this.heat, 0.5 + k * 0.5, 1 - Math.exp(-dt * 8));
      shake = calm ? 0 : style.shake * (0.4 + k);
      this.holder.rotation.z = calm ? 0 : Math.sin(t * 60) * 0.03 * k;
      this.holder.position.y = calm ? 0 : Math.abs(Math.sin(t * 31)) * 0.045 * k;
      if (Math.random() < dt * (18 + this.rank * 12)) this.particles.burst({ at: [0, 0.62, 0.2], count: 3, colors: style.sparks, speed: 1.9, life: 0.55, size: 0.05, gather: true });
      if (this.granted === false) {
        this.hits = 0;
        this.heat = 0;
        this.holder.rotation.z = 0;
        this.holder.position.y = 0;
        this.tell("ready");
      } else if (this.granted && k >= 1) this.burst();
    } else if (this.moment === "opening") {
      this.open = easeOutBack(clamp(t / 0.42));
      this.heat = 1;
      shake = calm ? 0 : style.shake * 1.4 * (1 - clamp(t / 0.6));
      if (this.fast || t > 0.5 + this.rank * 0.07) {
        this.open = 1;
        this.next();
      }
    }

    this.kick = Math.max(0, this.kick - dt * 5);
    this.punch = Math.max(0, this.punch - dt * 1.7);
    const revealed = this.moment === "reveal" || this.moment === "done";
    this.away = mix(this.away, revealed ? 1 : 0, 1 - Math.exp(-dt * 5));
    if (revealed) this.holder.rotation.z = 0;
    const squash = this.moment === "ready" || this.moment === "charging" ? this.kick * Math.sin(this.kick * 9) * 0.13 : 0;
    const size = this.grow * mix(1, 0.76, this.away);
    this.holder.scale.set((1 + squash) * size, (1 - squash) * size, (1 + squash) * size);
    if (revealed) this.holder.position.set(0, mix(this.holder.position.y, 0, 0.2), -0.85 * this.away);
    this.chest.update(this.clock, this.open, this.heat * (1 - this.away * 0.45));

    if (this.model) {
      const rise = easeOutBack(clamp(t / 0.55));
      this.turn += dt * 0.9 * this.turnSpeed * (calm ? 0.3 : 1) + (calm ? 0 : this.punch * dt * 9);
      // Las rarezas altas suben en espiral; las sencillas saltan en arco.
      const spiral = calm || this.rank < 3 ? 0 : (1 - clamp(t / 0.9)) * 0.55, arc = this.rank < 2 && !calm ? Math.sin(clamp(t / 0.55) * Math.PI) * 0.35 : 0;
      this.model.root.position.set(Math.sin(t * 9) * spiral + arc, mix(0.6, 1.82, rise) + Math.sin(this.clock * 1.8) * 0.03, 0.25 + Math.cos(t * 9) * spiral);
      this.model.root.scale.setScalar(1.12 * Math.max(0.02, clamp(t / 0.4)) * (1 + this.punch * 0.12));
      // Lo que va puesto se balancea de frente; lo suelto da la vuelta completa.
      this.model.root.rotation.set(0.06, this.worn ? Math.sin(this.turn) * 0.7 : this.turn, 0);
      this.model.tick({ time: this.clock, dt, swayX: Math.sin(this.clock * 1.4) * 0.12, swayZ: 0, lift: 0, power: this.punch, visor: smoothstep(0.55, 0.95, Math.sin(this.clock * 0.9)) });
    }

    const light = revealed ? 0.2 + this.rank * 0.06 : this.heat * 0.16 * (this.rank / 5);
    for (const [rays, direction] of [[this.rays, 1], [this.rays2, -1.4]] as const) {
      rays.mesh.material.opacity = mix(rays.mesh.material.opacity, this.rank === 0 ? light * 0.5 : light, 1 - Math.exp(-dt * 5));
      rays.mesh.position.set(0, 1.75, -1.6);
      rays.mesh.quaternion.copy(this.camera.quaternion);
      rays.mesh.rotateZ(this.clock * 0.3 * direction);
    }
    // Mítica: los rayos recorren los colores de la colección.
    if (this.rank === 5) this.rays2.mesh.material.color.set(style.sparks[Math.floor(this.clock * 2) % style.sparks.length]);

    this.flash.material.opacity = Math.max(0, this.flash.material.opacity - dt * 2.4);
    this.flash.position.set(0, 1.0, 1.4);
    this.flash.scale.setScalar(6);
    this.flash.quaternion.copy(this.camera.quaternion);
    this.ground.update(this.holder.position.x, this.holder.visible ? this.holder.position.y : 2, this.heat * 0.6 + this.away * 0.3, this.clock);
    this.finale(dt);
    this.stage.fire.position.set(0, 1.0 + this.open * 0.5, 0.7);
    this.stage.fire.intensity = 0.2 + (this.heat * 1.8 + this.open * 1.4) * (1 - this.away * 0.86);

    if (this.buddyHolder.visible) this.stepBuddy(dt);
    this.particles.update(dt);

    // La cámara se acerca durante la tensión y retrocede para mostrar la prenda.
    const half = Math.tan((this.camera.fov * Math.PI) / 360);
    const wide = Math.max(1.275, this.petBuddy?.spanHalf ?? 0), need = Math.max(3.55 / 2 / half, wide / (half * this.camera.aspect));
    // Con una mascota al lado el encuadre ya está justo: el acercamiento de la tensión es mínimo para que nada se corte.
    const close = this.moment === "charging" ? 1 - (this.petBuddy ? 0.03 : 0.16) * clamp(t / style.charge) : 1;
    // Al mostrar el premio la escena se aleja y sube: la etiqueta de rareza queda por debajo del cofre.
    this.camera.setViewOffset(this.width, this.height, 0, this.height * mix(0.13, 0.2, this.away), this.width, this.height);
    const distance = need * mix(1, 1.16, this.away) * close * (1 - this.punch * 0.07);
    this.camera.position.set((Math.random() - 0.5) * shake, 1.7 + (Math.random() - 0.5) * shake, distance);
    this.camera.lookAt(0, mix(0.72, 1.3, this.away), 0);
  }

  /** Entrada propia de cada rareza. */
  private enter(t: number, calm: boolean) {
    const { rarity } = this.options.chest, { style } = this.chest, { holder } = this;
    const total = calm ? 0.3 : ENTRANCE[rarity];
    if (calm) {
      holder.visible = true;
    } else if (rarity === "comun") {
      const k = clamp(t / 0.75), slide = 1 - Math.pow(1 - k, 3);
      holder.visible = true;
      holder.position.set(mix(-3.4, 0, slide), Math.abs(Math.sin(slide * Math.PI * 3)) * 0.28 * (1 - k), 0);
      holder.rotation.set(0, 0, (1 - slide) * 0.5);
      if (k >= 1) this.land();
    } else if (rarity === "poco") {
      const fall = clamp(t / 0.5);
      holder.visible = true;
      holder.position.y = fall < 1 ? 4 * (1 - fall * fall) : Math.abs(Math.sin((t - 0.5) * 8)) * 0.35 * Math.exp(-(t - 0.5) * 5.5);
      if (fall >= 1) this.land();
    } else if (rarity === "rara") {
      if (t < 0.85 && Math.random() < 0.9) this.particles.burst({ at: [0, 0.6, 0], count: 4, colors: style.sparks, speed: 3.1, life: 0.6, size: 0.07, gather: true });
      const k = clamp((t - 0.72) / 0.4);
      holder.visible = k > 0;
      this.grow = Math.max(0.01, easeOutBack(k));
      holder.rotation.y = (1 - k) * 2.4;
      if (k >= 1) this.land();
    } else if (rarity === "epica") {
      const spin = smoothstep(0, 0.5, t) * (1 - smoothstep(1.2, 1.65, t)), k = clamp((t - 0.75) / 0.55);
      this.vortex.root.scale.set(1.15, 2.3 * Math.max(0.05, spin), 1.15);
      this.vortex.show(this.clock, spin);
      holder.visible = k > 0;
      this.grow = Math.max(0.01, k);
      holder.position.y = Math.sin(k * Math.PI) * 1.1;
      holder.rotation.y = (1 - k) * 9;
      if (k >= 1) this.land();
    } else if (rarity === "legendaria") {
      const k = clamp((t - 0.25) / 0.6), boom = clamp((t - 0.85) / 0.3);
      this.spot.set(mix(2.6, 0, k), mix(4.4, 0.55, k * k), mix(-2.4, 0, k));
      this.meteor.place(this.spot, 0.34 + boom * 0.9);
      this.meteor.show(this.clock, k > 0 ? 1 - boom : 0);
      if (k > 0 && k < 1) this.particles.burst({ at: [this.spot.x, this.spot.y, this.spot.z], count: 4, colors: style.sparks, speed: 0.5, spread: 0.2, life: 0.7, size: 0.11 });
      holder.visible = k >= 1;
      this.grow = Math.max(0.01, easeOutBack(clamp((t - 0.85) / 0.4)));
      if (k >= 1) this.land();
    } else {
      const k = smoothstep(0, 0.8, t), crack = smoothstep(1.25, 1.55, t);
      this.shell.root.position.set(0, 0.85 + Math.sin(t * 5) * 0.05, 0);
      this.shell.root.scale.setScalar(Math.max(0.01, k * (1.05 + Math.sin(t * 34) * 0.025 * k + crack * 0.7)));
      this.shell.uniforms.uHit.value = 0.4 + 0.6 * Math.abs(Math.sin(t * 9));
      this.shell.show(this.clock, k * (1 - crack));
      if (t < 1.2 && Math.random() < 0.8) this.particles.burst({ at: [0, 0.85, 0], count: 3, colors: style.sparks, speed: 2.8, life: 0.6, size: 0.06, gather: true });
      holder.visible = t > 0.35;
      this.grow = smoothstep(0.35, 1.1, t) * 0.7 + crack * 0.3;
      holder.position.y = 0.45 * (1 - crack);
      holder.rotation.y = (1 - crack) * t * 2.6;
      if (crack >= 1) this.land();
    }
    if (t >= total) {
      this.settle();
      this.tell("ready");
    }
  }

  private settle() {
    this.land();
    this.grow = 1;
    this.holder.visible = true;
    this.holder.position.set(0, 0, 0);
    this.holder.rotation.set(0, 0, 0);
    for (const effect of [this.vortex, this.meteor, this.shell]) effect.hide();
  }

  private land() {
    if (this.arrived) return;
    this.arrived = true;
    this.landed();
    if (this.rank < 2) return;
    this.options.sound.play(this.rank >= 4 ? "blast" : "shield", 0.8);
    this.particles.burst({ at: [0, 0.6, 0], count: 26 + this.rank * 12, colors: this.chest.style.sparks, speed: 2 + this.rank * 0.3, spread: 0.6, life: 0.8, size: 0.075 });
  }

  /** Mientras se mira el premio, las tres rarezas más altas conservan su firma. */
  private finale(dt: number) {
    if (this.reduced || this.moment === "enter") return;
    const shown = this.moment === "reveal" || this.moment === "done", { sparks } = this.chest.style;
    if (this.rank === 3) {
      this.vortex.root.position.set(0, 0.55, -0.7);
      this.vortex.root.scale.set(1.25, 2.3, 1.25);
      this.vortex.show(this.clock, shown ? this.away * 0.5 : 0);
    } else if (this.rank === 4 && shown && Math.random() < dt * 12) {
      const x = (Math.random() - 0.5) * 3;
      this.particles.burst({ at: [x, 2.9, -0.5], count: 2, colors: sparks, speed: 0.2, up: -1.1, spread: 0.1, life: 1.5, size: 0.06 });
    } else if (this.rank === 5) {
      this.shell.root.position.set(0, 1.82, 0.25);
      this.shell.root.scale.setScalar(0.82 + Math.sin(this.clock * 2) * 0.02);
      this.shell.uniforms.uHit.value = this.punch;
      this.shell.show(this.clock, shown ? this.away * 0.62 : 0);
    }
  }

  private grow = 1;
  private worn = false;

  private landed() {
    this.options.sound.play("land");
    this.particles.burst({ at: [0, 0.05, 0.3], count: 26, colors: this.chest.style.sparks, speed: 1.8, up: 0.3, spread: 0.7, gravity: 2, life: 0.6, size: 0.07 });
  }

  private burst() {
    const { style } = this.chest;
    this.tell("opening");
    this.options.sound.play("open");
    this.flash.material.opacity = 0.45 + this.rank * 0.09;
    this.particles.burst({ at: [0, 0.75, 0], count: 60 + this.rank * 26, colors: style.sparks, speed: 2.4 + this.rank * 0.35, up: 1.6, spread: 0.5, gravity: 2.6, life: 1.2, size: 0.075 });
    if (this.rank >= 3) for (let i = 0; i < 10; i += 1) this.particles.burst({ at: [Math.cos(i * 0.628) * 1.05, 0.05, Math.sin(i * 0.628) * 1.05], count: 6, colors: style.sparks, speed: 0.2, up: 2.8, life: 1.2, size: 0.055 });
  }

  /** La mascota asoma por un lado y celebra contigo. */
  private stepBuddy(dt: number) {
    if (this.petBuddy) {
      this.animator.update(dt);
      const reaction = this.moment === "charging" || this.moment === "opening" ? "surprised" : this.moment === "ready" ? "curious" : "happy";
      this.petBuddy.step(dt, this.clock, this.moment, this.time, this.animator.pose, reaction, this.animator.busy, this.animator.blink, this.reduced);
      return;
    }
    const { rig, face, root } = this.buddy!;
    this.animator.update(dt);
    this.arrival += dt;
    // Llega caminando, se queda mirando la cerradura y retrocede un paso cuando el cofre se carga.
    const p = this.animator.pose, walk = clamp(this.arrival / 0.95), enter = smoothstep(0, 1, walk);
    const wary = this.moment === "charging" ? clamp(this.time / 0.4) : 0;
    this.wary = mix(this.wary, wary, 1 - Math.exp(-dt * 6));
    const side = (this.camera.aspect < 0.8 ? 0.92 : 1.16) + this.wary * 0.14, step = Math.sin(this.arrival * 15) * (walk < 1 ? 1 : 0);
    if (walk < 1) { p.legR = step * 0.7; p.legL = -step * 0.7; p.hipRoll = step * 0.1; }
    this.buddyHolder.position.set(mix(3, side, enter), p.y * 0.62 + Math.abs(step) * 0.03, 0.42);
    this.buddyHolder.rotation.set(0, p.yaw - mix(1.25, 0.6, enter), p.roll);
    const pivot = 0.55;
    this.buddyHolder.rotation.x = p.pitch;
    if (Math.abs(p.pitch) > 0.4) {
      this.buddyHolder.position.y += pivot * (1 - Math.cos(p.pitch));
      this.buddyHolder.position.z -= pivot * Math.sin(p.pitch);
    }
    applyPose(rig, p);
    rig.head.rotation.set(p.headPitch, p.headYaw, p.headRoll);
    face.set(this.moment === "charging" || this.moment === "opening" ? "surprised" : this.moment === "ready" ? "curious" : this.animator.busy ? "excited" : "happy");
    face.update(dt, -0.7, this.moment === "ready" ? 0 : 0.4, this.animator.blink);
    this.buddy!.update({ time: this.clock, dt, swayX: 0, swayZ: 0, lift: 0, power: p.power, visor: p.visor });
    root.updateMatrixWorld();
  }
}
