"use client";

/**
 * STREAK LAB — /dev/streak-lab
 *
 * Laboratorio aislado para el futuro sistema de rachas. Todo el estado vive en
 * memoria: no toca Supabase, ni XP, ni el navbar, ni ninguna otra página.
 *
 *   frozen      → la mascota atrapada en `streak-frozen.webp`.
 *   celebrating → el hielo revienta y aparece el número real de días, debajo
 *                 de la llama y solo mientras dura la celebración.
 *   active      → la llama viva, sin ningún contador en pantalla.
 *
 * La llama evoluciona por etapas y se viste con prendas que se desbloquean al
 * alcanzar cierta racha (catálogo en `streak-catalog.ts`).
 */

import localFont from "next/font/local";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useMemo, useRef, useState, useSyncExternalStore, type ChangeEvent, type CSSProperties } from "react";

import { TIERS, tierIndexFor, type StreakPhase } from "./flame-engine";
import { EvolutionPath } from "./EvolutionPath";
import { RollingNumber } from "./RollingNumber";
import { StreakMascot, type StreakMascotHandle } from "./StreakMascot";
import { Wardrobe } from "./Wardrobe";
import { WARDROBE, allowedLook, nextReward, rewardsAt, type Look } from "./streak-catalog";
import styles from "./streak-lab.module.css";

const nunito = localFont({
  src: "./fonts/nunito-latin.woff2",
  weight: "200 1000",
  variable: "--font-streak",
  display: "swap",
});

const TEST_VALUES = [1, 7, 14, 38, 99, 100, 365] as const;
const WEEK = ["L", "M", "X", "J", "V", "S", "D"] as const;
const MAX_DAYS = 9999;

const noSubscription = () => () => {};
/** Lunes = 0 … domingo = 6. En el servidor no se conoce el día del usuario. */
const useWeekday = () =>
  useSyncExternalStore(
    noSubscription,
    () => (new Date().getDay() + 6) % 7,
    () => -1,
  );

function WeekStrip({ streak }: { streak: number }) {
  const today = useWeekday();
  return (
    <ol className={styles.week} aria-label="Esta semana">
      {WEEK.map((label, index) => {
        const lit = today >= 0 && index <= today && today - index < streak;
        return (
          <li key={label} className={index === today ? styles.weekToday : undefined}>
            <span>{label}</span>
            <i className={lit ? styles.dayLit : styles.day} style={{ "--i": index } as CSSProperties}>
              {lit && (
                <svg viewBox="0 0 24 24" aria-label="Completado">
                  <path d="M6 12.5l4.2 4.2L18.5 8" />
                </svg>
              )}
            </i>
          </li>
        );
      })}
    </ol>
  );
}

/** Avance hacia el siguiente premio. Lo nombra sin mostrar cuántos días llevas. */
function RewardBar({ streak }: { streak: number }) {
  const next = nextReward(streak);
  return (
    <div className={styles.goal}>
      <div className={styles.goalTrack}>
        <div className={styles.goalFill} style={{ transform: `scaleX(${next?.progress ?? 1})` }} />
      </div>
      <span>{next ? <>Próximo premio: <b>{next.item.name}</b></> : <b>Armario completo</b>}</span>
    </div>
  );
}

const TABS = [
  { id: "evolution", label: "Evolución" },
  { id: "wardrobe", label: "Armario" },
  { id: "tests", label: "Pruebas" },
] as const;

const ALL_UNLOCKED = Math.max(...WARDROBE.map((entry) => entry.days));

