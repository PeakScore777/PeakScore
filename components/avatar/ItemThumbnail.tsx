"use client";

import { useEffect, useRef, useState } from "react";
import type { AvatarConfig, LpcCatalog } from "@/lib/avatar/lpc-catalog";
import { renderThumbnail } from "@/lib/avatar/lpc-renderer";
import { useDevicePixelRatio } from "@/lib/avatar/use-device-pixel-ratio";

type ItemThumbnailProps = {
  catalog: LpcCatalog;
  config: AvatarConfig;
  itemId: string;
  size?: number;
  variant?: string;
  colors?: Record<string, string>;
};

/** Miniatura de una pieza; solo se dibuja cuando entra en pantalla. */
export default function ItemThumbnail({ catalog, config, itemId, size = 64, variant, colors }: ItemThumbnailProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [visible, setVisible] = useState(false);
  const dpr = useDevicePixelRatio();
  const backing = Math.round(size * dpr);
  const [empty, setEmpty] = useState(false);
  // Solo lo que cambia el aspecto de la miniatura: piel, ojos, complexión y la cabeza.
  const contextKey = `${config.bodyType}|${config.skin}|${config.eyes}|${config.pieces.head?.id ?? ""}`;
  const colorsKey = colors ? JSON.stringify(colors) : "";

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setVisible(true);
        observer.disconnect();
      }
    }, { rootMargin: "160px" });
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!visible || !canvasRef.current) return;
    let cancelled = false;
    const parsedColors = colorsKey ? (JSON.parse(colorsKey) as Record<string, string>) : undefined;
    renderThumbnail(canvasRef.current, catalog, config, itemId, { variant, colors: parsedColors }).then((drawn) => {
      if (!cancelled) setEmpty(!drawn);
    });
    return () => { cancelled = true; };
    // config se resume en contextKey para no redibujar con cada cambio de otra pieza.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, catalog, itemId, variant, colorsKey, contextKey, backing]);

  return (
    <canvas
      ref={canvasRef}
      width={backing}
      height={backing}
      aria-hidden="true"
      className={empty ? "opacity-30" : undefined}
      style={{ imageRendering: "pixelated", width: size, height: size }}
    />
  );
}
