import { ZONA_POR_ID } from "./zonas";
import { plazasDe } from "./rutas";
import { hashStr } from "./ruido";

/**
 * Dónde dibujar la fortaleza de un clan. Los clanes nuevos ya nacen en una plaza
 * fija de su región (la elige el servidor); los más antiguos, que se guardaron con
 * coordenadas del mapa viejo, se reubican en una plaza de su región según su id.
 */
export function plazaDeClan(id: string, region: string, x: number, y: number): { x: number; y: number } {
  const z = ZONA_POR_ID.get(region);
  if (!z) return { x: 5000, y: 5000 };
  if (Math.hypot(x - z.x, y - z.y) <= z.r * 1.2 && x >= 0 && y >= 0) return { x, y };
  const p = plazasDe(region);
  if (!p.length) return { x: z.x, y: z.y };
  return p[hashStr(id) % p.length];
}

/** Elige la primera plaza libre de la región, empezando por una que depende del nombre (reparte los clanes). */
export function elegirPlaza(region: string, ocupadas: { x: number; y: number }[], semilla: string): { x: number; y: number } | null {
  const p = plazasDe(region);
  if (!p.length) return null;
  const ini = hashStr(semilla) % p.length;
  for (let k = 0; k < p.length; k++) {
    const c = p[(ini + k) % p.length];
    if (!ocupadas.some((o) => Math.hypot(o.x - c.x, o.y - c.y) < 40)) return { x: c.x, y: c.y };
  }
  return null;
}
