import type { SpeciesId } from "./forms";

/**
 * Actuación de las míticas. Cada especie se expresa con SU cuerpo: no hay una animación compartida que se repinte.
 * Un gesto es un conjunto de canales anatómicos que el motor suma a la respiración y al equilibrio. No depende de three.js:
 * la interfaz lee de aquí qué sabe hacer cada una, así nunca ofrece algo que el modelo no representa.
 */
export interface Act {
  /** Cuerpo: baja, se inclina hacia delante (+), ladea y curva el tronco. */
  crouch: number; lean: number; roll: number; bend: number;
  /** Cuello y cabeza: + baja, + gira a su derecha, + ladea. */
  neck: number; nod: number; turn: number; tilt: number;
  /** Mandíbula o pico, 0–1. */
  jaw: number;
  /** Orejas: + erguidas y al frente, − pegadas hacia atrás; `droop` caídas a los lados. */
  ear: number; droop: number;
  /** Patas: + adelanta. */
  frontR: number; frontL: number; paw: number; back: number; foot: number;
  /** Echada: las cuatro patas se recogen bajo el cuerpo y las plantas siguen en el suelo. */
  loaf: number;
  /** Alas: abre, cierra y sube. */
  open: number; shut: number; wing: number;
  /** Cola: sube, enrosca a un lado, abre el abanico de colas o plumas, y se agita. */
  tail: number; curl: number; fan: number; wag: number;
  /** Melena, plumaje, cresta o branquias: + erizado, − relajado; `shake` los sacude. */
  puff: number; shake: number;
  /** Despegue del suelo. */
  hover: number;
}
export type ActKey = keyof Act;
export const ACT_KEYS = ["crouch", "lean", "roll", "bend", "neck", "nod", "turn", "tilt", "jaw", "ear", "droop", "frontR", "frontL", "paw", "back", "foot", "loaf", "open", "shut", "wing", "tail", "curl", "fan", "wag", "puff", "shake", "hover"] as const satisfies readonly ActKey[];
export type Gesture = Partial<Act>;

export const FEELINGS = [
  ["happy", "Feliz"], ["excited", "Emocionada"], ["curious", "Curiosa"], ["surprised", "Sorprendida"], ["proud", "Orgullosa"], ["mischievous", "Traviesa"],
  ["determined", "Determinada"], ["focused", "Concentrada"], ["wink", "Guiño"], ["content", "Tranquila"], ["sad", "Triste"], ["scared", "Asustada"], ["asleep", "Dormida"],
] as const;
export type Feeling = (typeof FEELINGS)[number][0];

