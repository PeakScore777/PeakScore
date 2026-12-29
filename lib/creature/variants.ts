import { FORMS, type SpeciesId } from "./forms";
import type { PetPalette, PetPattern, PetVariant } from "./lineage";

/**
 * Catálogo de variantes validadas. No hay combinaciones libres: cada una une
 * colores, dibujo de piel y piezas esculpidas que ya se revisaron juntas.
 */
const variant = (species: SpeciesId, id: string, name: string, about: string, pattern: PetPattern, parts: PetVariant["parts"], p: readonly [string, string, string, string, string, string, string, string, string]): PetVariant => {
  const [main, light, accent, deep, glow, horn, hornTip, web, iris] = p;
  const palette: PetPalette = { main, light, accent, deep, glow, horn, hornTip, web, iris };
  return { species, id, name, about, pattern, parts, palette };
};

export const VARIANTS: readonly PetVariant[] = [
  //                                                                                                                                         principal  vientre    remates    lomo       brillo     cuerno     punta      membrana   iris
  variant("dragon", "ancestral", "Fuego ancestral", "Cuernos hacia atrás y cresta de llamas.", 0, { horn: "atras", crest: "llama", tip: "llama" }, ["#ee5220", "#ffc868", "#a3260f", "#b52a12", "#ffc02e", "#8a5638", "#f7d49a", "#d8401c", "#ffa51e"]),
  variant("dragon", "magma", "Magma", "Roca oscura con grietas vivas y cuernos de toro.", 1, { horn: "toro", crest: "placas", tip: "llama" }, ["#5b3632", "#ff9a3c", "#ff5a14", "#33201f", "#ff6a10", "#2b2024", "#ff8a2a", "#a82a14", "#ffb01e"]),
  variant("dragon", "obsidiana", "Obsidiana", "Facetas de vidrio volcánico y cristales.", 3, { horn: "corona", crest: "placas", tip: "cristal" }, ["#3b3650", "#8f83c4", "#6a4fd0", "#221f33", "#a56bff", "#1c1a29", "#9f8cf0", "#4a3a86", "#b98aff"]),
  variant("dragon", "solar", "Solar", "Dorado, con cuernos en lira.", 0, { horn: "lira", crest: "puas", tip: "hoja" }, ["#ffb52a", "#fff0b8", "#ff7a14", "#e88a10", "#fff3a0", "#c96a10", "#fff0b0", "#ff8a1e", "#ff7a1e"]),
  variant("dragon", "cenizas", "Cenizas", "Gris cálido, cornamenta ramificada.", 0, { horn: "ramas", crest: "puas", tip: "espinas" }, ["#a79c9a", "#f0e4d8", "#6d5f60", "#74696a", "#ff8a3a", "#5a4a46", "#d8c4b0", "#8c6a66", "#ff9a3a"]),
  variant("dragon", "imperial", "Imperial", "Carmesí y oro, cuernos de carnero.", 0, { horn: "carnero", crest: "llama", tip: "hoja" }, ["#c01c3a", "#ffd76a", "#ffc23a", "#7d1029", "#ffd84a", "#e0a21e", "#fff0a8", "#8f1434", "#ffc21e"]),

  variant("fenix", "solar", "Solar", "Cresta de llamas y cola en cascada.", 0, { crest: "llama", plume: "cascada" }, ["#ff9a14", "#ffe37a", "#f0431a", "#f06a10", "#ffd23a", "#e07a14", "#ffb84a", "#ffffff", "#ff7a1e"]),
  variant("fenix", "carmesi", "Carmesí", "Rojo profundo con penacho largo.", 0, { crest: "penacho", plume: "cascada" }, ["#e0282c", "#ffb27a", "#8a1030", "#b0142a", "#ff8a3a", "#f0a02a", "#ffd07a", "#ffffff", "#ffb01e"]),
  variant("fenix", "dorado", "Dorado", "Oro claro y plumas de ojo.", 0, { crest: "corona", plume: "ojos" }, ["#ffc832", "#fff4c4", "#e88a0c", "#e6a010", "#fff6b0", "#c97a10", "#ffd87a", "#ffffff", "#e87a10"]),
  variant("fenix", "celestial", "Celestial", "Azul de llama caliente con polvo de estrellas.", 4, { crest: "penacho", plume: "ojos" }, ["#3a8cf0", "#d6f3ff", "#5a3ad0", "#1f5cc4", "#a8f0ff", "#f0a83a", "#ffe08a", "#ffffff", "#3ac0ff"]),
  variant("fenix", "ancestral", "Ancestral", "Corona de plumas y cola en lira.", 0, { crest: "corona", plume: "lira" }, ["#f4ead8", "#fffaf0", "#f0561e", "#d8b88a", "#ffb02e", "#e08a1e", "#ffc86a", "#ffffff", "#ff8a1e"]),

  variant("kitsune", "igneo", "Ígneo", "Naranja con antifaz crema.", 0, {}, ["#ff8a1e", "#fff3e2", "#5a2418", "#e0560e", "#ff5a1e", "#333333", "#999999", "#ffffff", "#ff9a1e"]),
  variant("kitsune", "nieve", "Nieve encendida", "Blanco con marcas rojas.", 0, {}, ["#fff4ea", "#ffffff", "#f0502a", "#ffb58a", "#ff4a24", "#333333", "#999999", "#ffffff", "#ff7a2a"]),
  variant("kitsune", "medianoche", "Medianoche", "Violeta oscuro y brasas en la frente.", 4, {}, ["#4a3a6e", "#e6d8ff", "#ff7a2a", "#2c2348", "#ffb84a", "#333333", "#999999", "#ffffff", "#ffb01e"]),
  variant("kitsune", "escarlata", "Escarlata", "Rojo laca con puntas doradas.", 0, {}, ["#d6322a", "#ffe2a0", "#3a1418", "#981a1e", "#ffc23a", "#333333", "#999999", "#ffffff", "#ffb01e"]),

  variant("leon", "solar", "Solar", "Melena redonda, como un sol.", 0, { mane: "sol" }, ["#ffa52a", "#ffe9bc", "#ee4a1c", "#e07a14", "#ff7a1e", "#333333", "#dddddd", "#ffffff", "#ff9a1e"]),
  variant("leon", "llamarada", "Llamarada", "Melena que sube como fuego.", 0, { mane: "llama" }, ["#ff8a24", "#ffdf9a", "#d8261a", "#c9560e", "#ffd23a", "#333333", "#dddddd", "#ffffff", "#ffb01e"]),
  variant("leon", "marfil", "Marfil", "Blanco con melena dorada.", 0, { mane: "sol" }, ["#fbeed8", "#ffffff", "#f0a21e", "#e2c49a", "#ffb02e", "#333333", "#dddddd", "#ffffff", "#3aa8e0"]),
  variant("leon", "eclipse", "Eclipse", "Carbón y corona naranja.", 0, { mane: "llama" }, ["#4d4046", "#d8b9a0", "#ff7a14", "#2f262c", "#ffb01e", "#333333", "#dddddd", "#ffffff", "#ffb01e"]),

  variant("lobo", "brasas", "Brasas", "Carbón con crin encendida.", 0, { mane: "brasa" }, ["#4a4048", "#f6dcc0", "#ff7a1e", "#2c252c", "#ffa01e", "#333333", "#dddddd", "#ffffff", "#ffb01e"]),
  variant("lobo", "sabana", "Atardecer", "Canela y crin corta.", 0, { mane: "corta" }, ["#c9743a", "#ffeacb", "#7a2a18", "#94481e", "#ffc23a", "#333333", "#dddddd", "#ffffff", "#ff9a1e"]),
  variant("lobo", "luna", "Luna", "Gris plata con fuego azul.", 0, { mane: "brasa" }, ["#8d9ab4", "#f2f6ff", "#3a8cf0", "#5c6884", "#8ae0ff", "#333333", "#dddddd", "#ffffff", "#4ac0ff"]),
  variant("lobo", "volcan", "Volcán", "Negro con grietas de lava.", 1, { mane: "brasa" }, ["#3a2c2e", "#e0a070", "#ff4a14", "#1f1719", "#ff6a14", "#333333", "#dddddd", "#ffffff", "#ff7a1e"]),

  variant("salamandra", "magma", "Magma", "Cresta de llamas y lunares vivos.", 0, { crest: "llama" }, ["#a83a22", "#ffb23e", "#ff4a14", "#5a1c18", "#ffb01e", "#333333", "#dddddd", "#ffffff", "#ffa01e"]),
  variant("salamandra", "ambar", "Ámbar", "Naranja translúcido con branquias.", 0, { crest: "branquias" }, ["#ff9a2a", "#fff0b0", "#ff4a24", "#d8620e", "#fff08a", "#333333", "#dddddd", "#ffffff", "#ff7a1e"]),
  variant("salamandra", "jade", "Jade", "Verde de sales de cobre y vela dorsal.", 0, { crest: "vela" }, ["#2f9a78", "#e4f7b0", "#ffb02e", "#14604e", "#ffe04a", "#333333", "#dddddd", "#ffffff", "#ffb01e"]),
  variant("salamandra", "basalto", "Basalto", "Roca con grietas y branquias rojas.", 1, { crest: "branquias" }, ["#4a3c40", "#ff9a4a", "#ff3a1e", "#292024", "#ff6a14", "#333333", "#dddddd", "#ffffff", "#ffb01e"]),
];

