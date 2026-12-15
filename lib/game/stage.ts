/**
 * Escenario del juego: un canvas que llena la pantalla. Los personajes viven
 * en un mundo de 960 de ancho, centrado; el fondo cubre todo el canvas y el
 * suelo sube o baja para que los paneles del juego no tapen a nadie.
 *
 * Todo lo que se anima devuelve una promesa que se resuelve cuando termina,
 * así la escena se escribe como una secuencia: correr, atacar, esperar el
 * impacto, mostrar el daño. Si un actor se quita o el escenario se destruye,
 * sus promesas pendientes se resuelven igual: nada queda colgado.
 */
import type { AvatarDirection } from "@/lib/avatar/lpc-catalog";
import { ANIM, IMPACT_FRAME, drawActor, type ActorSprites, type GameAnim } from "@/lib/game/sprites";

/** Ancho del mundo donde se mueven los personajes. */
export const STAGE_W = 960;
/** Alto mínimo del canvas: con él se escala todo. */
export const STAGE_H = 540;
/** Línea del suelo cuando no hay panel abajo. */
export const FLOOR_Y = 478;
/** Lo más alto que puede subir el suelo (el HUD va arriba). */
const MIN_FLOOR = 300;
export const SPRITE_SCALE = 3;

type Waiter = () => void;

type Actor = {
  id: string;
  sprites: ActorSprites;
  x: number;
  dir: AvatarDirection;
  scale: number;
  anim: GameAnim;
  rest: GameAnim;
  step: number;
  stepTime: number;
  lift: number;
  alpha: number;
  niebla: string | null;
  hitFlash: number;
  knock: number;
  bob: number;
  onEnd: Waiter[];
  onImpact: Waiter[];
  impactDone: boolean;
  /** Paso de salto controlado por tiempo (no por la hoja). */
  manualStep: number | null;
  buffer: HTMLCanvasElement | null;
};

type Particle = { kind: "particle"; x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; color: string; gravity: number };
type FloatText = { kind: "text"; x: number; y: number; text: string; color: string; size: number; life: number; max: number };
type Projectile = { kind: "orb" | "arrow"; x0: number; y0: number; x1: number; y1: number; t: number; ms: number; color: string; done: Waiter; trail: { x: number; y: number }[] };
type Swoosh = { kind: "swoosh"; x: number; y: number; life: number; max: number; color: string; flip: boolean; thrust: boolean };
type Ring = { kind: "ring"; x: number; y: number; life: number; max: number; color: string; radius: number };
type Effect = Particle | FloatText | Projectile | Swoosh | Ring;

const isProjectile = (e: Effect): e is Projectile => e.kind === "orb" || e.kind === "arrow";
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

export class Stage {
  private ctx: CanvasRenderingContext2D;
  private actors = new Map<string, Actor>();
  private effects: Effect[] = [];
  private bg: { img: CanvasImageSource; w: number; h: number; pixel: boolean } | null = null;
  private bgDim = 0.18;
  private shakeMag = 0;
  private shakeTime = 0;
  private flashColor = "#fff";
  private flashTime = 0;
  private flashMax = 1;
  private hitStop = 0;
  private raf = 0;
  private last = 0;
  private running = false;
  private font = "monospace";
  private fogClock = 0;
  /** Tamaño real del canvas y desplazamiento del mundo dentro de él. */
  private W = STAGE_W;
  private H = STAGE_H;
  private ox = 0;
  private floor = FLOOR_Y;
  private floorTarget = FLOOR_Y;
  readonly reduced: boolean;

