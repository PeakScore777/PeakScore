import type { Vista } from "./vista";

/**
 * Comparte la instancia viva del motor del mapa entre la vista mundial y el constructor.
 * Así se reutilizan workers, chunks, sprites y caché: el editor no crea un segundo mundo.
 */
let actual: Vista | null = null;
const listeners = new Set<(vista: Vista | null) => void>();

export function vistaCompartidaActual(): Vista | null {
  return actual;
}

export function publicarVistaCompartida(vista: Vista): void {
  if (actual === vista) return;
  actual = vista;
  for (const listener of listeners) listener(actual);
}

export function retirarVistaCompartida(vista: Vista): void {
  if (actual !== vista) return;
  actual = null;
  for (const listener of listeners) listener(null);
}

export function suscribirVistaCompartida(listener: (vista: Vista | null) => void): () => void {
  listeners.add(listener);
  listener(actual);
  return () => listeners.delete(listener);
}
