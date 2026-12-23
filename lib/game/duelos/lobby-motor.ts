import { ANIM, drawActor, type ActorSprites, type GameAnim } from "@/lib/game/sprites";
import {
  antorcha, cargarArteLobby, dibujarDeco, dibujarPad, dibujarEdificio, emblemaPvp, espadasCruzadas, estatua, hornearMarco, hornearPuertaGrande, hornearSuelo,
  interiorPortal, interiorPuertaGrande, llama, rotulosPortal, textoContorno, type ArteLobby, type EstadoPortal,
} from "./lobby-arte";
import { APARICIONES, CAMINABLE, EMOTES, FUENTE, LH, LW, PORTALES, direccionDe, ladoCompleto, mover, padEn, padXY, portalCercano, portalEnPunto, type Portal } from "./lobby-mapa";

export type MetaJugador = { nombre: string; rango?: string; rangoColor?: string; lider?: boolean; grupo?: string | null; racha?: number };
type Remoto = MetaJugador & {
  sprites: ActorSprites | null; x: number; y: number; dir: 0 | 1 | 2 | 3; moving: boolean; running: boolean; step: number; stepTime: number;
  buf: { t: number; x: number; y: number; dir: 0 | 1 | 2 | 3; moving: boolean; running: boolean }[]; visto: number;
};
type Burbuja = { texto?: string; emote?: string; desde: number; hasta: number };

export type OpcionesLobby = {
  reducido: boolean;
  onCerca: (p: Portal | null) => void;
  onPortal: (p: Portal) => void;
  onPad: (pad: { modo: number; lado: 0 | 1 } | null) => void;
  onJugador: (id: string) => void;
};

export type PosRed = { x: number; y: number; dir: number; moving: boolean; running: boolean };

const VELOCIDAD = 92;
const CARRERA = 150;
const MAX_REMOTOS_DIBUJADOS = 80;

/**
 * Lobby de Duelos sobre Canvas 2D: una plaza con cámara que sigue al jugador.
 * Solo se dibuja lo visible; el suelo es un lienzo horneado una sola vez; los
 * personajes son los LPC de El Dorado (mismos sprites y animaciones) y el
 * movimiento de los demás se interpola 120 ms atrás sobre un búfer de posiciones.
 * Nada de esto pasa por React: el bucle vive aquí y solo avisa de eventos.
 */
export class LobbyMotor {
  private g: CanvasRenderingContext2D;
  private arte: ArteLobby | null = null;
  private suelo: HTMLCanvasElement | null = null;
  private marco: HTMLCanvasElement | null = null;
  private puerta: HTMLCanvasElement | null = null;
  private raf = 0;
  private last = 0;
  private t = 0;
  private scale = 2;
  private vw = 600;
  private vh = 400;
  private cam = { x: 0, y: 0 };
  private teclas = new Set<string>();
  private joy = { x: 0, y: 0 };
  private destino: { x: number; y: number } | null = null;
  private pulso = 0;
  private cercaId = 0;
  private padId = "";
  private padCandidato = "";
  private padDesde = 0;
  private observador: ResizeObserver | null = null;
  private remotes = new Map<string, Remoto>();
  private burbujas = new Map<string, Burbuja>();
  private estadoPortales = new Map<number, EstadoPortal>();
  private props: { y: number; x: number; ancho: number; draw: () => void }[] = [];
  yo = { x: APARICIONES[10].x, y: APARICIONES[10].y, dir: 0 as 0 | 1 | 2 | 3, moving: false, running: false, step: 0, stepTime: 0, sprites: null as ActorSprites | null, meta: { nombre: "Tú" } as MetaJugador };
  listo = false;
  bloqueado = false;

  constructor(private canvas: HTMLCanvasElement, private op: OpcionesLobby) {
    const g = canvas.getContext("2d", { alpha: false });
    if (!g) throw new Error("Este navegador no puede dibujar el lobby.");
    this.g = g;
    const a = APARICIONES[Math.floor(Math.random() * APARICIONES.length)];
    this.yo.x = a.x; this.yo.y = a.y;
  }

