"use client";

import { useEffect, useImperativeHandle, useRef, type Ref } from "react";

import { FlameEngine, type StreakPhase } from "./flame-engine";
import type { Look } from "./streak-catalog";
import styles from "./streak-lab.module.css";

export interface StreakMascotHandle {
  wake: () => void;
  celebrate: () => void;
  goActive: () => void;
  freeze: () => void;
  replayEvolution: () => void;
}

interface StreakMascotProps {
  ref?: Ref<StreakMascotHandle>;
  /** Días reales de racha: deciden color, tamaño e intensidad de la llama. */
  currentStreak: number;
  phase: StreakPhase;
  onPhase: (phase: StreakPhase) => void;
  onEvolve: (tierIndex: number | null) => void;
  look: Look;
  celebrationMs: number;
  particles: boolean;
  reducedMotion: boolean;
}

const ICE_SRC = "/streaks/streak-frozen.webp";

/** Una sola mascota y un solo canvas durante toda la vida de la página. */
export function StreakMascot({
  ref,
  currentStreak,
  phase,
  onPhase,
  onEvolve,
  look,
  celebrationMs,
  particles,
  reducedMotion,
}: StreakMascotProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<FlameEngine | null>(null);
  const onPhaseRef = useRef(onPhase);
  const onEvolveRef = useRef(onEvolve);

  useEffect(() => {
    onPhaseRef.current = onPhase;
    onEvolveRef.current = onEvolve;
  }, [onPhase, onEvolve]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new FlameEngine(canvas, {
      reducedMotion: false,
      onPhase: (next) => onPhaseRef.current(next),
      onEvolve: (tier) => onEvolveRef.current(tier),
    });
    engineRef.current = engine;

    const observer = new ResizeObserver(([entry]) => {
      engine.resize(entry.contentRect.width, entry.contentRect.height);
    });
    observer.observe(canvas);
    engine.resize(canvas.clientWidth, canvas.clientHeight);
    engine.start();
    engine.load(ICE_SRC).catch((error: unknown) => {
      console.error("[StreakMascot] No se pudo cargar el hielo", error);
    });

    // El scroll táctil solo se bloquea si el dedo cae sobre la mascota.
    const onTouchStart = (event: TouchEvent) => {
      const touch = event.touches[0];
      if (touch && engine.hitTest(touch.clientX, touch.clientY)) event.preventDefault();
    };
    canvas.addEventListener("touchstart", onTouchStart, { passive: false });

    return () => {
      canvas.removeEventListener("touchstart", onTouchStart);
      observer.disconnect();
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => engineRef.current?.setStreak(currentStreak), [currentStreak]);
  useEffect(() => engineRef.current?.setLook(look), [look]);
  useEffect(() => engineRef.current?.setCelebrationMs(celebrationMs), [celebrationMs]);
  useEffect(() => engineRef.current?.setParticles(particles), [particles]);
  useEffect(() => engineRef.current?.setReducedMotion(reducedMotion), [reducedMotion]);

  useImperativeHandle(
    ref,
    () => ({
      wake: () => engineRef.current?.wake(),
      celebrate: () => engineRef.current?.celebrate(),
      goActive: () => engineRef.current?.goActive(),
      freeze: () => engineRef.current?.freeze(),
      replayEvolution: () => engineRef.current?.replayEvolution(),
    }),
    [],
  );

  return (
    <canvas
      ref={canvasRef}
      className={styles.canvas}
      role="button"
      tabIndex={0}
      aria-label={
        phase === "frozen"
          ? "Mascota de la racha congelada. Pulsa tres veces para romper el hielo."
          : "Mascota de la racha encendida. Pulsa para hacerla saltar."
      }
      onPointerDown={(event) => {
        if (engineRef.current?.pointerDown(event.clientX, event.clientY)) {
          event.currentTarget.setPointerCapture(event.pointerId);
        }
      }}
      onPointerMove={(event) => {
        const over = engineRef.current?.pointerMove(event.clientX, event.clientY);
        event.currentTarget.style.cursor = event.buttons ? "grabbing" : over ? "grab" : "default";
      }}
      onPointerUp={() => engineRef.current?.pointerUp()}
      onPointerCancel={() => engineRef.current?.pointerUp()}
      onPointerLeave={() => engineRef.current?.pointerLeave()}
      onKeyDown={(event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        engineRef.current?.poke();
      }}
    />
  );
}
