"use client";

import { useMemo, useState } from "react";

import { FlamePortrait, GarmentIcon } from "./Thumbnails";
import { SLOTS, WARDROBE, isUnlocked, type Look, type SlotId, type WardrobeItem } from "./streak-catalog";
import styles from "./streak-lab.module.css";

interface WardrobeProps {
  streak: number;
  look: Look;
  onLook: (look: Look) => void;
}

const COLOR_STREAK = 7;

function ColorIcon({ id }: { id?: string }) {
  const look = useMemo<Look>(() => ({ color: id }), [id]);
  return <FlamePortrait streak={COLOR_STREAK} look={look} />;
}

function LockIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M7 11V8a5 5 0 0 1 10 0v3" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
      <rect x="4.5" y="10.5" width="15" height="10.5" rx="3" fill="currentColor" />
    </svg>
  );
}

export function Wardrobe({ streak, look, onLook }: WardrobeProps) {
  const [slot, setSlot] = useState<SlotId>("hat");
  const items = WARDROBE.filter((entry) => entry.slot === slot);
  const wear = (entry: WardrobeItem) =>
    onLook({ ...look, [entry.slot]: look[entry.slot] === entry.id ? undefined : entry.id });

  const surprise = () => {
    const next: Look = {};
    for (const { id } of SLOTS) {
      const options = WARDROBE.filter((entry) => entry.slot === id && isUnlocked(entry, streak));
      const pick = Math.floor(Math.random() * (options.length + 1));
      if (options[pick]) next[id] = options[pick].id;
    }
    onLook(next);
  };

  return (
    <div className={styles.wardrobe}>
      <div className={styles.slots} role="group" aria-label="Zona">
        {SLOTS.map((entry) => (
          <button key={entry.id} type="button" aria-pressed={slot === entry.id} onClick={() => setSlot(entry.id)}>
            {entry.label}
          </button>
        ))}
      </div>

      <div className={styles.items}>
        <button
          type="button"
          className={styles.item}
          aria-pressed={!look[slot]}
          onClick={() => onLook({ ...look, [slot]: undefined })}
        >
          {slot === "color" ? <ColorIcon /> : <i className={styles.none} />}
          <b>{slot === "color" ? "Natural" : "Nada"}</b>
        </button>
        {items.map((entry) => {
          const open = isUnlocked(entry, streak);
          return (
            <button
              key={entry.id}
              type="button"
              className={styles.item}
              disabled={!open}
              aria-pressed={look[slot] === entry.id}
              onClick={() => wear(entry)}
            >
              {slot === "color" ? <ColorIcon id={entry.id} /> : <GarmentIcon item={entry} />}
              <b>{entry.name}</b>
              {!open && (
                <small>
                  <LockIcon />
                  {entry.days} días
                </small>
              )}
            </button>
          );
        })}
      </div>

      <div className={styles.wardrobeActions}>
        <button type="button" onClick={surprise}>
          Sorpréndeme
        </button>
        <button type="button" onClick={() => onLook({})}>
          Quitar todo
        </button>
      </div>
    </div>
  );
}