  async iniciar() {
    this.arte = await cargarArteLobby();
    this.suelo = hornearSuelo(this.arte);
    this.marco = hornearMarco();
    this.puerta = hornearPuertaGrande();
    this.armarProps();
    this.listo = true;
    this.medir();
    this.observador = new ResizeObserver(() => this.medir());
    this.observador.observe(this.canvas);
    window.addEventListener("keydown", this.alBajar);
    window.addEventListener("keyup", this.alSubir);
    window.addEventListener("blur", this.alPerderFoco);
    this.canvas.addEventListener("pointerdown", this.alPuntero);
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.bucle);
    const a0 = this.yo;
    this.cam.x = a0.x - this.vw / 2; this.cam.y = a0.y - this.vh / 2;
  }

  destruir() {
    cancelAnimationFrame(this.raf);
    this.observador?.disconnect();
    window.removeEventListener("keydown", this.alBajar);
    window.removeEventListener("keyup", this.alSubir);
    window.removeEventListener("blur", this.alPerderFoco);
    this.canvas.removeEventListener("pointerdown", this.alPuntero);
    this.remotes.clear();
    this.burbujas.clear();
  }

  // ------------------------------------------------------------ API para React y la red
  setYo(sprites: ActorSprites | null, meta: MetaJugador) { this.yo.sprites = sprites; this.yo.meta = meta; }
  setRemote(id: string, meta: MetaJugador, sprites?: ActorSprites | null) {
    const r = this.remotes.get(id);
    if (r) { Object.assign(r, meta); if (sprites !== undefined) r.sprites = sprites; return; }
    this.remotes.set(id, { ...meta, sprites: sprites ?? null, x: -9999, y: -9999, dir: 2, moving: false, running: false, step: 0, stepTime: 0, buf: [], visto: performance.now() });
  }
  pushRemote(id: string, s: PosRed) {
    const r = this.remotes.get(id);
    if (!r || !Number.isFinite(s.x) || !Number.isFinite(s.y)) return;
    const x = Math.min(LW, Math.max(0, s.x));
    const y = Math.min(LH, Math.max(0, s.y));
    const dir = Math.max(0, Math.min(3, Math.round(s.dir))) as 0 | 1 | 2 | 3;
    const ahora = performance.now();
    r.visto = ahora;
    if (!r.buf.length) Object.assign(r, { x, y, dir });
    r.buf.push({ t: ahora, x, y, dir, moving: Boolean(s.moving), running: Boolean(s.running) });
    if (r.buf.length > 8) r.buf.shift();
  }
  removeRemote(id: string) { this.remotes.delete(id); this.burbujas.delete(id); }
  /** Quita a quien lleva mucho sin dar señales (la presencia a veces tarda en avisar). */
  limpiar(maxSilencioMs: number) {
    const ahora = performance.now();
    const quitados: string[] = [];
    for (const [id, r] of this.remotes) if (ahora - r.visto > maxSilencioMs && r.buf.length) { this.remotes.delete(id); quitados.push(id); }
    return quitados;
  }
  remoteCount() { return this.remotes.size; }
  tieneRemoto(id: string) { return this.remotes.has(id); }
  setPortales(estado: Map<number, EstadoPortal>) { this.estadoPortales = estado; }
  burbuja(id: string | "yo", b: { texto?: string; emote?: string }, ms = 4500) {
    const ahora = performance.now();
    this.burbujas.set(id, { ...b, desde: ahora, hasta: ahora + (b.emote ? 3200 : ms) });
  }
  setJoystick(x: number, y: number) { this.joy.x = x; this.joy.y = y; if (x || y) this.destino = null; }
  posicion(): PosRed { return { x: this.yo.x, y: this.yo.y, dir: this.yo.dir, moving: this.yo.moving, running: this.yo.running }; }
  irA(x: number, y: number) { this.destino = { x: Math.min(CAMINABLE.x1, Math.max(CAMINABLE.x0, x)), y: Math.min(CAMINABLE.y1, Math.max(CAMINABLE.y0, y)) }; this.pulso = 1; }
  /** Teletransporta al jugador junto a un portal (al volver de una partida, por ejemplo). */
  aparecer() { const a = APARICIONES[Math.floor(Math.random() * APARICIONES.length)]; this.yo.x = a.x; this.yo.y = a.y; this.destino = null; }
  /** Entra al portal que tiene enfrente, si hay alguno. */
  entrarAlCercano() { const p = portalCercano(this.yo.x, this.yo.y); if (p) this.op.onPortal(p); return Boolean(p); }

  // ------------------------------------------------------------ entrada
  private alBajar = (e: KeyboardEvent) => {
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
    const k = e.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", "w", "a", "s", "d", "shift"].includes(k)) { this.teclas.add(k); this.destino = null; if (k.startsWith("arrow")) e.preventDefault(); }
    if ((k === "e" || k === "enter") && !this.bloqueado) this.entrarAlCercano();
  };
  private alSubir = (e: KeyboardEvent) => { this.teclas.delete(e.key.toLowerCase()); };
  private alPerderFoco = () => { this.teclas.clear(); this.joy.x = 0; this.joy.y = 0; };
  private alPuntero = (e: PointerEvent) => {
    if (this.bloqueado) return;
    const r = this.canvas.getBoundingClientRect();
    const x = this.cam.x + ((e.clientX - r.left) / r.width) * this.vw;
    const y = this.cam.y + ((e.clientY - r.top) / r.height) * this.vh;
    for (const [id, p] of this.remotes) if (Math.abs(x - p.x) < 18 && y > p.y - 62 && y < p.y + 6) { this.op.onJugador(id); return; }
    const portal = portalEnPunto(x, y);
    if (portal) { this.op.onPortal(portal); return; }
    this.irA(x, y);
  };

  private medir() {
    const r = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const w = Math.max(2, Math.round(r.width * dpr));
    const h = Math.max(2, Math.round(r.height * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    const objetivo = r.width < 700 ? 400 : r.width < 1100 ? 520 : 640;
    this.scale = Math.max(1, Math.round(w / objetivo));
    this.vw = w / this.scale;
    this.vh = h / this.scale;
  }

  // ------------------------------------------------------------ simulación
  private bucle = (ahora: number) => {
    this.raf = requestAnimationFrame(this.bucle);
    const dt = Math.min(0.05, (ahora - this.last) / 1000);
    this.last = ahora;
    this.t += dt;
    this.actualizar(dt, ahora);
    this.dibujar(ahora);
  };

  private actualizar(dt: number, ahora: number) {
    const y = this.yo;
    let dx = 0, dy = 0;
    if (!this.bloqueado) {
      if (this.teclas.has("a") || this.teclas.has("arrowleft")) dx -= 1;
      if (this.teclas.has("d") || this.teclas.has("arrowright")) dx += 1;
      if (this.teclas.has("w") || this.teclas.has("arrowup")) dy -= 1;
      if (this.teclas.has("s") || this.teclas.has("arrowdown")) dy += 1;
      if (this.joy.x || this.joy.y) { dx = this.joy.x; dy = this.joy.y; }
      if (!dx && !dy && this.destino) {
        const vx = this.destino.x - y.x, vy = this.destino.y - y.y;
        const d = Math.hypot(vx, vy);
        if (d < 3) this.destino = null; else { dx = vx / d; dy = vy / d; }
      }
    }
    const len = Math.hypot(dx, dy);
    y.running = this.teclas.has("shift") && len > 0;
    if (len > 0) {
      // Ocho direcciones: las diagonales no son más rápidas (se normaliza).
      const v = (y.running ? CARRERA : VELOCIDAD) * dt;
      const r = mover(y.x, y.y, (dx / len) * v, (dy / len) * v);
      const avance = Math.hypot(r.x - y.x, r.y - y.y);
      if (this.destino && avance < v * 0.25) this.destino = null;
      y.dir = direccionDe(dx, dy, y.dir);
      y.x = r.x; y.y = r.y;
      y.moving = avance > 0.01;
    } else y.moving = false;
    this.avanzarPaso(y, dt);
    if (this.pulso > 0) this.pulso = Math.max(0, this.pulso - dt * 1.6);

    const cerca = this.bloqueado ? null : portalCercano(y.x, y.y);
    const id = cerca?.modo ?? 0;
    if (id !== this.cercaId) { this.cercaId = id; this.op.onCerca(cerca); }

    // Para no "parpadear" cuando el jugador solo pasa de largo por otra plataforma camino a la suya,
    // una plataforma nueva se confirma tras un instante quieto encima (salir sigue siendo inmediato).
    const pad = this.bloqueado ? null : padEn(y.x, y.y);
    const pid = pad ? `${pad.modo}:${pad.lado}` : "";
    if (pid !== this.padCandidato) { this.padCandidato = pid; this.padDesde = ahora; }
    if (pid === "") {
      if (this.padId !== "") { this.padId = ""; this.op.onPad(null); }
    } else if (pid !== this.padId && ahora - this.padDesde >= 140) {
      this.padId = pid; this.op.onPad(pad);
    }

    const corte = ahora - 120;
    for (const r of this.remotes.values()) {
      const b = r.buf;
      if (b.length) {
        while (b.length >= 2 && b[1].t <= corte) b.shift();
        const a0 = b[0], n = b[1];
        if (n && corte >= a0.t) {
          const k = Math.min(1, (corte - a0.t) / Math.max(1, n.t - a0.t));
          r.x = a0.x + (n.x - a0.x) * k; r.y = a0.y + (n.y - a0.y) * k;
          r.dir = n.dir; r.moving = n.moving; r.running = n.running;
        } else { r.x = a0.x; r.y = a0.y; r.dir = a0.dir; r.moving = a0.moving; r.running = a0.running; }
      }
      this.avanzarPaso(r, dt);
    }

    // Cámara suave que sigue al jugador y no se sale de la plaza.
    const tx = this.vw >= LW ? (LW - this.vw) / 2 : Math.min(LW - this.vw, Math.max(0, y.x - this.vw / 2));
    const ty = this.vh >= LH ? (LH - this.vh) / 2 : Math.min(LH - this.vh, Math.max(0, y.y - this.vh * 0.55));
    const k = this.op.reducido ? 1 : 1 - Math.pow(0.0008, dt);
    this.cam.x += (tx - this.cam.x) * k;
    this.cam.y += (ty - this.cam.y) * k;
  }

  private avanzarPaso(o: { moving: boolean; running: boolean; step: number; stepTime: number }, dt: number) {
    o.stepTime += dt * 1000;
    const ms = o.moving ? (o.running ? 70 : 100) : 420;
    while (o.stepTime >= ms) { o.stepTime -= ms; o.step = (o.step + 1) % 8; }
  }

  // ------------------------------------------------------------ props (todo lo que se ordena por profundidad)
  private armarProps() {
    const a = this.arte!;
    const g = this.g;
    const P = this.props;
    const add = (x: number, y: number, ancho: number, draw: () => void) => P.push({ x, y, ancho, draw });
    const marco = this.marco!;
    for (const p of PORTALES) {
      for (const lado of [0, 1] as const) {
        const c = padXY(p, lado);
        add(c.x, c.y - 26, 8, () => {
          const e = this.estadoPortales.get(p.modo);
          dibujarPad(g, c.x, c.y, ladoCompleto((lado === 0 ? e?.izq.length : e?.der.length) ?? 0, p.modo), this.padId === `${p.modo}:${lado}`, this.t);
        });
      }
      add(p.x, p.y, 110, () => {
        const e = this.estadoPortales.get(p.modo) ?? { izq: [], der: [], buscando: false, cerca: false };
        interiorPortal(g, p, this.t, e.buscando || e.cerca ? 1 : 0);
        g.drawImage(marco, p.x - 50, p.y - 142);
        rotulosPortal(g, p, { ...e, cerca: this.cercaId === p.modo }, this.t);
      });
      add(p.x - 56, p.y, 8, () => antorcha(g, p.x - 56, p.y, this.t));
      add(p.x + 56, p.y, 8, () => antorcha(g, p.x + 56, p.y, this.t));
    }
    // Puerta grande de PvP en la muralla
    add(LW / 2, 180, 230, () => {
      const ox = LW / 2 - 110, oy = 180 - 146;
      interiorPuertaGrande(g, ox, oy, this.t);
      g.drawImage(this.puerta!, ox, oy);
      espadasCruzadas(g, LW / 2, oy + 74, 1.5);
      emblemaPvp(g, LW / 2, oy - 24);
    });
    for (const dx of [-128, 128]) add(LW / 2 + dx, 178, 20, () => { const x = LW / 2 + dx; g.fillStyle = "#3b2a18"; g.fillRect(x - 6, 160, 12, 18); g.fillStyle = "#c8a02a"; g.fillRect(x - 8, 158, 16, 3); llama(g, x, 158, this.t, 1.5); });
    for (const x of [540, 700]) add(x, 292, 30, () => estatua(g, x, 292));
    // Fuente con la espada dorada
    add(FUENTE.x, FUENTE.y + 38, 120, () => {
      dibujarEdificio(g, a, "fountain_anim", FUENTE.x, FUENTE.y + 38, Math.floor(this.t * 8) % 6, 1);
      g.fillStyle = "#0e0803"; g.fillRect(FUENTE.x - 3, FUENTE.y - 62, 7, 46); g.fillRect(FUENTE.x - 12, FUENTE.y - 46, 25, 7);
      g.fillStyle = "#ffd23f"; g.fillRect(FUENTE.x - 2, FUENTE.y - 60, 5, 42); g.fillRect(FUENTE.x - 11, FUENTE.y - 45, 23, 5);
      g.fillStyle = "#fff2a8"; g.fillRect(FUENTE.x - 2, FUENTE.y - 60, 2, 42);
      g.fillStyle = "#e0501f"; g.fillRect(FUENTE.x - 2, FUENTE.y - 22, 5, 5);
    });
    // Puestos de mercado
    add(170, 526, 110, () => { dibujarEdificio(g, a, "market_stall_bread", 170, 526, 0, 1.1); dibujarDeco(g, a, "barrel_apples", 108, 534, 0, 1); dibujarDeco(g, a, "crate", 236, 536, 0, 1); });
    add(LW - 170, 526, 110, () => { dibujarEdificio(g, a, "market_stall_green", LW - 170, 526, 0, 1.1); dibujarDeco(g, a, "notice_board", LW - 96, 534, 0, 1); dibujarDeco(g, a, "sack_grain", LW - 238, 536, 0, 1); });
    // Árboles de las esquinas (cerezos en flor, como en la referencia)
    for (const [x, y] of [[112, 348], [LW - 112, 348], [110, 706], [LW - 110, 706], [92, 520], [LW - 92, 520]] as const) add(x, y, 90, () => dibujarDeco(g, a, "tree_round_blossom", x, y, 0, 1.05));
    for (const [x, y] of [[250, 312], [LW - 250, 312], [420, 590], [LW - 420, 590], [150, 640], [LW - 150, 640]] as const) add(x, y, 30, () => dibujarDeco(g, a, "lamp_post", x, y, Math.floor(this.t * 6) % 4, 1));
    // Bancos y jardineras
    for (const x of [328, LW - 328]) add(x, 642, 60, () => dibujarDeco(g, a, "bench", x, 642, 0, 1));
    for (const x of [220, LW - 220]) add(x, 284, 44, () => dibujarDeco(g, a, "planter_box", x, 284, 0, 1.1));
    for (const [x, y] of [[470, 332], [770, 332], [380, 400], [LW - 380, 400]] as const) add(x, y, 30, () => dibujarDeco(g, a, y > 350 ? "flower_pot_red" : "flower_pot_yellow", x, y, 0, 1));
  }

  // ------------------------------------------------------------ dibujo
  private dibujar(ahora: number) {
    if (!this.listo || !this.suelo) return;
    const g = this.g;
    g.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    g.imageSmoothingEnabled = false;
    const cx = Math.round(this.cam.x), cy = Math.round(this.cam.y);
    g.fillStyle = "#120c1f";
    g.fillRect(0, 0, this.vw, this.vh);
    g.save();
    g.translate(-cx, -cy);
    g.drawImage(this.suelo, 0, 0);

    const izq = cx - 130, der = cx + this.vw + 130, arr = cy - 200, aba = cy + this.vh + 60;
    type Item = { y: number; draw: () => void };
    const items: Item[] = [];
    for (const p of this.props) if (p.x > izq - p.ancho && p.x < der + p.ancho && p.y > arr && p.y < aba + 60) items.push({ y: p.y, draw: p.draw });
    // Remotos visibles (los más cercanos primero si hay demasiados)
    const visibles: [string, Remoto][] = [];
    for (const e of this.remotes) { const r = e[1]; if (r.sprites && r.x > izq && r.x < der && r.y > arr && r.y < aba) visibles.push(e); }
    if (visibles.length > MAX_REMOTOS_DIBUJADOS) visibles.sort((a, b) => Math.hypot(a[1].x - this.yo.x, a[1].y - this.yo.y) - Math.hypot(b[1].x - this.yo.x, b[1].y - this.yo.y)).length = MAX_REMOTOS_DIBUJADOS;
    for (const [id, r] of visibles) items.push({ y: r.y, draw: () => this.personaje(r, id === "" ? "" : id) });
    items.push({ y: this.yo.y, draw: () => this.personaje(this.yo, "yo", true) });
    items.sort((a, b) => a.y - b.y);
    for (const it of items) it.draw();

    // Marca del destino al tocar
    if (this.destino && this.pulso > 0) {
      const k = 1 - this.pulso;
      g.strokeStyle = `rgba(255,230,140,${this.pulso})`; g.lineWidth = 1.5;
      g.strokeRect(Math.round(this.destino.x - 6 - k * 4), Math.round(this.destino.y - 3 - k * 2), 12 + k * 8, 6 + k * 4);
    }
    // Burbujas por encima de todo
    for (const [id, r] of visibles) this.globo(id, r.x, r.y, ahora);
    this.globo("yo", this.yo.x, this.yo.y, ahora);
    // Brillo de antorchas (luz cálida suave) solo sobre la parte visible
    g.restore();
    // Viñeta suave
    const grad = g.createRadialGradient(this.vw / 2, this.vh / 2, Math.min(this.vw, this.vh) * 0.45, this.vw / 2, this.vh / 2, Math.max(this.vw, this.vh) * 0.75);
    grad.addColorStop(0, "rgba(10,5,20,0)"); grad.addColorStop(1, "rgba(10,5,20,0.38)");
    g.fillStyle = grad; g.fillRect(0, 0, this.vw, this.vh);
  }

  private personaje(o: { x: number; y: number; dir: 0 | 1 | 2 | 3; moving: boolean; running: boolean; step: number; sprites: ActorSprites | null } & { meta?: MetaJugador } & Partial<MetaJugador>, id: string, yo = false) {
    const g = this.g;
    const sp = o.sprites;
    const meta: MetaJugador = yo ? this.yo.meta : (o as MetaJugador);
    // sombra
    g.fillStyle = "rgba(0,0,0,0.28)";
    g.beginPath(); g.ellipse(Math.round(o.x), Math.round(o.y) - 1, 11, 4, 0, 0, Math.PI * 2); g.fill();
    if (sp) {
      const anim: GameAnim = o.moving ? (o.running && sp.layers.run?.length ? "run" : "walk") : "idle";
      drawActor(g, sp, anim, o.step % ANIM[anim].frames.length, o.dir, Math.round(o.x - 32), Math.round(o.y - 60), 1);
    }
    this.etiqueta(meta, o.x, o.y, yo);
    void id;
  }

  private etiqueta(m: MetaJugador, x: number, y: number, yo: boolean) {
    const g = this.g;
    const nombre = m.nombre.length > 16 ? `${m.nombre.slice(0, 15)}…` : m.nombre;
    g.font = "800 8px ui-rounded, 'Arial Rounded MT Bold', Nunito, system-ui, sans-serif";
    const ancho = Math.ceil(g.measureText(nombre).width);
    const icono = m.rangoColor ? 10 : 0;
    const crown = m.lider ? 10 : 0;
    const total = ancho + icono + crown;
    let cx = Math.round(x - total / 2);
    const ty = Math.round(y - 66);
    if (crown) { corona(g, cx, ty - 7); cx += 10; }
    if (icono && m.rangoColor) { escudo(g, cx, ty - 8, m.rangoColor); cx += 10; }
    textoContorno(g, nombre, cx, ty, 8, yo ? "#ffe58a" : "#ffffff", "#0e0803", 800, "left");
    if (m.racha && m.racha > 0) {
      // Racha de victorias: llama pixelada + número, justo encima del nombre.
      const t = String(m.racha);
      g.font = "900 11px ui-rounded, 'Arial Rounded MT Bold', Nunito, system-ui, sans-serif";
      const w = Math.ceil(g.measureText(t).width);
      const bx = Math.round(x - (w + 12) / 2), by = ty - 22;
      const fila = (c: string, px: number, py: number, pw: number, ph: number) => { g.fillStyle = c; g.fillRect(bx + px, by + py, pw, ph); };
      fila("#7a1d00", 2, 0, 2, 2); fila("#7a1d00", 1, 2, 6, 7); fila("#7a1d00", 2, 9, 4, 1);
      fila("#ff6a1a", 3, 1, 2, 2); fila("#ff6a1a", 2, 3, 4, 5); fila("#ffd23a", 3, 5, 2, 3); fila("#fff3b0", 3, 7, 2, 1);
      textoContorno(g, t, bx + 10, by + 9, 11, "#ffffff", "#0e0803", 900, "left");
    }
  }

  private globo(id: string, x: number, y: number, ahora: number) {
    const b = this.burbujas.get(id);
    if (!b) return;
    if (ahora > b.hasta) { this.burbujas.delete(id); return; }
    const g = this.g;
    const edad = (ahora - b.desde) / 1000;
    const pop = edad < 0.25 ? 0.6 + edad * 1.6 : 1;
    const salida = Math.min(1, (b.hasta - ahora) / 400);
    g.save();
    g.globalAlpha = salida;
    if (b.emote) {
      const def = EMOTES.find((e) => e.id === b.emote);
      if (def) {
        const bob = Math.sin(edad * 5) * 1.5;
        const cx = Math.round(x), cy = Math.round(y - 98 + bob);
        g.translate(cx, cy); g.scale(pop, pop);
        g.fillStyle = "#0e0803"; g.fillRect(-17, -17, 34, 32); g.fillRect(-3, 15, 6, 5);
        g.fillStyle = "#fff7dc"; g.fillRect(-15, -15, 30, 28); g.fillRect(-2, 13, 4, 4);
        for (let r = 0; r < def.filas.length; r++) for (let c = 0; c < def.filas[r].length; c++) {
          const col = def.paleta[def.filas[r][c]];
          if (col) { g.fillStyle = col; g.fillRect(-12 + c * 2, -12 + r * 2, 2, 2); }
        }
      }
    } else if (b.texto) {
      const lineas = envolver(g, b.texto, 112);
      const h = lineas.length * 10 + 8;
      const w = Math.max(...lineas.map((l) => Math.ceil(g.measureText(l).width))) + 12;
      const cx = Math.round(x), cy = Math.round(y - 74 - h);
      g.translate(cx, cy); g.scale(pop, pop);
      g.fillStyle = "#0e0803"; g.fillRect(-w / 2 - 1, -1, w + 2, h + 2); g.fillRect(-3, h, 6, 5);
      g.fillStyle = "#fff7dc"; g.fillRect(-w / 2, 0, w, h); g.fillRect(-2, h, 4, 3);
      g.font = "700 8px ui-rounded, 'Arial Rounded MT Bold', Nunito, system-ui, sans-serif";
      g.fillStyle = "#2b1a0a"; g.textAlign = "center"; g.textBaseline = "alphabetic";
      lineas.forEach((l, i) => g.fillText(l, 0, 10 + i * 10));
    }
    g.restore();
  }
}

function envolver(g: CanvasRenderingContext2D, texto: string, max: number): string[] {
  g.font = "700 8px ui-rounded, 'Arial Rounded MT Bold', Nunito, system-ui, sans-serif";
  const out: string[] = [];
  let linea = "";
  const cabeEnLinea = (s: string) => g.measureText(s).width <= max;
  const partirPalabra = (palabra: string) => {
    // Una "palabra" sin espacios que no cabe se corte por caracteres (nunca se ensancha la burbuja hacia los lados).
    let trozo = "";
    for (const c of palabra) {
      const prueba = trozo + c;
      if (!cabeEnLinea(prueba) && trozo) { out.push(trozo); trozo = c; if (out.length === 5) return ""; } else trozo = prueba;
    }
    return trozo;
  };
  for (const palabra of texto.split(" ")) {
    if (out.length >= 5) break;
    if (!cabeEnLinea(palabra)) {
      if (linea) { out.push(linea); linea = ""; }
      linea = partirPalabra(palabra);
      continue;
    }
    const prueba = linea ? `${linea} ${palabra}` : palabra;
    if (!cabeEnLinea(prueba) && linea) { out.push(linea); linea = palabra; } else linea = prueba;
    if (out.length === 5) break;
  }
  if (linea && out.length < 5) out.push(linea);
  return out.slice(0, 5);
}

function escudo(g: CanvasRenderingContext2D, x: number, y: number, color: string) {
  g.fillStyle = "#0e0803"; g.fillRect(x, y, 9, 9); g.fillRect(x + 1, y + 9, 7, 1); g.fillRect(x + 3, y + 10, 3, 1);
  g.fillStyle = color; g.fillRect(x + 1, y + 1, 7, 7); g.fillRect(x + 2, y + 8, 5, 1); g.fillRect(x + 3, y + 9, 3, 1);
  g.fillStyle = "rgba(255,255,255,0.55)"; g.fillRect(x + 2, y + 2, 2, 4);
}
function corona(g: CanvasRenderingContext2D, x: number, y: number) {
  g.fillStyle = "#0e0803"; g.fillRect(x, y + 2, 9, 7); g.fillRect(x, y, 2, 3); g.fillRect(x + 3, y - 1, 3, 3); g.fillRect(x + 7, y, 2, 3);
  g.fillStyle = "#ffd23f"; g.fillRect(x + 1, y + 3, 7, 5); g.fillRect(x + 1, y + 1, 1, 2); g.fillRect(x + 4, y, 1, 2); g.fillRect(x + 7, y + 1, 1, 2);
  g.fillStyle = "#e0501f"; g.fillRect(x + 4, y + 5, 1, 1);
}
