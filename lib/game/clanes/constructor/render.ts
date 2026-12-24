import { autotile, type Celda } from "./autotile";
import { celdasPrefabGirada, CELDA, PIEZA_POR_ID, type Pieza } from "./catalogo";
import type { Huella, PiezaColocada } from "./colocar";

/**
 * Dibujo de las piezas del reino sobre un canvas 2D (solo navegador). Comparte código el editor y el mapa del mundo.
 * Pixel art: todo se escala con enteros y `imageSmoothingEnabled = false`; nunca se estira un sprite a medias.
 * Una celda = 16 px de sprite × zoom. La cámara es un desplazamiento entero en píxeles de pantalla.
 */
export type Camara = { offX: number; offY: number; z: number };

const cache = new Map<string, HTMLImageElement>();
let alCargar: (() => void) | null = null;
/** Avisa cuando llega una imagen nueva para redibujar (el editor lo conecta a su bucle). */
export const alCargarImagen = (f: (() => void) | null) => { alCargar = f; };
export function imagen(src: string): HTMLImageElement | null {
  let im = cache.get(src);
  if (!im) {
    im = new Image();
    im.onload = () => alCargar?.();
    im.src = src;
    cache.set(src, im);
  }
  return im.complete && im.naturalWidth > 0 ? im : null;
}
/** Precarga diferida del catálogo (las piezas más usadas primero). */
export function precargar(ids: string[]) { for (const id of ids) { const p = PIEZA_POR_ID.get(id); if (p) imagen(p.sprite); } }

type Dibujable = { y: number; pintar: () => void };
const autoCache = new WeakMap<PiezaColocada[], Map<string, Map<string, number>>>();

/** Tile de autotile por celda para cada tipo de muro, calculado una vez por versión de la lista de piezas. */
function tilesDe(piezas: PiezaColocada[]): Map<string, Map<string, number>> {
  let r = autoCache.get(piezas);
  if (r) return r;
  r = new Map();
  const porTipo = new Map<string, Celda[]>();
  for (const q of piezas) {
    const p = PIEZA_POR_ID.get(q.pieza);
    if (p?.tipo === "autotile") {
      const l = porTipo.get(q.pieza) ?? [];
      l.push([q.gx, q.gy]);
      porTipo.set(q.pieza, l);
    } else if (p?.tipo === "prefab" && p.prefab) {
      const l = porTipo.get(p.prefab.base) ?? [];
      for (const [dx, dy] of celdasPrefabGirada(p, q.rot)) l.push([q.gx + dx, q.gy + dy]);
      porTipo.set(p.prefab.base, l);
    }
  }
  for (const [id, celdas] of porTipo) {
    const conectados = autotile(celdas).map((t) => {
      // El tile 0 del atlas es un remate aislado muy fino; para una sola piedra usamos el bloque macizo (46).
      // En cuanto se une a otra celda, el autotile normal determina sus extremos, esquinas y conexiones.
      const piezaAislada = t.tile === 0 && (id === "muro_piedra_clara" || id === "muro_piedra_oscura");
      return [t.x + "," + t.y, piezaAislada ? 46 : t.tile] as const;
    });
    r.set(id, new Map(conectados));
  }
  autoCache.set(piezas, r);
  return r;
}

export type Fantasma = { pieza: string; huella: Huella; ok: boolean; rot: number };

function pintarSprite(ctx: CanvasRenderingContext2D, p: Pieza, h: Huella, cam: Camara, t: number, alfa: number, espejo: boolean) {
  const im = imagen(p.sprite);
  if (!im) return;
  const z = cam.z;
  const frame = p.frames > 1 ? Math.floor(t / 110) % p.frames : 0;
  const dx = Math.round(((h.gx * CELDA + (h.w * CELDA - p.frameW) / 2) * z) - cam.offX);
  const dy = Math.round((((h.gy + h.h) * CELDA - p.frameH) * z) - cam.offY);
  ctx.globalAlpha = alfa;
  if (espejo) { ctx.save(); ctx.translate(dx + p.frameW * z, dy); ctx.scale(-1, 1); ctx.drawImage(im, frame * p.frameW, 0, p.frameW, p.frameH, 0, 0, p.frameW * z, p.frameH * z); ctx.restore(); }
  else ctx.drawImage(im, frame * p.frameW, 0, p.frameW, p.frameH, dx, dy, p.frameW * z, p.frameH * z);
  ctx.globalAlpha = 1;
}

function pintarTile(ctx: CanvasRenderingContext2D, p: Pieza, tile: number, gx: number, gy: number, cam: Camara, alfa: number, t = 0) {
  const im = imagen(p.sprite);
  if (!im) return;
  const S = CELDA * cam.z;
  ctx.globalAlpha = alfa;
  const fr = p.frames > 1 ? Math.floor(t / 140) % p.frames : 0; // hojas animadas: un bloque de 8×6 celdas por fotograma, apilados
  ctx.drawImage(im, (tile % 8) * CELDA, fr * 96 + Math.floor(tile / 8) * CELDA, CELDA, CELDA, gx * S - cam.offX, gy * S - cam.offY, S, S);
  ctx.globalAlpha = 1;
}

