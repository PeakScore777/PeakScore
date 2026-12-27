/**
 * Royal Kingdom 6.1 — escala visual normalizada (px de escena, 16 px por celda).
 *
 * Medido sobre los sprites reales: la puerta de una casa de Fan-tasy dibujada a su escala de colocación (0,36–0,50) mide ≈ 12 px; los vecinos
 * (cuadro de 48 × 64, figura de ≈ 60 px) salían a 17 px y los animales a la mitad de su cuadro, más altos que la puerta. Ahora cada familia
 * se escala para que su FIGURA VISIBLE mida una altura objetivo, no el cuadro: una persona adulta queda por debajo de la puerta.
 */
import { SIL_CORTE, SIL_FAUNA, SIL_HAY, SIL_SERENE, SIL_VECINO } from "@/lib/game/clanes/siluetas";
export const PUERTA_CASA = 12;
/** Altura visible objetivo de una persona adulta (px). */
export const ALTURA_ADULTO = 10;
/** Altura objetivo de un habitante en px de escena (misma que el adulto: la integración 6.2 unifica ambas constantes). */
export const ALTURA_CIVIL = ALTURA_ADULTO;
/** Escala para dibujar un cuadro cuya figura opaca mide `altoOpaco` px, de modo que quede a la altura civil. */
export const escalaFrameCivil = (altoOpaco: number) => ALTURA_CIVIL / Math.max(1, altoOpaco);

/** Altura visible del sprite nativo, medida sobre el PNG (px de un cuadro en reposo, de cabeza a pies). */
export const NATIVO = { vecino: 60, corte: 28 } as const;

/**
 * 6.2: todos los habitantes se dibujan con las hojas CIVILES de `vecinos` (aldeanos, no personajes de combate ni de la corte). Cada rol
 * de la simulación se viste con una de las familias civiles del manifiesto de El Dorado.
 */
export const FAMILIAS_CIVILES = ["villager", "farmer", "merchant", "child", "elder", "innkeeper", "blacksmith", "fisherman", "guard", "priestess", "bard"] as const;
const TRAJE: Record<string, string> = {
  stable_hand: "farmer", maid: "villager", guard_spear: "guard", guard_crossbow: "guard", guard_halberd: "guard", knight_captain: "guard",
  armorer: "blacksmith", castle_cook: "innkeeper", butler: "villager", jester: "bard", king: "elder", queen: "priestess", prince: "villager", princess: "villager",
  royal_advisor: "elder", ambassador: "merchant", court_wizard: "elder", herald: "bard", noble_lady: "priestess", noble_lord: "merchant", prisoner: "villager",
};
export const trajeCivil = (rol: string): string => ((FAMILIAS_CIVILES as readonly string[]).includes(rol) ? rol : TRAJE[rol] ?? "villager");
/** Altura visible objetivo (px de escena) de cada persona. Todos los adultos miden lo mismo; solo los niños son algo más bajos. */
const ALTURA_ROL: Record<string, number> = { child: 7.5 };
export const alturaDeRol = (rol: string) => ALTURA_ROL[rol] ?? ALTURA_ADULTO;
/** Altura visible (px del PNG) que mide la figura más alta de ese rol en la familia: viene de las siluetas opacas medidas. */
export const altoNativo = (familia: "vecino" | "corte", rol: string) => (familia === "vecino" ? SIL_VECINO[rol]?.alto : SIL_CORTE[rol]?.alto) ?? NATIVO[familia];
/** Fila del suelo dentro del cuadro (los pies), medida sobre el PNG. */
export const pieNativo = (familia: "vecino" | "corte", rol: string) => (familia === "vecino" ? SIL_VECINO[rol]?.pie : SIL_CORTE[rol]?.pie) ?? (familia === "vecino" ? 62 : 32);
/** Factor de escala para dibujar un habitante de la familia `familia` y rol `rol` con la altura visible que le toca. */
export const escalaHabitante = (familia: "vecino" | "corte", rol: string) => alturaDeRol(rol) / altoNativo(familia, familia === "vecino" ? trajeCivil(rol) : rol);

