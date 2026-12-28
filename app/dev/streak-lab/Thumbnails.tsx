"use client";

import { useEffect, useRef } from "react";

import { FlameEngine } from "./flame-engine";
import { GARMENTS } from "./flame-outfits";
import type { Look, WardrobeItem } from "./streak-catalog";

/** Miniatura de la llama completa con el mismo dibujo que la viva. */
export function FlamePortrait({ streak, look, size = 72 }: { streak: number; look: Look; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (ref.current) FlameEngine.portrait(ref.current, streak, look);
  }, [streak, look]);
  return <canvas ref={ref} width={size * 2} height={size * 2} style={{ width: size, height: size }} aria-hidden="true" />;
}

/** Encuadre [centro x, centro y, lado] de cada zona, en unidades de la llama. */
const FRAMES = {
  hat: [0, -56, 390],
  face: [0, 0, 270],
  top: [0, -50, 260],
  neck: [0, 6, 380],
  feet: [0, -14, 230],
} as const;

const BACK_FRAMES: Record<string, readonly [number, number, number]> = {
  bag: [148, -140, 270],
  cape: [0, -112, 560],
  jetpack: [0, -100, 490],
};

export function GarmentIcon({ item, size = 72 }: { item: WardrobeItem; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || item.slot === "color") return;
    const [x, y, side] = item.slot === "back" ? BACK_FRAMES[item.id] : FRAMES[item.slot];
    const k = canvas.width / side;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (item.slot === "top") {
      // La tela va recortada: en la miniatura toma forma de prenda.
      ctx.setTransform(k, 0, 0, k, canvas.width / 2 - x * k, canvas.height / 2 - y * k);
      ctx.beginPath();
      ctx.roundRect(-104, -140, 208, 158, [30, 30, 46, 46]);
      ctx.clip();
    }
    ctx.setTransform(k, 0, 0, k, canvas.width / 2 - x * k, canvas.height / 2 - y * k);
    GARMENTS[item.slot][item.id](ctx, { time: 0.8, sway: 0, rise: 0 });
  }, [item]);
  return <canvas ref={ref} width={size * 2} height={size * 2} style={{ width: size, height: size }} aria-hidden="true" />;
}