export type OpcionesReino = {
  piezas: PiezaColocada[];
  cam: Camara;
  ancho: number; alto: number;
  t: number;
  resaltar?: ReadonlySet<string>;
  fantasmas?: Fantasma[];
};

/** Pinta piezas y fantasmas ordenados por profundidad (las de más al sur tapan a las del norte). */
export function dibujarReino(ctx: CanvasRenderingContext2D, o: OpcionesReino) {
  ctx.imageSmoothingEnabled = false;
  const { cam } = o, S = CELDA * cam.z;
  const g0x = Math.floor(cam.offX / S) - 4, g1x = Math.ceil((cam.offX + o.ancho) / S) + 1;
  const g0y = Math.floor(cam.offY / S) - 6, g1y = Math.ceil((cam.offY + o.alto) / S) + 1;
  const tiles = tilesDe(o.piezas);
  const lista: Dibujable[] = [];
  for (const q of o.piezas) {
    // Recorte por vista: no se pinta lo que no se ve.
    if (q.gx + q.w < g0x || q.gx > g1x || q.gy + q.h < g0y - 4 || q.gy > g1y) continue;
    const p = PIEZA_POR_ID.get(q.pieza);
    if (!p) continue;
    const res = o.resaltar?.has(q.id);
    if (p.tipo === "autotile") {
      const tile = tiles.get(q.pieza)?.get(q.gx + "," + q.gy);
      if (tile != null) lista.push({ y: q.gy + 1, pintar: () => { pintarTile(ctx, p, tile, q.gx, q.gy, cam, 1, o.t); if (res) marco(ctx, { gx: q.gx, gy: q.gy, w: 1, h: 1 }, cam, "#ffd84a"); } });
    } else if (p.tipo === "prefab" && p.prefab) {
      const base = PIEZA_POR_ID.get(p.prefab.base);
      const celdas = celdasPrefabGirada(p, q.rot);
      if (base?.tipo === "autotile") lista.push({ y: q.gy + q.h, pintar: () => {
        for (const [dx, dy] of celdas) {
          const gx = q.gx + dx, gy = q.gy + dy;
          const tile = tiles.get(base.id)?.get(gx + "," + gy);
          if (tile != null) pintarTile(ctx, base, tile, gx, gy, cam, 1, o.t);
        }
        if (res) marco(ctx, { gx: q.gx, gy: q.gy, w: q.w, h: q.h }, cam, "#ffd84a");
      } });
    } else {
      const h = { gx: q.gx, gy: q.gy, w: q.w, h: q.h };
      lista.push({ y: q.gy + q.h, pintar: () => { pintarSprite(ctx, p, h, cam, o.t, 1, q.rot % 2 === 1); if (res) marco(ctx, h, cam, "#ffd84a"); } });
    }
  }
  for (const f of o.fantasmas ?? []) {
    const p = PIEZA_POR_ID.get(f.pieza);
    if (!p) continue;
    lista.push({ y: f.huella.gy + f.huella.h + 100000, pintar: () => {
      if (p.tipo === "autotile") pintarTile(ctx, p, 46, f.huella.gx, f.huella.gy, cam, 0.7, o.t);
      else if (p.tipo === "prefab" && p.prefab) {
        const base = PIEZA_POR_ID.get(p.prefab.base);
        if (base?.tipo === "autotile") {
          for (const tile of autotile(celdasPrefabGirada(p, f.rot))) {
            const gx = f.huella.gx + tile.x, gy = f.huella.gy + tile.y;
            const idx = tile.tile === 0 && (base.id === "muro_piedra_clara" || base.id === "muro_piedra_oscura") ? 46 : tile.tile;
            pintarTile(ctx, base, idx, gx, gy, cam, 0.7, o.t);
          }
        }
      } else pintarSprite(ctx, p, f.huella, cam, o.t, 0.7, f.rot % 2 === 1);
      relleno(ctx, f.huella, cam, f.ok ? "rgba(70,200,90,0.35)" : "rgba(230,60,60,0.45)");
      marco(ctx, f.huella, cam, f.ok ? "#58e07a" : "#ff5a5a");
    } });
  }
  lista.sort((a, b) => a.y - b.y);
  for (const d of lista) d.pintar();
}

function relleno(ctx: CanvasRenderingContext2D, h: Huella, cam: Camara, color: string) {
  const S = CELDA * cam.z;
  ctx.fillStyle = color;
  ctx.fillRect(h.gx * S - cam.offX, h.gy * S - cam.offY, h.w * S, h.h * S);
}
function marco(ctx: CanvasRenderingContext2D, h: Huella, cam: Camara, color: string) {
  const S = CELDA * cam.z;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.strokeRect(h.gx * S - cam.offX + 1, h.gy * S - cam.offY + 1, h.w * S - 2, h.h * S - 2);
}
