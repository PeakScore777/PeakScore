/**
 * Fauna de El Dorado: animales autónomos dentro del mismo motor Canvas.
 *
 * Los animales son actores de tipo "animal" (no son criaturas de combate):
 * usan la cámara, las colisiones, el orden por profundidad y el bucle del
 * mundo, con su propia capa de dibujo porque sus hojas de sprites no son LPC.
 *
 * - Hojas: public/game/el-dorado/manifest.json (lee sheet.json de Top-Down
 *   Animals y el catálogo de StarterVillage): tamaño de cuadro, pivote de los
 *   pies, fps y desplazamiento por cuadro para que las patas no patinen.
 * - Comportamiento: máquina de estados por especie (pastar, descansar,
 *   caminar, huir, volver a su zona, nadar, advertir). Piensa a intervalos
 *   (no cada cuadro) y lejos de la cámara se congela.
 * - Población fija por región, con semilla: siempre los mismos animales en el
 *   mismo lugar al entrar.
 * - Las imágenes se cargan solo cuando la especie aparece en pantalla.
 */

export type Dir = 0 | 1 | 2 | 3; // abajo, izquierda, derecha, arriba (como sheet.json)
const DIRS = ["down", "left", "right", "up"] as const;

type SheetAnim = { rows: Record<(typeof DIRS)[number], number>; frames: number; fps: number; loop: boolean; holdLast?: boolean; speed?: number; impact?: number[] };
type SheetSpecies = { image: string; fw: number; fh: number; pivot: [number, number]; anims: Record<string, SheetAnim> };
type FarmAnim = { frames: number; fw: number; fh: number; sides: { left?: string; right?: string } };
export type FaunaManifest = {
  fauna: Record<string, SheetSpecies>;
  village: { animals: Record<string, Record<string, FarmAnim>>; buildings: Record<string, { image: string; w: number; h: number; frames: number }> };
};

export type Temper = "domestico" | "asustadizo" | "cauto" | "territorial" | "acuatico";
type SpeciesRule = { nombre: string; temper: Temper; flee: number; rest: [number, number]; roam: number; acariciar?: string; nada?: boolean; vuela?: boolean };

/** Lo que es cada especie. Los domésticos se dejan acariciar; los salvajes guardan distancia. */
export const SPECIES: Record<string, SpeciesRule> = {
  dog: { nombre: "Perro", temper: "domestico", flee: 0, rest: [1500, 4000], roam: 120, acariciar: "mueve la cola" },
  cat: { nombre: "Gato", temper: "domestico", flee: 36, rest: [3000, 9000], roam: 80, acariciar: "ronronea" },
  chicken: { nombre: "Gallina", temper: "asustadizo", flee: 40, rest: [800, 2500], roam: 70 },
  horse: { nombre: "Caballo", temper: "domestico", flee: 0, rest: [3000, 8000], roam: 90, acariciar: "resopla tranquilo" },
  cow: { nombre: "Vaca", temper: "domestico", flee: 0, rest: [4000, 10000], roam: 70, acariciar: "muge" },
  sheep: { nombre: "Oveja", temper: "asustadizo", flee: 34, rest: [3000, 8000], roam: 80 },
  pig: { nombre: "Cerdo", temper: "domestico", flee: 0, rest: [2500, 7000], roam: 70, acariciar: "gruñe contento" },
  duck: { nombre: "Pato", temper: "acuatico", flee: 46, rest: [1500, 5000], roam: 110, nada: true },
  rabbit: { nombre: "Conejo", temper: "asustadizo", flee: 90, rest: [1200, 3500], roam: 90 },
  deer: { nombre: "Ciervo", temper: "asustadizo", flee: 130, rest: [2500, 6000], roam: 150 },
  frog: { nombre: "Rana", temper: "asustadizo", flee: 40, rest: [1500, 5000], roam: 60 },
  crow: { nombre: "Cuervo", temper: "asustadizo", flee: 70, rest: [1500, 4500], roam: 160, vuela: true },
  fox: { nombre: "Zorro", temper: "cauto", flee: 110, rest: [2000, 5000], roam: 170 },
  wolf: { nombre: "Lobo gris", temper: "territorial", flee: 0, rest: [2000, 5000], roam: 200 },
  bear: { nombre: "Oso", temper: "territorial", flee: 0, rest: [4000, 9000], roam: 160 },
  boar: { nombre: "Jabalí", temper: "territorial", flee: 0, rest: [2500, 6000], roam: 150 },
};

