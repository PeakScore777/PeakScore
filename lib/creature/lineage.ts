import type { SpeciesId } from "./forms";

/** Colores de una criatura. El motor los aplica sobre las zonas esculpidas: ningún color está en el modelo. */
export interface PetPalette {
  main: string;
  /** Vientre, mejillas, hocico. */
  light: string;
  /** Calcetines, puntas y remates. */
  accent: string;
  /** Lomo y sombras. */
  deep: string;
  /** Marcas que emiten luz. */
  glow: string;
  horn: string;
  hornTip: string;
  web: string;
  iris: string;
}

/** Dibujo de la piel: 0 liso, 1 grietas de magma, 2 rayas, 3 facetas, 4 polvo de estrellas. */
export type PetPattern = 0 | 1 | 2 | 3 | 4;

export interface PetVariant {
  id: string;
  species: SpeciesId;
  name: string;
  about: string;
  palette: PetPalette;
  pattern: PetPattern;
  /** Piezas esculpidas que lleva: una por familia (cuernos, cresta, cola…). */
  parts: Readonly<Record<string, string>>;
}
