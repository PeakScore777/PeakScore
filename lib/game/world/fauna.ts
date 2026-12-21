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

export type AnimalState = "idle" | "walk" | "run" | "flee" | "home" | "rest" | "swim" | "warn";
export type Animal = {
  kind: "animal";
  id: string;
  species: string;
  x: number;
  y: number;
  dir: Dir;
  state: AnimalState;
  since: number;
  until: number;
  home: { x: number; y: number };
  roam: number;
  target: { x: number; y: number } | null;
  /** Lado al que mira (granja): solo cambia con movimiento horizontal claro, sin parpadeo. */
  side?: "left" | "right";
  /** Hasta cuándo no vuelve a asustarse (evita el vaivén huir/volver). */
  calmUntil?: number;
  nextThink: number;
  stuck: number;
  frameT: number;
  frame: number;
  bubble: { text: string; until: number } | null;
};

type World = {
  blocked: (x: number, y: number) => boolean;
  water: (x: number, y: number) => boolean;
  player: { x: number; y: number; running: boolean };
  /** Criaturas hostiles cerca (los animales también les huyen). */
  threats: () => { x: number; y: number }[];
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
            nextThink: rnd() * 600, stuck: 0, frameT: rnd() * 400, frame: 0, bubble: null,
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
    a.nextThink = now + 350 + Math.random() * 450;
    const dp = Math.hypot(p.x - a.x, p.y - a.y);
    // Huir del jugador (más lejos si corre) o de cualquier criatura hostil cerca.
    const scare = rule.flee * (p.running ? 1.6 : 1);
    let from: { x: number; y: number } | null = scare > 0 && dp < scare ? p : null;
    if (!from && rule.temper !== "territorial") for (const t of threats) if (Math.hypot(t.x - a.x, t.y - a.y) < 120) { from = t; break; }
    if (from && a.state !== "flee" && now >= (a.calmUntil ?? 0)) {
      const ang = Math.atan2(a.y - from.y, a.x - from.x) + (Math.random() - 0.5) * 0.6;
      a.target = { x: a.x + Math.cos(ang) * 150, y: a.y + Math.sin(ang) * 150 };
      this.setState(a, "flee", now, 2200);
      return;
    }
    // Los territoriales advierten (gruñido, animación de ataque) y no persiguen: no son enemigos.
    if (rule.temper === "territorial" && dp < 70 && a.state !== "warn") {
      a.dir = dirTo(a, p);
      a.target = null;
      this.setState(a, "warn", now, 900);
      a.bubble = { text: a.species === "bear" ? "¡Grrr!" : "¡Grr!", until: now + 1200 };
      return;
    }
    if (a.state === "flee" || a.state === "warn") {
      if (now < a.until) return;
      // Tras huir se queda quieto mirando un rato; no vuelve corriendo hacia el jugador.
      a.target = null;
      a.calmUntil = now + 4000;
      this.setState(a, "idle", now, 2500 + Math.random() * 2000);
      return;
    }
    // Domésticos: el perro se acerca a saludar al jugador (sin pegarse: se queda a unos pasos).
    if (a.species === "dog" && dp > 46 && dp < 150 && !p.running && Math.hypot(a.x - a.home.x, a.y - a.home.y) < a.roam * 2 && Math.random() < 0.55) {
      const ang = Math.atan2(a.y - p.y, a.x - p.x);
      a.target = { x: p.x + Math.cos(ang) * 30, y: p.y + Math.sin(ang) * 22 };
      this.setState(a, "walk", now, 2500);
      return;
    }
    // Lejos de casa: volver.
    if (Math.hypot(a.x - a.home.x, a.y - a.home.y) > a.roam * 1.6 && a.state !== "home" && dp > scare * 1.8) {
      a.target = { ...a.home };
      this.setState(a, "home", now, 8000);
      return;
    }
    if (now < a.until) return;
    // Rutina: descansar / pastar / caminar / nadar.
    const roll = Math.random();
    if (roll < 0.45) {
      a.target = null;
      this.setState(a, roll < 0.15 ? "rest" : "idle", now, rule.rest[0] + Math.random() * (rule.rest[1] - rule.rest[0]));
    } else {
      const t = this.pickTarget(a, rule);
      if (t) {
        a.target = t;
        this.setState(a, rule.nada && this.world.water(t.x, t.y) ? "swim" : "walk", now, 7000);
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
    // Animación al fps de la hoja.
    const anim = this.animFor(a);
    const fps = anim?.fps ?? 6;
    const frames = anim?.frames ?? 4;
    a.frameT += dt;
    const ms = 1000 / fps;
    while (a.frameT >= ms) {
      a.frameT -= ms;
      a.frame = anim && !anim.loop ? Math.min(frames - 1, a.frame + 1) : (a.frame + 1) % frames;
    }
    if (a.bubble && now > a.bubble.until) a.bubble = null;
    if (!a.target || a.state === "idle" || a.state === "rest" || a.state === "warn") return;
    const running = a.state === "flee";
    const speed = speedOf(this.manifest, a.species, running ? "run" : "walk") * (a.state === "home" ? 1.4 : 1);
    const dx = a.target.x - a.x;
    const dy = a.target.y - a.y;
    const d = Math.hypot(dx, dy);
    if (d < 3) {
      a.target = null;
      this.setState(a, "idle", now, rule.rest[0]);
      return;
    }
    const k = Math.min(d, (speed * dt) / 1000) / d;
    const nx = a.x + dx * k;
    const ny = a.y + dy * k;
    const free = (x: number, y: number) => rule.vuela || (rule.nada ? !this.world.blocked(x, y) || this.world.water(x, y) : !this.world.blocked(x, y) && !this.world.water(x, y));
    let moved = false;
    if (free(nx, ny)) { a.x = nx; a.y = ny; moved = true; }
    else if (free(nx, a.y)) { a.x = nx; moved = true; }
    else if (free(a.x, ny)) { a.y = ny; moved = true; }
    // Histéresis: solo cambia de eje cuando el otro domina con claridad (sin temblar en diagonal).
    const horiz = a.dir === 1 || a.dir === 2;
    const useH = horiz ? Math.abs(dx) * 1.4 >= Math.abs(dy) : Math.abs(dx) > Math.abs(dy) * 1.4;
    a.dir = useH ? (dx < 0 ? 1 : 2) : dy < 0 ? 3 : 0;
    if (Math.abs(dx) > 2 && Math.abs(dx) > Math.abs(dy) * 0.35) a.side = dx < 0 ? "left" : "right";
    a.stuck = moved ? 0 : a.stuck + dt;
    if (a.stuck > 700) {
      a.stuck = 0;
      a.target = null;
      this.setState(a, "idle", now, 600);
    }
    if (rule.nada) a.state = this.world.water(a.x, a.y) && a.state !== "flee" && a.state !== "home" ? "swim" : a.state;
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
      if (!img) return;
      const name = a.state === "flee" ? "run" : a.state === "walk" || a.state === "home" || a.state === "swim" ? "walk" : a.state === "warn" ? "attack" : "idle";
      const anim = s.anims[name] ?? (name === "run" ? s.anims.hop ?? s.anims.fly ?? s.anims.walk : s.anims.idle);
      if (!anim) return;
      const row = anim.rows[DIRS[a.dir]];
      const col = Math.min(anim.frames - 1, a.frame);
      g.drawImage(img, col * s.fw, row * s.fh, s.fw, s.fh, Math.round(a.x - s.pivot[0]), Math.round(a.y - s.pivot[1]), s.fw, s.fh);
    } else {
      const farm = this.manifest?.village.animals[a.species];
      if (!farm) return;
      const anim = farm[a.state === "swim" && farm.swim ? "swim" : a.state === "idle" || a.state === "rest" || a.state === "warn" ? "idle" : "walk"] ?? farm.idle;
      const side = a.dir === 1 ? "left" : a.dir === 2 ? "right" : a.side ?? "right";
      const src = anim.sides[side] ?? anim.sides.left ?? anim.sides.right;
      const img = src ? this.image(src) : null;
      if (!img) return;
      const col = a.frame % anim.frames;
      g.drawImage(img, col * anim.fw, 0, anim.fw, anim.fh, Math.round(a.x - anim.fw / 2), Math.round(a.y - anim.fh + 4), anim.fw, anim.fh);
    }
    if (a.bubble) {
      g.font = "8px monospace";
      g.textAlign = "center";
      g.fillStyle = "#fff";
      g.strokeStyle = "#000";
      g.lineWidth = 2;
      g.strokeText(a.bubble.text, Math.round(a.x), Math.round(a.y - 30));
      g.fillText(a.bubble.text, Math.round(a.x), Math.round(a.y - 30));
    }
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

  /** Acariciar: se queda quieto mirándote y reacciona. Devuelve el texto para mostrar. */
  pet(a: Animal, from: { x: number; y: number }, now: number) {
    const rule = SPECIES[a.species];
    a.dir = dirTo(a, from);
    a.target = null;
    this.setState(a, "idle", now, 2500);
    a.bubble = { text: "♥", until: now + 1400 };
    return `${rule.nombre}: ${rule.acariciar}`;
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
