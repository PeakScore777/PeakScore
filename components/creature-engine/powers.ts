import { Group, Vector3 } from "three";

import { findPower, type Power, type PowerId } from "@/lib/creature/powers";
import type { ActionName } from "./animator";
import { Blade, Breath, Fireball, Minis, Shield, Streaks, Tornado, Wave, Wisps } from "./effects";
import type { Particles } from "./particles";
import { clamp, mix, smoothstep } from "./sdf";
import type { SoundBoard } from "./sound";

const FIRE = ["#ffd23a", "#ff9a1e", "#ff5a14", "#f0350c"] as const;

/** Lo que el poder necesita saber del cuerpo en cada cuadro. */
export interface CastContext {
  time: number;
  dt: number;
  /** Centro del cuerpo y punto de lanzamiento, en el espacio de la escena. */
  center: Vector3;
  hands: Vector3;
  mouth: Vector3;
  /** Hacia dónde mira la boca, giro sobre Y. */
  heading: number;
  height: number;
  reach: number;
  reduced: boolean;
}

/** Lo que el poder le pide al cuerpo. */
export interface CastBody {
  x: number;
  y: number;
  yaw: number;
  roll: number;
  walk: number;
  flight: number;
  heat: number;
  /** Boca abierta: rugido, aullido o canto. */
  roar: number;
  /** Tamaño del cuerpo: 0 desaparece (teletransporte y renacimiento). */
  size: number;
  /** Silueta de luz. */
  white: number;
}
const still = (): CastBody => ({ x: 0, y: 0, yaw: 0, roll: 0, walk: 0, flight: 0, heat: 0, roar: 0, size: 1, white: 0 });

const ACTION: Record<PowerId, ActionName> = { bola: "cast", escudo: "guard", velocidad: "dash", tornado: "whirl", vuelo: "soar", aliento: "inhale",
  teletransporte: "guard", espada: "slash", duplicacion: "dance", explosion: "nova", burbujas: "dance", fuegos: "guard", aullido: "howl", rugido: "howl", renacer: "rebirth" };

/**
 * Lanza un poder a la vez: preparación, efecto, espera y recuperación. Se puede
 * cancelar en cualquier momento; el efecto se apaga y el cuerpo vuelve suave.
 */
export class PowerCaster {
  readonly root = new Group();
  private active: { power: Power; time: number; fired: boolean; hit: boolean } | null = null;
  private readonly cooldowns = new Map<PowerId, number>();
  private readonly ball = new Fireball();
  private readonly shield = new Shield();
  private readonly tornado = new Tornado();
  private readonly breath = new Breath();
  private readonly streaks = new Streaks();
  private readonly nova = new Wave(true);
  private readonly rings = new Wave(false);
  private readonly blade = new Blade();
  private readonly minis = new Minis(4);
  private readonly wisps = new Wisps(9);
  private readonly effects = [this.ball, this.shield, this.tornado, this.breath, this.streaks, this.nova, this.rings, this.blade, this.minis, this.wisps];
  private readonly from = new Vector3();
  private readonly to = new Vector3();
  private readonly at = new Vector3();
  private fade = 0;
  private last = still();
  private touched = 0;

  constructor(private readonly particles: Particles, private readonly sound: SoundBoard) {
    this.root.add(...this.effects.map((effect) => effect.root));
  }

  get casting(): PowerId | null {
    return this.active?.power.id ?? null;
  }
  readonly remaining = (id: PowerId) => this.cooldowns.get(id) ?? 0;

  /** Devuelve el gesto que debe acompañarlo, o null si aún no puede. */
  start(id: PowerId): ActionName | null {
    const power = findPower(id);
    if (!power || this.active || this.remaining(id) > 0) return null;
    this.active = { power, time: 0, fired: false, hit: false };
    this.fade = 1;
    this.sound.play(({ bola: "fireball", escudo: "shield", velocidad: "dash", tornado: "wind", vuelo: "wings", aliento: "roar", teletransporte: "wind", espada: "ignite", duplicacion: "jump", explosion: "charge", burbujas: "ignite", fuegos: "shield", aullido: "howl", rugido: "roar", renacer: "evolve" } as const)[id]);
    return ACTION[id];
  }

