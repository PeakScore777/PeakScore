/**
 * Rangos del PvP, calculados SIEMPRE a partir del rating que guarda la base
 * (el_pvp_jugadores.rating). El cliente nunca manda su rango: solo lo muestra.
 */
export type Liga = "Bronce" | "Plata" | "Oro" | "Platino" | "Diamante";
export type Rango = { liga: Liga; division: 1 | 2 | 3 | null; nombre: string; desde: number; hasta: number | null; progreso: number; color: string; siguiente: string | null };

const LIGAS: { liga: Liga; desde: number; color: string }[] = [
  { liga: "Bronce", desde: 0, color: "#c47a3b" },
  { liga: "Plata", desde: 800, color: "#b9c6d4" },
  { liga: "Oro", desde: 1200, color: "#ffc82e" },
  { liga: "Platino", desde: 1600, color: "#5fe0d0" },
  { liga: "Diamante", desde: 2000, color: "#b36bff" },
];

export function rangoDe(ratingEntrada: number): Rango {
  const rating = Number.isFinite(ratingEntrada) ? Math.max(0, Math.round(ratingEntrada)) : 1000;
  let i = 0;
  for (let k = 0; k < LIGAS.length; k++) if (rating >= LIGAS[k].desde) i = k;
  const L = LIGAS[i];
  const tope = LIGAS[i + 1]?.desde ?? null;
  if (tope === null) {
    return { liga: L.liga, division: null, nombre: L.liga, desde: L.desde, hasta: null, progreso: 1, color: L.color, siguiente: null };
  }
  const ancho = (tope - L.desde) / 3;
  // La división I es la más alta: se empieza en III y se sube.
  const idx = Math.min(2, Math.floor((rating - L.desde) / ancho));
  const division = (3 - idx) as 1 | 2 | 3;
  const desde = Math.round(L.desde + idx * ancho);
  const hasta = idx === 2 ? tope : Math.round(L.desde + (idx + 1) * ancho);
  const romano = division === 1 ? "I" : division === 2 ? "II" : "III";
  const sigDiv = division === 1 ? LIGAS[i + 1].liga : `${L.liga} ${division === 2 ? "I" : "II"}`;
  return { liga: L.liga, division, nombre: `${L.liga} ${romano}`, desde, hasta, progreso: Math.min(1, Math.max(0, (rating - desde) / Math.max(1, hasta - desde))), color: L.color, siguiente: sigDiv };
}

export const MODOS = [
  { modo: 1, nombre: "1v1", titulo: "Duelo individual", jugadores: 2, color: "#3fa7ff" },
  { modo: 2, nombre: "2v2", titulo: "Duelo en parejas", jugadores: 4, color: "#38d884" },
  { modo: 3, nombre: "3v3", titulo: "Equipos pequeños", jugadores: 6, color: "#ffb21e" },
  { modo: 4, nombre: "4v4", titulo: "Guerra de equipos", jugadores: 8, color: "#ff4d4d" },
  { modo: 5, nombre: "5v5", titulo: "Batalla completa", jugadores: 10, color: "#b36bff" },
] as const;
