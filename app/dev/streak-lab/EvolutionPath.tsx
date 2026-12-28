"use client";

import { TIERS } from "./flame-engine";
import { FlamePortrait } from "./Thumbnails";
import type { Look } from "./streak-catalog";
import styles from "./streak-lab.module.css";

const PLAIN: Look = {};
const NOTES = [
  "Recién nacida y curiosa.",
  "Le crecen las puntas.",
  "Brasas que giran a su alrededor.",
  "Una segunda llama arde detrás.",
  "Despliega alas de fuego.",
] as const;

interface EvolutionPathProps {
  current: number;
  onPick: (days: number) => void;
}

/** Camino de etapas: las que faltan se ven solo como silueta. */
export function EvolutionPath({ current, onPick }: EvolutionPathProps) {
  return (
    <ol className={styles.path}>
      {TIERS.map((tier, index) => {
        const days = Math.max(1, tier.from);
        const state = index === current ? "current" : index < current ? "done" : "locked";
        return (
          <li key={tier.name} data-state={state}>
            <button type="button" aria-current={index === current ? "step" : undefined} onClick={() => onPick(days)}>
              <FlamePortrait streak={days} look={PLAIN} size={84} />
              <span>
                <b>{tier.name}</b>
                <small>{state === "locked" ? `Se alcanza a los ${days} días` : NOTES[index]}</small>
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
