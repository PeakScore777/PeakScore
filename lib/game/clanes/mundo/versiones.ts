/**
 * Versionado del terreno. Cada cambio de territorios sube la versión y recuerda qué
 * zonas tocó. Un pedazo pintado con la versión N solo vale si ningún cambio posterior
 * (N+1, N+2...) tocó su zona: así un worker lento nunca pisa el terreno actualizado,
 * y los pedazos que el cambio no tocó se aceptan sin repintar.
 */
export type Rect = { x0: number; y0: number; x1: number; y1: number };

export class Versiones {
  /** Versión actual del terreno. */
  v = 0;
  private cambios: { v: number; zonas: Rect[] }[] = [];

  /** Registra un cambio que afecta a estas zonas y devuelve la nueva versión. */
  registrar(zonas: Rect[]): number {
    this.v++;
    this.cambios.push({ v: this.v, zonas });
    if (this.cambios.length > 64) this.cambios.splice(0, this.cambios.length - 64);
    return this.v;
  }

  /** ¿Algún cambio posterior a la versión `desde` toca este rectángulo? */
  tocado(r: Rect, desde: number): boolean {
    // Si el historial ya no llega tan atrás, por seguridad se considera tocado.
    const primero = this.cambios[0];
    if (primero && desde < primero.v - 1) return true;
    return this.cambios.some((c) => c.v > desde && c.zonas.some((z) => z.x1 > r.x0 && z.x0 < r.x1 && z.y1 > r.y0 && z.y0 < r.y1));
  }

  /** ¿Vale un resultado pintado con la versión `vPintada` para este rectángulo? */
  vigente(r: Rect, vPintada: number): boolean {
    return vPintada >= this.v || !this.tocado(r, vPintada);
  }
}