  cancel() {
    if (!this.active) return;
    this.cooldowns.set(this.active.power.id, this.active.power.cooldown);
    this.active = null;
  }

  /** Tocar a la criatura con el escudo activo lo hace vibrar. */
  strike() {
    if (this.casting !== "escudo") return false;
    this.touched = 1;
    this.sound.play("shield", 0.6);
    return true;
  }

  update(c: CastContext): CastBody {
    for (const [id, left] of this.cooldowns) {
      if (left <= c.dt) this.cooldowns.delete(id);
      else this.cooldowns.set(id, left - c.dt);
    }
    const run = this.active;
    this.touched = Math.max(0, this.touched - c.dt * 2.2);
    if (!run) {
      // Tras acabar o cancelar, todo se desvanece y el cuerpo regresa.
      this.fade = Math.max(0, this.fade - c.dt * 5);
      for (const effect of this.effects) if (effect.root.visible) effect.show(c.time, Math.min(effect.uniforms.uAlpha.value, this.fade));
      const k = Math.exp(-c.dt * 7), body = this.last;
      for (const key of Object.keys(body) as (keyof CastBody)[]) {
        const rest = key === "size" ? 1 : 0, off = (body[key] - rest) * k;
        body[key] = rest + (Math.abs(off) < 0.001 ? 0 : off);
      }
      return body;
    }
    run.time += c.dt;
    const t = run.time, body = still();
    if (run.power.id === "bola") this.throwBall(c, run, t);
    else if (run.power.id === "escudo") {
      const grow = smoothstep(0.1, 0.55, t), out = smoothstep(3.1, 3.5, t);
      this.shield.root.position.copy(c.center);
      const pop = 1 + Math.sin(clamp(t / 0.6) * Math.PI) * 0.12 + this.touched * Math.sin(c.time * 40) * 0.02 + out * 0.25;
      this.shield.root.scale.set(c.height * 0.72, c.height * 0.68, c.height * 0.72).multiplyScalar(Math.max(0.01, grow * pop));
      this.shield.uniforms.uHit.value = this.touched;
      this.shield.show(c.time, grow * (1 - out));
      body.heat = 0.4 * grow * (1 - out);
      if (!run.fired && t > 0.45) {
        run.fired = true;
        this.particles.burst({ at: [c.center.x, c.center.y, 0.2], count: 34, colors: FIRE, speed: 2.4, spread: c.height * 0.6, life: 0.6, size: 0.05 });
      }
    } else if (run.power.id === "velocidad") {
      const k = clamp((t - 0.38) / 1.6), angle = k * Math.PI * 2 * (c.reduced ? 0 : 1);
      const speed = Math.cos(angle) * (k > 0 && k < 1 ? 1 : 0);
      body.x = Math.sin(angle) * c.reach * 0.72;
      body.yaw = Math.sign(speed) * 1.15 * smoothstep(0, 0.25, Math.abs(speed));
      body.walk = k > 0 && k < 1 ? 1 : 0;
      body.heat = body.walk * 0.45;
      this.streaks.root.position.set(c.center.x - Math.sign(speed || 1) * 0.3, c.center.y - c.height * 0.5, 0);
      this.streaks.root.scale.set(Math.sign(speed || 1) * (0.5 + Math.abs(speed)), c.height / 1.5, 1);
      this.streaks.show(c.time, body.walk * Math.min(1, Math.abs(speed) * 1.5));
      if (body.walk && Math.random() < c.dt * 60) this.particles.burst({ at: [c.center.x, 0.08, 0], count: 2, colors: FIRE, speed: 0.6, up: 0.4, spread: 0.15, life: 0.5, size: 0.06 });
    } else if (run.power.id === "tornado") {
      const k = smoothstep(0.25, 0.9, t) * (1 - smoothstep(2.7, 3.3, t));
      this.tornado.root.position.set(c.center.x, 0, 0);
      this.tornado.root.scale.set(c.height * 0.62 * (0.4 + k * 0.6), c.height * 1.32 * Math.max(0.05, k), c.height * 0.62 * (0.4 + k * 0.6));
      this.tornado.show(c.time, k);
      body.y = 0.3 * k;
      body.heat = 0.5 * k;
      if (Math.random() < c.dt * 50 * k) { const a = Math.random() * 6.28; this.particles.burst({ at: [c.center.x + Math.cos(a) * 0.9, 0.1, Math.sin(a) * 0.9], count: 2, colors: FIRE, speed: 0.3, up: 2.4, life: 0.9, size: 0.055 }); }
    } else if (run.power.id === "vuelo") {
      const k = smoothstep(0.3, 1, t) * (1 - smoothstep(4.1, 4.9, t)), a = (t - 0.5) * 1.75;
      body.y = k * (0.62 + Math.sin(t * 2.6) * 0.1) + Math.max(0, Math.sin(t * 11)) * 0.03 * k;
      body.x = Math.sin(a) * c.reach * 0.42 * k;
      body.roll = -Math.cos(a) * 0.24 * k;
      body.yaw = Math.cos(a) * 0.45 * k;
      body.flight = smoothstep(0.05, 0.35, t) * (1 - smoothstep(4.3, 5, t));
      body.heat = 0.25 * k;
      if (Math.random() < c.dt * 40 * k) this.particles.burst({ at: [c.center.x + (Math.random() - 0.5) * 1.4, c.center.y - 0.1, -0.2], count: 1, colors: FIRE, speed: 0.2, up: -0.5, life: 0.9, size: 0.05 });
    } else if (run.power.id !== "aliento") this.special(run.power.id, c, run, t, body);
    else {
      body.roar = smoothstep(0.8, 1, t) * (1 - smoothstep(2.3, 2.7, t));
      const fire = smoothstep(0.86, 1.04, t) * (1 - smoothstep(2.2, 2.55, t));
      body.x = -c.reach * 0.55 * smoothstep(0, 0.5, t) * (1 - smoothstep(2.4, 2.9, t));
      body.yaw = 0.62 * smoothstep(0, 0.4, t) * (1 - smoothstep(2.5, 2.9, t));
      body.heat = Math.max(0.55 * smoothstep(0.1, 0.8, t) * (1 - smoothstep(2.2, 2.7, t)), fire);
      this.breath.root.position.copy(c.mouth);
      this.breath.root.rotation.y = c.heading;
      this.breath.root.scale.set(0.95, 0.95, Math.max(0.05, fire * (0.85 + Math.sin(c.time * 23) * 0.06)));
      this.breath.show(c.time, fire);
      if (Math.random() < c.dt * 60 * fire) {
        this.at.set(Math.sin(c.heading), 0, Math.cos(c.heading));
        const d = 0.4 + Math.random() * 1.1;
        this.particles.burst({ at: [c.mouth.x + this.at.x * d, c.mouth.y + d * 0.1, c.mouth.z + this.at.z * d], count: 2, colors: FIRE, speed: 0.9, up: 0.5, spread: 0.2, life: 0.7, size: 0.06 });
      }
    }
    this.last = body;
    if (t >= run.power.seconds) {
      this.cooldowns.set(run.power.id, run.power.cooldown);
      this.active = null;
    }
    return body;
  }

