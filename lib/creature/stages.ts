import type { SpeciesId } from "@/lib/creature/forms";
import { tierIndexFor } from "@/lib/streak/tiers";

/**
 * Las cinco etapas de cada especie mítica, con los mismos tramos de días que la llama (0–6, 7–29, 30–99, 100–364, 365+).
 * La evolución es de DISEÑO, no de tamaño: la silueta máxima de cada especie queda fija y todas las etapas deben caber en ella.
 * La evolución (días) y el linaje (variantes) son independientes: cambiar una no toca la otra.
 */
export const STAGE_NAMES: Record<SpeciesId, readonly [string, string, string, string, string]> = {
  dragon: ["Cría", "Joven", "Crecido", "Ancestral", "Imperial"],
  fenix: ["Polluelo", "Joven", "de Brasas", "Solar", "Imperial"],
  kitsune: ["Zorrito", "Zorro ígneo", "de Tres Colas", "de Cinco Colas", "de Nueve Colas"],
  leon: ["Cachorro", "Joven", "Adolescente", "Solar", "Imperial"],
  lobo: ["Cachorro", "Joven", "Ígneo", "de Brasas", "Alfa"],
  salamandra: ["Larva", "Salamandra", "Ígnea", "Volcánica", "Ancestral"],
};

export const stageFor = (days: number) => tierIndexFor(days);
export const stageName = (species: SpeciesId, stage: number) => STAGE_NAMES[species][Math.max(0, Math.min(4, stage))];

/** Colas del kitsune en cada etapa. */
export const TAILS_BY_STAGE = [1, 1, 3, 5, 9] as const;

/** Qué gana cada especie en cada etapa: es lo que de verdad está esculpido en su modelo. */
export const STAGE_ABOUT: Record<SpeciesId, readonly [string, string, string, string, string]> = {
  dragon: ["Botones donde saldrán los cuernos, lomo casi liso y membrana redonda.", "Primeros cuernos cortos, púas pequeñas y remate en la cola.", "Cuernos a medio crecer, cresta seguida y escamas en hombros y muslos.", "Cornamenta completa, barbas óseas, membrana festoneada y púas en la cola.", "Frontal y aros de oro, doble hilera de placas y hombreras."],
  fenix: ["Plumón, alas cortas y cola de abanico.", "Cresta pequeña y primeras plumas largas.", "Cresta alta, gorguera de plumas y cola de tres cuartos.", "Cola completa con ojos, antifaz y una capa de plumas encendidas.", "Diadema con gema, collar y cintas de oro en la cola."],
  kitsune: ["Una colita corta y redonda.", "Cola larga y mechones en el pecho.", "Tres colas, gorguera y marcas en los costados.", "Cinco colas, melena de fuego, penachos y llama en la frente.", "Nueve colas con aros, collar de cuentas y gema."],
  leon: ["Sin melena: solo pelusa en la coronilla.", "Un collar corto de melena.", "Copete alto, lados a medio poblar y marcas en el costado.", "Melena completa, perilla y pulseras de fuego.", "Diadema solar con gema, brazaletes y aro en la cola."],
  lobo: ["Cola fina, pelusa y garras pequeñas.", "Crin corta y cola a medio poblar.", "Crin y cola tupidas, collar y marcas de brasa.", "Collar cerrado, colmillos, mejillas y puntas de oreja encendidas.", "Manto de hombros, luna de oro y brazaletes."],
  salamandra: ["Branquias de plumilla y aleta en la cola.", "Cresta pequeña y primeras marcas.", "Cresta media y placas dorsales.", "Conos volcánicos, coraza lateral y maza en la cola.", "Cuernos, placas de oro y aros."],
};
export const stageAbout = (species: SpeciesId, stage: number) => STAGE_ABOUT[species][Math.max(0, Math.min(4, stage))];

/**
 * Tamaño bloqueado: la caja del modelo anterior a las etapas, en metros. Ninguna etapa ni variante puede salir de ella
 * (lo comprueba tests/creature-models.test.mjs sobre los .glb publicados). El encuadre y la escala son los mismos siempre.
 */
export const ENVELOPE: Record<SpeciesId, { half: number; top: number; back: number; front: number }> = {
  dragon: { half: 1.12, top: 1.83, back: 1.27, front: 0.77 }, fenix: { half: 1.23, top: 1.64, back: 1.07, front: 0.54 }, kitsune: { half: 0.95, top: 1.44, back: 0.71, front: 0.76 },
  leon: { half: 0.68, top: 1.5, back: 0.68, front: 0.62 }, lobo: { half: 0.49, top: 1.33, back: 0.83, front: 0.82 }, salamandra: { half: 0.52, top: 0.87, back: 1.01, front: 0.7 },
};

/**
 * ¿Se ve esta pieza del modelo? El nombre es `grupo-estilo-sNN`: el estilo lo elige el linaje y los dígitos son las etapas en que existe.
 * Son dos preguntas independientes, y por eso cambiar una cosa nunca toca la otra.
 */
export function partVisible(name: string, styles: Readonly<Record<string, string>>, stage: number): boolean {
  const stages = /-s(\d+)$/.exec(name)?.[1] ?? "", [group, style = ""] = name.replace(/-s\d+$/, "").split("-"), tail = /^tail(\d)$/.exec(group);
  return (!style || styles[group] === style) && (!stages || stages.includes(String(stage))) && (!tail || (stage > 0 && Number(tail[1]) < TAILS_BY_STAGE[stage]));
}
