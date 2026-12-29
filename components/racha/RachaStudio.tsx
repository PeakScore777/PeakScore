"use client";

/**
 * La experiencia de la racha. La usan la página del perfil y el laboratorio:
 * aquí vive la interfaz; quién guarda los datos lo decide quien la monta.
 *
 *   frozen      → la mascota espera dentro del hielo.
 *   celebrating → revienta el hielo y el número de días rueda en grande.
 *   active      → llama viva; los días se leen en la esquina de la escena.
 */

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode, type RefObject } from "react";

import type { Trait } from "@/lib/creature/dna";
import { findForm, formOwned, type FormId } from "@/lib/creature/forms";
import { ENERGY_LABEL, energyFor } from "@/lib/creature/energy";
import type { PetVariant } from "@/lib/creature/lineage";
import { stageName } from "@/lib/creature/stages";
import { chosenVariant, type Lineup } from "@/lib/creature/variants";
import { findPower, type PowerId } from "@/lib/creature/powers";
import { nunito } from "@/lib/fonts/nunito";
import { OUTFITS, allowedLook, findChest, readyChests, sameLook, wearsAll, type Chest, type Look } from "@/lib/streak/catalog";
import { CLOSET_LOCKED, closetLocked, type SavedSet, type StreakState } from "@/lib/streak/state";
import { TIERS, evolutionOf, type StreakPhase } from "@/lib/streak/tiers";
import { ChestOpening } from "./ChestOpening";
import { ChestShelf } from "./ChestShelf";
import { EvolutionPath } from "./EvolutionPath";
import { CharacterSheet, Forms } from "./Forms";
import { Icon, type IconName } from "./icons";
import { Outfits } from "./Outfits";
import { PhotoStudio } from "./PhotoStudio";
import { PowerDock, Powers } from "./Powers";
import { RollingNumber } from "./RollingNumber";
import { StreakMascot, type StreakMascotHandle } from "./StreakMascot";
import { SoundBoard } from "@/components/creature-engine/sound";
import { ThumbnailProvider } from "./Thumbnail";
import { useDarkTheme } from "./useDarkTheme";
import { Wardrobe } from "./Wardrobe";
import styles from "./racha.module.css";

const WEEK = ["L", "M", "X", "J", "V", "S", "D"] as const;
const noSubscription = () => () => {};
/** Lunes = 0 … domingo = 6. En el servidor no se conoce el día del usuario. */
const useWeekday = () => useSyncExternalStore(noSubscription, () => (new Date().getDay() + 6) % 7, () => -1);

