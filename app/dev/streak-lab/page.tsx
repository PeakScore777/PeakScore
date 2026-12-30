"use client";

/**
 * STREAK LAB — /dev/streak-lab
 *
 * Banco de pruebas de la racha. Monta EXACTAMENTE la misma experiencia que
 * /perfil/racha con un estado en memoria: no lee ni escribe ninguna cuenta.
 */

import { useCallback, useRef, useState, type ChangeEvent } from "react";

import styles from "@/components/racha/racha.module.css";
import { RachaStudio } from "@/components/racha/RachaStudio";
import type { StreakMascotHandle } from "@/components/racha/StreakMascot";
import { parseLineup } from "@/lib/creature/variants";
import { CHESTS } from "@/lib/streak/catalog";
import { bogotaDate, celebrateTier, openChest, parseForm, parseName, parseSets, parseTemperament, wearLook, type StreakState } from "@/lib/streak/state";
import { TIERS, evolutionOf, type StreakPhase } from "@/lib/streak/tiers";

const SEEDS = [2026, 7, 451, 9001] as const;
const TEST_VALUES = [1, 7, 14, 30, 38, 99, 100, 365] as const;
const MAX_DAYS = 9999;
const ALL_DAYS = CHESTS.map((chest) => chest.day);
const ALL_UNLOCKED = Math.max(...ALL_DAYS);
const START: StreakState = { streak: 6, todayStreak: 7, litToday: false, best: 6, opened: [1, 2, 3], celebratedTier: 0, outfits: [], look: {}, sets: [], form: null, seed: 2026, lineup: {}, name: "", temperament: null, dates: [] };

