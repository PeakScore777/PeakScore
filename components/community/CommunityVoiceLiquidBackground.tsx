"use client";

import { useEffect, useRef } from "react";
import {
  createLiquidRipple,
  type LiquidRipple,
} from "./liquid-ripple/core";

const DESKTOP_VIEWPORT = "(min-width: 761px)";

type Props = {
  /** Allow the offline screen to reuse the water animation on narrow viewports. */
  enableOnMobile?: boolean;
};

/**
 * Liquid Ripple background for the voice-channel lobby.
 * Normal voice rooms stay desktop-only; the offline screen can opt into a
 * reduced-resolution mobile version so its fallback screen keeps the same look.
 * Initialization is deferred one frame for React Strict Mode safety.
 */
export default function CommunityVoiceLiquidBackground({ enableOnMobile = false }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  // The flag only differs between separately mounted lobby/offline instances.
  // Keep the effect dependency list empty and stable for Fast Refresh.
  const enableOnMobileRef = useRef(enableOnMobile);
  enableOnMobileRef.current = enableOnMobile;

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

    const shouldRun = () => desktopViewport.matches || enableOnMobileRef.current;

    const start = () => {
      if (!shouldRun() || initFrame) return;

      if (water) {
        water.resume();
        canvas.dataset.liquidRipple = "ready";
        attachPointerListeners();
        return;
      }

      // Wait until layout has assigned the canvas its real CSS width/height.
      initFrame = window.requestAnimationFrame(() => {
        initFrame = 0;
        if (!shouldRun() || !canvas.isConnected || water) return;

        const isMobileViewport = !desktopViewport.matches;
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
          maxRipples: isMobileViewport ? 8 : 16,
          interactive: false,
          ambient: enableOnMobileRef.current && isMobileViewport ? 2400 : 0,
          pointerThrottle: isMobileViewport ? 54 : 42,
          // Keep the offline fallback light on phones and smaller GPUs.
          dprCap: isMobileViewport ? 0.65 : 1,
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

    const syncViewportMode = () => {
      if (shouldRun()) start();
      else {
        if (initFrame) {
          window.cancelAnimationFrame(initFrame);
          initFrame = 0;
        }
        pause();
      }
    };

    syncViewportMode();
    desktopViewport.addEventListener("change", syncViewportMode);

    return () => {
      desktopViewport.removeEventListener("change", syncViewportMode);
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
