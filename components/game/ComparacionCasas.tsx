"use client";

import { useEffect, useRef } from "react";
import { buildArt, drawSprite } from "@/lib/game/world/art";

type Building = { image: string; w: number; h: number; frames: number };
const NEW = ["house_small_red", "house_small_green", "house_large_blue", "shop_smithy_sign", "shop_bakery", "inn", "chapel", "barn", "windmill_anim", "well"];
const SCALE = 2;

/**
 * Escena de comparación (antes de cambiar casas en el mundo): arriba las casas
 * actuales de El Dorado (paja y bahareque, dibujadas por código); abajo los
 * edificios de StarterVillage. Mismo pasto, misma escala (×2, nearest-neighbor).
 */
export default function ComparacionCasas() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const g = c.getContext("2d")!;
    g.imageSmoothingEnabled = false;
    g.fillStyle = "#5d8f3a";
    g.fillRect(0, 0, c.width, c.height);
    for (let y = 0; y < c.height; y += 8) for (let x = (y / 8) % 2 ? 4 : 0; x < c.width; x += 16) { g.fillStyle = "#679b41"; g.fillRect(x, y, 3, 2); }
    g.save();
    g.scale(SCALE, SCALE);
    const art = buildArt();
    g.font = "8px monospace";
    g.fillStyle = "#fff";
    g.fillText("Actual (procedural)", 8, 12);
    for (let v = 0; v < 4; v++) {
      const s = art.get("casa", v);
      if (s) drawSprite(g, s, 70 + v * 120, 120);
    }
    g.fillText("StarterVillage 32x32", 8, 150);
    g.restore();
    void fetch("/game/el-dorado/manifest.json").then((r) => r.json()).then((m: { village: { buildings: Record<string, Building> } }) => {
      let x = 8;
      let row = 0;
      for (const name of NEW) {
        const b = m.village.buildings[name];
        if (!b) continue;
        const img = new Image();
        const at = { x, row };
        img.onload = () => {
          g.imageSmoothingEnabled = false;
          // Cada fila con la base alineada (como en el mundo, anclado abajo).
          const base = 330 + (at.row + 1) * 500;
          g.drawImage(img, 0, 0, b.w, b.h, at.x * SCALE, base - b.h * SCALE, b.w * SCALE, b.h * SCALE);
          g.fillStyle = "#fff";
          g.font = "12px monospace";
          g.fillText(name, at.x * SCALE, base + 16);
        };
        img.src = b.image;
        x += b.w + 16;
        if (x > 500) { x = 8; row++; }
      }
    });
  }, []);
  return (
    <main className="min-h-screen bg-[#1b140c] p-4 text-[#f3e6c8]">
      <h1 className="font-[family-name:var(--font-silkscreen)] text-lg">Comparar casas de El Dorado</h1>
      <p className="mt-1 max-w-[70ch] text-sm opacity-80">Arriba, las casas actuales del juego. Abajo, los edificios candidatos de StarterVillage a la misma escala. Ninguna casa del mundo se ha cambiado todavía.</p>
      <canvas ref={ref} width={1280} height={1400} className="mt-3 max-w-full [image-rendering:pixelated]" />
    </main>
  );
}
