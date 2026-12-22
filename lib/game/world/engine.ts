/**
 * Motor del mundo abierto (vista desde arriba).
 *
 * Dibuja el mundo a su resolución de pixel art en un lienzo pequeño y lo
 * escala con un factor entero al canvas de la página: así cada píxel se ve
 * igual de nítido. Encima van, a resolución de pantalla, los nombres, las
 * burbujas de diálogo y los avisos.
 *
 * El mundo está vivo: hay reloj de día y noche (la gente se va a dormir, se
 * prenden las ventanas y las fogatas), lluvia de vez en cuando, nubes,
 * mariposas, luciérnagas, hojas, humo y niebla donde andan las criaturas.
 */
import type { AvatarDirection } from "@/lib/avatar/lpc-catalog";
import { ANIM, drawActor, type ActorSprites, type GameAnim } from "@/lib/game/sprites";
import { canHear, canSee, decide, sensesOf } from "@/lib/game/ai/percepcion.mjs";
import { chooseThreat, findGridPath, fleePoint } from "@/lib/game/ai/tacticas.mjs";
import { drawSprite, GROUND_SCALE, type ArtSet } from "./art";
import { Fauna, PET_FEEDBACK_MS, type Animal, type FaunaManifest } from "./fauna";
import { Vecinos, type VecinosManifest } from "./vecinos";
import { CELL, T, TILE, isSolid, terrainAt, zoneAt, type EnemySpecies, type Poi, type SpawnZone, type WorldMap, type Zone, decoPie } from "./map";
import { hash2, makeCanvas } from "./pixel";

export type Dir = AvatarDirection;

export type Actor = {
  id: string;
  kind: "player" | "npc" | "enemy";
  x: number;
  y: number;
  dir: Dir;
  moving: boolean;
  running: boolean;
  step: number;
  stepTime: number;
  /** Evita reutilizar el acumulador de reposo al comenzar a caminar o correr. */
  locomotionMode?: "idle" | "walk" | "run";
  sprites: ActorSprites | null;
  // Personajes.
  nombre?: string;
  color?: string;
  home?: { x: number; y: number };
  wander?: number;
  target?: { x: number; y: number } | null;
  idleUntil?: number;
  hidden?: boolean;
  night?: "casa" | "fogata" | "quieto";
  door?: { x: number; y: number };
  bubble?: { text: string; until: number } | null;
  bubbleCooldown?: number;
  marker?: "!" | "?" | null;
  ambient?: string[];
  boat?: { id: string; dx: number; dy: number; dir: Dir };
  // Criaturas.
  species?: EnemySpecies;
  level?: number;
  spawn?: SpawnZone;
  state?: "wander" | "chase" | "return" | "dead" | "duel" | "search";
  /** Lo que la criatura sabe del jugador (percepción). */
  sense?: { estado: string; ultima: { x: number; y: number } | null; desde: number };
  nextSense?: number;
  /** Último NPC con el que peleaba antes de que el jugador se metiera. */
  lastDuel?: string | null;
  niebla?: string;
  elite?: boolean;
  respawnAt?: number;
  stuck?: number;
  detour?: number;
  detourUntil?: number;
  /** Ruta local para sortear obstáculos sin recalcularla cada frame. */
  route?: { x: number; y: number }[];
  routeGoal?: { x: number; y: number };
  routeRetryAt?: number;
  duelStart?: number;
  duelRest?: number;
  // Peleas en el mundo (los guardias y cazadores pelean contra las criaturas).
  fighter?: boolean;
  attackAnim?: GameAnim;
  action?: { anim: GameAnim; t: number; hit?: () => void; hitDone?: boolean; end?: () => void } | null;
  duel?: string | null;
  duelHp?: number;
  duelCooldown?: number;
  /** Alertas locales: los civiles avisan a guardias cercanos y conservan la última amenaza. */
  nextNpcSense?: number;
  alertEnemy?: string | null;
  alertUntil?: number;
  alertCooldown?: number;
  fleeTarget?: { x: number; y: number } | null;
  /** Rapidez actual (px/s): de ella sale el ritmo de los pasos. */
  speedNow?: number;
  /** Oficio: lo que hace mientras descansa (martillar, conjurar, picar…). */
  oficio?: { anim: GameAnim; frases: string[] } | null;
  nextOficio?: number;
  /** Fogata a la que va de noche. */
  fogata?: { x: number; y: number } | null;
  greetedAt?: number;
  fleeUntil?: number;
  flashMs?: number;
  knockX?: number;
};

export type Interactable =
  | { type: "npc"; actor: Actor; label: string }
  | { type: "poi"; poi: Poi; label: string }
  | { type: "animal"; animal: Animal; label: string };

export type WorldEvents = {
  interact: (target: Interactable) => void;
  encounter: (enemy: Actor) => void;
  zone: (zone: Zone | null) => void;
  respawnEnemy: (enemy: Actor) => void;
  travel: (direction: import("./map").WorldDirection, offset: number) => void;
};

type Particle = { kind: "mariposa" | "luciernaga" | "hoja" | "niebla" | "humo" | "lluvia" | "salpica" | "chispa" | "brillo" | "pajaro" | "texto" | "brasa"; x: number; y: number; vx: number; vy: number; life: number; max: number; color: string; size: number; seed: number; text?: string };

const PLAYER_SPEED = 118;
const RUN_SPEED = 182;
const NPC_SPEED = 46;
const ENEMY_WANDER = 34;
const ENEMY_CHASE = 84;
const GIVE_UP = 300;
const TOUCH = 24;
const DUEL_STANDOFF = 12; // deja margen suficiente para entrar en el alcance de golpe (34 px).
const MINUTES_PER_SECOND = 1;
const SAFE_ZONES = new Set(["aldea", "laguna", "puerto", "inf-puerta", "inf-mercado"]);

export class World {
  private g: CanvasRenderingContext2D;
  private view = makeCanvas(320, 180);
  private light = makeCanvas(320, 180);
  private Z = 2;
  private vw = 320;
  private vh = 180;
  private camX = 0;
  private camY = 0;
  private focus: { x: number; y: number } | null = null;
  /** Mantiene el encuadre quieto durante conversaciones y lectura de opciones. */
  private cameraLocked = false;
  private letterbox = 0;
  private letterboxTarget = 0;

  readonly player: Actor;
  readonly actors = new Map<string, Actor>();
  private particles: Particle[] = [];

  private keys = new Set<string>();
  private joy = { x: 0, y: 0, active: false };
  private interactQueued = false;
  private paused = true;
  private running = false;
  private raf = 0;
  private last = 0;
  private time = 0;

  /** Globo de diálogo sobre un actor, con el reloj del mundo. */
  say(id: string, text: string, ms = 2600) {
    const a = this.actors.get(id);
    if (a) a.bubble = { text, until: this.time + ms };
  }
  private zoneId: string | null = null;
  private zoneCheck = 0;
  private stepSound = 0;
  private wipeState: { t: number; ms: number; closing: boolean; done: () => void } | null = null;
  private opened = new Set<string>();
  private objective: { x: number; y: number; label: string } | null = null;
  /** Destino que marcó el jugador en el mapa. */
  waypoint: { x: number; y: number } | null = null;
  private nearest: Interactable | null = null;
  /** Oculta el aviso/acción E mientras se reproduce el corazón de cariño. */
  private petPromptHiddenUntil = 0;
  /** Notifica una línea ambiental para que la interfaz pueda reproducir su voz. */
  onAmbientLine: ((npcId: string, text: string, index: number) => void) | null = null;
  private flashUntil = 0;
  private graceUntil = 0;
  private travelTriggered = false;

  /** Minutos del día (0..1439). */
  clock = 8 * 60;
  rain = 0;
  private rainTarget = 0;
  private weatherTimer = 0;
  private font = "monospace";

  events: Partial<WorldEvents> = {};
  /** Fauna autónoma (no son criaturas de combate). Se crea cuando llega el manifiesto de sprites. */
  fauna: Fauna | null = null;
  /** Habitantes con oficio (vida de aldea; no son los NPC principales). */
  vecinos: Vecinos | null = null;
  /** Niebla de Pipoya por región (textura que se repite y se desliza). */
  private niebla: Map<string, HTMLImageElement> = new Map();
  /**
   * Otros jugadores conectados a la misma instancia (Realtime). Solo se
   * dibujan: su posición llega por Broadcast y se interpola ~120 ms atrás
   * para que el movimiento sea suave aunque los mensajes lleguen a 4 Hz.
   */
  private remotes = new Map<string, { nombre: string; color: string; sprites: ActorSprites | null; buf: { t: number; x: number; y: number; dir: AvatarDirection; moving: boolean; running: boolean }[]; x: number; y: number; dir: AvatarDirection; moving: boolean; running: boolean; step: number; stepTime: number }>();

