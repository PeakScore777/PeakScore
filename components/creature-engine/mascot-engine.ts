import { Group, PerspectiveCamera, Plane, Raycaster, Vector2, Vector3 } from "three";

import { SLOTS, findItem, sameLook, type GarmentSlot, type Look } from "@/lib/streak/catalog";
import { dnaFor, type Trait } from "@/lib/creature/dna";
import { VITALITY, type EnergyState } from "@/lib/creature/energy";
import { synergyFor } from "@/lib/creature/equipment";
import { WAKES, petPose, type Feeling } from "@/lib/creature/acting";
import { carryFor } from "@/lib/creature/grips";
import { findForm, type FormId } from "@/lib/creature/forms";
import type { PetVariant } from "@/lib/creature/lineage";
import { findPower, type PowerId } from "@/lib/creature/powers";
import { Animator, PRIORITY, Spring, type ActionName } from "./animator";
import { anchorsFor } from "./body";
import { disposeGeometries } from "./cache";
import { Character } from "./character";
import type { Expression } from "./face";
import { Ground } from "./ground";
import { disposeStages, loadStage, stageModel, type Progress } from "./library";
import { disposeMaterials } from "./materials";
import { Particles } from "./particles";
import { applyPose } from "./posing";
import { disposePets, loadPet, petModel } from "./pets/load";
import { Pet } from "./pets/pet";
import { PowerCaster } from "./powers";
import { Runtime } from "./runtime";
import { IceBlock, Rays } from "./scenery";
import { clamp, mix, smoothstep, type Vec } from "./sdf";
import { SoundBoard } from "./sound";
import { createStage, type LightId } from "./stage";
import { TIERS, type StreakPhase } from "@/lib/streak/tiers";
import type { Motion } from "./wear";

const FIRE = ["#ffd24a", "#ff9a1e", "#ff5a14", "#fff2c0"] as const;
const PARTY = ["#ffcd00", "#ff7a14", "#e4262f", "#fff2c0", "#ffb52e"] as const;
const FLAG = ["#ffcd00", "#ffcd00", "#1650c8", "#e4262f"] as const;

/** Cada hito tiene su propia transformación. */
const EVOLUTIONS: readonly { seconds: number; colors: readonly string[]; shake: number; rays: string; confetti: number; after: ActionName }[] = [
  { seconds: 2.4, colors: FIRE, shake: 0, rays: "#ffd24a", confetti: 0, after: "wave" },
  { seconds: 2.8, colors: ["#fff2c0", "#ffd24a", "#ff9a1e"], shake: 0.01, rays: "#ffd24a", confetti: 30, after: "jump" },
  { seconds: 3.2, colors: ["#ff9a1e", "#ff5a14", "#ffd24a"], shake: 0.02, rays: "#ff9a1e", confetti: 50, after: "dance" },
  { seconds: 3.6, colors: ["#ff5a14", "#e4262f", "#ff9a1e", "#3a1a16"], shake: 0.055, rays: "#ff4a14", confetti: 40, after: "flex" },
  { seconds: 4.4, colors: ["#fff6d0", "#ffd24a", "#ffb52e", "#ffffff"], shake: 0.03, rays: "#ffe08a", confetti: 110, after: "cheer" },
];

const SLOT_HEIGHT: Record<GarmentSlot, number> = { hat: 1, face: 0.85, top: 0.4, neck: 0.55, hands: 0.38, back: 0.45, feet: 0.06 };

/** Gestos que solo aparecen con cierta ropa puesta. */
function specialsFor(look: Look): ActionName[] {
  const has = (slot: GarmentSlot, pattern: RegExp) => pattern.test(look[slot] ?? "");
  return [
    ...(has("hat", /(race|kart|moto|neon|champ|space)_helmet/) ? (["visor"] as const) : []),
    ...(has("top", /(race|kart|moto|rally|neon)_suit|champ_racing|maillot|escalador|bmx/) ? (["race"] as const) : []),
    ...(has("top", /^fut_/) || has("hands", /^fut_ball$/) ? (["kick"] as const) : []),
    ...(has("top", /cumbiero|stage_jacket|ruana/) || has("hands", /microphone/) ? (["dance"] as const) : []),
    ...(has("top", /gold_suit|hero|champion/) ? (["flex"] as const) : []),
  ];
}

interface MascotOptions {
  /** Etapa y forma iniciales: sus modelos ya deben estar cargados (`MascotEngine.preload`). */
  tier: number;
  form: FormId | null;
  /** Variante de cada especie según el linaje de su dueño. */
  variantOf: (species: FormId) => PetVariant;
  onPhase: (phase: StreakPhase) => void;
  onEvolve: (tier: number | null) => void;
  /** Poder en curso y forma en pantalla: la interfaz solo refleja lo que pasa aquí. */
  onPower?: (id: PowerId | null) => void;
  onForm?: (id: FormId | null, changing: boolean) => void;
  sound: SoundBoard;
}

/** Fuego dormido: mientras hay hielo, la llama pierde el calor y el color. */
const FROZEN = { core: "#e3f3fc", mid: "#a9d3ee", tip: "#6ba6d6", rim: "#7db4de" } as const;

const TRANSFORM_SECONDS = 2.6;
/** Segundos sin que nadie la toque antes de dormirse. */
const NAP = 80;

type Grip = "none" | "press" | "pet" | "held" | "orbit";

export class MascotEngine extends Runtime {
  private readonly character = new Character();
  private readonly holder = new Group();
  private readonly animator = new Animator();
  private readonly particles = new Particles();
  private readonly ground = new Ground(1.05);
  private readonly caster: PowerCaster;
  private readonly ice = new IceBlock();
  private readonly rays = new Rays(5.4);
  private readonly sound: SoundBoard;
  private phase: StreakPhase = "frozen";
  private celebrationMs = 3200;
  private phaseTime = 0;
  private wakePlan: number[] = [];
  private tier = 0;
  private look: Look = {};
  private form: FormId | null = null;
  /** Mascota mítica en pantalla. La criatura base se guarda, con su ropa, mientras dura. */
  private pet: Pet | null = null;
  private dropCrown: () => void = () => undefined;
  private energyState: EnergyState = "DORMANT";
  private roar = 0;
  private shift: { to: FormId | null; time: number; done: boolean; then: PowerId | null } | null = null;
  private queued: { to: FormId | null; then: PowerId | null } | null = null;
  private temperament: Trait | undefined;
  private rest = 0;
  private wideness = 0;
  private castId: PowerId | null = null;
  private swap: { time: number; look: Look; slots: GarmentSlot[]; done: boolean } | null = null;
  private evolution: { to: number; time: number; done: boolean } | null = null;

  /* física: posición del cuerpo respecto al centro de la escena */
  private readonly position = new Vector3();
  private readonly velocity = new Vector3();
  private spin = 0;
  private spinSpeed = 0;
  private airborne = false;
  private readonly swayX = new Spring(120, 9);
  private readonly swayZ = new Spring(120, 9);
  private readonly lift = new Spring(150, 10);
  private lastY = 0;