/** Quién vive dónde (zona del mapa → especies y cuántas). */
export const HABITAT: Record<string, [string, number][]> = {
  aldea: [["dog", 2], ["cat", 2], ["chicken", 5], ["horse", 1]],
  pradera: [["cow", 3], ["sheep", 4], ["pig", 2], ["rabbit", 3], ["crow", 2]],
  laguna: [["duck", 5], ["frog", 3], ["deer", 1]],
  rio: [["duck", 2], ["frog", 2]],
  bosque: [["deer", 3], ["fox", 2], ["wolf", 2], ["bear", 1], ["boar", 2], ["rabbit", 2]],
  ruinas: [["crow", 2], ["rabbit", 2], ["fox", 1]],
  paramo: [["deer", 2], ["rabbit", 2], ["crow", 2]],
  desierto: [["crow", 2]],
  puerto: [["cat", 2], ["dog", 1], ["duck", 2]],
  torre: [["crow", 2]],
};
const CAP_PER_ZONE = 12;
/** Duración del corazón y del bloqueo temporal del aviso de acariciar. */
export const PET_FEEDBACK_MS = 1400;

export type AnimalState = "idle" | "walk" | "run" | "flee" | "home" | "rest" | "swim" | "warn";
export type Animal = {
  kind: "animal"; id: string; species: string; x: number; y: number; dir: Dir; state: AnimalState;
  since: number; until: number; home: { x: number; y: number }; roam: number;
  target: { x: number; y: number } | null;
  side?: "left" | "right"; calmUntil?: number; lastThreat?: { x: number; y: number; at: number } | null;
  nextThink: number; stuck: number; pathFailures: number; route: PathPoint[];
  routeGoal: PathPoint | null; routeRetryAt: number; frameT: number; frame: number;
  /** Marca temporal de la reacción visual al acariciar (no es diálogo). */
  petStartedAt?: number;
  petEffectUntil?: number;
};
type PathPoint = { x: number; y: number };
type World = {
  blocked: (x: number, y: number) => boolean;
  water: (x: number, y: number) => boolean;
  player: { x: number; y: number; running: boolean };
  threats: () => { x: number; y: number }[];
  findPath?: (start: PathPoint, goal: PathPoint, isBlocked: (x: number, y: number) => boolean) => PathPoint[];
};


function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Rapidez (px/s) de una especie en un estado: desplazamiento por cuadro × fps, como pide la hoja. */
export function speedOf(m: FaunaManifest | null, species: string, mode: "walk" | "run"): number {
  const s = m?.fauna[species];
  if (s) {
    const a = mode === "run" ? s.anims.run ?? s.anims.hop ?? s.anims.fly : s.anims.walk;
    if (a?.speed) return a.speed * a.fps;
  }
  return mode === "run" ? 70 : 18; // animales de granja (sin dato): paso tranquilo
}

export class Fauna {
  readonly animals: Animal[] = [];
  private images = new Map<string, HTMLImageElement | null>();
  private now = 0;

