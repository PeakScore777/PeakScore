"use client";

import { useMemo, useState } from "react";

import { equip, settle, synergyFor, type Conflict } from "@/lib/creature/equipment";
import {
  COLLECTIONS, RARITIES, RARITY_ORDER, SLOTS, WARDROBE, chestStatus, findItem, owns,
  type CollectionId, type Look, type Progress, type Rarity, type SlotId, type WardrobeItem,
} from "@/lib/streak/catalog";
import { Icon, LockIcon } from "./icons";
import { Thumbnail } from "./Thumbnail";
import styles from "./racha.module.css";

interface WardrobeProps {
  /** Con una mascota mítica elegida se puede mirar todo, pero no probar ni equipar. */
  locked?: boolean;
  /** Racha de hoy: para contar lo que falta. */
  streak: number;
  progress: Progress;
  look: Look;
  equipped: Look;
  onLook: (look: Look) => void;
  onChest: (day: number) => void;
}

interface CardProps {
  item?: WardrobeItem;
  slot: SlotId;
  streak: number;
  progress: Progress;
  worn: boolean;
  trying: boolean;
  locked?: boolean;
  onPick: () => void;
}

function ItemCard({ item, slot, streak, progress, worn, trying, locked, onPick }: CardProps) {
  const status = item ? chestStatus(item.days, progress) : "opened";
  const left = item ? Math.max(1, item.days - streak) : 0;
  return (
    <button type="button" className={styles.item} data-rarity={item?.rarity} data-status={status} aria-pressed={trying} aria-disabled={locked || undefined} onClick={locked ? undefined : onPick}>
      {item ? <Thumbnail subject={{ item }} size={96} /> : <span className={styles.none}><Icon name="close" /></span>}
      <b>{item?.name ?? (slot === "color" ? "Natural" : "Sin nada")}</b>
      {status === "locked" ? (
        <small className={styles.lock}><LockIcon /> {left} {left === 1 ? "día" : "días"}</small>
      ) : status === "ready" ? (
        <small className={styles.worn}>En un cofre</small>
      ) : worn ? (
        <small className={styles.worn}>Equipado</small>
      ) : trying ? (
        <small className={styles.trying}>Probando</small>
      ) : null}
    </button>
  );
}

export function Wardrobe({ locked, streak, progress, look, equipped, onLook, onChest }: WardrobeProps) {
  const [slot, setSlot] = useState<SlotId>("hat");
  const [collection, setCollection] = useState<CollectionId | "todas">("todas");
  const [rarity, setRarity] = useState<Rarity | "todas">("todas");
  const items = useMemo(
    () => WARDROBE
      .filter((entry) => entry.slot === slot && (collection === "todas" || entry.collection === collection) && (rarity === "todas" || entry.rarity === rarity))
      .sort((a, b) => a.days - b.days),
    [slot, collection, rarity],
  );
  const [clash, setClash] = useState<Conflict | null>(null);
  const [gone, setGone] = useState<WardrobeItem | null>(null);
  const synergy = synergyFor(look);
  const chosen = findItem(slot, look[slot]);
  const status = chosen && chestStatus(chosen.days, progress);

  /** Elegir una prenda aparta la que no puede convivir con ella y explica por qué. */
  const pick = (id: string | undefined) => {
    const result = equip(look, slot, id);
    const lost = result.conflict && findItem(result.conflict.drop, look[result.conflict.drop]);
    setClash(lost ? result.conflict : null);
    setGone(lost || null);
    onLook(result.look);
  };

  const surprise = () => {
    const next: Look = {};
    for (const { id } of SLOTS) {
      const options = WARDROBE.filter((entry) => entry.slot === id && owns(entry, progress));
      const pick = Math.floor(Math.random() * (options.length + 1));
      if (options[pick]) next[id] = options[pick].id;
    }
    setClash(null);
    onLook(settle(next));
  };

  return (
    <div className={styles.closet}>
      <div className={styles.slots} role="group" aria-label="Zona del cuerpo">
        {SLOTS.map((entry) => (
          <button key={entry.id} type="button" aria-pressed={slot === entry.id} data-filled={Boolean(look[entry.id]) || undefined} onClick={() => setSlot(entry.id)}>
            <Icon name={entry.id} />
            <span>{entry.label}</span>
          </button>
        ))}
      </div>

      <div className={styles.closetMain}>
        <div className={styles.detail} data-rarity={chosen?.rarity} aria-live="polite">
          {chosen ? (
            <>
              <p className={styles.ribbon}>{RARITIES[chosen.rarity].label}</p>
              <h3>{chosen.name}</h3>
              <p>{chosen.text}</p>
              <p className={styles.source}>
                {COLLECTIONS[chosen.collection]} · {status === "opened" ? "Es tuya" : status === "ready" ? "Te espera en su cofre" : `Llega en el cofre del día ${chosen.days}`}
              </p>
              {status === "ready" && <button type="button" className={styles.openTag} onClick={() => onChest(chosen.days)}>Abrir cofre</button>}
            </>
          ) : (
            <p>Toca cualquier prenda para probártela, también las que aún no tienes.</p>
          )}
        </div>

        {clash && gone && (
          <div className={styles.clash} role="status">
            <Thumbnail subject={{ item: gone }} size={72} />
            <p><b>Guardamos {gone.name}</b>{clash.reason}</p>
            <span>
              <button type="button" onClick={() => { setClash(null); onLook(clash.alternative); }}>{clash.alternativeLabel}</button>
              <button type="button" onClick={() => setClash(null)}>Entendido</button>
            </span>
          </div>
        )}
        {synergy && <p className={styles.synergy}><b>{synergy.name}</b>{synergy.about}</p>}

        <div className={styles.filters}>
          <label>
            Colección
            <select value={collection} onChange={(event) => setCollection(event.target.value as CollectionId | "todas")}>
              <option value="todas">Todas</option>
              {Object.entries(COLLECTIONS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
          </label>
          <label>
            Rareza
            <select value={rarity} onChange={(event) => setRarity(event.target.value as Rarity | "todas")}>
              <option value="todas">Todas</option>
              {RARITY_ORDER.map((id) => <option key={id} value={id}>{RARITIES[id].label}</option>)}
            </select>
          </label>
        </div>

        <div className={styles.items}>
          <ItemCard locked={locked} slot={slot} streak={streak} progress={progress} worn={!equipped[slot]} trying={!look[slot]} onPick={() => pick(undefined)} />
          {items.map((entry) => (
            <ItemCard
              locked={locked}
              key={entry.id} slot={slot} item={entry} streak={streak} progress={progress}
              worn={equipped[slot] === entry.id} trying={look[slot] === entry.id}
              onPick={() => pick(look[slot] === entry.id ? undefined : entry.id)}
            />
          ))}
        </div>
        {items.length === 0 && <p className={styles.empty}>No hay prendas de esta zona con esos filtros.</p>}

        <div className={styles.wardrobeActions}>
          <button type="button" disabled={locked} onClick={surprise}>Sorpréndeme</button>
          <button type="button" disabled={locked} onClick={() => { setClash(null); onLook({}); }}>Quitar todo</button>
        </div>
      </div>
    </div>
  );
}