  /* entrada */
  private grip: Grip = "none";
  private pressTime = 0;
  private readonly pressAt = new Vector2();
  private readonly pointer = new Vector2();
  private readonly gripOffset = new Vector3();
  private readonly target = new Vector3();
  private hovering = false;
  private petting = 0;
  private lastTap = -1;
  private taps = 0;
  private charged = false;

  /* cámara */
  private azimuth = 0;
  private elevation = 0.09;
  private zoom = 1;
  private readonly aim = { azimuth: 0, elevation: 0.09, zoom: 1 };
  private shake = 0;
  private emberClock = 0;
  private energy = 0;
  private frameTop = 0;
  private reachX = 1;
  private reachY = 0.8;

  private readonly raycaster = new Raycaster();
  private readonly plane = new Plane(new Vector3(0, 0, 1), 0);
  private readonly scratch = new Vector3();

  constructor(canvas: HTMLCanvasElement, private readonly options: MascotOptions) {
    super(createStage(canvas, { shadows: true }), new PerspectiveCamera(26, 1, 0.1, 60), canvas);
    this.sound = options.sound;
    this.caster = new PowerCaster(this.particles, options.sound);
    this.holder.add(this.character.root);
    this.stage.scene.add(this.ground.root, this.holder, this.ice.root, this.caster.root, this.particles.root, this.rays.mesh);
    this.animator.mood = "asleep";
    this.applyTier(options.tier);
    this.applyForm(options.form);
    this.ground.tint("#4ab4ff");
  }

  /** Descarga lo necesario para empezar, con avance real en bytes. */
  static async preload(tier: number, form: FormId | null, onProgress?: (share: number) => void) {
    const seen = [[0, 1], [0, form ? 1 : 0]];
    const track = (i: number): Progress => (loaded, total) => {
      seen[i] = [loaded, total];
      onProgress?.((seen[0][0] + seen[1][0]) / Math.max(1, seen[0][1] + seen[1][1]));
    };
    await Promise.all([loadStage(tier, track(0)), form && loadPet(form, track(1))]);
    onProgress?.(1);
  }

  /* ---------- órdenes de la interfaz ---------- */

  setTier(index: number) {
    if (this.evolution || index === this.tier) return;
    if (stageModel(index)) this.applyTier(index);
    else void loadStage(index).then(() => { if (!this.evolution && !this.gone) this.applyTier(index); }).catch(() => undefined);
  }

  /** Cambia la ropa con una vuelta: la prenda aparece a mitad del giro. */
  setLook(look: Look) {
    if (sameLook(look, this.swap?.look ?? this.look)) return;
    const slots = SLOTS.flatMap(({ id }) => (id !== "color" && look[id] && look[id] !== this.look[id] ? [id] : []));
    this.wakeUp();
    if (this.phase === "frozen" || this.reduced || this.evolution || this.shift || this.form || this.grip === "held") {
      this.applyLook(look);
      return;
    }
    if (this.swap && !this.swap.done) {
      this.swap = { ...this.swap, look, slots };
      return;
    }
    this.swap = { time: 0, look, slots, done: false };
    this.animator.play("turn", PRIORITY.event);
  }

  setTemperament(trait: Trait | undefined) {
    this.temperament = trait;
    this.animator.setDna(dnaFor(this.tier, trait));
  }

  setTheme(dark: boolean) {
    this.ground.setTheme(dark);
  }

  /* ---------- formas y poderes ---------- */

  /** Transformación completa: energía, silueta en luz, cuerpo nuevo y recuperación. */
  async transform(to: FormId | null, then: PowerId | null = null) {
    if (this.shift) {
      // Pedida a mitad de otra: se atiende en cuanto termine, no se pierde.
      this.queued = { to, then };
      return;
    }
    if (this.phase === "frozen" || this.evolution || (to === this.form && !then)) return;
    if (to === this.form) return void (then && this.power(then));
    this.options.onForm?.(this.form, true);
    try {
      if (to) await loadPet(to);
    } catch {
      this.options.onForm?.(this.form, false);
      return;
    }
    if (this.gone || this.shift || this.evolution) return;
    this.caster.cancel();
    this.release(false);
    this.wakeUp();
    this.shift = { to, time: 0, done: false, then };
    this.sound.play("evolve");
  }

  /** Cambia la variante de la mascota en pantalla con un destello breve. */
  setVariant(variant: PetVariant) {
    if (!this.pet || this.form !== variant.species) return;
    this.pet.setVariant(variant);
    if (this.phase === "frozen") return;
    this.wakeUp();
    this.energy = 0.7;
    this.animator.play("admire", PRIORITY.event);
    this.sound.play("equip");
    this.particles.burst({ at: [this.position.x, this.bodyHeight * 0.5 * this.holder.scale.y, 0], count: 34, colors: [variant.palette.main, variant.palette.glow, variant.palette.light], speed: 1.8, spread: 0.5, life: 0.8, size: 0.06 });
  }

  /** Estado que sale de los datos de la racha. Solo cambia el aspecto: nunca quita nada. */
  setEnergy(state: EnergyState) {
    this.energyState = state;
  }

  /** Lanza un poder. Si pertenece a otra forma, primero se transforma. */
  power(id: PowerId) {
    const power = findPower(id);
    if (!power || this.phase === "frozen" || this.evolution || this.shift || this.airborne || this.grip === "held") return false;
    if (power.form && power.form !== this.form) {
      void this.transform(power.form, id);
      return true;
    }
    this.wakeUp();
    const action = this.caster.start(id);
    if (!action) return false;
    this.animator.play(action, PRIORITY.power);
    this.castId = id;
    this.options.onPower?.(id);
    return true;
  }

  cancelPower() {
    if (!this.caster.casting) return;
    this.caster.cancel();
    this.animator.stop();
    this.animator.play("recover", PRIORITY.event);
  }

  /* ---------- estudio de fotos ---------- */

  /** Pose y emoción propias de la mítica en pantalla; `null` la devuelve a su vida normal. */
  setPetPose(id: string | null, feeling: Feeling | null) {
    this.wakeUp();
    this.petShot = id === null && feeling === null ? null : { id, feeling };
    this.poseShot();
  }

  private petShot: { id: string | null; feeling: Feeling | null } | null = null;
  private poseShot() {
    if (!this.pet) return;
    const shot = this.petShot;
    this.pet.pose = shot ? petPose(this.pet.species, shot.id) : null;
    this.pet.feeling = shot?.feeling ?? null;
    // Quieta para la foto: respira y parpadea, pero no se va a otro gesto a mitad del encuadre.
    this.animator.still = shot ? { name: "look", at: 0 } : null;
    this.animator.mask = shot?.feeling ?? null;
  }

  /** Fija una pose y una expresión de la llama; `null` devuelve el movimiento libre. */
  setPose(name: ActionName | null, at = 0.5, face: Expression | null = null) {
    this.wakeUp();
    this.animator.still = name ? { name, at } : null;
    this.animator.mask = face;
  }
  setLight(id: LightId) {
    this.stage.setLight(id);
  }

