import { SEA, alturaEn, nuevaCuadricula, llenarCuadricula, type Cuadricula } from "./terreno";
import { redes } from "./rutas";
import { decalesEn, objetosEn, type Obj } from "./objetos";
import { hash2, smooth, vnoise } from "./ruido";
import { MUNDO } from "./zonas";
import { rectanguloTocaTerritorio, type Circulo } from "./territorio";
import type { Sprites } from "./sprites";
import { crearLienzo, ctx2d, type Imagen, type Lienzo } from "./lienzo";

/**
 * Pinta un pedazo del mapa (256 x 256 texeles) a un nivel de detalle: suelo con
 * relieve, agua, ríos, caminos, puentes, campos, bosques, casas… Todo sale de las
 * funciones del terreno, así que dos pedazos vecinos siempre encajan.
 */

export const TEX = 256;

/** Territorios de clanes: dentro de ellos se talan árboles, matas y rocas (cada worker recibe su copia). */
let TERR: Circulo[] = [];
export function setTerritorios(c: Circulo[]) { TERR = c; }
const NATURAL = /^(sr:arbol|sv:tree|sv:bush|sv:rock|sv:stump|sv:tall_grass|sv:reeds|sv:mushrooms|sv:flowers|p:palma|p:acacia|p:muerto|p:frailejon|p:cactus)/;
const ARBOL_GRANDE = /^(sr:arbol|sv:tree|p:palma|p:acacia|p:muerto)/;
/** Margen visual para limpiar también copas y ramas que sobresalen de la línea territorial. */
export const margenDespeje = (kind: string) => ARBOL_GRANDE.test(kind) ? 14 : 8;
const talado = (T: Circulo[], o: { k: string; x: number; y: number }, mpt: number, w: number, h: number) => {
  if (!T.length || !NATURAL.test(o.k)) return false;
  // Se comprueba la huella visible completa del sprite, no solo el punto de apoyo.
  // Las copas que invaden el territorio también desaparecen del mapa.
  const margen = margenDespeje(o.k);
  const ancho = w * mpt, alto = h * mpt;
  return rectanguloTocaTerritorio(
    T,
    o.x - ancho * 0.48 - margen,
    o.y - alto * 0.96 - margen,
    o.x + ancho * 0.48 + margen,
    o.y - alto * 0.02 + margen,
  );
};
/** Metros por texel de cada nivel de detalle (el 0 coincide con los píxeles del arte). */
export const MPT = [0.14, 0.56, 2.24, 8.96, 35.84];
export const NLOD = MPT.length;
const G = [16, 24, 40, 56, 112];
export const tamano = (lod: number) => TEX * MPT[lod];
export const NCHUNK = MPT.map((_, l) => Math.ceil(MUNDO / tamano(l)));

/** Nivel de detalle que corresponde a un zoom (píxeles de pantalla por metro). */
export function elegirLod(z: number) {
  for (let l = NLOD - 1; l >= 0; l--) if (MPT[l] * z <= 1.5) return l;
  return 0;
}

export type Chunk = { lod: number; cx: number; cy: number; canvas: Imagen; brillo: Imagen | null; uso: number };

const grids: (Cuadricula | null)[] = [];
const gradX = new Float32Array(130 * 130);
const gradY = new Float32Array(130 * 130);
const mk = (w: number, h: number): Lienzo => crearLienzo(w, h);

const COSA = Math.cos(0.42), SINA = Math.sin(0.42);
const CAMPOS: [number, number, number][] = [[132, 184, 70], [208, 192, 100], [152, 114, 72], [160, 202, 98], [102, 160, 80], [214, 174, 88]];
const FLOR_COL: [number, number, number][] = [[244, 104, 150], [252, 222, 84], [255, 255, 255], [172, 112, 232], [255, 150, 70]];

const AGUA_RIO = new WeakMap<object, boolean[]>();
/** Tramos del río que caen dentro de un lago o del mar (se calcula una vez por río). */
function enAgua(rio: { pts: [number, number][] }): boolean[] {
  let r = AGUA_RIO.get(rio);
  if (!r) {
    r = rio.pts.slice(0, -1).map((a, i) => alturaEn((a[0] + rio.pts[i + 1][0]) / 2, (a[1] + rio.pts[i + 1][1]) / 2) < SEA - 0.01);
    AGUA_RIO.set(rio, r);
  }
  return r;
}