/** Emociones por especie. Lo que falta en la tabla no se ofrece: ni el ave ni la salamandra guiñan un solo ojo. */
export const EMOTES: Record<SpeciesId, Partial<Record<Feeling, Gesture>>> = {
  // Mandíbula, cuello largo, alas y cola pesada.
  dragon: {
    happy: { jaw: 0.35, neck: -0.12, open: 0.2, tail: 0.12, wag: 0.3 }, excited: { jaw: 0.75, neck: -0.25, open: 0.55, wing: 0.35, tail: 0.25, wag: 0.6 },
    curious: { neck: 0.12, turn: 0.35, tilt: 0.32, droop: -0.25, shut: 0.2, tail: 0.2 }, surprised: { jaw: 0.55, neck: -0.35, open: 0.6, wing: 0.5, tail: 0.3 },
    proud: { neck: -0.38, nod: 0.12, open: 0.4, wing: 0.18, tail: 0.18 }, mischievous: { neck: 0.2, tilt: -0.25, jaw: 0.2, shut: 0.4, curl: 0.35 },
    determined: { neck: 0.12, nod: 0.12, jaw: 0.18, open: 0.3, lean: 0.06, tail: 0.1 }, focused: { neck: 0.18, nod: 0.05, shut: 0.7, tail: -0.05 },
    wink: { tilt: 0.28, jaw: 0.25, open: 0.15 }, content: { nod: 0.08, shut: 0.8, curl: 0.3, droop: 0.15 },
    sad: { neck: 0.38, nod: 0.25, shut: 1, droop: 0.45, tail: -0.12 }, scared: { crouch: 0.08, neck: 0.1, nod: -0.2, jaw: 0.3, shut: 1, droop: 0.6, curl: 0.5 },
    asleep: { loaf: 1, neck: 0.3, nod: 0.12, shut: 1, curl: 0.62, droop: 0.4 },
  },
  // Pico, cabeza rápida, alas y plumaje. Sin cejas ni sonrisa.
  fenix: {
    happy: { jaw: 0.3, tilt: 0.12, open: 0.2, fan: 0.25, puff: 0.3 }, excited: { jaw: 0.7, nod: -0.25, open: 0.6, wing: 0.6, fan: 0.6, puff: 0.5 },
    curious: { tilt: 0.55, turn: 0.3, neck: 0.15, shut: 0.3 }, surprised: { jaw: 0.55, neck: -0.3, open: 0.45, wing: 0.7, puff: 0.9 },
    proud: { neck: -0.28, nod: 0.05, puff: 0.7, shut: 0.5, fan: 0.5, tail: 0.25 }, mischievous: { tilt: -0.4, turn: -0.3, jaw: 0.18, shut: 0.6, fan: -0.1 },
    determined: { neck: 0.22, nod: -0.12, open: 0.45, wing: 0.25, puff: -0.1 }, focused: { neck: 0.3, nod: 0.05, shut: 1, puff: -0.3 },
    content: { nod: 0.15, shut: 1, puff: 0.6, tilt: 0.1 }, sad: { neck: 0.35, nod: 0.4, shut: 1, puff: -0.4, tail: -0.2, wing: -0.15 },
    scared: { crouch: 0.05, neck: -0.05, jaw: 0.35, shut: 1, puff: -0.6, fan: -0.2, turn: 0.3 }, asleep: { crouch: 0.2, back: 1.25, foot: 1, turn: 0.85, neck: 0.3, nod: 0.42, shut: 1, puff: 0.7, tail: 0.1 },
  },
  // Orejas, hocico y colas con vida propia.
  kitsune: {
    happy: { jaw: 0.35, ear: 0.12, fan: 0.15, wag: 0.6 }, excited: { jaw: 0.65, ear: 0.2, fan: 0.35, tail: 0.15, wag: 1.1, frontR: 0.35 },
    curious: { tilt: 0.42, ear: 0.3, turn: 0.15, neck: 0.05 }, surprised: { jaw: 0.45, neck: -0.25, ear: 0.35, fan: 0.6, puff: 0.6 },
    proud: { neck: -0.28, ear: 0.1, fan: 0.55, tail: 0.1 }, mischievous: { neck: 0.18, tilt: -0.28, ear: -0.25, jaw: 0.15, curl: 0.35, wag: 0.3 },
    determined: { neck: 0.08, ear: 0.25, lean: 0.06, fan: 0.25 }, focused: { neck: 0.2, nod: 0.05, ear: 0.4, fan: -0.1, wag: -0.15 },
    wink: { tilt: 0.25, jaw: 0.25, ear: 0.1, wag: 0.4 }, content: { nod: 0.08, droop: 0.25, fan: -0.05, wag: 0.1 },
    sad: { neck: 0.28, nod: 0.25, droop: 0.65, ear: -0.35, tail: -0.35 }, scared: { crouch: 0.08, nod: -0.1, ear: -0.75, droop: 0.4, tail: -0.45, fan: -0.12, puff: 0.7, jaw: 0.2 },
    asleep: { loaf: 1, neck: 0.28, nod: 0.14, turn: 0.3, droop: 0.5, tail: -0.7 },
  },
  // Melena que se eriza o se relaja, y cola con penacho.
  leon: {
    happy: { jaw: 0.3, puff: 0.25, tail: 0.1, wag: 0.4 }, excited: { jaw: 0.75, neck: -0.2, puff: 0.7, wag: 0.8, frontR: 0.5 },
    curious: { tilt: 0.3, turn: 0.25, ear: 0.2, puff: 0.1 }, surprised: { jaw: 0.5, neck: -0.25, puff: 1, tail: 0.3 },
    proud: { neck: -0.32, nod: 0.08, puff: 0.8, tail: 0.15 }, mischievous: { neck: 0.18, tilt: -0.22, jaw: 0.12, curl: 0.4, wag: 0.4 },
    determined: { neck: 0.08, jaw: 0.25, puff: 0.6, lean: 0.06 }, focused: { neck: 0.24, nod: -0.05, puff: 0.05, wag: 0.25, crouch: 0.02 },
    wink: { tilt: 0.24, jaw: 0.2, puff: 0.2 }, content: { nod: 0.1, puff: -0.15, curl: 0.25 },
    sad: { neck: 0.34, nod: 0.24, puff: -0.6, droop: 0.4, tail: -0.35 }, scared: { crouch: 0.08, nod: -0.12, puff: 0.9, jaw: 0.35, droop: 0.6, tail: -0.45 },
    asleep: { loaf: 1, neck: 0.26, nod: 0.14, puff: -0.5, curl: 0.62, droop: 0.3 },
  },
  // Lenguaje de cánido: orejas, cola alta o entre las patas, reverencia de juego.
  lobo: {
    happy: { jaw: 0.4, ear: 0.05, tail: 0.15, wag: 1 }, excited: { jaw: 0.65, lean: 0.22, crouch: 0.05, frontR: 0.25, frontL: 0.25, tail: 0.35, wag: 1.6 },
    curious: { tilt: 0.48, ear: 0.3 }, surprised: { neck: -0.22, jaw: 0.35, ear: 0.4, puff: 0.6, tail: 0.25 },
    proud: { neck: -0.26, ear: 0.2, tail: 0.4, puff: 0.3 }, mischievous: { neck: 0.22, turn: -0.25, tilt: -0.15, ear: -0.2, jaw: 0.2, wag: 0.5 },
    determined: { neck: 0.18, ear: 0.3, jaw: 0.15, lean: 0.08, puff: 0.5, tail: 0.2 }, focused: { neck: 0.3, nod: -0.18, ear: 0.4, crouch: 0.03, tail: -0.05 },
    wink: { tilt: 0.26, jaw: 0.3, wag: 0.6 }, content: { nod: 0.06, droop: 0.2, wag: 0.25 },
    sad: { neck: 0.32, nod: 0.22, ear: -0.4, droop: 0.4, tail: -0.45 }, scared: { crouch: 0.1, neck: 0.12, nod: -0.05, ear: -0.8, droop: 0.3, tail: -0.75, puff: 0.8 },
    asleep: { loaf: 1, neck: 0.28, nod: 0.12, turn: 0.2, curl: 0.62, droop: 0.35 },
  },
  // Panza al suelo: habla con la curva del cuerpo, la cola y la cresta.
  salamandra: {
    happy: { jaw: 0.4, bend: 0.18, tail: 0.12, wag: 0.5, puff: 0.2 }, excited: { jaw: 0.75, lean: -0.16, bend: 0.25, tail: 0.3, wag: 1.1, puff: 0.6 },
    curious: { lean: -0.1, tilt: 0.3, bend: -0.2, tail: 0.1 }, surprised: { jaw: 0.6, lean: -0.24, tail: 0.4, puff: 0.9 },
    proud: { lean: -0.2, neck: -0.12, puff: 0.7, tail: 0.25 }, mischievous: { bend: 0.35, turn: -0.3, curl: 0.3, jaw: 0.15 },
    determined: { lean: 0.03, nod: 0.05, tail: 0.3, puff: 0.5 }, focused: { crouch: 0.02, nod: 0.08, tail: -0.03, wag: -0.1, puff: -0.1 },
    content: { crouch: 0.04, nod: 0.06, curl: 0.2, puff: 0.05 }, sad: { crouch: 0.045, nod: 0.22, puff: -0.6, tail: -0.05, bend: -0.1 },
    scared: { crouch: 0.03, bend: 0.45, turn: 0.35, curl: 0.45, puff: 0.7, jaw: 0.25 }, asleep: { crouch: 0.05, bend: 0.4, curl: 0.55, turn: 0.3, nod: 0.08, puff: -0.4 },
  },
};