  dispose() {
    for (const effect of this.effects) effect.dispose();
  }

  /** Poderes añadidos en la versión 6: cada uno tiene su tiempo de carga, su efecto y su cierre. */
  private special(id: PowerId, c: CastContext, run: { fired: boolean; hit: boolean }, t: number, body: CastBody) {
    const at = (x: number, y: number, z: number): [number, number, number] => [c.center.x + x, c.center.y + y, z];
    const once = (after: number, act: () => void) => { if (!run.fired && t > after) { run.fired = true; act(); } };
    const h = c.height;
    if (id === "teletransporte") {
      const out = smoothstep(0.5, 0.85, t), back = smoothstep(1.25, 1.55, t), side = c.reach * 0.62;
      // Mientras no se ve, cruza la escena; al final vuelve al centro caminando.
      body.x = t < 1.05 ? 0 : side * (1 - smoothstep(1.75, 2.55, t));
      body.size = Math.max(0.001, 1 - out + back);
      body.white = Math.max(smoothstep(0.2, 0.6, t) * (1 - back), 0);
      body.walk = smoothstep(1.75, 1.9, t) * (1 - smoothstep(2.4, 2.6, t));
      body.yaw = -0.9 * body.walk;
      if (t > 0.35 && t < 0.9 && Math.random() < c.dt * 90) this.particles.burst({ at: at(0, 0, 0), count: 4, colors: FIRE, speed: 1.4, up: 0.8, spread: h * 0.4, life: 0.8, size: 0.06 });
      once(1.2, () => { this.sound.play("ignite"); this.particles.burst({ at: at(side, 0, 0), count: 70, colors: FIRE, speed: 1.9, spread: h * 0.35, life: 0.7, size: 0.07, gather: true }); });
    } else if (id === "espada") {
      const grow = smoothstep(0.25, 0.7, t) * (1 - smoothstep(2.5, 2.9, t)), first = smoothstep(0.95, 1.2, t), second = smoothstep(1.6, 1.85, t);
      this.blade.root.position.copy(c.hands).add(this.at.set(0.2 - 0.5 * first + 0.5 * second, 0.05, 0.05));
      this.blade.root.rotation.set(0.25, 0, -0.5 + first * 2.4 - second * 2.4);
      this.blade.root.scale.setScalar(Math.max(0.01, grow) * h * 0.62);
      this.blade.show(c.time, grow);
      body.yaw = 0.35 - 0.9 * first + 0.9 * second;
      body.heat = 0.35 * grow;
      const cut = Math.max(Math.sin(first * Math.PI), Math.sin(second * Math.PI));
      if (Math.random() < c.dt * 120 * cut) this.particles.burst({ at: [c.hands.x + (Math.random() - 0.5) * 1.1, c.hands.y + 0.3 + Math.random() * 0.4, 0.5], count: 2, colors: FIRE, speed: 0.7, life: 0.5, size: 0.05 });
      once(1, () => this.sound.play("dash"));
    } else if (id === "duplicacion") {
      const k = smoothstep(0.3, 0.8, t) * (1 - smoothstep(4, 4.5, t));
      this.minis.root.position.set(c.center.x, 0, 0);
      this.minis.pose((i, mesh) => {
        const a = (i / 4) * Math.PI * 2 + t * 0.7, hop = Math.abs(Math.sin(t * 6.4 + i * 1.3));
        mesh.position.set(Math.cos(a) * h * 0.72 * k, hop * 0.22 * k, Math.sin(a) * h * 0.42 * k + 0.12);
        mesh.scale.set(0.34, 0.34 * (0.86 + hop * 0.24), 0.34).multiplyScalar(Math.max(0.001, k));
        mesh.rotation.y = Math.sin(t * 2 + i) * 0.25;
      });
      this.minis.show(c.time, k > 0.02 ? 1 : 0);
      once(0.45, () => this.particles.burst({ at: at(0, 0, 0.2), count: 40, colors: FIRE, speed: 2, life: 0.6, size: 0.05 }));
    } else if (id === "explosion") {
      const gather = smoothstep(0.1, 1.05, t) * (1 - smoothstep(1.1, 1.2, t)), boom = clamp((t - 1.12) / 0.55), out = smoothstep(1.5, 2.4, t);
      body.heat = gather + (1 - boom) * smoothstep(1.1, 1.15, t);
      body.white = gather * 0.75;
      body.size = 1 - gather * 0.16;
      body.y = 0.3 * smoothstep(1.1, 1.3, t) * (1 - smoothstep(1.5, 1.9, t));
      if (gather > 0.1 && Math.random() < c.dt * 80) this.particles.burst({ at: at(0, 0, 0), count: 3, colors: FIRE, speed: 2.6, life: 0.5, size: 0.05, gather: true });
      this.nova.root.position.set(c.center.x, c.center.y, -0.35);
      this.nova.root.rotation.z = c.time * 0.3;
      this.nova.root.scale.setScalar(Math.max(0.01, h * (0.4 + boom * 1.15)));
      this.nova.show(c.time, smoothstep(1.1, 1.18, t) * (1 - out));
      once(1.12, () => { this.sound.play("blast"); this.particles.burst({ at: at(0, 0, 0), count: 120, colors: ["#fff6c0", "#ffd23a", "#ff9a1e"], speed: 4.2, life: 1, size: 0.08 }); });
    } else if (id === "burbujas") {
      const k = smoothstep(0.2, 0.7, t) * (1 - smoothstep(2.7, 3.1, t));
      this.wisps.root.position.set(c.center.x, 0, 0);
      this.wisps.pose((i, mesh) => {
        const p = (t * 0.62 + i * 0.37) % 1, a = i * 2.4;
        mesh.position.set(Math.cos(a) * h * 0.9, p * h * 1.5, Math.sin(a) * h * 0.5);
        mesh.scale.setScalar(Math.max(0.001, k * (0.05 + 0.09 * Math.sin(p * Math.PI)) * (p > 0.92 ? 1.6 : 1)));
      });
      this.wisps.show(c.time, k);
      body.heat = 0.5 * k;
      if (Math.random() < c.dt * 16 * k) { const a = Math.random() * 6.28; this.particles.burst({ at: [c.center.x + Math.cos(a) * h * 0.9, h * 1.2, Math.sin(a) * 0.4], count: 7, colors: FIRE, speed: 0.9, gravity: 2, life: 0.5, size: 0.045 }); }
    } else if (id === "fuegos") {
      const k = smoothstep(0.2, 0.9, t) * (1 - smoothstep(3.6, 4.1, t)), fly = smoothstep(2.9, 3.6, t);
      this.wisps.root.position.set(c.center.x, c.center.y, 0);
      this.wisps.pose((i, mesh) => {
        const a = (i / 9) * Math.PI * 2 + t * 1.5, r = h * (0.72 + fly * 0.5);
        mesh.position.set(Math.cos(a) * r, Math.sin(t * 2.2 + i * 1.1) * 0.12 + h * (0.12 + fly * 0.5), Math.sin(a) * r * 0.62);
        mesh.scale.setScalar(Math.max(0.001, k * (0.085 + 0.012 * Math.sin(t * 9 + i))));
      });
      this.wisps.show(c.time, k);
      body.heat = 0.35 * k;
      once(3.1, () => this.particles.burst({ at: at(0, h * 0.4, 0), count: 60, colors: ["#fff1cf", "#ff9a2a", "#ff4a1a"], speed: 1.8, up: 1, spread: h * 0.6, life: 1, size: 0.06 }));
    } else if (id === "aullido" || id === "rugido") {
      const lion = id === "rugido", k = smoothstep(0.6, 0.8, t) * (1 - smoothstep(2.1, 2.6, t));
      body.roar = k;
      body.heat = lion ? smoothstep(0.1, 0.9, t) * (1 - smoothstep(2, 2.7, t)) : 0.4 * k;
      this.rings.root.position.copy(c.mouth);
      if (lion) this.rings.root.rotation.set(0, c.heading, 0);
      else this.rings.root.rotation.set(-Math.PI / 2.4, 0, 0);
      this.rings.root.scale.setScalar(h * (lion ? 0.85 : 1.05) * (0.5 + 0.5 * k));
      this.rings.show(c.time, k * 0.9);
      if (lion) {
        this.nova.root.position.set(c.center.x, c.center.y + h * 0.12, -0.5);
        this.nova.root.rotation.z = c.time * 0.25;
        this.nova.root.scale.setScalar(h * 0.95 * (0.6 + 0.4 * k));
        this.nova.show(c.time, k * 0.8);
      } else if (Math.random() < c.dt * 34 * k) { const a = Math.random() * 6.28; this.particles.burst({ at: [c.center.x + Math.cos(a) * h * 0.8, 0.06, Math.sin(a) * h * 0.6], count: 2, colors: FIRE, speed: 0.2, up: 1.9, life: 1.1, size: 0.055 }); }
    } else {
      // Renacimiento: se pliega, brilla, se vuelve silueta, estalla en plumas de luz y reaparece con las alas abiertas.
      const glow = smoothstep(0.2, 1.3, t), gone = smoothstep(1.5, 1.85, t), born = smoothstep(2.4, 2.75, t), end = smoothstep(3, 3.8, t);
      body.white = Math.max(glow * (1 - born), born * (1 - end));
      body.heat = glow * (1 - end);
      body.size = Math.max(0.001, 1 - gone + born * (1 + Math.sin(clamp((t - 2.4) / 0.6) * Math.PI) * 0.1));
      body.y = 0.5 * born * (1 - smoothstep(3.6, 4.7, t)) + Math.sin(t * 9) * 0.02 * born;
      body.flight = born * (1 - smoothstep(4.2, 4.9, t)) * 0.75;
      body.roar = born * (1 - smoothstep(3.1, 3.5, t));
      this.nova.root.position.set(c.center.x, c.center.y, -0.4);
      this.nova.root.rotation.z = c.time * 0.3;
      this.nova.root.scale.setScalar(h * (0.15 + smoothstep(1.6, 2.6, t) * 0.95));
      this.nova.show(c.time, smoothstep(1.4, 1.7, t) * (1 - smoothstep(2.7, 3.5, t)));
      if (t > 1 && t < 2.3 && Math.random() < c.dt * 70) this.particles.burst({ at: at(0, 0, 0), count: 3, colors: ["#fff6c0", "#ffd23a", "#ff8a14"], speed: 2, life: 0.7, size: 0.06, gather: true });
      if (!run.hit && t > 1.6) { run.hit = true; this.particles.burst({ at: at(0, 0, 0), count: 50, colors: FIRE, speed: 1.2, up: 1.2, life: 1.3, size: 0.07 }); }
      once(2.4, () => { this.sound.play("wings"); this.particles.confetti(at(0, 0.2, 0), 70, ["#ffe37a", "#ff9a14", "#f0431a", "#fff6c0"], 2.6); });
    }
  }

