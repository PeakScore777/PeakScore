"use client";

import Image from "next/image";
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";

import type { Feeling } from "@/lib/creature/acting";
import type { Trait } from "@/lib/creature/dna";
import type { FormId } from "@/lib/creature/forms";
import type { PetVariant } from "@/lib/creature/lineage";
import type { EnergyState } from "@/lib/creature/energy";
import type { PowerId } from "@/lib/creature/powers";
import type { Look } from "@/lib/streak/catalog";
import type { StreakPhase } from "@/lib/streak/tiers";
import type { ActionName } from "@/components/creature-engine/animator";
import type { Expression } from "@/components/creature-engine/face";
import type { MascotEngine } from "@/components/creature-engine/mascot-engine";
import type { SoundBoard } from "@/components/creature-engine/sound";
import type { LightId } from "@/components/creature-engine/stage";
import styles from "./racha.module.css";

export interface StreakMascotHandle {
  wake: () => void;
  celebrate: () => void;
  goActive: () => void;
  freeze: () => void;
  evolve: (to: number, from?: number) => void;
  cheer: (power?: number) => void;
  orbit: (angle: number) => void;
  zoom: (factor: number) => void;
  resetCamera: () => void;
  transform: (form: FormId | null) => void;
  /** Prueba o aplica otra variante de la mascota en pantalla. */
  variant: (variant: PetVariant) => void;
  power: (id: PowerId) => void;
  cancelPower: () => void;
  pose: (action: ActionName | null, at: number, face: Expression | null) => void;
  /** Pose y emoción propias de la mascota mítica en pantalla. */
  petPose: (id: string | null, feeling: Feeling | null) => void;
  light: (id: LightId) => void;
  /** Foto con fondo transparente; `null` si no hay 3D. */
  capture: (width: number, height: number) => HTMLCanvasElement | null;
}

interface StreakMascotProps {
  ref?: Ref<StreakMascotHandle>;
  tier: number;
  /** Forma con la que empieza; después se cambia con `transform`. */
  form: FormId | null;
  /** Variante de cada especie, según el linaje guardado. */
  variantOf: (species: FormId) => PetVariant;
  energy: EnergyState;
  temperament: Trait | null;
  dark: boolean;
  onPower: (id: PowerId | null) => void;
  onForm: (id: FormId | null, changing: boolean) => void;
  phase: StreakPhase;
  onPhase: (phase: StreakPhase) => void;
  onEvolve: (tier: number | null) => void;
  /** Avisa cuando el 3D está listo, o si el equipo no puede mostrarlo. */
  onReady: (supported: boolean) => void;
  look: Look;
  celebrationMs: number;
  particles: boolean;
  reducedMotion: boolean;
  paused: boolean;
  sound: SoundBoard;
}

/**
 * Un solo motor 3D durante toda la vida de la página. three.js se descarga
 * aparte: la interfaz aparece antes que el modelo.
 */
