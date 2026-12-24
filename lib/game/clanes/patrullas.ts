/** Unidades que deben representarse físicamente en el mapa del reino. */
export type GrupoPatrulla = {
  unidad: string;
  cantidad: number;
  nivel: number;
};

export type DireccionPatrulla = "up" | "down" | "left" | "right";

export type PasoPatrulla = {
  x: number;
  y: number;
  direccion: DireccionPatrulla;
  cuadro: number;
};

/**
 * Calcula una ruta completamente exterior al rectángulo visual de la fortaleza.
 * El castillo se dibuja en un lienzo 480×300; su centro de mundo coincide con
 * el centro vertical del arte. Los márgenes incluyen el cuerpo del sprite y
 * el espacio de seguridad para que ninguna tropa atraviese torres o murallas.
 */
export function radiosPatrulla(
  anchoFortaleza: number,
  anillo = 0,
  margen = 30,
): { radioX: number; radioY: number } {
  const ancho = Number.isFinite(anchoFortaleza) ? Math.max(0, anchoFortaleza) : 0;
  const capa = Math.max(0, Math.floor(anillo));
  const espacio = Math.max(18, Number.isFinite(margen) ? margen : 30);
  const radioX = ancho * 0.5 + espacio + capa * 12;
  const radioY = ancho * (300 / 480) * 0.5 + espacio + capa * 10;
  return { radioX, radioY };
}

/**
 * Ruta elíptica continua alrededor de la fortaleza. Cada soldado recibe un
 * desfase estable para que no caminen todos apilados ni teletransporten.
 * El reloj es solo visual: no modifica el estado persistido de las tropas.
 */
export function pasoPatrulla(
  centroX: number,
  centroY: number,
  tiempoMs: number,
  indice: number,
  cantidadVisible: number,
  radioX = 72,
  radioY = 52,
): PasoPatrulla {
  const total = Math.max(1, Math.floor(cantidadVisible));
  const seguro = Number.isFinite(tiempoMs) ? Math.max(0, tiempoMs) : 0;
  const vuelta = 58_000;
  const fase = ((seguro / vuelta + indice / total) % 1 + 1) % 1;
  const angulo = fase * Math.PI * 2;
  const cos = Math.cos(angulo);
  const sin = Math.sin(angulo);
  const dx = -sin * radioX;
  const dy = cos * radioY;
  const direccion: DireccionPatrulla = Math.abs(dx) >= Math.abs(dy)
    ? dx >= 0 ? "right" : "left"
    : dy >= 0 ? "down" : "up";
  const cuadro = ((Math.floor(seguro / 125 + indice * 1.7) % 4) + 4) % 4;

  return {
    x: centroX + cos * radioX,
    y: centroY + sin * radioY,
    direccion,
    cuadro,
  };
}
