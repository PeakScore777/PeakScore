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
 *   streak-frozen.webp, streak-dynamic.riv y streak-fire.svg. (El recurso
 *   congelado se guardó como .webp, no .png; se usa el archivo real tal
 *   cual está en el proyecto, sin sustituirlo.)
 *
 * UNA sola mascota (el artboard "streak" del .riv), con tres momentos:
 *   frozen      -> streak-frozen.webp, Rive en pausa.
 *   celebrating -> el hielo se rompe, el propio .riv dibuja el número
 *                  real de días (vía su ViewModel) y una animación de
 *                  celebración.
 *   active      -> solo la llama, en bucle, sin ningún número encima.
 *
 * El .riv se inspeccionó con el runtime real de Rive (no se adivinó
 * nada): un único artboard "streak", un único state machine
 * ("State Machine 1") y las animaciones Layout_1digit / Layout_2digit /
 * Layout_3digit / Pop / Bounce / Star 1 / Timeline 1, más un ViewModel
 * "UserStreakVM" con una sola propiedad numérica: "streak". Por eso el
 * número se alimenta mediante esa propiedad real (nunca hardcodeado), y
 * las animaciones se reproducen por su nombre real a través del
 * runtime, nunca a través de un state machine cuyos inputs no pudimos
 * confirmar.
 *
 * El Rive se monta UNA sola vez y nunca se desmonta: solo se
 * pausa/reanuda y se cambia qué animación reproduce, para no reiniciar
 * nada de golpe ni crear instancias duplicadas.
 */

import Image from "next/image";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ChangeEvent,
} from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Rive,
  Layout,
  Fit,
  Alignment,
  RuntimeLoader,
  useRive,
  useViewModel,
  useViewModelInstance,
  useViewModelInstanceNumber,
} from "@rive-app/react-canvas";

import styles from "./streak-lab.module.css";

if (typeof window !== "undefined") {
  // Servimos el runtime WASM de Rive desde el propio dominio para no
  // depender de un CDN externo ni tocar la Content-Security-Policy global.
  RuntimeLoader.setWasmUrl("/streaks/rive-runtime/rive.wasm");
  // El .riv no tiene inputs de state machine confirmados (ver nota más
  // abajo), así que reproducimos sus animaciones lineales reales por
  // nombre a propósito en vez de un state machine. Silenciamos los avisos
  // de deprecación de esas dos APIs concretas: es una elección deliberada,
  // no un olvido.
  Rive.suppressDeprecationWarnings = ["default-state-machine", "names-array", "animation-names"];
}

const FROZEN_SRC = "/streaks/streak-frozen.webp";
const FIRE_SVG_SRC = "/streaks/streak-fire.svg";
const RIVE_SRC = "/streaks/streak-dynamic.riv";

// Nombres reales, confirmados cargando el .riv con el runtime de Rive
// en Node (no inventados): un único artboard "streak", y estas
// animaciones. "Timeline 1" es el bucle continuo de la llama; las
// "Layout_Ndigit" preparan el lienzo de texto para 1/2/3 dígitos; "Pop"
// es la entrada de celebración del número.
const VIEW_MODEL_NAME = "UserStreakVM";
const STREAK_PROPERTY_PATH = "streak";
const PERMANENT_LOOP_ANIMATION = "Timeline 1";
const CELEBRATION_ANIMATION = "Pop";
const DIGIT_LAYOUTS = ["Layout_1digit", "Layout_2digit", "Layout_3digit"] as const;

function digitLayoutFor(value: number): (typeof DIGIT_LAYOUTS)[number] {
  const digits = String(Math.max(0, Math.trunc(value))).length;
  const index = Math.min(DIGIT_LAYOUTS.length, Math.max(1, digits)) - 1;
  return DIGIT_LAYOUTS[index];
}

const QUICK_TEST_VALUES = [1, 7, 14, 38, 99, 100, 365] as const;

type Phase = "frozen" | "celebrating" | "active";

const ICE_BREAK_MS_FULL = 1400;
const ICE_BREAK_MS_REDUCED = 120;
const DEFAULT_CELEBRATION_MS = 2600;
const MIN_CELEBRATION_MS = 1000;
const MAX_CELEBRATION_MS = 6000;

