import { FORMS } from "./forms";
import { VARIANTS } from "./variants";
import { TIERS } from "@/lib/streak/tiers";

/**
 * Registro de recursos 3D. Nada entra en producción sin ficha: de dónde sale,
 * con qué se hizo, con qué es compatible y quién tiene los derechos.
 * Ningún recurso lleva marca: el motor puede reutilizarse en otro producto.
 */
export interface CreatureAsset {
  id: string;
  name: string;
  collection: "criatura" | "mascota";
  version: string;
  /** Escultura editable (código) y proceso que la exporta. Los .blend se regeneran con produce.sh y no van en git. */
  source: string;
  script: string;
  file: string;
  materials: readonly string[];
  /** Las zonas de color van en los vértices: no hay imágenes que descargar. */
  textures: "ninguna";
  animation: "procedural";
  /** Variantes que comparten este mismo modelo. */
  variants: readonly string[];
  license: string;
  review: "aprobado-interno" | "pendiente-arte";
}

const common = { textures: "ninguna", animation: "procedural", license: "Original del proyecto, sin recursos de terceros", review: "pendiente-arte" } as const;

export const CREATURE_ASSETS: readonly CreatureAsset[] = [
  ...TIERS.map((tier): CreatureAsset => ({
    ...common, id: `${tier.asset}_v02`, name: tier.name, collection: "criatura", version: "v02", variants: [],
    source: "art/creatures/source/sculpt.py", script: "art/creatures/source/build_fireling.py", file: `public/creatures/${tier.asset}_v02.glb`, materials: ["piel de fuego", "rostro"],
  })),
  ...FORMS.flatMap((form) => ([[form.id, form.name], [`${form.id}_joven`, `${form.name}: piezas de las etapas 1 a 3`], [`${form.id}_adulto`, `${form.name}: piezas de las etapas 3 a 5`]] as const).map(([file, name]): CreatureAsset => ({
    ...common, id: `${file}_v04`, name, collection: "mascota", version: "v04", variants: VARIANTS.filter((entry) => entry.species === form.id).map((entry) => entry.id),
    source: "art/creatures/source/pets.py", script: "art/creatures/source/build_pets.py", file: `public/creatures/${file}_v04.glb`, materials: ["piel por zonas", "ojos", "cuerno", "garra", "membrana", "oro"],
  }))),
];
