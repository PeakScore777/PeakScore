/** Nombres de las estructuras del castillo fijo anterior. La pantalla de 12 tarjetas de mejora se retiró: ahora se construye pieza a pieza en `ConstructorReino`. Estos datos siguen sirviendo para leer el progreso histórico. */
export const ESTRUCTURA: Record<string, string> = { murallas: "Murallas", torres: "Torres", porton: "Portón", salon: "Salón del trono", cuartel: "Cuartel", herreria: "Herrería", biblioteca: "Biblioteca", establos: "Establos", almacen: "Almacén", jardines: "Jardines", estandartes: "Estandartes", vigia: "Torre de vigía" };

type Estructuras = Record<string, { nivel: number; lista: boolean; mejora_hasta: string | null }>;

export function sumaNiveles(e: Estructuras | undefined) {
  return e ? Object.values(e).reduce((s, x) => s + x.nivel, 0) : 0;
}
