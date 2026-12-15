"use client";

import { useEffect, useRef } from "react";
import { ANIM, drawActor, type ActorSprites, type GameAnim } from "@/lib/game/sprites";
import styles from "@/components/game/juego.module.css";

/**
 * Fondo del menú de pausa: un paisaje de plataformas en pixel art (cielo,
 * nubes, colinas, pinos y suelo de tierra) con varias peleas en bucle, como
 * la pantalla de un juego de lucha.
 */

type Fighter = { id: string; x: number; dir: 1 | 3; attack: GameAnim; phase: number; offset: number };

const PAIRS: [string, string, GameAnim, GameAnim][] = [
  ["heroe", "olvidadizo", "slash", "slash"],
  ["lobo", "calavera", "slash", "thrust"],
  ["orco", "esqueleto", "slash", "slash"],
  ["minotauro", "licantropo", "thrust", "slash"],
];

const CYCLE = 2600;

export function MenuScene({ sprites }: { sprites: (id: string) => Promise<ActorSprites | null> }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const loader = useRef(sprites);

  useEffect(() => {
    const canvas = ref.current;
    const g = canvas?.getContext("2d");
    if (!canvas || !g) return;
    const loaded = new Map<string, ActorSprites | null>();
    let alive = true;
    const ids = [...new Set(PAIRS.flatMap(([a, b]) => [a, b]))];
    ids.forEach((id) => loader.current(id).then((s) => { if (alive) loaded.set(id, s); }).catch(() => undefined));

    // Paisaje a resolución baja, escalado nítido.
    const W = 480;
    const H = 270;
    canvas.width = W;
    canvas.height = H;
    g.imageSmoothingEnabled = false;
    const ground = 214;

    const fighters: Fighter[] = [];
    PAIRS.forEach(([a, b, atkA, atkB], i) => {
      const cx = 60 + i * 118;
      fighters.push({ id: a, x: cx - 34, dir: 3, attack: atkA, phase: 0, offset: i * 650 });
      fighters.push({ id: b, x: cx + 34, dir: 1, attack: atkB, phase: 1, offset: i * 650 });
    });

    const hash = (n: number) => {
      const x = Math.sin(n * 127.1) * 43758.5453;
      return x - Math.floor(x);
    };

    let raf = 0;
    const start = performance.now();
    const draw = (now: number) => {
      const t = now - start;
      // Cielo.
      const sky = g.createLinearGradient(0, 0, 0, ground);
      sky.addColorStop(0, "#5fb4f0");
      sky.addColorStop(1, "#c8ecf6");
      g.fillStyle = sky;
      g.fillRect(0, 0, W, H);
      // Nubes que se mueven.
      g.fillStyle = "#ffffff";
      for (let i = 0; i < 6; i++) {
        const x = ((hash(i) * 600 + t * (0.006 + hash(i + 9) * 0.01)) % 640) - 80;
        const y = 20 + hash(i + 3) * 60;
        for (const [dx, dy, w, h] of [[0, 6, 40, 8], [8, 0, 24, 8], [18, 2, 18, 8]]) g.fillRect(Math.round(x + dx), Math.round(y + dy), w, h);
      }
      // Colinas lejanas y pinos.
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
      // Suelo: pasto y tierra con piedritas.
      g.fillStyle = "#6a3a5a";
      g.fillRect(0, ground + 8, W, H - ground);
      for (let y = ground + 8; y < H; y += 4) for (let x = (y % 8 ? 2 : 0); x < W; x += 9) {
        g.fillStyle = hash(x * 3 + y) > 0.5 ? "#8a5a6a" : "#523048";
        g.fillRect(x, y, 3, 2);
      }
      g.fillStyle = "#4a9a3a";
      g.fillRect(0, ground, W, 9);
      g.fillStyle = "#7ac85a";
      g.fillRect(0, ground, W, 3);
      for (let x = 0; x < W; x += 4) { g.fillStyle = "#3a7a2a"; g.fillRect(x, ground + 8, 2, 2 + (x % 3)); }

      // Peleadores.
      for (const f of fighters) {
        const s = loaded.get(f.id);
        if (!s) continue;
        const local = ((t + f.offset + f.phase * (CYCLE / 2)) % (CYCLE * 2)) / CYCLE;
        let anim: GameAnim = "combat_idle";
        let step = Math.floor(t / 380);
        let dx = 0;
        if (local < 0.5) {
          // Ataca: avanza un poco y lanza el golpe.
          anim = f.attack;
          const k = local / 0.5;
          step = Math.floor(k * ANIM[anim].frames.length);
          dx = Math.sin(k * Math.PI) * 10 * (f.dir === 3 ? 1 : -1);
        } else if (local > 1 && local < 1.3) {
          // Recibe el golpe del rival.
          anim = "hurt";
          step = Math.min(2, Math.floor(((local - 1) / 0.3) * 3));
          dx = (f.dir === 3 ? -1 : 1) * 4;
        }
        if (!s.layers[anim]) anim = s.layers.combat_idle ? "combat_idle" : "idle";
        g.fillStyle = "rgba(0,0,0,0.25)";
        g.fillRect(Math.round(f.x + dx - 12), ground + 1, 24, 3);
        drawActor(g, s, anim, step, anim === "hurt" ? 2 : f.dir, Math.round(f.x + dx - 32), ground - 58, 1);
        if (local > 1 && local < 1.08) {
          g.fillStyle = "#fff4b0";
          for (let k = 0; k < 6; k++) g.fillRect(Math.round(f.x + (hash(k + f.x) - 0.5) * 20), Math.round(ground - 34 + (hash(k * 7 + f.x) - 0.5) * 20), 2, 2);
        }
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => { alive = false; cancelAnimationFrame(raf); };
  }, []);

  return <canvas ref={ref} className={styles.menuScene} aria-hidden="true" />;
}
