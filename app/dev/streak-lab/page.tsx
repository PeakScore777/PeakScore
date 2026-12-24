"use client";

/**
 * STREAK LAB — /dev/streak-lab
 * ------------------------------------------------------------------
 * Laboratorio interno, aislado del resto de PeakScore, para diseñar y
 * perfeccionar las animaciones del futuro sistema de rachas.
 *
 * - No toca Supabase ni el sistema real de rachas: todo el estado vive
 *   en memoria del componente.
 * - No se enlaza desde el navbar ni desde ninguna página existente.
 * - Usa los tres recursos originales directamente desde /public/streaks:
 *   streak-frozen.webp, streak-dynamic.riv y streak-fire.svg.
 */

import Image from "next/image";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { AnimatePresence, animate, motion, useReducedMotion } from "framer-motion";
import { Layout, Fit, Alignment, RuntimeLoader, useRive } from "@rive-app/react-canvas";

import styles from "./streak-lab.module.css";

if (typeof window !== "undefined") {
  // Servimos el runtime WASM de Rive desde el propio dominio para no
  // depender de un CDN externo ni tocar la Content-Security-Policy global.
  RuntimeLoader.setWasmUrl("/streaks/rive-runtime/rive.wasm");
}

const FROZEN_SRC = "/streaks/streak-frozen.webp";
const FIRE_SVG_SRC = "/streaks/streak-fire.svg";
const RIVE_SRC = "/streaks/streak-dynamic.riv";

const DAY_OPTIONS = [0, 1, 3, 7, 14, 30, 60, 100, 365] as const;

type Phase = "frozen" | "transitioning" | "active";

const TRANSITION_MS_FULL = 2200;
const TRANSITION_MS_REDUCED = 150;

/* ------------------------------------------------------------------ */
/* Capas decorativas                                                    */
/* ------------------------------------------------------------------ */