export function StreakMascot({
  ref, tier, form, variantOf, energy, temperament, dark, phase, onPhase, onEvolve, onReady, onPower, onForm, look, celebrationMs, particles, reducedMotion, paused, sound,
}: StreakMascotProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [engine, setEngine] = useState<MascotEngine | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [progress, setProgress] = useState(0);
  const start = useRef({ tier, form });
  const lineage = useRef(variantOf);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef(0);
  const events = useRef({ onPhase, onEvolve, onReady, onPower, onForm });
  const live = useRef<MascotEngine | null>(null);
  /** Órdenes recibidas antes de que termine de cargar el modelo. */
  const pending = useRef<((engine: MascotEngine) => void)[]>([]);

  useEffect(() => {
    events.current = { onPhase, onEvolve, onReady, onPower, onForm };
  }, [onPhase, onEvolve, onReady, onPower, onForm]);

  useEffect(() => {
    lineage.current = variantOf;
  }, [variantOf]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let created: MascotEngine | null = null;
    let cancelled = false;
    const canvas = document.createElement("canvas");
    canvas.className = styles.canvas;
    host.append(canvas);
    const observer = new ResizeObserver(([entry]) => created?.resize(entry.contentRect.width, entry.contentRect.height));
    const sight = new IntersectionObserver(([entry]) => created?.setVisible(entry.isIntersecting));
    // El scroll táctil solo se bloquea si el dedo cae sobre la mascota.
    const onTouchStart = (event: TouchEvent) => {
      const touch = event.touches[0];
      if (event.touches.length > 1 || (touch && created?.hitTest(touch.clientX, touch.clientY))) event.preventDefault();
    };
    host.addEventListener("touchstart", onTouchStart, { passive: false });
    const onWheel = (event: WheelEvent) => {
      const page = document.scrollingElement;
      if (!event.ctrlKey && page && page.scrollHeight > page.clientHeight + 4) return;
      event.preventDefault();
      created?.zoomBy(Math.exp(event.deltaY * 0.0012));
    };
    host.addEventListener("wheel", onWheel, { passive: false });

    void import("@/components/creature-engine/mascot-engine").then(async ({ MascotEngine: Engine }) => {
      if (cancelled) return;
      await Engine.preload(start.current.tier, start.current.form, (share) => { if (!cancelled) setProgress(share); });
      if (cancelled) return;
      created = new Engine(canvas, {
        ...start.current, sound, variantOf: (species) => lineage.current(species),
        onPower: (id) => events.current.onPower(id),
        onForm: (id, changing) => events.current.onForm(id, changing),
        onPhase: (next) => events.current.onPhase(next),
        onEvolve: (next) => events.current.onEvolve(next),
      });
      created.resize(host.clientWidth, host.clientHeight);
      observer.observe(host);
      sight.observe(host);
      live.current = created;
      pending.current.splice(0).forEach((run) => run(created as MascotEngine));
      setEngine(created);
      setStatus("ready");
      events.current.onReady(true);
    }).catch((error: unknown) => {
      if (cancelled) return;
      console.warn("[Racha] Este equipo no puede mostrar la mascota en 3D", error);
      canvas.remove();
      setStatus("failed");
      events.current.onReady(false);
    });

    return () => {
      cancelled = true;
      host.removeEventListener("touchstart", onTouchStart);
      host.removeEventListener("wheel", onWheel);
      observer.disconnect();
      sight.disconnect();
      live.current = null;
      created?.dispose();
      canvas.remove();
      setEngine(null);
    };
  }, [sound]);

  useEffect(() => engine?.setReducedMotion(reducedMotion), [engine, reducedMotion]);
  useEffect(() => engine?.setTier(tier), [engine, tier]);
  useEffect(() => engine?.setEnergy(energy), [engine, energy]);
  useEffect(() => engine?.setTheme(dark), [engine, dark]);
  useEffect(() => engine?.setTemperament(temperament ?? undefined), [engine, temperament]);
  useEffect(() => engine?.setLook(look), [engine, look]);
  useEffect(() => engine?.setCelebrationMs(celebrationMs), [engine, celebrationMs]);
  useEffect(() => engine?.setParticles(particles), [engine, particles]);
  // Se arranca al final, con la etapa y la ropa ya puestas.
  useEffect(() => engine?.setVisible(!paused), [engine, paused]);

  useImperativeHandle(ref, () => {
    const run = (order: (engine: MascotEngine) => void, fallback?: () => void) => {
      if (live.current) order(live.current);
      else if (status === "failed") fallback?.();
      else pending.current.push(order);
    };
    return {
      // Sin 3D la racha se enciende igual: las fases siguen su curso.
      wake: () => run((e) => e.wake(), () => { onPhase("celebrating"); window.setTimeout(() => events.current.onPhase("active"), celebrationMs); }),
      celebrate: () => run((e) => e.celebrate(), () => { onPhase("celebrating"); window.setTimeout(() => events.current.onPhase("active"), celebrationMs); }),
      goActive: () => run((e) => e.goActive(), () => onPhase("active")),
      freeze: () => run((e) => e.freeze(), () => onPhase("frozen")),
      evolve: (to, from) => run((e) => e.evolve(to, from)),
      cheer: (power) => run((e) => e.cheer(power)),
      orbit: (angle) => run((e) => e.orbitBy(angle)),
      zoom: (factor) => run((e) => e.zoomBy(factor)),
      resetCamera: () => run((e) => e.resetCamera()),
      transform: (next) => run((e) => void e.transform(next)),
      variant: (next) => run((e) => e.setVariant(next)),
      power: (id) => run((e) => { e.power(id); }),
      cancelPower: () => run((e) => e.cancelPower()),
      pose: (action, at, face) => run((e) => e.setPose(action, at, face)),
      petPose: (id, feeling) => run((e) => e.setPetPose(id, feeling)),
      light: (id) => run((e) => e.setLight(id)),
      capture: (width, height) => live.current?.capture(width, height) ?? null,
    };
  }, [status, onPhase, celebrationMs]);

  const spread = () => {
    const [a, b] = [...pointers.current.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };
  const lift = (id: number) => {
    pointers.current.delete(id);
    pinch.current = 0;
    engine?.pointerUp();
  };

  return (
    <div
      ref={hostRef}
      className={styles.stage}
      data-status={status}
      role="button"
      tabIndex={0}
      aria-label={
        phase === "frozen"
          ? "Mascota de la racha en reposo. Pulsa tres veces para despertarla."
          : "Mascota de la racha encendida. Pulsa para jugar con ella; con las flechas la giras."
      }
      onPointerDown={(event) => {
        pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
        event.currentTarget.setPointerCapture(event.pointerId);
        if (pointers.current.size === 2) {
          engine?.pointerUp();
          pinch.current = spread();
        } else engine?.pointerDown(event.clientX, event.clientY);
      }}
      onPointerMove={(event) => {
        if (pointers.current.has(event.pointerId)) pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
        if (pointers.current.size >= 2) {
          const now = spread();
          if (pinch.current > 0 && now > 0) engine?.zoomBy(pinch.current / now);
          pinch.current = now;
          return;
        }
        const over = engine?.pointerMove(event.clientX, event.clientY);
        event.currentTarget.style.cursor = event.buttons ? "grabbing" : over ? "grab" : "default";
      }}
      onPointerUp={(event) => lift(event.pointerId)}
      onPointerCancel={(event) => lift(event.pointerId)}
      onPointerLeave={() => engine?.pointerLeave()}
      onKeyDown={(event) => {
        if (event.key === "ArrowLeft") engine?.orbitBy(-0.35);
        else if (event.key === "ArrowRight") engine?.orbitBy(0.35);
        else if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          sound.unlock();
          engine?.poke();
        }
      }}
    >
      {status !== "ready" && (!form || status === "failed") && (
        <Image
          className={styles.poster}
          src={`/streaks/etapa-${tier}${phase === "frozen" ? "-hielo" : ""}.webp`}
          alt="" width={512} height={512} priority unoptimized draggable={false}
        />
      )}
      {status === "loading" && (
        <span className={styles.loading} role="progressbar" aria-label="Cargando tu llama" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
          <i style={{ transform: `scaleX(${progress})` }} />
        </span>
      )}
    </div>
  );
}
