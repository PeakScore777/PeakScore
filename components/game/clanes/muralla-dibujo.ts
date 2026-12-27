import { imagen } from "@/lib/game/clanes/constructor/render";
import { PERFILES_MURO, elevacionMuro, filasMuro, celdasMuro, celdasConCaraLateral, type CeldaMuro, type FilaMuro, type PerfilMuro } from "@/lib/game/clanes/muralla-geometria";

/**
 * Royal Kingdom 6.1 — muralla con volumen. Cada celda de la masa del lienzo es una losa de adarve elevada sobre el suelo.
 * Los píxeles salen de las piezas modulares de torre de CastleKingdom (remate con almenas, repisa, sillería y zócalo), recortadas
 * a 16 px; nada de la masa se pinta ya como suelo. La paleta es la de esas mismas piezas.
 */
const MUR = "/game/el-dorado/clanes/muralla";
const P = { claro: "#dfe2e8", medio: "#a2a7b5", sombra: "#6b6f80", oscuro: "#3d3d4f", borde: "#2b1e2f" } as const;

export type TilesMuro = {
  losas: HTMLCanvasElement[]; trasera: HTMLCanvasElement; frente: HTMLCanvasElement; repisa: HTMLCanvasElement;
  caras: HTMLCanvasElement[]; lado: HTMLCanvasElement; ladoEspejo: HTMLCanvasElement; perfil: PerfilMuro;
};
const CACHE = new Map<string, TilesMuro>();

