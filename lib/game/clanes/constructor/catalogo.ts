import datos from "./catalogo.json";

/**
 * Catálogo del constructor de reinos. Cada pieza sale de un PNG real (CastleKingdom o la aldea medieval CC0):
 * dimensiones medidas, huella en celdas de 16 px y coste en honor. `scripts/constructor/generar-catalogo.py` lo regenera.
 */
export type Categoria = "fortificaciones" | "torres" | "edificios" | "decoracion";
export const CATEGORIAS: { id: Categoria; nombre: string }[] = [
  { id: "fortificaciones", nombre: "Fortificaciones" },
  { id: "torres", nombre: "Torres" },
  { id: "edificios", nombre: "Edificios" },
  { id: "decoracion", nombre: "Decoración" },
];
/** autotile: se conecta sola con las vecinas · lineal: tramo que se repite en línea · pieza: sprite único con huella propia. */
export type TipoPieza = "autotile" | "lineal" | "pieza";

export type Pieza = {
  id: string;
  nombre: string;
  categoria: Categoria;
  estilo: string;
  sprite: string;
  tipo: TipoPieza;
  pxW: number; pxH: number;
  frameW: number; frameH: number; frames: number;
  /** Celdas de 16 px que ocupa en el suelo [ancho, alto]; la silueta puede sobresalir hacia arriba. */
  huella: [number, number];
  honor: number;
  stats: Record<string, number>;
  nota: string;
  fuente: string;
};

export const CELDA = 16;
export const CATALOGO = datos as Pieza[];
export const PIEZA_POR_ID = new Map(CATALOGO.map((p) => [p.id, p]));

/** Huella tras girar 90° `rot` veces (0..3). */
export const huellaGirada = (p: Pieza, rot: number): [number, number] => (rot % 2 === 0 ? [p.huella[0], p.huella[1]] : [p.huella[1], p.huella[0]]);

/**
 * Piezas pedidas que NO se pueden ofrecer todavía porque el pack no trae arte exterior para ellas.
 * No se sustituyen por otra imagen: se muestran como "sin arte" hasta que haya recurso.
 */
export const SIN_ARTE: { pieza: string; motivo: string }[] = [
  { pieza: "Muralla de madera reforzada y ornamentada", motivo: "Solo hay una empalizada de madera (tramo, poste y portón)." },
  { pieza: "Muralla reforzada e imperial", motivo: "Solo hay dos estilos de piedra (clara y oscura) y sus versiones agrietada/rota." },
  { pieza: "Torres de madera y torres de arqueros", motivo: "Todas las torres del pack son de piedra." },
  { pieza: "Cuartel, biblioteca, almacén, salón del trono, palacio y edificio administrativo", motivo: "El pack trae sus interiores, no fachadas exteriores." },
  { pieza: "Fosos con esquinas y entradas", motivo: "La hoja del foso existe, pero el constructor del foso es de la Etapa 2." },
  { pieza: "Árboles ornamentales, caminos y escaleras", motivo: "Caminos y escaleras tienen arte (Etapa 2); no hay árbol ornamental propio del castillo." },
];
