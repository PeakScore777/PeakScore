import { autotile } from "@/lib/game/clanes/constructor/autotile";
import { imagen } from "@/lib/game/clanes/constructor/render";
import { PIEZA_POR_ID } from "@/lib/game/clanes/constructor/catalogo";
import { CELDA, CH, CW, capitalDe, poseDe, type Animal, type Capital, type Npc, type Obj } from "@/lib/game/clanes/capital";
import { nv } from "@/lib/game/clanes/reino";
import { asset, dibujarAntorcha, dibujarTorreMadera, drawBanner, type FortalezaAssets, type FortalezaDatos } from "@/components/game/clanes/fortaleza";

/**
 * Pinta la capital del clan que calcula lib/game/clanes/capital.ts. Todo va a escala nativa (16 px por celda) en un lienzo de
 * 960 × 640; quien llama puede ampliarlo con setTransform para que se vea nítido en pantallas grandes.
 *
 * Rendimiento: la distribución se calcula una vez por combinación de niveles (caché en capitalDe) y el suelo (césped, calles,
 * cultivos) se pinta una sola vez en un lienzo aparte. Por cuadro solo se dibujan los sprites ordenados por profundidad,
 * el agua, las llamas, las banderas y los habitantes.
 */
export { CW as ANCHO_REINO, CH as ALTO_REINO };

const pieza = (id: string) => { const p = PIEZA_POR_ID.get(id); return p ? { p, im: imagen(p.sprite) } : null; };
const corte = (nombre: string) => imagen(`/game/el-dorado/clanes/corte/${nombre}.png`);

// ---------- Suelo cacheado ----------
const SUELOS = new Map<string, HTMLCanvasElement>();
function suelo(a: FortalezaAssets, cap: Capital): HTMLCanvasElement | null {
  const hecho = SUELOS.get(cap.clave);
  if (hecho) return hecho;
  const hierba = asset(a, "village-grass-tile-32"), tierra = asset(a, "village-dirt-path-32"), cultivo = asset(a, "village-farmland-32");
  const hojas = cap.suelos.filter((s) => s.id.startsWith("camino_")).map((s) => pieza(s.id));
  if (!hierba || !tierra || !cultivo || hojas.some((h) => !h?.im)) return null; // aún cargando: se intenta el siguiente cuadro
  const c = document.createElement("canvas");
  c.width = CW; c.height = CH;
  const g = c.getContext("2d")!;
  g.imageSmoothingEnabled = false;
  for (let y = 0; y < CH; y += 32) for (let x = 0; x < CW; x += 32) g.drawImage(hierba, x, y);
  for (const s of cap.suelos) {
    if (s.id === "tierra" || s.id === "cultivo") {
      const im = s.id === "tierra" ? tierra : cultivo;
      for (const [x, y] of s.celdas) g.drawImage(im, (x % 2) * 16, (y % 2) * 16, 16, 16, x * CELDA, y * CELDA, CELDA, CELDA);
    } else {
      const h = pieza(s.id);
      if (!h?.im) continue;
      for (const q of autotile(s.celdas)) g.drawImage(h.im, (q.tile % 8) * 16, Math.floor(q.tile / 8) * 16, 16, 16, q.x * CELDA, q.y * CELDA, CELDA, CELDA);
    }
  }
  if (SUELOS.size > 12) SUELOS.delete(SUELOS.keys().next().value as string);
  SUELOS.set(cap.clave, c);
  return c;
}

type Dib = { y: number; f: () => void };

function sombra(g: CanvasRenderingContext2D, x: number, y: number, w: number) {
  g.fillStyle = "rgba(16, 24, 15, 0.28)";
  g.beginPath();
  g.ellipse(x, y - 1, w * 0.42, Math.max(2, w * 0.1), 0, 0, Math.PI * 2);
  g.fill();
}