  constructor(private canvas: HTMLCanvasElement, options: { reducedMotion: boolean }) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Este navegador no puede dibujar el juego.");
    this.ctx = ctx;
    canvas.width = STAGE_W;
    canvas.height = STAGE_H;
    this.reduced = options.reducedMotion;
    const family = getComputedStyle(document.documentElement).getPropertyValue("--font-silkscreen").trim();
    if (family) this.font = `${family}, monospace`;
  }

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

  /** Deja de dibujar (cuando se ve el mundo abierto); start() la reanuda. */
  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  destroy() {
    this.running = false;
    cancelAnimationFrame(this.raf);
    for (const actor of this.actors.values()) this.release(actor);
    this.actors.clear();
    for (const effect of this.effects) if (effect.kind === "orb" || effect.kind === "arrow") effect.done();
    this.effects = [];
  }

  // -------------------------------------------------------------- Tamaño

  /**
   * Ajusta el canvas al tamaño en pantalla. El alto nunca baja de 540 ni el
   * ancho de 960, así el mundo siempre cabe y se ve igual de grande.
   */
  resize(cssW: number, cssH: number) {
    if (cssW <= 0 || cssH <= 0) return;
    const aspect = cssW / cssH;
    // En pantallas verticales se recortan los bordes del mundo (allí no hay nadie)
    // para que los personajes se vean más grandes.
    const viewW = aspect < 1 ? 800 : STAGE_W;
    const H = aspect >= viewW / STAGE_H ? STAGE_H : Math.round(viewW / aspect);
    const W = Math.round(H * aspect);
    if (W === this.W && H === this.H) return;
    const shift = H - this.H;
    this.W = W;
    this.H = H;
    this.canvas.width = W;
    this.canvas.height = H;
    this.ox = Math.round((W - STAGE_W) / 2);
    this.floor += shift;
    this.floorTarget += shift;
  }

  /** Píxeles de pantalla que tapa el panel de abajo; el suelo queda encima. */
  setBottomReserve(cssPx: number, cssH: number, instant = false) {
    const k = cssH > 0 ? this.H / cssH : 1;
    const raw = this.H - Math.max(0, cssPx) * k - 10;
    this.floorTarget = Math.round(Math.max(MIN_FLOOR, Math.min(this.H - 40, raw)));
    if (instant || this.reduced) this.floor = this.floorTarget;
  }

  // -------------------------------------------------------------- Escena

  /** Fondo: una imagen (ruta) o un lienzo pintado con código (pixel art, sin suavizar). */
  async setBackground(src: string | HTMLCanvasElement | null, dim = 0.18) {
    this.bgDim = dim;
    if (!src) { this.bg = null; return; }
    if (typeof src !== "string") {
      this.bg = { img: src, w: src.width, h: src.height, pixel: true };
      return;
    }
    const img = new Image();
    img.decoding = "async";
    img.src = src;
    try { await img.decode(); } catch { /* si falla, se dibuja el degradado */ }
    this.bg = img.complete && img.naturalWidth > 0 ? { img, w: img.naturalWidth, h: img.naturalHeight, pixel: false } : null;
  }

  setActor(id: string, sprites: ActorSprites, opts: { x: number; dir: AvatarDirection; scale?: number; niebla?: string | null; rest?: GameAnim; alpha?: number }) {
    const old = this.actors.get(id);
    if (old) this.release(old);
    this.actors.set(id, {
      id,
      sprites,
      x: opts.x,
      dir: opts.dir,
      scale: opts.scale ?? SPRITE_SCALE,
      anim: opts.rest ?? "combat_idle",
      rest: opts.rest ?? "combat_idle",
      step: 0,
      stepTime: 0,
      lift: 0,
      alpha: opts.alpha ?? 1,
      niebla: opts.niebla ?? null,
      hitFlash: 0,
      knock: 0,
      bob: Math.random() * 1000,
      onEnd: [],
      onImpact: [],
      impactDone: false,
      manualStep: null,
      buffer: null,
    });
  }

  hasActor(id: string) {
    return this.actors.has(id);
  }

  removeActor(id: string) {
    const actor = this.actors.get(id);
    if (!actor) return;
    this.release(actor);
    this.actors.delete(id);
  }

  clearActors() {
    for (const id of [...this.actors.keys()]) this.removeActor(id);
  }

  /** Centro horizontal y alto del pecho de un actor, para apuntar golpes. */
  center(id: string) {
    const a = this.actors.get(id);
    if (!a) return { x: STAGE_W / 2, y: this.floor - 90 };
    const size = 64 * a.scale;
    return { x: a.x + size / 2, y: this.floor - size * 0.55 - a.lift };
  }

  setRest(id: string, rest: GameAnim) {
    const a = this.actors.get(id);
    if (!a) return;
    a.rest = rest;
    if (ANIM[a.anim].loop) this.setAnim(a, rest);
  }

  setDirection(id: string, dir: AvatarDirection) {
    const a = this.actors.get(id);
    if (a) a.dir = dir;
  }

  // -------------------------------------------------------------- Animaciones

  /** Reproduce una animación. Si es de una sola vez, la promesa espera a que termine. */
  play(id: string, anim: GameAnim): Promise<void> {
    const a = this.actors.get(id);
    if (!a) return Promise.resolve();
    this.setAnim(a, anim);
    if (ANIM[anim].loop) return Promise.resolve();
    return new Promise((resolve) => a.onEnd.push(resolve));
  }

  /** Ataque: `impact` se resuelve en el fotograma del golpe y `done` al terminar. */
  attack(id: string, anim: GameAnim) {
    const a = this.actors.get(id);
    if (!a) return { impact: Promise.resolve(), done: Promise.resolve() };
    this.setAnim(a, anim);
    const impact = new Promise<void>((resolve) => a.onImpact.push(resolve));
    const done = new Promise<void>((resolve) => a.onEnd.push(resolve));
    if (IMPACT_FRAME[anim] === undefined) a.onImpact.splice(0).forEach((r) => r());
    return { impact, done };
  }

  /** Desplaza un actor hasta x corriendo (o caminando). */
  moveTo(id: string, x: number, ms: number, anim: GameAnim = "run"): Promise<void> {
    const a = this.actors.get(id);
    if (!a) return Promise.resolve();
    const from = a.x;
    if (this.reduced) ms = Math.min(ms, 160);
    this.setAnim(a, anim);
    return this.tween(ms, (t) => { a.x = from + (x - from) * ease(t); }).then(() => {
      a.x = x;
      if (this.actors.get(id) === a) this.setAnim(a, a.rest);
    });
  }

  /** Salto en parábola usando la hoja de salto. */
  jump(id: string, height: number, ms: number): Promise<void> {
    const a = this.actors.get(id);
    if (!a) return Promise.resolve();
    this.setAnim(a, "jump");
    a.manualStep = 0;
    return this.tween(ms, (t) => {
      a.lift = height * 4 * t * (1 - t);
      a.manualStep = Math.min(4, Math.floor(t * 5));
    }).then(() => {
      a.lift = 0;
      a.manualStep = null;
      if (this.actors.get(id) === a) this.setAnim(a, a.rest);
    });
  }

  /** Cae al suelo (hoja de daño) y se queda tendido en el último fotograma. */
  fall(id: string): Promise<void> {
    const a = this.actors.get(id);
    if (!a) return Promise.resolve();
    this.setAnim(a, "hurt");
    a.manualStep = 0;
    return this.tween(this.reduced ? 200 : 660, (t) => {
      if (this.actors.get(id) === a) a.manualStep = Math.min(5, Math.floor(t * 6));
    }).then(() => {
      if (this.actors.get(id) === a) a.manualStep = 5;
    });
  }

  /** Desvanece a un actor con una nube de niebla y lo quita. */
  async dissolve(id: string, color = "#b9a6ff") {
    const a = this.actors.get(id);
    if (!a) return;
    const c = this.center(id);
    for (let i = 0; i < 46; i++) this.particle(c.x + (Math.random() - 0.5) * 90, c.y + (Math.random() - 0.3) * 120, color, { vy: -0.04 - Math.random() * 0.08, life: 900 + Math.random() * 600, size: 3 + Math.random() * 5, gravity: -0.00002 });
    await this.tween(this.reduced ? 120 : 700, (t) => { a.alpha = 1 - t; });
    this.removeActor(id);
  }

  /** Aparece con niebla. */
  async appear(id: string) {
    const a = this.actors.get(id);
    if (!a) return;
    a.alpha = 0;
    const c = this.center(id);
    for (let i = 0; i < 30; i++) this.particle(c.x + (Math.random() - 0.5) * 120, c.y + 40 + Math.random() * 40, a.niebla ?? "#cfc6ff", { vy: -0.05 - Math.random() * 0.06, life: 700 + Math.random() * 500, size: 4 + Math.random() * 6, gravity: 0 });
    await this.tween(this.reduced ? 120 : 520, (t) => { a.alpha = t; });
  }

  // -------------------------------------------------------------- Efectos

  projectile(fromId: string, toId: string, kind: "orb" | "arrow", color: string, ms = 360): Promise<void> {
    const from = this.center(fromId);
    const to = this.center(toId);
    const dirSign = to.x >= from.x ? 1 : -1;
    return new Promise((done) => {
      this.effects.push({ kind, x0: from.x + 46 * dirSign, y0: from.y - 6, x1: to.x - 20 * dirSign, y1: to.y, t: 0, ms: this.reduced ? Math.min(ms, 200) : ms, color, done, trail: [] });
    });
  }

  swoosh(id: string, color = "#ffffff", thrust = false) {
    const c = this.center(id);
    this.effects.push({ kind: "swoosh", x: c.x, y: c.y, life: 0, max: 220, color, flip: Math.random() > 0.5, thrust });
  }

  ring(id: string, color: string, radius = 90) {
    const c = this.center(id);
    this.effects.push({ kind: "ring", x: c.x, y: c.y, life: 0, max: 420, color, radius });
  }

  burst(id: string, color: string, count = 18) {
    const c = this.center(id);
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 0.12 + Math.random() * 0.3;
      this.particle(c.x, c.y, color, { vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 0.1, life: 380 + Math.random() * 320, size: 3 + Math.random() * 4, gravity: 0.0006 });
    }
  }

  /** Texto flotante. `row` lo sube: 0 para el número de daño, 1 para el rótulo de encima. */
  text(id: string, text: string, color: string, size = 34, row = 0) {
    const c = this.center(id);
    this.effects.push({ kind: "text", x: c.x + (row === 0 ? (Math.random() - 0.5) * 24 : 0), y: c.y - 70 - row * 46, text, color, size, life: 0, max: 1100 });
  }

  /** Destello blanco y empujón sobre quien recibe el golpe. */
  hit(id: string, knock = 14) {
    const a = this.actors.get(id);
    if (!a) return;
    a.hitFlash = 160;
    a.knock = this.reduced ? 0 : knock * (a.dir === 1 ? 1 : -1);
  }

  shake(mag: number, ms: number) {
    if (this.reduced) return;
    this.shakeMag = Math.max(this.shakeMag, mag);
    this.shakeTime = Math.max(this.shakeTime, ms);
  }

  flash(color: string, ms: number) {
    if (this.reduced) return;
    this.flashColor = color;
    this.flashTime = ms;
    this.flashMax = ms;
  }

  freeze(ms: number) {
    if (this.reduced) return;
    this.hitStop = Math.max(this.hitStop, ms);
  }

  wait(ms: number) {
    return this.tween(ms, () => undefined);
  }

  // -------------------------------------------------------------- Interno

  private release(actor: Actor) {
    actor.onEnd.splice(0).forEach((resolve) => resolve());
    actor.onImpact.splice(0).forEach((resolve) => resolve());
  }

  private setAnim(a: Actor, anim: GameAnim) {
    // Si se corta una animación a medias, quien la esperaba sigue adelante.
    if (a.anim !== anim || !ANIM[anim].loop) {
      a.onImpact.splice(0).forEach((resolve) => resolve());
      a.onEnd.splice(0).forEach((resolve) => resolve());
    }
    a.anim = anim;
    a.step = 0;
    a.stepTime = 0;
    a.impactDone = false;
    a.manualStep = null;
  }

  private tweens: { t: number; ms: number; fn: (t: number) => void; done: Waiter }[] = [];

  private tween(ms: number, fn: (t: number) => void): Promise<void> {
    if (ms <= 0) { fn(1); return Promise.resolve(); }
    return new Promise((done) => this.tweens.push({ t: 0, ms, fn, done }));
  }

  private particle(x: number, y: number, color: string, o: { vx?: number; vy?: number; life: number; size: number; gravity: number }) {
    if (this.effects.length > 600) return;
    this.effects.push({ kind: "particle", x, y, vx: o.vx ?? (Math.random() - 0.5) * 0.05, vy: o.vy ?? 0, life: 0, max: o.life, size: o.size, color, gravity: o.gravity });
  }

  private update(dt: number) {
    // Las tweens y efectos siguen aunque haya pausa de impacto; los sprites se congelan.
    const frozen = this.hitStop > 0;
    if (frozen) this.hitStop -= dt;

    // El suelo se desliza hacia su sitio cuando cambia el panel de abajo.
    if (this.floor !== this.floorTarget) {
      const d = this.floorTarget - this.floor;
      this.floor = Math.abs(d) < 1 ? this.floorTarget : this.floor + d * Math.min(1, dt / 90);
    }

    for (const tw of [...this.tweens]) {
      tw.t += dt;
      const t = Math.min(1, tw.t / tw.ms);
      tw.fn(t);
      if (t >= 1) {
        this.tweens.splice(this.tweens.indexOf(tw), 1);
        tw.done();
      }
    }

    for (const a of this.actors.values()) {
      a.bob += dt;
      if (a.hitFlash > 0) a.hitFlash = Math.max(0, a.hitFlash - dt);
      if (a.knock !== 0) a.knock *= Math.pow(0.82, dt / 16);
      if (Math.abs(a.knock) < 0.4) a.knock = 0;
      if (frozen || a.manualStep !== null) continue;
      const spec = ANIM[a.anim];
      a.stepTime += dt;
      while (a.stepTime >= spec.ms) {
        a.stepTime -= spec.ms;
        a.step += 1;
        const impactAt = IMPACT_FRAME[a.anim];
        if (!a.impactDone && impactAt !== undefined && a.step >= impactAt) {
          a.impactDone = true;
          a.onImpact.splice(0).forEach((resolve) => resolve());
        }
        if (!spec.loop && a.step >= spec.frames.length) {
          const waiters = a.onEnd.splice(0);
          a.onImpact.splice(0).forEach((resolve) => resolve());
          this.setAnim(a, a.rest);
          waiters.forEach((resolve) => resolve());
          break;
        }
      }
    }

    // Niebla que sube alrededor de las criaturas.
    this.fogClock += dt;
    if (this.fogClock > 90) {
      this.fogClock = 0;
      for (const a of this.actors.values()) {
        if (!a.niebla || a.alpha < 0.5) continue;
        const c = this.center(a.id);
        this.particle(c.x + (Math.random() - 0.5) * 70, this.floor - Math.random() * 30, a.niebla, { vy: -0.03 - Math.random() * 0.04, life: 1200 + Math.random() * 800, size: 5 + Math.random() * 7, gravity: 0 });
      }
    }

    for (const e of [...this.effects]) {
      if (isProjectile(e)) {
        e.t += dt;
        const t = Math.min(1, e.t / e.ms);
        const x = e.x0 + (e.x1 - e.x0) * t;
        const y = e.y0 + (e.y1 - e.y0) * t - Math.sin(t * Math.PI) * (e.kind === "orb" ? 40 : 18);
        e.trail.push({ x, y });
        if (e.trail.length > 10) e.trail.shift();
        if (t >= 1) {
          this.effects.splice(this.effects.indexOf(e), 1);
          e.done();
        }
        continue;
      }
      e.life += dt;
      if (e.kind === "particle") {
        e.vy += e.gravity * dt;
        e.x += e.vx * dt;
        e.y += e.vy * dt;
      } else if (e.kind === "text") {
        e.y -= dt * 0.045;
      }
      if (e.life >= e.max) this.effects.splice(this.effects.indexOf(e), 1);
    }

    if (this.shakeTime > 0) this.shakeTime -= dt;
    else this.shakeMag = 0;
    if (this.flashTime > 0) this.flashTime -= dt;
  }

  private drawBackground() {
    const { ctx } = this;
    if (this.bg) {
      const iw = this.bg.w;
      const ih = this.bg.h;
      const s = Math.max(this.W / iw, this.H / ih);
      const w = iw * s;
      const h = ih * s;
      ctx.imageSmoothingEnabled = !this.bg.pixel;
      ctx.drawImage(this.bg.img, (this.W - w) / 2, (this.H - h) * 0.62, w, h);
    } else {
      const g = ctx.createLinearGradient(0, 0, 0, this.H);
      g.addColorStop(0, "#1b2a3a");
      g.addColorStop(1, "#0b1420");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, this.W, this.H);
    }
    if (this.bgDim > 0) {
      ctx.fillStyle = `rgba(8, 10, 24, ${this.bgDim})`;
      ctx.fillRect(0, 0, this.W, this.H);
    }
    const v = ctx.createRadialGradient(this.W / 2, this.H * 0.55, this.H * 0.35, this.W / 2, this.H * 0.55, this.W * 0.7);
    v.addColorStop(0, "rgba(0,0,0,0)");
    v.addColorStop(1, "rgba(0,0,0,0.55)");
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, this.W, this.H);
  }

  private drawActorTo(a: Actor) {
    const { ctx } = this;
    const unit = 64 * a.scale;
    const pad = unit; // las capas grandes (192 px) se salen 64 px por lado
    const size = unit + pad * 2;
    const x = Math.round(a.x + a.knock);
    const bob = a.anim === "combat_idle" || a.anim === "idle" ? Math.sin(a.bob / 420) * 1.5 : 0;
    const y = Math.round(this.floor - unit * 0.94 - a.lift + bob);
    const step = a.manualStep ?? a.step;

    const plain = !a.niebla && a.hitFlash <= 0 && a.alpha >= 1;
    if (plain) {
      drawActor(ctx, a.sprites, a.anim, step, a.dir, x, y, a.scale);
      return;
    }
    if (!a.buffer || a.buffer.width !== size) {
      a.buffer = document.createElement("canvas");
      a.buffer.width = size;
      a.buffer.height = size;
    }
    const b = a.buffer.getContext("2d");
    if (!b) return;
    b.globalCompositeOperation = "source-over";
    b.clearRect(0, 0, size, size);
    drawActor(b, a.sprites, a.anim, step, a.dir, pad, pad, a.scale);
    if (a.niebla) {
      b.globalCompositeOperation = "source-atop";
      b.globalAlpha = 0.32;
      b.fillStyle = a.niebla;
      b.fillRect(0, 0, size, size);
      b.globalAlpha = 1;
    }
    if (a.hitFlash > 0) {
      b.globalCompositeOperation = "source-atop";
      b.globalAlpha = Math.min(1, a.hitFlash / 120) * 0.85;
      b.fillStyle = "#ffffff";
      b.fillRect(0, 0, size, size);
      b.globalAlpha = 1;
    }
    b.globalCompositeOperation = "source-over";
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, a.alpha));
    if (a.niebla && !this.reduced) {
      ctx.shadowColor = a.niebla;
      ctx.shadowBlur = 22;
    }
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(a.buffer, x - pad, y - pad);
    ctx.restore();
  }

  private draw() {
    const { ctx } = this;
    ctx.save();
    if (this.shakeMag > 0 && this.shakeTime > 0) {
      const m = this.shakeMag * Math.min(1, this.shakeTime / 160);
      ctx.translate((Math.random() - 0.5) * m * 2, (Math.random() - 0.5) * m * 2);
    }
    this.drawBackground();
    ctx.translate(this.ox, 0);

    // Niebla al ras del suelo, detrás de los personajes.
    for (const e of this.effects) if (e.kind === "particle" && e.gravity === 0) this.drawParticle(e);

    for (const a of [...this.actors.values()].sort((p, q) => p.x - q.x)) this.drawActorTo(a);

    for (const e of this.effects) {
      if (e.kind === "particle" && e.gravity !== 0) this.drawParticle(e);
      else if (e.kind === "orb" || e.kind === "arrow") this.drawProjectile(e);
      else if (e.kind === "swoosh") this.drawSwoosh(e);
      else if (e.kind === "ring") this.drawRing(e);
    }
    for (const e of this.effects) if (e.kind === "text") this.drawText(e);
    ctx.restore();

    if (this.flashTime > 0) {
      ctx.fillStyle = this.flashColor;
      ctx.globalAlpha = (this.flashTime / this.flashMax) * 0.45;
      ctx.fillRect(0, 0, this.W, this.H);
      ctx.globalAlpha = 1;
    }
  }

  private drawParticle(p: Particle) {
    const { ctx } = this;
    const k = 1 - p.life / p.max;
    ctx.globalAlpha = Math.max(0, k) * (p.gravity === 0 ? 0.35 : 0.95);
    ctx.fillStyle = p.color;
    const s = Math.max(1, Math.round(p.size * (p.gravity === 0 ? 1 + (1 - k) : k)));
    ctx.fillRect(Math.round(p.x - s / 2), Math.round(p.y - s / 2), s, s);
    ctx.globalAlpha = 1;
  }

  private drawProjectile(e: Projectile) {
    const { ctx } = this;
    e.trail.forEach((pt, i) => {
      const k = (i + 1) / e.trail.length;
      ctx.globalAlpha = k * 0.6;
      ctx.fillStyle = e.color;
      const s = e.kind === "orb" ? 4 + k * 10 : 3;
      ctx.fillRect(Math.round(pt.x - s / 2), Math.round(pt.y - s / 2), s, s);
    });
    ctx.globalAlpha = 1;
    const head = e.trail.at(-1);
    if (!head) return;
    if (e.kind === "orb") {
      ctx.save();
      if (!this.reduced) { ctx.shadowColor = e.color; ctx.shadowBlur = 24; }
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(Math.round(head.x - 9), Math.round(head.y - 9), 18, 18);
      ctx.fillStyle = e.color;
      ctx.fillRect(Math.round(head.x - 6), Math.round(head.y - 6), 12, 12);
      ctx.restore();
    } else {
      ctx.strokeStyle = "#f3e2b8";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(head.x - 26, head.y);
      ctx.lineTo(head.x, head.y);
      ctx.stroke();
    }
  }

  private drawSwoosh(e: Swoosh) {
    const { ctx } = this;
    const t = e.life / e.max;
    ctx.save();
    ctx.globalAlpha = 1 - t;
    ctx.strokeStyle = e.color;
    ctx.lineCap = "square";
    if (e.thrust) {
      ctx.lineWidth = 6 * (1 - t) + 2;
      ctx.beginPath();
      ctx.moveTo(e.x - 70 + t * 30, e.y);
      ctx.lineTo(e.x + 40 + t * 30, e.y);
      ctx.stroke();
    } else {
      ctx.lineWidth = 10 * (1 - t) + 2;
      ctx.beginPath();
      const start = e.flip ? -0.2 * Math.PI : 0.8 * Math.PI;
      ctx.arc(e.x, e.y, 58 + t * 12, start, start + Math.PI * (0.25 + t * 0.6), e.flip);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawRing(e: Ring) {
    const { ctx } = this;
    const t = e.life / e.max;
    ctx.save();
    ctx.globalAlpha = (1 - t) * 0.9;
    ctx.strokeStyle = e.color;
    ctx.lineWidth = 8 * (1 - t) + 1;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.radius * (0.3 + t), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  private drawText(e: FloatText) {
    const { ctx } = this;
    const t = e.life / e.max;
    const pop = t < 0.12 ? 0.6 + (t / 0.12) * 0.55 : t < 0.2 ? 1.15 - ((t - 0.12) / 0.08) * 0.15 : 1;
    ctx.save();
    ctx.globalAlpha = t > 0.7 ? 1 - (t - 0.7) / 0.3 : 1;
    ctx.font = `bold ${Math.round(e.size * pop)}px ${this.font}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 6;
    ctx.strokeStyle = "#0a0d1f";
    ctx.strokeText(e.text, e.x, e.y);
    ctx.fillStyle = e.color;
    ctx.fillText(e.text, e.x, e.y);
    ctx.restore();
  }
}
