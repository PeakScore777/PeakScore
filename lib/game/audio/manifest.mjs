// @ts-check
/**
 * Manifiesto de audio de El Dorado: música, ambientes y voces.
 *
 * Ningún archivo de música de El Dorado está todavía en el repositorio. Las
 * pistas de abajo son las que el equipo tiene en su computador (nombres de
 * referencia, algunos incompletos). Están como "pendiente": el motor de
 * música no intenta cargarlas hasta que alguien suba el archivo a
 * `public/audio/el-dorado/musica/`, ponga su nombre en `archivo`, verifique
 * la licencia y cambie el estado a "disponible".
 *
 * Las voces se graban por fuera (por ejemplo con ElevenLabs) y se suben como
 * archivos; nunca se generan en vivo. Cada línea de diálogo puede tener una
 * voz con su id estable (ver lib/game/npc/dialogos.mjs). Si falta el archivo,
 * el diálogo escrito funciona igual.
 */

/** @typedef {"pendiente" | "disponible"} Estado */
/** @typedef {{ id: string; referencia: string; uso: string[]; estado: Estado; archivo: string | null; licencia: string | null; bucle: boolean }} Pista */
/** @typedef {{ id: string; nombre: string; interpretacion: string; idioma: string; estado: Estado; lineas: Record<string, string> }} Voz */

/** @type {Pista[]} */
export const MUSICA = [
  { id: "menu", referencia: "El-dorado-menu - Loading Screen", uso: ["menu", "carga"], estado: "pendiente", archivo: null, licencia: null, bucle: true },
  { id: "aldea-dia", referencia: "El-dorado-village - Palm Tree", uso: ["aldea"], estado: "pendiente", archivo: null, licencia: null, bucle: true },
  { id: "aldea-noche", referencia: "El-dorado-noche-village", uso: ["aldea-noche"], estado: "pendiente", archivo: null, licencia: null, bucle: true },
  { id: "aventura", referencia: "El-dorado-aventure", uso: ["exploracion"], estado: "pendiente", archivo: null, licencia: null, bucle: true },
  { id: "cementerio", referencia: "El-dorado-cementerio-village", uso: ["cementerio"], estado: "pendiente", archivo: null, licencia: null, bucle: true },
  { id: "cementerio-vampiro", referencia: "El-dorado-cementerio-vampiro", uso: ["cementerio-noche"], estado: "pendiente", archivo: null, licencia: null, bucle: true },
  { id: "batalla", referencia: "El-dorado-Battlefield", uso: ["combate"], estado: "pendiente", archivo: null, licencia: null, bucle: true },
  { id: "jefe", referencia: "El-dorado-The-Black-Iron-Warden", uso: ["jefe"], estado: "pendiente", archivo: null, licencia: null, bucle: true },
  { id: "jefe-final", referencia: "El-dorado-Final-Battle-at-the-Demon-Castle", uso: ["jefe-final", "inframundo-jefe"], estado: "pendiente", archivo: null, licencia: null, bucle: true },
  { id: "victoria", referencia: "El-dorado-Little-Victory-Feast", uso: ["victoria"], estado: "pendiente", archivo: null, licencia: null, bucle: false },
  { id: "subir-nivel", referencia: "El-dorado-levelup", uso: ["nivel"], estado: "pendiente", archivo: null, licencia: null, bucle: false },
  { id: "derrota", referencia: "El-dorado-gameover", uso: ["derrota"], estado: "pendiente", archivo: null, licencia: null, bucle: false },
  { id: "avatar-ventana", referencia: "Avatar - Opening the Window for Some", uso: ["sin-asignar"], estado: "pendiente", archivo: null, licencia: null, bucle: true },
];

/**
 * Qué pista suena en cada situación. Una sola fuente: el motor de música
 * pide `trackFor(contexto)` y solo suena si la pista está disponible.
 * Lo que aún no tiene pista propia (Inframundo exploración, forja, cripta)
 * queda sin música hasta que se consiga.
 * @type {Record<string, string | null>}
 */
export const MUSICA_POR_CONTEXTO = {
  menu: "menu",
  aldea: "aldea-dia",
  "aldea-noche": "aldea-noche",
  exploracion: "aventura",
  cementerio: "cementerio",
  "cementerio-noche": "cementerio-vampiro",
  combate: "batalla",
  jefe: "jefe",
  "inframundo": null,
  "inframundo-jefe": "jefe-final",
  victoria: "victoria",
  nivel: "subir-nivel",
  derrota: "derrota",
};

/** Ambientes que el juego ya pinta y que esperan sonido. */
export const AMBIENTES = ["selva", "cementerio", "inframundo", "forja", "cripta", "fortaleza", "lluvia", "tormenta", "viento", "fuego", "agua", "fauna", "insectos"].map((id) => ({ id, estado: /** @type {Estado} */ ("pendiente"), archivo: null }));

/** @type {Voz[]} */
export const VOCES = [
  { id: "vulkan", nombre: "Vulkan el Herrero", interpretacion: "Grave, segura y contundente; herrero experimentado.", idioma: "es-CO", estado: "pendiente", lineas: {} },
  { id: "zarkhul", nombre: "Zarkhul, Rey del Abismo", interpretacion: "Demoníaca, profunda y dominante.", idioma: "es-CO", estado: "pendiente", lineas: {} },
  { id: "nigromante", nombre: "Malakar el Nigromante", interpretacion: "Oscura y misteriosa, susurrada.", idioma: "es-CO", estado: "pendiente", lineas: {} },
  { id: "caronte", nombre: "Caronte", interpretacion: "Lenta, cansada, antigua.", idioma: "es-CO", estado: "pendiente", lineas: {} },
  { id: "sabio", nombre: "El Sabio", interpretacion: "Cálida y pausada, de abuelo maestro.", idioma: "es-CO", estado: "pendiente", lineas: {} },
  { id: "bruja", nombre: "Lady Moira", interpretacion: "Inglés británico, teatral y divertida.", idioma: "en-GB", estado: "pendiente", lineas: {} },
];

/** Pista disponible para un contexto, o null. @param {string} contexto */
export function trackFor(contexto) {
  const id = MUSICA_POR_CONTEXTO[contexto];
  const t = id ? MUSICA.find((m) => m.id === id) : null;
  return t && t.estado === "disponible" && t.archivo ? t : null;
}

/** Archivo de voz de una línea, o null si no hay (el texto sigue funcionando). @param {string} npc @param {string} lineaId */
export function voiceFor(npc, lineaId) {
  const v = VOCES.find((x) => x.id === npc);
  if (!v || v.estado !== "disponible") return null;
  return v.lineas[lineaId] ?? null;
}

/** Recursos que faltan conseguir, para el informe. */
export function pendingAudio() {
  return {
    musica: MUSICA.filter((m) => m.estado === "pendiente").map((m) => m.referencia),
    ambientes: AMBIENTES.filter((a) => a.estado === "pendiente").map((a) => a.id),
    voces: VOCES.filter((v) => v.estado === "pendiente").map((v) => v.nombre),
  };
}

/** Valida el manifiesto: lo disponible debe tener archivo y licencia. */
export function validateAudio() {
  /** @type {string[]} */
  const errs = [];
  for (const m of MUSICA) if (m.estado === "disponible" && (!m.archivo || !m.licencia)) errs.push(`Música ${m.id}: disponible sin archivo o licencia`);
  for (const [ctx, id] of Object.entries(MUSICA_POR_CONTEXTO)) if (id && !MUSICA.some((m) => m.id === id)) errs.push(`Contexto ${ctx}: pista inexistente ${id}`);
  return errs;
}
