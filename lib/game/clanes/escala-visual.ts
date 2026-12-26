/**
 * Royal Kingdom 6.1 — escala visual normalizada (px de escena, 16 px por celda).
 *
 * Medido sobre los sprites reales: la puerta de una casa de Fan-tasy dibujada a su escala de colocación (0,36–0,50) mide ≈ 12 px; los vecinos
 * (cuadro de 48 × 64, figura de ≈ 60 px) salían a 17 px y los animales a la mitad de su cuadro, más altos que la puerta. Ahora cada familia
 * se escala para que su FIGURA VISIBLE mida una altura objetivo, no el cuadro: una persona adulta queda por debajo de la puerta.
 */
export const PUERTA_CASA = 12;
/** Altura visible objetivo de una persona adulta (px). */
export const ALTURA_ADULTO = 6.8;
/** Altura objetivo en píxeles de escena: los habitantes deben quedar claramente por debajo de una puerta. */
export const ALTURA_CIVIL = 6.8;
export const escalaFrameCivil = (altoOpaco: number) => ALTURA_CIVIL / Math.max(1, altoOpaco);

/** Altura visible del sprite nativo, medida sobre el PNG (px de un cuadro en reposo, de cabeza a pies). */
export const NATIVO = { vecino: 60, corte: 28 } as const;

// Todos los habitantes del reino usan la misma altura visual, incluidos los miembros de la corte.
export const alturaDeRol = (_rol: string) => ALTURA_ADULTO;
/** Factor de escala para dibujar un habitante de la familia `familia` y rol `rol` con la altura visible que le toca. */
export const escalaHabitante = (familia: "vecino" | "corte", rol: string) => alturaDeRol(rol) / NATIVO[familia];

/** Fauna: altura visible objetivo (px), altura visible del sprite nativo y pivote de los pies en el cuadro (de manifest.json). */
export type Especie = { alto: number; nativo: number; pivote: [number, number] };
export const ESPECIES: Record<string, Especie> = {
  chicken: { alto: 3.0, nativo: 17, pivote: [16, 26] },
  rabbit: { alto: 3.4, nativo: 18, pivote: [16, 31] },
  cat: { alto: 3.8, nativo: 26, pivote: [20, 32] },
  dog: { alto: 4.8, nativo: 32, pivote: [28, 37] },
  horse: { alto: 8.5, nativo: 43, pivote: [36, 60] },
};
export const escalaEspecie = (especie: string) => { const e = ESPECIES[especie]; return e ? e.alto / e.nativo : 0.2; };
export const escalaFrameAnimal = (altoOpaco: number, especie: string) => (ESPECIES[especie]?.alto ?? 4.2) / Math.max(1, altoOpaco);
/** Altura visible común de las casas Serene por categoría; independiente del padding y del tamaño nativo del archivo. */
export function alturaCasaSerene(id: string): number | null {
  const m = /^d:sr:casa_(?:roja|azul|verde)_(1|3|5|7)$/.exec(id);
  if (!m) return null;
  return Number(m[1]) >= 7 ? 52 : Number(m[1]) >= 5 ? 48 : 44;
}

/** Altura visible objetivo (px) de una vivienda según su clase: humilde, urbana, noble. Sirve de tope en las pruebas de proporción. */
export const ALTURA_VIVIENDA = { I: 48, II: 56, III: 64 } as const;
