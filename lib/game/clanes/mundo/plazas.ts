import { ZONA_POR_ID } from "./zonas";
import { plazasDe } from "./rutas";
import { hashStr } from "./ruido";
import { manchaBase, tocaTerritorio, dentroPoly, type Circulo } from "./territorio";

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

/** Reserva de una fortaleza nueva: su territorio base al máximo nivel (nivel 40) más un margen de respiro. */
const reservaDe = (x: number, y: number) => manchaBase(x, y, 40).map(([px, py]) => [x + (px - x) * 1.14, y + (py - y) * 1.14] as [number, number]);

/** ¿Se puede fundar una fortaleza aquí? Nunca sobre propiedades existentes (base ni parcelas compradas). Devuelve el motivo si no. */
export function plazaLibre(c: { x: number; y: number }, ocupadas: { x: number; y: number }[], ajenos: Circulo[]): { ok: true } | { ok: false; motivo: string } {
  if (ocupadas.some((o) => Math.hypot(o.x - c.x, o.y - c.y) < 40)) return { ok: false, motivo: "Plaza ocupada por otra fortaleza." };
  if (ajenos.some((t) => t.poly && dentroPoly(t.poly, c.x, c.y))) return { ok: false, motivo: "La plaza está dentro de una propiedad." };
  const reserva = reservaDe(c.x, c.y);
  if (ajenos.some((t) => tocaTerritorio(reserva, t))) return { ok: false, motivo: "El espacio de la fortaleza toca propiedades existentes." };
  return { ok: true };
}

/**
 * Elige la primera plaza libre de la región, empezando por una que depende del nombre (reparte los clanes).
 * `ajenos` son los territorios reales de todos los clanes (base + parcelas compradas).
 */
export function elegirPlaza(region: string, ocupadas: { x: number; y: number }[], semilla: string, ajenos: Circulo[] = []): { x: number; y: number } | null {
  const p = plazasDe(region);
  if (!p.length) return null;
  const ini = hashStr(semilla) % p.length;
  for (let k = 0; k < p.length; k++) {
    const c = p[(ini + k) % p.length];
    if (plazaLibre(c, ocupadas, ajenos).ok) return { x: c.x, y: c.y };
  }
  return null;
}
