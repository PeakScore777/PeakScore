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
  /** Archivo editable y proceso que lo genera. */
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
    source: "art/creatures/fireling.blend", script: "art/creatures/source/build_fireling.py", file: `public/creatures/${tier.asset}_v02.glb`, materials: ["piel de fuego", "rostro"],
  })),
  ...FORMS.map((form): CreatureAsset => ({
    ...common, id: `${form.id}_v03`, name: form.name, collection: "mascota", version: "v03", variants: VARIANTS.filter((entry) => entry.species === form.id).map((entry) => entry.id),
    source: "art/creatures/pets.blend", script: "art/creatures/source/build_pets.py", file: `public/creatures/${form.id}_v03.glb`, materials: ["piel por zonas", "ojos", "cuerno", "garra", "membrana"],
  })),
];
