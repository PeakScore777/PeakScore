"use client";

import { useEffect, useRef } from "react";
import type { Unidad } from "@/lib/game/clanes/ejercito";

/**
 * Soldado en pixel art. Usa los sprites de personajes y de caballo ya incluidos en El Dorado (los mismos
 * del mundo y la aldea) y le da a cada unidad su paleta y su arma, así no se parecen entre sí.
 */
const cache = new Map<string, Promise<HTMLImageElement>>();
const cargar = (src: string) => {
  let p = cache.get(src);
  if (!p) { p = new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; }); cache.set(src, p); }
  return p;
};

const FW = 48, FH = 64, CABALLO = 72;

/** Arma en pixel art sobre la mano derecha del soldado (coordenadas del cuadro de 48×64). */
function arma(g: CanvasRenderingContext2D, tipo: Unidad["sprite"]["arma"], ox: number, oy: number) {
  const r = (x: number, y: number, w: number, h: number, c: string) => { g.fillStyle = c; g.fillRect(ox + x, oy + y, w, h); };
  switch (tipo) {
    case "espada": r(35, 22, 2, 14, "#dfe6ee"); r(35, 22, 1, 14, "#fff"); r(33, 36, 6, 2, "#c9a227"); r(35, 38, 2, 4, "#5b3a1d"); break;
    case "lanza": r(36, 4, 2, 44, "#7a5230"); r(35, 0, 4, 8, "#cfd6dd"); r(36, 0, 2, 4, "#fff"); break;
    case "arco": r(34, 18, 2, 4, "#6b4423"); r(32, 22, 2, 14, "#6b4423"); r(34, 36, 2, 4, "#6b4423"); r(36, 20, 1, 20, "#e8e2c8"); break;
    case "espada_pesada": r(34, 10, 4, 28, "#b9c2cc"); r(34, 10, 1, 28, "#eef3f7"); r(31, 38, 10, 3, "#8a6d1e"); r(34, 41, 4, 6, "#4a2f17"); break;
    case "alabarda": r(36, 2, 2, 48, "#8a6d1e"); r(37, 4, 8, 7, "#e6c24a"); r(37, 4, 8, 2, "#fff0a6"); r(34, 0, 4, 5, "#e6c24a"); break;
  }
}

export default function SpriteTropa({ u, size = 96, entrenando = false }: { u: Unidad; size?: number; entrenando?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const g = c.getContext("2d")!;
    g.imageSmoothingEnabled = false;
    let raf = 0, vivo = true, ult = 0, k = 0;
    const base = u.sprite.base;
    void Promise.all([cargar(`/game/el-dorado/vecinos/${base}_idle_right.png`), u.sprite.montado ? cargar("/game/el-dorado/animales/horse.png") : Promise.resolve(null)]).then(([persona, caballo]) => {
      if (!vivo) return;
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const pinta = (t: number) => {
        raf = requestAnimationFrame(pinta);
        if (t - ult < 110) return;
        ult = t;
        if (!reduce) k++;
        g.clearRect(0, 0, c.width, c.height);
        g.filter = u.sprite.filtro;
        let oy = 0;
        if (caballo) {
          const f = k % 12;
          g.drawImage(caballo, f * CABALLO, 2 * CABALLO, CABALLO, CABALLO, 12, 26, CABALLO, CABALLO);
          oy = 0;
        }
        const f = k % 4;
        const x = 24, y = (caballo ? 18 : 30) + oy;
        g.drawImage(persona, f * FW, 0, FW, FH, x - 24 + 24, y - 12, FW, FH);
        g.filter = "none";
        arma(g, u.sprite.arma, x - 24 + 24, y - 12 + (f % 2));
        if (entrenando) { g.fillStyle = "rgba(0,0,0,0.35)"; g.fillRect(0, 0, c.width, c.height); }
      };
      raf = requestAnimationFrame(pinta);
    });
    return () => { vivo = false; cancelAnimationFrame(raf); };
  }, [u, entrenando]);
  return <canvas ref={ref} width={96} height={96} style={{ width: size, height: size, imageRendering: "pixelated" }} aria-label={u.nombre} role="img" />;
}
