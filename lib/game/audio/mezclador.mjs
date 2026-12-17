// @ts-check
/**
 * Mezclador: un volumen por canal (música, efectos, ambiente, voces e
 * interfaz), guardado en los ajustes del jugador.
 */
export const CANALES = ["musica", "efectos", "ambiente", "voces", "interfaz"];
/** @typedef {{ musica: number; efectos: number; ambiente: number; voces: number; interfaz: number }} Mezcla */

/** @returns {Mezcla} */
export function defaultMix() {
  return { musica: 0.7, efectos: 0.9, ambiente: 0.6, voces: 1, interfaz: 0.7 };
}

/** @param {any} raw @returns {Mezcla} */
export function sanitizeMix(raw) {
  const d = defaultMix();
  if (!raw || typeof raw !== "object") return d;
  for (const k of CANALES) {
    const v = raw[k];
    if (typeof v === "number" && Number.isFinite(v)) /** @type {any} */ (d)[k] = Math.max(0, Math.min(1, Math.round(v * 20) / 20));
  }
  return d;
}