export default function StreakLabPage() {
  const mascot = useRef<StreakMascotHandle>(null);
  const [state, setState] = useState(START);
  const [draft, setDraft] = useState("7");
  const [phase, setPhase] = useState<StreakPhase>("frozen");
  const [celebrationMs, setCelebrationMs] = useState(3200);
  const [particles, setParticles] = useState(true);
  const [failNext, setFailNext] = useState(false);

  const days = state.todayStreak;
  const currentStreak = phase === "frozen" ? 0 : days;

  const changeDays = (next: number) => {
    const safe = Math.min(MAX_DAYS, Math.max(1, Math.trunc(next)));
    setDraft(String(safe));
    setState((s) => ({ ...s, todayStreak: safe, streak: s.litToday ? safe : safe - 1, best: s.litToday ? Math.max(s.best, safe) : s.best }));
  };
  const onDraft = (event: ChangeEvent<HTMLInputElement>) => {
    const raw = event.target.value;
    setDraft(raw);
    const parsed = Number(raw);
    if (raw !== "" && Number.isFinite(parsed) && parsed >= 1) changeDays(parsed);
  };
  const freeze = () => {
    mascot.current?.freeze();
    setState((s) => ({ ...s, litToday: false }));
  };

  const tests = (
    <div className={styles.lab}>
      <div className={styles.group}>
        <label htmlFor="streak-days">Días de racha</label>
        <div className={styles.stepper}>
          <button type="button" aria-label="Un día menos" onClick={() => changeDays(days - 1)}>−</button>
          <input id="streak-days" type="number" inputMode="numeric" min={1} max={MAX_DAYS} value={draft} onChange={onDraft} onBlur={() => setDraft(String(days))} />
          <button type="button" aria-label="Un día más" onClick={() => changeDays(days + 1)}>+</button>
        </div>
        <div className={styles.chips}>
          {TEST_VALUES.map((value) => (
            <button key={value} type="button" aria-pressed={days === value} onClick={() => changeDays(value)}>{value}</button>
          ))}
        </div>
      </div>

      <div className={styles.group}>
        <span>Secuencia</span>
        <div className={styles.actions}>
          <button type="button" disabled={phase !== "frozen"} onClick={() => mascot.current?.wake()}>Activar racha</button>
          <button type="button" disabled={phase === "frozen"} onClick={freeze}>Congelar</button>
          <button type="button" onClick={() => { mascot.current?.freeze(); setDraft("1"); setState((s) => ({ ...s, litToday: false, streak: 0, todayStreak: 1 })); }}>Perder la racha</button>
          <button type="button" onClick={() => mascot.current?.celebrate()}>Repetir celebración</button>
          <button type="button" disabled={phase === "active"} onClick={() => mascot.current?.goActive()}>Saltar a llama viva</button>
          <button type="button" onClick={() => { freeze(); mascot.current?.wake(); }}>Reiniciar todo</button>
          <button type="button" onClick={() => mascot.current?.cheer(1)}>Recompensa especial</button>
          <button type="button" onClick={() => setState((s) => ({ ...s, opened: [], look: {} }))}>Volver a cerrar los cofres</button>
          <button type="button" onClick={() => setState((s) => ({ ...s, celebratedTier: 0 }))}>Repetir la evolución</button>
        </div>
      </div>

      <div className={styles.group}>
        <span>Linaje de otra cuenta</span>
        <div className={styles.chips}>
          {SEEDS.map((seed, i) => (
            <button key={seed} type="button" aria-pressed={state.seed === seed} onClick={() => setState((s) => ({ ...s, seed, lineup: {} }))}>{`Cuenta ${i + 1}`}</button>
          ))}
        </div>
      </div>

      <div className={styles.group}>
        <label htmlFor="celebration">Duración de la celebración <output>{(celebrationMs / 1000).toFixed(1)} s</output></label>
        <input id="celebration" type="range" min={1500} max={7000} step={100} value={celebrationMs} onChange={(event) => setCelebrationMs(Number(event.target.value))} />
      </div>

      <label className={styles.switch}>
        Partículas
        <input type="checkbox" role="switch" checked={particles} onChange={(event) => setParticles(event.target.checked)} />
      </label>
      <label className={styles.switch}>
        Abrir todos los cofres
        <input
          type="checkbox" role="switch" checked={state.opened.length === ALL_DAYS.length}
          onChange={(event) => setState((s) => (event.target.checked ? { ...s, best: ALL_UNLOCKED, opened: ALL_DAYS } : { ...s, best: s.streak, opened: [], look: {} }))}
        />
      </label>
      <label className={styles.switch}>
        Fallar el próximo guardado
        <input type="checkbox" role="switch" checked={failNext} onChange={(event) => setFailNext(event.target.checked)} />
      </label>

      <dl className={styles.facts}>
        <div><dt>Estado</dt><dd>{phase}</dd></div>
        <div><dt>currentStreak</dt><dd>{currentStreak}</dd></div>
        <div><dt>Mejor racha</dt><dd>{state.best}</dd></div>
        <div><dt>Evolución</dt><dd>{TIERS[evolutionOf(state).reached].name}</dd></div>
      </dl>
    </div>
  );

  // Mismas funciones puras que usa el servidor: el laboratorio no tiene reglas propias.
  const answer = useCallback(async (next: (s: StreakState) => StreakState | null): Promise<string | null> => {
    if (failNext) {
      setFailNext(false);
      return "Fallo simulado del laboratorio.";
    }
    setState((s) => next(s) ?? s);
    return null;
  }, [failNext]);
  const onIgnite = useCallback(() => answer((s) => ({ ...s, litToday: true, streak: s.todayStreak, best: Math.max(s.best, s.todayStreak) })), [answer]);
  const onCelebrated = useCallback((tier: number) => answer((s) => celebrateTier(s, tier, bogotaDate(Date.now()))), [answer]);

  return (
    <main>
      <RachaStudio
        state={state}
        mascotRef={mascot}
        onPhaseChange={setPhase}
        celebrationMs={celebrationMs}
        particles={particles}
        extra={{ label: "Pruebas", content: tests }}
        onIgnite={onIgnite}
        onCelebrated={onCelebrated}
        onOpenChest={(day) => answer((s) => openChest(s, day))}
        onSave={(patch) => answer((s) => {
          let next = patch.look ? wearLook(s, patch.look) : s;
          if (patch.sets) next = { ...next, sets: parseSets(patch.sets, s) };
          if (patch.form !== undefined) next = { ...next, form: parseForm(patch.form, s.best) };
          if (patch.lineup) next = { ...next, lineup: { ...s.lineup, ...parseLineup(patch.lineup, s.seed, s.best) } };
          if (patch.name !== undefined) next = { ...next, name: parseName(patch.name) };
          if (patch.temperament !== undefined) next = { ...next, temperament: parseTemperament(patch.temperament) };
          return next;
        })}
      />
    </main>
  );
}
