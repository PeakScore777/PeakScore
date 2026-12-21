"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ANIMATION_TIMING,
  type AvatarAnimation,
  type AvatarConfig,
  type AvatarDirection,
  type LpcCatalog,
} from "@/lib/avatar/lpc-catalog";
import { buildDrawCalls, drawFrame, prepareLayers, resolveAnimation, type PreparedLayer } from "@/lib/avatar/lpc-renderer";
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
  // Sube cada vez que llegan las capas nuevas: así se repinta aunque la animación esté quieta.
  const [version, setVersion] = useState(0);
  // Cada píxel del sprite ocupa un número entero de píxeles reales de la pantalla,
  // también con escalas de Windows (125 %, 150 %) o pantallas retina.
  const dpr = useDevicePixelRatio();
  const deviceScale = Math.max(1, Math.round(scale * dpr));
  const backing = 96 * deviceScale;
  const cssSize = backing / dpr;

  // Todo el cuerpo con la misma hoja: si una pieza no tiene la animación, todos bajan juntos.
  const plan = useMemo(() => resolveAnimation(catalog, config, animation), [catalog, config, animation]);

  useEffect(() => {
    let cancelled = false;
    prepareLayers(buildDrawCalls(catalog, config, plan.anim)).then((layers) => {
      if (cancelled) return;
      layersRef.current = layers;
      setReady(true);
      setVersion((v) => v + 1);
    });
    return () => { cancelled = true; };
  }, [catalog, config, plan.anim]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || !ready) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // El ritmo es el de la animación pedida (correr sigue siendo rápido).
    const { ms } = ANIMATION_TIMING[animation];
    let raf = 0;
    let last = 0;

    const paint = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      drawFrame(ctx, layersRef.current, plan.anim, direction, stepRef.current, 16 * deviceScale, 20 * deviceScale, deviceScale, plan.still);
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
    if (!paused && !reduceMotion && !plan.still) raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [ready, version, animation, plan, direction, deviceScale, paused, config, onReady]);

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
