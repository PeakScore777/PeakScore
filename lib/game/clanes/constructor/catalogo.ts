import datos from "./catalogo.json";
export type Categoria = "fortificaciones" | "torres" | "edificios" | "decoracion";
export const CATEGORIAS: { id: Categoria; nombre: string }[] = [
  { id: "fortificaciones", nombre: "Fortificaciones" },
  { id: "torres", nombre: "Torres" },
  { id: "edificios", nombre: "Edificios" },
  { id: "decoracion", nombre: "Decoración" },
];
export type TipoPieza = "autotile" | "lineal" | "pieza" | "prefab";
export type CeldaPrefab = [number, number];
export type DefinicionPrefab = { base: string; celdas: CeldaPrefab[] };
export type Pieza = {
  id: string; nombre: string; categoria: Categoria; estilo: string; sprite: string; tipo: TipoPieza;
  pxW: number; pxH: number; frameW: number; frameH: number; frames: number;
  huella: [number, number]; honor: number; stats: Record<string, number>; nota: string; fuente: string;
  prefab?: DefinicionPrefab;
};
export const CELDA = 16;
export const CATALOGO_BASE = datos as unknown as Pieza[];
const celdasRectas = (ancho: number): CeldaPrefab[] => Array.from({ length: ancho }, (_, x) => [x, 0] as CeldaPrefab);
const celdasEsquina: CeldaPrefab[] = [[0, 0], [1, 0], [2, 0], [3, 0], [3, 1], [3, 2], [3, 3]];
const celdasRecinto: CeldaPrefab[] = [
  ...Array.from({ length: 6 }, (_, x) => [x, 0] as CeldaPrefab),
  ...Array.from({ length: 6 }, (_, x) => [x, 5] as CeldaPrefab),
  ...Array.from({ length: 4 }, (_, y) => [0, y + 1] as CeldaPrefab),
  ...Array.from({ length: 4 }, (_, y) => [5, y + 1] as CeldaPrefab),
];
function crearPrefab(id: string, nombre: string, baseId: string, celdas: CeldaPrefab[], huella: [number, number]): Pieza {
  const base = CATALOGO_BASE.find((p) => p.id === baseId);
  if (!base || base.tipo !== "autotile") throw new Error("Base de prefabricado no válida: " + baseId);
  const cantidad = celdas.length;
  return {
    id, nombre, categoria: "fortificaciones", estilo: base.estilo, sprite: base.sprite, tipo: "prefab",
    pxW: base.pxW, pxH: base.pxH, frameW: CELDA, frameH: CELDA, frames: 1, huella,
    honor: base.honor * cantidad,
    stats: { resistencia: (base.stats.resistencia ?? 0) * cantidad, defensa: (base.stats.defensa ?? 0) * cantidad },
    nota: "Estructura lista de " + cantidad + " bloques. Se coloca, gira, mueve y elimina como una sola construcción.",
    fuente: base.fuente, prefab: { base: baseId, celdas },
  };
}
export const PREFABRICADOS: Pieza[] = [
  ...(["clara", "oscura"] as const).flatMap((estilo) => {
    const base = estilo === "clara" ? "muro_piedra_clara" : "muro_piedra_oscura";
    const nombre = estilo === "clara" ? "Muralla de piedra clara" : "Muralla de piedra oscura";
    return [
      crearPrefab("prefab_muro_" + estilo + "_6", nombre + " · tramo de 6", base, celdasRectas(6), [6, 1]),
      crearPrefab("prefab_muro_" + estilo + "_10", nombre + " · tramo de 10", base, celdasRectas(10), [10, 1]),
      crearPrefab("prefab_muro_" + estilo + "_esquina", nombre + " · esquina", base, celdasEsquina, [4, 4]),
      crearPrefab("prefab_muro_" + estilo + "_recinto", nombre + " · recinto 6×6", base, celdasRecinto, [6, 6]),
    ];
  }),
];
export const CATALOGO_CONSTRUCCIONES: Pieza[] = [
  ...PREFABRICADOS,
  ...CATALOGO_BASE.filter((p) => p.tipo === "pieza" && p.categoria !== "decoracion"),
];
export const CATALOGO_DETALLES: Pieza[] = CATALOGO_BASE.filter((p) => p.tipo !== "pieza" || p.categoria === "decoracion");
export const CATALOGO: Pieza[] = [...PREFABRICADOS, ...CATALOGO_BASE];
export const PIEZA_POR_ID = new Map(CATALOGO.map((p) => [p.id, p]));
export function celdasPrefabGirada(p: Pieza, rot: number): CeldaPrefab[] {
  if (!p.prefab) return [];
  const w = p.huella[0], h = p.huella[1], r = ((rot % 4) + 4) % 4;
  return p.prefab.celdas.map(([x, y]) => {
    if (r === 1) return [h - 1 - y, x] as CeldaPrefab;
    if (r === 2) return [w - 1 - x, h - 1 - y] as CeldaPrefab;
    if (r === 3) return [y, w - 1 - x] as CeldaPrefab;
    return [x, y] as CeldaPrefab;
  });
}
export const huellaGirada = (p: Pieza, rot: number): [number, number] => (rot % 2 === 0 ? [p.huella[0], p.huella[1]] : [p.huella[1], p.huella[0]]);
export const SIN_ARTE: { pieza: string; motivo: string }[] = [
  { pieza: "Muralla de madera reforzada y ornamentada", motivo: "Solo hay una empalizada de madera (tramo, poste y portón)." },
  { pieza: "Muralla reforzada e imperial", motivo: "Solo hay dos estilos de piedra (clara y oscura) y sus versiones agrietada/rota." },
  { pieza: "Torres de madera y torres de arqueros", motivo: "Todas las torres del pack son de piedra." },
  { pieza: "Cuartel, biblioteca, almacén, salón del trono, palacio y edificio administrativo", motivo: "El pack trae sus interiores, no fachadas exteriores." },
  { pieza: "Árbol ornamental", motivo: "El pack del castillo no trae árboles propios; no se sustituye por uno de otro estilo." },
];
