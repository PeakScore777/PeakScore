/**
 * Materia principal de cada NPC de El Dorado.
 * Los valores coinciden con el primer segmento curricular:
 * matematicas, lectura, sociales, ciencias e ingles.
 * El Sabio conserva su función de diagnóstico general de las cinco pruebas.
 */
/** @type {Readonly<Record<string, string>>} */
export const NPC_SABER11_MATERIAS = Object.freeze({
  sabio: "general",
  cacique: "sociales",
  rosa: "ciencias",
  yuma: "ciencias",
  chia: "matematicas",
  iraca: "ciencias",
  tomas: "ciencias",
  efrain: "ciencias",
  guardiana: "ciencias",
  luz: "ciencias",
  bruja: "ingles",
  ramiro: "ciencias",
  posadera: "matematicas",
  tadeo: "matematicas",
  kale: "sociales",
  gaspar: "sociales",
  sepulturero: "lectura",
  sargento: "ciencias",
  nayra: "ciencias",
  brakko: "matematicas",
  caronte: "lectura",
  mefisto: "matematicas",
  alma: "ciencias",
  valkiria: "ciencias",
  aldric: "sociales",
  kira: "lectura",
  thorgar: "ciencias",
  vulkan: "ciencias",
});

/** @param {string} npc */
export function materiaDeNpc(npc) {
  const materia = NPC_SABER11_MATERIAS[npc];
  return materia && materia !== "general" ? materia : null;
}

/**
 * Un reto experto solo puede aparecer ante el NPC asignado y si su competencia
 * pertenece a la misma prueba Saber 11 que enseña ese personaje.
 * @param {{npc?: string[], competencia?: string} | null | undefined} reto
 * @param {string} npc
 */
export function retoNpcEsDeMateria(reto, npc) {
  const materia = materiaDeNpc(npc);
  return Boolean(
    materia &&
    Array.isArray(reto?.npc) &&
    reto.npc.includes(npc) &&
    typeof reto.competencia === "string" &&
    reto.competencia.startsWith(`${materia}.`)
  );
}