/** Días en que llega cada variante de una especie. La primera coincide con el desbloqueo de la especie. */
const DAYS: Record<SpeciesId, readonly number[]> = {
  dragon: [120, 150, 185, 225, 280, 365], fenix: [45, 75, 110, 160, 240], kitsune: [30, 65, 130, 240], leon: [80, 115, 170, 260], lobo: [60, 95, 140, 210], salamandra: [20, 50, 90, 150],
};
/** La última variante de estas especies es la cumbre de todos: no entra en el reparto. */
const SUMMIT: ReadonlySet<SpeciesId> = new Set(["dragon", "fenix"]);

export const SEEDS = 9973;
/** Número estable a partir del identificador de la cuenta. No permite reconstruirlo. */
export function seedFrom(id: string): number {
  let hash = 2166136261;
  for (let i = 0; i < id.length; i += 1) hash = Math.imul(hash ^ id.charCodeAt(i), 16777619);
  return (hash >>> 0) % SEEDS;
}

export interface LineageStep {
  variant: PetVariant;
  from: number;
}
const cache = new Map<string, readonly LineageStep[]>();

/**
 * Linaje de un estudiante: las mismas variantes para todos, en un orden propio.
 * Es determinista: la semilla sale de la cuenta, así que nunca cambia al recargar.
 */
