import { radioBase } from "@/lib/game/clanes/mundo/territorio";

/** El reino se dibuja en un lienzo de 960 × 640 (proporción 3:2). */
export const PROPORCION_REINO = 640 / 960;
/** Ancho mínimo en pantalla (px) para dibujar la ciudad completa en lugar de un banderín. */
export const ANCHO_MIN_CIUDAD = 70;
export const ZMAX_MAPA = 12;
/** Parte del diámetro del territorio que ocupa la ciudad: nunca llega a tocar el territorio de otro clan. */
const OCUPACION = 0.875;

/** Ancho en metros del mundo de la ciudad de un clan: crece con el territorio, que crece con el nivel. */
export const anchoCiudad = (nivel: number) => 2 * radioBase(Math.max(1, Math.min(40, Math.floor(Number(nivel) || 0)))) * OCUPACION;

/**
 * Zoom con el que la ciudad se ve completa y cómoda: ocupa `relleno` del ancho útil y del alto útil de la pantalla
 * (el alto útil descuenta los controles de arriba y la barra de abajo).
 */
export function zoomParaCiudad(ancho: number, vw: number, vh: number, relleno = 0.9, contenido = 1) {
  const utilH = vh * 0.74;
  const z = Math.min((vw * relleno) / (ancho * contenido), (utilH * relleno) / (ancho * PROPORCION_REINO * contenido));
  return Math.max(0.05, Math.min(ZMAX_MAPA, z));
}

/** Parte del lienzo del reino que ocupan las murallas (el resto es margen de bosque y barrios): un reino joven tiene la muralla más chica. */
export const contenidoCiudad = (nivel: number) => (nivel >= 30 ? 0.9 : 0.76);

/** ¿Se dibuja la ciudad completa (true) o solo un banderín (false)? */
export const dibujaCiudad = (ancho: number, z: number) => ancho * z >= ANCHO_MIN_CIUDAD;