  /** Fotografía con fondo transparente al tamaño pedido, sin tocar el lienzo de la página. */
  capture(width: number, height: number): HTMLCanvasElement {
    const { renderer, camera } = this, ratio = renderer.getPixelRatio(), aspect = camera.aspect, zoom = this.zoom;
    // En la foto la criatura llena más el cuadro que en la página.
    this.zoom = zoom * 0.84;
    renderer.setPixelRatio(1);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    this.stepCamera(0);
    renderer.render(this.stage.scene, camera);
    const photo = document.createElement("canvas");
    photo.width = width;
    photo.height = height;
    photo.getContext("2d")?.drawImage(renderer.domElement, 0, 0);
    this.zoom = zoom;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(ratio);
    this.resize(this.width, this.height);
    return photo;
  }

  setCelebrationMs(ms: number) {
    this.celebrationMs = ms;
  }

  setParticles(enabled: boolean) {
    this.particles.enabled = enabled;
    if (!enabled) this.particles.clear();
  }

  override setReducedMotion(reduced: boolean) {
    super.setReducedMotion(reduced);
    this.animator.calm = reduced;
  }

  /** Rompe el hielo con tres golpes encadenados. */
  wake() {
    if (this.phase !== "frozen" || this.wakePlan.length > 0) return;
    this.wakePlan = this.reduced ? [0] : [0, 0.38, 0.76].slice(Math.min(2, this.ice.hits));
  }

  celebrate() {
    if (this.phase === "frozen") return this.wake();
    this.enter("celebrating");
    this.party(1);
  }

  goActive() {
    this.ice.hide();
    this.wakePlan = [];
    this.animator.mood = "idle";
    this.enter("active");
    this.animator.play("greet", PRIORITY.event);
  }

  freeze() {
    this.particles.clear();
    this.caster.cancel();
    this.evolution = null;
    if (this.shift && !this.shift.done) this.applyForm(this.shift.to);
    this.shift = this.queued = null;
    this.release(false);
    this.position.set(0, 0, 0);
    this.velocity.set(0, 0, 0);
    this.airborne = false;
    this.spin = this.spinSpeed = 0;
    this.ice.reset();
    this.animator.stop();
    this.animator.mood = "asleep";
    this.character.flame.uWhite.value = 0;
    this.enter("frozen");
  }

  /** Transformación de una etapa a otra. */
  evolve(to: number, from?: number) {
    if (this.phase === "frozen" || this.shift) return;
    // Las dos etapas tienen que estar listas: la transformación no puede quedarse a medias.
    void Promise.all([loadStage(to), loadStage(from ?? this.tier)]).then(() => {
      if (this.gone || this.shift) return;
      if (from !== undefined && from !== to) this.applyTier(from);
      this.caster.cancel();
      this.wakeUp();
      this.release(false);
      this.evolution = { to, time: 0, done: false };
      this.sound.play("evolve");
    }).catch(() => {
      this.options.onEvolve(to);
      this.options.onEvolve(null);
    });
  }

  cheer(power = 0.5) {
    if (this.phase === "frozen") return;
    this.wakeUp();
    this.animator.play(power > 0.7 ? "cheer" : "admire", PRIORITY.event);
    this.party(power);
  }

  poke() {
    if (this.phase === "frozen") this.strike();
    else this.react();
  }

  orbitBy(azimuth: number, elevation = 0) {
    this.aim.azimuth += azimuth;
    this.aim.elevation = clamp(this.aim.elevation + elevation, -0.12, 0.75);
  }

  zoomBy(factor: number) {
    this.aim.zoom = clamp(this.aim.zoom * factor, 0.52, 1.35);
  }

  resetCamera() {
    this.aim.azimuth = Math.round(this.aim.azimuth / (Math.PI * 2)) * Math.PI * 2;
    this.aim.elevation = 0.09;
    this.aim.zoom = 1;
  }

  /* ---------- puntero ---------- */

  hitTest(x: number, y: number) {
    this.cast(x, y);
    const height = this.bodyHeight;
    const scale = this.holder.scale.x, half = this.pet ? 0.62 : anchorsFor(this.tier).mass[0] * scale * 1.2;
    const hit = this.raycaster.ray.intersectPlane(this.plane, this.scratch);
    if (!hit) return false;
    const dy = hit.y - this.position.y;
    return Math.abs(hit.x - this.position.x) < half && dy > -0.05 && dy < height * scale * 1.02;
  }

  pointerDown(x: number, y: number): boolean {
    this.sound.unlock();
    this.wakeUp();
    this.pressAt.set(x, y);
    this.pointer.set(x, y);
    this.pressTime = this.now;
    this.charged = false;
    if (!this.hitTest(x, y)) {
      this.grip = "orbit";
      return true;
    }
    if (this.phase === "frozen") {
      this.strike();
      this.grip = "none";
      return true;
    }
    this.grip = "press";
    this.gripOffset.copy(this.position).sub(this.scratch);
    return true;
  }

  /** Devuelve si el puntero está sobre la mascota. */
  pointerMove(x: number, y: number): boolean {
    const dx = x - this.pointer.x, dy = y - this.pointer.y;
    this.pointer.set(x, y);
    if (this.grip === "orbit") {
      this.orbitBy(-dx * 0.009, dy * 0.004);
      return false;
    }
    const over = this.hitTest(x, y);
    this.hovering = over;
    const travel = this.pressAt.distanceTo(this.pointer);
    if (this.grip === "press" && travel > 9 && !this.evolution && !this.shift) {
      // Sobre la cabeza y en horizontal es una caricia; hacia arriba o fuera, un agarre.
      const onHead = this.scratch.y - this.position.y > this.bodyHeight * this.holder.scale.x * 0.42;
      this.grip = onHead && Math.abs(x - this.pressAt.x) > Math.abs(y - this.pressAt.y) * 1.3 ? "pet" : "held";
      if (this.grip === "held") this.grab();
    }
    if (this.grip === "pet" && (!over || y < this.pressAt.y - 60)) {
      this.grip = "held";
      this.grab();
    }
    if (over && (this.grip === "pet" || this.grip === "none") && this.phase === "active" && Math.abs(dx) > 1.5) {
      const before = this.petting;
      this.petting = Math.min(2.2, this.petting + Math.min(0.16, Math.abs(dx) * 0.006));
      if (Math.floor(before * 2) !== Math.floor(this.petting * 2) && this.petting > 0.5) {
        this.sound.play("pet", 0.8);
        this.hearts(3);
      }
    }
    return over;
  }

  pointerUp() {
    const grip = this.grip;
    if (grip === "held") {
      this.release(true);
      return;
    }
    this.grip = "none";
    if (grip !== "press") return;
    if (this.charged) {
      this.charged = false;
      this.animator.mood = "idle";
      this.leap(4.2);
      return;
    }
    this.react();
  }

