/**
 * Royal Kingdom 6.1 — escala visual normalizada (px de escena, 16 px por celda).
 *
 * Medido sobre los sprites reales: la puerta de una casa de Fan-tasy dibujada a su escala de colocación (0,36–0,50) mide ≈ 12 px; los vecinos
 * (cuadro de 48 × 64, figura de ≈ 60 px) salían a 17 px y los animales a la mitad de su cuadro, más altos que la puerta. Ahora cada familia
 * se escala para que su FIGURA VISIBLE mida una altura objetivo, no el cuadro: una persona adulta queda por debajo de la puerta.
 */
export const PUERTA_CASA = 12;
/** Altura visible objetivo de una persona adulta (px). */
export const ALTURA_ADULTO = 10;

/** Altura visible del sprite nativo, medida sobre el PNG (px de un cuadro en reposo, de cabeza a pies). */
export const NATIVO = { vecino: 60, corte: 28 } as const;

const ALTURA_ROL: Record<string, number> = {
  child: 7.5, elder: 9, guard: 11, hero: 10.5,
  // corte
  king: 11, queen: 10.5, prince: 9, princess: 9, noble_lord: 10.5, noble_lady: 10.5, jester: 9, guard_halberd: 11, guard_spear: 11, guard_crossbow: 11, knight_captain: 11.5,
};
export const alturaDeRol = (rol: string) => ALTURA_ROL[rol] ?? ALTURA_ADULTO;
/** Factor de escala para dibujar un habitante de la familia `familia` y rol `rol` con la altura visible que le toca. */
export const escalaHabitante = (familia: "vecino" | "corte", rol: string) => alturaDeRol(rol) / NATIVO[familia];

/** Fauna: altura visible objetivo (px), altura visible del sprite nativo y pivote de los pies en el cuadro (de manifest.json). */
export type Especie = { alto: number; nativo: number; pivote: [number, number] };
export const ESPECIES: Record<string, Especie> = {
  chicken: { alto: 4, nativo: 17, pivote: [16, 26] },
  rabbit: { alto: 4.5, nativo: 18, pivote: [16, 31] },
  cat: { alto: 5, nativo: 26, pivote: [20, 32] },
  dog: { alto: 6.5, nativo: 32, pivote: [28, 37] },
  horse: { alto: 15, nativo: 43, pivote: [36, 60] },
};
export const escalaEspecie = (especie: string) => { const e = ESPECIES[especie]; return e ? e.alto / e.nativo : 0.25; };

/** Altura visible objetivo (px) de una vivienda según su clase: humilde, urbana, noble. Sirve de tope en las pruebas de proporción. */
export const ALTURA_VIVIENDA = { I: 48, II: 56, III: 64 } as const;