export interface PetPose {
  id: string;
  name: string;
  act: Gesture;
  /** Aleteo sostenido, 0–1. */
  flight?: number;
  /** Paso, 0–1. */
  walk?: number;
}
const SIT: Gesture = { lean: -0.5, crouch: 0.07, back: 0.75, foot: -0.25, frontR: -0.48, frontL: -0.48, neck: 0.3, nod: 0.18 };
const LIE: Gesture = { loaf: 1 };

/** Poses propias. La primera siempre es «Libre»: la mascota sigue viva y solo se fotografía. */
export const PET_POSES: Record<SpeciesId, readonly PetPose[]> = {
  dragon: [
    { id: "libre", name: "Libre", act: {} }, { id: "vigia", name: "Vigía", act: { neck: -0.42, nod: 0.28, turn: 0.3, open: 0.25, wing: 0.2, tail: 0.15 } },
    { id: "rugido", name: "Rugido", act: { jaw: 1, neck: -0.2, nod: -0.22, lean: -0.08, open: 1, wing: 0.45, tail: 0.3 } }, { id: "vuelo", name: "Vuelo", act: { hover: 0.42, lean: -0.12, open: 1, frontR: -0.7, frontL: -0.7, paw: 0.5, back: -0.7, tail: 0.1 }, flight: 0.45 },
    { id: "acecho", name: "Acecho", act: { crouch: 0.12, lean: 0.12, frontR: 0.5, frontL: 0.1, neck: 0.1, nod: -0.2, shut: 1, tail: 0.2 } }, { id: "sentado", name: "Sentado", act: { ...SIT, shut: 0.6, curl: 0.4 } },
    { id: "enroscado", name: "Enroscado", act: { ...LIE, shut: 1, curl: 0.62, neck: 0.1, turn: 0.3 } },
  ],
  fenix: [
    { id: "libre", name: "Libre", act: {} }, { id: "percha", name: "En la percha", act: { shut: 1, puff: 0.3, neck: -0.08 } },
    { id: "canto", name: "Canto", act: { jaw: 1, neck: -0.32, nod: -0.35, open: 0.3, wing: -0.15, puff: 0.7, fan: 0.3 } }, { id: "planeo", name: "Planeo", act: { hover: 0.55, lean: 0.35, neck: -0.25, nod: -0.1, open: 1, back: -0.9, foot: -0.6, tail: 0.15 }, flight: 0.12 },
    { id: "despliegue", name: "Despliegue", act: { open: 1, wing: 0.55, fan: 1, tail: 0.55, puff: 0.6, neck: -0.2, hover: 0.12 } }, { id: "acicalado", name: "Acicalado", act: { turn: 1.05, neck: 0.3, nod: 0.3, open: 0.15, jaw: 0.25, puff: 0.5 } },
    { id: "reverencia", name: "Reverencia", act: { lean: 0.42, neck: 0.25, nod: 0.12, open: 0.8, wing: 0.1, fan: 0.6, tail: 0.3 } },
  ],
  kitsune: [
    { id: "libre", name: "Libre", act: {} }, { id: "sentado", name: "Sentado", act: { ...SIT, fan: 0.2, ear: 0.1 } },
    { id: "abanico", name: "Abanico de colas", act: { fan: 0.9, tail: 0.15, neck: -0.2, ear: 0.15 } }, { id: "escucha", name: "Escucha", act: { tilt: 0.5, ear: 0.4, frontR: 0.7, paw: 0.8 } },
    { id: "juego", name: "A jugar", act: { lean: 0.5, crouch: 0.05, frontR: 1.15, frontL: 1.15, neck: -0.42, nod: -0.16, back: 0.1, jaw: 0.5, wag: 1.2, tail: 0.25 } }, { id: "salto", name: "Salto de caza", act: { hover: 0.38, lean: -0.32, frontR: 0.9, frontL: 0.7, back: -0.6, neck: 0.3, nod: 0.2, tail: 0.1, fan: 0.3 } },
    { id: "ovillo", name: "Ovillo", act: { ...LIE, neck: 0.25, turn: 0.35, droop: 0.2, tail: -0.4, curl: 0.5 } },
  ],
  leon: [
    { id: "libre", name: "Libre", act: {} }, { id: "trono", name: "En su trono", act: { ...SIT, neck: 0.18, puff: 0.6, curl: 0.35 } },
    { id: "rugido", name: "Rugido", act: { jaw: 1, neck: -0.22, nod: -0.2, puff: 1, lean: -0.06, tail: 0.3 } }, { id: "zarpa", name: "Zarpa", act: { frontR: 1.15, paw: 0.5, lean: -0.1, neck: 0.12, jaw: 0.4, puff: 0.4 } },
    { id: "sacudida", name: "Sacudida de melena", act: { roll: 0.12, tilt: 0.45, puff: 0.9, shake: 1, tail: 0.15 } }, { id: "caza", name: "De caza", act: { crouch: 0.1, lean: 0.12, frontR: 0.55, frontL: 0.15, back: 0.2, nod: -0.22, puff: -0.2, tail: -0.1 } },
    { id: "siesta", name: "Tumbado al sol", act: { ...LIE, neck: -0.05, puff: -0.1, curl: 0.5 } },
  ],
  lobo: [
    { id: "libre", name: "Libre", act: {} }, { id: "aullido", name: "Aullido", act: { ...SIT, neck: -0.35, nod: -0.6, jaw: 0.6, ear: -0.45, tail: -0.1 } },
    { id: "sentado", name: "Sentado", act: { ...SIT, ear: 0.15 } }, { id: "acecho", name: "Acecho", act: { crouch: 0.14, lean: 0.1, frontR: 0.6, frontL: 0.1, neck: 0.15, nod: -0.25, ear: 0.3, tail: -0.05, puff: 0.5 } },
    { id: "juego", name: "Invita a jugar", act: { lean: 0.52, crouch: 0.06, frontR: 1.15, frontL: 1.15, neck: -0.42, nod: -0.16, back: 0.1, jaw: 0.55, tail: 0.5, wag: 1.4 } }, { id: "carrera", name: "Carrera", act: { hover: 0.14, lean: 0.03, frontR: 0.9, frontL: 0.6, back: -0.75, neck: 0.1, ear: -0.5, jaw: 0.35, tail: 0.1 } },
    { id: "guardia", name: "En guardia", act: { neck: -0.24, ear: 0.3, puff: 0.6, tail: 0.35, frontR: 0.15 } },
  ],
  salamandra: [
    { id: "libre", name: "Libre", act: {} }, { id: "sol", name: "Al sol", act: { crouch: 0.05, nod: 0.06, tail: 0.02 } },
    { id: "erguida", name: "Se asoma", act: { lean: -0.38, frontR: -0.35, frontL: -0.35, neck: 0.12, tail: 0.3 } }, { id: "enroscada", name: "Enroscada", act: { crouch: 0.04, bend: 0.55, turn: 0.4, curl: 0.62 } },
    { id: "nado", name: "Nado", act: { hover: 0.2, bend: -0.35, curl: 0.35, frontR: -0.8, frontL: -0.8, back: -0.7, turn: 0.2 } }, { id: "amenaza", name: "Cresta en alto", act: { lean: -0.16, jaw: 0.9, puff: 1, tail: 0.5, turn: -0.15 } },
  ],
};