/** Fauna: altura visible objetivo (px) por especie; altura, largo y pivote reales salen de SIL_FAUNA (silueta medida de perfil). */
export type Especie = { alto: number; nativo: number; largo: number; pivote: [number, number]; radio: number };
const OBJETIVO: Record<string, { alto: number; radio: number }> = {
  chicken: { alto: 4, radio: 2.4 }, rabbit: { alto: 4.5, radio: 2.4 }, cat: { alto: 5, radio: 3.4 }, dog: { alto: 6.5, radio: 4.8 }, horse: { alto: 15, radio: 8.5 },
};
export const ESPECIES: Record<string, Especie> = Object.fromEntries(Object.entries(SIL_FAUNA).map(([k, v]) => [k, { alto: OBJETIVO[k].alto, nativo: v.alto, largo: v.largo, pivote: v.pivote, radio: OBJETIVO[k].radio }]));
export const escalaEspecie = (especie: string) => { const e = ESPECIES[especie]; return e ? e.alto / e.nativo : 0.25; };

/** Altura visible objetivo (px) de una vivienda según su clase: humilde, urbana, noble. Sirve de tope en las pruebas de proporción. */
export const ALTURA_VIVIENDA = { I: 48, II: 56, III: 60 } as const;
/** 6.2: ancho visible máximo por categoría: una casa ancha no puede ser más grande que su clase aunque el PNG sea apaisado. */
export const ANCHO_VIVIENDA = { I: 44, II: 56, III: 76 } as const;
/** Categoría de cada modelo Serene (por el número del PNG): 3/4 humilde, 1/5/6 media, 2/7/8 solariega. */
const CLASE_SERENE: Record<string, "I" | "II" | "III"> = { "1": "II", "2": "III", "3": "I", "4": "I", "5": "II", "6": "II", "7": "III", "8": "III" };
export const claseSerene = (id: string) => { const m = /^d:sr:casa_(?:roja|azul|verde)_(\d)$/.exec(id); return m ? CLASE_SERENE[m[1]] : null; };
/**
 * Escala a la que se dibuja una casa Serene: la altura VISIBLE de su categoría (ALTURA_VIVIENDA) sin pasar del ancho máximo de la
 * categoría, medidas sobre la silueta opaca. Así la misma categoría mide lo mismo con cualquier color/forma y nada se estira.
 */
export function escalaSerene(id: string): number | null {
  const m = /^d:sr:casa_(?:roja|azul|verde)_(\d)$/.exec(id); if (!m) return null;
  const c = CLASE_SERENE[m[1]], t = SIL_SERENE[m[1]];
  return Math.min(ALTURA_VIVIENDA[c] / t.h, ANCHO_VIVIENDA[c] / t.w);
}
export const medidasSerene = (id: string) => { const m = /^d:sr:casa_(?:roja|azul|verde)_(\d)$/.exec(id); const e = escalaSerene(id); return m && e ? { e, w: SIL_SERENE[m[1]].w * e, h: SIL_SERENE[m[1]].h * e, clase: CLASE_SERENE[m[1]] } : null; };

/** Escala de una casa de paja Fan-tasy dibujada como vivienda de la categoría `clase` (misma regla que las Serene: altura de clase sin pasar del ancho de clase). */
export function escalaHay(id: string, clase: "I" | "II" | "III"): number {
  const t = SIL_HAY[id]; if (!t) return 0.45;
  // Las casas hay anchas (clase III) se colocan con ±4 px de variación en un solar de 80: 8 px de holgura para que dos vecinas nunca se solapen.
  const ancho = clase === "III" ? ANCHO_VIVIENDA.III - 8 : ANCHO_VIVIENDA[clase];
  return Math.min(ALTURA_VIVIENDA[clase] / t.h, ancho / t.w);
}

/** Escala para dibujar un cuadro de animal cuya figura opaca mide `altoOpaco` px a la altura visible de su especie. */
export const escalaFrameAnimal = (altoOpaco: number, especie: string) => (ESPECIES[especie]?.alto ?? 4.2) / Math.max(1, altoOpaco);
/** Altura visible (px de escena) de una casa Serene: la de su categoría, sacada de su silueta opaca (`medidasSerene`). */
export function alturaCasaSerene(id: string): number | null { return medidasSerene(id)?.h ?? null; }
