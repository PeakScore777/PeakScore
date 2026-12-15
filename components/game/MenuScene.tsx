"use client";

import { useEffect, useRef } from "react";
import { ANIM, drawActor, type ActorSprites, type GameAnim } from "@/lib/game/sprites";
import styles from "@/components/game/juego.module.css";

/**
 * Fondo del menú de pausa: una pelea de todos contra todos en pixel art.
 * Seis peleadores se buscan, se atacan y se hacen daño de verdad; el que se
 * queda sin vida cae (la misma animación de caída del juego) y desaparece, y
 * el ganador va por el siguiente. Cuando queda uno, celebra y empieza otra ronda.
 */

const ROSTER: { id: string; attack: GameAnim; hp: number }[] = [
  { id: "heroe", attack: "slash", hp: 7 },
  { id: "olvidadizo", attack: "slash", hp: 5 },
  { id: "lobo", attack: "slash", hp: 6 },
  { id: "esqueleto", attack: "slash", hp: 6 },
  { id: "minotauro", attack: "thrust", hp: 7 },
  { id: "orco", attack: "slash", hp: 7 },
];

type Fighter = {
  id: string; attack: GameAnim; x: number; dir: 1 | 2 | 3; hp: number; max: number;
  anim: GameAnim; animT: number; cooldown: number; knock: number; flash: number;
  state: "pelea" | "cae" | "fuera"; alpha: number; hitDone: boolean; target: number;
};

type Pop = { x: number; y: number; t: number; text: string; color: string };