function dibujarObj(g: CanvasRenderingContext2D, a: FortalezaAssets, d: FortalezaDatos, o: Obj, t: number) {
  const e = o.e ?? 1;
  if (o.id === "bandera") return drawBanner(g, o.x, o.y, d.color, d.estandarte, t / 90 + o.x);
  if (o.id === "antorcha") return dibujarAntorcha(g, o.x, o.y, t + o.x * 7);
  if (o.id === "torre_madera") return dibujarTorreMadera(g, o.x, o.y, Math.max(1, nv(d.niveles.torres)));
  if (o.id === "puente") {
    const pu = pieza("puente_levadizo");
    if (pu?.im) g.drawImage(pu.im, 7 * 32, 0, 32, 80, Math.round(o.x - 16), Math.round(o.y - 56), 32, 80);
    return;
  }
  let im: HTMLImageElement | null = null, sx = 0, sw = 0, sh = 0;
  if (o.id.startsWith("v:")) { im = asset(a, o.id.slice(2)); if (im) { sw = im.naturalWidth; sh = im.naturalHeight; } }
  else if (o.id.startsWith("p:")) {
    const p = pieza(o.id.slice(2));
    if (p?.im) { im = p.im; sw = p.p.frameW; sh = p.p.frameH; if (p.p.frames > 1) sx = (Math.floor(t / 140) % p.p.frames) * sw; }
  } else if (o.id.startsWith("b:")) {
    const key = o.id.slice(2), meta = a.m.village.buildings[key], image = a.imgs[key];
    if (meta && image) {
      im = image; sw = meta.w; sh = meta.h;
      const frames = Math.max(1, meta.frames || 1);
      if (frames > 1) sx = (Math.floor(t / 125) % frames) * sw;
    }
  } else if (o.id.startsWith("d:")) {
    const p = a.deco[o.id.slice(2)];
    if (p) {
      im = p.image; sw = p.frameW; sh = p.frameH;
      if (p.frames > 1) sx = (Math.floor(t / (1000 / p.fps)) % p.frames) * sw;
    }
  } else if (o.id.startsWith("k:")) {
    const p = a.kingdom[o.id.slice(2)];
    if (p) {
      im = p.image; sw = p.frameW; sh = p.frameH;
      if (p.frames > 1) sx = (Math.floor(t / (1000 / p.fps)) % p.frames) * sw;
    }
  }
  if (!im) return;
  const w = Math.round(sw * e), h = Math.round(sh * e);
  const x = Math.round(o.x - w / 2), y = Math.round(o.y - h);
  if (w >= 24 && o.anim !== "fuente") sombra(g, o.x, o.y, w);
  if (o.espejo) { g.save(); g.translate(x + w, y); g.scale(-1, 1); g.drawImage(im, sx, 0, sw, sh, 0, 0, w, h); g.restore(); }
  else g.drawImage(im, sx, 0, sw, sh, x, y, w, h);
  if (o.anim === "fuego") {
    const k = Math.floor(t / 110) % 3;
    g.fillStyle = ["#ffb52e", "#ff7a1f", "#ffd84a"][k];
    g.fillRect(Math.round(o.x - 2), y + 2 - k, 4, 4 + k);
  }
}

const DIRS = { down: 0, up: 1, right: 2, left: 3 } as const;
function dibujarFauna(g: CanvasRenderingContext2D, a: FortalezaAssets, animal: Animal, t: number) {
  const sprite = a.fauna[animal.especie];
  const anim = sprite?.anims.idle ?? sprite?.anims.walk;
  if (!sprite || !anim) return;
  const row = anim.rows[animal.dir] ?? anim.rows.down;
  const frame = Math.floor((t + animal.desfase) / (1000 / anim.fps)) % anim.frames;
  const dw = sprite.frameW / 2, dh = sprite.frameH / 2;
  g.drawImage(
    sprite.image,
    frame * sprite.frameW, row * sprite.frameH, sprite.frameW, sprite.frameH,
    Math.round(animal.x - dw / 2), Math.round(animal.y - dh), dw, dh,
  );
}
function dibujarNpc(g: CanvasRenderingContext2D, a: FortalezaAssets, npc: Npc, t: number, elegido: boolean) {
  const pose = poseDe(npc, t);
  const x = Math.round(pose.x), y = Math.round(pose.y);
  if (elegido) { g.strokeStyle = "#ffd23f"; g.lineWidth = 2; g.beginPath(); g.ellipse(x, y - 1, 9, 4, 0, 0, Math.PI * 2); g.stroke(); }
  sombra(g, x, y, 14);
  if (npc.sprite === "vecino") {
    const sheet = a.vecinos[npc.rol];
    if (sheet) {
      const poseSet = pose.andando ? sheet.walk : sheet.idle;
      const image = poseSet.dirs[pose.dir];
      const frame = Math.floor((t + npc.desfase) / (1000 / poseSet.fps)) % poseSet.frames;
      const w = poseSet.frameW, h = poseSet.frameH;
      g.drawImage(image, frame * w, 0, w, h, x - w / 4, y - h / 2, w / 2, h / 2);
      return;
    }
  }
  if (pose.accion) {
    const im = corte(pose.accion);
    if (im) {
      if (pose.accion.includes("juggle")) { const f = Math.floor(t / 130) % 6; g.drawImage(im, f * 24, 0, 24, 48, x - 12, y - 46, 24, 48); return; }
      const cw = im.naturalWidth / 4, ch = im.naturalHeight / 4, f = Math.floor(t / 165) % 4;
      g.drawImage(im, f * cw, DIRS[pose.dir] * ch, cw, ch, Math.round(x - cw / 2), y - ch + 1, cw, ch);
      return;
    }
  }
  const im = corte(npc.rol);
  if (!im) return;
  const col = pose.andando ? pose.paso % 4 : 4 + (Math.floor(t / 600) % 2);
  g.drawImage(im, col * 16, DIRS[pose.dir] * 32, 16, 32, x - 8, y - 31, 16, 32);
}

