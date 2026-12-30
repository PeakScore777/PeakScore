"use client";

import { useState } from "react";

import { CHESTS, RARITIES, RARITY_ORDER, chestStatus, type Chest, type Progress } from "@/lib/streak/catalog";
import { Icon, LockIcon } from "./icons";
import { Thumbnail } from "./Thumbnail";
import styles from "./racha.module.css";

interface ChestShelfProps {
  progress: Progress;
  streak: number;
  frozen: boolean;
  onOpen: (chest: Chest) => void;
}

const contents = (chest: Chest) => chest.items.map((entry) => entry.name).join(", ");

export function ChestShelf({ progress, streak, frozen, onOpen }: ChestShelfProps) {
  const [all, setAll] = useState(false);
  const ready = CHESTS.filter((chest) => chestStatus(chest.day, progress) === "ready");
  const locked = CHESTS.filter((chest) => chestStatus(chest.day, progress) === "locked");
  const opened = progress.opened.length;
  return (
    <div className={styles.wardrobe}>
      <h3 className={styles.section}>Por abrir</h3>
      {ready.length > 0 ? (
        <ul className={styles.chests}>
          {ready.map((chest) => (
            <li key={chest.day}>
              <button type="button" className={styles.chest} data-rarity={chest.rarity} disabled={frozen} onClick={() => onOpen(chest)}>
                <Thumbnail subject={{ chest: chest.rarity }} size={132} />
                <b>{RARITIES[chest.rarity].label}</b>
                <small>Día {chest.day}</small>
                <span className={styles.openTag}>Abrir</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.empty}>{locked.length > 0 ? `No tienes cofres pendientes. El próximo llega el día ${locked[0].day}.` : "Abriste todos los cofres."}</p>
      )}
      {frozen && ready.length > 0 && <p className={styles.empty}>Despierta tu llama para abrirlos.</p>}

      {locked.length > 0 && (
        <>
          <h3 className={styles.section}>Próximos</h3>
          <ol className={styles.upcoming}>
            {(all ? locked : locked.slice(0, 5)).map((chest) => (
              <li key={chest.day} data-rarity={chest.rarity}>
                <Thumbnail subject={{ chest: chest.rarity }} size={58} />
                <span>
                  <b>{contents(chest)}</b>
                  <small>{RARITIES[chest.rarity].label} · día {chest.day}</small>
                </span>
                <em><LockIcon /> {Math.max(1, chest.day - streak)} {chest.day - streak <= 1 ? "día" : "días"}</em>
              </li>
            ))}
          </ol>
          {locked.length > 5 && (
            <button type="button" className={styles.more} onClick={() => setAll(!all)}>{all ? "Ver menos" : `Ver los ${locked.length} que faltan`}</button>
          )}
        </>
      )}

      <h3 className={styles.section}>Rarezas</h3>
      <ul className={styles.rarities}>
        {RARITY_ORDER.map((id) => {
          const list = CHESTS.filter((chest) => chest.rarity === id);
          return (
            <li key={id} data-rarity={id}>
              <Thumbnail subject={{ chest: id }} size={64} />
              <b>{RARITIES[id].label}</b>
              <small>{list.filter((chest) => progress.opened.includes(chest.day)).length} de {list.length}</small>
            </li>
          );
        })}
      </ul>
      <p className={styles.empty}>
        <Icon name="check" /> Llevas {opened} de {CHESTS.length}. Cada cofre trae siempre las mismas prendas: no hay azar ni compras.
      </p>
    </div>
  );
}