  constructor(private manifest: FaunaManifest | null, zones: { id: string; x: number; y: number; r: number }[], private world: World, seed = 4242) {
    for (const z of zones) {
      const list = HABITAT[z.id];
      if (!list) continue;
      const rnd = mulberry(seed ^ hash(z.id));
      let placed = 0;
      for (const [species, count] of list) {
        for (let i = 0; i < count && placed < CAP_PER_ZONE; i++) {
          const rule = SPECIES[species];
          const spot = this.spawnPoint(z, rnd, Boolean(rule.nada));
          if (!spot) continue;
          this.animals.push({
            kind: "animal", id: `${z.id}:${species}:${i}`, species, x: spot.x, y: spot.y, dir: (Math.floor(rnd() * 4) as Dir),
            state: "idle", since: 0, until: rnd() * 3000, home: { ...spot }, roam: rule.roam, target: null,
            nextThink: rnd() * 600, stuck: 0, pathFailures: 0, route: [], routeGoal: null, routeRetryAt: 0, frameT: rnd() * 400, frame: 0, lastThreat: null,
          });
          placed++;
        }
      }
    }
  }

  private spawnPoint(z: { x: number; y: number; r: number }, rnd: () => number, water: boolean) {
    for (let i = 0; i < 40; i++) {
      const a = rnd() * Math.PI * 2;
      const d = Math.sqrt(rnd()) * z.r * 0.85;
      const x = z.x + Math.cos(a) * d;
      const y = z.y + Math.sin(a) * d;
      if (water ? this.world.water(x, y) : !this.world.blocked(x, y) && !this.world.water(x, y)) return { x, y };
    }
    return water ? null : null;
  }

  /** Actualiza. Lejos de la cámara (fuera de ~1,5 pantallas) el animal se congela: no gasta CPU. */
  update(dt: number, now: number, view: { x: number; y: number; w: number; h: number }) {
    this.now = now;
    const p = this.world.player;
    const threats = this.world.threats();
    for (const a of this.animals) {
      if (Math.abs(a.x - view.x) > view.w * 1.5 || Math.abs(a.y - view.y) > view.h * 1.5) continue;
      const rule = SPECIES[a.species];
      if (now >= a.nextThink) this.think(a, rule, now, p, threats);
      this.step(a, rule, dt, now);
    }
  }