export type OpcionesEscena = { lotes?: number; elegido?: string | null };

/** Dibuja la capital. `g` debe tener ya la escala deseada (1 = 960 × 640). */
export function dibujarEscenaReino(g: CanvasRenderingContext2D, a: FortalezaAssets, d: FortalezaDatos, t: number, op: OpcionesEscena = {}) {
  const cap = capitalDe(d.niveles, op.lotes ?? 0);
  g.imageSmoothingEnabled = false;
  const base = suelo(a, cap);
  if (base) g.drawImage(base, 0, 0);
  else { g.fillStyle = "#5c8a3a"; g.fillRect(0, 0, CW, CH); }

  // Foso animado (debajo de todo)
  const foso = pieza("foso");
  if (cap.foso.length && foso?.im) {
    const fr = Math.floor(t / 140) % 6;
    for (const [x, y] of cap.foso) g.drawImage(foso.im, fr * 16, 0, 16, 16, x * CELDA, y * CELDA, CELDA, CELDA);
  }

  const lista: Dib[] = [];
  for (const m of cap.muros) {
    if (m.id === "muro_empalizada") {
      const p = pieza("muro_empalizada");
      if (p?.im) for (const [x, y] of m.celdas) lista.push({ y: (y + 1) * CELDA, f: () => g.drawImage(p.im!, x * CELDA, y * CELDA - 16, 16, 32) });
    } else {
      const p = pieza(m.id);
      if (!p?.im) continue;
      for (const q of autotile(m.celdas)) lista.push({ y: (q.y + 1) * CELDA, f: () => g.drawImage(p.im!, (q.tile % 8) * 16, Math.floor(q.tile / 8) * 16, 16, 16, q.x * CELDA, q.y * CELDA - 4, CELDA, CELDA) });
    }
  }
  for (const o of cap.objs) lista.push({ y: o.y, f: () => dibujarObj(g, a, d, o, t) });
  for (const animal of cap.fauna) lista.push({ y: animal.y + 0.25, f: () => dibujarFauna(g, a, animal, t) });
  for (const n of cap.npcs) { const pz = poseDe(n, t); lista.push({ y: pz.y + 0.5, f: () => dibujarNpc(g, a, n, t, op.elegido === n.id) }); }
  lista.sort((p, q) => p.y - q.y);
  for (const it of lista) it.f();
}

/** El habitante bajo un punto del lienzo (coordenadas de 960 × 640), o null. */
export function npcEn(niveles: Record<string, number>, lotes: number, x: number, y: number, t: number) {
  const cap = capitalDe(niveles, lotes);
  let mejor: { npc: Npc; texto: string; x: number; y: number; d: number } | null = null;
  for (const n of cap.npcs) {
    const p = poseDe(n, t);
    const dx = x - p.x, dy = y - (p.y - 14);
    const dist = Math.hypot(dx, dy * 0.7);
    if (dist < 14 && (!mejor || dist < mejor.d)) mejor = { npc: n, texto: p.texto, x: p.x, y: p.y, d: dist };
  }
  return mejor;
}
