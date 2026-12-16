"use client";

import { useEffect, useRef, useState } from "react";
import {
  ANIMATION_TIMING,
  type AvatarAnimation,
  type AvatarConfig,
  type AvatarDirection,
  type LpcCatalog,
} from "@/lib/avatar/lpc-catalog";
import { buildDrawCalls, drawFrame, prepareLayers, type PreparedLayer } from "@/lib/avatar/lpc-renderer";
import { useDevicePixelRatio } from "@/lib/avatar/use-device-pixel-ratio";

type AvatarCanvasProps = {
  catalog: LpcCatalog;
  config: AvatarConfig;
  animation: AvatarAnimation;
  direction: AvatarDirection;
  /** Escala entera de cada píxel del sprite. */
  scale: number;
  paused?: boolean;
  className?: string;
  label?: string;
  onReady?: () => void;
};

/**
 * Personaje animado. Al cambiar de pieza se conserva el último fotograma
 * hasta que las hojas nuevas están listas, así no hay parpadeos.
 */
export default function AvatarCanvas({ catalog, config, animation, direction, scale, paused = false, className, label, onReady }: AvatarCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const layersRef = useRef<PreparedLayer[]>([]);
  const stepRef = useRef(0);
  const [ready, setReady] = useState(false);
  // Cada píxel del sprite ocupa un número entero de píxeles reales de la pantalla,
  // también con escalas de Windows (125 %, 150 %) o pantallas retina.
  const dpr = useDevicePixelRatio();
  const deviceScale = Math.max(1, Math.round(scale * dpr));
  const backing = 96 * deviceScale;
  const cssSize = backing / dpr;

  useEffect(() => {
    let cancelled = false;
    prepareLayers(buildDrawCalls(catalog, config, animation)).then((layers) => {
      if (cancelled) return;
      layersRef.current = layers;
      setReady(true);
    });
    return () => { cancelled = true; };
  }, [catalog, config, animation]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || !ready) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const { ms } = ANIMATION_TIMING[animation];
    let raf = 0;
    let last = 0;

    const paint = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      drawFrame(ctx, layersRef.current, animation, direction, stepRef.current, 16 * deviceScale, 20 * deviceScale, deviceScale);
    };

    const tick = (time: number) => {
      if (time - last >= ms) {
        last = time;
        stepRef.current += 1;
        paint();
      }
      raf = requestAnimationFrame(tick);
    };

    paint();
    onReady?.();
    if (!paused && !reduceMotion) raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [ready, animation, direction, deviceScale, paused, config, onReady]);

  return (
    <canvas
      ref={canvasRef}
      width={backing}
      height={backing}
      role="img"
      aria-label={label ?? "Vista previa del avatar"}
      className={className}
      style={{ imageRendering: "pixelated", width: cssSize, maxWidth: "100%", height: "auto", aspectRatio: "1 / 1" }}
    />
  );
}