  private think(a: Animal, rule: SpeciesRule, now: number, p: World["player"], threats: { x: number; y: number }[]) {
    a.nextThink = now + 380 + Math.random() * 420;
    const dp = Math.hypot(p.x - a.x, p.y - a.y);
    if (a.state === "flee" || a.state === "warn") {
      if (now < a.until) return;
      a.target = null; a.route = []; a.routeGoal = null;
      a.calmUntil = now + (a.state === "flee" ? 4200 : 2600);
      this.setState(a, "idle", now, 1800 + Math.random() * 1600);
    }

    let nearestThreat: { x: number; y: number; d: number } | null = null;
    for (const threat of threats) {
      const d = Math.hypot(threat.x - a.x, threat.y - a.y);
      if (d < 175 && (!nearestThreat || d < nearestThreat.d)) nearestThreat = { ...threat, d };
    }
    const hostileNear = Boolean(nearestThreat && nearestThreat.d < 125);
    const territorialPlayerNear = rule.temper === "territorial" && dp < 76;
    if ((hostileNear || territorialPlayerNear) && now >= (a.calmUntil ?? 0)) {
      const source = nearestThreat && hostileNear ? nearestThreat : p;
      a.dir = dirTo(a, source);
      a.target = null; a.route = []; a.routeGoal = null;
      a.lastThreat = { x: source.x, y: source.y, at: now };
      this.setState(a, "warn", now, 1050 + Math.random() * 450);
      return;
    }

    const scare = rule.flee * (p.running ? 1.6 : 1);
    let source: { x: number; y: number } | null = scare > 0 && dp < scare ? p : null;
    if (!source && rule.temper !== "territorial" && nearestThreat) source = nearestThreat;
    if (source && now >= (a.calmUntil ?? 0)) {
      const away = Math.atan2(a.y - source.y, a.x - source.x);
      const offsets = [0, 0.45, -0.45, 0.9, -0.9, 1.35, -1.35, 1.8, -1.8, 2.4, -2.4, Math.PI];
      let goal: PathPoint | null = null;
      let bestScore = -Infinity;
      for (const offset of offsets) {
        const angle = away + offset;
        const point = { x: a.x + Math.cos(angle) * 150, y: a.y + Math.sin(angle) * 150 };
        const free = rule.vuela || (rule.nada
          ? (!this.world.blocked(point.x, point.y) || this.world.water(point.x, point.y))
          : (!this.world.blocked(point.x, point.y) && !this.world.water(point.x, point.y)));
        if (!free) continue;
        const separation = Math.hypot(point.x - source.x, point.y - source.y);
        const fromHome = Math.hypot(point.x - a.home.x, point.y - a.home.y);
        const score = separation - Math.max(0, fromHome - a.roam) * 0.22;
        if (score > bestScore) { bestScore = score; goal = point; }
      }
      if (goal) {
        a.lastThreat = { x: source.x, y: source.y, at: now };
        a.target = goal; a.route = []; a.routeGoal = null;
        this.setState(a, "flee", now, 2600);
        return;
      }
    }

    if (a.species === "dog" && dp > 46 && dp < 150 && !p.running &&
        Math.hypot(a.x - a.home.x, a.y - a.home.y) < a.roam * 2 && Math.random() < 0.42) {
      const ang = Math.atan2(a.y - p.y, a.x - p.x);
      a.target = { x: p.x + Math.cos(ang) * 34, y: p.y + Math.sin(ang) * 28 };
      a.route = []; a.routeGoal = null;
      this.setState(a, "walk", now, 3200);
      return;
    }
    if (Math.hypot(a.x - a.home.x, a.y - a.home.y) > a.roam * 1.6 &&
        a.state !== "home" && dp > scare * 1.8) {
      a.target = { ...a.home }; a.route = []; a.routeGoal = null;
      this.setState(a, "home", now, 9000);
      return;
    }
    if (now < a.until) return;
    const roll = Math.random();
    if (roll < 0.45) {
      a.target = null; a.route = []; a.routeGoal = null;
      this.setState(a, roll < 0.15 ? "rest" : "idle", now, rule.rest[0] + Math.random() * (rule.rest[1] - rule.rest[0]));
    } else {
      const target = this.pickTarget(a, rule);
      if (target) {
        a.target = target; a.route = []; a.routeGoal = null;
        this.setState(a, rule.nada && this.world.water(target.x, target.y) ? "swim" : "walk", now, 7000);
      }
    }
  }

  private pickTarget(a: Animal, rule: SpeciesRule) {
    for (let i = 0; i < 10; i++) {
      const ang = Math.random() * Math.PI * 2;
      const d = a.roam * (0.4 + Math.random() * 0.6);
      const x = a.home.x + Math.cos(ang) * d;
      const y = a.home.y + Math.sin(ang) * d;
      if (rule.vuela) return { x, y };
      if (rule.nada ? this.world.water(x, y) || !this.world.blocked(x, y) : !this.world.blocked(x, y) && !this.world.water(x, y)) return { x, y };
    }
    return null;
  }

  private setState(a: Animal, s: AnimalState, now: number, ms: number) {
    if (a.state !== s) { a.frame = 0; a.frameT = 0; }
    a.state = s;
    a.since = now;
    a.until = now + ms;
  }

