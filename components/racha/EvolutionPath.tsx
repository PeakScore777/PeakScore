"use client";

import { findForm, type FormId } from "@/lib/creature/forms";
import type { PetVariant } from "@/lib/creature/lineage";
import { stageAbout, stageName } from "@/lib/creature/stages";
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
  /** Con una mítica elegida, el camino es el suyo. */
  form: FormId | null;
  variantOf: (species: FormId) => PetVariant;
  onPick: (tierIndex: number) => void;
}

/** Camino de etapas. Tocar una reproduce su transformación, sin cambiar la racha. */
export function EvolutionPath({ current, shown, streak, form, variantOf, onPick }: EvolutionPathProps) {
  const species = findForm(form)?.id;
  return (
    <ol className={styles.path}>
      {TIERS.map((tier, index) => {
        const days = Math.max(1, tier.from);
        const locked = index > current;
        return (
          <li key={tier.name} data-state={index === current ? "current" : locked ? "locked" : "done"}>
            <button type="button" aria-current={index === current ? "step" : undefined} aria-pressed={index === shown} onClick={() => onPick(index)}>
              <Thumbnail subject={species ? { pet: variantOf(species), stage: index } : { tier: index, look: BARE }} size={96} />
              <span>
                <b>{species ? stageName(species, index) : tier.name}</b>
                <small>{species ? stageAbout(species, index) : NOTES[index]}</small>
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
