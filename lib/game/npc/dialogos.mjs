// @ts-check
/**
 * Diálogos que dependen de la memoria del NPC y de lo que pasó en el mundo.
 *
 * Se agregan aquí sin tocar el motor: cada línea tiene un id estable (para
 * asociarle una voz grabada después), el NPC, las condiciones y el texto.
 * Van en orden de prioridad por NPC: gana la primera que se cumple. Si
 * ninguna se cumple, el NPC usa sus saludos de siempre (lib/game/world/npcs.ts),
 * que se conservan intactos.
 *
 * Condiciones disponibles (todas opcionales):
 * - primeraVez: true/false
 * - relacion: "desconfia" | "neutral" | "amable" | "aprecia"
 * - recuerdo: tipo de recuerdo (ayudo, mision, forjo…)
 * - evento: id de un acontecimiento del mundo (se entera por rumor)
 * - flag / sinFlag: una bandera de la partida
 * - noche: true/false
 * - ausencia: ms desde la última visita
 */

/** @typedef {{ primeraVez?: boolean; relacion?: string; recuerdo?: string; evento?: string; flag?: string; sinFlag?: string; noche?: boolean; ausencia?: number }} Cond */
/** @typedef {{ id: string; npc: string; si?: Cond; texto: string; voz?: string }} Linea */

const DIA = 86_400_000;

/** @type {Linea[]} */
export const LINEAS = [
  // ---- Sabio
  { id: "sabio.jefe-jaguar", npc: "sabio", si: { evento: "jefe-templo", sinFlag: "sabio-hablo-templo" }, texto: "Dicen en la aldea que liberaste al Guerrero Jaguar. Lo sentí: la niebla retrocedió un paso.", voz: "/audio/el-dorado/dialogos/sabio/Dicen en la aldea que liberaste-El sabio.mp3" },
  { id: "sabio.ausente", npc: "sabio", si: { ausencia: 2 * DIA }, texto: "Volviste. Unos días lejos le sientan bien a la memoria: veamos qué recuerdas todavía.", voz: "/audio/el-dorado/dialogos/sabio/Unos días lejos le sientan bien a la memoria-El sabio.mp3" },
  { id: "sabio.aprecia", npc: "sabio", si: { relacion: "aprecia" }, texto: "Mi mejor aprendiz. ¿Qué te trae a la fogata?", voz: "/audio/el-dorado/dialogos/sabio/Mi mejor aprendiz que te trae-El sabio.mp3" },

  // ---- Vulkan
  { id: "vulkan.primera", npc: "vulkan", si: { primeraVez: true }, texto: "Muuuh. Un aprendiz de arriba. ¿Vienes a mirar metal o a sacar a Vorgrim de MI forja?" },
  { id: "vulkan.forja-liberada", npc: "vulkan", si: { evento: "inf-forja" }, texto: "¡Mi yunque mayor vuelve a sonar! No olvido quién sacó a Vorgrim de aquí. Para ti, el mejor metal." },
  { id: "vulkan.forjo", npc: "vulkan", si: { recuerdo: "forjo" }, texto: "¿Cómo va esa hoja que templamos? Si la cuidas, ella te cuida." },
  { id: "vulkan.regreso", npc: "vulkan", si: { primeraVez: false }, texto: "Otra vez por aquí. Trae materiales y hablamos." },

  // ---- Gaspar (forja de campaña en la selva)
  { id: "gaspar.primera", npc: "gaspar", si: { primeraVez: true }, texto: "Un caballero sin armadura es solo un señor con prisa. Si me traes materiales, te forjo algo decente." },
  { id: "gaspar.forjo", npc: "gaspar", si: { recuerdo: "forjo" }, texto: "¡Ese equipo te queda bien! Lo hice con mis propias manos… y con tus huesos de calavera." },
  { id: "gaspar.mision", npc: "gaspar", si: { recuerdo: "mision" }, texto: "Hombro con hombro, aprendiz. Desde aquella misión te debo una." },

  // ---- Caronte
  { id: "caronte.zarkhul", npc: "caronte", si: { evento: "inf-zarkhul" }, texto: "El trono está vacío. Los barqueros cantan tu nombre en la orilla. Pocos cruzan; ninguno había vuelto así." },
  { id: "caronte.cerbero", npc: "caronte", si: { evento: "inf-cerbero" }, texto: "Las almas murmuran que Cerbero cayó. El puente al trono ya no te espera levantado." },

  // ---- Yuma
  { id: "yuma.mision", npc: "yuma", si: { flag: "yuma-pagado" }, texto: "¡Cazador! La manada está tranquila desde que nos ayudaste.", voz: "/audio/el-dorado/dialogos/yuma/La manada está tranquila-Yuma.mp3" },
  { id: "yuma.ayudo", npc: "yuma", si: { recuerdo: "ayudo" }, texto: "Te vi pelear por el camino. Así se hace.", voz: "/audio/el-dorado/dialogos/yuma/Te vi pelear-Yuma.mp3" },

  // ---- Valquiria y Thorgar
  { id: "valkiria.ayudo", npc: "valkiria", si: { recuerdo: "ayudo" }, texto: "¡Compañero de armas! Peleamos juntos contra esa bestia. No lo olvido." },
  { id: "thorgar.ayudo", npc: "thorgar", si: { recuerdo: "ayudo" }, texto: "¡JA! ¡El pequeñín que pelea al lado de Thorgar! ¡Brindemos con lava!" },

  // ---- Doña Pacha
  { id: "posadera.noche", npc: "posadera", si: { noche: true }, texto: "¡A estas horas, mijo! Pase, que afuera la niebla muerde. Tengo cama caliente." },
  { id: "posadera.aprecia", npc: "posadera", si: { relacion: "aprecia" }, texto: "¡Mi cliente favorito! Siéntese, que ya le sirvo." },

  // ---- Cualquier NPC con el que rompiste un trato
  { id: "generico.desconfia", npc: "*", si: { relacion: "desconfia" }, texto: "No he olvidado lo que pasó. Seamos breves." },
];

/** Líneas de un NPC, incluidas las genéricas al final. @param {string} npc */
export function linesFor(npc) {
  return [...LINEAS.filter((l) => l.npc === npc), ...LINEAS.filter((l) => l.npc === "*").map((l) => ({ ...l, npc }))];
}
