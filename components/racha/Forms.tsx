"use client";

import { FORMS, findForm, formOwned, type FormId } from "@/lib/creature/forms";
import type { PetVariant } from "@/lib/creature/lineage";
import { TAILS, lineageFor, tailsFor, variantOwned } from "@/lib/creature/variants";
import { TEMPERAMENTS, dnaFor, type Trait } from "@/lib/creature/dna";
import { TIERS } from "@/lib/streak/tiers";
import { LockIcon } from "./icons";
import { Thumbnail } from "./Thumbnail";
import styles from "./racha.module.css";

interface FormsProps {
  best: number;
  seed: number;
  tier: number;
  form: FormId | null;
  variantOf: (species: FormId) => PetVariant;
  busy: boolean;
  disabled: boolean;
  onForm: (form: FormId | null) => void;
  onVariant: (variant: PetVariant, owned: boolean) => void;
}

/** Mascotas míticas: elegir especie y, debajo, las variantes de su linaje. */
export function Forms({ best, seed, tier, form, variantOf, busy, disabled, onForm, onVariant }: FormsProps) {
  const seen = findForm(form), tails = tailsFor(best), nextTails = TAILS.find((step) => step.from > best);
  return (
    <div className={styles.wardrobe}>
      {disabled && <p className={styles.hint}>Despierta a tu mascota para cambiar de forma.</p>}
      {seen && (
        <section className={styles.lineage} aria-label={`Variantes de ${seen.name}`}>
          <h3 className={styles.section}>Variantes de {seen.name}</h3>
          <ul className={styles.variants}>
            {lineageFor(seen.id, seed).map((step) => {
              const owned = variantOwned(step, best), current = variantOf(seen.id).id === step.variant.id;
              return (
                <li key={step.variant.id}>
                  <button type="button" className={styles.outfit} data-status={owned ? undefined : "locked"} aria-pressed={current} disabled={busy || disabled} title={step.variant.about} onClick={() => onVariant(step.variant, owned)}>
                    <Thumbnail subject={{ pet: step.variant, tails: seen.id === "kitsune" ? tails : 9 }} size={96} />
                    <b>{step.variant.name}</b>
                    {owned ? current && <small className={styles.worn}>Elegida</small> : <small className={styles.lock}><LockIcon /> Día {step.from}</small>}
                  </button>
                </li>
              );
            })}
          </ul>
          <p className={styles.empty}>{variantOf(seen.id).about} {seen.habit}</p>
          {seen.id === "kitsune" && <p className={styles.empty}>{tails} {tails === 1 ? "cola" : "colas"}{nextTails ? `. Con ${nextTails.from} días tendrá ${nextTails.count}.` : ": la forma legendaria."}</p>}
        </section>
      )}
      <h3 className={styles.section}>Mis mascotas</h3>
      <ul className={styles.forms}>
        <li>
          <button type="button" className={styles.form} aria-pressed={form === null} disabled={busy || disabled} onClick={() => onForm(null)}>
            <Thumbnail subject={{ tier, look: {} }} size={150} />
            <b>{TIERS[tier].name}</b>
            <small>Tu llama, con toda su ropa.</small>
          </button>
        </li>
        {FORMS.map((entry) => {
          const owned = formOwned(entry, best);
          return (
            <li key={entry.id}>
              <button type="button" className={styles.form} data-status={owned ? undefined : "locked"} aria-pressed={form === entry.id} disabled={busy || disabled} onClick={() => onForm(entry.id)}>
                <Thumbnail subject={{ pet: variantOf(entry.id), tails: entry.id === "kitsune" ? tails : 9 }} size={150} />
                <b>{entry.name}</b>
                <small>{entry.about}</small>
                {!owned && <small className={styles.lock}><LockIcon /> Día {entry.from} · toca para verla</small>}
              </button>
            </li>
          );
        })}
      </ul>
      <p className={styles.empty}>Tu ropa se guarda mientras usas otra mascota. Las coronas, laureles y vinchas sí las puede llevar.</p>
    </div>
  );
}

const TRAITS: readonly [Trait, string][] = [["energia", "Energía"], ["curiosidad", "Curiosidad"], ["valentia", "Valentía"], ["alegria", "Alegría"], ["dominio", "Dominio del fuego"]];

interface CharacterProps {
  tier: number;
  temperament: Trait | null;
  onTemperament: (trait: Trait | null) => void;
}

/** Carácter: cambia cada cuánto salta, mira, ríe o posa. No da ventajas. */
export function CharacterSheet({ tier, temperament, onTemperament }: CharacterProps) {
  const dna = dnaFor(tier, temperament ?? undefined);
  return (
    <>
      <h3 className={styles.section}>Carácter</h3>
      <div className={styles.collections} role="group" aria-label="Carácter">
        {TEMPERAMENTS.map((entry) => (
          <button key={entry.id} type="button" aria-pressed={temperament === entry.id} onClick={() => onTemperament(temperament === entry.id ? null : entry.id)}>{entry.name}</button>
        ))}
      </div>
      <p className={styles.empty}>{TEMPERAMENTS.find((entry) => entry.id === temperament)?.about ?? "Elige uno y verás cómo cambia su forma de moverse."}</p>
      <dl className={styles.traits}>
        {TRAITS.map(([id, label]) => (
          <div key={id}>
            <dt>{label}</dt>
            <dd role="img" aria-label={`${Math.round(dna[id] * 100)} de 100`}><i style={{ transform: `scaleX(${dna[id]})` }} /></dd>
          </div>
        ))}
      </dl>
    </>
  );
}
