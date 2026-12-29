"use client";

import { useEffect, useState, type FormEvent, type RefObject } from "react";

import { findForm, type FormId } from "@/lib/creature/forms";
import { COLLECTIONS, OUTFITS, RARITIES, RARITY_ORDER, SLOTS, findItem, wearsAll, type Look } from "@/lib/streak/catalog";
import { MAX_NAME } from "@/lib/streak/state";
import { TIERS } from "@/lib/streak/tiers";
import type { ActionName } from "@/components/creature-engine/animator";
import type { Expression } from "@/components/creature-engine/face";
import type { LightId } from "@/components/creature-engine/stage";
import { CARD_SIZE, download, drawCard, drawPhoto, type CardData } from "./card";
import type { StreakMascotHandle } from "./StreakMascot";
import styles from "./racha.module.css";

const POSES: readonly { name: string; action: ActionName | null; at: number }[] = [
  { name: "Libre", action: null, at: 0 }, { name: "Saludo", action: "wave", at: 0.45 }, { name: "Campeona", action: "flex", at: 0.5 }, { name: "Salto", action: "jump", at: 0.45 },
  { name: "Baile", action: "dance", at: 0.35 }, { name: "Carrera", action: "dash", at: 0.5 }, { name: "Poder", action: "cast", at: 0.55 }, { name: "Estirón", action: "stretch", at: 0.5 },
];
const FACES: readonly [Expression, string][] = [
  ["happy", "Feliz"], ["excited", "Emocionada"], ["curious", "Curiosa"], ["surprised", "Sorprendida"], ["proud", "Orgullosa"], ["mischievous", "Traviesa"],
  ["determined", "Determinada"], ["focused", "Concentrada"], ["wink", "Guiño"], ["content", "Tranquila"], ["sad", "Triste"], ["scared", "Asustada"], ["asleep", "Dormida"],
];
const LIGHTS: readonly [LightId, string][] = [["estudio", "Estudio"], ["atardecer", "Atardecer"], ["noche", "Noche"]];
export const BACKDROPS: readonly { name: string; colors: readonly [string, string] }[] = [
  { name: "Blanco", colors: ["#ffffff", "#f0f1f5"] }, { name: "Durazno", colors: ["#fff3e2", "#ffcf9a"] }, { name: "Cielo", colors: ["#eaf6ff", "#9fd2f7"] },
  { name: "Lila", colors: ["#f5edff", "#c7a6f5"] }, { name: "Oro", colors: ["#fff4c2", "#ffb930"] }, { name: "Carbón", colors: ["#3a3a44", "#0f0f14"] },
];

interface PhotoStudioProps {
  mascot: RefObject<StreakMascotHandle | null>;
  tier: number;
  form: FormId | null;
  look: Look;
  name: string;
  /** Fecha AAAA-MM-DD en que alcanzó la etapa, si se conoce. */
  since: string;
  disabled: boolean;
  onBackdrop: (colors: readonly [string, string] | null) => void;
  onName: (name: string) => void;
}

const longDate = (iso: string) => new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));

function describe({ tier, form, look, name, since }: PhotoStudioProps): CardData {
  const outfit = OUTFITS.find((entry) => wearsAll(look, entry.look));
  const items = SLOTS.flatMap(({ id }) => findItem(id, look[id]) ?? []);
  const rank = Math.max(tier, ...items.map((entry) => RARITY_ORDER.indexOf(entry.rarity)));
  const id = RARITY_ORDER[Math.min(rank, RARITY_ORDER.length - 1)];
  return {
    name: name || TIERS[tier].name, evolution: TIERS[tier].name, form: findForm(form)?.name ?? null,
    outfit: outfit?.name ?? (items.length > 0 ? "Estilo propio" : null), collection: outfit ? COLLECTIONS[outfit.collection] : null,
    rarity: { id, label: RARITIES[id].label }, date: since ? longDate(since) : null,
  };
}

