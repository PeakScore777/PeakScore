import type { SpeciesId } from "@/lib/creature/forms";

/**
 * Sistema de agarre. Cada objeto de mano declara cómo se sostiene en lugar de llevar coordenadas sueltas.
 *
 *  - `handle`: puño cerrado alrededor de un mango o varilla (herramientas, micrófonos, banderas, raquetas…).
 *  - `tray`: palma horizontal hacia arriba; el objeto descansa por su base y las yemas suben por su borde delantero (portátil, paquete, maceta…).
 *  - `stand`: igual, pero para lo fino que va de pie (libro, cuaderno, claqueta, gráfica): los dedos lo prensan por delante contra la palma.
 *  - `cup`: mano en cuenco para lo redondo (balones, bombilla).
 *
 * El objeto se cuelga del antebrazo ya girado para quedar derecho en la postura de carga: no se inclina ni atraviesa la mano.
 */
export type GripKind = "handle" | "tray" | "stand" | "cup";

export interface Carry {
  /** Ángulos del brazo que sostiene. `null` deja que el brazo haga sus gestos: el objeto va dentro del puño. */
  arm: { fwd: number; raise: number; bend: number } | null;
  /** Cierre de los dedos: 0 abiertos, 1 puño. */
  fist: number;
}

/** Con estos ángulos la palma queda horizontal y los dedos apuntan al frente. */
export const LEVEL_ARM = { fwd: 1, raise: -0.6, bend: 0 } as const;

export const GRIP_PROFILES: Record<GripKind, Carry> = {
  handle: { arm: null, fist: 1 },
  tray: { arm: LEVEL_ARM, fist: 0.3 },
  stand: { arm: LEVEL_ARM, fist: 0.62 },
  cup: { arm: LEVEL_ARM, fist: 0.4 },
};

const KIND: Readonly<Record<string, GripKind>> = {
  laptop: "tray", parcel: "tray", globe: "tray", robot: "tray", seedling: "tray", flask: "tray", fut_cup: "tray", race_cup: "tray", extinguisher: "tray", pan: "tray",
  book: "stand", notebook: "stand", chart: "stand", clapper: "stand", shell: "stand",
  fut_ball: "cup", basket_ball: "cup", bulb: "cup",
};
/** Van en las dos manos o puestos: no se agarran. */
const WORN = /glove|captain/;

export const gripOf = (id: string | undefined): GripKind | null => (!id || WORN.test(id) ? null : KIND[id] ?? "handle");
export const carryFor = (id: string | undefined): Carry | null => {
  const kind = gripOf(id);
  return kind && GRIP_PROFILES[kind];
};

/**
 * Anatomía: las mascotas míticas no tienen manos con las que sostener objetos del armario (que además les está
 * bloqueado). Declarar la incompatibilidad es preferible a una mano deformada.
 */
export const canGrip = (species: SpeciesId | null): boolean => species === null;
