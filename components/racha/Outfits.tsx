"use client";

import { useState, type FormEvent } from "react";

import {
  COLLECTIONS, OUTFITS, SLOTS, WARDROBE, allowedLook, findItem, outfitDays, owns, sameLook,
  type CollectionId, type Look, type Outfit, type Progress,
} from "@/lib/streak/catalog";
import { CAREER_AREAS, areaOf } from "@/lib/streak/careers";
import { MAX_SETS, MAX_SET_NAME, type SavedSet } from "@/lib/streak/state";
import { Icon, LockIcon } from "./icons";
import { Thumbnail } from "./Thumbnail";
import styles from "./racha.module.css";

interface OutfitsProps {
  locked?: boolean;
  tier: number;
  streak: number;
  progress: Progress;
  look: Look;
  sets: readonly SavedSet[];
  onLook: (look: Look) => void;
  onSets: (sets: SavedSet[]) => void;
}

const pieces = (outfit: Outfit) => SLOTS.flatMap(({ id }) => findItem(id, outfit.look[id]) ?? []);

export function Outfits({ locked, tier, streak, progress, look, sets, onLook, onSets }: OutfitsProps) {
  const [name, setName] = useState("");
  const [collection, setCollection] = useState<CollectionId>("futbol");
  const [area, setArea] = useState("todas");
  const mine = allowedLook(look, progress);
  const empty = SLOTS.every(({ id }) => !mine[id]);
  const full = sets.length >= MAX_SETS;
  const all = WARDROBE.filter((entry) => entry.collection === collection);
  const got = all.filter((entry) => owns(entry, progress)).length;

  const save = (event: FormEvent) => {
    event.preventDefault();
    if (empty || full) return;
    onSets([...sets, { name: name.trim().slice(0, MAX_SET_NAME) || `Conjunto ${sets.length + 1}`, look: mine }]);
    setName("");
  };

  return (
    <div className={styles.wardrobe}>
      <h3 className={styles.section}>Mis conjuntos</h3>
      {sets.length > 0 && (
        <ul className={styles.outfits}>
          {sets.map((set, index) => (
            <li key={`${set.name}-${index}`}>
              <button type="button" className={styles.outfit} aria-pressed={sameLook(look, set.look)} aria-disabled={locked || undefined} onClick={() => !locked && onLook(set.look)}>
                <Thumbnail subject={{ tier, look: set.look }} size={118} />
                <b>{set.name}</b>
              </button>
              <button type="button" className={styles.remove} aria-label={`Borrar ${set.name}`} disabled={locked} onClick={() => onSets(sets.filter((_, i) => i !== index))}><Icon name="close" /></button>
            </li>
          ))}
        </ul>
      )}
      <form className={styles.saveSet} onSubmit={save}>
        <label htmlFor="racha-set">
          {full ? `Puedes guardar hasta ${MAX_SETS}. Borra uno para añadir otro.` : "Guarda lo que lleva puesto ahora"}
        </label>
        <input id="racha-set" value={name} maxLength={MAX_SET_NAME} disabled={full || locked} placeholder="Nombre del conjunto" onChange={(event) => setName(event.target.value)} />
        <button type="submit" disabled={empty || full || locked}>Guardar</button>
      </form>

      <h3 className={styles.section}>Colecciones</h3>
      <div className={styles.collections} role="group" aria-label="Colección">
        {(Object.entries(COLLECTIONS) as [CollectionId, string][]).map(([id, label]) => (
          <button key={id} type="button" aria-pressed={collection === id} onClick={() => setCollection(id)}>{label}</button>
        ))}
      </div>
      {collection === "profesiones" && (
        <div className={styles.collections} role="group" aria-label="Área">
          {[{ id: "todas", name: "Todas las áreas" }, ...CAREER_AREAS].map((entry) => (
            <button key={entry.id} type="button" aria-pressed={area === entry.id} onClick={() => setArea(entry.id)}>{entry.name}</button>
          ))}
        </div>
      )}
      <div className={styles.collected}>
        <div className={styles.goalTrack}><div className={styles.goalFill} style={{ transform: `scaleX(${got / all.length})` }} /></div>
        <span>{got} de {all.length} prendas</span>
      </div>
      <ul className={styles.outfits}>
        {OUTFITS.filter((outfit) => outfit.collection === collection && (collection !== "profesiones" || area === "todas" || areaOf(outfit.id) === area)).map((outfit) => {
          const list = pieces(outfit);
          const missing = list.filter((entry) => !owns(entry, progress)).length;
          const days = outfitDays(outfit) - streak;
          return (
            <li key={outfit.id}>
              <button type="button" className={styles.outfit} aria-pressed={sameLook(look, outfit.look)} aria-disabled={locked || undefined} onClick={() => !locked && onLook(outfit.look)}>
                <Thumbnail subject={{ tier, look: outfit.look }} size={118} />
                <b>{outfit.name}</b>
                <small>{outfit.text}</small>
                {missing === 0 ? <small className={styles.worn}>Completo</small>
                  : outfitDays(outfit) <= progress.best ? <small className={styles.worn}>Faltan cofres por abrir</small>
                    : <small className={styles.lock}><LockIcon /> {Math.max(1, days)} {days <= 1 ? "día" : "días"}</small>}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