  pointerLeave() {
    this.hovering = false;
    if (this.grip === "orbit") this.grip = "none";
  }

  /* ---------- ciclo ---------- */

  protected override onResize() {
    this.particles.setScale(this.height * Math.min(window.devicePixelRatio || 1, 2) * 1.9);
  }

  protected override onQuality() {
    // El constructor base llama aquí antes de crear las partículas.
    if (this.particles) this.particles.density = [1, 0.6, 0.35][this.quality];
  }

  override dispose() {
    this.gone = true;
    super.dispose();
    this.dropCrown();
    this.pet?.dispose();
    this.caster.dispose();
    this.character.dispose();
    this.particles.dispose();
    this.ground.dispose();
    this.ice.dispose();
    this.rays.dispose();
    disposeGeometries();
    disposeStages();
    disposePets();
    disposeMaterials();
    this.stage.dispose();
  }

  protected step(dt: number) {
    this.now += dt;
    this.phaseTime += dt;
    if (this.wakePlan.length > 0 && this.phaseTime >= 0) {
      this.wakePlan = this.wakePlan.map((t) => t - dt);
      if (this.wakePlan[0] <= 0) {
        this.wakePlan.shift();
        if (this.reduced) this.ice.hits = 2;
        this.strike();
      }
    }
    if (this.phase === "celebrating" && this.phaseTime * 1000 >= this.celebrationMs) this.enter("active");
    this.stepWake(dt);
    this.stepSwap(dt);
    this.stepEvolution(dt);
    this.stepTransform(dt);
    this.stepMood(dt);
    this.stepBody(dt);
    this.stepCamera(dt);
    this.ice.update(dt, this.clock);
    this.particles.update(dt);
  }

  private now = 0;
  private gone = false;

  /** Cualquier interacción la despierta de la siesta. */
  private wakeUp() {
    this.rest = 0;
  }

  /** Alto de lo que se ve, en unidades del modelo. */
  private get bodyHeight() {
    return this.pet ? this.pet.height : this.character.height;
  }

  private applyForm(id: FormId | null) {
    const next = id && petModel(id) ? id : null;
    if (this.pet && this.form !== next) {
      this.dropCrown();
      this.dropCrown = () => undefined;
      this.pet.dispose();
      this.pet = null;
    }
    this.form = next;
    if (next && !this.pet) {
      this.pet = new Pet(next, this.options.variantOf(next));
      this.pet.setStage(this.tier);
      if (this.phase === "frozen") this.pet.settle(0);
      this.holder.add(this.pet.root);
      this.poseShot();
      this.crownPet();
    }
    if (!this.pet && this.petShot) {
      this.petShot = null;
      this.animator.still = null;
      this.animator.mask = null;
    }
    this.character.root.visible = !this.pet;
    this.tintBody();
    if (this.phase !== "frozen") this.ground.tint(findForm(next)?.colors.mid ?? TIERS[this.tier].colors.mid);
    this.fitIce();
    this.options.onForm?.(next, false);
  }

  /** Las mascotas míticas conservan su diseño: el armario de la llama no les pone nada encima. */
  private crownPet() {
    this.dropCrown();
    this.dropCrown = () => undefined;
    this.pet?.wearCrown(null);
  }

  private tintBody() {
    this.character.setTint(this.phase === "frozen" ? FROZEN : null);
  }

  private fitIce() {
    const { scale } = TIERS[this.tier];
    // Las mascotas descansan tumbadas y sin hielo: el bloque es solo de la llama base.
    this.ice.root.visible = this.phase === "frozen" && !this.pet;
    this.ice.fit(this.bodyHeight * scale, (anchorsFor(this.tier).mass[0] + 0.5) * scale);
  }

  private stepTransform(dt: number) {
    const run = this.shift;
    if (!run) return;
    run.time += dt;
    const t = run.time / TRANSFORM_SECONDS;
    const colors = Object.values(findForm(run.to)?.colors ?? TIERS[this.tier].colors);
    const middle: Vec = [0, this.bodyHeight * this.holder.scale.y * 0.5, 0];
    const flames = [this.character.flame, this.pet?.uniforms];
    const paint = (white: number, dissolve: number) => {
      for (const flame of flames) if (flame) {
        flame.uWhite.value = white;
        flame.uDissolve.value = flame === this.character.flame ? 0 : dissolve;
      }
    };
    this.rays.mesh.material.color.set(colors[1]);
    if (!run.done) {
      const k = smoothstep(0.05, 0.42, t);
      paint(k, 0);
      this.animator.mood = "charging";
      this.shake = Math.max(this.shake, 0.02 * k);
      this.rays.mesh.material.opacity = 0.42 * k;
      if (Math.random() < dt * 46) this.particles.burst({ at: middle, count: 3, colors, speed: 2.4, life: 0.55, size: 0.055, gather: true });
      if (t > 0.45) {
        run.done = true;
        this.applyForm(run.to);
        this.animator.mood = "idle";
        this.present(run.to);
        this.energy = 1;
        this.shake = 0.05;
        this.sound.play("ignite");
        this.particles.burst({ at: middle, count: 100, colors, speed: 3.2, spread: 0.4, life: 1.1, size: 0.08 });
      }
      return;
    }
    const k = smoothstep(0.45, 0.78, t);
    paint(1 - k, 0.9 * (1 - smoothstep(0.45, 0.7, t)));
    this.rays.mesh.material.opacity = 0.42 * (1 - smoothstep(0.65, 1, t));
    if (t < 1) return;
    paint(0, 0);
    this.shift = null;
    this.animator.stop();
    const next = this.queued;
    this.queued = null;
    if (next) void this.transform(next.to, next.then);
    else if (run.then) this.power(run.then);
  }

  /** Entrada propia de cada especie: gesto, sonido y partículas distintos. */
  private present(species: FormId | null) {
    const play = (name: ActionName) => this.animator.play(this.reduced ? "wave" : name, PRIORITY.transform);
    const h = this.bodyHeight * this.holder.scale.y, colors = Object.values(findForm(species)?.colors ?? TIERS[this.tier].colors);
    const ring = (count: number, radius: number, y: number, up: number, size = 0.06) => {
      for (let i = 0; i < count; i += 1) { const a = (i / count) * Math.PI * 2; this.particles.burst({ at: [Math.cos(a) * radius, y, Math.sin(a) * radius], count: 3, colors, speed: 0.25, up, life: 1.1, size }); }
    };
    if (species === "dragon") { play("inhale"); this.roar = 1.5; this.shake = 0.07; this.sound.play("roar"); }
    else if (species === "fenix") { play("soar"); this.sound.play("wings"); this.particles.confetti([0, h, 0], 36, colors, 1.4); }
    else if (species === "kitsune") { play("spin"); ring(9, 0.9, h * 0.4, 0.9, 0.09); }
    else if (species === "leon") { play("flex"); this.roar = 1.3; this.sound.play("roar"); ring(20, 0.75, h * 0.55, 0.15); }
    else if (species === "lobo") { play("jump"); this.roar = 1.6; ring(8, 0.7, 0.08, 1.5); }
    else if (species === "salamandra") { play("dance"); ring(14, 0.6, 0.06, 2.2, 0.07); }
    else play("cheer");
  }

