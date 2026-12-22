/**
 * Las 24 zonas del mundo de los clanes: un mapa de 10 km x 10 km (coordenadas
 * en metros, y hacia el sur). Los ids son los que guarda la base de datos en
 * `el_clanes.region` y `el_exploracion.region` (solo letras minúsculas y guiones).
 */

export const MUNDO = 10000;

export type RGB = [number, number, number];
export type Flora = "roble" | "pino" | "selva" | "palma" | "acacia" | "otono" | "muerto" | "frailejon" | "cactus" | "mixto" | "manglar" | "cerezo" | "ninguna";

export type Zona = {
  id: string;
  nombre: string;
  x: number;
  y: number;
  r: number;
  /** Frase para la ficha de la región. */
  resumen: string;
  /** Colores del suelo: base, alto/roca y sombra. */
  col: { a: string; b: string; c: string };
  /** Relieve (0 llano, 1 montaña). */
  alt: number;
  /** Densidad de árboles (0..1). */
  arbol: number;
  flora: Flora;
  /** Campos de cultivo alrededor del poblado (0..1). */
  campos?: number;
  /** Cantidad de plazas para clanes. */
  plazas: number;
  /** Donde está el poblado de la región, si no es el centro (lagos, cráteres, cimas). */
  poblado?: [number, number];
};

export const centroDe = (z: Zona): [number, number] => z.poblado ?? [z.x, z.y];