  /** Fortalezas de clanes que el jugador conoce (la suya y las descubiertas): estandarte y nombre en su lugar del mapa. */
  private fortalezas: { id: string; nombre: string; etiqueta: string; color: string; x: number; y: number }[] = [];
  setFortalezas(list: { id: string; nombre: string; etiqueta: string; color: string; x: number; y: number }[]) {
    this.fortalezas = list.filter((f) => Number.isFinite(f.x) && Number.isFinite(f.y) && /^#[0-9a-f]{6}$/i.test(f.color)).slice(0, 60);
  }

  setRemote(id: string, meta: { nombre: string; color?: string; sprites?: ActorSprites | null }) {
    const r = this.remotes.get(id);
    if (r) {
      r.nombre = meta.nombre;
      if (meta.sprites !== undefined) r.sprites = meta.sprites;
      return;
    }
    this.remotes.set(id, { nombre: meta.nombre, color: meta.color ?? "#9fe7ff", sprites: meta.sprites ?? null, buf: [], x: -9999, y: -9999, dir: 2, moving: false, running: false, step: 0, stepTime: 0 });
  }

  pushRemote(id: string, s: { x: number; y: number; dir: number; moving: boolean; running: boolean }) {
    const r = this.remotes.get(id);
    if (!r || !Number.isFinite(s.x) || !Number.isFinite(s.y)) return;
    const dir = (Math.max(0, Math.min(3, Math.round(s.dir))) as AvatarDirection);
    if (r.buf.length === 0) Object.assign(r, { x: s.x, y: s.y, dir });
    r.buf.push({ t: this.time, x: s.x, y: s.y, dir, moving: Boolean(s.moving), running: Boolean(s.running) });
    if (r.buf.length > 8) r.buf.shift();
  }

  removeRemote(id: string) {
    this.remotes.delete(id);
  }

  remoteCount() {
    return this.remotes.size;
  }

  private updateRemotes(dt: number) {
    const at = this.time - 120;
    for (const r of this.remotes.values()) {
      const b = r.buf;
      if (!b.length) continue;
      while (b.length >= 2 && b[1].t <= at) b.shift();
      const a = b[0];
      const n = b[1];
      if (n && at >= a.t) {
        const k = Math.min(1, (at - a.t) / Math.max(1, n.t - a.t));
        r.x = a.x + (n.x - a.x) * k;
        r.y = a.y + (n.y - a.y) * k;
        r.dir = n.dir;
        r.moving = n.moving;
        r.running = n.running;
      } else {
        r.x = a.x; r.y = a.y; r.dir = a.dir; r.moving = a.moving; r.running = a.running;
      }
      r.stepTime += dt;
      const ms = r.moving ? (r.running ? 70 : 100) : 420;
      while (r.stepTime >= ms) { r.stepTime -= ms; r.step = (r.step + 1) % 8; }
    }
  }
  onFootstep: (() => void) | null = null;

  constructor(
    private canvas: HTMLCanvasElement,
    readonly map: WorldMap,
    private art: ArtSet,
    private ground: HTMLCanvasElement,
    private foam: Float32Array,
    private reduced: boolean,
    /** El Inframundo: lava en vez de agua, brasas en el aire y luz roja. */
    readonly infernal = false,
  ) {
    const g = canvas.getContext("2d");
    if (!g) throw new Error("Este navegador no puede dibujar el mundo.");
    this.g = g;
    this.player = this.makeActor("heroe", "player", map.start.x, map.start.y);
    const family = getComputedStyle(document.documentElement).getPropertyValue("--font-silkscreen").trim();
    if (family) this.font = `${family}, monospace`;
    this.seedParticles();
  }

  private makeActor(id: string, kind: Actor["kind"], x: number, y: number): Actor {
    return { id, kind, x, y, dir: 2, moving: false, running: false, step: 0, stepTime: 0, sprites: null };
  }

  // ------------------------------------------------------------ Tamaño

  resize(cssW: number, cssH: number) {
    if (cssW <= 0 || cssH <= 0) return;
    const W = Math.round(cssW);
    const H = Math.round(cssH);
    // Factor entero: entre más alta la pantalla, más grande el píxel.
    this.Z = Math.max(2, Math.min(4, Math.round(H / 380)));
    if (W < 560) this.Z = 2;
    this.canvas.width = W;
    this.canvas.height = H;
    this.vw = Math.ceil(W / this.Z) + 2;
    this.vh = Math.ceil(H / this.Z) + 2;
    for (const c of [this.view, this.light]) {
      c.canvas.width = this.vw;
      c.canvas.height = this.vh;
      c.g.imageSmoothingEnabled = false;
    }
    this.g.imageSmoothingEnabled = false;
    if (this.cameraLocked) this.clampCamera();
    else this.snapCamera();
  }

  // ------------------------------------------------------------ Ciclo

  start() {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    const loop = (now: number) => {
      if (!this.running) return;
      const dt = Math.min(50, Math.max(0, now - this.last));
      this.last = now;
      this.update(dt);
      this.draw();
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  destroy() {
    this.stop();
    this.keys.clear();
  }

  setPaused(paused: boolean) {
    this.paused = paused;
    this.interactQueued = false;
    if (paused) {
      this.keys.clear();
      this.joy = { x: 0, y: 0, active: false };
      this.player.moving = false;
    }
  }

  isPaused() {
    return this.paused;
  }

  // ------------------------------------------------------------ Entrada

  keyDown(key: string) {
    const k = key.toLowerCase();
    if (k === "e" || k === " " || k === "enter") {
      this.interactQueued = true;
      return;
    }
    this.keys.add(k);
  }

  keyUp(key: string) {
    this.keys.delete(key.toLowerCase());
  }

  setJoystick(x: number, y: number, active: boolean) {
    this.joy = { x, y, active };
  }

  pressInteract() {
    this.interactQueued = true;
  }

  // ------------------------------------------------------------ Elenco

  setPlayerSprites(sprites: ActorSprites | null) {
    this.player.sprites = sprites;
  }

  placePlayer(x: number, y: number, dir: Dir = 2) {
    this.player.x = x;
    this.player.y = y;
    this.player.dir = dir;
    this.travelTriggered = false;
    this.snapCamera();
  }

  addNpc(id: string, x: number, y: number, opts: { nombre: string; color: string; wander: number; night?: Actor["night"]; door?: { x: number; y: number }; ambient: string[]; fighter?: boolean; oficio?: { anim: GameAnim; frases: string[] } | null; boat?: Actor["boat"] }) {
    const a = this.makeActor(id, "npc", x, y);
    a.fighter = Boolean(opts.fighter);
    // Nadie se queda clavado: como mínimo recorre su rincón.
    const wander = Math.max(56, opts.wander);
    let fogata: { x: number; y: number } | null = null;
    if (opts.night === "fogata") {
      let best = Infinity;
      for (const poi of this.map.pois) {
        if (poi.kind !== "fogata") continue;
        const d = Math.hypot(poi.x - x, poi.y - y);
        if (d < best) { best = d; fogata = { x: poi.x + (Math.random() < 0.5 ? -26 : 26), y: poi.y + 10 }; }
      }
    }
    Object.assign(a, { nombre: opts.nombre, color: opts.color, home: { x, y }, wander, night: opts.night ?? "quieto", door: opts.door, ambient: opts.ambient, boat: opts.boat, idleUntil: 0, bubbleCooldown: 3000 + Math.random() * 8000, marker: null, oficio: opts.oficio ?? null, nextOficio: 2000 + Math.random() * 6000, fogata });
    this.actors.set(id, a);
    return a;
  }

  addEnemy(id: string, spawn: SpawnZone, species: EnemySpecies, level: number, niebla: string) {
    const p = this.randomPointIn(spawn);
    const a = this.makeActor(id, "enemy", p.x, p.y);
    Object.assign(a, { species, level, spawn, state: "wander", niebla, elite: Boolean(spawn.elite) && species === "lobo-alfa", idleUntil: 0, home: { x: spawn.x, y: spawn.y }, stuck: 0 });
    this.actors.set(id, a);
    return a;
  }

  setSprites(id: string, sprites: ActorSprites | null) {
    const a = this.actors.get(id);
    if (a) a.sprites = sprites;
  }

  setMarker(id: string, marker: Actor["marker"]) {
    const a = this.actors.get(id);
    if (a) a.marker = marker;
  }

  /** La criatura cae: desaparece y vuelve después de un rato. */
  defeat(id: string, respawnAt: number) {
    const a = this.actors.get(id);
    if (!a) return;
    a.state = "dead";
    a.respawnAt = respawnAt;
    a.action = null;
    a.duel = null;
    for (let i = 0; i < 18; i++) this.spawnParticle("niebla", a.x + (Math.random() - 0.5) * 30, a.y - 20 - Math.random() * 20, a.niebla ?? "#b06cff");
  }

  /** Después de perder, la criatura vuelve a su zona (para no pelear de nuevo al instante). */
  sendHome(id: string) {
    const a = this.actors.get(id);
    if (!a || !a.spawn) return;
    const p = this.randomPointIn(a.spawn);
    a.x = p.x;
    a.y = p.y;
    a.state = "wander";
    a.idleUntil = this.time + 4000;
  }

  setOpened(ids: string[]) {
    this.opened = new Set(ids);
  }

  setObjective(o: { x: number; y: number; label: string } | null) {
    this.objective = o;
  }

  /** Congela el encuadre actual; no recentra la cámara sobre el NPC. */
  lockCamera() {
    this.cameraLocked = true;
    this.focus = null;
  }

  /** Reanuda el seguimiento normal del jugador al terminar el diálogo. */
  unlockCamera() {
    this.cameraLocked = false;
  }

  /** Cámara de diálogo: se centra entre el jugador y quien habla, con barras de cine. */
  cinematic(on: boolean, target?: { x: number; y: number }) {
    this.letterboxTarget = on ? 1 : 0;
    this.focus = on && target ? { x: (this.player.x + target.x) / 2, y: (this.player.y + target.y) / 2 - 10 } : null;
  }

  faceEachOther(a: Actor, b: Actor) {
    a.dir = dirTo(a, b);
    b.dir = dirTo(b, a);
    a.moving = false;
    b.moving = false;
  }

  /** Unos segundos en que las criaturas no te persiguen (al volver de un combate). */
  grace(ms: number) {
    this.graceUntil = this.time + ms;
    for (const a of this.actors.values()) if (a.kind === "enemy" && (a.state === "chase" || a.state === "search")) { a.state = "return"; a.sense = { estado: "regreso", ultima: null, desde: this.time }; }
  }

  flash() {
    this.flashUntil = this.time + 260;
  }

  /** Cierra la pantalla con un barrido de rombos (para entrar a combate o a una casa). */
  wipe(closing: boolean, ms = 520): Promise<void> {
    if (this.reduced) ms = 1;
    return new Promise((resolve) => {
      this.wipeState = { t: 0, ms, closing, done: resolve };
    });
  }

  // ------------------------------------------------------------ Lógica

  private randomPointIn(z: SpawnZone) {
    for (let i = 0; i < 40; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * z.r;
      const x = z.x + Math.cos(a) * r;
      const y = z.y + Math.sin(a) * r;
      if (!this.blockedAt(x, y)) return { x, y };
    }
    return { x: z.x, y: z.y };
  }

  /** Fogata más cercana a la casa del NPC (a menos de 700 px), punto de reunión. */
  private socialSpot(a: Actor) {
    let best: { x: number; y: number } | null = null;
    let bestD = 700;
    const h = a.home ?? a;
    for (const poi of this.map.pois) {
      if (poi.kind !== "fogata") continue;
      const d = Math.hypot(poi.x - h.x, poi.y - h.y);
      if (d < bestD) { best = poi; bestD = d; }
    }
    return best;
  }

  /** Conversación entre vecinos que coinciden en la fogata: se miran y se turnan las frases. */
  private chat(a: Actor) {
    if (a.bubble || this.time < (a.bubbleCooldown ?? 0)) return;
    for (const b of this.actors.values()) {
      if (b === a || b.kind !== "npc" || b.hidden || b.bubble || Math.hypot(b.x - a.x, b.y - a.y) > 46) continue;
      a.dir = dirTo(a, b);
      b.dir = dirTo(b, a);
      const temas = [
        ["¿Supiste lo del aprendiz?", "Dicen que ya responde como un sabio."],
        ["Anoche vi luces en el bosque.", "Serán los olvidadizos otra vez…"],
        ["La cosecha viene buena este año.", "Si la niebla nos deja, sí."],
        ["¿Repasaste lo de ayer?", "Un poco cada día, como dice el Sabio."],
        ["Hay un clan nuevo en la pradera.", "He visto sus estandartes desde el camino."],
      ];
      const [l1, l2] = temas[Math.floor(Math.random() * temas.length)];
      a.bubble = { text: l1, until: this.time + 2600 };
      b.bubbleCooldown = this.time + 2400;
      window.setTimeout(() => { if (!b.hidden) b.bubble = { text: l2, until: this.time + 2600 }; }, 2500);
      a.bubbleCooldown = this.time + 9000 + Math.random() * 6000;
      return;
    }
  }

  /** Punto libre en un radio: los destinos nunca caen en agua, árboles ni rocas. */
  private freePointNear(cx: number, cy: number, r: number) {
    for (let i = 0; i < 16; i++) {
      const ang = Math.random() * Math.PI * 2;
      const d = Math.sqrt(Math.random()) * r;
      const x = cx + Math.cos(ang) * d;
      const y = cy + Math.sin(ang) * d;
      if (!this.blockedAt(x, y) && !this.blockedAt((x + cx) / 2, (y + cy) / 2)) return { x, y };
    }
    return { x: cx, y: cy };
  }

  /** Puebla el mundo con animales (una sola vez; en el Inframundo no hay fauna). */
  setFauna(manifest: FaunaManifest) {
    if (this.fauna || this.infernal) return;
    this.fauna = new Fauna(manifest, this.map.zones, {
      blocked: (x, y) => this.blockedAt(x, y),
      water: (x, y) => { const t = terrainAt(this.map, x, y); return t === T.WATER || t === T.DEEP; },
      player: this.player,
      threats: () => {
        const out: { x: number; y: number }[] = [];
        for (const a of this.actors.values()) if (a.kind === "enemy" && a.state !== "dead" && !a.hidden) out.push(a);
        return out;
      },
      findPath: (start, goal, isBlocked) => findGridPath(start, goal, {
        cols: this.map.cw, rows: this.map.ch, cellSize: CELL, maxRadius: 22, maxNodes: 1200,
        isBlocked: (cellX: number, cellY: number) => isBlocked((cellX + 0.5) * CELL, (cellY + 0.5) * CELL),
      }),
    }, this.map.seed);
  }

  /** Habitantes de la aldea, el caserío, el puerto y la laguna (una sola vez; no en el Inframundo). */
  setVecinos(manifest: VecinosManifest & { niebla?: Record<string, string> }) {
    // Los habitantes de la aldea inicial no se copian en chunks remotos vacíos.
    // Una futura civilización los activará al declarar población en map.npcs.
    if (this.vecinos || this.infernal || this.map.npcs.length === 0) return;
    this.vecinos = new Vecinos(manifest, {
      blocked: (x, y) => this.blockedAt(x, y),
      hour: () => this.clock / 60,
      player: this.player,
      threats: () => [...this.actors.values()]
        .filter((actor) => actor.kind === "enemy" && actor.state !== "dead")
        .map((enemy) => ({ id: enemy.id, x: enemy.x, y: enemy.y, state: enemy.state ?? "wander" })),
      alertFighters: (resident, enemyId) => {
        const enemy = this.actors.get(enemyId);
        if (enemy?.kind === "enemy" && enemy.state !== "dead") this.alertNearbyFighters(resident, enemy);
      },
      findPath: (start, goal, isBlocked) => findGridPath(start, goal, {
        cols: this.map.cw, rows: this.map.ch, cellSize: CELL, maxRadius: 22, maxNodes: 1200,
        isBlocked: (cellX: number, cellY: number) => isBlocked((cellX + 0.5) * CELL, (cellY + 0.5) * CELL),
      }),
    });
    // Niebla: bosque (fog2), cementerio (fog5) y páramo (fog1). Se carga ahora pero solo se pinta en esas zonas.
    for (const [zona, key] of [["bosque", "fog2"], ["cementerio", "fog5"], ["paramo", "fog1"]] as const) {
      const src = manifest.niebla?.[key];
      if (!src) continue;
      const img = new Image();
      img.onload = () => this.niebla.set(zona, img);
      img.src = src;
    }
  }

  private blockedAt(x: number, y: number) {
    // Caja de los pies: 12×6.
    return isSolid(this.map, x - 6, y - 3) || isSolid(this.map, x + 6, y - 3) || isSolid(this.map, x - 6, y + 2) || isSolid(this.map, x + 6, y + 2);
  }

  /** Saca a alguien de adentro de un obstáculo, al punto libre más cercano. */
  private unstick(a: Actor, target?: { x: number; y: number }) {
    // Busca el hueco libre más útil, no el primero de una dirección arbitraria.
    let best: { x: number; y: number; score: number } | null = null;
    for (let r = 8; r <= 128; r += 8) {
      for (let k = 0; k < 24; k++) {
        const angle = (k / 24) * Math.PI * 2;
        const x = a.x + Math.cos(angle) * r;
        const y = a.y + Math.sin(angle) * r;
        if (this.blockedAt(x, y)) continue;
        const toward = target ? Math.hypot(target.x - x, target.y - y) : 0;
        const score = toward + r * 0.16;
        if (!best || score < best.score) best = { x, y, score };
      }
    }
    if (!best) return false;
    a.x = best.x;
    a.y = best.y;
    a.route = undefined;
    a.routeGoal = undefined;
    a.stuck = 0;
    a.detourUntil = 0;
    a.moving = false;
    a.running = false;
    return true;
  }

  /** Mueve con deslizamiento: si choca en un eje, intenta el otro. */
  private moveActor(a: Actor, dx: number, dy: number) {
    let moved = false;
    if (dx !== 0 && !this.blockedAt(a.x + dx, a.y)) { a.x += dx; moved = true; }
    if (dy !== 0 && !this.blockedAt(a.x, a.y + dy)) { a.y += dy; moved = true; }
    return moved;
  }

  isNight() {
    if (this.infernal) return false;
    const h = this.clock / 60;
    return h < 5.5 || h >= 19.5;
  }

  private update(dt: number) {
    this.time += dt;
    this.letterbox += (this.letterboxTarget - this.letterbox) * Math.min(1, dt / 120);

    if (this.wipeState) {
      this.wipeState.t += dt;
      if (this.wipeState.t >= this.wipeState.ms) {
        const done = this.wipeState.done;
        if (!this.wipeState.closing) this.wipeState = null;
        else this.wipeState.t = this.wipeState.ms;
        done();
      }
    }

    if (!this.paused) {
      this.clock = (this.clock + (dt / 1000) * MINUTES_PER_SECOND) % 1440;
      this.updateWeather(dt);
      this.updatePlayer(dt);
      this.updateActors(dt);
      this.fauna?.update(dt, this.time, { x: this.camX, y: this.camY, w: this.vw, h: this.vh });
      this.vecinos?.update(dt, this.time, { x: this.camX, y: this.camY, w: this.vw, h: this.vh });
      this.updateRemotes(dt);
      this.updateInteract();
    } else {
      this.player.moving = false;
    }
    this.animate(this.player, dt);
    for (const a of this.actors.values()) this.animate(a, dt);
    this.updateParticles(dt);
    this.updateCamera(dt);

    this.zoneCheck -= dt;
    if (this.zoneCheck <= 0) {
      this.zoneCheck = 400;
      const z = zoneAt(this.map, this.player.x, this.player.y);
      const id = z?.id ?? null;
      if (id !== this.zoneId) {
        this.zoneId = id;
        this.events.zone?.(z);
      }
    }
  }

  currentZone() {
    return this.zoneId;
  }

  private updateWeather(dt: number) {
    this.weatherTimer -= dt;
    if (this.weatherTimer <= 0) {
      this.weatherTimer = 70_000 + Math.random() * 80_000;
      this.rainTarget = Math.random() < 0.28 ? 0.55 + Math.random() * 0.45 : 0;
    }
    this.rain += (this.rainTarget - this.rain) * Math.min(1, dt / 4000);
  }

  private updatePlayer(dt: number) {
    const p = this.player;
    let ix = 0;
    let iy = 0;
    if (this.keys.has("a") || this.keys.has("arrowleft")) ix -= 1;
    if (this.keys.has("d") || this.keys.has("arrowright")) ix += 1;
    if (this.keys.has("w") || this.keys.has("arrowup")) iy -= 1;
    if (this.keys.has("s") || this.keys.has("arrowdown")) iy += 1;
    let run = this.keys.has("shift");
    if (this.joy.active) {
      ix = this.joy.x;
      iy = this.joy.y;
      run = Math.hypot(ix, iy) > 0.85;
    }
    const len = Math.hypot(ix, iy);
    if (len < 0.15) {
      p.moving = false;
      return;
    }
    ix /= Math.max(1, len);
    iy /= Math.max(1, len);
    // Más lento en el pantano y en el agua poco profunda de la orilla.
    const terrain = terrainAt(this.map, p.x, p.y);
    const slow = terrain === T.SWAMP ? 0.72 : terrain === T.SAND ? 0.92 : 1;
    const speed = (run ? RUN_SPEED : PLAYER_SPEED) * slow * (dt / 1000);
    p.moving = this.moveActor(p, ix * speed, iy * speed);
    p.running = run;
    p.dir = Math.abs(ix) > Math.abs(iy) ? (ix < 0 ? 1 : 3) : iy < 0 ? 0 : 2;

    if (p.moving) {
      this.stepSound -= dt;
      if (this.stepSound <= 0) {
        this.stepSound = run ? 260 : 360;
        this.onFootstep?.();
        if (terrain === T.PATH || terrain === T.SAND) this.spawnParticle("chispa", p.x + (Math.random() - 0.5) * 8, p.y, terrain === T.SAND ? "#e5c98d" : "#b88b57");
        if (this.rain > 0.3) this.spawnParticle("salpica", p.x, p.y, "#bfe6ff");
      }
    }

    // Cualquier borde de tierra conecta con el territorio vecino. El offset
    // conserva el punto relativo de entrada para que el viaje sea continuo.
    if (!this.infernal && !this.travelTriggered) {
      const mapW = this.map.w * TILE;
      const mapH = this.map.h * TILE;
      const direction =
        (p.x <= TILE * 0.9 && ix < -0.2) ? "west" :
        (p.x >= mapW - TILE * 0.9 && ix > 0.2) ? "east" :
        (p.y <= TILE * 0.9 && iy < -0.2) ? "north" :
        (p.y >= mapH - TILE * 0.9 && iy > 0.2) ? "south" : null;
      if (direction && this.events.travel) {
        const offset = direction === "west" || direction === "east" ? p.y / mapH : p.x / mapW;
        this.travelTriggered = true;
        p.moving = false;
        p.running = false;
        this.setPaused(true);
        this.events.travel(direction, Math.max(0.02, Math.min(0.98, offset)));
      }
    }
  }

  private updateActors(dt: number) {
    const now = Date.now();
    const night = this.isNight();
    const p = this.player;
    const safe = this.zoneId !== null && SAFE_ZONES.has(this.zoneId);

    for (const a of this.actors.values()) {
      if (a.kind === "npc") this.updateNpc(a, dt, night);
      else if (a.kind === "enemy") {
        if (a.state === "dead") {
          if (a.respawnAt !== undefined && now >= a.respawnAt && Math.hypot(a.x - p.x, a.y - p.y) > 260) {
            const pt = this.randomPointIn(a.spawn!);
            a.x = pt.x;
            a.y = pt.y;
            a.state = "wander";
            a.respawnAt = undefined;
            this.events.respawnEnemy?.(a);
          }
          continue;
        }
        this.updateEnemy(a, dt, safe);
      }
    }
  }

  /** Línea de visión u oído para una persona o criatura. */
  private canPerceive(observer: Actor, target: Actor, senses: ReturnType<typeof sensesOf>, range: number) {
    const distance = Math.hypot(target.x - observer.x, target.y - observer.y);
    if (distance > range) return false;
    return distance <= 28 ||
      canSee(observer, target, senses, (x, y) => this.blockedAt(x, y)) ||
      canHear(distance, senses, target);
  }

  /** Abre un duelo único entre un guardia y una criatura, sin depender de sus sprites. */
  private beginDuel(defender: Actor, enemy: Actor) {
    if (
      defender.kind !== "npc" || !defender.fighter || defender.hidden ||
      defender.duel || defender.action || enemy.kind !== "enemy" ||
      enemy.state === "dead" || enemy.state === "duel" || enemy.duel
    ) return false;

    defender.duel = enemy.id;
    defender.duelStart = this.time;
    defender.stuck = 0;
    defender.duelHp = 4;
    enemy.stuck = 0;
    enemy.state = "duel";
    enemy.duel = defender.id;
    enemy.duelHp = 3 + (enemy.elite ? 1 : 0) + ((enemy.level ?? 1) >= 12 ? 1 : 0);
    defender.duelCooldown = 350;
    enemy.duelCooldown = 900;
    enemy.target = null;
    defender.fleeTarget = null;
    defender.fleeUntil = undefined;
    defender.running = false;
    defender.dir = dirTo(defender, enemy);
    enemy.dir = dirTo(enemy, defender);
    defender.bubble = {
      text: ["¡Atrás, criatura!", "¡Yo me encargo!", "¡Por la aldea!", "¡Ven acá!"][Math.floor(Math.random() * 4)],
      until: this.time + 1800,
    };
    enemy.bubble = { text: "!", until: this.time + 900 };
    return true;
  }

  /** Una persona en peligro avisa a los luchadores cercanos. */
  private alertNearbyFighters(civilian: { x: number; y: number; alertCooldown?: number }, enemy: Actor) {
    if (this.time < (civilian.alertCooldown ?? 0)) return;
    civilian.alertCooldown = this.time + 3200;
    for (const ally of this.actors.values()) {
      if (ally.kind !== "npc" || !ally.fighter || ally.hidden || ally.duel) continue;
      if (Math.hypot(ally.x - civilian.x, ally.y - civilian.y) > 300) continue;
      ally.alertEnemy = enemy.id;
      ally.alertUntil = this.time + 7000;
      if (!ally.bubble || this.time >= ally.bubble.until) {
        ally.bubble = { text: ["¡Voy!", "¡Aguanta!", "¡Guardia, en camino!"][Math.floor(Math.random() * 3)], until: this.time + 1300 };
      }
    }
  }

  /** Los civiles no se quedan quietos ante una criatura: huyen, buscan salida y piden ayuda. */
  private updateCivilian(a: Actor, dt: number): boolean {
    if (a.hidden) return false;

    if (this.time >= (a.nextNpcSense ?? 0)) {
      a.nextNpcSense = this.time + 210 + Math.random() * 110;
      const enemies = [...this.actors.values()].filter((e) => e.kind === "enemy" && e.state !== "dead");
      const senses = sensesOf("civil");
      const threat = chooseThreat(a, enemies, {
        radius: 195,
        includeEngaged: true,
        canPerceive: (e: Actor, distance: number) =>
          this.canPerceive(a, e, senses, 195) ||
          ((e.state === "chase" || e.state === "search") && distance < 125),
      });

      if (threat) {
        const visible = enemies.filter((e) =>
          Math.hypot(e.x - a.x, e.y - a.y) < 230 &&
          (this.canPerceive(a, e, senses, 230) || (e.state === "duel" && Math.hypot(e.x - a.x, e.y - a.y) < 140))
        );
        const goal = fleePoint(a, visible.length ? visible : [threat], 155, (x, y) => this.blockedAt(x, y));
        if (goal) {
          a.fleeTarget = goal;
          a.fleeUntil = this.time + 2400;
          a.target = null;
          a.idleUntil = 0;
          a.running = true;
          a.bubble = {
            text: ["¡Auxilio!", "¡Una criatura!", "¡Aléjate!", "¡Guardias!"][Math.floor(Math.random() * 4)],
            until: this.time + 1900,
          };
        }
        this.alertNearbyFighters(a, threat);
      } else if (a.fleeTarget && this.time >= (a.fleeUntil ?? 0)) {
        a.fleeTarget = null;
        a.fleeUntil = undefined;
        a.running = false;
        a.route = undefined;
        a.routeGoal = undefined;
        a.target = a.home ? { ...a.home } : null;
        a.idleUntil = this.time;
      }
    }

    if (a.fleeTarget && this.time < (a.fleeUntil ?? 0)) {
      a.running = true;
      const arrived = this.walkTo(a, a.fleeTarget, NPC_SPEED * 2.15, dt, true);
      if (arrived) {
        a.fleeTarget = null;
        a.fleeUntil = this.time + 650;
        a.running = false;
      } else if ((a.stuck ?? 0) > 1400) {
        this.unstick(a, a.home);
        a.fleeTarget = null;
        a.route = undefined;
        a.routeGoal = undefined;
        a.stuck = 0;
      }
      return true;
    }
    return false;
  }

  /** Un peleador del mundo contra una criatura: buscan amenazas y se defienden mutuamente. */
  private updateDuel(a: Actor, dt: number): boolean {
    if (!a.fighter || a.hidden) return false;
    if (!a.duel) {
      // No interrumpir el frame de ataque/impacto o la animación de recuperación.
      if (a.action) return true;
      if ((a.duelRest ?? 0) > this.time || this.time < (a.nextNpcSense ?? 0)) return false;
      a.nextNpcSense = this.time + 150 + Math.random() * 100;
      const preferredId = (a.alertUntil ?? 0) > this.time ? a.alertEnemy : null;
      const senses = sensesOf("guardia");
      const candidates = [...this.actors.values()].filter((e) =>
        e.kind === "enemy" && e.state !== "dead" && e.state !== "duel" && !e.duel
      );
      const target = chooseThreat(a, candidates, {
        radius: 265,
        preferredId,
        canPerceive: (e: Actor, distance: number) =>
          this.canPerceive(a, e, senses, 265) ||
          (e.id === preferredId && distance <= 255),
      });
      if (target) {
        this.beginDuel(a, target);
        if (a.alertEnemy === target.id) {
          a.alertEnemy = null;
          a.alertUntil = 0;
        }
      }
      return Boolean(a.duel);
    }

    const e = this.actors.get(a.duel);
    if (!e || e.kind !== "enemy" || e.state !== "duel" || e.duel !== a.id) {
      a.duel = null;
      a.action = null;
      return false;
    }

    const d = Math.hypot(e.x - a.x, e.y - a.y);
    // Si alguien queda atascado o la pelea se eterniza, ambos se separan.
    if ((a.stuck ?? 0) > 1500 || (e.stuck ?? 0) > 1500 || this.time - (a.duelStart ?? this.time) > 32_000) {
      a.duel = null;
      a.action = null;
      a.duelRest = this.time + 5000;
      a.stuck = 0;
      e.duel = null;
      e.action = null;
      e.state = "return";
      e.sense = { estado: "regreso", ultima: null, desde: this.time };
      e.stuck = 0;
      return false;
    }

    a.dir = dirTo(a, e);
    e.dir = dirTo(e, a);
    if (d > 34) {
      // Ambos corren para cerrar distancia en el duelo; no cambia quién ataca ni cuándo.
      if (!a.action) this.walkTo(a, { x: e.x + (a.x < e.x ? -DUEL_STANDOFF : DUEL_STANDOFF), y: e.y }, NPC_SPEED * 2.2, dt, true);
      if (!e.action) this.walkTo(e, { x: a.x + (e.x < a.x ? -DUEL_STANDOFF : DUEL_STANDOFF), y: a.y }, Math.max(ENEMY_WANDER * 1.5, ENEMY_CHASE * 0.85), dt, true);
      return true;
    }

    a.moving = false;
    e.moving = false;
    a.running = false;
    e.running = false;
    a.duelCooldown = (a.duelCooldown ?? 0) - dt;
    e.duelCooldown = (e.duelCooldown ?? 0) - dt;
    const burst = (x: number, y: number, color: string) => {
      for (let i = 0; i < 6; i++) this.spawnParticle("chispa", x + (Math.random() - 0.5) * 16, y + (Math.random() - 0.5) * 12, color);
    };

    if (!a.action && !e.action && a.duelCooldown <= 0) {
      a.duelCooldown = 1050 + Math.random() * 450;
      a.action = {
        anim: a.attackAnim ?? "slash",
        t: this.time,
        hit: () => {
          e.flashMs = 140;
          e.knockX = (e.x > a.x ? 1 : -1) * 6;
          e.duelHp = (e.duelHp ?? 3) - 1;
          burst(e.x, e.y - 26, "#fff4b0");
          this.spawnText(e.x, e.y - 58, `-${10 + Math.floor(Math.random() * 12)}`, "#ffffff");
          if ((e.duelHp ?? 0) <= 0) {
            e.action = { anim: "hurt", t: this.time, end: () => {
              this.defeat(e.id, Date.now() + 90_000);
              e.duel = null;
              a.duel = null;
              a.bubble = { text: ["¡Una menos!", "Vuelve a la niebla.", "¡Fácil!", "¡Eso es saber!"][Math.floor(Math.random() * 4)], until: this.time + 1800 };
              a.duelRest = this.time + 2500;
              a.dir = 2;
              a.action = { anim: "emote", t: this.time };
            } };
          }
        },
      };
    } else if (!a.action && !e.action && e.duelCooldown <= 0 && (e.duelHp ?? 0) > 0) {
      e.duelCooldown = 1250 + Math.random() * 550;
      e.action = {
        anim: "slash",
        t: this.time,
        hit: () => {
          a.flashMs = 140;
          a.knockX = (a.x > e.x ? 1 : -1) * 6;
          a.duelHp = (a.duelHp ?? 4) - 1;
          burst(a.x, a.y - 26, "#ff6b6b");
          this.spawnText(a.x, a.y - 58, `-${6 + Math.floor(Math.random() * 8)}`, "#ff8a8a");
          if ((a.duelHp ?? 0) <= 0) {
            a.duel = null;
            a.stuck = 0;
            a.fleeTarget = null;
            a.fleeUntil = undefined;
            a.running = false;
            a.duelRest = this.time + 10_000;
            a.idleUntil = a.duelRest;
            a.target = a.home ? { ...a.home } : null;
            e.duel = null;
            e.state = "return";
            e.sense = { estado: "regreso", ultima: null, desde: this.time };
            a.action = {
              anim: "hurt",
              t: this.time,
              end: () => {
                a.bubble = { text: "¡Necesito refuerzos!", until: this.time + 2400 };
                a.moving = false;
              },
            };
          }
        },
      };
    }
    return true;
  }

  private spawnText(x: number, y: number, text: string, color: string) {
    this.particles.push({ kind: "texto", x, y, vx: 0, vy: -18, life: 0, max: 900, color, size: 1, seed: 0, text });
  }

  private updateNpc(a: Actor, dt: number, night: boolean) {
    const p = this.player;
    let dist = Math.hypot(a.x - p.x, a.y - p.y);
    if (a.boat) {
      const vessel = this.map.objects.find((o) => o.id === a.boat!.id && o.kind === "barco");
      if (!vessel) a.boat = undefined;
      else {
        const bob = this.reduced ? 0 : Math.sin(this.time / 820 + vessel.x * 0.017) * 1.2;
        a.x = vessel.x + a.boat.dx;
        a.y = vessel.y + a.boat.dy + bob;
        a.moving = false; a.running = false; a.target = null;
        a.dir = dist < 110 ? dirTo(a, p) : a.boat.dir;
        dist = Math.hypot(a.x - p.x, a.y - p.y);
        a.bubbleCooldown = (a.bubbleCooldown ?? 0) - dt;
        if (dist < 145 && a.bubbleCooldown <= 0 && a.ambient?.length && !a.marker) {
          const i = Math.floor(Math.random() * a.ambient.length);
          const phrase = a.ambient[i];
          a.bubble = { text: phrase, until: this.time + 3800 };
          this.onAmbientLine?.(a.id, phrase, i);
          a.bubbleCooldown = 14_000 + Math.random() * 10_000;
        }
        if (a.bubble && this.time > a.bubble.until) a.bubble = null;
        return;
      }
    }
    // Los combatientes siguen protegiendo incluso de noche; los demás buscan refugio.
    if (a.fighter) {
      if (this.updateDuel(a, dt)) return;
    } else if (this.updateCivilian(a, dt)) {
      return;
    }

    if (a.action) return;

    // De noche, cada quien a lo suyo: unos a la fogata, otros a su casa.
    if (night && a.night === "fogata" && a.fogata) {
      if (Math.hypot(a.x - a.fogata.x, a.y - a.fogata.y) < 10) {
        a.moving = false;
        a.running = false;
        a.dir = 2;
        return;
      }
      if (!this.walkTo(a, a.fogata, NPC_SPEED, dt) && (a.stuck ?? 0) > 1900) {
        this.unstick(a, a.fogata);
        a.fogata = this.freePointNear(a.fogata.x, a.fogata.y, 30);
        a.stuck = 0;
      }
      return;
    }
    if (night && a.night === "casa" && a.door) {
      if (a.hidden) return;
      if (Math.hypot(a.x - a.door.x, a.y - a.door.y) < 10) {
        a.hidden = true;
        a.moving = false;
        return;
      }
      const reachedDoor = this.walkTo(a, a.door, NPC_SPEED * 1.2, dt);
      if (!reachedDoor && (a.stuck ?? 0) > 1900) {
        this.unstick(a, a.door);
        a.route = undefined;
        a.routeGoal = undefined;
        a.stuck = 0;
      }
      return;
    }
    if (!night && a.hidden) {
      a.hidden = false;
      if (a.door) { a.x = a.door.x; a.y = a.door.y + 6; }
    }

    // Burbujas cuando el jugador pasa cerca.
    a.bubbleCooldown = (a.bubbleCooldown ?? 0) - dt;
    if (dist < 130 && a.bubbleCooldown <= 0 && a.ambient?.length && !a.marker) {
      const ambientIndex = Math.floor(Math.random() * a.ambient.length);
      const ambientText = a.ambient[ambientIndex];
      a.bubble = { text: ambientText, until: this.time + 3800 };
      this.onAmbientLine?.(a.id, ambientText, ambientIndex);
      a.bubbleCooldown = 14_000 + Math.random() * 10_000;
    }
    if (a.bubble && this.time > a.bubble.until) a.bubble = null;

    // Si el jugador está al lado, se queda quieto y lo mira.
    if (dist < 54) {
      a.moving = false;
      a.running = false;
      a.target = null;
      a.route = undefined;
      a.routeGoal = undefined;
      a.idleUntil = this.time + 700;
      a.dir = dirTo(a, p);
      // Saluda al llegar (no más de una vez cada 25 s).
      if (this.time - (a.greetedAt ?? -Infinity) > 25_000 && a.sprites?.layers.emote?.length) {
        a.greetedAt = this.time;
        a.action = { anim: "emote", t: this.time };
      }
      return;
    }

    // Su oficio: mientras descansa entre paseos trabaja, y a veces lo comenta.
    if (a.oficio && !a.target && this.time < (a.idleUntil ?? 0) && this.time >= (a.nextOficio ?? 0) && a.sprites?.layers[a.oficio.anim]?.length) {
      a.nextOficio = this.time + 3500 + Math.random() * 5000;
      a.moving = false;
      a.running = false;
      a.action = { anim: a.oficio.anim, t: this.time };
      if (dist < 220 && !a.bubble && Math.random() < 0.45 && a.oficio.frases.length) {
        a.bubble = { text: a.oficio.frases[Math.floor(Math.random() * a.oficio.frases.length)], until: this.time + 2600 };
      }
      return;
    }

    // Horario del día: al mediodía (12–13 h) y al atardecer (18–19 h) la gente
    // deja el oficio y va a la fogata más cercana a conversar con los vecinos.
    const hour = this.clock / 60;
    const social = !a.fighter && ((hour >= 12 && hour < 13.5) || (hour >= 18 && hour < 19.5));
    if (social && !a.target && this.time >= (a.idleUntil ?? 0)) {
      const spot = this.socialSpot(a);
      if (spot) {
        a.target = this.freePointNear(spot.x, spot.y + 18, 40);
        a.idleUntil = 0;
      }
    }
    if (social && !a.target && this.time < (a.idleUntil ?? 0)) this.chat(a);

    if (!a.target || this.time < (a.idleUntil ?? 0)) {
      if (this.time >= (a.idleUntil ?? 0)) {
        const home = a.home!;
        a.target = this.freePointNear(home.x, home.y, a.wander ?? 56);
      } else {
        a.moving = false;
        return;
      }
    }
    const arrived = this.walkTo(a, a.target, NPC_SPEED, dt);
    if (arrived || (a.stuck ?? 0) > 1700) {
      if (!arrived) this.unstick(a, a.home);
      a.target = null;
      a.route = undefined;
      a.routeGoal = undefined;
      a.stuck = 0;
      a.idleUntil = this.time + 1500 + Math.random() * 4000;
      a.moving = false;
      a.running = false;
    }
  }

  private walkTo(a: Actor, t: { x: number; y: number }, speed: number, dt: number, runIntent = false) {
    let distanceToGoal = Math.hypot(t.x - a.x, t.y - a.y);
    if (distanceToGoal <= Math.max(3, CELL * 0.9)) {
      a.moving = false;
      a.running = false;
      a.stuck = 0;
      a.route = undefined;
      a.routeGoal = undefined;
      return true;
    }

    if (this.blockedAt(a.x, a.y)) this.unstick(a, t);
    const goalX = Math.floor(t.x / CELL);
    const goalY = Math.floor(t.y / CELL);
    if (a.route?.length && a.routeGoal &&
        (Math.abs(a.routeGoal.x - goalX) > 3 || Math.abs(a.routeGoal.y - goalY) > 3)) {
      a.route = undefined;
      a.routeGoal = undefined;
    }

    const maxStep = Math.max(0, speed * (dt / 1000));
    const originX = a.x;
    const originY = a.y;
    const stepToward = (point: { x: number; y: number }) => {
      const vx = point.x - a.x;
      const vy = point.y - a.y;
      const distance = Math.hypot(vx, vy);
      if (distance < 1 || maxStep <= 0) return { progress: 0, angle: Math.atan2(vy, vx) };
      const amount = Math.min(distance, maxStep);
      const angle = Math.atan2(vy, vx);
      this.moveActor(a, Math.cos(angle) * amount, Math.sin(angle) * amount);
      const after = Math.hypot(point.x - a.x, point.y - a.y);
      return { progress: distance - after, angle };
    };

    if (a.route?.length) {
      while (a.route.length && Math.hypot(a.route[0].x - a.x, a.route[0].y - a.y) < Math.max(8, maxStep * 1.25)) {
        a.route.shift();
      }
      if (!a.route.length) {
        a.route = undefined;
        a.routeGoal = undefined;
        distanceToGoal = Math.hypot(t.x - a.x, t.y - a.y);
        if (distanceToGoal <= CELL * 1.4) {
          a.moving = false;
          a.running = false;
          a.stuck = 0;
          return true;
        }
      }
    }

    let destination = a.route?.[0] ?? t;
    let result = stepToward(destination);
    let progress = result.progress;

    if (progress <= 0.15) {
      const nextStuck = (a.stuck ?? 0) + dt;
      if (!a.route?.length && nextStuck >= 160 && this.time >= (a.routeRetryAt ?? 0)) {
        const route = findGridPath(
          { x: a.x, y: a.y },
          t,
          {
            cols: this.map.cw,
            rows: this.map.ch,
            cellSize: CELL,
            maxRadius: 22,
            maxNodes: 1800,
            isBlocked: (cellX: number, cellY: number) => this.blockedAt((cellX + 0.5) * CELL, (cellY + 0.5) * CELL),
          },
        );
        if (route.length) {
          a.route = route;
          a.routeGoal = { x: goalX, y: goalY };
          destination = route[0];
          result = stepToward(destination);
          progress = result.progress;
          a.routeRetryAt = this.time + 1200;
        } else {
          a.routeRetryAt = this.time + 850;
        }
      }

      if (progress <= 0.15 && !a.route?.length) {
        // Último respaldo de bajo costo: solo acepta desvíos que acercan al destino.
        const base = Math.atan2(t.y - originY, t.x - originX);
        const preference = a.detour && a.detour < 0 ? -1 : 1;
        const initialDistance = Math.hypot(t.x - originX, t.y - originY);
        for (const offset of [0.45, -0.45, 0.9, -0.9, 1.35, -1.35, 1.8, -1.8, 2.4, -2.4, 2.8, -2.8]) {
          a.x = originX;
          a.y = originY;
          const angle = base + offset * preference;
          this.moveActor(a, Math.cos(angle) * maxStep, Math.sin(angle) * maxStep);
          const remaining = Math.hypot(t.x - a.x, t.y - a.y);
          if (remaining < initialDistance - 0.15) {
            progress = initialDistance - remaining;
            result = { progress, angle };
            a.detour = offset * preference;
            a.detourUntil = this.time + 700;
            break;
          }
        }
        if (progress <= 0.15) {
          a.x = originX;
          a.y = originY;
        }
      }
    }

    const movedX = a.x - originX;
    const movedY = a.y - originY;
    const actuallyMoved = Math.hypot(movedX, movedY) > 0.1;
    a.stuck = progress > 0.15 ? 0 : (a.stuck ?? 0) + dt;
    a.moving = actuallyMoved;
    const runThreshold = a.kind === "enemy" ? ENEMY_WANDER * 1.75 : NPC_SPEED * 1.65;
    a.running = actuallyMoved && (runIntent || speed >= runThreshold);
    a.speedNow = speed;

    if (actuallyMoved) {
      a.dir = Math.abs(movedX) > Math.abs(movedY) ? (movedX < 0 ? 1 : 3) : movedY < 0 ? 0 : 2;
    } else {
      a.dir = Math.abs(Math.cos(result.angle)) > Math.abs(Math.sin(result.angle))
        ? (Math.cos(result.angle) < 0 ? 1 : 3)
        : Math.sin(result.angle) < 0 ? 0 : 2;
    }

    if (!actuallyMoved && a.stuck > 1200) {
      a.route = undefined;
      a.routeGoal = undefined;
      a.routeRetryAt = this.time + 250;
      if (this.blockedAt(a.x, a.y)) this.unstick(a, t);
    } else if (a.route?.length && a.stuck > 420) {
      a.route = undefined;
      a.routeGoal = undefined;
      a.routeRetryAt = this.time + 150;
    }
    return false;
  }

  private updateEnemy(a: Actor, dt: number, playerSafe: boolean) {
    if (a.state === "duel") {
      // El duelo continúa aunque la criatura haya perdido de vista al jugador.
      const partner = a.duel ? this.actors.get(a.duel) : null;
      if (partner && partner.kind === "npc" && partner.duel === a.id && !partner.hidden) return;
      a.duel = null;
      a.action = null;
      a.state = "return";
    }

    // Las criaturas también reconocen a los guardianes y pueden iniciar el
    // enfrentamiento; no esperan a que el NPC dé el primer golpe.
    if (!a.duel && this.time >= (a.nextNpcSense ?? 0)) {
      a.nextNpcSense = this.time + 210 + Math.random() * 90;
      const senses = sensesOf(a.species);
      const defenders = [...this.actors.values()].filter((n) =>
        n.kind === "npc" && n.fighter && !n.hidden && !n.duel
      );
      const defender = chooseThreat(a, defenders, {
        radius: Math.min(220, senses.vista),
        canPerceive: (n: Actor) => this.canPerceive(a, n, senses, Math.min(220, senses.vista)),
      });
      if (defender && this.beginDuel(defender, a)) return;
    }

    const p = this.player;
    const dist = Math.hypot(a.x - p.x, a.y - p.y);
    const spawn = a.spawn!;
    const fromHome = Math.hypot(a.x - spawn.x, a.y - spawn.y);
    const night = this.isNight();

    const grace = this.time < this.graceUntil;
    // Percepción: ve en un cono, los obstáculos tapan, oye pasos. Lejos del
    // jugador piensa menos seguido para no gastar CPU.
    const sn = sensesOf(a.species);
    if (this.time >= (a.nextSense ?? 0)) {
      a.nextSense = this.time + (dist < 320 ? 110 : 500) + Math.random() * 40;
      const blocked = (x: number, y: number) => this.blockedAt(x, y);
      const seguro = playerSafe || grace || this.paused;
      const ve = !seguro && canSee(a, p, sn, blocked, night ? sn.noche ?? 1.15 : 1);
      const oye = !seguro && canHear(dist, sn, p);
      const prev = a.sense ?? { estado: "patrulla", ultima: null, desde: this.time };
      const next = decide(prev, { ve, oye, target: p, now: this.time, lejosDeCasa: fromHome > spawn.r * 1.8 || dist > GIVE_UP * 1.5, seguro, paciencia: sn.paciencia ?? 3000 });
      if (next.estado === "persecucion" && prev.estado !== "persecucion") {
        a.bubble = { text: "!", until: this.time + 900 };
        // Las especies de manada avisan a las cercanas.
        if (sn.manada) {
          for (const o of this.actors.values()) {
            if (o === a || o.kind !== "enemy" || o.species !== a.species || o.state === "dead" || o.state === "duel") continue;
            if (Math.hypot(o.x - a.x, o.y - a.y) > 170 || o.sense?.estado === "persecucion") continue;
            o.sense = { estado: "sospecha", ultima: { x: p.x, y: p.y }, desde: this.time };
            o.bubble = { text: "?", until: this.time + 900 };
          }
        }
      } else if (next.estado === "sospecha" && prev.estado !== "sospecha") a.bubble = { text: "?", until: this.time + 900 };
      a.sense = next;
      a.state = next.estado === "persecucion" ? "chase" : next.estado === "sospecha" || next.estado === "busqueda" ? "search" : next.estado === "regreso" ? "return" : a.state === "return" ? "return" : "wander";
      if (next.estado === "regreso") a.sense = { estado: "regreso", ultima: null, desde: this.time };
    }

    if (a.state === "chase") {
      const speed = ENEMY_CHASE * (a.elite ? 1.15 : 1) * (night ? 1.1 : 1);
      this.walkTo(a, p, speed, dt, true);
      if (Math.random() < dt / 260) this.spawnParticle("niebla", a.x + (Math.random() - 0.5) * 16, a.y - 6, a.niebla ?? "#b06cff");
      if (dist < TOUCH && !this.paused) {
        this.events.encounter?.(a);
      }
      return;
    }
    if (a.state === "search") {
      // Va a la última posición conocida y mira alrededor; no sabe dónde estás.
      const goal = a.sense?.ultima;
      const reachedSearch = goal ? this.walkTo(a, goal, ENEMY_WANDER * 1.5, dt) : true;
      if (!reachedSearch && (a.stuck ?? 0) < 1250) return;
      if (!reachedSearch) {
        // Si la última posición quedó detrás de un muro, regresa a patrullar:
        // no insiste indefinidamente contra el obstáculo.
        a.route = undefined;
        a.routeGoal = undefined;
        a.stuck = 0;
        a.state = "return";
        a.sense = { estado: "regreso", ultima: null, desde: this.time };
        return;
      }
      a.moving = false;
      a.running = false;
      if (Math.random() < dt / 600) a.dir = Math.floor(Math.random() * 4) as Actor["dir"];
      if (dist < TOUCH && !this.paused && !grace && !playerSafe) this.events.encounter?.(a);
      return;
    }
    if (a.state === "return") {
      const reachedHome = this.walkTo(a, spawn, ENEMY_WANDER * 1.6, dt);
      if (reachedHome || fromHome < spawn.r * 0.6 || (a.stuck ?? 0) > 1800) {
        // Si el regreso no es alcanzable, abandona ese intento y patrulla desde donde está.
        a.route = undefined;
        a.routeGoal = undefined;
        a.stuck = 0;
        a.target = null;
        a.state = "wander";
        a.sense = { estado: "patrulla", ultima: null, desde: this.time };
        a.idleUntil = this.time + 500;
      }
      return;
    }
    // Deambular.
    if (!a.target || this.time < (a.idleUntil ?? 0)) {
      if (this.time >= (a.idleUntil ?? 0)) a.target = this.randomPointIn(spawn);
      else { a.moving = false; return; }
    }
    const arrived = this.walkTo(a, a.target!, ENEMY_WANDER, dt);
    if (arrived || (a.stuck ?? 0) > 1400) {
      // Cancela la patrulla bloqueada y escoge otro destino desde la posición actual.
      a.target = null;
      a.route = undefined;
      a.routeGoal = undefined;
      a.stuck = 0;
      a.idleUntil = this.time + 900 + Math.random() * 2600;
    }
  }

  private updateInteract() {
    // Durante el corazón no mostramos "Acariciar" de nuevo ni aceptamos otra E.
    // Al cumplirse el mismo tiempo de la animación, este método vuelve a calcular
    // el objetivo cercano y el aviso reaparece de forma natural.
    if (this.time < this.petPromptHiddenUntil) {
      this.nearest = null;
      this.interactQueued = false;
      return;
    }
    if (this.waypoint && Math.hypot(this.waypoint.x - this.player.x, this.waypoint.y - this.player.y) < 40) this.waypoint = null;
    const p = this.player;
    let best: Interactable | null = null;
    let bestD = Infinity;

    for (const a of this.actors.values()) {
      if (a.kind !== "npc" || a.hidden) continue;
      const d = Math.hypot(a.x - p.x, a.y - p.y);
      if (d < (a.boat ? 78 : 44) && d < bestD) {
        best = { type: "npc", actor: a, label: `Hablar con ${a.nombre}` };
        bestD = d;
      }
    }

    // Los lugares compiten por distancia con NPC y animales.
    for (const poi of this.map.pois) {
      if (poi.kind === "cofre" && this.opened.has(poi.id)) continue;
      const d = Math.hypot(poi.x - p.x, poi.y - p.y);
      if (d < poi.r && d < bestD) {
        const label = poi.kind === "casa" ? `Entrar: ${poi.label}`
          : poi.kind === "fogata" ? `Descansar: ${poi.label}`
          : poi.kind === "letrero" ? "Leer letrero"
          : poi.kind === "cofre" ? "Abrir cofre"
          : poi.kind === "cueva" || poi.kind === "templo" || poi.kind === "fortaleza" || poi.kind === "torre" ? `Entrar: ${poi.label}`
          : poi.label;
        best = { type: "poi", poi, label };
        bestD = d;
      }
    }

    // Acariciar sigue disponible aunque haya un NPC cerca, siempre que el
    // animal sea el objetivo más próximo.
    const pet = this.fauna?.nearestPettable(p.x, p.y, 44) ?? null;
    if (pet) {
      const d = Math.hypot(pet.x - p.x, pet.y - p.y);
      if (d < bestD) {
        const name = pet.species === "dog" ? "Perro"
          : pet.species === "cat" ? "Gato"
          : pet.species === "horse" ? "Caballo"
          : pet.species === "cow" ? "Vaca" : "Cerdo";
        best = { type: "animal", animal: pet, label: `Acariciar: ${name}` };
        bestD = d;
      }
    }

    this.nearest = best;
    if (this.interactQueued) {
      this.interactQueued = false;
      if (best?.type === "animal" && this.fauna) {
        this.fauna.pet(best.animal, p, this.time);
        this.petPromptHiddenUntil = this.time + PET_FEEDBACK_MS;
        this.nearest = null;
        return;
      }
      if (best) {
        if (best.type === "npc") this.faceEachOther(p, best.actor);
        this.events.interact?.(best);
      }
    }
  }

  private animate(a: Actor, dt: number) {
    if (a.flashMs) a.flashMs = Math.max(0, a.flashMs - dt);
    if (a.knockX) a.knockX *= 0.82;
    if (a.action) {
      const total = ANIM[a.action.anim].frames.length * ANIM[a.action.anim].ms;
      const el = this.time - a.action.t;
      if (!a.action.hitDone && el > total * 0.55) { a.action.hitDone = true; a.action.hit?.(); }
      if (el > total + 120) { const end = a.action.end; a.action = null; end?.(); }
    }
    const locomotionMode = !a.moving ? "idle" : a.running ? "run" : "walk";
    if (a.locomotionMode !== locomotionMode) {
      // Cada ciclo empieza limpio: el tiempo acumulado en reposo no debe
      // saltarse fotogramas al pasar a caminar o correr.
      a.locomotionMode = locomotionMode;
      a.step = 0;
      a.stepTime = 0;
    }
    a.stepTime += dt;
    // Pasos al ritmo del desplazamiento: ni pies que patinan ni figuras que se deslizan.
    const speed = a.kind === "player" ? (a.running ? RUN_SPEED : PLAYER_SPEED) : a.speedNow ?? NPC_SPEED;
    const ms = locomotionMode === "run"
      ? Math.min(105, Math.max(55, (70 * RUN_SPEED) / Math.max(1, speed)))
      : locomotionMode === "walk"
        ? Math.min(150, Math.max(75, (100 * PLAYER_SPEED) / Math.max(1, speed)))
        : 420;
    while (a.stepTime >= ms) {
      a.stepTime -= ms;
      a.step += 1;
    }
  }

  private updateCamera(dt: number) {
    if (this.cameraLocked) return;
    const target = this.focus ?? { x: this.player.x, y: this.player.y - 16 };
    const k = Math.min(1, dt / (this.focus ? 180 : 110));
    this.camX += (target.x - this.camX) * k;
    this.camY += (target.y - this.camY) * k;
    this.clampCamera();
  }

  private snapCamera() {
    this.camX = this.player.x;
    this.camY = this.player.y - 16;
    this.clampCamera();
  }

  private clampCamera() {
    const W = this.map.w * TILE;
    const H = this.map.h * TILE;
    const hw = this.vw / 2;
    const hh = this.vh / 2;
    this.camX = Math.max(hw, Math.min(W - hw, this.camX));
    this.camY = Math.max(hh, Math.min(H - hh, this.camY));
  }

  // ------------------------------------------------------------ Partículas

  private seedParticles() {
    this.particles = [];
  }

  private spawnParticle(kind: Particle["kind"], x: number, y: number, color: string) {
    if (this.reduced && kind !== "niebla") return;
    if (this.particles.length > 420) return;
    const r = Math.random;
    const base: Particle = { kind, x, y, vx: 0, vy: 0, life: 0, max: 1000, color, size: 1, seed: r() * 1000 };
    switch (kind) {
      case "mariposa": Object.assign(base, { vx: (r() - 0.5) * 30, vy: (r() - 0.5) * 20, max: 7000 + r() * 5000, size: 2 }); break;
      case "luciernaga": Object.assign(base, { vx: (r() - 0.5) * 10, vy: (r() - 0.5) * 10, max: 5000 + r() * 4000, size: 1 }); break;
      case "hoja": Object.assign(base, { vx: 10 + r() * 14, vy: 14 + r() * 10, max: 5000, size: 2 }); break;
      case "niebla": Object.assign(base, { vx: (r() - 0.5) * 8, vy: -4 - r() * 6, max: 1800 + r() * 1400, size: 3 + r() * 4 }); break;
      case "humo": Object.assign(base, { vx: 4 + r() * 4, vy: -12 - r() * 6, max: 2600 + r() * 1000, size: 2 + r() * 2 }); break;
      case "lluvia": Object.assign(base, { vx: -40, vy: 260 + r() * 80, max: 900, size: 1 }); break;
      case "salpica": Object.assign(base, { vx: 0, vy: 0, max: 260, size: 1 }); break;
      case "chispa": Object.assign(base, { vx: (r() - 0.5) * 16, vy: -8 - r() * 10, max: 360, size: 1 }); break;
      case "brillo": Object.assign(base, { vx: 0, vy: 0, max: 900 + r() * 600, size: 1 }); break;
      case "brasa": Object.assign(base, { vx: (r() - 0.5) * 10, vy: -14 - r() * 18, max: 2200 + r() * 1800, size: 1 }); break;
      case "pajaro": Object.assign(base, { vx: 46 + r() * 20, vy: -6 + r() * 4, max: 26_000, size: 1 }); break;
    }
    this.particles.push(base);
  }

  private updateParticles(dt: number) {
    const s = dt / 1000;
    const left = this.camX - this.vw / 2;
    const top = this.camY - this.vh / 2;
    const night = this.isNight();
    const zone = this.zoneId;

    // Ambiente según la hora y la zona.
    const chance = (perSecond: number) => Math.random() < perSecond * s;
    const rx = () => left + Math.random() * this.vw;
    const ry = () => top + Math.random() * this.vh;
    if (this.infernal) {
      this.rain = 0;
      if (!this.reduced && chance(9)) this.spawnParticle("brasa", rx(), ry() + 40, ["#ff9a3a", "#ffd27a", "#ff4a1a"][Math.floor(Math.random() * 3)]);
      if (!this.reduced && chance(1.5)) this.spawnParticle("humo", rx(), ry(), "#2a1418");
      // Géiseres: a veces la lava escupe un chorro de brasas.
      if (!this.reduced && chance(1.2)) {
        const gx = rx();
        const gy = ry();
        const g = this.map.ground[Math.floor(gy / TILE) * this.map.w + Math.floor(gx / TILE)];
        if (g === T.WATER || g === T.DEEP) {
          for (let i = 0; i < 14; i++) {
            this.spawnParticle("brasa", gx + (Math.random() - 0.5) * 8, gy, i % 3 ? "#ffb03a" : "#fff2b0");
            const p = this.particles[this.particles.length - 1];
            if (p && p.kind === "brasa") { p.vy = -50 - Math.random() * 60; p.vx = (Math.random() - 0.5) * 30; p.max = 900 + Math.random() * 500; }
          }
        }
      }
    } else if (!this.reduced) {
      if (!night && this.rain < 0.3 && (zone === "pradera" || zone === "aldea" || zone === "laguna") && chance(0.5)) this.spawnParticle("mariposa", rx(), ry(), ["#ffe27a", "#ff9ad5", "#9ad7ff", "#ffffff"][Math.floor(Math.random() * 4)]);
      if (night && chance(2.2)) this.spawnParticle("luciernaga", rx(), ry(), "#d8ff7a");
      if ((zone === "bosque" || zone === "cueva") && chance(1.2)) this.spawnParticle("hoja", rx() - 40, top - 4, ["#5aa845", "#a6bd4a", "#c9a24a"][Math.floor(Math.random() * 3)]);
      if ((zone === "bosque" || zone === "templo") && chance(3)) this.spawnParticle("niebla", rx(), ry(), zone === "templo" ? "#ffb43d" : "#9b7cff");
      if (!night && chance(0.04)) {
        const y0 = ry();
        for (let i = 0; i < 5; i++) this.spawnParticle("pajaro", left - 20 - i * 8, y0 + (i % 2) * 6, "#1a1a1a");
      }
      if (this.rain > 0.05) {
        const n = Math.floor(this.rain * 90 * s * 6);
        for (let i = 0; i < n; i++) this.spawnParticle("lluvia", rx() + 30, top - 10, "#a9d4ff");
      }
      // Brillos en el agua.
      if (chance(6)) {
        const x = rx();
        const y = ry();
        const t = terrainAt(this.map, x, y);
        if (t === T.WATER || t === T.DEEP) this.spawnParticle("brillo", x, y, "#e6f8ff");
      }
      // Humo de las fogatas y chispas.
      for (const o of this.map.objects) {
        if (o.kind !== "fogata") continue;
        if (Math.abs(o.x - this.camX) > this.vw || Math.abs(o.y - this.camY) > this.vh) continue;
        if (chance(2.2)) this.spawnParticle("humo", o.x + (Math.random() - 0.5) * 6, o.y - 22, "#6b6b6b");
        if (chance(3)) this.spawnParticle("chispa", o.x + (Math.random() - 0.5) * 8, o.y - 14, "#ffc040");
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.kind === "mariposa") {
        p.vx += Math.sin((this.time + p.seed * 100) / 300) * 2;
        p.vy = Math.sin((this.time + p.seed * 50) / 180) * 22;
      } else if (p.kind === "luciernaga") {
        p.vx = Math.sin((this.time + p.seed * 70) / 900) * 10;
        p.vy = Math.cos((this.time + p.seed * 40) / 1100) * 8;
      } else if (p.kind === "hoja") {
        p.vx = 10 + Math.sin((this.time + p.seed * 30) / 400) * 18;
      }
      p.x += p.vx * s;
      p.y += p.vy * s;
      if (p.kind === "lluvia" && p.life > 500 + p.seed % 300) {
        this.spawnParticle("salpica", p.x, p.y, "#cfeaff");
        p.life = p.max;
      }
      if (p.life >= p.max) this.particles.splice(i, 1);
    }
  }

  // ------------------------------------------------------------ Dibujo

  private draw() {
    const v = this.view.g;
    const left = Math.round(this.camX - this.vw / 2);
    const top = Math.round(this.camY - this.vh / 2);
    v.setTransform(1, 0, 0, 1, 0, 0);
    v.fillStyle = "#0b1a0c";
    v.fillRect(0, 0, this.vw, this.vh);
    v.drawImage(
      this.ground,
      left * GROUND_SCALE,
      top * GROUND_SCALE,
      this.vw * GROUND_SCALE,
      this.vh * GROUND_SCALE,
      0, 0, this.vw, this.vh,
    );
    v.translate(-left, -top);

    this.drawWater(v, left, top);

    // Todo lo que tiene altura se ordena por su base (y).
    type Item = { y: number; draw: () => void };
    const items: Item[] = [];
    const frame = Math.floor(this.time / 140);
    const p = this.player;
    for (const o of this.map.objects) {
      if (o.x < left - 140 || o.x > left + this.vw + 140 || o.y < top - 20 || o.y > top + this.vh + 220) continue;
      const variety = Math.floor(hash2(o.x, o.y, 5) * 3);
      const sprite = this.art.get(o.kind, o.v, o.kind === "arbol" ? variety : frame, (o.kind === "deco" || o.kind === "barco") ? o.ref : o.kind === "cofre" && this.opened.has(o.ref ?? o.id) ? "abierto" : undefined);
      if (!sprite) continue;
      const tall = o.kind === "arbol" || o.kind === "palma" || o.kind === "casa" || o.kind === "templo" || o.kind === "edificio" || (o.kind === "deco" && sprite.canvas.height > 70);
      // Si el jugador queda detrás, la copa o el techo se vuelven transparentes.
      const behind = tall && p.y < o.y - 4 && p.y > o.y - sprite.canvas.height + 20 && Math.abs(p.x - o.x) < sprite.canvas.width / 2 - 6;
      const sway = o.kind === "arbol" || o.kind === "palma" || o.kind === "junco" || o.kind === "cultivo";
      const isBoat = o.kind === "barco";
      const bob = isBoat && !this.reduced ? Math.sin(this.time / 820 + o.x * 0.017) * 1.2 : 0;
      items.push({
        y: isBoat ? o.y - sprite.canvas.height * 0.82 : o.y,
        draw: () => {
          if (isBoat) {
            v.save(); v.strokeStyle = "rgba(210,238,244,0.26)"; v.lineWidth = 1;
            const pulse = 1 + Math.sin(this.time / 760 + o.x * 0.03) * 0.08;
            v.beginPath(); v.ellipse(o.x, o.y - 5, sprite.canvas.width * 0.31 * pulse, Math.max(3, sprite.canvas.height * 0.075), 0, 0, Math.PI * 2); v.stroke(); v.restore();
          } else if (o.kind !== "junco" && o.kind !== "hongos" && o.kind !== "cultivo" && (o.kind !== "deco" || decoPie(o.ref ?? ""))) {
            const sh = this.art.shadow(Math.min(sprite.canvas.width * 0.8, 120));
            v.drawImage(sh, Math.round(o.x - sh.width / 2), Math.round(o.y - sh.height / 2 - 1));
          }
          const wob = sway && !this.reduced ? Math.round(Math.sin(this.time / 900 + o.x * 0.05) * (this.rain > 0.4 ? 1.5 : 0.6)) : 0;
          drawSprite(v, sprite, o.x + wob, o.y + bob, behind ? 0.45 : 1);
          if (isBoat && o.ref === "steamboat" && !this.reduced) {
            const phase = (this.time / 1050 + o.x * 0.01) % 1;
            v.save(); v.globalAlpha = 0.16 * (1 - phase); v.fillStyle = "#e7edf0"; v.beginPath();
            v.arc(o.x + 10 + phase * 5, o.y - 101 - phase * 15, 3 + phase * 3, 0, Math.PI * 2);
            v.arc(o.x + 15 + phase * 4, o.y - 112 - phase * 17, 2 + phase * 2, 0, Math.PI * 2);
            v.fill(); v.restore();
          }
        },
      });
    }

    const drawChar = (a: Actor) => {
      if (!a.sprites || a.hidden || a.state === "dead") return;
      let anim: GameAnim = a.moving ? (a.running ? "run" : "walk") : "idle";
      let step = a.step;
      if (a.action && a.sprites.layers[a.action.anim]) {
        anim = a.action.anim;
        step = Math.min(ANIM[anim].frames.length - 1, Math.floor((this.time - a.action.t) / ANIM[anim].ms));
      } else if (a.duel && !a.moving && a.sprites.layers.combat_idle) anim = "combat_idle";
      const spec = ANIM[anim];
      if (spec.loop) step = step % spec.frames.length;
      const sh = this.art.shadow(26);
      v.drawImage(sh, Math.round(a.x - sh.width / 2), Math.round(a.y - sh.height / 2));
      if (a.kind === "enemy") {
        // Aura de niebla.
        const pulse = 0.35 + Math.sin(this.time / 260 + a.x) * 0.12;
        v.globalAlpha = pulse;
        v.fillStyle = a.niebla ?? "#b06cff";
        v.beginPath();
        v.ellipse(a.x, a.y, a.elite ? 20 : 15, a.elite ? 7 : 5, 0, 0, Math.PI * 2);
        v.fill();
        v.globalAlpha = 1;
      }
      const kx = Math.round(a.knockX ?? 0);
      drawActor(v, a.sprites, anim, step, anim === "hurt" ? 2 : a.dir, Math.round(a.x - 32) + kx, Math.round(a.y - 60), 1);
      if ((a.flashMs ?? 0) > 0) {
        v.globalAlpha = Math.min(1, (a.flashMs ?? 0) / 120);
        v.globalCompositeOperation = "lighter";
        drawActor(v, a.sprites, anim, step, anim === "hurt" ? 2 : a.dir, Math.round(a.x - 32) + kx, Math.round(a.y - 60), 1);
        v.globalCompositeOperation = "source-over";
        v.globalAlpha = 1;
      }
      if (a.kind === "enemy" && a.state === "chase") {
        v.globalAlpha = 0.18 + Math.sin(this.time / 90) * 0.08;
        v.globalCompositeOperation = "lighter";
        drawActor(v, a.sprites, anim, step, a.dir, Math.round(a.x - 32), Math.round(a.y - 60), 1);
        v.globalCompositeOperation = "source-over";
        v.globalAlpha = 1;
      }
    };
    items.push({ y: p.y, draw: () => drawChar(p) });
    for (const a of this.actors.values()) {
      if (a.x < left - 40 || a.x > left + this.vw + 40 || a.y < top - 10 || a.y > top + this.vh + 70) continue;
      items.push({ y: a.y, draw: () => drawChar(a) });
    }
    for (const f of this.fortalezas) {
      if (f.x < left - 40 || f.x > left + this.vw + 40 || f.y < top - 10 || f.y > top + this.vh + 60) continue;
      items.push({ y: f.y, draw: () => {
        const x = Math.round(f.x);
        const y = Math.round(f.y);
        v.fillStyle = "#3b2414";
        v.fillRect(x, y - 34, 2, 34);
        for (let i = 0; i < 14; i++) {
          v.fillStyle = f.color;
          v.fillRect(x + 2 + i, y - 33 + Math.round(Math.sin((this.time / 140 + i) / 2.2)), 1, 16);
        }
        v.fillStyle = "#ffd76a";
        v.fillRect(x + 7, y - 27, 3, 3);
        v.font = "7px monospace";
        v.textAlign = "center";
        v.lineWidth = 2;
        v.strokeStyle = "#000";
        v.fillStyle = "#ffe9a8";
        v.strokeText(`[${f.etiqueta}] ${f.nombre}`, x + 8, y - 38);
        v.fillText(`[${f.etiqueta}] ${f.nombre}`, x + 8, y - 38);
      } });
    }
    for (const r of this.remotes.values()) {
      if (!r.sprites || r.x < left - 40 || r.x > left + this.vw + 40 || r.y < top - 10 || r.y > top + this.vh + 70) continue;
      items.push({ y: r.y, draw: () => {
        const anim: GameAnim = r.moving ? (r.running && r.sprites!.layers.run?.length ? "run" : "walk") : "idle";
        drawActor(v, r.sprites!, anim, r.step, r.dir, Math.round(r.x - 32), Math.round(r.y - 60), 1);
        v.font = "7px monospace";
        v.textAlign = "center";
        v.lineWidth = 2;
        v.strokeStyle = "#000";
        v.fillStyle = r.color;
        v.strokeText(r.nombre, Math.round(r.x), Math.round(r.y - 52));
        v.fillText(r.nombre, Math.round(r.x), Math.round(r.y - 52));
      } });
    }
    if (this.vecinos) {
      for (const ve of this.vecinos.list) {
        if (ve.hidden || ve.x < left - 60 || ve.x > left + this.vw + 60 || ve.y < top - 20 || ve.y > top + this.vh + 90) continue;
        items.push({ y: ve.y, draw: () => this.vecinos!.draw(v, ve) });
      }
    }
    if (this.fauna) {
      for (const an of this.fauna.animals) {
        if (an.x < left - 60 || an.x > left + this.vw + 60 || an.y < top - 10 || an.y > top + this.vh + 80) continue;
        items.push({ y: an.y, draw: () => this.fauna!.draw(v, an) });
      }
    }
    items.sort((a, b) => a.y - b.y);
    for (const it of items) it.draw();
    if (this.waypoint) this.drawBeacon(v, this.waypoint.x, this.waypoint.y, 1);

    this.drawParticles(v, false);
    this.drawCloudShadows(v, left, top);
    this.drawNiebla(v, left, top);
    v.setTransform(1, 0, 0, 1, 0, 0);
    this.drawLighting(left, top);
    v.translate(-left, -top);
    this.drawPortals(v, left, top);
    this.drawParticles(v, true);
    v.setTransform(1, 0, 0, 1, 0, 0);

    // Escala entera a la pantalla.
    const g = this.g;
    g.imageSmoothingEnabled = false;
    const Z = this.Z;
    const offX = -((this.camX - this.vw / 2) - left) * Z;
    const offY = -((this.camY - this.vh / 2) - top) * Z;
    g.drawImage(this.view.canvas, 0, 0, this.vw, this.vh, Math.round(offX), Math.round(offY), this.vw * Z, this.vh * Z);

    this.drawOverlay(left, top);
  }

  private nieblaPat = new Map<string, CanvasPattern>();
  /** Niebla de Pipoya: se desliza despacio y se desvanece hacia el borde de la región. */
  private drawNiebla(v: CanvasRenderingContext2D, left: number, top: number) {
    if (!this.niebla.size) return;
    const cx = left + this.vw / 2, cy = top + this.vh / 2;
    for (const z of this.map.zones) {
      const img = this.niebla.get(z.id);
      if (!img) continue;
      const d = Math.hypot(cx - z.x, cy - z.y);
      const k = Math.max(0, 1 - d / (z.r * 1.15));
      if (k <= 0) continue;
      let pat = this.nieblaPat.get(z.id);
      if (!pat) { pat = v.createPattern(img, "repeat") ?? undefined; if (pat) this.nieblaPat.set(z.id, pat); }
      if (!pat) continue;
      const drift = (this.time / 120) % img.width;
      v.save();
      v.globalAlpha = (this.isNight() ? 0.6 : 0.45) * Math.min(1, k * 1.6);
      v.translate(-drift, -drift * 0.35);
      v.fillStyle = pat;
      v.fillRect(left + drift - 2, top + drift * 0.35 - 2, this.vw + 4, this.vh + 4);
      v.restore();
    }
  }

  setWaypoint(p: { x: number; y: number } | null) {
    this.waypoint = p;
  }

  /** Haz de luz con bandera en el destino marcado. */
  private drawBeacon(v: CanvasRenderingContext2D, x: number, y: number, k: number) {
    const t = this.time / 1000;
    const h = 120 * k;
    const grad = v.createLinearGradient(0, y - h, 0, y);
    grad.addColorStop(0, "rgba(122,215,255,0)");
    grad.addColorStop(1, "rgba(122,215,255,0.45)");
    v.fillStyle = grad;
    v.fillRect(Math.round(x - 5 * k), Math.round(y - h), Math.round(10 * k), Math.round(h));
    v.strokeStyle = "rgba(122,215,255,0.8)";
    v.lineWidth = Math.max(1, k);
    v.beginPath();
    v.ellipse(x, y, (10 + Math.sin(t * 3) * 3) * k, (4 + Math.sin(t * 3) * 1.2) * k, 0, 0, Math.PI * 2);
    v.stroke();
    v.fillStyle = "#3a2410";
    v.fillRect(Math.round(x), Math.round(y - 22 * k), Math.max(1, Math.round(1.5 * k)), Math.round(22 * k));
    v.fillStyle = "#7ad7ff";
    const wave = Math.sin(t * 6) * 1.5 * k;
    v.beginPath();
    v.moveTo(x + 1.5 * k, y - 22 * k);
    v.lineTo(x + 13 * k, y - 18 * k + wave);
    v.lineTo(x + 1.5 * k, y - 13 * k);
    v.closePath();
    v.fill();
  }

  /**
   * Mapa interactivo: dibuja el mundo vivo con cualquier zoom, centrado en
   * (cx, cy). De lejos se ve el mapa en miniatura con lugares y nombres; de
   * cerca, el mismo arte del juego con las criaturas caminando.
   */
  renderMap(c: HTMLCanvasElement, cx: number, cy: number, scale: number, mini: HTMLCanvasElement) {
    const g = c.getContext("2d");
    if (!g) return;
    const W = c.width;
    const H = c.height;
    const left = cx - W / 2 / scale;
    const top = cy - H / 2 / scale;
    const vw = W / scale;
    const vh = H / scale;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.imageSmoothingEnabled = false;
    g.fillStyle = "#06120a";
    g.fillRect(0, 0, W, H);
    g.setTransform(scale, 0, 0, scale, -left * scale, -top * scale);
    const close = scale >= 0.45;
    if (scale >= 0.16) {
      const sx = Math.max(0, left * GROUND_SCALE);
      const sy = Math.max(0, top * GROUND_SCALE);
      const sw = Math.min(this.ground.width - sx, (vw + 2) * GROUND_SCALE);
      const sh = Math.min(this.ground.height - sy, (vh + 2) * GROUND_SCALE);
      if (sw > 0 && sh > 0) {
        g.drawImage(
          this.ground,
          sx, sy, sw, sh,
          sx / GROUND_SCALE, sy / GROUND_SCALE,
          sw / GROUND_SCALE, sh / GROUND_SCALE,
        );
      }
    } else {
      g.drawImage(mini, 0, 0, this.map.w * TILE, this.map.h * TILE);
    }
    const inView = (x: number, y: number, pad: number) => x > left - pad && x < left + vw + pad && y > top - pad && y < top + vh + pad * 2;
    const frame = Math.floor(this.time / 140);
    type Item = { y: number; draw: () => void };
    const items: Item[] = [];
    if (close) {
      for (const o of this.map.objects) {
        if (!inView(o.x, o.y, 140)) continue;
        const variety = Math.floor(hash2(o.x, o.y, 5) * 3);
        const sprite = this.art.get(o.kind, o.v, o.kind === "arbol" ? variety : frame, (o.kind === "deco" || o.kind === "barco") ? o.ref : o.kind === "cofre" && this.opened.has(o.ref ?? o.id) ? "abierto" : undefined);
        if (sprite) items.push({ y: o.kind === "barco" ? o.y - sprite.canvas.height * 0.82 : o.y, draw: () => drawSprite(g, sprite, o.x, o.y) });
      }
    } else if (scale >= 0.16) {
      // Copas de árboles como manchas, para que el bosque se lea.
      for (const o of this.map.objects) {
        if ((o.kind !== "arbol" && o.kind !== "palma") || !inView(o.x, o.y, 40)) continue;
        g.fillStyle = o.v === 3 ? "#2a3048" : o.v === 1 || o.v === 2 ? "#163a20" : "#235a26";
        g.beginPath();
        g.arc(o.x, o.y - 30, 22, 0, Math.PI * 2);
        g.fill();
      }
    }
    const actors = [this.player, ...this.actors.values()];
    for (const a of actors) {
      if (a.hidden || a.state === "dead" || !inView(a.x, a.y, 60)) continue;
      if (close && a.sprites) {
        items.push({ y: a.y, draw: () => {
          const anim: GameAnim = a.moving ? (a.running ? "run" : "walk") : "idle";
          if (a.kind === "enemy") {
            g.globalAlpha = 0.45;
            g.fillStyle = a.niebla ?? "#b06cff";
            g.beginPath();
            g.ellipse(a.x, a.y, 15, 5, 0, 0, Math.PI * 2);
            g.fill();
            g.globalAlpha = 1;
          }
          drawActor(g, a.sprites!, anim, a.step % ANIM[anim].frames.length, a.dir, Math.round(a.x - 32), Math.round(a.y - 60), 1);
        } });
      }
    }
    items.sort((p, q) => p.y - q.y);
    for (const it of items) it.draw();

    // A pantalla (sin escala): íconos, nombres, jugador y destino.
    g.setTransform(1, 0, 0, 1, 0, 0);
    const SX = (x: number) => (x - left) * scale;
    const SY = (y: number) => (y - top) * scale;
    g.textAlign = "center";
    g.textBaseline = "middle";
    if (!close) {
      for (const a of this.actors.values()) {
        if (a.hidden || a.state === "dead" || !inView(a.x, a.y, 20)) continue;
        const x = SX(a.x);
        const y = SY(a.y);
        if (a.kind === "enemy") {
          g.fillStyle = "#120a10";
          g.fillRect(Math.round(x) - 3, Math.round(y) - 3, 6, 6);
          g.fillStyle = a.elite ? "#ff5c8a" : a.niebla ?? "#b06cff";
          g.fillRect(Math.round(x) - 2, Math.round(y) - 2, 4, 4);
        } else {
          g.fillStyle = "#120a10";
          g.beginPath(); g.arc(x, y, 5, 0, Math.PI * 2); g.fill();
          g.fillStyle = a.marker ? "#ffd54a" : "#f1e8d2";
          g.beginPath(); g.arc(x, y, 3.5, 0, Math.PI * 2); g.fill();
        }
      }
      const pin = (x: number, y: number, fill: string, glyph: string) => {
        g.fillStyle = "#120a10";
        g.beginPath(); g.arc(x, y, 9, 0, Math.PI * 2); g.fill();
        g.fillStyle = fill;
        g.beginPath(); g.arc(x, y, 7, 0, Math.PI * 2); g.fill();
        g.fillStyle = "#120a10";
        g.font = `9px ${this.font}`;
        g.fillText(glyph, x, y + 1);
      };
      for (const p of this.map.pois) {
        const x = SX(p.x);
        const y = SY(p.y - 20);
        if (p.kind === "casa") { if (scale > 0.3) pin(x, y, "#e8c55a", "⌂"); }
        else if (p.kind === "templo") pin(x, y, "#f2c14e", "▲");
        else if (p.kind === "cueva") pin(x, y, "#a89c90", "☠");
        else if (p.kind === "fogata") pin(x, y, "#ff9a3a", "♨");
        else if (p.kind === "cofre" && !this.opened.has(p.id)) pin(x, y, "#c88a4a", "▣");
        else if (p.kind === "portal") pin(x, y, "#7ad7ff", "◎");
        else if (p.kind === "fortaleza") pin(x, y, "#ff6a3a", "⚔");
        else if (p.kind === "torre") pin(x, y, "#8aa4f0", "★");
      }
      g.font = `${Math.max(11, Math.min(15, scale * 40))}px ${this.font}`;
      for (const z of this.map.zones) {
        if (z.id === "rio") continue;
        const x = SX(z.x);
        const y = SY(z.y) + (z.id === "aldea" ? 120 * scale : z.id === "pradera" ? -60 * scale : 0);
        g.lineWidth = 4;
        g.strokeStyle = "#120a10";
        g.strokeText(z.nombre, x, y);
        g.fillStyle = "#fff3cf";
        g.fillText(z.nombre, x, y);
      }
    }
    if (this.objective && !this.waypoint) {
      const x = SX(this.objective.x);
      const y = SY(this.objective.y) - 18 + Math.sin(this.time / 220) * 3;
      g.fillStyle = "#ffd54a"; g.strokeStyle = "#120a10"; g.lineWidth = 2;
      g.beginPath(); g.moveTo(x, y + 12); g.lineTo(x - 9, y - 4); g.lineTo(x + 9, y - 4); g.closePath(); g.fill(); g.stroke();
    }
    if (this.waypoint) {
      g.save();
      g.setTransform(scale, 0, 0, scale, -left * scale, -top * scale);
      this.drawBeacon(g, this.waypoint.x, this.waypoint.y, Math.max(1, 1.6 / scale));
      g.restore();
    }
    // Tú: flecha dorada que mira hacia donde caminas, con un anillo que late.
    const px = SX(this.player.x);
    const py = SY(this.player.y) - (close ? 76 * scale : 0);
    const ang = [-Math.PI / 2, Math.PI, Math.PI / 2, 0][this.player.dir];
    const pulse = 14 + Math.sin(this.time / 180) * 4;
    g.strokeStyle = "rgba(255,213,74,0.7)";
    g.lineWidth = 2;
    g.beginPath(); g.arc(px, py, pulse, 0, Math.PI * 2); g.stroke();
    g.save();
    g.translate(px, py);
    g.rotate(ang);
    g.fillStyle = "#120a10";
    g.beginPath(); g.moveTo(14, 0); g.lineTo(-9, -11); g.lineTo(-4, 0); g.lineTo(-9, 11); g.closePath(); g.fill();
    g.fillStyle = "#ffd54a";
    g.beginPath(); g.moveTo(10, 0); g.lineTo(-6, -7); g.lineTo(-2, 0); g.lineTo(-6, 7); g.closePath(); g.fill();
    g.fillStyle = "#fff4b0";
    g.beginPath(); g.moveTo(10, 0); g.lineTo(-6, -7); g.lineTo(-2, 0); g.closePath(); g.fill();
    g.restore();
  }

  /** Nombre del lugar o la zona bajo un punto del mapa. */
  placeAt(x: number, y: number): string | null {
    let best: { d: number; label: string } | null = null;
    for (const p of this.map.pois) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < 70 && (!best || d < best.d)) best = { d, label: p.kind === "letrero" ? "Letrero" : p.kind === "cofre" ? (this.opened.has(p.id) ? "Cofre abierto" : "Cofre sin abrir") : p.label };
    }
    if (best) return best.label;
    return zoneAt(this.map, x, y)?.nombre ?? null;
  }

  /** El portal: un remolino vivo de luz dentro del arco de piedra. */
  private drawPortals(v: CanvasRenderingContext2D, left: number, top: number) {
    const t = this.time / 1000;
    for (const o of this.map.objects) {
      if (o.kind !== "portal") continue;
      if (o.x < left - 80 || o.x > left + this.vw + 80 || o.y < top - 120 || o.y > top + this.vh + 80) continue;
      const cx = o.x;
      const cy = o.y - 36;
      const [c1, c2, c3] = this.infernal ? ["#ff3a1a", "#ffb03a", "#3a0008"] : ["#8a4dff", "#7ad7ff", "#0a0628"];
      v.save();
      // Núcleo oscuro con borde que respira.
      v.beginPath();
      v.ellipse(cx, cy, 21, 26, 0, 0, Math.PI * 2);
      v.clip();
      const core = v.createRadialGradient(cx, cy, 2, cx, cy, 28);
      core.addColorStop(0, "#ffffff");
      core.addColorStop(0.12, c2);
      core.addColorStop(0.45, c1);
      core.addColorStop(1, c3);
      v.globalAlpha = 0.85 + Math.sin(t * 2) * 0.1;
      v.fillStyle = core;
      v.fillRect(cx - 24, cy - 30, 48, 60);
      // Brazos del remolino.
      v.globalCompositeOperation = "lighter";
      for (let arm = 0; arm < 3; arm++) {
        for (let k = 0; k < 26; k++) {
          const r = k * 1.0;
          const a = t * 2.4 + arm * ((Math.PI * 2) / 3) + k * 0.32;
          v.globalAlpha = (1 - k / 26) * 0.9;
          v.fillStyle = k % 3 ? c2 : "#ffffff";
          v.fillRect(Math.round(cx + Math.cos(a) * r * 0.85), Math.round(cy + Math.sin(a) * r * 1.05), k < 8 ? 2 : 1, k < 8 ? 2 : 1);
        }
      }
      v.restore();
      // Runas que giran alrededor del arco.
      v.save();
      v.globalCompositeOperation = "lighter";
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + t * 0.6;
        const pulse = 0.5 + 0.5 * Math.sin(t * 3 + i);
        v.globalAlpha = 0.4 + pulse * 0.6;
        v.fillStyle = i % 2 ? c2 : c1;
        v.fillRect(Math.round(cx + Math.cos(a) * 27), Math.round(cy + Math.sin(a) * 32), 2, 2);
      }
      // Halo en el piso.
      const halo = v.createRadialGradient(cx, o.y, 0, cx, o.y, 40);
      halo.addColorStop(0, c1);
      halo.addColorStop(1, "rgba(0,0,0,0)");
      v.globalAlpha = 0.35 + Math.sin(t * 2) * 0.1;
      v.fillStyle = halo;
      v.fillRect(cx - 40, o.y - 14, 80, 28);
      v.restore();
      // Chispas que el remolino escupe.
      if (!this.reduced && Math.random() < 0.35) this.spawnParticle("brillo", cx + (Math.random() - 0.5) * 40, cy + (Math.random() - 0.5) * 50, Math.random() < 0.5 ? c2 : "#ffffff");
    }
  }

