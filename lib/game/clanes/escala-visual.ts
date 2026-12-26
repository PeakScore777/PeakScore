/**
 * Royal Kingdom 6.1 — escala visual normalizada (px de escena, 16 px por celda).
 *
 * Medido sobre los sprites reales: la puerta de una casa de Fan-tasy dibujada a su escala de colocación (0,36–0,50) mide ≈ 12 px; los vecinos
 * (cuadro de 48 × 64, figura de ≈ 60 px) salían a 17 px y los animales a la mitad de su cuadro, más altos que la puerta. Ahora cada familia
 * se escala para que su FIGURA VISIBLE mida una altura objetivo, no el cuadro: una persona adulta queda por debajo de la puerta.
 */
export const PUERTA_CASA = 12;
/** Altura visible objetivo de una persona adulta (px). */
export const ALTURA_ADULTO = 10.5;

/** Altura visible del sprite nativo, medida sobre el PNG (px de un cuadro en reposo, de cabeza a pies). */
export const NATIVO = { vecino: 60, corte: 28 } as const;

const ALTURA_ROL: Record<string, number> = {
  // Una misma estatura para toda la población civil y la corte: no hay NPC gigantes, medianos y diminutos.
  child: ALTURA_ADULTO, elder: ALTURA_ADULTO, guard: ALTURA_ADULTO, hero: ALTURA_ADULTO,
  king: ALTURA_ADULTO, queen: ALTURA_ADULTO, prince: ALTURA_ADULTO, princess: ALTURA_ADULTO,
  noble_lord: ALTURA_ADULTO, noble_lady: ALTURA_ADULTO, jester: ALTURA_ADULTO,
  guard_halberd: ALTURA_ADULTO, guard_spear: ALTURA_ADULTO, guard_crossbow: ALTURA_ADULTO, knight_captain: ALTURA_ADULTO,
};
export const alturaDeRol = (_rol: string) => ALTURA_ADULTO;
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
