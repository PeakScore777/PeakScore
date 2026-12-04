"use client";

import { useEffect, useRef } from "react";
import {
  createLiquidRipple,
  type LiquidRipple,
} from "./liquid-ripple/core";

const DESKTOP_POINTER = "(min-width: 761px) and (hover: hover) and (pointer: fine)";

/**
 * Desktop-only water interaction for the voice-channel lobby.
 * Pointer events are filtered to the lobby bounds; the shader never reacts
 * to cursor movement elsewhere in the community.
 */
export default function CommunityVoiceLiquidBackground() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const desktopPointer = window.matchMedia(DESKTOP_POINTER);
    let water: LiquidRipple | null = null;
    let lastDropAt = 0;

    const isInsideCanvas = (event: PointerEvent) => {
      const bounds = canvas.getBoundingClientRect();
      return (
        event.clientX >= bounds.left &&
        event.clientX <= bounds.right &&
        event.clientY >= bounds.top &&
        event.clientY <= bounds.bottom
      );
    };

    const onPointerMove = (event: PointerEvent) => {
      if (!water || (event.pointerType !== "mouse" && event.pointerType !== "pen")) return;
      if (!isInsideCanvas(event)) return;
      const now = performance.now();
      if (now - lastDropAt < 64) return;
      lastDropAt = now;
      water.drop(event.clientX, event.clientY);
    };

    const onPointerDown = (event: PointerEvent) => {
      if (!water || (event.pointerType !== "mouse" && event.pointerType !== "pen")) return;
      if (!isInsideCanvas(event)) return;
      lastDropAt = performance.now();
      water.drop(event.clientX, event.clientY);
    };

    const stop = () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onPointerDown);
      water?.destroy();
      water = null;
    };

    const start = () => {
      if (!desktopPointer.matches || water) return;

      water = createLiquidRipple(canvas, {
        palette: {
          top: "#090d2b",
          bottom: "#1d32b2",
          glint: "#b69aff",
        },
        wave: {
          swell: 0.18,
          amplitude: 0.42,
          ringSpeed: 0.23,
          decay: 1.65,
          wavelength: 44,
          life: 4.2,
          refraction: 0.2,
          caustics: 0.22,
          specular: 0.58,
        },
        maxRipples: 12,
        interactive: false,
        ambient: 0,
        dprCap: 1,
        speed: 0.78,
        opacity: 0.84,
        respectReducedMotion: true,
      });

      if (!water) return;
      window.addEventListener("pointermove", onPointerMove, { passive: true });
      window.addEventListener("pointerdown", onPointerDown, { passive: true });
    };

    const syncDesktopMode = () => {
      if (desktopPointer.matches) start();
      else stop();
    };

    syncDesktopMode();
    desktopPointer.addEventListener("change", syncDesktopMode);

    return () => {
      desktopPointer.removeEventListener("change", syncDesktopMode);
      stop();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="community-voice-lobby-liquid-canvas"
      aria-hidden="true"
    />
  );
}