export function pintarChunk(lod: number, cx: number, cy: number, sp: Sprites): Chunk {
  const S = tamano(lod), mpt = MPT[lod];
  const x0 = cx * S, y0 = cy * S;
  const Gn = G[lod], n = Gn + 3, paso = S / Gn;
  const grid = (grids[lod] ??= nuevaCuadricula(n));
  llenarCuadricula(grid, x0 - paso, y0 - paso, paso, lod >= 3 ? 0 : 1);
  const { E, r: GR, g: GG, b: GB, bos, agr, nie, lav, flo, dun, pan, ter } = grid;
  for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) {
    const k = j * n + i;
    gradX[k] = (E[k + 1] - E[k - 1]) / (2 * paso);
    gradY[k] = (E[k + n] - E[k - n]) / (2 * paso);
  }

  const canvas = mk(TEX, TEX);
  const g = ctx2d(canvas);
  const img = g.createImageData(TEX, TEX);
  const d = img.data;
  let bril: ImageData | null = null;
  const fino = lod <= 1;
  const finoso = lod === 0;

  for (let ty = 0; ty < TEX; ty++) {
    const wy = y0 + (ty + 0.5) * mpt;
    const v = ((ty + 0.5) * mpt) / paso + 1;
    const j0 = Math.min(n - 2, Math.floor(v)), fv = v - j0;
    for (let tx = 0; tx < TEX; tx++) {
      const wx = x0 + (tx + 0.5) * mpt;
      const u = ((tx + 0.5) * mpt) / paso + 1;
      const i0 = Math.min(n - 2, Math.floor(u)), fu = u - i0;
      const k00 = j0 * n + i0, k10 = k00 + 1, k01 = k00 + n, k11 = k01 + 1;
      const w00 = (1 - fu) * (1 - fv), w10 = fu * (1 - fv), w01 = (1 - fu) * fv, w11 = fu * fv;
      const Ep = E[k00] * w00 + E[k10] * w10 + E[k01] * w01 + E[k11] * w11;
      let r: number, gr: number, b: number;
      const o = (ty * TEX + tx) * 4;
      if (Ep < SEA) {
        const dd = SEA - Ep;
        const t1 = smooth(0, 0.03, dd), t2 = smooth(0.02, 0.1, dd), t3 = smooth(0.08, 0.145, dd);
        r = 104 + (34 - 104) * t1; gr = 214 + (160 - 214) * t1; b = 214 + (200 - 214) * t1;
        r += (14 - r) * t2; gr += (86 - gr) * t2; b += (156 - b) * t2;
        r += (8 - r) * t3; gr += (58 - gr) * t3; b += (120 - b) * t3;
        const pn = pan[k00] * w00 + pan[k10] * w10 + pan[k01] * w01 + pan[k11] * w11;
        if (pn > 0.05) { const m = Math.min(0.75, pn * 0.9); r += (72 - r) * m; gr += (122 - gr) * m; b += (92 - b) * m; }
        if (lod <= 3) {
          // Espuma de la orilla y destellos (esta capa se anima aparte).
          const espuma = dd < 0.0042 ? 1 - dd / 0.0042 : 0;
          const brillo = fino && dd > 0.012 && hash2(tx + cx * TEX, ty + cy * TEX, 7 + lod) > 0.994 ? 0.8 : 0;
          const a = Math.max(espuma * 0.85, brillo);
          if (a > 0) {
            bril ??= new ImageData(TEX, TEX);
            const bo = o;
            bril.data[bo] = 255; bril.data[bo + 1] = 255; bril.data[bo + 2] = 255; bril.data[bo + 3] = a * 255;
          }
        }
      } else {
        r = GR[k00] * w00 + GR[k10] * w10 + GR[k01] * w01 + GR[k11] * w11;
        gr = GG[k00] * w00 + GG[k10] * w10 + GG[k01] * w01 + GG[k11] * w11;
        b = GB[k00] * w00 + GB[k10] * w10 + GB[k01] * w01 + GB[k11] * w11;
        const bo = bos[k00] * w00 + bos[k10] * w10 + bos[k01] * w01 + bos[k11] * w11;
        const ag = agr[k00] * w00 + agr[k10] * w10 + agr[k01] * w01 + agr[k11] * w11;
        const ni = nie[k00] * w00 + nie[k10] * w10 + nie[k01] * w01 + nie[k11] * w11;
        const la = lav[k00] * w00 + lav[k10] * w10 + lav[k01] * w01 + lav[k11] * w11;
        const fl = flo[k00] * w00 + flo[k10] * w10 + flo[k01] * w01 + flo[k11] * w11;
        const du = dun[k00] * w00 + dun[k10] * w10 + dun[k01] * w01 + dun[k11] * w11;
        const te = ter[k00] * w00 + ter[k10] * w10 + ter[k01] * w01 + ter[k11] * w11;
        const sx = gradX[k00] * w00 + gradX[k10] * w10 + gradX[k01] * w01 + gradX[k11] * w11;
        const sy = gradY[k00] * w00 + gradY[k10] * w10 + gradY[k01] * w01 + gradY[k11] * w11;
        const hh = finoso ? hash2((tx >> 1) + cx * 128, (ty >> 1) + cy * 128, 3) : hash2(tx + cx * TEX, ty + cy * TEX, 3 + lod);

        // Terrazas de café.
        if (te > 0.15) { const t = (Ep * 80) % 1; const k = 1 - te * 0.12 * (t < 0.2 ? 1 : 0); r *= k; gr *= k; b *= k; }
        // Dunas.
        if (du > 0.15) {
          const rg = Math.sin((wx * 0.6 + wy * 0.8) / 46 + 4 * vnoise(wx / 220, wy / 220, 95));
          const k = 1 + du * 0.11 * rg;
          r *= k; gr *= k; b *= k * (1 - du * 0.03 * rg);
        }
        // Flores.
        if (fl > 0.12) {
          if (fino) {
            const cel = finoso ? 0.42 : 1.7;
            const fx = Math.floor(wx / cel), fy = Math.floor(wy / cel);
            if (hash2(fx, fy, 55) < fl * (finoso ? 0.05 : 0.09)) { const c = FLOR_COL[Math.floor(hash2(fx, fy, 56) * FLOR_COL.length)]; r = c[0]; gr = c[1]; b = c[2]; }
          } else { r += (210 - r) * fl * 0.1; gr += (150 - gr) * fl * 0.1; b += (170 - b) * fl * 0.1; }
        }
        // Campos de cultivo.
        if (ag > 0.32) {
          const uu = wx * COSA + wy * SINA, vv = -wx * SINA + wy * COSA;
          const iu = Math.floor(uu / 120), iv = Math.floor(vv / 80);
          if (hash2(iu, iv, 91) < ag * 0.95) {
            const fu2 = uu / 120 - iu, fv2 = vv / 80 - iv;
            const tipo = Math.floor(hash2(iu, iv, 92) * CAMPOS.length);
            if (fu2 < 0.025 || fu2 > 0.975 || fv2 < 0.035 || fv2 > 0.965) { r = r * 0.55 + 160 * 0.45; gr = gr * 0.55 + 132 * 0.45; b = b * 0.55 + 92 * 0.45; }
            else {
              const c = CAMPOS[tipo];
              let s = 0.5;
              if (mpt < 1.7) s = 0.5 + 0.5 * Math.sin(((tipo % 2 ? uu : vv) * 1.35));
              const k = tipo === 3 ? 1 : 0.86 + 0.2 * s;
              const j = 0.94 + 0.12 * hash2(iu, iv, 93);
              r = r * 0.22 + c[0] * k * j * 0.78; gr = gr * 0.22 + c[1] * k * j * 0.78; b = b * 0.22 + c[2] * k * j * 0.78;
            }
          }
        }
        // Bosque: bajo las copas el suelo se oscurece (en los niveles lejanos las copas se pintan aquí).
        if (bo > 0.03) {
          let k: number;
          if (lod >= 2) { const c = vnoise(wx / 8, wy / 8, 96); k = 1 - bo * (0.26 + 0.34 * c); }
          else k = 1 - bo * 0.22;
          r *= k; gr *= k; b *= k;
        }
        // Playa.
        const bt = 1 - smooth(SEA + 0.002, SEA + 0.02, Ep);
        if (bt > 0) {
          const hum = 1 - smooth(SEA, SEA + 0.006, Ep);
          const sr = 236 - hum * 40, sg = 216 - hum * 40, sb = 156 - hum * 34;
          r += (sr - r) * bt; gr += (sg - gr) * bt; b += (sb - b) * bt;
        }
        // Lava y nieve.
        if (la > 0.02) { const m = Math.min(1, la); r += (255 - r) * m; gr += (96 + 90 * hash2(tx, ty, 9) * 0 + 70 * m - gr) * m; b += (24 - b) * m; }
        const rel = -sx * 0.62 - sy * 0.78;
        let sh = 1 + rel * 1500;
        sh = sh < 0.55 ? 0.55 : sh > 1.45 ? 1.45 : sh;
        if (ni > 0.02) {
          const m = Math.min(1, ni);
          r += (240 - r) * m; gr += (246 - gr) * m; b += (255 - b) * m;
          if (sh < 1) { r *= 0.85 + 0.15 * sh; gr *= 0.9 + 0.1 * sh; }
        }
        if (la < 0.3) { r *= sh; gr *= sh; b *= sh; }
        // Granulado fino.
        const gn = fino ? 0.95 + 0.1 * hh : 0.98 + 0.04 * hh;
        r *= gn; gr *= gn; b *= gn;
      }
      d[o] = r > 255 ? 255 : r; d[o + 1] = gr > 255 ? 255 : gr; d[o + 2] = b > 255 ? 255 : b; d[o + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);

  // ---- Vectores en metros: ríos, caminos, puentes y decorados del suelo.
  g.setTransform(1 / mpt, 0, 0, 1 / mpt, -x0 / mpt, -y0 / mpt);
  g.lineCap = "round";
  g.lineJoin = "round";
  const R = redes();
  // Solo las parcelas compradas despejan el bosque: el territorio base conserva su vegetación.
  const TC = TERR.filter((c) => (c.lote !== undefined || c.limpio) && c.x + c.r + 50 > x0 && c.x - c.r - 50 < x0 + S && c.y + c.r + 50 > y0 && c.y - c.r - 50 < y0 + S);
  const dentro = (px: number, py: number, m: number) => px > x0 - m && px < x0 + S + m && py > y0 - m && py < y0 + S + m;
  const trazo = (pts: [number, number][], ancho: number[], f: (i: number) => number, color: string, extra = 0, omitir?: boolean[]) => {
    g.strokeStyle = color;
    for (let i = 0; i < pts.length - 1; i++) {
      if (omitir?.[i]) continue;
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
      if (!dentro(ax, ay, 80) && !dentro(bx, by, 80)) continue;
      g.lineWidth = Math.max(f(i) * ancho[i] + extra, mpt * 1.1);
      g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
    }
  };
  for (const rio of R.rios) {
    // Donde el cauce ya es lago o mar no se dibuja: el agua del terreno hace de río y no queda orilla sobre el agua.
    const om = enAgua(rio);
    trazo(rio.pts, rio.ancho, () => 1, "#9a8458", 7, om);
    trazo(rio.pts, rio.ancho, () => 1, "#3fa2d2", 0, om);
    trazo(rio.pts, rio.ancho, () => 0.5, "#78cfe8", 0, om);
  }
  for (const c of R.caminos) {
    trazo(c.pts, c.ancho, () => 1, "#8e7248", 2.6);
    trazo(c.pts, c.ancho, () => 1, c.principal ? "#d2b583" : "#c8a874");
  }
  const dec = lod <= 3 ? decalesEn(x0, y0, x0 + S, y0 + S, lod <= 2) : [];
  for (const dd of dec) {
    if (!dentro(dd.x, dd.y, 110)) continue;
    if (dd.t === "pad") {
      // Estas marcas representan plazas donde podría fundarse otro clan.
      // Si cualquier parte de la plaza ya pertenece a un territorio (incluidas
      // parcelas compradas aunque aún no exista una fortaleza allí), desaparece.
      // La misma geometría se usa en el servidor para impedir una fundación encima.
      if (rectanguloTocaTerritorio(TERR, dd.x - dd.r, dd.y - dd.r * 0.74, dd.x + dd.r, dd.y + dd.r * 0.74)) continue;
      g.fillStyle = "rgba(170,142,92,0.42)";
      g.beginPath(); g.ellipse(dd.x, dd.y, dd.r, dd.r * 0.74, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = "rgba(196,170,120,0.40)";
      g.beginPath(); g.ellipse(dd.x, dd.y, dd.r * 0.72, dd.r * 0.52, 0, 0, Math.PI * 2); g.fill();
      if (lod <= 2) { g.setLineDash([4, 3.5]); g.lineWidth = 1.1; g.strokeStyle = "rgba(96,72,40,0.55)"; g.beginPath(); g.ellipse(dd.x, dd.y, dd.r * 0.96, dd.r * 0.72, 0, 0, Math.PI * 2); g.stroke(); g.setLineDash([]); }
    } else if (dd.t === "plaza") {
      g.fillStyle = "#c9c2ac"; g.beginPath(); g.arc(dd.x, dd.y, dd.r, 0, Math.PI * 2); g.fill();
      g.lineWidth = 1.4; g.strokeStyle = "#8e866e"; g.stroke();
      g.fillStyle = "#d8d2bd"; g.beginPath(); g.arc(dd.x, dd.y, dd.r * 0.6, 0, Math.PI * 2); g.fill();
    } else if (dd.t === "muelle") {
      g.save();
      g.translate(dd.x, dd.y); g.rotate(dd.ang);
      g.fillStyle = "#7c5530"; g.fillRect(0, -dd.ancho / 2 - 0.5, dd.largo, dd.ancho + 1);
      g.fillStyle = "#a47a47"; g.fillRect(0, -dd.ancho / 2, dd.largo, dd.ancho);
      g.strokeStyle = "#6d4a2a"; g.lineWidth = 0.35;
      for (let p = 1.2; p < dd.largo; p += 1.3) { g.beginPath(); g.moveTo(p, -dd.ancho / 2); g.lineTo(p, dd.ancho / 2); g.stroke(); }
      g.fillStyle = "#4e3520";
      for (let p = 2; p < dd.largo; p += 7) { g.fillRect(p, -dd.ancho / 2 - 1.1, 1.1, 1.1); g.fillRect(p, dd.ancho / 2, 1.1, 1.1); }
      g.restore();
    }
  }
  for (const p of R.puentes) {
    if (!dentro(p.x, p.y, 60)) continue;
    g.save();
    g.translate(p.x, p.y); g.rotate(p.ang);
    g.fillStyle = "#5f4129"; g.fillRect(-p.largo / 2 - 0.6, -p.ancho / 2 - 1, p.largo + 1.2, p.ancho + 2);
    g.fillStyle = "#a47a47"; g.fillRect(-p.largo / 2, -p.ancho / 2, p.largo, p.ancho);
    g.strokeStyle = "#6d4a2a"; g.lineWidth = 0.35;
    for (let q = -p.largo / 2 + 1.2; q < p.largo / 2; q += 1.3) { g.beginPath(); g.moveTo(q, -p.ancho / 2); g.lineTo(q, p.ancho / 2); g.stroke(); }
    g.fillStyle = "#3f2c1b"; g.fillRect(-p.largo / 2, -p.ancho / 2 - 0.9, p.largo, 0.9); g.fillRect(-p.largo / 2, p.ancho / 2, p.largo, 0.9);
    g.restore();
  }

  // ---- Objetos (en texeles).
  g.setTransform(1, 0, 0, 1, 0, 0);
  if (lod <= 3) {
    const objs: Obj[] = objetosEn(x0, y0, x0 + S, y0 + S, 44, lod <= 2);
    objs.sort((a, b) => a.y - b.y);
    const items: { s: Lienzo; x: number; y: number; k: string }[] = [];
    for (const ob of objs) {
      const grande = ob.k.startsWith("sr:casa") || ob.k.startsWith("vb:") || ob.k === "p:piramide" || ob.k === "p:torre" || ob.k === "p:cueva" || ob.k === "p:bocamina" || ob.k === "p:arco" || ob.k === "p:cascada";
      if (lod === 3 && !grande) continue;
      const s = sp.escalado(ob.k, mpt, Math.floor(hash2(Math.round(ob.x), Math.round(ob.y), 3) * 3));
      if (!s) continue;
      if (lod === 2 && !grande && s.width < 4 && s.height < 4) continue;
      if (talado(TC, ob, mpt, s.width, s.height)) continue;
      const px = (ob.x - x0) / mpt, py = (ob.y - y0) / mpt;
      // El sprite crece hacia arriba desde su base: toca este pedazo si la base está dentro o hasta una altura por debajo.
      if (px < -s.width / 2 || px > TEX + s.width / 2 || py < 0 || py > TEX + s.height) continue;
      items.push({ s, x: px, y: py, k: ob.k });
    }
    // Sombras primero, para que ningún objeto quede tapado por la sombra del vecino.
    g.fillStyle = "rgba(10,24,12,0.24)";
    for (const it of items) {
      const arbol = it.k.includes("tree") || it.k.startsWith("sr:arbol") || it.k === "p:palma" || it.k === "p:acacia" || it.k === "p:muerto";
      const casa = it.k.startsWith("sr:casa") || it.k.startsWith("vb:");
      if (!arbol && !casa && it.s.width < 10) continue;
      const rx = it.s.width * (arbol ? 0.34 : 0.46), ry = Math.max(1, it.s.width * (arbol ? 0.12 : 0.07));
      g.beginPath(); g.ellipse(it.x + (arbol ? it.s.width * 0.06 : 0), it.y - ry * 0.3, rx, ry, 0, 0, Math.PI * 2); g.fill();
    }
    for (const it of items) g.drawImage(it.s, Math.round(it.x - it.s.width / 2), Math.round(it.y - it.s.height));
  }

  // Capa de espuma y destellos (animada al dibujar).
  let brillo: Lienzo | null = null;
  if (bril) { brillo = mk(TEX, TEX); ctx2d(brillo).putImageData(bril, 0, 0); }
  return { lod, cx, cy, canvas, brillo, uso: 0 };
}