/** Expresiones que esta especie sabe representar. La llama (`null`) las hace todas. */
export const feelingsFor = (species: SpeciesId | null) => FEELINGS.filter(([id]) => species === null || EMOTES[species][id] !== undefined);
export const petPose = (species: SpeciesId, id: string | null) => PET_POSES[species].find((pose) => pose.id === id) ?? PET_POSES[species][0];

/* ---------- energía ---------- */

/** Con poca energía: sigue de pie, pero cada una lo muestra a su manera. */
export const TIRED: Record<SpeciesId, Gesture> = {
  dragon: { loaf: 0.75, neck: -0.05, nod: 0.02, shut: 1, curl: 0.45, tilt: 0.1 }, fenix: { shut: 1, puff: 0.45, tilt: 0.2, nod: -0.05, neck: 0.04 },
  kitsune: { ...SIT, fan: 0.15, tilt: 0.14, wag: 0.12 }, leon: { loaf: 0.85, neck: -0.12, puff: 0.1, curl: 0.35, tilt: 0.08 },
  lobo: { ...SIT, tilt: 0.16, wag: 0.12 }, salamandra: { crouch: 0.03, bend: 0.22, curl: 0.35, tilt: 0.1, puff: 0.05 },
};
/** En reposo: lo que se suma a la postura tumbada de su esqueleto. */
export const RESTING: Record<SpeciesId, Gesture> = {
  dragon: { shut: 1, turn: 0.3, tilt: 0.12, curl: 0.15 }, fenix: { shut: 1, puff: 0.8, turn: 0.25, tilt: 0.12, nod: -0.12 }, kitsune: { tail: 0.35, curl: 0.55, turn: 0.15, tilt: 0.12 },
  leon: { puff: 0.15, tilt: 0.12, curl: 0.2, neck: -0.05 }, lobo: { turn: 0.2, tilt: 0.14, curl: 0.25, nod: -0.05 }, salamandra: { bend: 0.5, curl: 0.5, turn: 0.3, tilt: 0.1 },
};