  private enter(phase: StreakPhase) {
    this.phase = phase;
    this.phaseTime = 0;
    this.tintBody();
    if (phase === "frozen") this.fitIce();
    this.ground.tint(phase === "frozen" ? "#4ab4ff" : findForm(this.form)?.colors.mid ?? TIERS[this.tier].colors.mid);
    this.options.onPhase(phase);
  }

  /** Las llamas crecen un poco con la etapa; las míticas no: su evolución es de diseño, nunca de tamaño. */
  private tierScale() {
    return this.pet ? 1 : TIERS[this.tier].scale;
  }

  private applyTier(index: number) {
    this.tier = index;
    this.character.setTier(index);
    this.pet?.setStage(index);
    const profile = TIERS[index];
    this.animator.tempo = profile.tempo;
    this.animator.setDna(dnaFor(index, this.temperament));
    this.holder.scale.setScalar(this.tierScale());
    if (this.phase !== "frozen") this.ground.tint(findForm(this.form)?.colors.mid ?? profile.colors.mid);
    this.fitIce();
  }

  private applyLook(look: Look) {
    this.look = look;
    this.character.setLook(look);
    this.animator.special = specialsFor(look);
    this.animator.carry = carryFor(look.hands);
    this.crownPet();
    this.fitIce();
  }

  private stepSwap(dt: number) {
    if (!this.swap) return;
    this.swap.time += dt;
    if (!this.swap.done && this.swap.time > 0.24) {
      this.swap.done = true;
      const { look, slots } = this.swap;
      const removed = slots.length === 0;
      const rare = slots.some((slot) => /legendaria|mitica/.test(findItem(slot, look[slot])?.rarity ?? ""));
      this.applyLook(look);
      this.sound.play(removed ? "tap" : "equip");
      for (const slot of slots.slice(0, 4)) {
        const y = SLOT_HEIGHT[slot] * anchorsFor(this.tier).headY * 1.1 * this.holder.scale.y;
        this.particles.burst({ at: [this.position.x, this.position.y + y, 0.1], count: rare ? 30 : 13, colors: rare ? PARTY : FIRE, speed: rare ? 1.6 : 1, spread: 0.42, life: 0.6, size: 0.045 });
      }
    }
    if (this.swap.time > 0.72) {
      const { slots } = this.swap, synergy = synergyFor(this.look);
      this.swap = null;
      if (synergy && slots.length > 0 && synergy.id !== this.synergy) {
        this.synergy = synergy.id;
        this.showSynergy(synergy.id);
        return;
      }
      this.synergy = synergy?.id ?? null;
      if (slots.length > 0 && !this.animator.busy) this.animator.play(slots.includes("hat") && this.animator.special.includes("visor") ? "visor" : slots.length > 2 ? "cheer" : "admire");
    }
  }

  private synergy: string | null = null;

  /** Una combinación reconocida tiene su propia puesta en escena. */
  private showSynergy(id: NonNullable<ReturnType<typeof synergyFor>>["id"]) {
    const play = (name: ActionName) => this.animator.play(name, PRIORITY.event);
    const h = this.bodyHeight * this.holder.scale.y;
    if (id === "salida") {
      // Semáforo: tres pulsos y salida.
      play("race");
      for (let i = 0; i < 3; i += 1) this.particles.burst({ at: [(i - 1) * 0.5, h + 0.18, 0.3], count: 8, colors: ["#e4262f"], speed: 0.3, life: 0.7 + i * 0.25, size: 0.09 });
      this.particles.burst({ at: [0, 0.08, -0.3], count: 40, colors: ["#9a9a9a", "#c9c9c9", "#ff9a1e"], speed: 1.3, up: 0.3, spread: 0.4, life: 1, size: 0.1 });
    } else if (id === "solar") {
      play("flex");
      for (let i = 0; i < 16; i += 1) this.particles.burst({ at: [Math.cos(i / 2.55) * 0.9, h * 0.55 + Math.sin(i / 2.55) * 0.7, -0.4], count: 5, colors: ["#ffd23a", "#ffb01e", "#ff7a14"], speed: 1.1, life: 1, size: 0.07 });
      this.energy = 1;
    } else if (id === "fiesta") {
      play("dance");
      this.particles.confetti([0, h, 0.3], 90, FLAG, 3);
    } else if (id === "ruta") {
      play("dash");
      this.particles.burst({ at: [0, 0.08, 0], count: 30, colors: ["#ffcd00", "#1650c8", "#e4262f"], speed: 1.4, up: 0.5, spread: 0.3, life: 0.8, size: 0.06 });
    } else {
      play("kick");
      this.particles.confetti([0, h, 0.3], 60, this.look.top === "fut_verde" ? ["#0f8a4a", "#ffffff"] : FLAG, 2.6);
    }
    this.sound.play("reward");
  }

  private stepEvolution(dt: number) {
    const run = this.evolution;
    if (!run && this.shift) return;
    if (!run) {
      this.character.flame.uWhite.value = Math.max(0, this.character.flame.uWhite.value - dt * 2.4);
      this.rays.mesh.material.opacity = Math.max(0, this.rays.mesh.material.opacity - dt * 0.8);
      return;
    }
    run.time += dt;
    const plan = EVOLUTIONS[run.to];
    const t = run.time / plan.seconds, white = this.pet?.uniforms.uWhite ?? this.character.flame.uWhite;
    const colors = this.pet ? Object.values(findForm(this.form)?.colors ?? TIERS[run.to].colors) : plan.colors;
    const middle: Vec = [0, this.bodyHeight * this.holder.scale.y * 0.5, 0];
    if (!run.done) {
      // Se recoge, la energía entra y la silueta queda en blanco.
      white.value = smoothstep(0.08, 0.42, t);
      this.animator.mood = "charging";
      this.shake = Math.max(this.shake, plan.shake * smoothstep(0.1, 0.45, t));
      this.rays.mesh.material.color.set(plan.rays);
      this.rays.mesh.material.opacity = 0.42 * smoothstep(0.1, 0.45, t);
      if (Math.random() < dt * 40) this.particles.burst({ at: middle, count: 3, colors, speed: 2.2, life: 0.6, size: 0.05, gather: true });
      if (t > 0.48) {
        run.done = true;
        this.applyTier(run.to);
        this.options.onEvolve(run.to);
        this.animator.mood = "idle";
        // La llama salta; cada mítica se presenta con su propio gesto.
        if (this.pet) this.present(this.form);
        else this.animator.play(this.reduced ? "wave" : "jump", PRIORITY.transform);
        this.energy = 1;
        this.shake = plan.shake * 1.6;
        this.particles.burst({ at: middle, count: 90, colors, speed: 3, spread: 0.4, life: 1.1, size: 0.075 });
        if (run.to === 3 && !this.pet) this.particles.burst({ at: [0, 1.6, 0], count: 70, colors: plan.colors, speed: 1.1, up: 3.4, gravity: 5, life: 1.5, size: 0.085 });
        if (run.to === 4 && !this.pet) for (let i = 0; i < 12; i += 1) this.particles.burst({ at: [Math.cos(i / 1.91) * 1.1, 0.1, Math.sin(i / 1.91) * 1.1], count: 8, colors: plan.colors, speed: 0.2, up: 2.6, life: 1.4, size: 0.06 });
        this.particles.confetti([0, 1.9, 0.2], plan.confetti, PARTY, 3);
      }
      return;
    }
    white.value = 1 - smoothstep(0.48, 0.68, t);
    this.rays.mesh.material.opacity = 0.42 * (1 - smoothstep(0.7, 1, t));
    if (t >= 1) {
      this.evolution = null;
      if (!this.pet) this.animator.play(plan.after, PRIORITY.transform);
      this.options.onEvolve(null);
    }
  }