  private step(a: Animal, rule: SpeciesRule, dt: number, now: number) {
    const anim = this.animFor(a);
    const fps = anim?.fps ?? 6;
    const frames = anim?.frames ?? 4;
    a.frameT += dt;
    const frameMs = 1000 / Math.max(1, fps);
    while (a.frameT >= frameMs) {
      a.frameT -= frameMs;
      a.frame = anim && !anim.loop ? Math.min(frames - 1, a.frame + 1) : (a.frame + 1) % frames;
    }
    if (!a.target || a.state === "idle" || a.state === "rest" || a.state === "warn") return;

    const target = a.target;
    const running = a.state === "flee";
    const speed = speedOf(this.manifest, a.species, running ? "run" : "walk") * (a.state === "home" ? 1.25 : 1);
    const free = (x: number, y: number) => {
      if (rule.vuela) return true;
      if (rule.nada) return !this.world.blocked(x, y) || this.world.water(x, y);
      return !this.world.blocked(x, y) && !this.world.water(x, y);
    };
    if (Math.hypot(target.x - a.x, target.y - a.y) <= 4) {
      a.target = null; a.route = []; a.routeGoal = null; a.pathFailures = 0;
      this.setState(a, "idle", now, rule.rest[0]);
      return;
    }
    if (a.routeGoal && Math.hypot(a.routeGoal.x - target.x, a.routeGoal.y - target.y) > 12) {
      a.route = []; a.routeGoal = null;
    }

    const maxStep = Math.max(0, (speed * dt) / 1000);
    if (a.route.length && Math.hypot(a.route[0].x - a.x, a.route[0].y - a.y) <= Math.max(7, maxStep * 1.8)) a.route.shift();

    let destination = a.route[0] ?? target;
    let dx = destination.x - a.x, dy = destination.y - a.y;
    let distance = Math.hypot(dx, dy);
    let amount = Math.min(distance, maxStep);
    let nx = distance > 0 ? a.x + (dx / distance) * amount : a.x;
    let ny = distance > 0 ? a.y + (dy / distance) * amount : a.y;
    const crowded = (x: number, y: number) => this.animals.some((other) => other !== a && Math.hypot(other.x - x, other.y - y) < 11);
    // Solo cuenta como movimiento si cambió realmente de posición. Antes,
    // una comprobación lateral con el mismo eje marcaba "moved=true" aunque
    // el animal siguiera clavado contra el obstáculo; eso impedía pedir A*.
    const tryMove = (x: number, y: number) => {
      if (Math.hypot(x - a.x, y - a.y) <= 0.001 || !free(x, y) || crowded(x, y)) return false;
      a.x = x;
      a.y = y;
      return true;
    };
    let moved = tryMove(nx, ny);
    if (!moved) moved = tryMove(nx, a.y);
    if (!moved) moved = tryMove(a.x, ny);

    if (!moved && this.world.findPath && now >= a.routeRetryAt && !rule.vuela) {
      const route = this.world.findPath({ x: a.x, y: a.y }, target, (x, y) => !free(x, y) || crowded(x, y));
      a.route = route; a.routeGoal = { x: target.x, y: target.y };
      a.routeRetryAt = now + (route.length ? 1000 : 550);
      if (route.length) {
        destination = route[0];
        dx = destination.x - a.x; dy = destination.y - a.y;
        distance = Math.hypot(dx, dy); amount = Math.min(distance, maxStep);
        nx = distance > 0 ? a.x + (dx / distance) * amount : a.x;
        ny = distance > 0 ? a.y + (dy / distance) * amount : a.y;
        moved = tryMove(nx, ny);
        if (!moved) moved = tryMove(nx, a.y);
        if (!moved) moved = tryMove(a.x, ny);
      } else a.pathFailures++;
    }

    const useHorizontal = Math.abs(dx) > Math.abs(dy) * 1.2;
    if (moved) { a.stuck = 0; a.pathFailures = 0; }
    else a.stuck += dt;
    a.dir = useHorizontal ? (dx < 0 ? 1 : 2) : dy < 0 ? 3 : 0;
    if (Math.abs(dx) > 2 && Math.abs(dx) > Math.abs(dy) * 0.35) a.side = dx < 0 ? "left" : "right";
    if (a.route.length && Math.hypot(a.route[0].x - a.x, a.route[0].y - a.y) <= Math.max(7, maxStep * 1.8)) a.route.shift();

    if (a.stuck > 1600 && now >= a.routeRetryAt) {
      a.route = []; a.routeGoal = null;
      if (this.world.findPath && !rule.vuela) {
        const route = this.world.findPath({ x: a.x, y: a.y }, target, (x, y) => !free(x, y) || crowded(x, y));
        a.route = route; a.routeGoal = { x: target.x, y: target.y }; a.routeRetryAt = now + 650;
        if (!route.length) a.pathFailures++;
      }
    }
    if (a.pathFailures >= 4 && a.stuck > 2400) {
      a.target = null; a.route = []; a.routeGoal = null; a.stuck = 0; a.pathFailures = 0;
      this.setState(a, "idle", now, 1400 + Math.random() * 900);
      if (running) a.calmUntil = now + 3500;
    }
    if (rule.nada && this.world.water(a.x, a.y) && a.state !== "flee" && a.state !== "home") a.state = "swim";
  }