function lienzo(w: number, h: number) { const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d")!; g.imageSmoothingEnabled = false; return { c, g }; }

/** Hornea (una vez) los tiles de 16 px de una muralla; null mientras las imágenes de torre cargan. */
export function tilesMuro(oscuro: boolean, indicePerfil: 0 | 1 | 2 | 3): TilesMuro | null {
  const clave = `${oscuro ? "o" : "c"}${indicePerfil}`;
  const hecho = CACHE.get(clave);
  if (hecho) return hecho;
  const top = imagen(`${MUR}/square_tower_light_top_battlements_32x32.png`), mid = imagen(`${MUR}/square_tower_light_mid_32x16.png`), base = imagen(`${MUR}/square_tower_light_base_32x32.png`);
  if (!top || !mid || !base) return null;
  const perfil = PERFILES_MURO[indicePerfil];
  const filtro = oscuro ? "brightness(0.62) contrast(1.12) saturate(0.85)" : "none";
  const tono = (hex: string) => { if (!oscuro) return hex; const n = parseInt(hex.slice(1), 16); const f = (v: number) => Math.round(v * 0.62); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };

  // Losa del adarve: piedra media con juntas de lajas (dos variantes, sin repetir el dibujo de celdas contiguas).
  const losas = [0, 1].map((v) => {
    const { c, g } = lienzo(16, 16);
    g.fillStyle = tono(P.medio); g.fillRect(0, 0, 16, 16);
    g.fillStyle = tono(P.sombra);
    g.fillRect(0, v ? 7 : 8, 16, 1);
    g.fillRect(v ? 5 : 10, 0, 1, v ? 7 : 8); g.fillRect(v ? 12 : 3, v ? 8 : 9, 1, 7);
    g.fillStyle = tono(P.claro); g.fillRect(v ? 6 : 11, 1, 2, 1); g.fillRect(v ? 2 : 4, 10, 2, 1);
    return c;
  });
  // Parapeto visto desde atrás (muro norte): dientes de almena con su cara oscura.
  const trasera = (() => {
    const { c, g } = lienzo(16, 6);
    g.fillStyle = tono(P.borde); g.fillRect(0, 0, 16, 1);
    for (let x = 0; x < 16; x += 4) { g.fillStyle = tono(P.sombra); g.fillRect(x, 1, 2, 3); g.fillStyle = tono(P.oscuro); g.fillRect(x + 2, 1, 2, 3); }
    g.fillStyle = tono(P.borde); g.fillRect(0, 4, 16, 1);
    g.fillStyle = tono(P.oscuro); g.fillRect(0, 5, 16, 1);
    return c;
  })();
  // Parapeto de frente (muro sur): filas 0–11 del remate de torre, con sus almenas.
  const frente = (() => { const { c, g } = lienzo(16, perfil.parapeto); g.filter = filtro; g.drawImage(top, 8, 0, 16, perfil.parapeto, 0, 0, 16, perfil.parapeto); return c; })();
  // Repisa: filas 12–16 del remate (voladizo con remaches).
  const repisa = (() => { const { c, g } = lienzo(16, perfil.repisa); g.filter = filtro; g.drawImage(top, 8, 12, 16, perfil.repisa, 0, 0, 16, perfil.repisa); return c; })();
  // Cara de sillería: ladrillo del cuerpo de torre + zócalo de piedra con remaches; la última variante lleva aspillera (cuerpo medio).
  const ladrillo = perfil.cara - 7;
  // Las murallas altas apilan hiladas de 12 px; en los edificios (palacio) cada hilada alterna ventana (cuerpo medio) y sillería lisa.
  const caras = [2, 10, 13, 6].map((sx, i) => {
    const { c, g } = lienzo(16, perfil.cara); g.filter = filtro;
    for (let y = 0, k = 0; y < ladrillo; y += 12, k++) {
      const h = Math.min(12, ladrillo - y);
      if (i === 3 && (indicePerfil < 2 || k % 2 === 1)) g.drawImage(mid, sx, 0, 16, h, 0, y, 16, h);
      else g.drawImage(base, [2, 10, 13][(i + k) % 3], 2, 16, h, 0, y, 16, h);
    }
    g.drawImage(base, sx, 25, 16, 7, 0, ladrillo, 16, 7);
    return c;
  });
  // Parapeto lateral (este/oeste libres): borde oscuro, canto claro y cara de sombra, de 3 px.
  const lado = (() => {
    const { c, g } = lienzo(3, 16);
    g.fillStyle = tono(P.borde); g.fillRect(0, 0, 1, 16);
    g.fillStyle = tono(P.claro); g.fillRect(1, 0, 1, 16);
    g.fillStyle = tono(P.sombra); g.fillRect(2, 0, 1, 16);
    for (let y = 2; y < 16; y += 4) { g.fillStyle = tono(P.oscuro); g.fillRect(1, y, 2, 1); }
    return c;
  })();
  const ladoEspejo = (() => { const { c, g } = lienzo(3, 16); g.translate(3, 0); g.scale(-1, 1); g.drawImage(lado, 0, 0); return c; })();
  const r: TilesMuro = { losas, trasera, frente, repisa, caras, lado, ladoEspejo, perfil };
  CACHE.set(clave, r);
  return r;
}

export type DatosMuralla = { filas: FilaMuro[]; oscuro: boolean; indice: 0 | 1 | 2 | 3; celdas: CeldaMuro[] };
const DATOS = new WeakMap<object, DatosMuralla>();
/** Datos de planta de un lienzo, calculados una vez por lienzo (la masa de un Capital cacheado no cambia). */
export function datosMuralla(lienzo: { muro: readonly (readonly [number, number])[]; oscuro: boolean }, indice: 0 | 1 | 2 | 3): DatosMuralla {
  const hit = DATOS.get(lienzo);
  if (hit) return hit;
  const celdas = celdasMuro(lienzo.muro);
  const d = { filas: filasMuro(celdas), oscuro: lienzo.oscuro, indice, celdas };
  DATOS.set(lienzo, d);
  return d;
}

/** Dibuja una fila de planta de la muralla: losa, parapetos, repisa y cara de sillería de cada celda. */
export function dibujarFilaMuralla(g: CanvasRenderingContext2D, fila: FilaMuro, t: TilesMuro, antesCara?: (c: CeldaMuro) => void) {
  const elev = elevacionMuro(t.perfil), p = t.perfil;
  for (const c of fila.celdas) {
    const X = c.x * 16, Y0 = c.y * 16 - elev;
    g.drawImage(t.losas[(c.v & 1)], X, Y0);
    if (c.n) g.drawImage(t.trasera, X, Y0);
    if (c.o) g.drawImage(t.lado, X, Y0);
    if (c.e) g.drawImage(t.ladoEspejo, X + 13, Y0);
  }
  for (const c of fila.celdas) {
    if (!c.s) continue;
    const X = c.x * 16, Y0 = c.y * 16 - elev;
    const variante = (c.v >>> 3) % 7 === 0 ? 3 : (c.v >>> 5) % 3;
    g.drawImage(t.frente, X, Y0 + 16 - p.parapeto);
    g.drawImage(t.repisa, X, Y0 + 16);
    g.drawImage(t.caras[variante], X, Y0 + 16 + p.repisa);
    g.fillStyle = P.borde;
    if (c.o) g.fillRect(X, Y0 + 16, 1, p.repisa + p.cara);
    if (c.e) g.fillRect(X + 15, Y0 + 16, 1, p.repisa + p.cara);
    antesCara?.(c);
  }
  // Las caras este/oeste se giran 90 grados: una muralla vertical también tiene altura y una fachada visible,
  // no una hilera de losas cenitales. Las esquinas dibujan ambas caras y cierran el volumen.
  for (const c of celdasConCaraLateral(fila.celdas)) {
    const X = c.x * 16, Y0 = c.y * 16 - elev;
    const variante = (c.v >>> 3) % 7 === 0 ? 3 : (c.v >>> 5) % 3;
    const cara = (este: boolean) => {
      g.save();
      if (este) { g.translate(X + 16, Y0 + 16); g.rotate(-Math.PI / 2); }
      else { g.translate(X, Y0); g.rotate(Math.PI / 2); }
      g.drawImage(t.frente, 0, 0, 16, p.parapeto);
      g.drawImage(t.repisa, 0, p.parapeto, 16, p.repisa);
      g.drawImage(t.caras[variante], 0, p.parapeto + p.repisa, 16, p.cara);
      g.restore();
      antesCara?.(c);
    };
    if (c.e) cara(true);
    if (c.o) cara(false);
  }
}

const DATOS_B = new WeakMap<object, DatosMuralla>();
/** Planta de un bloque del palacio (rectángulo de celdas), calculada una vez por bloque. */
export function datosBloque(b: { x0: number; y0: number; x1: number; y1: number; perfil: 2 | 3; oscuro: boolean }): DatosMuralla {
  const hit = DATOS_B.get(b);
  if (hit) return hit;
  const masa: [number, number][] = [];
  for (let y = b.y0; y <= b.y1; y++) for (let x = b.x0; x <= b.x1; x++) masa.push([x, y]);
  const celdas = celdasMuro(masa), d = { filas: filasMuro(celdas), oscuro: b.oscuro, indice: b.perfil, celdas };
  DATOS_B.set(b, d);
  return d;
}
