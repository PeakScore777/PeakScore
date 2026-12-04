"use client";

import { useEffect, useRef } from "react";
import {
  createLiquidRipple,
  type LiquidRipple,
} from "./liquid-ripple/core";

const DESKTOP_VIEWPORT = "(min-width: 761px)";

/**
 * Desktop-only Liquid Ripple background for the voice-channel lobby.
 * Initialization is deferred one frame so React Strict Mode's development
 * setup/cleanup cycle cannot destroy the WebGL context before the real mount.
 */
export default function CommunityVoiceLiquidBackground() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const desktopViewport = window.matchMedia(DESKTOP_VIEWPORT);
    let water: LiquidRipple | null = null;
    let lastDropAt = 0;
    let initFrame = 0;

    const isInsideCanvas = (event: PointerEvent) => {
      const bounds = canvas.getBoundingClientRect();
      return (
        bounds.width > 0 &&
        bounds.height > 0 &&
        event.clientX >= bounds.left &&
        event.clientX <= bounds.right &&
        event.clientY >= bounds.top &&
        event.clientY <= bounds.bottom
      );
    };

    const dropAtPointer = (event: PointerEvent, force = false) => {
      if (!water || (event.pointerType !== "mouse" && event.pointerType !== "pen")) return;
      if (!isInsideCanvas(event)) return;
      const now = performance.now();
      if (!force && now - lastDropAt < 38) return;
      lastDropAt = now;
      water.drop(event.clientX, event.clientY, "client");
    };

    const onPointerMove = (event: PointerEvent) => dropAtPointer(event);
    const onPointerDown = (event: PointerEvent) => dropAtPointer(event, true);

    const detachPointerListeners = () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onPointerDown);
    };

    const attachPointerListeners = () => {
      window.addEventListener("pointermove", onPointerMove, { passive: true });
      window.addEventListener("pointerdown", onPointerDown, { passive: true });
    };

    // A breakpoint change must not destroy the WebGL context: browsers do not
    // guarantee that a lost context can be recreated on the same canvas.
    const pause = () => {
      detachPointerListeners();
      water?.pause();
      if (water) canvas.dataset.liquidRipple = "paused";
    };

    // Destroy only when React removes this component, not when F12 changes
    // between mobile and desktop viewport sizes.
    const dispose = () => {
      detachPointerListeners();
      water?.destroy();
      water = null;
      canvas.dataset.liquidRipple = "off";
    };

    const start = () => {
      if (!desktopViewport.matches || initFrame) return;

      if (water) {
        water.resume();
        canvas.dataset.liquidRipple = "ready";
        attachPointerListeners();
        return;
      }

      // Wait until layout has assigned the canvas its real CSS width/height.
      initFrame = window.requestAnimationFrame(() => {
        initFrame = 0;
        if (!desktopViewport.matches || !canvas.isConnected || water) return;

        water = createLiquidRipple(canvas, {
          palette: {
            top: "#11194f",
            bottom: "#243fe0",
            glint: "#d9d5ff",
          },
          wave: {
            swell: 0.3,
            amplitude: 0.78,
            ringSpeed: 0.3,
            decay: 1.15,
            wavelength: 38,
            life: 5.2,
            refraction: 0.48,
            caustics: 0.58,
            specular: 1.1,
          },
          maxRipples: 16,
          interactive: false,
          ambient: 0,
          pointerThrottle: 42,
          dprCap: 1,
          speed: 0.9,
          opacity: 0.96,
          respectReducedMotion: true,
          onUnsupported: (reason) => {
            canvas.dataset.liquidRipple = "unsupported";
            if (process.env.NODE_ENV !== "production") {
              console.warn("[PeakScore] Liquid Ripple unavailable:", reason);
            }
          },
        });

        if (!water) return;
        canvas.dataset.liquidRipple = "ready";
        // Start with a visible ripple so the water texture is apparent before
        // the first cursor movement, then react to pointer movement normally.
        const bounds = canvas.getBoundingClientRect();
        water.drop(bounds.left + bounds.width * 0.5, bounds.top + bounds.height * 0.58, "client");
        attachPointerListeners();
      });
    };

    const syncDesktopMode = () => {
      if (desktopViewport.matches) start();
      else {
        if (initFrame) {
          window.cancelAnimationFrame(initFrame);
          initFrame = 0;
        }
        pause();
      }
    };

    syncDesktopMode();
    desktopViewport.addEventListener("change", syncDesktopMode);

    return () => {
      desktopViewport.removeEventListener("change", syncDesktopMode);
      if (initFrame) window.cancelAnimationFrame(initFrame);
      initFrame = 0;
      dispose();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="community-voice-lobby-liquid-canvas"
      aria-hidden="true"
      style={{ width: "100%", height: "100%", pointerEvents: "none" }}
    />
  );
}