  private drawWater(v: CanvasRenderingContext2D, left: number, top: number) {
    // Espuma que respira en la orilla y ondas que se mueven.
    const tx0 = Math.max(0, Math.floor(left / TILE));
    const ty0 = Math.max(0, Math.floor(top / TILE));
    const tx1 = Math.min(this.map.w - 1, Math.ceil((left + this.vw) / TILE));
    const ty1 = Math.min(this.map.h - 1, Math.ceil((top + this.vh) / TILE));
    const t = this.time / 1000;
    for (let ty = ty0; ty <= ty1; ty++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        const g = this.map.ground[ty * this.map.w + tx];
        if (g !== T.WATER && g !== T.DEEP) continue;
        const x0 = tx * TILE;
        const y0 = ty * TILE;
        // Menos trabajo en el océano: una onda profunda, dos en costa;
        // con movimiento reducido solo se pinta una onda estática.
        const waveCount = this.reduced ? 1 : g === T.DEEP ? 1 : g === T.WATER ? 2 : 3;
        for (let k = 0; k < waveCount; k++) {
          const sx = (hash2(tx, ty, k) * TILE + t * (6 + k * 3)) % TILE;
          const sy = Math.floor(hash2(ty, tx, k + 9) * TILE);
          const a = 0.25 + 0.25 * Math.sin(t * 2 + tx + k);
          v.globalAlpha = a;
          v.fillStyle = this.infernal ? "#ffd27a" : "#9fdcf2";
          v.fillRect(x0 + Math.floor(sx), y0 + sy, 4, 1);
        }
        const foam = this.foam[ty * this.map.w + tx];
        if (foam > 0) {
          v.globalAlpha = 0.12 + 0.1 * Math.sin(t * 1.6 + tx * 0.7 + ty);
          v.fillStyle = this.infernal ? "#ff7a2a" : "#e8fbff";
          v.fillRect(x0, y0, TILE, TILE);
        }
      }
    }
    v.globalAlpha = 1;
  }

  private drawCloudShadows(v: CanvasRenderingContext2D, left: number, top: number) {
    if (this.isNight() || this.reduced) return;
    const t = this.time / 1000;
    v.globalAlpha = 0.08 + this.rain * 0.05;
    v.fillStyle = "#06120a";
    for (let i = 0; i < 4; i++) {
      const cx = ((hash2(i, 1, 3) * 3000 + t * 9) % (this.map.w * TILE + 600)) - 300;
      const cy = hash2(i, 2, 3) * this.map.h * TILE;
      if (Math.abs(cx - (left + this.vw / 2)) > this.vw || Math.abs(cy - (top + this.vh / 2)) > this.vh) continue;
      for (let k = 0; k < 5; k++) {
        v.beginPath();
        v.ellipse(cx + k * 34 - 60, cy + Math.sin(k * 1.7) * 14, 60 - Math.abs(k - 2) * 10, 26, 0, 0, Math.PI * 2);
        v.fill();
      }
    }
    v.globalAlpha = 1;
  }

  private drawParticles(v: CanvasRenderingContext2D, glowing: boolean) {
    for (const p of this.particles) {
      const k = p.life / p.max;
      const isGlow = p.kind === "luciernaga" || p.kind === "chispa" || p.kind === "brillo" || p.kind === "texto" || p.kind === "brasa";
      if (isGlow !== glowing) continue;
      switch (p.kind) {
        case "mariposa": {
          const flap = Math.sin(this.time / 60 + p.seed) > 0;
          v.fillStyle = p.color;
          v.fillRect(Math.round(p.x) - (flap ? 2 : 1), Math.round(p.y), flap ? 2 : 1, 2);
          v.fillRect(Math.round(p.x) + 1, Math.round(p.y), flap ? 2 : 1, 2);
          v.fillStyle = "#2a2a2a";
          v.fillRect(Math.round(p.x), Math.round(p.y), 1, 2);
          break;
        }
        case "luciernaga": {
          const a = 0.5 + 0.5 * Math.sin(this.time / 300 + p.seed);
          v.globalAlpha = a * Math.min(1, (1 - k) * 3);
          v.fillStyle = "#f2ff9a";
          v.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
          v.globalAlpha = a * 0.3;
          v.fillRect(Math.round(p.x) - 1, Math.round(p.y) - 1, 3, 3);
          v.globalAlpha = 1;
          break;
        }
        case "hoja":
          v.fillStyle = p.color;
          v.fillRect(Math.round(p.x), Math.round(p.y), 2, 1);
          break;
        case "niebla":
          v.globalAlpha = Math.sin(k * Math.PI) * 0.35;
          v.fillStyle = p.color;
          v.fillRect(Math.round(p.x - p.size), Math.round(p.y - p.size / 2), Math.round(p.size * 2 + k * 6), Math.round(p.size));
          v.globalAlpha = 1;
          break;
        case "humo":
          v.globalAlpha = (1 - k) * 0.4;
          v.fillStyle = p.color;
          v.fillRect(Math.round(p.x), Math.round(p.y), Math.round(p.size + k * 4), Math.round(p.size + k * 4));
          v.globalAlpha = 1;
          break;
        case "lluvia":
          v.globalAlpha = 0.55;
          v.fillStyle = p.color;
          v.fillRect(Math.round(p.x), Math.round(p.y), 1, 4);
          v.globalAlpha = 1;
          break;
        case "salpica":
          v.globalAlpha = 1 - k;
          v.fillStyle = p.color;
          v.fillRect(Math.round(p.x) - 1, Math.round(p.y), 1, 1);
          v.fillRect(Math.round(p.x) + 1, Math.round(p.y), 1, 1);
          v.fillRect(Math.round(p.x), Math.round(p.y) - 1, 1, 1);
          v.globalAlpha = 1;
          break;
        case "texto":
          v.globalAlpha = 1 - k * k;
          v.font = "bold 8px monospace";
          v.textAlign = "center";
          v.fillStyle = "#120a10";
          v.fillText(p.text ?? "", Math.round(p.x) + 1, Math.round(p.y) + 1);
          v.fillStyle = p.color;
          v.fillText(p.text ?? "", Math.round(p.x), Math.round(p.y));
          v.globalAlpha = 1;
          break;
        case "brasa":
          v.globalAlpha = (1 - k) * 0.9;
          v.fillStyle = p.color;
          v.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
          v.globalAlpha = 1;
          break;
        case "chispa":
          v.globalAlpha = 1 - k;
          v.fillStyle = p.color;
          v.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
          v.globalAlpha = 1;
          break;
        case "brillo":
          v.globalAlpha = Math.sin(k * Math.PI) * 0.9;
          v.fillStyle = p.color;
          v.fillRect(Math.round(p.x) - 1, Math.round(p.y), 3, 1);
          v.fillRect(Math.round(p.x), Math.round(p.y) - 1, 1, 3);
          v.globalAlpha = 1;
          break;
        case "pajaro": {
          const up = Math.sin(this.time / 110 + p.seed) > 0;
          v.fillStyle = "#1a1a1a";
          v.fillRect(Math.round(p.x) - 2, Math.round(p.y) - (up ? 1 : 0), 2, 1);
          v.fillRect(Math.round(p.x) + 1, Math.round(p.y) - (up ? 1 : 0), 2, 1);
          v.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
          // Sombra del pájaro en el suelo.
          v.globalAlpha = 0.18;
          v.fillRect(Math.round(p.x) + 20, Math.round(p.y) + 46, 4, 1);
          v.globalAlpha = 1;
          break;
        }
      }
    }
  }

  /** Luz del día: tinte de amanecer y atardecer, noche oscura con luces cálidas. */
  private drawLighting(left: number, top: number) {
    const h = this.clock / 60;
    let dark = 0;
    let tint = "#000000";
    let tintA = 0;
    if (h < 5) dark = 0.62;
    else if (h < 7) { dark = 0.62 * (1 - (h - 5) / 2); tint = "#ff9a4a"; tintA = 0.12 * (1 - Math.abs(h - 6.2)); }
    else if (h < 17.5) dark = 0;
    else if (h < 19.5) { dark = 0.3 * ((h - 17.5) / 2); tint = "#ff6a3a"; tintA = 0.16 * (1 - Math.abs(h - 18.3) / 1.2); }
    else if (h < 21) dark = 0.3 + 0.32 * ((h - 19.5) / 1.5);
    else dark = 0.62;
    dark = Math.min(0.75, dark + this.rain * 0.18);
    if (this.infernal) { dark = 0.42; tint = "#ff2a10"; tintA = 0.1 + Math.sin(this.time / 900) * 0.03; }
    const v = this.view.g;

    if (tintA > 0.01) {
      v.globalAlpha = Math.max(0, tintA);
      v.fillStyle = tint;
      v.fillRect(0, 0, this.vw, this.vh);
      v.globalAlpha = 1;
    }
    if (this.zoneId === "bosque" || this.zoneId === "cueva") dark = Math.max(dark, 0.18);
    if (dark < 0.02) return;

    const L = this.light.g;
    L.globalCompositeOperation = "source-over";
    L.clearRect(0, 0, this.vw, this.vh);
    L.fillStyle = `rgba(10, 14, 40, ${dark})`;
    L.fillRect(0, 0, this.vw, this.vh);
    L.globalCompositeOperation = "destination-out";

    const lights: { x: number; y: number; r: number }[] = [];
    const flick = (seed: number) => 1 + Math.sin(this.time / 90 + seed) * 0.05 + Math.sin(this.time / 37 + seed * 3) * 0.03;
    for (const o of this.map.objects) {
      if (o.x < left - 160 || o.x > left + this.vw + 160 || o.y < top - 160 || o.y > top + this.vh + 160) continue;
      if (this.infernal && (o.kind === "cristal" || o.kind === "farol" || o.kind === "antorcha" || o.kind === "portal")) lights.push({ x: o.x, y: o.y - 12, r: 70 * flick(o.y) });
      if (o.kind === "fogata") lights.push({ x: o.x, y: o.y - 10, r: 96 * flick(o.x) });
      else if (o.kind === "antorcha") lights.push({ x: o.x, y: o.y - 30, r: 60 * flick(o.y) });
      else if (o.kind === "casa" && dark > 0.25) {
        lights.push({ x: o.x - 30, y: o.y - 24, r: 34 });
        lights.push({ x: o.x + 30, y: o.y - 24, r: 34 });
      } else if (o.kind === "portal") lights.push({ x: o.x, y: o.y - 36, r: 50 });
      else if (o.kind === "farol") lights.push({ x: o.x, y: o.y - 38, r: 56 * flick(o.x + 3) });
      else if (o.kind === "torre") lights.push({ x: o.x, y: o.y - 70, r: 60 });
      else if (o.kind === "cristal") lights.push({ x: o.x, y: o.y - 12, r: 30 });
    }
    lights.push({ x: this.player.x, y: this.player.y - 18, r: 64 });
    if (this.infernal) {
      // La lava alumbra.
      for (let ty = Math.max(0, Math.floor(top / TILE) - 1); ty <= Math.min(this.map.h - 1, Math.ceil((top + this.vh) / TILE) + 1); ty += 1) {
        for (let tx = Math.max(0, Math.floor(left / TILE) - 1); tx <= Math.min(this.map.w - 1, Math.ceil((left + this.vw) / TILE) + 1); tx += 1) {
          const g = this.map.ground[ty * this.map.w + tx];
          if ((g === T.WATER || g === T.DEEP) && (tx + ty) % 2 === 0) lights.push({ x: tx * TILE + 16, y: ty * TILE + 16, r: 40 * flick(tx * 7 + ty) });
        }
      }
    }
    for (const p of this.particles) if (p.kind === "luciernaga") lights.push({ x: p.x, y: p.y, r: 9 });

    for (const l of lights) {
      const x = l.x - left;
      const y = l.y - top;
      const grad = L.createRadialGradient(x, y, 0, x, y, l.r);
      grad.addColorStop(0, "rgba(0,0,0,1)");
      grad.addColorStop(0.55, "rgba(0,0,0,0.6)");
      grad.addColorStop(1, "rgba(0,0,0,0)");
      L.fillStyle = grad;
      L.fillRect(x - l.r, y - l.r, l.r * 2, l.r * 2);
    }
    L.globalCompositeOperation = "source-over";
    v.drawImage(this.light.canvas, 0, 0);

    // Brillo cálido del fuego y las ventanas.
    v.globalCompositeOperation = "lighter";
    for (const o of this.map.objects) {
      if (o.x < left - 120 || o.x > left + this.vw + 120 || o.y < top - 120 || o.y > top + this.vh + 120) continue;
      if (o.kind === "fogata" || o.kind === "antorcha") {
        const r = (o.kind === "fogata" ? 54 : 30) * flick(o.x + 1);
        const x = o.x - left;
        const y = o.y - top - (o.kind === "fogata" ? 10 : 30);
        const grad = v.createRadialGradient(x, y, 0, x, y, r);
        grad.addColorStop(0, `rgba(255,150,60,${0.32 * dark + 0.05})`);
        grad.addColorStop(1, "rgba(255,120,40,0)");
        v.fillStyle = grad;
        v.fillRect(x - r, y - r, r * 2, r * 2);
      } else if (o.kind === "casa" && dark > 0.25) {
        const glow = this.art.glow("casa", o.v);
        if (glow) {
          v.globalAlpha = Math.min(1, dark * 1.4);
          drawSprite(v, glow, o.x - left, o.y - top);
          v.globalAlpha = 1;
        }
      }
    }
    v.globalCompositeOperation = "source-over";
  }

  /** Lo que va a resolución de pantalla: nombres, burbujas, avisos, barras de cine. */
  private drawOverlay(left: number, top: number) {
    const g = this.g;
    const Z = this.Z;
    const camL = this.camX - this.vw / 2;
    const camT = this.camY - this.vh / 2;
    const sx = (x: number) => (x - camL) * Z;
    const sy = (y: number) => (y - camT) * Z;
    void left; void top;
    g.textAlign = "center";
    g.textBaseline = "middle";

    // Diálogos de habitantes en el canvas final para conservar nitidez.
    if (this.vecinos) {
      for (const ve of this.vecinos.list) {
        if (ve.hidden || !ve.bubble || ve.bubble.until <= this.time) continue;
        const x = sx(ve.x);
        const y = sy(ve.y - 58);
        if (x < -420 || x > this.canvas.width + 420 || y < -320 || y > this.canvas.height + 80) continue;
        this.drawBubble(x, y, ve.bubble.text, "#e9d9a6");
      }
    }

    // Nivel y nombre de las criaturas cercanas.
    for (const a of this.actors.values()) {
      if (a.hidden || a.state === "dead" || !a.sprites) continue;
      const x = sx(a.x);
      const y = sy(a.y - 62);
      if (x < -50 || y < -50 || x > this.canvas.width + 50 || y > this.canvas.height + 50) continue;
      if (a.kind === "enemy") {
        const near = Math.hypot(a.x - this.player.x, a.y - this.player.y) < 220;
        if (!near && a.state !== "chase" && a.state !== "search") continue;
        const label = `Nv ${a.level}`;
        g.font = `${Math.max(11, Z * 5)}px ${this.font}`;
        const w = g.measureText(label).width + 12;
        g.fillStyle = "rgba(8,10,18,0.82)";
        g.fillRect(x - w / 2, y - 9, w, 18);
        g.fillStyle = a.elite ? "#ff5c8a" : a.state === "chase" ? "#ff9a7a" : "#e6dcff";
        g.fillText(label, x, y + 1);
        if (a.state === "chase" || a.state === "search") {
          // "!" te vio; "?" oyó algo o te perdió de vista y está buscando.
          g.font = `bold ${Z * 9}px ${this.font}`;
          g.fillStyle = a.state === "chase" ? "#ff4a5a" : "#ffd54a";
          g.fillText(a.state === "chase" ? "!" : "?", x, y - 22 + Math.sin(this.time / 90) * 2);
        }
      } else if (a.kind === "npc") {
        if (a.marker) {
          const by = y - 14 + Math.sin(this.time / 220) * 4;
          g.font = `bold ${Z * 10}px ${this.font}`;
          g.lineWidth = 4;
          g.strokeStyle = "#120a00";
          g.strokeText(a.marker, x, by);
          g.fillStyle = a.marker === "!" ? "#ffd54a" : "#7ad7ff";
          g.fillText(a.marker, x, by);
        }
        if (a.bubble) this.drawBubble(x, y - (a.marker ? 34 : 10), a.bubble.text, a.color ?? "#ffffff");
      }
    }

    // Aviso de interacción.
    if (this.nearest && !this.paused) {
      const t = this.nearest;
      const wx = t.type === "npc" ? t.actor.x : t.type === "poi" ? t.poi.x : t.animal.x;
      const wy = t.type === "npc" ? t.actor.y - 70 : t.type === "poi" ? t.poi.y - 40 : t.animal.y - 46;
      this.drawPrompt(sx(wx), sy(wy), t.label);
    }

    // Objetivo (el destino marcado gana sobre la misión): marcador o flecha en el borde.
    const goal = this.waypoint ? { ...this.waypoint, label: "Destino" } : this.objective;
    if (goal && !this.paused) {
      const ox = sx(goal.x);
      const oy = sy(goal.y - 40);
      const W = this.canvas.width;
      const H = this.canvas.height;
      const margin = 46;
      if (ox > margin && oy > margin && ox < W - margin && oy < H - margin) {
        const bob = Math.sin(this.time / 240) * 4;
        g.fillStyle = this.waypoint ? "#7ad7ff" : "#ffd54a";
        g.beginPath();
        g.moveTo(ox, oy + 10 + bob);
        g.lineTo(ox - 9, oy - 6 + bob);
        g.lineTo(ox + 9, oy - 6 + bob);
        g.closePath();
        g.fill();
        g.strokeStyle = "#3a2600";
        g.lineWidth = 2;
        g.stroke();
      } else {
        const cx = W / 2;
        const cy = H / 2;
        const ang = Math.atan2(oy - cy, ox - cx);
        const ex = Math.max(margin, Math.min(W - margin, cx + Math.cos(ang) * W));
        const ey = Math.max(margin + 70, Math.min(H - margin, cy + Math.sin(ang) * H));
        g.save();
        g.translate(ex, ey);
        g.rotate(ang);
        g.fillStyle = "#ffd54a";
        g.strokeStyle = "#3a2600";
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(16, 0);
        g.lineTo(-8, -11);
        g.lineTo(-3, 0);
        g.lineTo(-8, 11);
        g.closePath();
        g.fill();
        g.stroke();
        g.restore();
        const dist = Math.round(Math.hypot(goal.x - this.player.x, goal.y - this.player.y) / TILE);
        g.font = `${Math.max(11, Z * 5)}px ${this.font}`;
        g.fillStyle = "#ffe9a8";
        g.strokeStyle = "#1a1000";
        g.lineWidth = 3;
        const lx = ex - Math.cos(ang) * 30;
        const ly = ey - Math.sin(ang) * 30;
        g.strokeText(`${dist} m`, lx, ly);
        g.fillText(`${dist} m`, lx, ly);
      }
    }

    // Lluvia ligera en pantalla (oscurece y da textura).
    if (this.flashUntil > this.time) {
      g.globalAlpha = (this.flashUntil - this.time) / 260 * 0.6;
      g.fillStyle = "#ffffff";
      g.fillRect(0, 0, this.canvas.width, this.canvas.height);
      g.globalAlpha = 1;
    }

    // Viñeta.
    const W = this.canvas.width;
    const H = this.canvas.height;
    const vig = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.45, W / 2, H / 2, Math.max(W, H) * 0.75);
    vig.addColorStop(0, "rgba(0,0,0,0)");
    vig.addColorStop(1, "rgba(0,0,0,0.38)");
    g.fillStyle = vig;
    g.fillRect(0, 0, W, H);

    // Barras de cine.
    if (this.letterbox > 0.01) {
      const bar = Math.round(H * 0.09 * this.letterbox);
      g.fillStyle = "#000";
      g.fillRect(0, 0, W, bar);
      g.fillRect(0, H - bar, W, bar);
    }

    // Barrido de transición.
    if (this.wipeState) {
      const k = Math.min(1, this.wipeState.t / this.wipeState.ms);
      const amount = this.wipeState.closing ? k : 1 - k;
      const cell = 36;
      g.fillStyle = "#05060a";
      for (let y = 0; y < H + cell; y += cell) {
        for (let x = 0; x < W + cell; x += cell) {
          const d = (Math.abs(x - W / 2) / W + Math.abs(y - H / 2) / H) * 0.9;
          const s = Math.max(0, Math.min(1, amount * 2.2 - d)) * cell * 0.75;
          if (s <= 0) continue;
          g.beginPath();
          g.moveTo(x, y - s);
          g.lineTo(x + s, y);
          g.lineTo(x, y + s);
          g.lineTo(x - s, y);
          g.closePath();
          g.fill();
        }
      }
    }
  }

  private drawBubble(x: number, y: number, text: string, color: string) {
    const g = this.g;
    g.font = `14px ${this.font}`;
    const max = 220;
    const words = text.split(" ");
    const lines: string[] = [];
    let line = "";
    for (const w of words) {
      const next = line ? `${line} ${w}` : w;
      if (g.measureText(next).width > max && line) { lines.push(line); line = w; }
      else line = next;
    }
    if (line) lines.push(line);
    const width = Math.min(max, Math.max(...lines.map((l) => g.measureText(l).width))) + 20;
    const height = lines.length * 18 + 12;
    const bx = x - width / 2;
    const by = y - height - 10;
    g.fillStyle = "rgba(14,12,20,0.92)";
    g.strokeStyle = color;
    g.lineWidth = 2;
    g.beginPath();
    g.roundRect(bx, by, width, height, 6);
    g.fill();
    g.stroke();
    g.beginPath();
    g.moveTo(x - 6, by + height);
    g.lineTo(x, by + height + 8);
    g.lineTo(x + 6, by + height);
    g.closePath();
    g.fillStyle = "rgba(14,12,20,0.92)";
    g.fill();
    g.fillStyle = "#f4ecd8";
    g.textAlign = "left";
    lines.forEach((l, i) => g.fillText(l, bx + 10, by + 15 + i * 18));
    g.textAlign = "center";
  }

  private drawPrompt(x: number, y: number, label: string) {
    const g = this.g;
    g.font = `13px ${this.font}`;
    const text = label;
    const w = g.measureText(text).width;
    const keyW = 22;
    const total = w + keyW + 22;
    const bx = x - total / 2;
    const by = y - 14 + Math.sin(this.time / 300) * 2;
    g.fillStyle = "rgba(10,10,16,0.9)";
    g.strokeStyle = "#e9d9a6";
    g.lineWidth = 2;
    g.beginPath();
    g.roundRect(bx, by, total, 28, 4);
    g.fill();
    g.stroke();
    g.fillStyle = "#f2c14e";
    g.fillRect(bx + 6, by + 5, keyW, 18);
    g.fillStyle = "#1b1200";
    g.fillText("E", bx + 6 + keyW / 2, by + 15);
    g.fillStyle = "#f4ecd8";
    g.textAlign = "left";
    g.fillText(text, bx + keyW + 14, by + 15);
    g.textAlign = "center";
  }

  // ------------------------------------------------------------ Minimapa

  drawMinimap(c: HTMLCanvasElement, mini: HTMLCanvasElement, full: boolean, marks: { x: number; y: number; color: string }[]) {
    const g = c.getContext("2d");
    if (!g) return;
    g.imageSmoothingEnabled = false;
    const W = c.width;
    const H = c.height;
    g.clearRect(0, 0, W, H);
    const tile = (x: number) => x / TILE;
    if (full) {
      const s = Math.min(W / this.map.w, H / this.map.h);
      const ox = (W - this.map.w * s) / 2;
      const oy = (H - this.map.h * s) / 2;
      const X = (x: number) => ox + tile(x) * s;
      const Y = (y: number) => oy + tile(y) * s;
      g.drawImage(mini, ox, oy, this.map.w * s, this.map.h * s);
      // Tono de pergamino y cuadrícula.
      g.fillStyle = "rgba(120, 90, 40, 0.16)";
      g.fillRect(ox, oy, this.map.w * s, this.map.h * s);
      g.strokeStyle = "rgba(40, 24, 8, 0.18)";
      g.lineWidth = 1;
      for (let gx = 0; gx <= this.map.w; gx += 10) { g.beginPath(); g.moveTo(ox + gx * s, oy); g.lineTo(ox + gx * s, oy + this.map.h * s); g.stroke(); }
      for (let gy = 0; gy <= this.map.h; gy += 10) { g.beginPath(); g.moveTo(ox, oy + gy * s); g.lineTo(ox + this.map.w * s, oy + gy * s); g.stroke(); }

      const pin = (x: number, y: number, fill: string, shape: "casa" | "cueva" | "templo" | "fogata" | "cofre" | "portal") => {
        const px = X(x);
        const py = Y(y);
        g.lineWidth = 2;
        g.strokeStyle = "#1a0d06";
        g.fillStyle = fill;
        g.beginPath();
        if (shape === "casa") { g.moveTo(px - 8, py); g.lineTo(px, py - 9); g.lineTo(px + 8, py); g.lineTo(px + 6, py); g.lineTo(px + 6, py + 7); g.lineTo(px - 6, py + 7); g.lineTo(px - 6, py); g.closePath(); }
        else if (shape === "templo") { g.moveTo(px - 12, py + 8); g.lineTo(px - 7, py - 2); g.lineTo(px - 3, py - 2); g.lineTo(px - 3, py - 9); g.lineTo(px + 3, py - 9); g.lineTo(px + 3, py - 2); g.lineTo(px + 7, py - 2); g.lineTo(px + 12, py + 8); g.closePath(); }
        else if (shape === "cueva") { g.arc(px, py + 2, 9, Math.PI, 0); g.lineTo(px + 9, py + 6); g.lineTo(px - 9, py + 6); g.closePath(); }
        else if (shape === "fogata") { g.moveTo(px, py - 8); g.quadraticCurveTo(px + 7, py, px, py + 6); g.quadraticCurveTo(px - 7, py, px, py - 8); }
        else if (shape === "cofre") g.rect(px - 6, py - 4, 12, 9);
        else g.arc(px, py, 7, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        if (shape === "cueva") { g.fillStyle = "#0a0806"; g.beginPath(); g.arc(px, py + 4, 4, Math.PI, 0); g.fill(); }
      };
      for (const p of this.map.pois) {
        if (p.kind === "casa") pin(p.x, p.y - 30, "#e8c55a", "casa");
        else if (p.kind === "templo") pin(p.x, p.y - 50, "#f2c14e", "templo");
        else if (p.kind === "cueva") pin(p.x, p.y - 20, "#8d847a", "cueva");
        else if (p.kind === "fogata") pin(p.x, p.y, "#ff9a3a", "fogata");
        else if (p.kind === "cofre" && !this.opened.has(p.id)) pin(p.x, p.y, "#b8803e", "cofre");
        else if (p.kind === "portal") pin(p.x, p.y - 20, "#7ad7ff", "portal");
      }
      for (const a of this.actors.values()) {
        if (a.kind !== "enemy" || a.state === "dead") continue;
        g.fillStyle = a.elite ? "#ff5c8a" : "#b06cff";
        g.fillRect(Math.round(X(a.x)) - 2, Math.round(Y(a.y)) - 2, 4, 4);
      }
      // Nombres de las zonas.
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.font = `${Math.round(s * 1.7)}px ${this.font}`;
      for (const z of this.map.zones) {
        if (z.id === "rio") continue;
        const zx = X(z.x);
        const zy = Y(z.y) + (z.id === "aldea" ? s * 5 : z.id === "templo" ? s * 4 : 0);
        g.lineWidth = 4;
        g.strokeStyle = "#1a0d06";
        g.strokeText(z.nombre, zx, zy);
        g.fillStyle = "#fff3cf";
        g.fillText(z.nombre, zx, zy);
      }
      for (const m of marks) {
        const bob = Math.sin(this.time / 220) * 3;
        g.fillStyle = m.color;
        g.strokeStyle = "#1a0d06";
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(X(m.x), Y(m.y) - 4 + bob);
        g.lineTo(X(m.x) - 8, Y(m.y) - 18 + bob);
        g.lineTo(X(m.x) + 8, Y(m.y) - 18 + bob);
        g.closePath();
        g.fill();
        g.stroke();
      }
      // Tú: punto con halo.
      const px = X(this.player.x);
      const py = Y(this.player.y);
      g.fillStyle = "rgba(255,74,90,0.25)";
      g.beginPath(); g.arc(px, py, 12 + Math.sin(this.time / 200) * 3, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#ffffff"; g.beginPath(); g.arc(px, py, 7, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#ff4a5a"; g.beginPath(); g.arc(px, py, 5, 0, Math.PI * 2); g.fill();
      // Rosa de los vientos.
      const cx = ox + this.map.w * s - 46;
      const cy = oy + 46;
      g.fillStyle = "rgba(26,13,6,0.55)";
      g.beginPath(); g.arc(cx, cy, 30, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#f2c14e";
      g.beginPath(); g.moveTo(cx, cy - 26); g.lineTo(cx + 7, cy); g.lineTo(cx, cy + 26); g.lineTo(cx - 7, cy); g.closePath(); g.fill();
      g.fillStyle = "#ef3a55";
      g.beginPath(); g.moveTo(cx, cy - 26); g.lineTo(cx + 7, cy); g.lineTo(cx - 7, cy); g.closePath(); g.fill();
      g.font = `12px ${this.font}`;
      g.fillStyle = "#fff3cf";
      g.fillText("N", cx, cy - 36 + 2);
      return;
    }
    const s = 3;
    const span = { w: W / s, h: H / s };
    const cx = tile(this.player.x) - span.w / 2;
    const cy = tile(this.player.y) - span.h / 2;
    g.drawImage(mini, cx, cy, span.w, span.h, 0, 0, W, H);
    const dot = (x: number, y: number, color: string, r: number) => {
      const px = (tile(x) - cx) * s;
      const py = (tile(y) - cy) * s;
      if (px < 0 || py < 0 || px > W || py > H) return;
      g.fillStyle = color;
      g.fillRect(Math.round(px - r), Math.round(py - r), r * 2, r * 2);
    };
    for (const a of this.actors.values()) {
      if (a.hidden || a.state === "dead") continue;
      if (a.kind === "enemy") dot(a.x, a.y, a.elite ? "#ff5c8a" : "#b06cff", 2);
      else dot(a.x, a.y, a.marker ? "#ffd54a" : "#e9e2cf", 2);
    }
    for (const m of marks) dot(m.x, m.y, m.color, 3);
    dot(this.player.x, this.player.y, "#ffffff", 3);
    dot(this.player.x, this.player.y, "#ff4a5a", 2);
  }
}

export function dirTo(a: { x: number; y: number }, b: { x: number; y: number }): Dir {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 1 : 3) : dy < 0 ? 0 : 2;
}