  private stepMood(dt: number) {
    const { animator } = this;
    this.petting = Math.max(0, this.petting - dt * 0.9);
    if (this.phase === "frozen" || this.evolution || (this.shift && !this.shift.done)) return;
    // Sin nadie cerca bosteza y se duerme. No reclama: al tocarla despierta contenta.
    if (this.caster.casting || this.animator.still) this.rest = 0;
    const before = this.rest;
    this.rest += dt;
    if (before < NAP - 3 && this.rest >= NAP - 3) this.animator.play("yawn", PRIORITY.reaction);
    if (this.grip === "press" && this.now - this.pressTime > 0.42) {
      // Mantener presionado: acumula energía hasta que se suelta.
      if (!this.charged) this.sound.play("charge", 0.7);
      this.charged = true;
      animator.mood = "charging";
      this.energy = Math.min(1, this.energy + dt * 1.6);
      if (Math.random() < dt * 26) this.particles.burst({ at: [this.position.x, 0.8, 0], count: 2, colors: FIRE, speed: 1.6, life: 0.6, size: 0.05, gather: true });
      return;
    }
    if (this.grip === "held") animator.mood = "held";
    else if (this.airborne && this.velocity.y < 0.6 && this.position.y > 0.35) animator.mood = "falling";
    else if (this.airborne) animator.mood = "held";
    else animator.mood = this.petting > 0.45 ? "petted" : this.rest > NAP ? "asleep" : "idle";
  }

  private stepBody(dt: number) {
    const { rig, face, root } = this.character;
    const scale = this.holder.scale.x;

    if (this.grip === "held") {
      this.cast(this.pointer.x, this.pointer.y);
      if (this.raycaster.ray.intersectPlane(this.plane, this.target)) {
        this.target.add(this.gripOffset);
        this.target.set(clamp(this.target.x, -this.reachX, this.reachX), clamp(this.target.y, 0, this.reachY), 0);
        const k = 1 - Math.exp(-dt * 17);
        this.scratch.copy(this.position).lerp(this.target, k);
        this.velocity.lerp(this.target.copy(this.scratch).sub(this.position).divideScalar(Math.max(dt, 0.004)), 0.4);
        this.position.copy(this.scratch);
      }
      this.spin = mix(this.spin, 0, 1 - Math.exp(-dt * 8));
    } else if (this.airborne) {
      this.velocity.y -= 9.4 * dt;
      this.position.addScaledVector(this.velocity, dt);
      this.spin += this.spinSpeed * dt;
      // Rebota contra los bordes de lo que se ve: nunca se pierde fuera de cuadro.
      if (Math.abs(this.position.x) > this.reachX) {
        this.position.x = Math.sign(this.position.x) * this.reachX;
        this.velocity.x *= -0.55;
        this.sound.play("tap");
      }
      if (this.position.y <= 0) this.touchdown();
    } else {
      // De vuelta al centro con pasitos.
      this.position.x = mix(this.position.x, 0, 1 - Math.exp(-dt * 3.2));
      this.position.y = Math.max(0, this.position.y);
      this.spin = mix(this.spin, 0, 1 - Math.exp(-dt * 12));
    }

    const lookX = this.hovering ? clamp((this.pointer.x - this.screenX()) / 160, -1, 1) : 0;
    const lookY = this.hovering ? clamp((this.screenY() - this.pointer.y) / 160, -1, 1) : 0;
    this.animator.update(dt);
    const p = this.animator.pose;

    // El poder en curso desplaza y gira el cuerpo; su efecto parte de donde esté.
    const scaled = this.bodyHeight * scale;
    this.castCenter.set(this.holder.position.x, this.position.y + this.castBody.y + scaled * 0.5, 0);
    if (this.pet) this.pet.bones.jaw.getWorldPosition(this.castHands);
    else this.castHands.set(this.holder.position.x, this.castCenter.y - scaled * 0.2, 0).add(this.scratch.set(0, 0, anchorsFor(this.tier).mass[2] * scale + 0.3));
    if (this.pet) this.castHands.add(this.scratch.set(Math.sin(this.heading) * 0.22, 0, Math.cos(this.heading) * 0.22));
    this.castBody = this.caster.update({
      time: this.clock, dt, center: this.castCenter, hands: this.castHands, mouth: this.castHands, heading: this.heading, height: scaled, reach: this.reachX, reduced: this.reduced,
    });
    const body = this.castBody;
    if (this.castId && !this.caster.casting) {
      this.castId = null;
      this.options.onPower?.(null);
      if (!this.animator.busy) this.animator.play("recover");
    }

    const y = this.position.y + p.y + body.y;
    const speedY = clamp((y - this.lastY) / Math.max(dt, 0.004), -6, 6);
    this.lastY = y;
    const swayX = this.swayX.step(clamp(this.velocity.x * (this.airborne || this.grip === "held" ? 0.16 : 0) + p.hipRoll * 0.5 + p.roll * 0.7, -0.7, 0.7), dt);
    const swayZ = this.swayZ.step(clamp(p.pitch % (Math.PI * 2) > 1 || p.pitch < -1 ? 0.4 : p.pitch * 0.6, -0.6, 0.6), dt);
    const lift = this.lift.step(clamp(speedY * 0.2, -1, 1), dt);

    this.holder.position.set(this.position.x + body.x, y, 0);
    // El giro completo pivota en el centro del cuerpo, no en los pies.
    const pivot = this.bodyHeight * 0.42 * scale;
    const tilt = this.spin + (this.grip === "held" ? clamp(-this.velocity.x * 0.09, -0.6, 0.6) : 0);
    // Las mascotas descansan de tres cuartos para que se lean el hocico, la cola y las alas.
    this.heading = p.yaw + body.yaw + (this.pet ? 0.5 : 0);
    this.holder.rotation.set(p.pitch, this.heading, p.roll + tilt + body.roll);
    this.scratch.set(0, pivot, 0).applyEuler(this.holder.rotation);
    this.holder.position.x -= this.scratch.x;
    this.holder.position.y += pivot - this.scratch.y;
    this.holder.position.z -= this.scratch.z;
    const profile = this.tierScale() * body.size;
    this.holder.scale.set(profile * (1 - p.stretch * 0.55), profile * (1 + p.stretch), profile * (1 - p.stretch * 0.55));

    applyPose(rig, p, { lift, airborne: y > 0.06, carrying: Boolean(this.animator.carry?.arm) });
    // Más inclinación hundiría la boca en la masa: no hay cuello que la separe.
    rig.head.rotation.set(clamp(p.headPitch, -0.4, 0.17) - lookY * 0.1, p.headYaw + lookX * 0.24, p.headRoll - swayX * 0.12);

    face.set(this.animator.face);
    face.update(dt, lookX * 0.9 + (this.hovering ? 0 : p.headYaw * 1.4), lookY, this.animator.blink);

    this.energy = Math.max(0, this.energy - dt * (this.charged ? 0 : 0.8));
    const frozen = this.phase === "frozen";
    const heat = Math.max(this.energy * 0.6, body.heat);
    this.character.flame.uHeat.value = heat;
    if (!this.shift && !this.evolution && this.caster.casting) {
      this.character.flame.uWhite.value = body.white;
      if (this.pet) this.pet.uniforms.uWhite.value = body.white;
    } else if (this.pet && !this.shift && !this.evolution) this.pet.uniforms.uWhite.value = Math.max(0, this.pet.uniforms.uWhite.value - dt * 2.4);
    const motion: Motion = { time: frozen ? this.clock * 0.12 : this.clock, dt, swayX, swayZ, lift, power: Math.max(p.power, this.energy * 0.7), visor: p.visor };
    if (this.pet) {
      this.roar = Math.max(0, this.roar - dt);
      const vitality = frozen ? VITALITY[this.energyState === "LOW_ENERGY" ? "LOW_ENERGY" : "DORMANT"] : this.animator.mood === "asleep" ? 0.12 : 1;
      this.pet.uniforms.uHeat.value = heat;
      this.pet.update({
        time: this.clock, dt, swayX, lift, vitality, walk: body.walk, blink: this.animator.blink, look: { x: lookX, y: lookY },
        flight: Math.max(body.flight, this.airborne || this.grip === "held" ? 0.9 : 0, p.power * 0.5),
        roar: Math.max(body.roar, smoothstep(0, 0.25, this.roar)),
      }, p, this.animator.face);
    } else this.character.update(motion);
    root.updateMatrixWorld();
    this.holder.updateMatrixWorld();

    this.ground.update(this.holder.position.x, y, this.energy * 0.6 + body.heat * 0.4, this.clock);
    this.stage.fire.position.set(this.holder.position.x, y + 1.3 * scale, 0.95);
    this.stage.fire.intensity = frozen ? 0 : 0.35 + Math.sin(this.clock * 9) * 0.05 + heat * 1.2;
    this.embers(dt, y);
  }