export const ZONAS: Zona[] = [
  { id: "aldea", nombre: "Aldea Guatavita", x: 5200, y: 5000, r: 760, resumen: "El corazón del mundo: casas de colores, plaza y campos.", col: { a: "#7fc04a", b: "#a9cc66", c: "#4f8f35" }, alt: 0.04, arbol: 0.16, flora: "roble", campos: 0.9, plazas: 18 },
  { id: "pradera", nombre: "Pradera del Colibrí", x: 3800, y: 4300, r: 800, resumen: "Colinas suaves de pasto, flores y ganado.", col: { a: "#8fc653", b: "#b8d762", c: "#5a9a3a" }, alt: 0.08, arbol: 0.12, flora: "roble", campos: 0.6, plazas: 18 },
  { id: "valle-flores", nombre: "Valle de las Flores", x: 4700, y: 3600, r: 620, resumen: "Un valle cubierto de flores y cerezos.", col: { a: "#86c36a", b: "#c0d97b", c: "#4e9a56" }, alt: 0.05, arbol: 0.14, flora: "cerezo", plazas: 14 },
  { id: "laguna", nombre: "Laguna de Iraca", x: 3900, y: 5800, r: 780, resumen: "Un gran lago rodeado de juncos y muelles.", col: { a: "#7dbd55", b: "#a8cf6c", c: "#4c8f43" }, alt: 0.03, arbol: 0.2, flora: "roble", plazas: 16, poblado: [3935, 5402] },
  { id: "rio", nombre: "Río Funza", x: 6300, y: 3900, r: 560, resumen: "El río principal serpentea entre puentes y sauces.", col: { a: "#78bb52", b: "#a6cc6a", c: "#488c3c" }, alt: 0.04, arbol: 0.22, flora: "roble", plazas: 12 },
  { id: "bosque", nombre: "Bosque de la Niebla", x: 2900, y: 1900, r: 920, resumen: "Un bosque denso donde la niebla no se va nunca.", col: { a: "#3f8a3c", b: "#62a046", c: "#1f5a2b" }, alt: 0.14, arbol: 0.85, flora: "mixto", plazas: 18 },
  { id: "cementerio", nombre: "Cementerio Olvidado", x: 1800, y: 3100, r: 650, resumen: "Lápidas viejas, árboles secos y bruma.", col: { a: "#62805a", b: "#86a074", c: "#3b5240" }, alt: 0.06, arbol: 0.3, flora: "muerto", plazas: 12 },
  { id: "manglar", nombre: "Manglar de la Ciénaga", x: 1300, y: 4600, r: 700, resumen: "Aguas poco profundas y raíces de manglar.", col: { a: "#5c9156", b: "#7fa36a", c: "#2e5f48" }, alt: 0.0, arbol: 0.45, flora: "manglar", plazas: 12, poblado: [1377, 4578] },
  { id: "cueva", nombre: "Cueva de los Huesos", x: 2700, y: 4300, r: 600, resumen: "Roca gris, grietas y una boca de cueva.", col: { a: "#7d8f68", b: "#a3a595", c: "#4c5646" }, alt: 0.34, arbol: 0.22, flora: "pino", plazas: 12 },
  { id: "templo", nombre: "Templo del Jaguar", x: 2300, y: 6000, r: 760, resumen: "Selva espesa con un templo escalonado.", col: { a: "#2f8b4a", b: "#4fa85c", c: "#155830" }, alt: 0.1, arbol: 0.9, flora: "selva", plazas: 16 },
  { id: "torre", nombre: "Torre del Astrónomo", x: 4000, y: 2900, r: 600, resumen: "Una colina con una torre para mirar las estrellas.", col: { a: "#86ad62", b: "#b1b690", c: "#55744a" }, alt: 0.3, arbol: 0.3, flora: "pino", plazas: 12 },
  { id: "nevado", nombre: "Nevado del Cóndor", x: 5000, y: 1800, r: 920, resumen: "Picos nevados y pinos cargados de hielo.", col: { a: "#86ad6c", b: "#8d95a6", c: "#587a5e" }, alt: 1, arbol: 0.4, flora: "pino", plazas: 14, poblado: [4401, 1765] },
  { id: "cascada", nombre: "Cascada Velo de Novia", x: 5700, y: 2800, r: 600, resumen: "Una cascada que alimenta el río.", col: { a: "#6fae58", b: "#9fb9a0", c: "#3f7c47" }, alt: 0.45, arbol: 0.42, flora: "mixto", plazas: 12 },
  { id: "paramo", nombre: "Páramo de Sumapaz", x: 6900, y: 1800, r: 860, resumen: "Frailejones plateados bajo el viento frío.", col: { a: "#a8a858", b: "#c9c47c", c: "#7b7a42" }, alt: 0.5, arbol: 0.18, flora: "frailejon", plazas: 14 },
  { id: "volcan", nombre: "Volcán Ardiente", x: 8300, y: 2700, r: 900, resumen: "Roca negra, lava y humo en la cima.", col: { a: "#5a4640", b: "#8a5c46", c: "#2c2222" }, alt: 0.8, arbol: 0.08, flora: "otono", plazas: 14, poblado: [8356, 2062] },
  { id: "campamento", nombre: "Campamento Orco", x: 8200, y: 4300, r: 620, resumen: "Tiendas, fogatas y tierra pisada.", col: { a: "#8f9a4c", b: "#b3a665", c: "#5d6b38" }, alt: 0.1, arbol: 0.2, flora: "roble", plazas: 12 },
  { id: "ruinas", nombre: "Ruinas del Sol", x: 7000, y: 5300, r: 720, resumen: "Columnas rotas y muros de una ciudad antigua.", col: { a: "#a9b46f", b: "#cdc59a", c: "#6f7f4c" }, alt: 0.1, arbol: 0.14, flora: "palma", plazas: 14 },
  { id: "mina", nombre: "Mina de Esmeraldas", x: 6400, y: 6500, r: 680, resumen: "Rocas, rieles y bocaminas con destellos verdes.", col: { a: "#858a82", b: "#b4a98c", c: "#555a58" }, alt: 0.5, arbol: 0.1, flora: "pino", plazas: 12 },
  { id: "desierto", nombre: "Desierto de la Tatacoa", x: 8100, y: 6700, r: 920, resumen: "Dunas rojizas, cactus y un oasis escondido.", col: { a: "#e0b668", b: "#f1d08c", c: "#bf8b48" }, alt: 0.12, arbol: 0.06, flora: "cactus", plazas: 16 },
  { id: "sabana", nombre: "Sabana del Llano", x: 2900, y: 7600, r: 920, resumen: "Pasto dorado, acacias y mucha fauna.", col: { a: "#c7b45c", b: "#dccb78", c: "#a28d40" }, alt: 0.04, arbol: 0.12, flora: "acacia", campos: 0.4, plazas: 18 },
  { id: "cafetal", nombre: "Cafetal de las Nubes", x: 4700, y: 7300, r: 800, resumen: "Terrazas de café sobre colinas verdes.", col: { a: "#6fae3f", b: "#93c65a", c: "#3f7d33" }, alt: 0.3, arbol: 0.2, flora: "roble", campos: 0.5, plazas: 16 },
  { id: "puerto", nombre: "Puerto del Río", x: 5900, y: 8300, r: 700, resumen: "Muelles, barcos y casas junto a la desembocadura.", col: { a: "#86bb55", b: "#adcf72", c: "#4f8f3d" }, alt: 0.02, arbol: 0.14, flora: "roble", plazas: 14 },
  { id: "playa", nombre: "Playa Dorada", x: 7600, y: 8200, r: 620, resumen: "Arena clara, palmeras y aguas turquesa.", col: { a: "#e8d79c", b: "#f4e8b8", c: "#c8b274" }, alt: 0.0, arbol: 0.2, flora: "palma", plazas: 12 },
  { id: "isla-tesoro", nombre: "Isla del Tesoro", x: 9100, y: 5500, r: 300, resumen: "Un islote tropical con palmeras, playa y botes.", col: { a: "#eadb9f", b: "#f5ebc2", c: "#c4b072" }, alt: 0.02, arbol: 0.3, flora: "palma", plazas: 6 },
];

export const ZONA_POR_ID = new Map(ZONAS.map((z) => [z.id, z]));

/** Para el servidor: las regiones válidas del mundo (sin cargar nada de dibujo). */
export function regionesDelMundo() {
  return new Map(ZONAS.map((z) => [z.id, { x: z.x, y: z.y, r: z.r }]));
}

export function hexRGB(h: string): RGB {
  return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
}