  /** La animación que corresponde al estado (con equivalencias por especie: hop, fly, swim, sit). */
  animFor(a: Animal): { frames: number; fps: number; loop: boolean } | null {
    const s = this.manifest?.fauna[a.species];
    const name = a.state === "flee" ? "run" : a.state === "walk" || a.state === "home" || a.state === "swim" ? "walk" : a.state === "warn" ? "attack" : "idle";
    if (s) {
      const pick = s.anims[name] ?? (name === "run" ? s.anims.hop ?? s.anims.fly ?? s.anims.walk : name === "attack" ? s.anims.idle : s.anims.idle);
      return pick ? { frames: pick.frames, fps: pick.fps, loop: pick.loop } : null;
    }
    const farm = this.manifest?.village.animals[a.species];
    const f = farm?.[a.state === "swim" ? "swim" : name === "idle" || name === "attack" ? "idle" : "walk"] ?? farm?.idle;
    return f ? { frames: f.frames, fps: name === "idle" ? 4 : 8, loop: true } : null;
  }

  private image(src: string) {
    if (this.images.has(src)) return this.images.get(src) ?? null;
    if (typeof Image === "undefined") return null;
    this.images.set(src, null);
    const img = new Image();
    img.decoding = "async";
    img.onload = () => this.images.set(src, img);
    img.src = src;
    return null;
  }

  /** Dibuja un animal con los pies en (x, y). Carga perezosa: la primera vez solo pide la imagen. */
  draw(g: CanvasRenderingContext2D, a: Animal) {
    const s = this.manifest?.fauna[a.species];
    if (s) {
      const img = this.image(s.image);
      const name = a.state === "flee" ? "run" : a.state === "walk" || a.state === "home" || a.state === "swim" ? "walk" : a.state === "warn" ? "attack" : "idle";
      const anim = s.anims[name] ?? (name === "run" ? s.anims.hop ?? s.anims.fly ?? s.anims.walk : s.anims.idle);
      if (img && anim) {
        const row = anim.rows[DIRS[a.dir]];
        const col = Math.min(anim.frames - 1, a.frame);
        g.drawImage(img, col * s.fw, row * s.fh, s.fw, s.fh, Math.round(a.x - s.pivot[0]), Math.round(a.y - s.pivot[1]), s.fw, s.fh);
      }
    } else {
      const farm = this.manifest?.village.animals[a.species];
      if (farm) {
        const anim = farm[a.state === "swim" && farm.swim ? "swim" : a.state === "idle" || a.state === "rest" || a.state === "warn" ? "idle" : "walk"] ?? farm.idle;
        const side = a.dir === 1 ? "left" : a.dir === 2 ? "right" : a.side ?? "right";
        const src = anim.sides[side] ?? anim.sides.left ?? anim.sides.right;
        const img = src ? this.image(src) : null;
        if (img) {
          const col = a.frame % anim.frames;
          g.drawImage(img, col * anim.fw, 0, anim.fw, anim.fh, Math.round(a.x - anim.fw / 2), Math.round(a.y - anim.fh + 4), anim.fw, anim.fh);
        }
      }
    }
    // Efecto visual breve de cariño: corazón pixel-art que flota y late.
    // No usa globos, texto ni diálogos sobre el animal.
    this.drawPetEffect(g, a);
  }