/* ------------------------------------------------------------------ */
/* Capas decorativas                                                    */
/* ------------------------------------------------------------------ */

function SnowLayer() {
  const flakes = useMemo(
    () =>
      Array.from({ length: 22 }, (_, i) => ({
        id: i,
        left: (i * 53.7) % 100,
        size: 2 + ((i * 37) % 5),
        duration: 9 + ((i * 17) % 10),
        delay: -((i * 3.1) % 12),
      })),
    [],
  );

  return (
    <div className={styles.particleLayer} aria-hidden="true">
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
    <div className={styles.particleLayer} aria-hidden="true">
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
    <div className={styles.particleLayer} aria-hidden="true">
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
    <div className={styles.particleLayer} aria-hidden="true">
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

function IceBreakEffect({ runKey, breakMs }: { runKey: number; breakMs: number }) {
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
          delay: 0.2 + (i % 5) * 0.05,
        };
      }),
    [],
  );

  const crackPaths = [
    "M50,50 L34,28 M34,28 L24,18 M34,28 L30,38",
    "M50,50 L70,30 M70,30 L82,20 M70,30 L76,40",
    "M50,50 L30,66 M30,66 L16,74 M30,66 L22,80",
    "M50,50 L72,68 M72,68 L84,78 M72,68 L78,84",
    "M50,50 L50,20",
    "M50,50 L50,82",
  ];

  const breakVars = { ["--break-ms" as string]: `${breakMs}ms` } as CSSProperties;

  return (
    <div className={styles.breakLayer} key={runKey} aria-hidden="true" style={breakVars}>
      <svg className={styles.crackSvg} viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet">
        {crackPaths.map((d, i) => (
          <path key={i} d={d} className={styles.crackPath} style={{ animationDelay: `${i * 0.04}s` }} />
        ))}
      </svg>
      <div className={styles.shatterFlash} />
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

/* ------------------------------------------------------------------ */
/* Página                                                               */
/* ------------------------------------------------------------------ */

export default function StreakLabPage() {
  const reducedMotion = useReducedMotion();
  const breakMs = reducedMotion ? ICE_BREAK_MS_REDUCED : ICE_BREAK_MS_FULL;

  const [phase, setPhase] = useState<Phase>("frozen");
  const [days, setDays] = useState(7);
  const [daysInput, setDaysInput] = useState("7");
  const [particlesOn, setParticlesOn] = useState(true);
  const [celebrationMs, setCelebrationMs] = useState(DEFAULT_CELEBRATION_MS);
  const [breakEffectKey, setBreakEffectKey] = useState(0);
  const [showBreakEffect, setShowBreakEffect] = useState(false);

  // Una sola instancia de Rive para toda la vida de la página: nunca se
  // desmonta ni se vuelve a montar entre estados.
  const { rive, RiveComponent } = useRive({
    src: RIVE_SRC,
    autoplay: false,
    layout: new Layout({ fit: Fit.Contain, alignment: Alignment.Center }),
  });

  const viewModel = useViewModel(rive, { name: VIEW_MODEL_NAME });
  const viewModelInstance = useViewModelInstance(viewModel, { useDefault: true, rive });
  const { setValue: setStreakValue } = useViewModelInstanceNumber(
    STREAK_PROPERTY_PATH,
    viewModelInstance,
  );

  const cycleIdRef = useRef(0);
  const breakTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const celebrationTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimers = useCallback(() => {
    if (breakTimerRef.current) {
      clearTimeout(breakTimerRef.current);
      breakTimerRef.current = null;
    }
    if (celebrationTimerRef.current) {
      clearTimeout(celebrationTimerRef.current);
      celebrationTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  // El número que dibuja el propio .riv viene SIEMPRE de `days`, nunca de
  // un valor fijo. Se mantiene sincronizado exista o no celebración en
  // curso, para que al reactivar siempre se muestre el valor correcto.
  useEffect(() => {
    setStreakValue(days);
  }, [days, setStreakValue]);

  const playCelebration = useCallback(
    (cycleId: number, value: number) => {
      if (!rive) return;
      rive.stop();
      rive.play([digitLayoutFor(value), CELEBRATION_ANIMATION]);
      setBreakEffectKey((k) => k + 1);
      setShowBreakEffect(true);
      breakTimerRef.current = setTimeout(() => {
        if (cycleIdRef.current === cycleId) setShowBreakEffect(false);
      }, breakMs);

      const celebrationDuration = Math.max(
        MIN_CELEBRATION_MS,
        Math.min(MAX_CELEBRATION_MS, celebrationMs),
      );
      celebrationTimerRef.current = setTimeout(() => {
        if (cycleIdRef.current !== cycleId) return;
        rive.stop();
        rive.play([PERMANENT_LOOP_ANIMATION]);
        setPhase("active");
      }, celebrationDuration);
    },
    [rive, breakMs, celebrationMs],
  );

  const activateStreak = useCallback(() => {
    cycleIdRef.current += 1;
    const cycleId = cycleIdRef.current;
    clearTimers();
    setStreakValue(days);
    setPhase("celebrating");
    playCelebration(cycleId, days);
  }, [clearTimers, days, playCelebration, setStreakValue]);

  const freeze = useCallback(() => {
    cycleIdRef.current += 1;
    clearTimers();
    setShowBreakEffect(false);
    rive?.pause();
    setPhase("frozen");
  }, [clearTimers, rive]);

  const repeatCelebration = useCallback(() => {
    if (phase === "frozen") {
      activateStreak();
      return;
    }
    cycleIdRef.current += 1;
    const cycleId = cycleIdRef.current;
    clearTimers();
    setStreakValue(days);
    setPhase("celebrating");
    playCelebration(cycleId, days);
  }, [phase, activateStreak, clearTimers, days, playCelebration, setStreakValue]);

  const jumpToPermanent = useCallback(() => {
    cycleIdRef.current += 1;
    clearTimers();
    setShowBreakEffect(false);
    if (rive) {
      rive.stop();
      rive.play([PERMANENT_LOOP_ANIMATION]);
    }
    setPhase("active");
  }, [clearTimers, rive]);

  const restartSequence = useCallback(() => {
    freeze();
  }, [freeze]);

  // Si el número cambia mientras se está celebrando, la celebración debe
  // reflejar el nuevo valor de inmediato (sin quedarse con el anterior).
  const handleDaysChange = useCallback(
    (nextValue: number) => {
      const safe = Number.isFinite(nextValue) ? Math.max(0, Math.trunc(nextValue)) : 0;
      setDays(safe);
      setDaysInput(String(safe));
      if (phase === "celebrating") {
        cycleIdRef.current += 1;
        const cycleId = cycleIdRef.current;
        clearTimers();
        setStreakValue(safe);
        playCelebration(cycleId, safe);
      }
    },
    [phase, clearTimers, playCelebration, setStreakValue],
  );

  const onDaysInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    setDaysInput(raw);
    if (raw === "") return;
    const parsed = Number(raw);
    if (Number.isFinite(parsed)) handleDaysChange(parsed);
  };

  const resource =
    phase === "frozen"
      ? "streak-frozen.webp"
      : phase === "celebrating"
        ? `streak-dynamic.riv (${digitLayoutFor(days)} + ${CELEBRATION_ANIMATION})`
        : `streak-dynamic.riv (${PERMANENT_LOOP_ANIMATION})`;

  const statusLabel =
    phase === "frozen" ? "Congelada" : phase === "celebrating" ? "Celebrando…" : "Activa (permanente)";

  return (
    <div
      className={[
        styles.stage,
        phase === "frozen"
          ? styles.stageFrozen
          : phase === "celebrating"
            ? styles.stageCelebrating
            : styles.stageActive,
      ].join(" ")}
    >
      <header style={{ padding: "18px 20px 0" }}>
        <p className={styles.pixelLabel} style={{ fontSize: 10, color: "#8fa3c4" }}>
          PEAKSCORE // STREAK LAB
        </p>
      </header>

      <div className={styles.mascotArea}>
        <div className={styles.mascotFrame}>
          {phase === "frozen" && <div className={styles.frozenGlow} />}
          {phase !== "frozen" && <div className={styles.warmGlow} />}

          {particlesOn && phase === "frozen" && (
            <>
              <SnowLayer />
              <IceParticles />
              <FrostSparkles />
            </>
          )}
          {particlesOn && phase !== "frozen" && <EmberParticles />}
          {showBreakEffect && <IceBreakEffect runKey={breakEffectKey} breakMs={breakMs} />}

          {/* La llama Rive está siempre montada (nunca se desmonta): solo
              cambiamos qué anima y si está pausada o no. */}
          <div className={styles.mascotFade} style={{ opacity: phase === "frozen" ? 0 : 1 }}>
            <Image
              src={FIRE_SVG_SRC}
              alt=""
              aria-hidden="true"
              width={440}
              height={440}
              className={styles.fireSilhouette}
            />
            <div className={styles.riveCanvasWrap}>
              <RiveComponent />
            </div>
          </div>

          <AnimatePresence>
            {phase === "frozen" && (
              <motion.div
                key="frozen-mascot"
                className={styles.mascotFade}
                initial={false}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, transition: { duration: reducedMotion ? 0.05 : 0.5 } }}
              >
                <div className={styles.breathing}>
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
          </AnimatePresence>
        </div>
      </div>

      <div style={{ textAlign: "center", paddingBottom: 18 }}>
        <p className={styles.silkLabel} style={{ fontSize: 13, color: "#cfe0ff", margin: "0 0 6px" }}>
          {phase === "active"
            ? "¡Tu llama está despierta!"
            : phase === "celebrating"
              ? "El hielo se está rompiendo…"
              : "«Tu llama está esperando despertar»"}
        </p>
      </div>

      <div className={styles.panel}>
        <div className={styles.panelRow}>
          <label className={styles.silkLabel} style={{ fontSize: 10, color: "#90a0bd" }} htmlFor="streak-days-input">
            currentStreak:
          </label>
          <input
            id="streak-days-input"
            className={styles.numberInput}
            type="number"
            min={0}
            max={99999}
            value={daysInput}
            onChange={onDaysInputChange}
          />
          <span className={styles.silkLabel} style={{ fontSize: 10, color: "#90a0bd" }}>
            pruebas:
          </span>
          {QUICK_TEST_VALUES.map((d) => (
            <button
              key={d}
              type="button"
              className={`${styles.chip} ${days === d ? styles.chipActive : ""}`}
              onClick={() => handleDaysChange(d)}
            >
              {d}
            </button>
          ))}
        </div>

        <div className={styles.panelRow}>
          <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} onClick={activateStreak}>
            🔥 Activar racha
          </button>
          <button type="button" className={`${styles.btn} ${styles.btnFrost}`} onClick={freeze}>
            ❄ Congelar
          </button>
          <button type="button" className={styles.btn} onClick={repeatCelebration}>
            ⟳ Repetir celebración
          </button>
          <button type="button" className={styles.btn} onClick={jumpToPermanent}>
            ⏭ Saltar a permanente
          </button>
          <button type="button" className={styles.btn} onClick={restartSequence}>
            ↻ Reiniciar secuencia
          </button>
          <button
            type="button"
            className={`${styles.btn} ${particlesOn ? styles.btnToggleOn : ""}`}
            onClick={() => setParticlesOn((v) => !v)}
          >
            {particlesOn ? "Partículas: ON" : "Partículas: OFF"}
          </button>
        </div>

        <div className={styles.panelRow}>
          <label className={styles.silkLabel} style={{ fontSize: 10, color: "#90a0bd" }} htmlFor="celebration-ms">
            Duración celebración: {(celebrationMs / 1000).toFixed(1)}s
          </label>
          <input
            id="celebration-ms"
            type="range"
            className={styles.slider}
            min={MIN_CELEBRATION_MS}
            max={MAX_CELEBRATION_MS}
            step={100}
            value={celebrationMs}
            onChange={(e) => setCelebrationMs(Number(e.target.value))}
          />
        </div>

        <div className={styles.infoGrid}>
          <div className={styles.infoCard}>
            <div className={styles.infoCardLabel}>Estado actual</div>
            <div className={styles.infoCardValue}>{statusLabel}</div>
          </div>
          <div className={styles.infoCard}>
            <div className={styles.infoCardLabel}>currentStreak</div>
            <div className={styles.infoCardValue}>{days}</div>
          </div>
          <div className={styles.infoCard}>
            <div className={styles.infoCardLabel}>Recurso / animación</div>
            <div className={styles.infoCardValue}>{resource}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