export function MenuScene({ sprites }: { sprites: (id: string) => Promise<ActorSprites | null> }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const loader = useRef(sprites);

  useEffect(() => {
    const canvas = ref.current;
    const g = canvas?.getContext("2d");
    if (!canvas || !g) return;
    const loaded = new Map<string, ActorSprites | null>();
    let alive = true;
    ROSTER.forEach((r) => loader.current(r.id).then((s) => { if (alive) loaded.set(r.id, s); }).catch(() => undefined));

    const W = 480;
    const H = 270;
    canvas.width = W;
    canvas.height = H;
    g.imageSmoothingEnabled = false;
    const ground = 214;
    const hash = (n: number) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };

    let fighters: Fighter[] = [];
    let pops: Pop[] = [];
    let winnerTime = 0;
    let shake = 0;
    const newRound = () => {
      const order = [...ROSTER].sort(() => Math.random() - 0.5);
      fighters = order.map((r, i) => ({
        id: r.id, attack: r.attack, x: i < 3 ? 36 + i * 46 : W - 36 - (i - 3) * 46, dir: i < 3 ? 3 : 1, hp: r.hp, max: r.hp,
        anim: "combat_idle", animT: 0, cooldown: 400 + Math.random() * 800, knock: 0, flash: 0,
        state: "pelea", alpha: 1, hitDone: false, target: -1,
      }));
      winnerTime = 0;
    };
    newRound();

    const animMs = (a: GameAnim) => ANIM[a].frames.length * ANIM[a].ms;
    const nearestFoe = (i: number) => {
      let best = -1;
      let bd = Infinity;
      fighters.forEach((o, j) => {
        if (j === i || o.state !== "pelea") return;
        const d = Math.abs(o.x - fighters[i].x);
        if (d < bd) { bd = d; best = j; }
      });
      return best;
    };

    let raf = 0;
    let last = performance.now();
    const start = last;
    const frame = (now: number) => {
      const dt = Math.min(50, now - last);
      last = now;
      const t = now - start;

      // ---- Lógica de la pelea.
      const standing = fighters.filter((f) => f.state === "pelea");
      if (standing.length <= 1) {
        winnerTime += dt;
        const champ = standing[0];
        // Celebra de frente, como en el juego: manos a la cintura y brazos arriba.
        const celebrate: GameAnim = champ && loaded.get(champ.id)?.layers.emote?.length ? "emote" : "jump";
        if (champ && (champ.anim !== celebrate || champ.animT > animMs(celebrate) + 260)) {
          champ.anim = celebrate;
          champ.animT = 0;
          champ.dir = 2;
          for (let k = 0; k < 10; k++) pops.push({ x: champ.x + (Math.random() - 0.5) * 50, y: ground - 70 - Math.random() * 30, t: Math.random() * 300, text: "✦", color: ["#ffd23a", "#ff6ad5", "#7ad7ff", "#7dff8a"][k % 4] });
        }
        if (winnerTime > 5200) newRound();
      }
      fighters.forEach((f, i) => {
        f.animT += dt;
        f.knock *= 0.85;
        f.flash = Math.max(0, f.flash - dt);
        if (f.state === "cae") {
          if (f.animT > animMs("hurt") + 500) f.alpha -= dt / 600;
          if (f.alpha <= 0) f.state = "fuera";
          return;
        }
        if (f.state !== "pelea" || standing.length <= 1) {
          return;
        }
        const foeIndex = nearestFoe(i);
        if (foeIndex < 0) return;
        const foe = fighters[foeIndex];
        f.target = foeIndex;
        f.dir = foe.x > f.x ? 3 : 1;
        const dist = Math.abs(foe.x - f.x);
        const attacking = f.anim === f.attack && f.animT < animMs(f.attack);
        if (attacking) {
          // El golpe pega a mitad de la animación.
          if (!f.hitDone && f.animT > animMs(f.attack) * 0.5) {
            f.hitDone = true;
            if (Math.abs(foe.x - f.x) < 44 && foe.state === "pelea") {
              const crit = Math.random() < 0.2;
              const dmg = crit ? 2 : 1;
              foe.hp -= dmg;
              foe.flash = 140;
              foe.knock = (foe.x > f.x ? 1 : -1) * (crit ? 10 : 6);
              shake = crit ? 5 : 3;
              pops.push({ x: foe.x, y: ground - 62, t: 0, text: crit ? `-${dmg * 15}!` : `-${dmg * 15}`, color: crit ? "#ffe27a" : "#ffffff" });
              if (foe.hp <= 0) { foe.state = "cae"; foe.anim = "hurt"; foe.animT = 0; shake = 7; }
            }
          }
          return;
        }
        if (f.anim === f.attack) { f.anim = "combat_idle"; f.animT = 0; }
        if (dist > 36) {
          f.anim = "walk";
          f.x += (foe.x > f.x ? 1 : -1) * dt * 0.05;
        } else {
          if (f.anim === "walk") { f.anim = "combat_idle"; f.animT = 0; }
          f.cooldown -= dt;
          if (f.cooldown <= 0) {
            f.anim = f.attack;
            f.animT = 0;
            f.hitDone = false;
            f.cooldown = 700 + Math.random() * 900;
          }
        }
        // Que no se encimen.
        fighters.forEach((o, j) => {
          if (j === i || o.state !== "pelea") return;
          if (Math.abs(o.x - f.x) < 22) f.x += (f.x < o.x ? -1 : 1) * dt * 0.04;
        });
        // Los dos últimos pelean a un lado, no detrás del menú.
        if (standing.length <= 2) {
          const mean = standing.reduce((a, o) => a + o.x, 0) / standing.length;
          const side = mean < W / 2 ? W * 0.17 : W * 0.83;
          const mine = side + (f.x < foe.x ? -20 : 20);
          if (Math.abs(mine - f.x) > 4) f.x += Math.sign(mine - f.x) * dt * 0.05;
        }
        f.x = Math.max(24, Math.min(W - 24, f.x));
      });
      pops = pops.filter((p) => (p.t += dt) < 900);
      shake = Math.max(0, shake - dt * 0.02);

      // ---- Dibujo.
      g.setTransform(1, 0, 0, 1, shake ? (Math.random() - 0.5) * shake : 0, shake ? (Math.random() - 0.5) * shake : 0);
      const sky = g.createLinearGradient(0, 0, 0, ground);
      sky.addColorStop(0, "#5fb4f0");
      sky.addColorStop(1, "#c8ecf6");
      g.fillStyle = sky;
      g.fillRect(-10, -10, W + 20, H + 20);
      g.fillStyle = "#ffffff";
      for (let i = 0; i < 6; i++) {
        const x = ((hash(i) * 600 + t * (0.006 + hash(i + 9) * 0.01)) % 640) - 80;
        const y = 20 + hash(i + 3) * 60;
        for (const [dx, dy, w, h] of [[0, 6, 40, 8], [8, 0, 24, 8], [18, 2, 18, 8]]) g.fillRect(Math.round(x + dx), Math.round(y + dy), w, h);
      }
      g.fillStyle = "#8ccf9a";
      for (let x = 0; x < W; x++) {
        const hgt = 40 + Math.sin(x / 40) * 12 + Math.sin(x / 13) * 4;
        g.fillRect(x, ground - hgt, 1, hgt);
      }
      for (let i = 0; i < 9; i++) {
        const x = Math.round(hash(i + 20) * W);
        const h = 26 + hash(i + 30) * 24;
        g.fillStyle = "#5aa86a";
        for (let k = 0; k < h; k++) g.fillRect(x - Math.round((k / h) * 9), ground - 10 - h + k, Math.round((k / h) * 18) + 1, 1);
        g.fillStyle = "#6a4a2a";
        g.fillRect(x - 1, ground - 12, 3, 4);
      }
      g.fillStyle = "#6a3a5a";
      g.fillRect(-10, ground + 8, W + 20, H - ground);
      for (let y = ground + 8; y < H; y += 4) for (let x = (y % 8 ? 2 : 0); x < W; x += 9) {
        g.fillStyle = hash(x * 3 + y) > 0.5 ? "#8a5a6a" : "#523048";
        g.fillRect(x, y, 3, 2);
      }
      g.fillStyle = "#4a9a3a";
      g.fillRect(-10, ground, W + 20, 9);
      g.fillStyle = "#7ac85a";
      g.fillRect(-10, ground, W + 20, 3);

      for (const f of [...fighters].sort((a, b) => (a.state === "pelea" ? 1 : 0) - (b.state === "pelea" ? 1 : 0))) {
        const s = loaded.get(f.id);
        if (!s || f.state === "fuera") continue;
        let anim = f.anim;
        if (f.state === "cae" && !s.layers.hurt?.length) {
          // Sin animación de caída: se desploma de lado, pegado al piso.
          const k = Math.min(1, f.animT / 380);
          const side = f.dir === 3 ? -1 : 1;
          g.save();
          g.globalAlpha = Math.max(0, f.alpha);
          g.translate(Math.round(f.x), ground + 4);
          g.rotate(side * k * Math.PI / 2);
          drawActor(g, s, s.layers.combat_idle ? "combat_idle" : "idle", 0, f.dir, -32, -62, 1);
          g.restore();
          g.globalAlpha = 1;
          continue;
        }
        if (!s.layers[anim]) anim = s.layers.combat_idle ? "combat_idle" : "idle";
        const spec = ANIM[anim];
        const step = spec.loop ? Math.floor(f.animT / spec.ms) : Math.min(spec.frames.length - 1, Math.floor(f.animT / spec.ms));
        const x = Math.round(f.x + f.knock - 32);
        const lift = anim === "jump" && f.state !== "cae" ? Math.sin(Math.min(1, f.animT / animMs("jump")) * Math.PI) * 18 : 0;
        g.globalAlpha = Math.max(0, f.alpha) * 0.3;
        g.fillStyle = "#000";
        g.fillRect(Math.round(f.x - 12), ground + 1, 24, 3);
        g.globalAlpha = Math.max(0, f.alpha);
        drawActor(g, s, anim, step, f.state === "cae" ? 2 : f.dir, x, Math.round(ground - 58 - lift), 1);
        if (f.flash > 0) {
          g.globalCompositeOperation = "lighter";
          g.globalAlpha = f.flash / 140;
          drawActor(g, s, anim, step, f.dir, x, Math.round(ground - 58 - lift), 1);
          g.globalCompositeOperation = "source-over";
        }
        g.globalAlpha = 1;
        // Barra de vida sobre la cabeza.
        if (f.state === "pelea") {
          g.fillStyle = "#120a10";
          g.fillRect(Math.round(f.x - 13), ground - 66, 26, 5);
          g.fillStyle = f.hp / f.max > 0.4 ? "#4fd06a" : "#ef3a55";
          g.fillRect(Math.round(f.x - 12), ground - 65, Math.round(24 * Math.max(0, f.hp / f.max)), 3);
        }
      }
      g.font = "bold 12px monospace";
      g.textAlign = "center";
      for (const p of pops) {
        g.globalAlpha = 1 - p.t / 900;
        g.fillStyle = "#120a10";
        g.fillText(p.text, p.x + 1, p.y - p.t / 30 + 1);
        g.fillStyle = p.color;
        g.fillText(p.text, p.x, p.y - p.t / 30);
      }
      g.globalAlpha = 1;
      const winner = standing.length === 1 ? standing[0] : null;
      if (winner && winnerTime > 300) {
        g.font = "bold 18px monospace";
        g.fillStyle = "#120a10";
        g.fillText("¡VICTORIA!", winner.x + 2, ground - 92);
        g.fillStyle = "#ffd23a";
        g.fillText("¡VICTORIA!", winner.x, ground - 94);
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => { alive = false; cancelAnimationFrame(raf); };
  }, []);

  return <canvas ref={ref} className={styles.menuScene} aria-hidden="true" />;
}