  private drawPetEffect(g: CanvasRenderingContext2D, a: Animal) {
    const startedAt = a.petStartedAt;
    const until = a.petEffectUntil ?? 0;
    if (startedAt === undefined || this.now < startedAt || this.now >= until) return;

    const elapsed = this.now - startedAt;
    const progress = Math.min(1, elapsed / PET_FEEDBACK_MS);
    const cell = Math.max(1, Math.round(2 * (1 + Math.sin(elapsed / 82) * 0.12)));
    const heart = [
      "01100110",
      "11111111",
      "11111111",
      "11111111",
      "01111110",
      "00111100",
      "00011000",
    ];
    const heartTop = (() => {
      const species = this.manifest?.fauna[a.species];
      const farm = this.manifest?.village.animals[a.species];
      const spriteTop = species ? a.y - species.pivot[1] : farm ? a.y - farm.idle.fh + 4 : a.y - 30;
      return Math.round(spriteTop - 13 - progress * 17);
    })();
    const left = Math.round(a.x - (heart[0].length * cell) / 2);
    const previousAlpha = g.globalAlpha;
    const previousFill = g.fillStyle;
    g.save();
    g.globalAlpha = Math.max(0, 1 - progress * 0.92);
    g.fillStyle = "#54213b";
    for (let row = 0; row < heart.length; row++) {
      for (let col = 0; col < heart[row].length; col++) {
        if (heart[row][col] !== "1") continue;
        const neighbors = [[-1, 0], [1, 0], [0, -1], [0, 1]];
        for (const [dx, dy] of neighbors) {
          const nr = row + dy, nc = col + dx;
          if (nr < 0 || nr >= heart.length || nc < 0 || nc >= heart[row].length || heart[nr][nc] !== "1") {
            g.fillRect(left + (col + dx) * cell, heartTop + (row + dy) * cell, cell, cell);
          }
        }
      }
    }
    g.fillStyle = "#ff75a8";
    for (let row = 0; row < heart.length; row++) {
      for (let col = 0; col < heart[row].length; col++) {
        if (heart[row][col] === "1") g.fillRect(left + col * cell, heartTop + row * cell, cell, cell);
      }
    }
    // Brillo de dos píxeles para que el corazón conserve el acabado pixel-art.
    g.fillStyle = "#ffd5e5";
    g.fillRect(left + cell, heartTop + cell, cell, cell);
    g.restore();
    g.globalAlpha = previousAlpha;
    g.fillStyle = previousFill;
  }

  /** El animal doméstico más cercano que se deja acariciar. */
  nearestPettable(x: number, y: number, max = 30) {
    let best: Animal | null = null;
    let bestD = max;
    for (const a of this.animals) {
      const rule = SPECIES[a.species];
      if (!rule.acariciar || a.state === "flee") continue;
      const d = Math.hypot(a.x - x, a.y - y);
      if (d < bestD) { best = a; bestD = d; }
    }
    return best;
  }

  /** Acariciar: se queda quieto y mira al jugador. Los animales no muestran texto. */
  pet(a: Animal, from: { x: number; y: number }, now: number): void {
    this.now = now;
    a.petStartedAt = now;
    a.petEffectUntil = now + PET_FEEDBACK_MS;
    a.dir = dirTo(a, from);
    a.target = null;
    a.route = [];
    a.routeGoal = null;
    this.setState(a, "idle", now, 2500);
  }
}

function dirTo(a: { x: number; y: number }, b: { x: number; y: number }): Dir {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 1 : 2) : dy < 0 ? 3 : 0;
}

function hash(s: string) {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return h;
}