function WeekStrip({ streak, litToday }: { streak: number; litToday: boolean }) {
  const today = useWeekday();
  return (
    <ol className={styles.week} aria-label="Esta semana">
      {WEEK.map((label, index) => {
        const ago = today - index;
        const lit = today >= 0 && ago >= (litToday ? 0 : 1) && ago < streak;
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

/** Avance hacia la siguiente evolución. */
function RewardBar({ streak, tier, form }: { streak: number; tier: number; form: FormId | null }) {
  const next = TIERS[tier + 1];
  const progress = next ? Math.max(0, streak - TIERS[tier].from) / (next.from - TIERS[tier].from) : 1;
  return (
    <div className={styles.goal}>
      <div className={styles.goalTrack}>
        <div className={styles.goalFill} style={{ transform: `scaleX(${progress})` }} />
      </div>
      <span>{next ? <>Próxima evolución: <b>{form ? stageName(form, tier + 1) : next.name}</b>, en {next.from - streak} {next.from - streak === 1 ? "día" : "días"}</> : <b>Evolución máxima</b>}</span>
    </div>
  );
}

const CAMERA: readonly { icon: IconName; label: string; run: (mascot: StreakMascotHandle) => void }[] = [
  { icon: "left", label: "Girar a la izquierda", run: (mascot) => mascot.orbit(-0.7) },
  { icon: "right", label: "Girar a la derecha", run: (mascot) => mascot.orbit(0.7) },
  { icon: "plus", label: "Acercar", run: (mascot) => mascot.zoom(0.8) },
  { icon: "minus", label: "Alejar", run: (mascot) => mascot.zoom(1.25) },
  { icon: "reset", label: "Restaurar vista", run: (mascot) => mascot.resetCamera() },
];

/** Lo que se puede guardar en la cuenta. El servidor vuelve a comprobarlo todo. */
export interface StreakPatch {
  look?: Look;
  sets?: SavedSet[];
  form?: FormId | null;
  lineup?: Lineup;
  name?: string;
  temperament?: Trait | null;
}

interface Toast {
  key: number;
  title: string;
  name: string;
}

export interface RachaStudioProps {
  state: StreakState;
  /** Suma el día. Devuelve un mensaje de error o null si salió bien. */
  onIgnite: () => Promise<string | null>;
  /** Guarda ropa, conjuntos, forma, nombre o carácter. Mismo contrato que `onIgnite`. */
  onSave: (patch: StreakPatch) => Promise<string | null>;
  /** Reclama el cofre de ese día. */
  onOpenChest: (day: number) => Promise<string | null>;
  /** Anota que esa evolución ya se celebró. */
  onCelebrated: (tier: number) => Promise<string | null>;
  mascotRef?: RefObject<StreakMascotHandle | null>;
  onPhaseChange?: (phase: StreakPhase) => void;
  celebrationMs?: number;
  particles?: boolean;
  /** Pestaña adicional: solo la usa el laboratorio. */
  extra?: { label: string; content: ReactNode };
}

type Tab = "wardrobe" | "outfits" | "chests" | "evolution" | "forms" | "powers" | "studio" | "extra";

export function RachaStudio({
  state, onIgnite, onSave, onOpenChest, onCelebrated, mascotRef, onPhaseChange, celebrationMs = 3200, particles = true, extra,
}: RachaStudioProps) {
  const reducedMotion = useReducedMotion() ?? false;
  const ownRef = useRef<StreakMascotHandle>(null);
  const mascot = mascotRef ?? ownRef;
  const [sound] = useState(() => new SoundBoard());
  const soundOn = useSyncExternalStore(sound.subscribe, sound.isEnabled, () => true);

  const [phase, setPhase] = useState<StreakPhase>("frozen");
  const [tab, setTab] = useState<Tab>("wardrobe");
  const [trial, setTrial] = useState<Look>(state.look);
  const [preview, setPreview] = useState<number | null>(null);
  const [evolved, setEvolved] = useState<number | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [chest, setChest] = useState<Chest | null>(null);
  const dark = useDarkTheme();
  const [form, setForm] = useState<FormId | null>(state.form);
  /** Variante que se está probando, sea suya o no. */
  const [tryVariant, setTryVariant] = useState<PetVariant | null>(null);
  const [changing, setChanging] = useState(false);
  const [power, setPower] = useState<PowerId | null>(null);
  const [cooling, setCooling] = useState<ReadonlySet<PowerId>>(new Set());
  const [backdrop, setBackdrop] = useState<readonly [string, string] | null>(null);
  const [render, setRender] = useState<"loading" | "ready" | "failed">("loading");

  const days = state.todayStreak;
  const { reached: realTier, shown: waitingTier, pending } = evolutionOf(state);
  const shownTier = preview ?? waitingTier;
  /** Con una mascota mítica elegida el armario es solo de consulta. */
  const locked = closetLocked(form);
  const wearable = useMemo(() => allowedLook(trial, state), [trial, state]);
  const dirty = !sameLook(trial, state.look);
  const borrowed = !sameLook(trial, wearable);
  const ready = useMemo(() => readyChests(state), [state]);

  // Quien ya encendió la llama hoy la encuentra viva al entrar.
  const startsLit = useRef(state.litToday);
  useEffect(() => {
    if (startsLit.current) mascot.current?.goActive();
  }, [mascot]);
  useEffect(() => () => sound.dispose(), [sound]);

  useEffect(() => {
    // El aviso espera a que termine la transformación.
    if (!toast || evolved !== null) return;
    const timer = window.setTimeout(() => setToast(null), 4600);
    return () => window.clearTimeout(timer);
  }, [toast, evolved]);

  // La evolución pendiente se reproduce una vez, cuando la llama ya está viva.
  const evolving = useRef(false);
  const pendingTier = phase === "active" && state.litToday && render !== "loading" ? pending : null;
  useEffect(() => {
    if (pendingTier === null || evolving.current) return;
    evolving.current = true;
    const from = state.celebratedTier;
    const timer = window.setTimeout(() => {
      mascot.current?.evolve(pendingTier, from);
      void onCelebrated(pendingTier).finally(() => {
        evolving.current = false;
      });
    }, 500);
    return () => {
      window.clearTimeout(timer);
      evolving.current = false;
    };
  }, [pendingTier, state.celebratedTier, mascot, onCelebrated]);

  const announce = (title: string, name: string) => setToast({ key: Date.now(), title, name });

  const changePhase = useCallback((next: StreakPhase) => {
    setPhase(next);
    onPhaseChange?.(next);
    if (next !== "celebrating" || state.litToday) return;
    setError("");
    void onIgnite().then((problem) => {
      if (!problem) return;
      setError(problem);
      mascot.current?.freeze();
    });
  }, [mascot, onIgnite, onPhaseChange, state.litToday]);

  const onReady = useCallback((supported: boolean) => setRender(supported ? "ready" : "failed"), []);

  /* La espera se refleja aquí, pero quien la hace cumplir es el motor. */
  const lastPower = useRef<PowerId | null>(null);
  const onPower = useCallback((id: PowerId | null) => {
    setPower(id);
    const done = lastPower.current;
    lastPower.current = id;
    if (id || !done) return;
    setCooling((before) => new Set(before).add(done));
    window.setTimeout(() => setCooling((before) => { const next = new Set(before); next.delete(done); return next; }), (findPower(done)?.cooldown ?? 1) * 1000);
  }, []);

  const savedForm = useRef(state.form);
  useEffect(() => {
    savedForm.current = state.form;
  }, [state.form]);
  const onForm = useCallback((id: FormId | null, busy: boolean) => {
    setForm(id);
    setChanging(busy);
    // Una forma que aún no es suya se puede mirar, pero no se guarda.
    const entry = findForm(id);
    if (busy || id === savedForm.current || (entry && !formOwned(entry, state.best))) return;
    savedForm.current = id;
    void onSave({ form: id }).then((problem) => { if (problem) setError(problem); });
  }, [onSave, state.best]);

  const store = async (patch: StreakPatch) => {
    if (locked && (patch.look !== undefined || patch.sets !== undefined)) return;
    setError("");
    const problem = await onSave(patch);
    if (problem) setError(problem);
  };

  const tryOn = (look: Look) => {
    if (locked) return;
    setError("");
    setTrial(look);
  };

  const showTier = (index: number) => {
    if (index === shownTier) return;
    const from = shownTier;
    setPreview(index === waitingTier ? null : index);
    mascot.current?.evolve(index, from);
  };

  const save = async (look: Look) => {
    if (locked) return;
    setSaving(true);
    setError("");
    const problem = await onSave({ look });
    setSaving(false);
    if (problem) {
      setError(problem);
      return;
    }
    const complete = OUTFITS.find((outfit) => wearsAll(look, outfit.look) && !state.outfits.includes(outfit.id));
    if (complete) announce("Conjunto completo", complete.name);
    mascot.current?.cheer(complete ? 1 : 0.3);
  };

  const equip = async () => {
    setTrial(wearable);
    await save(wearable);
  };

  const equipFromChest = (wear: Look) => {
    if (locked) return;
    const look = { ...state.look, ...wear };
    setChest(null);
    setTrial(look);
    void save(look);
  };

  const startChest = (next: Chest) => {
    setError("");
    sound.unlock();
    setChest(next);
  };

  const tabs: { id: Tab; label: string; badge?: number }[] = [
    { id: "wardrobe", label: "Armario" },
    { id: "outfits", label: "Conjuntos" },
    { id: "chests", label: "Cofres", badge: ready.length },
    { id: "evolution", label: "Evolución" },
    { id: "forms", label: "Mascotas" },
    { id: "powers", label: "Poderes" },
    { id: "studio", label: "Estudio" },
    ...(extra ? [{ id: "extra" as const, label: extra.label }] : []),
  ];

  const lit = state.litToday && phase !== "frozen";
  const busy = phase !== "active" || changing || evolved !== null;
  const energy = energyFor({ litToday: state.litToday, streak: state.streak, nextStreak: days, reigniting: phase === "celebrating" });
  const { lineup, seed, best } = state;
  const variantOf = useCallback((species: FormId) => (tryVariant?.species === species ? tryVariant : chosenVariant(species, lineup[species], seed, best)), [tryVariant, lineup, seed, best]);
  const pickVariant = (variant: PetVariant, owned: boolean) => {
    setTryVariant(owned ? null : variant);
    if (form === variant.species) mascot.current?.variant(variant);
    if (owned) void store({ lineup: { [variant.species]: variant.id } });
  };
  const powers = {
    best: state.best, active: power, cooling, busy, form,
    onPower: (id: PowerId) => mascot.current?.power(id), onCancel: () => mascot.current?.cancelPower(),
  };
  const seen = findForm(form);
  const chestReady = phase === "active" && ready.length > 0;

  return (
    <ThumbnailProvider enabled={render === "ready"}>
      <div className={`${styles.frame} ${nunito.variable}`}>
        <div className={styles.studio} data-phase={phase} data-tier={shownTier}>
          <section className={styles.scene} aria-label="Tu mascota" style={backdrop ? { background: `radial-gradient(circle at 50% 42%, ${backdrop[0]}, ${backdrop[1]})` } : undefined}>
            <StreakMascot
              ref={mascot} tier={shownTier} form={state.form} variantOf={variantOf} energy={energy} temperament={state.temperament} dark={dark} phase={phase}
              onPhase={changePhase} onEvolve={setEvolved} onReady={onReady} onPower={onPower} onForm={onForm}
              look={trial} celebrationMs={celebrationMs} particles={particles} reducedMotion={reducedMotion} paused={chest !== null} sound={sound}
            />
            {phase !== "celebrating" && !backdrop && (
              <p className={styles.days} data-lit={lit || undefined}>
                <Icon name="flame" />
                <b>{lit ? days : Math.max(0, days - 1)}</b>
                <span>{(lit ? days : days - 1) === 1 ? "día" : "días"}{state.name && <small>{state.name}</small>}</span>
              </p>
            )}
            {render === "ready" && phase === "active" && !backdrop && <PowerDock {...powers} />}
            {render !== "failed" && (
              <div className={styles.camera} role="group" aria-label="Cámara y sonido">
                {CAMERA.map((button) => (
                  <button key={button.icon} type="button" aria-label={button.label} title={button.label} onClick={() => { if (mascot.current) button.run(mascot.current); }}><Icon name={button.icon} /></button>
                ))}
                <button
                  type="button" aria-pressed={soundOn} aria-label="Efectos de sonido" title={soundOn ? "Silenciar" : "Activar sonido"}
                  onClick={() => { sound.unlock(); sound.setEnabled(!soundOn); if (!soundOn) sound.play("tap"); }}
                >
                  <Icon name={soundOn ? "sound" : "mute"} />
                </button>
              </div>
            )}
            <AnimatePresence>
              {phase === "celebrating" && (
                <motion.div
                  key="count"
                  className={styles.count}
                  initial={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.3, y: 70 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, ...(!reducedMotion && { scale: 0.5, y: 60 }), transition: { duration: 0.22, ease: "easeIn" } }}
                  transition={reducedMotion ? { duration: 0.15 } : { type: "spring", stiffness: 260, damping: 17, delay: 0.38 }}
                >
                  <RollingNumber value={days} reducedMotion={reducedMotion} />
                  <span className={styles.countLabel}>{days === 1 ? "día de racha" : "días de racha"}</span>
                </motion.div>
              )}
            </AnimatePresence>
            <div className={styles.notices} role="status">
              <AnimatePresence mode="popLayout">
                {evolved !== null && (
                  <motion.p
                    key="evolved"
                    className={styles.evolved}
                    data-tier={evolved}
                    initial={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.4 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: reducedMotion ? 1 : 0.8 }}
                    transition={reducedMotion ? { duration: 0.15 } : { type: "spring", stiffness: 300, damping: 16 }}
                  >
                    <span>¡Evolucionó a <b>{form ? `${findForm(form)?.name}: ${stageName(form, evolved)}` : TIERS[evolved].name}</b>!</span>
                  </motion.p>
                )}
                {toast && evolved === null && (
                  <motion.p
                    key={toast.key}
                    className={styles.evolved}
                    initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -40 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                  >
                    <span>{toast.title}: <b>{toast.name}</b></span>
                  </motion.p>
                )}
              </AnimatePresence>
            </div>
            {seen && !formOwned(seen, state.best) && phase === "active" && !changing && (
              <p className={styles.previewing}>
                Vista previa de {seen.name}
                <button type="button" onClick={() => mascot.current?.transform(null)}>Volver a la mía</button>
              </p>
            )}
            {preview !== null && phase === "active" && !(seen && !formOwned(seen, state.best)) && (
              <p className={styles.previewing}>
                Vista previa de {form ? stageName(form, preview) : TIERS[preview].name}
                <button type="button" onClick={() => showTier(waitingTier)}>Volver a la mía</button>
              </p>
            )}
          </section>

          <section className={styles.card} aria-label="Tu racha">
            <div className={styles.headline} aria-live="polite">
              <h1>
                {phase === "frozen" ? seen ? `${seen.name}: esperando despertar` : "Tu llama está esperando despertar" : phase === "celebrating" ? "¡Racha encendida!" : seen ? "¡Tu racha sigue encendida!" : "¡Tu llama sigue encendida!"}
              </h1>
              <p>
                {phase === "frozen"
                  ? days > 1
                    ? "Haz la actividad de hoy y volverá a brillar."
                    : state.best > 1
                      ? "Todo lo que ganaste sigue aquí. Despiértala cuando quieras."
                      : form ? "Tócala tres veces para despertarla." : "Toca el hielo tres veces para romperlo."
                  : chestReady
                    ? "Ganaste un cofre. Ábrelo cuando quieras."
                    : "Tócala, acaríciala o agárrala y lánzala."}
              </p>
              <p className={styles.energy} data-energy={energy} title={ENERGY_LABEL[energy].about}><i />{ENERGY_LABEL[energy].name}</p>
            </div>
            <WeekStrip streak={days} litToday={lit} />
            <RewardBar streak={state.litToday ? days : days - 1} tier={waitingTier} form={form} />
            <button
              type="button"
              className={styles.cta}
              data-chest={chestReady || undefined}
              onClick={() => {
                sound.unlock();
                if (phase === "frozen") mascot.current?.wake();
                else if (chestReady) startChest(ready[0]);
                else mascot.current?.celebrate();
              }}
            >
              {chestReady && <Icon name="chest" />}
              {phase === "frozen" ? seen ? "Despertar mascota" : "Despertar llama" : chestReady ? "Abrir cofre" : "Celebrar otra vez"}
            </button>
            {error && <p className={styles.error} role="alert">{error}</p>}
          </section>

          <aside className={styles.tools} aria-label="Personalización">
            <div className={styles.tabs} role="group" aria-label="Secciones">
              {tabs.map((entry) => (
                <button key={entry.id} type="button" aria-pressed={tab === entry.id} onClick={() => setTab(entry.id)}>
                  <Icon name={entry.id === "chests" ? "chest" : entry.id} />
                  <span>{entry.label}</span>
                  {entry.badge ? <span className={styles.badge} aria-label={`${entry.badge} por abrir`}>{entry.badge}</span> : null}
                </button>
              ))}
            </div>
            <div className={styles.panel}>
              {locked && (tab === "wardrobe" || tab === "outfits") && (
                <div className={styles.closetLock} role="status">
                  <p>{CLOSET_LOCKED}</p>
                  <button type="button" disabled={changing} onClick={() => mascot.current?.transform(null)}>Volver a mi llama</button>
                </div>
              )}
              {tab === "wardrobe" && (
                <Wardrobe
                  locked={locked} streak={state.litToday ? days : days - 1} progress={state} look={trial} equipped={state.look} onLook={tryOn}
                  onChest={(day) => { const found = findChest(day); if (found && phase !== "frozen") startChest(found); }}
                />
              )}
              {tab === "outfits" && (
                <Outfits
                  locked={locked} tier={shownTier} streak={state.litToday ? days : days - 1} progress={state} look={trial} sets={state.sets}
                  onLook={tryOn} onSets={(sets) => void store({ sets })}
                />
              )}
              {tab === "chests" && <ChestShelf progress={state} streak={state.litToday ? days : days - 1} frozen={phase === "frozen"} onOpen={startChest} />}
              {tab === "evolution" && (
                <>
                  {phase === "frozen" && <p className={styles.hint}>Despierta la llama para ver cómo se transforma.</p>}
                  <fieldset className={styles.bare} disabled={phase === "frozen"}>
                    <EvolutionPath current={realTier} shown={shownTier} streak={state.litToday ? days : days - 1} form={form} variantOf={variantOf} onPick={showTier} />
                  </fieldset>
                  <CharacterSheet tier={realTier} temperament={state.temperament} onTemperament={(temperament) => void store({ temperament })} />
                </>
              )}
              {tab === "forms" && <Forms best={best} seed={seed} tier={shownTier} form={form} variantOf={variantOf} busy={changing} disabled={phase === "frozen"} onForm={(id) => mascot.current?.transform(id)} onVariant={pickVariant} />}
              {tab === "powers" && (
                <>
                  {phase === "frozen" && <p className={styles.hint}>Despierta la llama para usar sus poderes.</p>}
                  <Powers {...powers} />
                </>
              )}
              {tab === "studio" && (
                <PhotoStudio
                  mascot={mascot} tier={shownTier} form={form} variant={form ? variantOf(form) : null} look={trial} name={state.name} since={preview === null ? state.dates[waitingTier] ?? "" : ""}
                  disabled={phase !== "active" || render !== "ready"} onBackdrop={setBackdrop} onName={(name) => void store({ name })}
                />
              )}
              {tab === "extra" && extra?.content}
            </div>
            {!locked && dirty && (tab === "wardrobe" || tab === "outfits") && (
              <div className={styles.equipBar}>
                {borrowed && <p>Lo que aún no tienes es solo de prueba.</p>}
                <button type="button" onClick={() => tryOn(state.look)}>Descartar</button>
                <button type="button" className={styles.equip} disabled={saving || sameLook(wearable, state.look)} onClick={() => void equip()}>
                  {saving ? "Guardando…" : borrowed ? "Equipar lo que tengo" : "Equipar"}
                </button>
              </div>
            )}
          </aside>
        </div>
        {chest && (
          <ChestOpening
            key={chest.day} chest={chest} tier={waitingTier} look={state.look} dark={dark} reducedMotion={reducedMotion} supported={render !== "failed"} sound={sound}
            canEquip={!locked} pet={state.form ? { species: state.form, variant: chosenVariant(state.form, lineup[state.form], seed, best), stage: waitingTier } : null} onClaim={onOpenChest} onEquip={equipFromChest} onClose={() => setChest(null)}
            next={ready.find((entry) => entry.day !== chest.day) ?? null} onNext={startChest}
          />
        )}
      </div>
    </ThumbnailProvider>
  );
}
