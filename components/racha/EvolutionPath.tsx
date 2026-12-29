"use client";

import { TIERS } from "@/lib/streak/tiers";
import { Thumbnail } from "./Thumbnail";
import styles from "./racha.module.css";

const NOTES = [
  "Recién nacida y curiosa.",
  "Más alta, con mechones que se abren.",
  "Tres coronas de fuego, una sobre otra.",
  "Brazos y piernas de roca con magma vivo.",
  "Fuego dorado muy alto y una diadema.",
] as const;

/** Sin ropa: es la forma del cuerpo lo que cambia de una etapa a otra. */
const BARE = {};

interface EvolutionPathProps {
  /** Etapa de la racha real y etapa que se está mirando. */
  current: number;
  shown: number;
  streak: number;
  onPick: (tierIndex: number) => void;
}

/** Camino de etapas. Tocar una reproduce su transformación, sin cambiar la racha. */
export function EvolutionPath({ current, shown, streak, onPick }: EvolutionPathProps) {
  return (
    <ol className={styles.path}>
      {TIERS.map((tier, index) => {
        const days = Math.max(1, tier.from);
        const locked = index > current;
        return (
          <li key={tier.name} data-state={index === current ? "current" : locked ? "locked" : "done"}>
            <button type="button" aria-current={index === current ? "step" : undefined} aria-pressed={index === shown} onClick={() => onPick(index)}>
              <Thumbnail subject={{ tier: index, look: BARE }} size={96} />
              <span>
                <b>{tier.name}</b>
                <small>{NOTES[index]}</small>
                <em>
                  {index === current ? "Tu etapa actual" : locked ? `A los ${days} días · faltan ${Math.max(1, days - streak)}` : "Conseguida"}
                </em>
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
