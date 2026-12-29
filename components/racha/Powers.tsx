"use client";

import type { CSSProperties } from "react";

import { findForm, type FormId } from "@/lib/creature/forms";
import { POWERS, powerOwned, type PowerId } from "@/lib/creature/powers";
import { LockIcon } from "./icons";
import { PowerIcon } from "./power-icons";
import styles from "./racha.module.css";

interface PowersProps {
  best: number;
  /** Poder en curso y los que aún se recargan. */
  active: PowerId | null;
  cooling: ReadonlySet<PowerId>;
  busy: boolean;
  form: FormId | null;
  onPower: (id: PowerId) => void;
  onCancel: () => void;
}

const DOCK = 6;
/** Acceso rápido sobre la escena: los suyos que puede usar sin transformarse, primero los de su especie. El resto está en la pestaña. */
export function PowerDock({ best, active, cooling, busy, form, onPower, onCancel }: PowersProps) {
  const usable = POWERS.filter((power) => powerOwned(power, best) && (!power.form || power.form === form));
  const mine = [...usable.filter((power) => power.form), ...usable.filter((power) => !power.form).reverse()].slice(0, DOCK);
  if (mine.length === 0) return null;
  return (
    <div className={styles.dock} role="group" aria-label="Poderes">
      {mine.map((power) => {
        const on = active === power.id;
        return (
          <button
            key={power.id} type="button" title={power.name} aria-label={on ? `Cancelar ${power.name}` : power.name} aria-pressed={on}
            disabled={!on && (busy || active !== null || cooling.has(power.id))}
            data-cooling={cooling.has(power.id) || undefined} style={{ "--cool": `${power.cooldown}s` } as CSSProperties}
            onClick={() => (on ? onCancel() : onPower(power.id))}
          >
            <PowerIcon id={power.id} />
          </button>
        );
      })}
    </div>
  );
}

export function Powers({ best, active, cooling, busy, form, onPower, onCancel }: PowersProps) {
  return (
    <ul className={styles.powers}>
      {POWERS.map((power) => {
        const owned = powerOwned(power, best), on = active === power.id, needs = power.form && power.form !== form ? findForm(power.form)?.name : null;
        return (
          <li key={power.id} data-locked={!owned || undefined}>
            <span className={styles.powerIcon}><PowerIcon id={power.id} /></span>
            <span className={styles.powerText}>
              <b>{power.name}</b>
              <small>{power.about}</small>
              {owned && needs && <small className={styles.worn}>Primero se transforma en {needs}</small>}
            </span>
            {owned ? (
              <button type="button" className={styles.openTag} disabled={!on && (busy || active !== null || cooling.has(power.id))} onClick={() => (on ? onCancel() : onPower(power.id))}>
                {on ? "Cancelar" : cooling.has(power.id) ? "Recargando" : "Usar"}
              </button>
            ) : (
              <small className={styles.lock}><LockIcon /> Día {power.from}</small>
            )}
          </li>
        );
      })}
    </ul>
  );
}
