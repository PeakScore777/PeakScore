"use client";

import { useEffect, useRef, useState } from "react";

import { COLLECTIONS, RARITIES, SLOTS, type Chest, type Look, type WardrobeItem } from "@/lib/streak/catalog";
import { Icon } from "./icons";
import type { ChestEngine, ChestMoment } from "@/components/creature-engine/chest-engine";
import type { SoundBoard } from "@/components/creature-engine/sound";
import styles from "./racha.module.css";

type ChestPetSetup = NonNullable<ConstructorParameters<typeof ChestEngine>[1]["pet"]>;

interface ChestOpeningProps {
  chest: Chest;
  tier: number;
  look: Look;
  dark: boolean;
  reducedMotion: boolean;
  supported: boolean;
  sound: SoundBoard;
  /** Reclama en el servidor: mensaje de error o null si el premio ya es suyo. */
  onClaim: (day: number) => Promise<string | null>;
  onEquip: (look: Look) => void;
  /** Con una mascota mítica elegida el premio se guarda, pero no se puede equipar. */
  canEquip?: boolean;
  /** Mascota mítica elegida: acompaña el cofre en lugar de la llama. */
  pet?: ChestPetSetup | null;
  onClose: () => void;
  /** Siguiente cofre pendiente, si lo hay. */
  next: Chest | null;
  onNext: (chest: Chest) => void;
}

export function ChestOpening({ chest, tier, look, dark, reducedMotion, supported, sound, canEquip = true, pet = null, onClaim, onEquip, onClose, next, onNext }: ChestOpeningProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const engine = useRef<ChestEngine | null>(null);
  const [moment, setMoment] = useState<ChestMoment>("enter");
  const [item, setItem] = useState<WardrobeItem | null>(null);
  const [hits, setHits] = useState(0);
  const [error, setError] = useState("");
  const claimRef = useRef(onClaim);
  // El conjunto y la etapa se fijan al abrir: cambiar de ropa no reinicia la escena.
  const setup = useRef({ chest, tier, look, dark, pet });

  useEffect(() => {
    claimRef.current = onClaim;
  }, [onClaim]);

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
    return () => element?.close();
  }, []);

  useEffect(() => {
    const box = host.current;
    if (!box || !supported) return;
    let created: ChestEngine | null = null;
    let cancelled = false;
    const canvas = document.createElement("canvas");
    canvas.className = styles.canvas;
    box.append(canvas);
    const observer = new ResizeObserver(([entry]) => created?.resize(entry.contentRect.width, entry.contentRect.height));
    void import("@/components/creature-engine/chest-engine").then(async ({ ChestEngine: Engine }) => {
      const { loadStage } = await import("@/components/creature-engine/library");
      // La mascota acompaña el premio y la ropa se muestra puesta en una Llama.
      const { loadPet } = await import("@/components/creature-engine/pets/load");
      await Promise.all([loadStage(setup.current.tier), loadStage(1), setup.current.pet ? loadPet(setup.current.pet.species) : null]);
      if (cancelled) return;
      created = new Engine(canvas, {
        ...setup.current, sound,
        claim: async () => {
          setError("");
          const problem = await claimRef.current(setup.current.chest.day);
          if (problem) setError(problem);
          return !problem;
        },
        onMoment: (nextMoment, entry, count) => {
          setMoment(nextMoment);
          setItem(entry);
          setHits(count);
        },
      });
      created.setReducedMotion(reducedMotion);
      created.resize(box.clientWidth, box.clientHeight);
      observer.observe(box);
      engine.current = created;
      created.start();
    }).catch((problem: unknown) => {
      console.error("[Racha] No se pudo mostrar el cofre", problem);
      if (!cancelled) setError("No pudimos mostrar el cofre en este equipo. Tus prendas siguen guardadas.");
    });
    return () => {
      cancelled = true;
      observer.disconnect();
      engine.current = null;
      created?.dispose();
      canvas.remove();
    };
  }, [reducedMotion, sound, supported]);

  const claimFlat = async () => {
    setError("");
    setMoment("charging");
    const problem = await claimRef.current(chest.day);
    if (problem) {
      setError(problem);
      setMoment("ready");
    } else {
      setItem(chest.items[chest.items.length - 1]);
      setMoment("done");
    }
  };

  const waiting = moment === "enter" || moment === "ready";
  const done = moment === "done";
  const shown = done || moment === "reveal" ? item : null;
  const wear = Object.fromEntries(chest.items.map((entry) => [entry.slot, entry.id])) as Look;

  return (
    <dialog
      ref={dialog}
      className={styles.opening}
      data-rarity={chest.rarity}
      data-moment={moment}
      aria-label={`Cofre ${RARITIES[chest.rarity].label.toLowerCase()} del día ${chest.day}`}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <div
        ref={host}
        className={styles.openingStage}
        onPointerDown={(event) => {
          if (done) engine.current?.pointerDown(event.clientX);
          else engine.current?.hit();
        }}
        onPointerMove={(event) => engine.current?.pointerMove(event.clientX)}
        onPointerUp={() => engine.current?.pointerUp()}
        onPointerCancel={() => engine.current?.pointerUp()}
      />
      <div className={styles.openingText} aria-live="polite">
        {shown ? (
          <div key={shown.id} className={styles.prize} data-rarity={shown.rarity}>
            <p className={styles.ribbon}>{RARITIES[shown.rarity].label}</p>
            <h2>{shown.name}</h2>
            <p>{shown.text}</p>
            <small>{SLOTS.find((slot) => slot.id === shown.slot)?.label} · {COLLECTIONS[shown.collection]}</small>
          </div>
        ) : (
          <div className={styles.prompt}>
            <h2>Cofre {RARITIES[chest.rarity].label.toLowerCase()}</h2>
            <p>
              {moment === "charging" || moment === "opening" ? "Se está abriendo…"
                : hits > 0 ? "¡Otra vez, ya casi cede!" : `Lo ganaste por llegar al día ${chest.day}. Tócalo para abrirlo.`}
            </p>
          </div>
        )}
        {done && !canEquip && <p className={styles.kept}>Guardado en tu armario. Vuelve a tu llama para equiparlo.</p>}
        {error && <p className={styles.error} role="alert">{error}</p>}
      </div>

      <div className={styles.openingActions}>
        {done ? (
          <>
            {canEquip ? <button type="button" className={styles.equip} onClick={() => onEquip(wear)}>{chest.items.length > 1 ? "Equipar todo" : "Equipar"}</button> : null}
            {next ? <button type="button" onClick={() => onNext(next)}>Guardar y abrir otro</button> : <button type="button" onClick={onClose}>Guardar</button>}
          </>
        ) : moment === "reveal" ? (
          <button type="button" className={styles.equip} onClick={() => engine.current?.hit()}>Siguiente</button>
        ) : (
          <>
            <button type="button" className={styles.equip} disabled={!waiting} onClick={() => (supported ? engine.current?.hit() : void claimFlat())}>{hits > 0 ? "Golpear" : "Abrir"}</button>
            {supported && <button type="button" disabled={moment === "charging" && !error} onClick={() => engine.current?.skip()}>Saltar animación</button>}
          </>
        )}
      </div>
      <button type="button" className={styles.openingClose} aria-label="Cerrar" onClick={onClose}><Icon name="close" /></button>
    </dialog>
  );
}