  private readonly castCenter = new Vector3();
  private readonly castHands = new Vector3();
  private castBody: ReturnType<PowerCaster["update"]> = { x: 0, y: 0, yaw: 0, roll: 0, walk: 0, flight: 0, heat: 0, roar: 0, size: 1, white: 0 };
  private heading = 0;

  private stepCamera(dt: number) {
    const k = 1 - Math.exp(-dt * 7);
    this.azimuth = mix(this.azimuth, this.aim.azimuth, k);
    this.elevation = mix(this.elevation, this.aim.elevation, k);
    this.zoom = mix(this.zoom, this.aim.zoom, k);
    // Encuadre: siempre caben los pies, la punta de la llama y las alas, sea vertical u horizontal.
    const power = this.caster.casting;
    const top = this.bodyHeight * this.tierScale() + (power === "vuelo" || power === "renacer" ? 1.05 : power ? 0.5 : 0.42) + (this.pet?.hover ?? 0), bottom = -0.34;
    this.wideness = mix(this.wideness, this.form ? 1 : 0, 1 - Math.exp(-dt * 3));
    this.frameTop = this.frameTop === 0 ? top : mix(this.frameTop, top, 1 - Math.exp(-dt * 3));
    const tall = this.frameTop - bottom, wide = mix(2.2, Math.max(2.2, (this.pet?.body.wide ?? 2.2) * 1.12), this.wideness), half = Math.tan((this.camera.fov * Math.PI) / 360);
    const distance = Math.max(tall / 2 / half, wide / 2 / (half * this.camera.aspect)) * this.zoom * 1.08;
    const visible = half * distance;
    this.reachX = clamp(visible * this.camera.aspect - 0.5, 0.25, 1.9);
    this.reachY = clamp(visible * 0.55, 0.4, 1);
    // Al acercar, la cámara sube hacia la cara.
    const focus = mix(this.frameTop * 0.56, (this.frameTop + bottom) / 2, clamp((this.zoom - 0.52) / 0.48));
    this.shake = Math.max(0, this.shake - dt * 0.06);
    const jolt = this.reduced ? 0 : this.shake;
    this.camera.position.set(
      Math.sin(this.azimuth) * Math.cos(this.elevation) * distance + (Math.random() - 0.5) * jolt,
      focus + Math.sin(this.elevation) * distance + (Math.random() - 0.5) * jolt,
      Math.cos(this.azimuth) * Math.cos(this.elevation) * distance,
    );
    this.camera.lookAt(0, focus, 0);
    this.rays.mesh.position.set(-Math.sin(this.azimuth) * 1.6, 1.05, -Math.cos(this.azimuth) * 1.6);
    this.rays.mesh.quaternion.copy(this.camera.quaternion);
    this.rays.mesh.rotateZ(this.clock * 0.35);
  }

  /* ---------- acciones ---------- */

  private strike() {
    this.ice.hit();
    if (this.ice.hits < 3) {
      this.sound.play("crack");
      this.particles.burst({ at: [0, 1.1, 0.6], count: 14, colors: ["#ffffff", "#bdeaff", "#7fd0ff"], speed: 1.6, gravity: 4, life: 0.6, size: 0.04 });
      return;
    }
    this.wakePlan = [];
    this.ice.shatter();
    this.sound.play("shatter");
    this.sound.play("ignite");
    this.particles.burst({ at: [0, 1.0, 0.2], count: 60, colors: ["#ffffff", "#bdeaff", ...FIRE], speed: 2.8, spread: 0.5, life: 0.9, size: 0.06 });
    this.shake = 0.05;
    this.energy = 1;
    this.animator.mood = "idle";
    this.enter("celebrating");
    // Cada mítica despierta a su manera; el festejo general no pisa su animación.
    if (this.pet && !this.reduced) this.reignite();
    else this.party(1);
  }