export function lineageFor(species: SpeciesId, seed: number): readonly LineageStep[] {
  const key = `${species}:${seed}`;
  const known = cache.get(key);
  if (known) return known;
  const all = VARIANTS.filter((entry) => entry.species === species);
  const last = SUMMIT.has(species) ? all.slice(-1) : [];
  const pool = last.length > 0 ? all.slice(0, -1) : all;
  let roll = seed + species.length * 7919;
  const order = [...pool];
  for (let i = order.length - 1; i > 0; i -= 1) {
    roll = (Math.imul(roll, 48271) >>> 0) % 2147483647;
    const j = roll % (i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  const steps = [...order, ...last].map((entry, i) => ({ variant: entry, from: DAYS[species][i] }));
  cache.set(key, steps);
  return steps;
}

export const variantOwned = (step: LineageStep, best: number) => best >= step.from;
export const findVariant = (species: SpeciesId, id: unknown) => VARIANTS.find((entry) => entry.species === species && entry.id === id);
/** Variante elegida si es suya; si no, la primera de su linaje. */
export function chosenVariant(species: SpeciesId, wanted: unknown, seed: number, best: number): PetVariant {
  const steps = lineageFor(species, seed);
  return (steps.find((step) => step.variant.id === wanted && variantOwned(step, best)) ?? steps[0]).variant;
}

/** El kitsune gana una pareja de colas en cada tramo de constancia. */
export const TAILS: readonly { from: number; count: number }[] = [
  { from: 30, count: 1 }, { from: 55, count: 3 }, { from: 100, count: 5 }, { from: 200, count: 7 }, { from: 300, count: 9 },
];
export const tailsFor = (best: number) => TAILS.reduce((count, step) => (best >= step.from ? step.count : count), 1);

/** Elección guardada por especie. Lo que no es suyo se descarta. */
export type Lineup = Partial<Record<SpeciesId, string>>;
export function parseLineup(value: unknown, seed: number, best: number): Lineup {
  if (typeof value !== "object" || value === null) return {};
  const raw = value as Record<string, unknown>, result: Lineup = {};
  for (const { id } of FORMS) {
    const step = lineageFor(id, seed).find((entry) => entry.variant.id === raw[id]);
    if (step && variantOwned(step, best)) result[id] = step.variant.id;
  }
  return result;
}