  private throwBall(c: CastContext, run: { fired: boolean; hit: boolean }, t: number) {
    if (t < 0.95) {
      const k = smoothstep(0.12, 0.8, t);
      this.ball.place(c.hands, 0.04 + 0.15 * k + Math.sin(c.time * 26) * 0.008);
      this.ball.show(c.time, k);
      if (Math.random() < c.dt * 46) this.particles.burst({ at: [c.hands.x, c.hands.y, c.hands.z], count: 2, colors: FIRE, speed: 1.6, life: 0.45, size: 0.045, gather: true });
      this.from.copy(c.hands);
      this.to.set(clamp(c.reach * 1.05, 0.7, 1.7), c.height * 1.02, -0.5);
      return;
    }
    run.fired = true;
    const k = clamp((t - 0.95) / 0.62);
    if (k < 1) {
      this.at.lerpVectors(this.from, this.to, k);
      this.at.y += Math.sin(k * Math.PI) * 0.42;
      this.ball.place(this.at, mix(0.19, 0.27, k));
      this.ball.show(c.time, 1);
      if (Math.random() < c.dt * 120) this.particles.burst({ at: [this.at.x, this.at.y, this.at.z], count: 2, colors: FIRE, speed: 0.4, spread: 0.14, life: 0.55, size: 0.08 });
      return;
    }
    if (!run.hit) {
      run.hit = true;
      this.sound.play("blast");
      this.particles.burst({ at: [this.to.x, this.to.y, this.to.z], count: 74, colors: FIRE, speed: 2.7, spread: 0.12, gravity: 1.6, life: 0.95, size: 0.085 });
    }
    const boom = clamp((t - 1.57) / 0.32);
    this.ball.place(this.to, 0.27 + boom * 0.45);
    this.ball.show(c.time, (1 - boom) * 0.9);
  }
}
