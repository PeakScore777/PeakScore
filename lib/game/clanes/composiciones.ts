/**
 * Biblioteca de composiciones arquitectónicas del Reino (4.4).
 *
 * El generador ya no coloca sprites sueltos para estas piezas: pide una composición (`componer`) y recibe sus objetos ya ubicados.
 * Cada composición declara su huella (rectángulo que ocupa, en píxeles de la escena, relativo a su ancla), su orientación, su acceso
 * (por dónde se entra / circula), sus capas (de atrás hacia delante, que es el orden de dibujo) y sus colisiones (rectángulos que
 * nada más debe pisar). Todo es determinista: la variante depende de `clave` (números fijos de la escena), nunca del azar.
 */
import { elegir } from "@/lib/game/clanes/medieval";

export type Capa = { id: string; dx: number; dy: number; e?: number; espejo?: boolean; anim?: string; fn?: import("@/lib/game/clanes/validador").Funcion };
export type Rect = { x0: number; y0: number; x1: number; y1: number };
export type Composicion = {
  nombre: string;
  /** huella total relativa al ancla (x centrada, y en el pie) */
  huella: Rect;
  /** orientación de la fachada / entrada: hacia dónde mira */
  orientacion: "sur" | "norte" | "este" | "oeste";
  /** punto de acceso relativo al ancla: donde llegan los habitantes y donde debe quedar libre el paso */
  acceso: { dx: number; dy: number };
  capas: Capa[];
  /** rectángulos relativos que ningún otro objeto debe ocupar (huellas de los volúmenes, no de la decoración baja) */
  colisiones: Rect[];
};

type Receta = (clave: number[]) => Composicion;
const rc = (x0: number, y0: number, x1: number, y1: number): Rect => ({ x0, y0, x1, y1 });

export const RECETAS: Record<string, Receta> = {
  /** Taberna con terraza: edificio, mesa, banco y barril; la entrada mira al sur y la terraza deja paso. */
  taberna: (k) => {
    // Con un solo número 1-4 se pide ese modelo; con cualquier otra clave el modelo sale de un hash.
    const modelo = k.length === 1 && k[0] >= 1 && k[0] <= 4 ? `m:taberna_${k[0]}` : elegir(["m:taberna_1", "m:taberna_2", "m:taberna_3", "m:taberna_4"], ...k);
    return {
      nombre: "taberna", huella: rc(-44, -80, 44, 36), orientacion: "sur", acceso: { dx: 0, dy: 40 },
      capas: [{ id: modelo, dx: 0, dy: 0, e: 0.34 }, { id: "m:mesa", dx: 30, dy: 22, e: 0.5 }, { id: "m:banco_3", dx: 22, dy: 30 }, { id: "m:barril", dx: -40, dy: 10 }],
      colisiones: [rc(-34, -76, 34, 0)],
    };
  },
  /** Plaza con pozo: pozo al centro, dos bancos enfrentados y espacio libre alrededor. */
  plazaConPozo: () => ({
    nombre: "plazaConPozo", huella: rc(-64, -48, 64, 22), orientacion: "sur", acceso: { dx: 0, dy: 30 },
    capas: [{ id: "m:pozo_hay", dx: 0, dy: 0, e: 0.8 }, { id: "m:banco_1", dx: -48, dy: 4, e: 1.1 }, { id: "m:banco_1", dx: 48, dy: 4, e: 1.1, espejo: true }],
    colisiones: [rc(-16, -48, 16, 0)],
  }),
  /** Almacén con zona de carga: carreta, cajas, barril y sacos agrupados a un lado, con el lado contrario libre para circular. */
  almacenCarga: (k) => ({
    nombre: "almacenCarga", huella: rc(-52, -36, 52, 20), orientacion: "norte", acceso: { dx: 0, dy: -44 },
    capas: [{ id: "v:village-cart", dx: 30, dy: 0 }, { id: "m:caja_grande", dx: -8, dy: 6 }, { id: "m:caja_media", dx: -28, dy: 8 }, { id: elegir(["m:barril", "m:saco"], ...k), dx: -44, dy: 12 }],
    colisiones: [rc(10, -34, 52, 4)],
  }),
  /** Complejo de herrería: forja principal, cobertizo de apoyo a un lado y depósito de leña al otro; el frente de la forja queda libre. */
  herreria: () => ({
    nombre: "herreria", huella: rc(-96, -96, 100, 28), orientacion: "sur", acceso: { dx: 0, dy: 36 },
    capas: [
      { id: "m:forja", dx: 0, dy: 0, e: 0.4 },
      { id: "m:casa_hay_1", dx: -78, dy: -4, e: 0.42, fn: "taller" },
      { id: "d:sv:woodpile", dx: 84, dy: -44, e: 0.62 }, { id: "m:tocon", dx: 100, dy: -28, e: 0.9 },
      { id: "m:barril", dx: -50, dy: 22 }, { id: "m:hogar", dx: 56, dy: -20 },
    ],
    colisiones: [rc(-62, -92, 62, 0), rc(-112, -80, -62, 0)],
  }),
  /** Bastión: torre redonda de piedra sobre el vuelo de la muralla, con un tramo de refuerzo a cada lado. */
  bastion: (k) => ({
    nombre: "bastion", huella: rc(-48, -80, 48, 12), orientacion: "sur", acceso: { dx: 0, dy: 16 },
    capas: [{ id: "x:castle-wall:96:sur", dx: -26, dy: 0, e: 0.9 }, { id: "x:castle-wall:96:sur", dx: 26, dy: 0, e: 0.9 }, { id: elegir(["x:castle-tower:64", "x:castle-tower:48"], ...k), dx: 0, dy: 4, e: 1.15 }],
    colisiones: [rc(-48, -72, 48, 6)],
  }),
  /** Torre redonda de esquina (cono) y torre cuadrada almenada: se elige por posición para que el perímetro no repita la misma silueta. */
  torreRedonda: () => ({ nombre: "torreRedonda", huella: rc(-24, -64, 24, 8), orientacion: "sur", acceso: { dx: 0, dy: 12 }, capas: [{ id: "x:castle-tower:64", dx: 0, dy: 0, e: 1.3 }], colisiones: [rc(-22, -60, 22, 4)] }),
  torreCuadrada: () => ({ nombre: "torreCuadrada", huella: rc(-24, -64, 24, 8), orientacion: "sur", acceso: { dx: 0, dy: 12 }, capas: [{ id: "x:watchtower:64", dx: 0, dy: 0, e: 1.25 }], colisiones: [rc(-22, -60, 22, 4)] }),
};

export type ObjetoComp = { id: string; x: number; y: number; e?: number; espejo?: boolean; anim?: string; fn?: import("@/lib/game/clanes/validador").Funcion };

/** Pide una composición y devuelve sus objetos ya ubicados en la escena (orden de dibujo = orden de capas). `clave` fija la variante. */
export function componer(nombre: keyof typeof RECETAS, x: number, y: number, ...clave: number[]): { comp: Composicion; objs: ObjetoComp[] } {
  const comp = RECETAS[nombre](clave.length ? clave : [x, y]);
  return { comp, objs: comp.capas.map((c) => ({ id: c.id, x: Math.round(x + c.dx), y: Math.round(y + c.dy), e: c.e, espejo: c.espejo, anim: c.anim, fn: c.fn })) };
}

/** Rectángulo absoluto de una huella o colisión de una composición ya ubicada. */
export const absoluto = (r: Rect, x: number, y: number): Rect => ({ x0: x + r.x0, y0: y + r.y0, x1: x + r.x1, y1: y + r.y1 });
