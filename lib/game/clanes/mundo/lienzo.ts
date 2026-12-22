/** Lienzo que funciona en la página (canvas) y en un Web Worker (OffscreenCanvas). */
export type Lienzo = HTMLCanvasElement | OffscreenCanvas;
/** Cualquier imagen que se pueda dibujar con drawImage y tenga tamaño. */
export type Imagen = Lienzo | ImageBitmap;

export function crearLienzo(w: number, h: number): Lienzo {
  if (typeof document !== "undefined") {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  }
  return new OffscreenCanvas(w, h);
}

export const ctx2d = (c: Lienzo): CanvasRenderingContext2D => c.getContext("2d") as CanvasRenderingContext2D;