export interface Wake {
  seconds: number;
  /** Cuadros clave [momento 0–1, gesto]. El último vuelve a su postura normal. */
  frames: readonly (readonly [number, Gesture])[];
  /** Por dónde se enciende: [x, y, z, radial]. La luz recorre el cuerpo en ese sentido. */
  flow: readonly [number, number, number, number];
  flight?: number;
}
/** Reactivación propia: la luz vuelve por un sitio distinto y el cuerpo despierta como ese animal. */
export const WAKES: Record<SpeciesId, Wake> = {
  // La cola prende primero, el fuego sube por el lomo y termina en un rugido con las alas abiertas.
  dragon: { seconds: 2.3, flow: [0, 0, 0.55, 0], frames: [[0, { crouch: 0.17, shut: 1, tail: -0.05 }], [0.25, { crouch: 0.1, shut: 1, tail: 0.35 }], [0.5, { neck: 0.3, nod: 0.2, shut: 1, tail: 0.25 }], [0.68, { neck: -0.3, nod: -0.25, jaw: 1, open: 1, wing: 0.55, tail: 0.3 }], [0.85, { neck: -0.2, jaw: 0.8, open: 0.9, wing: 0.3 }], [1, {}]] },
  // Nace del pecho hacia las puntas: se eriza, abre las alas y canta.
  fenix: { seconds: 2.5, flow: [0, 0, 0, 1], flight: 0.5, frames: [[0, { crouch: 0.2, back: 1.2, foot: 1, shut: 1, puff: -0.4, nod: 0.4 }], [0.3, { crouch: 0.12, back: 0.6, shut: 1, puff: 1, nod: 0.2 }], [0.55, { open: 1, wing: 0.7, puff: 0.9, fan: 0.8, neck: -0.25, hover: 0.2 }], [0.78, { open: 1, wing: 0.3, jaw: 0.9, nod: -0.3, fan: 0.9, hover: 0.3 }], [1, {}]] },
  // Las colas se encienden y se abren una detrás de otra antes de que levante la cabeza.
  kitsune: { seconds: 2.2, flow: [0, 0, 0.8, 0], frames: [[0, { crouch: 0.16, tail: -0.6, droop: 0.4 }], [0.35, { crouch: 0.14, tail: 0.1, fan: 0.5, droop: 0.2 }], [0.6, { fan: 1, tail: 0.2, ear: 0.35, neck: -0.15 }], [0.8, { fan: 0.7, wag: 1.4, jaw: 0.4, ear: 0.2, tilt: 0.2 }], [1, {}]] },
  // Se sacude: la melena se enciende desde la cara y ruge.
  leon: { seconds: 2.3, flow: [0, 0, -0.7, 0], frames: [[0, { crouch: 0.15, puff: -0.6 }], [0.28, { neck: 0.25, nod: 0.2, puff: -0.2 }], [0.45, { shake: 1, tilt: 0.4, puff: 0.6 }], [0.58, { shake: 1, tilt: -0.4, puff: 0.9 }], [0.75, { jaw: 1, neck: -0.28, nod: -0.2, puff: 1, tail: 0.3 }], [1, {}]] },
  // Se estira como un cánido, eriza la crin y aúlla.
  lobo: { seconds: 2.5, flow: [0, -0.6, 0, 0], frames: [[0, { crouch: 0.21, droop: 0.3 }], [0.3, { lean: 0.36, crouch: 0.04, frontR: 1, frontL: 1, neck: -0.3, back: -0.3, ear: -0.4 }], [0.5, { puff: 0.7, ear: 0.3 }], [0.7, { neck: -0.4, nod: -0.55, jaw: 0.6, ear: -0.45, puff: 0.6 }], [0.86, { neck: -0.35, nod: -0.5, jaw: 0.5, ear: -0.4 }], [1, {}]] },
  // Se desenrosca: las marcas vuelven de la cola a la cabeza con una ondulación.
  salamandra: { seconds: 2, flow: [0, 0, 0.6, 0], frames: [[0, { bend: 0.55, curl: 0.62, crouch: 0.05, puff: -0.5 }], [0.3, { bend: 0.1, curl: 0.2, puff: 0.1 }], [0.5, { bend: -0.4, curl: -0.4, puff: 0.5 }], [0.7, { bend: 0.3, curl: 0.3, puff: 0.9, tail: 0.3 }], [0.85, { lean: -0.2, jaw: 0.8, puff: 0.8, tail: 0.35 }], [1, {}]] },
};

/** Energía de la reactivación, siempre entre 0 y 100. Al llegar a 100 la criatura ya está ACTIVE. */
export const chargeAt = (t: number) => Math.round(Math.min(1, Math.max(0, t)) * 100);

const ease = (t: number) => t * t * (3 - 2 * t);
/** Gesto de la reactivación en el momento `t` (0–1). */
export function wakeAt(wake: Wake, t: number): Gesture {
  const { frames } = wake, i = Math.max(0, frames.findLastIndex(([at]) => at <= t)), [a, from] = frames[i], [b, to] = frames[Math.min(i + 1, frames.length - 1)];
  const k = b > a ? ease(Math.min(1, (t - a) / (b - a))) : 1, out: Gesture = {};
  for (const key of ACT_KEYS) {
    const value = (from[key] ?? 0) * (1 - k) + (to[key] ?? 0) * k;
    if (value) out[key] = value;
  }
  return out;
}