export default function StreakLabPage() {
  const reducedMotion = useReducedMotion() ?? false;
  const mascot = useRef<StreakMascotHandle>(null);

  const [phase, setPhase] = useState<StreakPhase>("frozen");
  const [days, setDays] = useState(7);
  const [draft, setDraft] = useState("7");
  const [celebrationMs, setCelebrationMs] = useState(3200);
  const [particles, setParticles] = useState(true);
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("evolution");
  const [wanted, setWanted] = useState<Look>({});
  const [unlockAll, setUnlockAll] = useState(false);
  const [evolved, setEvolved] = useState<number | null>(null);

  // Con la llama congelada la racha es 0: el selector solo prepara la prueba.
  const currentStreak = phase === "frozen" ? 0 : days;
  const tier = TIERS[tierIndexFor(days)];
  // Lo ganado no se pierde al congelarse: el armario depende de los días elegidos.
  const wardrobeStreak = unlockAll ? ALL_UNLOCKED : days;
  const look = useMemo(() => allowedLook(wanted, wardrobeStreak), [wanted, wardrobeStreak]);
  const rewards = rewardsAt(days);

  const changeDays = (next: number) => {
    const safe = Math.min(MAX_DAYS, Math.max(1, Math.trunc(next)));
    setDays(safe);
    setDraft(String(safe));
  };

  const onDraft = (event: ChangeEvent<HTMLInputElement>) => {
    const raw = event.target.value;
    setDraft(raw);
    const parsed = Number(raw);
    if (raw !== "" && Number.isFinite(parsed) && parsed >= 1) changeDays(parsed);
  };

  const restart = () => {
    mascot.current?.freeze();
    mascot.current?.wake();
  };

  /** Lleva la prueba a una etapa y reproduce su evolución. */
  const showStage = (stageDays: number) => {
    changeDays(stageDays);
    // El motor recibe los días nuevos tras el render.
    requestAnimationFrame(() => mascot.current?.replayEvolution());
  };

  return (
    <main className={`${styles.lab} ${nunito.variable}`}>
      <section className={styles.stage} data-phase={phase} data-tier={tierIndexFor(days)}>
        <div className={styles.scene}>
          <StreakMascot
            ref={mascot}
            currentStreak={days}
            phase={phase}
            onPhase={setPhase}
            onEvolve={setEvolved}
            look={look}
            celebrationMs={celebrationMs}
            particles={particles}
            reducedMotion={reducedMotion}
          />
          <AnimatePresence>
            {phase === "celebrating" && (
              <motion.div
                key="count"
                className={styles.count}
                initial={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.3, y: 70 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, ...(!reducedMotion && { scale: 0.5, y: 60 }), transition: { duration: 0.22, ease: "easeIn" } }}
                transition={
                  reducedMotion
                    ? { duration: 0.15 }
                    : { type: "spring", stiffness: 260, damping: 17, delay: 0.38 }
                }
              >
                <RollingNumber value={days} reducedMotion={reducedMotion} />
                <span className={styles.countLabel}>{days === 1 ? "día de racha" : "días de racha"}</span>
              </motion.div>
            )}
            {evolved !== null && (
              <motion.p
                key="evolved"
                className={styles.evolved}
                role="status"
                initial={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.4 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: reducedMotion ? 1 : 0.8 }}
                transition={reducedMotion ? { duration: 0.15 } : { type: "spring", stiffness: 300, damping: 16 }}
              >
                ¡Evolucionó a <b>{TIERS[evolved].name}</b>!
              </motion.p>
            )}
          </AnimatePresence>
        </div>

        <div className={styles.card}>
          <div className={styles.headline} aria-live="polite">
            <h1>
              {phase === "frozen"
                ? "Tu llama está esperando despertar"
                : phase === "celebrating"
                  ? "¡Racha encendida!"
                  : "¡Tu llama sigue encendida!"}
            </h1>
            <p>
              {phase === "frozen"
                ? "0 días. Toca el hielo tres veces para romperlo."
                : phase === "celebrating" && rewards.length > 0
                  ? `Premio desbloqueado: ${rewards.map((entry) => entry.name).join(" y ")}.`
                  : "Tócala, acaríciala o agárrala y lánzala."}
            </p>
          </div>
          <WeekStrip streak={currentStreak} />
          <RewardBar streak={currentStreak} />
          <button
            type="button"
            className={styles.cta}
            onClick={() => (phase === "frozen" ? mascot.current?.wake() : mascot.current?.celebrate())}
          >
            {phase === "frozen" ? "Despertar llama" : "Celebrar otra vez"}
          </button>
        </div>
      </section>

      <aside className={styles.tools} aria-label="Controles del laboratorio">
        <h2 className={styles.srOnly}>Streak Lab</h2>
        <div className={styles.tabs} role="group" aria-label="Secciones">
          {TABS.map((entry) => (
            <button key={entry.id} type="button" aria-pressed={tab === entry.id} onClick={() => setTab(entry.id)}>
              {entry.label}
            </button>
          ))}
        </div>

        {tab === "evolution" && <EvolutionPath current={tierIndexFor(days)} onPick={showStage} />}
        {tab === "wardrobe" && <Wardrobe streak={wardrobeStreak} look={look} onLook={setWanted} />}
        {tab === "tests" && (
          <>
            <div className={styles.group}>
              <label htmlFor="streak-days">Días de racha</label>
              <div className={styles.stepper}>
                <button type="button" aria-label="Un día menos" onClick={() => changeDays(days - 1)}>
                  −
                </button>
                <input
                  id="streak-days"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={MAX_DAYS}
                  value={draft}
                  onChange={onDraft}
                  onBlur={() => setDraft(String(days))}
                />
                <button type="button" aria-label="Un día más" onClick={() => changeDays(days + 1)}>
                  +
                </button>
              </div>
              <div className={styles.chips}>
                {TEST_VALUES.map((value) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={days === value}
                    onClick={() => changeDays(value)}
                  >
                    {value}
                  </button>
                ))}
              </div>
            </div>

            <div className={styles.group}>
              <span>Secuencia</span>
              <div className={styles.actions}>
                <button type="button" disabled={phase !== "frozen"} onClick={() => mascot.current?.wake()}>
                  Activar racha
                </button>
                <button type="button" disabled={phase === "frozen"} onClick={() => mascot.current?.freeze()}>
                  Congelar
                </button>
                <button type="button" onClick={() => mascot.current?.celebrate()}>
                  Repetir celebración
                </button>
                <button type="button" disabled={phase === "active"} onClick={() => mascot.current?.goActive()}>
                  Saltar a llama viva
                </button>
                <button type="button" onClick={restart}>
                  Reiniciar todo
                </button>
              </div>
            </div>

            <div className={styles.group}>
              <label htmlFor="celebration">
                Duración de la celebración <output>{(celebrationMs / 1000).toFixed(1)} s</output>
              </label>
              <input
                id="celebration"
                type="range"
                min={1500}
                max={7000}
                step={100}
                value={celebrationMs}
                onChange={(event) => setCelebrationMs(Number(event.target.value))}
              />
            </div>

            <label className={styles.switch}>
              Partículas
              <input
                type="checkbox"
                role="switch"
                checked={particles}
                onChange={(event) => setParticles(event.target.checked)}
              />
            </label>

            <label className={styles.switch}>
              Desbloquear todo el armario
              <input
                type="checkbox"
                role="switch"
                checked={unlockAll}
                onChange={(event) => setUnlockAll(event.target.checked)}
              />
            </label>

            <dl className={styles.facts}>
              <div>
                <dt>Estado</dt>
                <dd>{phase}</dd>
              </div>
              <div>
                <dt>currentStreak</dt>
                <dd>{currentStreak}</dd>
              </div>
              <div>
                <dt>Evolución</dt>
                <dd>
                  {tier.name} (desde {tier.from || 1})
                </dd>
              </div>
            </dl>
          </>
        )}
      </aside>
    </main>
  );
}
