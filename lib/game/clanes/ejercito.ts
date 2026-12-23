/**
 * Ejército del clan. Catálogo ÚNICO (precios en PeakCoins, estadísticas y tiempos): lo valida el servidor y el
 * navegador solo lo muestra. Ninguna cifra que mande el cliente cuenta.
 */
export type IdUnidad = "espadachin" | "lancero" | "arquero" | "caballeria" | "caballero_pesado" | "guardia_real";

export type Unidad = {
  id: IdUnidad;
  nombre: string;
  rol: string;
  /** PeakCoins por soldado. */
  costo: number;
  dano: number;
  salud: number;
  /** Casillas por segundo relativas (1 = soldado de a pie). */
  velocidad: number;
  /** Segundos de entrenamiento por soldado (se entrenan todos a la vez). */
  entrenamiento: number;
  /** Nivel mínimo del cuartel para reclutarla. */
  cuartel: number;
  /** Cómo se dibuja (sprites existentes de El Dorado, con su equipamiento y paleta propios). */
  sprite: { base: "hero" | "guard" | "villager" | "blacksmith"; montado?: boolean; filtro: string; arma: "espada" | "lanza" | "arco" | "espada_pesada" | "alabarda" };
};

export const UNIDADES: Unidad[] = [
  { id: "espadachin", nombre: "Espadachín", rol: "Económico y versátil", costo: 120, dano: 12, salud: 90, velocidad: 1, entrenamiento: 60, cuartel: 1, sprite: { base: "hero", filtro: "none", arma: "espada" } },
  { id: "lancero", nombre: "Lancero", rol: "Buena defensa contra caballería", costo: 220, dano: 14, salud: 140, velocidad: 0.9, entrenamiento: 90, cuartel: 3, sprite: { base: "guard", filtro: "none", arma: "lanza" } },
  { id: "arquero", nombre: "Arquero", rol: "Daño a distancia", costo: 260, dano: 18, salud: 70, velocidad: 1, entrenamiento: 100, cuartel: 4, sprite: { base: "villager", filtro: "hue-rotate(70deg) saturate(1.2)", arma: "arco" } },
  { id: "caballeria", nombre: "Caballería", rol: "Rápida y cara", costo: 520, dano: 24, salud: 160, velocidad: 1.8, entrenamiento: 180, cuartel: 8, sprite: { base: "hero", montado: true, filtro: "hue-rotate(200deg) saturate(1.1)", arma: "lanza" } },
  { id: "caballero_pesado", nombre: "Caballero pesado", rol: "Muy resistente", costo: 900, dano: 30, salud: 320, velocidad: 0.7, entrenamiento: 300, cuartel: 14, sprite: { base: "guard", filtro: "grayscale(0.6) brightness(0.82) contrast(1.25)", arma: "espada_pesada" } },
  { id: "guardia_real", nombre: "Guardia real", rol: "Élite especializada", costo: 1800, dano: 42, salud: 480, velocidad: 1, entrenamiento: 480, cuartel: 22, sprite: { base: "blacksmith", filtro: "sepia(0.6) saturate(2.2) hue-rotate(-10deg) brightness(1.1)", arma: "alabarda" } },
];

export const UNIDAD_POR_ID = new Map<string, Unidad>(UNIDADES.map((u) => [u.id, u]));

export const DESTINOS = ["disponible", "defensa", "patrulla", "exploracion"] as const;
export type Destino = (typeof DESTINOS)[number];
export const DESTINO_NOMBRE: Record<Destino, string> = { disponible: "Disponible para guerras", defensa: "Defensa del reino", patrulla: "Patrullas", exploracion: "Exploración" };

/** Máximo de soldados por reclutamiento (para no cobrar por error una cifra enorme). */
export const MAX_POR_COMPRA = 20;

/** Capacidad total del ejército según el nivel del cuartel (1–40). */
export const capacidadEjercito = (nivelCuartel: number) => 8 + 4 * Math.max(0, Math.min(40, Math.floor(nivelCuartel)));

/** Unidades que ya puede reclutar un cuartel de ese nivel. */
export const desbloqueadas = (nivelCuartel: number) => UNIDADES.filter((u) => u.cuartel <= nivelCuartel);

/** Mejora del entrenamiento: cada 5 niveles de cuartel baja un 6 % el tiempo (máximo 40 %). */
export const segundosEntrenamiento = (u: Unidad, nivelCuartel: number) => Math.max(5, Math.round(u.entrenamiento * (1 - Math.min(0.4, Math.floor(nivelCuartel / 5) * 0.06))));
