/**
 * Royal Kingdom 6.2 — siluetas opacas medidas (cacheadas, deterministas).
 *
 * El tamaño de un sprite NO es el de su PNG: los cuadros llevan márgenes transparentes distintos según el personaje, la dirección y el
 * animal. Aquí se mide el cuadro de píxeles OPACOS (alfa > 24) de cada hoja y se guarda en tablas. El renderizador usa estas tablas para
 * que un adulto mida lo mismo (en píxeles visibles) camine, esté quieto o mire hacia donde mire, y para apoyar los pies en el suelo real.
 * `tests/reino-62.test.mjs` vuelve a medir los PNG con `medirHoja` y exige que las tablas coincidan (±1 px), así que no pueden envejecer.
 * Ningún cálculo de píxeles ocurre al dibujar: solo se consultan estas tablas.
 */
export type Silueta = { alto: number; pie: number; cx: number; ancho: number };

/** Caja opaca de una celda (fw × fh) de una imagen RGBA de `anchoImg` px, o null si está vacía. */
export function medirCelda(rgba: ArrayLike<number>, anchoImg: number, cx0: number, cy0: number, fw: number, fh: number) {
  let y0 = Infinity, y1 = -1, x0 = Infinity, x1 = -1;
  for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) {
    if (rgba[((cy0 + y) * anchoImg + cx0 + x) * 4 + 3] > 24) { if (y < y0) y0 = y; if (y > y1) y1 = y; if (x < x0) x0 = x; if (x > x1) x1 = x; }
  }
  return y1 < 0 ? null : { y0, y1, x0, x1 };
}
/** Silueta agregada de varias celdas (col, fila): alto = el MAYOR, pie = el suelo (fila siguiente al último píxel), cx = mediana del centro. */
export function medirHoja(rgba: ArrayLike<number>, anchoImg: number, fw: number, fh: number, celdas: readonly (readonly [number, number])[]): Silueta {
  let alto = 0, pie = 0, ancho = 0; const cxs: number[] = [];
  for (const [c, r] of celdas) {
    const m = medirCelda(rgba, anchoImg, c * fw, r * fh, fw, fh); if (!m) continue;
    alto = Math.max(alto, m.y1 - m.y0 + 1); pie = Math.max(pie, m.y1 + 1); ancho = Math.max(ancho, m.x1 - m.x0 + 1); cxs.push((m.x0 + m.x1 + 1) / 2);
  }
  cxs.sort((a, b) => a - b);
  return { alto, pie, ancho, cx: cxs.length ? cxs[cxs.length >> 1] : fw / 2 };
}

/** Vecinos (cuadro 48 × 64): alto del cuerpo visible más alto entre sus 8 hojas (idle/walk × 4 direcciones) y fila del suelo. Medido. */
export const SIL_VECINO: Record<string, { alto: number; pie: number }> = {
  bard: { alto: 62, pie: 62 }, blacksmith: { alto: 58, pie: 62 }, child: { alto: 58, pie: 62 }, elder: { alto: 60, pie: 62 }, farmer: { alto: 62, pie: 62 },
  fisherman: { alto: 62, pie: 62 }, guard: { alto: 60, pie: 62 }, hero: { alto: 58, pie: 62 }, innkeeper: { alto: 60, pie: 62 }, merchant: { alto: 62, pie: 62 },
  priestess: { alto: 60, pie: 62 }, villager: { alto: 58, pie: 62 },
};
/** Corte (cuadro 16 × 32): mayor alto visible entre todos los cuadros de la hoja y fila del suelo. Medido. */
export const SIL_CORTE: Record<string, { alto: number; pie: number }> = {
  ambassador: { alto: 23, pie: 31 }, armorer: { alto: 22, pie: 32 }, bard: { alto: 24, pie: 32 }, butler: { alto: 22, pie: 32 }, castle_cook: { alto: 27, pie: 32 },
  court_wizard: { alto: 27, pie: 32 }, guard_crossbow: { alto: 24, pie: 32 }, guard_halberd: { alto: 30, pie: 32 }, guard_spear: { alto: 30, pie: 32 },
  herald: { alto: 24, pie: 32 }, jester: { alto: 26, pie: 32 }, king: { alto: 25, pie: 32 }, knight_captain: { alto: 30, pie: 32 }, maid: { alto: 21, pie: 31 },
  noble_lady: { alto: 28, pie: 32 }, noble_lord: { alto: 25, pie: 32 }, prince: { alto: 22, pie: 32 }, princess: { alto: 21, pie: 32 }, prisoner: { alto: 22, pie: 32 },
  queen: { alto: 24, pie: 32 }, royal_advisor: { alto: 25, pie: 31 }, stable_hand: { alto: 24, pie: 32 },
};
/**
 * Fauna: la altura del cuerpo se mide de PERFIL (izquierda/derecha, idle y walk), que es la vista que no está acortada por la perspectiva;
 * `largo` es el ancho de perfil (longitud del cuerpo) y `pivote` = [centro x, suelo y] en el cuadro. La misma escala sirve a todas las
 * animaciones y direcciones, así el animal nunca cambia de tamaño al girar.
 */
export const SIL_FAUNA: Record<string, { fw: number; fh: number; alto: number; largo: number; pivote: [number, number] }> = {
  chicken: { fw: 32, fh: 32, alto: 17, largo: 16, pivote: [16, 29] },
  rabbit: { fw: 32, fh: 40, alto: 20, largo: 17, pivote: [15.5, 34] },
  cat: { fw: 40, fh: 40, alto: 21, largo: 26, pivote: [19.5, 35] },
  dog: { fw: 56, fh: 48, alto: 26, largo: 40, pivote: [27.5, 41] },
  horse: { fw: 72, fh: 72, alto: 44, largo: 58, pivote: [35.5, 65] },
};

/**
 * Casas Serene: tamaño OPACO de cada modelo (los PNG no tienen margen transparente: todo el cuadro es casa). Medido; las pruebas lo
 * comprueban contra los PNG. La numeración (1..8) agrupa por forma: 3/4 cabaña, 5/6 casa alta y estrecha, 1/2 casa ancha, 7/8 casa solariega ancha.
 */
export const SIL_SERENE: Record<string, { w: number; h: number }> = {
  "1": { w: 112, h: 118 }, "2": { w: 138, h: 118 }, "3": { w: 86, h: 102 }, "4": { w: 86, h: 102 },
  "5": { w: 76, h: 120 }, "6": { w: 76, h: 120 }, "7": { w: 134, h: 108 }, "8": { w: 134, h: 108 },
};
/** Casas de paja de Fan-tasy (House_Hay_*): tamaño opaco del PNG (sin margen). */
export const SIL_HAY: Record<string, { w: number; h: number }> = {
  "m:casa_hay_1": { w: 88, h: 103 }, "m:casa_hay_2": { w: 157, h: 112 }, "m:casa_hay_3": { w: 180, h: 128 }, "m:casa_hay_4": { w: 128, h: 128 },
};
