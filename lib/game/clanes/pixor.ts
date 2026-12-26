/**
 * Catálogo de los paquetes Pixor (CC0) que ya viven en public/assets/clans/medieval/pixor-library-*.
 * Cada PNG es una hoja vertical: 8 filas (una por orientación) de cuadros cuadrados; el portón añade 10 cuadros de animación por fila.
 * Orden de las filas (lo confirman los aseprite/*.json): Sur, Sureste, Este, Noreste, Norte, Noroeste, Oeste, Suroeste.
 *
 * El juego dibuja la ciudad en vista cenital oblicua; los renders de Pixor son isométricos. Por eso la ciudad solo usa las vistas
 * cardinales: Sur (de frente), Este y Oeste (de perfil). Las diagonales no se usan porque chocan con la perspectiva del resto del arte.
 *
 * Los nombres de objeto en la escena son `x:<pieza>:<tamaño>[:<lado>]`, por ejemplo `x:keep:128` o `x:moat-bridge:96:este`.
 */
export const PIXOR_BASE = "/assets/clans/medieval";

export const LADOS = ["sur", "sureste", "este", "noreste", "norte", "noroeste", "oeste", "suroeste"] as const;
export type Lado = (typeof LADOS)[number];

export type PiezaPixor = {
  /** carpeta del paquete */
  dir: string;
  /** prefijo del archivo */
  archivo: string;
  /** tamaños disponibles (px de lado del cuadro) */
  tamanos: readonly number[];
  /** punto de apoyo en el cuadro, como fracción del lado (viene de pixor.pivot en los aseprite/*.json) */
  pivote: readonly [number, number];
  /** cuadros por fila en la hoja (1 salvo el portón, que anima) */
  cuadros: number;
};

export const PIEZAS_PIXOR = {
  "castle-wall": { dir: "pixor-library-castle-wall", archivo: "castle-wall", tamanos: [32, 48, 64, 96], pivote: [48 / 96, 70 / 96], cuadros: 1 },
  battlement: { dir: "pixor-library-battlement", archivo: "battlement", tamanos: [32, 48, 64, 80], pivote: [40 / 80, 54 / 80], cuadros: 1 },
  "castle-tower": { dir: "pixor-library-castle-tower", archivo: "castle-tower", tamanos: [32, 48, 64, 128], pivote: [64 / 128, 103 / 128], cuadros: 1 },
  watchtower: { dir: "pixor-library-watchtower", archivo: "watchtower", tamanos: [32, 48, 64, 112], pivote: [56 / 112, 88 / 112], cuadros: 1 },
  keep: { dir: "pixor-library-keep", archivo: "keep", tamanos: [32, 48, 64, 128], pivote: [64 / 128, 99 / 128], cuadros: 1 },
  "castle-gate": { dir: "pixor-library-castle-gate", archivo: "castle-gate", tamanos: [32, 48, 64, 128], pivote: [64 / 128, 94 / 128], cuadros: 10 },
  "moat-bridge": { dir: "pixor-library-moat-bridge", archivo: "moat-bridge", tamanos: [32, 48, 64, 96], pivote: [48 / 96, 59 / 96], cuadros: 1 },
  "knight-statue": { dir: "pixor-library-knight-statue", archivo: "knight-statue", tamanos: [32, 48, 64, 96], pivote: [48 / 96, 75 / 96], cuadros: 1 },
} as const satisfies Record<string, PiezaPixor>;
export type NombrePixor = keyof typeof PIEZAS_PIXOR;

export type SpritePixor = {
  url: string;
  /** lado del cuadro en px */
  lado: number;
  /** fila de la hoja (orientación) */
  fila: number;
  /** punto de apoyo en px dentro del cuadro */
  px: number;
  py: number;
};

/** Interpreta `x:keep:128:sur`. Devuelve null si la pieza, el tamaño o el lado no existen (el renderizador entonces no dibuja nada). */
export function spritePixor(id: string): SpritePixor | null {
  const [pref, nombre, tam, lado = "sur"] = id.split(":");
  if (pref !== "x") return null;
  const pieza = (PIEZAS_PIXOR as Record<string, PiezaPixor>)[nombre];
  const t = Number(tam);
  const fila = (LADOS as readonly string[]).indexOf(lado);
  if (!pieza || !pieza.tamanos.includes(t) || fila < 0) return null;
  return { url: `${PIXOR_BASE}/${pieza.dir}/sprites/selout/${pieza.archivo}-${t}px-8-sides.png`, lado: t, fila, px: Math.round(pieza.pivote[0] * t), py: Math.round(pieza.pivote[1] * t) };
}
