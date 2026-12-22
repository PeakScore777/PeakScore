import { dibujarProc, PROC } from "./proc";
import { ESC } from "./objetos";
import { crearLienzo, ctx2d, type Lienzo } from "./lienzo";

/**
 * Carga perezosa de sprites del mapa: los del catálogo (árboles, casas, rocas),
 * los edificios de la aldea y los dibujados por código. Cada sprite se escala una
 * sola vez a cada nivel de detalle del mapa (paso a paso, para que no se alias).
 */

type Entrada = { image: string; w: number; h: number };
export type ManifestoMapa = { deco?: Record<string, Entrada>; village?: { buildings?: Record<string, Entrada> } };

export class Sprites {
  private info = new Map<string, Entrada>();
  private nat = new Map<string, Lienzo>();
  private esc = new Map<string, Lienzo>();
  private cargando = new Map<string, Promise<void>>();

  constructor(m: ManifestoMapa) {
    for (const [k, v] of Object.entries(m.deco ?? {})) this.info.set(k, v);
    for (const [k, v] of Object.entries(m.village?.buildings ?? {})) this.info.set(`vb:${k}`, v);
  }

  tiene(k: string) {
    return this.info.has(k) || k in PROC;
  }

  /** Carga todo lo que el mapa puede necesitar. */
  cargarTodo(nombres: Iterable<string>): Promise<void> {
    const ps: Promise<void>[] = [];
    for (const k of nombres) ps.push(this.cargar(k));
    return Promise.all(ps).then(() => undefined);
  }

  private cargar(k: string): Promise<void> {
    const hit = this.cargando.get(k);
    if (hit) return hit;
    const e = this.info.get(k);
    let p: Promise<void>;
    if (e) {
      const pone = (img: CanvasImageSource) => {
        const c = crearLienzo(e.w, e.h);
        ctx2d(c).drawImage(img, 0, 0, e.w, e.h, 0, 0, e.w, e.h); // primer cuadro de la hoja
        this.nat.set(k, c);
      };
      if (typeof Image !== "undefined") {
        p = new Promise((resolve) => {
          const img = new Image();
          img.onload = () => { pone(img); resolve(); };
          img.onerror = () => resolve();
          img.src = e.image;
        });
      } else {
        // En un Web Worker no existe Image: se baja el archivo y se decodifica aparte.
        p = fetch(e.image).then((r) => r.blob()).then((b) => createImageBitmap(b)).then(pone).catch(() => undefined);
      }
    } else p = Promise.resolve();
    this.cargando.set(k, p);
    return p;
  }

  private nativo(k: string, v: number) {
    const key = PROC[k] ? `${k}#${v}` : k;
    const hit = this.nat.get(key);
    if (hit) return hit;
    if (PROC[k]) {
      const c = dibujarProc(k, v / 3);
      if (c) this.nat.set(key, c);
      return c;
    }
    return null;
  }

  /** Sprite listo para pintar en un pedazo de `mpt` metros por texel (o null si aún no carga). */
  escalado(k: string, mpt: number, variante = 0): Lienzo | null {
    const v = PROC[k] ? variante % 3 : 0;
    const key = `${k}#${v}@${mpt}`;
    const hit = this.esc.get(key);
    if (hit) return hit;
    const src = this.nativo(k, v);
    if (!src) return null;
    const f = ESC / mpt;
    const tw = Math.max(1, Math.round(src.width * f));
    const th = Math.max(1, Math.round(src.height * f));
    let cur: Lienzo = src;
    while (cur.width / 2 >= tw && cur.height / 2 >= th) {
      const c = crearLienzo(Math.max(1, Math.floor(cur.width / 2)), Math.max(1, Math.floor(cur.height / 2)));
      const g = ctx2d(c);
      g.imageSmoothingEnabled = true;
      g.imageSmoothingQuality = "high";
      g.drawImage(cur, 0, 0, c.width, c.height);
      cur = c;
    }
    const out = crearLienzo(tw, th);
    const g = ctx2d(out);
    g.imageSmoothingEnabled = f < 1 || f !== Math.round(f);
    g.imageSmoothingQuality = "high";
    g.drawImage(cur, 0, 0, tw, th);
    this.esc.set(key, out);
    return out;
  }
}

/** Nombres de sprites que usa el mundo. */
export const SPRITES_MUNDO = [
  "sv:tree_oak", "sv:tree_oak_large", "sv:tree_oak_small", "sv:tree_apple", "sv:tree_pine", "sv:tree_pine_large", "sv:tree_pine_small", "sv:tree_round_autumn", "sv:tree_round_blossom",
  "sr:arbol_1", "sr:arbol_2", "sr:arbol_3", "sr:arbol_4", "sr:arbol_5",
  "sv:bush_green", "sv:bush_round", "sv:bush_flowers_pink", "sv:bush_flowers_yellow", "sv:tall_grass_a", "sv:tall_grass_b", "sv:reeds", "sv:lily_pad", "sv:lily_pad_flower",
  "sv:flowers_mixed", "sv:flowers_red", "sv:flowers_blue", "sv:flowers_white_yellow", "sv:rock_large", "sv:rock_medium", "sv:rock_small", "sv:rock_mossy",
  "sv:mushrooms_red", "sv:mushrooms_brown", "sv:stump", "sv:log_pile", "sv:hay_bale", "sv:woodpile", "sv:campfire", "sv:crate", "sv:barrel", "sv:sack", "sv:cart", "sv:fence_h", "sv:water_trough", "sv:picnic_basket", "sv:rose_arch",
  ...["roja", "verde", "azul"].flatMap((c) => [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `sr:casa_${c}_${n}`)),
  "vb:barn", "vb:chapel", "vb:chapel_night", "vb:fountain_anim", "vb:inn", "vb:shop_bakery", "vb:shop_potions", "vb:market_stall_fruit", "vb:market_stall_bread", "vb:market_stall_green", "vb:blacksmith_forge_anim", "vb:windmill_anim", "vb:well",
  ...Object.keys(PROC),
];
