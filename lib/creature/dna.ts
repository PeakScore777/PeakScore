/** ADN de la criatura: cinco rasgos de 0 a 1 que cambian cómo se mueve, no lo que vale. */
export interface CreatureDna {
  energia: number;
  curiosidad: number;
  valentia: number;
  alegria: number;
  dominio: number;
}
export type Trait = keyof CreatureDna;

export const TEMPERAMENTS: readonly { id: Trait; name: string; about: string }[] = [
  { id: "energia", name: "Enérgica", about: "Salta más alto y casi no para." },
  { id: "curiosidad", name: "Curiosa", about: "Mira alrededor y sigue lo que haces." },
  { id: "valentia", name: "Valiente", about: "Posa con fuerza y cae de pie." },
  { id: "alegria", name: "Alegre", about: "Ríe, baila y saluda más." },
  { id: "dominio", name: "Serena", about: "Se mueve con calma y controla mejor el fuego." },
];
export const findTemperament = (id: unknown) => TEMPERAMENTS.find((entry) => entry.id === id);

/** Energía y curiosidad de una cría; valentía y dominio de una leyenda. */
const BY_TIER: readonly CreatureDna[] = [
  { energia: 0.85, curiosidad: 0.8, valentia: 0.25, alegria: 0.7, dominio: 0.15 },
  { energia: 0.75, curiosidad: 0.65, valentia: 0.4, alegria: 0.75, dominio: 0.35 },
  { energia: 0.6, curiosidad: 0.5, valentia: 0.6, alegria: 0.65, dominio: 0.55 },
  { energia: 0.45, curiosidad: 0.35, valentia: 0.85, alegria: 0.5, dominio: 0.8 },
  { energia: 0.5, curiosidad: 0.45, valentia: 0.95, alegria: 0.7, dominio: 1 },
];

export function dnaFor(tier: number, temperament?: Trait): CreatureDna {
  const dna = { ...BY_TIER[Math.min(BY_TIER.length - 1, Math.max(0, tier))] };
  if (temperament) dna[temperament] = Math.min(1, dna[temperament] + 0.45);
  return dna;
}