function SnowLayer({ seedOffset = 0 }: { seedOffset?: number }) {
  const flakes = useMemo(
    () =>
      Array.from({ length: 22 }, (_, i) => {
        const seed = i + seedOffset;
        const size = 2 + ((seed * 37) % 5);
        return {
          id: seed,
          left: (seed * 53.7) % 100,
          size,
          duration: 9 + ((seed * 17) % 10),
          delay: -((seed * 3.1) % 12),
        };
      }),
    [seedOffset],
  );

  return (
    <div className={styles.snowLayer} aria-hidden="true">
      {flakes.map((f) => (
        <span
          key={f.id}
          className={styles.snowflake}
          style={
            {
              left: `${f.left}%`,
              width: f.size,
              height: f.size,
              animationDuration: `${f.duration}s`,
              animationDelay: `${f.delay}s`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

function IceParticles() {
  const particles = useMemo(
    () =>
      Array.from({ length: 14 }, (_, i) => ({
        id: i,
        left: (i * 29.3) % 100,
        top: 20 + ((i * 41) % 60),
        size: 3 + ((i * 7) % 5),
        duration: 6 + ((i * 11) % 8),
        delay: -((i * 2.3) % 10),
      })),
    [],
  );

  return (
    <div className={styles.snowLayer} aria-hidden="true">
      {particles.map((p) => (
        <span
          key={p.id}
          className={styles.iceParticle}
          style={
            {
              left: `${p.left}%`,
              top: `${p.top}%`,
              width: p.size,
              height: p.size,
              animationDuration: `${p.duration}s`,
              animationDelay: `${p.delay}s`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

function FrostSparkles() {
  const sparkles = useMemo(
    () =>
      Array.from({ length: 10 }, (_, i) => ({
        id: i,
        left: 10 + ((i * 31) % 80),
        top: 8 + ((i * 53) % 84),
        size: 2 + ((i * 5) % 4),
        duration: 2 + ((i * 3) % 3),
        delay: -((i * 1.7) % 4),
      })),
    [],
  );

  return (
    <div className={styles.snowLayer} aria-hidden="true">
      {sparkles.map((s) => (
        <span
          key={s.id}
          className={styles.frostSparkle}
          style={
            {
              left: `${s.left}%`,
              top: `${s.top}%`,
              width: s.size,
              height: s.size,
              animationDuration: `${s.duration}s`,
              animationDelay: `${s.delay}s`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

function EmberParticles() {
  const embers = useMemo(
    () =>
      Array.from({ length: 16 }, (_, i) => ({
        id: i,
        left: 8 + ((i * 23) % 84),
        size: 3 + ((i * 5) % 6),
        duration: 3.2 + ((i * 7) % 5),
        delay: -((i * 1.9) % 7),
        drift: ((i % 2 === 0 ? 1 : -1) * (6 + ((i * 3) % 14))).toFixed(0),
      })),
    [],
  );

  return (
    <div className={styles.snowLayer} aria-hidden="true">
      {embers.map((e) => (
        <span
          key={e.id}
          className={styles.emberParticle}
          style={
            {
              left: `${e.left}%`,
              width: e.size,
              height: e.size,
              animationDuration: `${e.duration}s`,
              animationDelay: `${e.delay}s`,
              ["--drift" as string]: `${e.drift}px`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

function IceShards({ runKey }: { runKey: number }) {
  const shards = useMemo(
    () =>
      Array.from({ length: 9 }, (_, i) => {
        const angle = (i / 9) * Math.PI * 2;
        const dist = 38 + ((i * 13) % 20);
        return {
          id: i,
          left: 48 + Math.cos(angle) * 14,
          top: 46 + Math.sin(angle) * 14,
          size: 14 + ((i * 7) % 16),
          x: Math.cos(angle) * dist,
          y: 50 + Math.abs(Math.sin(angle)) * dist,
          rot: 60 + ((i * 41) % 240),
          delay: 0.25 + (i % 5) * 0.06,
        };
      }),
    [],
  );

  return (
    <div className={styles.snowLayer} aria-hidden="true" key={runKey}>
      {shards.map((s) => (
        <span
          key={s.id}
          className={styles.iceShard}
          style={
            {
              left: `${s.left}%`,
              top: `${s.top}%`,
              width: s.size,
              height: s.size * 1.3,
              animationDelay: `${s.delay}s`,
              ["--shard-x" as string]: `${s.x}vw`,
              ["--shard-y" as string]: `${s.y}vh`,
              ["--shard-rot" as string]: `${s.rot}deg`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

function CrackLines({ runKey }: { runKey: number }) {
  const paths = [
    "M50,50 L34,28 M34,28 L24,18 M34,28 L30,38",
    "M50,50 L70,30 M70,30 L82,20 M70,30 L76,40",
    "M50,50 L30,66 M30,66 L16,74 M30,66 L22,80",
    "M50,50 L72,68 M72,68 L84,78 M72,68 L78,84",
    "M50,50 L50,20",
    "M50,50 L50,82",
  ];
  return (
    <svg
      key={runKey}
      className={styles.crackSvg}
      viewBox="0 0 100 100"
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
    >
      {paths.map((d, i) => (
        <path
          key={i}
          d={d}
          className={styles.crackPath}
          style={{ animationDelay: `${i * 0.05}s` }}
        />
      ))}
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Llama Rive                                                           */
/* ------------------------------------------------------------------ */

function RiveFlame({ riveKey }: { riveKey: number }) {
  // No se especifican nombres de máquina de estados ni de artboard: no
  // están garantizados dentro del .riv. Dejamos que el runtime reproduzca
  // la máquina de estados / animación por defecto del artboard por
  // defecto, tal y como venga en el archivo original.
  const { RiveComponent } = useRive({
    src: RIVE_SRC,
    autoplay: true,
    layout: new Layout({ fit: Fit.Contain, alignment: Alignment.Center }),
  });

  return (
    <div className={styles.riveCanvasWrap} key={riveKey}>
      <RiveComponent />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Página                                                               */
/* ------------------------------------------------------------------ */

export default function StreakLabPage() {
  const reducedMotion = useReducedMotion();
  const transitionDuration = reducedMotion ? TRANSITION_MS_REDUCED : TRANSITION_MS_FULL;

  const [phase, setPhase] = useState<Phase>("frozen");
  const [days, setDays] = useState<number>(7);
  const [displayDays, setDisplayDays] = useState(0);
  const [particlesOn, setParticlesOn] = useState(true);
  const [ambientOn, setAmbientOn] = useState(true);
  const [riveKey, setRiveKey] = useState(0);
  const [transitionKey, setTransitionKey] = useState(0);

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const counterControls = useRef<ReturnType<typeof animate> | null>(null);

  const clearPendingTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => clearPendingTimer, [clearPendingTimer]);

  const animateCounter = useCallback(
    (to: number) => {
      counterControls.current?.stop();
      counterControls.current = animate(displayDays, to, {
        duration: reducedMotion ? 0.15 : 0.9,
        ease: [0.22, 1, 0.36, 1],
        onUpdate: (v) => setDisplayDays(Math.round(v)),
      });
    },
    // displayDays intentionally excluded: we only want the *current*
    // rendered value as the animation's starting point, not a dependency
    // that would restart the effect wiring on every tick.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [reducedMotion],
  );

  const freeze = useCallback(() => {
    clearPendingTimer();
    counterControls.current?.stop();
    setPhase("frozen");
    setDisplayDays(0);
  }, [clearPendingTimer]);

  const wake = useCallback(() => {
    if (phase !== "frozen") return;
    clearPendingTimer();
    setTransitionKey((k) => k + 1);
    setPhase("transitioning");
    timerRef.current = setTimeout(() => {
      setRiveKey((k) => k + 1);
      setPhase("active");
    }, transitionDuration);
  }, [phase, transitionDuration, clearPendingTimer]);

  const replayTransition = useCallback(() => {
    clearPendingTimer();
    counterControls.current?.stop();
    setDisplayDays(0);
    setPhase("frozen");
    // Deja que React confirme el estado "frozen" antes de volver a
    // disparar la secuencia de despertar.
    timerRef.current = setTimeout(() => {
      setTransitionKey((k) => k + 1);
      setPhase("transitioning");
      timerRef.current = setTimeout(() => {
        setRiveKey((k) => k + 1);
        setPhase("active");
      }, transitionDuration);
    }, 30);
  }, [transitionDuration, clearPendingTimer]);

  const restartAnimation = useCallback(() => {
    if (phase === "active") {
      setRiveKey((k) => k + 1);
      animateCounter(days);
    } else if (phase === "transitioning") {
      clearPendingTimer();
      setTransitionKey((k) => k + 1);
      timerRef.current = setTimeout(() => {
        setRiveKey((k) => k + 1);
        setPhase("active");
      }, transitionDuration);
    } else {
      setTransitionKey((k) => k + 1);
    }
  }, [phase, days, animateCounter, transitionDuration, clearPendingTimer]);

  // Cuando se llega al estado activo, anima el contador hasta `days`.
  useEffect(() => {
    if (phase === "active") {
      animateCounter(days);
    }
    // Solo queremos relanzar el conteo cuando cambia el *destino* (days)
    // mientras ya estamos activos, o al entrar en 'active'.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, days]);

  const resource =
    phase === "frozen"
      ? "streak-frozen.webp"
      : phase === "transitioning"
        ? "streak-frozen.webp → streak-dynamic.riv"
        : "streak-dynamic.riv";

  const statusLabel =
    phase === "frozen" ? "Congelada" : phase === "transitioning" ? "Despertando…" : "Activa";

  return (
    <div
      className={[
        styles.stage,
        phase === "frozen"
          ? styles.stageFrozen
          : phase === "transitioning"
            ? styles.stageTransitioning
            : styles.stageActive,
      ].join(" ")}
    >
      <header style={{ padding: "18px 20px 0" }}>
        <p className={`${styles.pixelLabel}`} style={{ fontSize: 10, color: "#8fa3c4" }}>
          PEAKSCORE // STREAK LAB
        </p>
      </header>

      <div className={styles.mascotArea}>
        <div className={styles.mascotFrame}>
          {ambientOn && phase === "frozen" && <div className={styles.frozenGlow} />}
          {ambientOn && phase === "active" && <div className={styles.warmGlow} />}

          {particlesOn && phase === "frozen" && (
            <>
              <SnowLayer />
              <IceParticles />
              <FrostSparkles />
            </>
          )}
          {particlesOn && phase === "active" && <EmberParticles />}
          {phase === "transitioning" && <CrackLines runKey={transitionKey} />}
          {phase === "transitioning" && <div className={styles.shatterFlash} />}
          {particlesOn && phase === "transitioning" && <IceShards runKey={transitionKey} />}

          <AnimatePresence mode="sync">
            {phase !== "active" && (
              <motion.div
                key="frozen-mascot"
                className={styles.mascotFade}
                initial={false}
                animate={{ opacity: phase === "transitioning" ? [1, 1, 0] : 1 }}
                transition={{ duration: transitionDuration / 1000, times: [0, 0.55, 1] }}
                exit={{ opacity: 0, transition: { duration: 0.25 } }}
              >
                <div className={phase === "frozen" ? styles.breathing : undefined}>
                  <Image
                    src={FROZEN_SRC}
                    alt="Mascota de la racha, congelada en hielo"
                    width={440}
                    height={440}
                    priority
                    style={{ width: "100%", height: "auto", maxWidth: 420 }}
                  />
                </div>
              </motion.div>
            )}

            {phase === "active" && (
              <motion.div
                key="active-flame"
                className={styles.mascotFade}
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: reducedMotion ? 0.1 : 0.6, ease: "easeOut" }}
              >
                <Image
                  src={FIRE_SVG_SRC}
                  alt=""
                  aria-hidden="true"
                  width={440}
                  height={440}
                  className={styles.fireSilhouette}
                />
                <RiveFlame riveKey={riveKey} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <div style={{ textAlign: "center", paddingBottom: 18 }}>
        <p className={styles.silkLabel} style={{ fontSize: 13, color: "#cfe0ff", margin: "0 0 6px" }}>
          {phase === "active"
            ? "¡Tu llama está despierta!"
            : phase === "transitioning"
              ? "El hielo se está rompiendo…"
              : "«Tu llama está esperando despertar»"}
        </p>
        <p
          className={`${styles.pixelLabel} ${styles.counterValue}`}
          style={{ fontSize: 22, color: phase === "active" ? "#ffcf8a" : "#bfe6ff" }}
        >
          {displayDays} {displayDays === 1 ? "día" : "días"}
        </p>
      </div>

      <div className={styles.panel}>
        <div className={styles.panelRow}>
          <button type="button" className={`${styles.btn} ${styles.btnFrost}`} onClick={freeze}>
            ❄ Congelar racha
          </button>
          <button
            type="button"
            className={`${styles.btn} ${styles.btnPrimary}`}
            onClick={wake}
            disabled={phase !== "frozen"}
            style={phase !== "frozen" ? { opacity: 0.45, cursor: "not-allowed" } : undefined}
          >
            🔥 Despertar llama
          </button>
          <button type="button" className={styles.btn} onClick={restartAnimation}>
            ↻ Reiniciar animación
          </button>
          <button type="button" className={styles.btn} onClick={replayTransition}>
            ⟳ Reproducir transición
          </button>
          <button
            type="button"
            className={`${styles.btn} ${particlesOn ? styles.btnToggleOn : ""}`}
            onClick={() => setParticlesOn((v) => !v)}
          >
            {particlesOn ? "Partículas: ON" : "Partículas: OFF"}
          </button>
          <button
            type="button"
            className={`${styles.btn} ${ambientOn ? styles.btnToggleOn : ""}`}
            onClick={() => setAmbientOn((v) => !v)}
          >
            {ambientOn ? "Ambiente: ON" : "Ambiente: OFF"}
          </button>
        </div>

        <div className={styles.panelRow}>
          <span className={styles.silkLabel} style={{ fontSize: 10, color: "#90a0bd" }}>
            Días de racha:
          </span>
          {DAY_OPTIONS.map((d) => (
            <button
              key={d}
              type="button"
              className={`${styles.chip} ${days === d ? styles.chipActive : ""}`}
              onClick={() => setDays(d)}
            >
              {d}
            </button>
          ))}
        </div>

        <div className={styles.infoGrid}>
          <div className={styles.infoCard}>
            <div className={styles.infoCardLabel}>Estado actual</div>
            <div className={styles.infoCardValue}>{statusLabel}</div>
          </div>
          <div className={styles.infoCard}>
            <div className={styles.infoCardLabel}>Días de racha</div>
            <div className={styles.infoCardValue}>{days}</div>
          </div>
          <div className={styles.infoCard}>
            <div className={styles.infoCardLabel}>Recurso utilizado</div>
            <div className={styles.infoCardValue}>{resource}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