export function PhotoStudio(props: PhotoStudioProps) {
  const { mascot, disabled, onBackdrop, name, onName } = props;
  const [pose, setPose] = useState(0);
  const [face, setFace] = useState<Expression | null>(null);
  const [light, setLight] = useState<LightId>("estudio");
  const [backdrop, setBackdrop] = useState(0);
  const [draft, setDraft] = useState(name);

  useEffect(() => mascot.current?.pose(POSES[pose].action, POSES[pose].at, face), [mascot, pose, face]);
  useEffect(() => mascot.current?.light(light), [mascot, light]);
  useEffect(() => onBackdrop(BACKDROPS[backdrop].colors), [onBackdrop, backdrop]);
  // Al salir del estudio todo vuelve a moverse como siempre.
  useEffect(() => {
    const target = mascot.current;
    return () => {
      target?.pose(null, 0, null);
      target?.light("estudio");
      onBackdrop(null);
    };
  }, [mascot, onBackdrop]);

  const shoot = async (kind: "foto" | "tarjeta") => {
    const { colors } = BACKDROPS[backdrop];
    const photo = kind === "foto" ? mascot.current?.capture(1440, 1440) : mascot.current?.capture(CARD_SIZE.width - 108, 960);
    if (!photo) return;
    await document.fonts.ready;
    const font = getComputedStyle(document.querySelector(`.${styles.frame}`) ?? document.body).fontFamily;
    download(kind === "foto" ? drawPhoto(photo, colors) : drawCard(photo, colors, describe(props), font), kind === "foto" ? "mi-llama.png" : "tarjeta-de-mi-llama.png");
  };
  const rename = (event: FormEvent) => {
    event.preventDefault();
    onName(draft);
  };

  return (
    <div className={styles.wardrobe}>
      {disabled && <p className={styles.hint}>Despierta la llama para fotografiarla.</p>}
      <fieldset className={styles.bare} disabled={disabled}>
        <div className={styles.wardrobe}>
          <h3 className={styles.section}>Pose</h3>
          <div className={styles.collections} role="group" aria-label="Pose">
            {POSES.map((entry, i) => <button key={entry.name} type="button" aria-pressed={pose === i} onClick={() => setPose(i)}>{entry.name}</button>)}
          </div>
          <h3 className={styles.section}>Expresión</h3>
          <div className={styles.collections} role="group" aria-label="Expresión">
            {FACES.map(([id, label]) => <button key={id} type="button" aria-pressed={face === id} onClick={() => setFace(face === id ? null : id)}>{label}</button>)}
          </div>
          <h3 className={styles.section}>Luz</h3>
          <div className={styles.collections} role="group" aria-label="Luz">
            {LIGHTS.map(([id, label]) => <button key={id} type="button" aria-pressed={light === id} onClick={() => setLight(id)}>{label}</button>)}
          </div>
          <h3 className={styles.section}>Fondo</h3>
          <div className={styles.swatches} role="group" aria-label="Fondo">
            {BACKDROPS.map((entry, i) => (
              <button key={entry.name} type="button" aria-label={entry.name} title={entry.name} aria-pressed={backdrop === i} style={{ background: `linear-gradient(135deg, ${entry.colors[0]}, ${entry.colors[1]})` }} onClick={() => setBackdrop(i)} />
            ))}
          </div>
          <div className={styles.wardrobeActions}>
            <button type="button" onClick={() => void shoot("foto")}>Guardar foto</button>
            <button type="button" className={styles.equip} onClick={() => void shoot("tarjeta")}>Guardar tarjeta</button>
          </div>
          <p className={styles.empty}>La tarjeta lleva el nombre de tu llama, su etapa, su conjunto y su rareza. No incluye tus datos.</p>
        </div>
      </fieldset>
      <form className={styles.saveSet} onSubmit={rename}>
        <label htmlFor="racha-nombre">Nombre de tu llama</label>
        <input id="racha-nombre" value={draft} maxLength={MAX_NAME} placeholder="Ponle un nombre" autoComplete="off" onChange={(event) => setDraft(event.target.value)} />
        <button type="submit" disabled={draft.trim() === name}>Guardar</button>
      </form>
    </div>
  );
}