  private reignite() {
    const { pet } = this;
    if (!pet) return;
    pet.reignite();
    const colors = Object.values(findForm(this.form)?.colors ?? TIERS[this.tier].colors);
    this.particles.burst({ at: [0, 0.5, 0], count: 50, colors, speed: 1.8, up: 0.8, spread: 0.5, life: 1, size: 0.06 });
    this.wakeCue = WAKES[pet.species].seconds * 0.66;
  }
  /** Segundos que faltan para el momento fuerte de la reactivación: rugido, canto o aullido. */
  private wakeCue = -1;
  private stepWake(dt: number) {
    if (this.wakeCue < 0) return;
    this.wakeCue -= dt;
    if (this.wakeCue > 0 || !this.pet) return;
    this.wakeCue = -1;
    const { species } = this.pet, colors = Object.values(findForm(species)?.colors ?? TIERS[this.tier].colors);
    this.sound.play(species === "fenix" ? "wings" : species === "dragon" || species === "leon" ? "roar" : "epic");
    if (species === "dragon") this.shake = 0.05;
    this.particles.confetti([0, 1.5, 0.3], 60, colors, 2.8);
  }

  private party(power: number) {
    this.energy = Math.max(this.energy, power);
    if (power > 0.7) this.animator.play("cheer");
    const colors = this.look.color === "team" || /tricolor|fut_local|champion_co|maillot_co/.test(this.look.top ?? "") ? FLAG : PARTY;
    this.particles.confetti([0, 1.7, 0.3], Math.round(80 * power), colors, 2.4 + power);
    this.particles.burst({ at: [0, 1.1, 0], count: Math.round(46 * power), colors: FIRE, speed: 2.2, spread: 0.4, life: 0.9, size: 0.06 });
    if (this.phase !== "frozen") this.sound.play(power > 0.7 ? "epic" : "reward");
  }

  /** Toque corto: cada vez responde distinto; el doble toque es una voltereta. */
  private react() {
    if (this.airborne || this.evolution || this.shift) return;
    if (this.caster.strike()) return;
    if (this.caster.casting) return;
    const double = this.now - this.lastTap < 0.36;
    this.lastTap = double ? -1 : this.now;
    this.sound.play(double ? "jump" : "tap");
    const list: readonly ActionName[] = [...this.animator.special, "jump", "wave", "laugh", "spin", "surprised", "wink", "dance"];
    this.animator.play(double ? "flip" : list[this.taps % list.length]);
    if (!double) this.taps += 1;
    if (double) this.energy = 0.8;
    this.particles.burst({ at: [this.position.x, 1.2, 0.4], count: double ? 34 : 9, colors: FIRE, speed: double ? 2 : 1.1, life: 0.6, size: 0.045 });
  }

  private grab() {
    this.airborne = false;
    this.caster.cancel();
    this.animator.stop();
    this.petting = 0;
    this.gripOffset.copy(this.position);
    this.cast(this.pressAt.x, this.pressAt.y);
    if (this.raycaster.ray.intersectPlane(this.plane, this.target)) this.gripOffset.sub(this.target);
    this.sound.play("grab");
  }

  private release(thrown: boolean) {
    this.grip = "none";
    this.charged = false;
    if (!thrown) return;
    this.airborne = true;
    this.velocity.set(clamp(this.velocity.x * 0.75, -4.5, 4.5), clamp(this.velocity.y * 0.8, -4, 3.6), 0);
    const speed = this.velocity.length();
    this.spinSpeed = speed > 2.4 && !this.reduced ? -Math.sign(this.velocity.x || 1) * (4 + speed * 1.7) : 0;
    if (speed > 2.4) this.sound.play("throw");
  }

  private leap(speed: number) {
    this.airborne = true;
    this.velocity.set(0, this.reduced ? 1.5 : speed, 0);
    this.spinSpeed = this.reduced ? 0 : (Math.PI * 2) / ((2 * speed) / 9.4);
    this.sound.play("jump");
    this.particles.burst({ at: [0, 0.1, 0], count: 44, colors: FIRE, speed: 1.4, up: 1.6, spread: 0.4, gravity: 3, life: 0.8, size: 0.07 });
  }

  private touchdown() {
    const impact = -this.velocity.y;
    this.position.y = 0;
    if (impact > 3.4 && this.spinSpeed === 0) {
      this.velocity.set(this.velocity.x * 0.6, impact * 0.3, 0);
      this.sound.play("land", 0.8);
      return;
    }
    this.airborne = false;
    const spun = Math.abs(this.spin) > 5;
    // Termina el giro en la vertical más cercana.
    this.spin -= Math.round(this.spin / (Math.PI * 2)) * Math.PI * 2;
    this.spinSpeed = 0;
    this.velocity.set(0, 0, 0);
    this.sound.play("land");
    this.animator.play(spun && Math.random() < 0.6 ? "dizzy" : "land");
    this.particles.burst({ at: [this.position.x, 0.06, 0.1], count: 22, colors: ["#ffb52e", "#ff7a14", "#c9a27a"], speed: 1.3, up: 0.3, spread: 0.3, gravity: 2, life: 0.55, size: 0.06 });
  }

  private hearts(count: number) {
    this.particles.burst({ at: [this.position.x, 1.55 * this.holder.scale.y, 0.45], count: count * 3, colors: ["#ff5a5a", "#ffb0a0", "#ffd24a"], speed: 0.35, up: 0.7, spread: 0.35, life: 0.9, size: 0.055 });
  }

  /** Brasas propias de cada etapa: suben desde la llama y orbitan el podio. */
  private embers(dt: number, y: number) {
    if (this.phase === "frozen") return;
    this.emberClock += dt * TIERS[this.tier].embers * (this.reduced ? 0.2 : 0.55);
    while (this.emberClock > 1) {
      this.emberClock -= 1;
      const colors = [TIERS[this.tier].colors.mid, TIERS[this.tier].colors.core, "#ffe9b0"];
      const top = y + this.character.height * this.holder.scale.y;
      if (Math.random() < 0.6) this.particles.burst({ at: [this.position.x + (Math.random() - 0.5) * 0.4, top - 0.35 - Math.random() * 0.4, (Math.random() - 0.5) * 0.3], count: 1, colors, speed: 0.12, up: 0.55, life: 1.2, size: 0.035 });
      else { const a = Math.random() * 6.28; this.particles.burst({ at: [Math.cos(a) * 1.05, 0.05, Math.sin(a) * 1.05], count: 1, colors, speed: 0.08, up: 0.42, life: 1.8, size: 0.03 }); }
    }
  }

  private readonly ndc = new Vector2();
  private rect: DOMRect | null = null;
  private cast(x: number, y: number) {
    this.rect = this.renderer.domElement.getBoundingClientRect();
    this.ndc.set(((x - this.rect.left) / this.rect.width) * 2 - 1, 1 - ((y - this.rect.top) / this.rect.height) * 2);
    this.raycaster.setFromCamera(this.ndc, this.camera);
    // Plano que mira a la cámara: agarrar funciona desde cualquier ángulo.
    this.plane.normal.set(0, 0, 1);
  }
  private screenX() {
    return this.rect ? this.rect.left + this.rect.width / 2 : 0;
  }
  private screenY() {
    return this.rect ? this.rect.top + this.rect.height * 0.42 : 0;
  }
}
