import { hash2, makeCanvas, mix, noise2, px, seeded } from "@/lib/game/world/pixel";
import { FUENTE, LH, LW, PORTALES, type Portal } from "./lobby-mapa";

/**
 * Arte de la Arena de Duelos. Usa el mismo arte de El Dorado (fuente, puestos,
 * árboles, faroles, banderas de StarterVillage / Serene Village / Pipoya) y
 * pinta con código lo que no existe en esos paquetes: adoquines, alfombra,
 * arcos de portal, llamas y estatuas. Nada de modelos 3D ni arte de otro estilo.
 */
type Edificio = { image: string; w: number; h: number; frames: number };
type Deco = { image: string; w: number; h: number; frames: number; fps: number };
type Manifest = { village: { buildings: Record<string, Edificio> }; deco: Record<string, Deco>; tiles: { image: string; size: number } };

export type ArteLobby = {
  m: Manifest;
  edificios: Record<string, HTMLImageElement>;
  deco: Record<string, HTMLImageElement>;
  tiles: HTMLImageElement;
};

const imagenes = new Map<string, Promise<HTMLImageElement>>();
function cargar(src: string) {
  let p = imagenes.get(src);
  if (!p) {
    p = new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(`No cargó ${src}`));
      img.src = src;
    });
    imagenes.set(src, p);
  }
  return p;
}

const EDIFICIOS = ["fountain_anim", "market_stall_bread", "market_stall_green", "market_stall_fruit"];
const DECO = ["lamp_post", "notice_board", "tree_round_blossom", "tree_oak", "bench", "barrel", "barrel_apples", "crate", "planter_box", "bush_green", "bush_flowers_pink", "bush_flowers_yellow", "bush_round", "flowers_red", "flowers_mixed", "flowers_white_yellow", "flowers_blue", "rock_small", "rock_mossy", "flower_pot_red", "flower_pot_yellow", "stepping_stones", "sack_grain", "fence_h"];

let manifestP: Promise<Manifest> | null = null;
export async function cargarArteLobby(): Promise<ArteLobby> {
  manifestP ??= fetch("/game/el-dorado/manifest.json").then((r) => r.json() as Promise<Manifest>);
  const m = await manifestP;
  const [edi, dec, tiles] = await Promise.all([
    Promise.all(EDIFICIOS.map(async (n) => [n, await cargar(m.village.buildings[n].image)] as const)),
    Promise.all(DECO.map(async (n) => [n, await cargar(m.deco[`sv:${n}`]?.image ?? m.deco[n]?.image).catch(() => null)] as const)),
    cargar(m.tiles.image),
  ]);
  return { m, edificios: Object.fromEntries(edi), deco: Object.fromEntries(dec.filter(([, i]) => i) as [string, HTMLImageElement][]), tiles };
}

function meta(a: ArteLobby, n: string) { return a.m.deco[`sv:${n}`] ?? a.m.deco[n]; }

export function dibujarDeco(g: CanvasRenderingContext2D, a: ArteLobby, n: string, cx: number, base: number, frame = 0, escala = 1) {
  const img = a.deco[n];
  const d = meta(a, n);
  if (!img || !d) return;
  const f = d.frames > 1 ? frame % d.frames : 0;
  g.drawImage(img, f * d.w, 0, d.w, d.h, Math.round(cx - (d.w * escala) / 2), Math.round(base - d.h * escala), Math.round(d.w * escala), Math.round(d.h * escala));
}

export function dibujarEdificio(g: CanvasRenderingContext2D, a: ArteLobby, n: string, cx: number, base: number, frame = 0, escala = 1) {
  const b = a.m.village.buildings[n];
  const img = a.edificios[n];
  if (!b || !img) return;
  const f = b.frames > 1 ? frame % b.frames : 0;
  g.drawImage(img, f * b.w, 0, b.w, b.h, Math.round(cx - (b.w * escala) / 2), Math.round(base - b.h * escala), Math.round(b.w * escala), Math.round(b.h * escala));
}

// ------------------------------------------------------------------ utilidades de pixel
const PIEDRA = ["#6a5d4c", "#7c6e5a", "#8d7e68", "#a08f77", "#b3a186"];
const PASTO = ["#2f6a2c", "#3b7f32", "#4b963a", "#5daa44", "#74bf52"];

function discoFilas(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string, soloArriba = false) {
  for (let dy = soloArriba ? -r : -r; dy <= (soloArriba ? 0 : r); dy++) {
    const hw = Math.floor(Math.sqrt(r * r - dy * dy));
    g.fillStyle = color;
    g.fillRect(cx - hw, cy + dy, hw * 2, 1);
  }
}

function tile(g: CanvasRenderingContext2D, a: ArteLobby, c: number, r: number, x: number, y: number) {
  g.drawImage(a.tiles, c * 16, r * 16, 16, 16, x, y, 16, 16);
}
const STONE = [[0, 31], [3, 31], [4, 31]] as const;
const STONE_BASE = [[0, 32], [3, 32], [4, 32]] as const;
const COPING = [[0, 27], [1, 27]] as const;

// ------------------------------------------------------------------ suelo
export const MURO = { y0: 52, y1: 180 };

/** Pinta el suelo completo de la plaza (una sola vez). */
export function hornearSuelo(a: ArteLobby): HTMLCanvasElement {
  const { canvas, g } = makeCanvas(LW, LH);
  const rnd = seeded(20261222);
  // Cielo oscuro detrás de la muralla y pasto
  g.fillStyle = "#17102a";
  g.fillRect(0, 0, LW, MURO.y0 + 8);
  for (let y = MURO.y0 - 8; y < LH; y += 2) {
    for (let x = 0; x < LW; x += 2) {
      const n = noise2(x / 18, y / 18, 3) * 0.7 + hash2(x, y, 7) * 0.3;
      g.fillStyle = PASTO[Math.min(4, Math.floor(n * 5))];
      g.fillRect(x, y, 2, 2);
    }
  }
  // Adoquines de la plaza
  const X0 = 58, X1 = LW - 58, Y0 = MURO.y1, Y1 = LH - 20;
  for (let y = Y0; y < Y1; ) {
    const h = 9 + Math.floor(rnd() * 3);
    let x = X0 - Math.floor(rnd() * 14);
    while (x < X1) {
      const w = 13 + Math.floor(rnd() * 9);
      const tono = Math.floor((noise2(x / 40, y / 40, 11) * 0.6 + rnd() * 0.4) * 5);
      const cx0 = Math.max(X0, x), cx1 = Math.min(X1, x + w);
      if (cx1 > cx0) {
        g.fillStyle = PIEDRA[Math.min(4, tono)];
        g.fillRect(cx0, y, cx1 - cx0 - 1, Math.min(h, Y1 - y) - 1);
        g.fillStyle = "rgba(255,255,255,0.16)";
        g.fillRect(cx0, y, cx1 - cx0 - 1, 1);
        g.fillStyle = "rgba(0,0,0,0.2)";
        g.fillRect(cx0, y + Math.min(h, Y1 - y) - 2, cx1 - cx0 - 1, 1);
        g.fillStyle = "#3d352b";
        g.fillRect(cx1 - 1, y, 1, Math.min(h, Y1 - y));
      }
      x += w;
    }
    g.fillStyle = "#3d352b";
    g.fillRect(X0, y + h - 1, X1 - X0, 1);
    y += h;
  }
  // Borde irregular: matas de pasto que invaden la piedra
  for (let i = 0; i < 520; i++) {
    const lado = rnd();
    let x: number, y: number;
    if (lado < 0.3) { x = X0 + rnd() * 26; y = Y0 + rnd() * (Y1 - Y0); }
    else if (lado < 0.6) { x = X1 - rnd() * 26; y = Y0 + rnd() * (Y1 - Y0); }
    else { x = X0 + rnd() * (X1 - X0); y = Y1 - rnd() * 16; }
    const k = Math.floor(rnd() * 4);
    px(g, Math.round(x), Math.round(y), PASTO[k], 2 + Math.floor(rnd() * 3), 2);
  }
  // Anillo de la fuente: piedra clara con rayos
  const fx = FUENTE.x, fy = FUENTE.y + 6;
  for (let dy = -96; dy <= 96; dy += 1) {
    for (let dx = -96; dx <= 96; dx += 1) {
      const d = Math.hypot(dx, dy * 1.18);
      if (d > 96 || d < 62) continue;
      const ang = Math.atan2(dy, dx);
      const rayo = Math.abs(((ang * 24) / Math.PI) % 1) < 0.07;
      const anillo = Math.abs(d - 79) < 1;
      g.fillStyle = rayo || anillo ? "#7a6a52" : (Math.floor(d / 6) + Math.floor((ang * 12) / Math.PI)) % 2 ? "#c2b090" : "#b3a07f";
      g.fillRect(fx + dx, fy + dy, 1, 1);
    }
  }
  // Alfombra roja: del portón del sur hasta la fuente y de la fuente a los portales
  const alfombra = (x0: number, y0: number, x1: number, y1: number) => {
    g.fillStyle = "#c8a02a";
    g.fillRect(x0 - 3, y0, x1 - x0 + 6, y1 - y0);
    g.fillStyle = "#8f1d28";
    g.fillRect(x0, y0, x1 - x0, y1 - y0);
    for (let y = y0; y < y1; y += 8) { g.fillStyle = "rgba(255,120,120,0.16)"; g.fillRect(x0 + 2, y, x1 - x0 - 4, 2); }
    g.fillStyle = "#c8a02a";
    g.fillRect(x0 + 3, y0, 1, y1 - y0);
    g.fillRect(x1 - 4, y0, 1, y1 - y0);
  };
  alfombra(LW / 2 - 20, FUENTE.y + 100, LW / 2 + 20, LH - 18);
  alfombra(LW / 2 - 20, MURO.y1 - 2, LW / 2 + 20, FUENTE.y - 98);

  // Muralla trasera con almenas (tiles de piedra de Pipoya)
  const filas = Math.round((MURO.y1 - MURO.y0 - 8) / 16);
  for (let i = 0; i * 16 < LW - 40; i++) {
    const x = 20 + i * 16;
    tile(g, a, COPING[i % 2][0], COPING[i % 2][1], x, MURO.y0 - 10);
    for (let r = 0; r < filas; r++) {
      const t = r === filas - 1 ? STONE_BASE[(i + r) % 3] : STONE[(i * 7 + r) % 3];
      tile(g, a, t[0], t[1], x, MURO.y0 + 6 + r * 16);
    }
  }
  // Torres de las esquinas
  for (const tx of [20, LW - 20 - 64]) {
    g.fillStyle = "#6c5f4e"; g.fillRect(tx, MURO.y0 - 40, 64, 40);
    for (let i = 0; i < 4; i++) tile(g, a, COPING[i % 2][0], COPING[i % 2][1], tx + i * 16, MURO.y0 - 50);
    for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++) tile(g, a, STONE[(i + r) % 3][0], STONE[(i + r) % 3][1], tx + i * 16, MURO.y0 - 36 + r * 16);
    g.fillStyle = "#17102a"; g.fillRect(tx + 26, MURO.y0 - 28, 12, 18); g.fillStyle = "#ffc86a"; g.fillRect(tx + 29, MURO.y0 - 24, 6, 10);
  }
  // Murallas laterales bajas
  for (const sx of [20, LW - 56]) {
    for (let y = MURO.y1; y < LH - 40; y += 16) {
      const k = Math.floor(y / 16);
      tile(g, a, STONE[k % 3][0], STONE[k % 3][1], sx, y);
      tile(g, a, STONE[(k + 1) % 3][0], STONE[(k + 1) % 3][1], sx + 16, y);
    }
    g.fillStyle = "rgba(0,0,0,0.25)"; g.fillRect(sx + (sx < 100 ? 32 : 0), MURO.y1, 4, LH - 40 - MURO.y1);
  }
  // Pasto exterior más oscuro para dar fondo a las murallas laterales
  g.fillStyle = "rgba(10,20,10,0.35)";
  g.fillRect(0, MURO.y1, 20, LH - MURO.y1);
  g.fillRect(LW - 20, MURO.y1, 20, LH - MURO.y1);

  // Estandartes de tela sobre cada portal (pintados en el muro)
  for (const p of PORTALES) estandarte(g, p.x, MURO.y0 + 10, p.color);
  // Flores y arbustos pequeños en el borde del pasto (decoración fija)
  const flores = ["flowers_red", "flowers_mixed", "flowers_white_yellow", "flowers_blue", "bush_flowers_pink", "bush_flowers_yellow", "bush_green", "rock_small"];
  for (let i = 0; i < 70; i++) {
    const lado = i % 2 === 0;
    const x = lado ? 22 + rnd() * 34 : LW - 56 + rnd() * 34;
    const y = MURO.y1 + 20 + rnd() * (LH - MURO.y1 - 70);
    dibujarDeco(g, a, flores[Math.floor(rnd() * flores.length)], x, y, 0, 0.8);
  }
  // Muro bajo del sur con el portón de la alfombra
  for (let i = 0; i * 16 < LW - 40; i++) {
    const x = 20 + i * 16;
    if (x > LW / 2 - 40 && x < LW / 2 + 32) continue;
    tile(g, a, COPING[i % 2][0], COPING[i % 2][1], x, LH - 30);
    tile(g, a, STONE_BASE[i % 3][0], STONE_BASE[i % 3][1], x, LH - 18);
  }
  return canvas;
}

function estandarte(g: CanvasRenderingContext2D, cx: number, y: number, acento: string) {
  g.fillStyle = "#4a2f18"; g.fillRect(cx - 17, y - 4, 34, 3);
  g.fillStyle = "#e8c55a"; g.fillRect(cx - 19, y - 5, 3, 5); g.fillRect(cx + 16, y - 5, 3, 5);
  for (let i = 0; i < 52; i++) {
    const cola = i > 44 ? Math.abs(i - 48) : 0;
    const w = 26 - (i > 44 ? (i - 44) * 0 : 0);
    g.fillStyle = i % 8 < 1 ? "#6e0f1a" : "#a3202d";
    g.fillRect(cx - 13, y + i, 26, 1);
    if (i > 44) { g.clearRect(cx - 3, y + i, 6, 1); void w; void cola; }
  }
  g.fillStyle = "#6e0f1a"; g.fillRect(cx - 13, y, 2, 50); g.fillRect(cx + 11, y, 2, 50);
  // Espadas cruzadas doradas
  g.strokeStyle = "#ffd23f"; g.lineWidth = 2; g.lineCap = "butt";
  g.beginPath(); g.moveTo(cx - 8, y + 12); g.lineTo(cx + 8, y + 32); g.moveTo(cx + 8, y + 12); g.lineTo(cx - 8, y + 32); g.stroke();
  px(g, cx - 3, y + 21, acento, 6, 4);
  px(g, cx - 2, y + 22, "#ffffff", 4, 2);
}

// ------------------------------------------------------------------ llamas y estatuas (dinámicas)
export function llama(g: CanvasRenderingContext2D, x: number, y: number, t: number, escala = 1) {
  const f = Math.sin(t * 13 + x) * 1.2;
  const w = (n: number) => Math.round(n * escala);
  px(g, x - w(3), y - w(5), "#c2410c", w(6), w(5));
  px(g, x - w(2) + Math.round(f * 0.3), y - w(9), "#ff7a1f", w(4), w(6));
  px(g, x - w(1) + Math.round(f * 0.6), y - w(12 + f * 0.4), "#ffb21e", w(2), w(6));
  px(g, x - Math.round(escala / 2), y - w(8), "#fff2a8", Math.max(1, w(1)), w(3));
}

export function antorcha(g: CanvasRenderingContext2D, x: number, base: number, t: number) {
  px(g, x - 1, base - 20, "#4a2f18", 3, 20);
  px(g, x - 3, base - 22, "#2b1a0a", 7, 4);
  llama(g, x, base - 22, t);
  const r = 18 + Math.sin(t * 9 + x) * 2;
  const grad = g.createRadialGradient(x, base - 30, 1, x, base - 30, r);
  grad.addColorStop(0, "rgba(255,170,60,0.28)"); grad.addColorStop(1, "rgba(255,170,60,0)");
  g.fillStyle = grad; g.fillRect(x - r, base - 30 - r, r * 2, r * 2);
}

export function estatua(g: CanvasRenderingContext2D, x: number, base: number) {
  px(g, x - 11, base - 10, "#5d5143", 22, 10); px(g, x - 11, base - 10, "#8d7e68", 22, 2); px(g, x - 13, base - 12, "#a08f77", 26, 3);
  px(g, x - 6, base - 34, "#9aa3b5", 12, 22); px(g, x - 6, base - 34, "#d4dae6", 3, 22); px(g, x + 3, base - 34, "#6b7384", 3, 22);
  px(g, x - 5, base - 46, "#aab3c5", 10, 12); px(g, x - 5, base - 46, "#e0e5ef", 3, 12); px(g, x - 3, base - 40, "#1a1426", 6, 2);
  px(g, x - 1, base - 52, "#b3202a", 2, 6);
  px(g, x - 10, base - 32, "#8a93a6", 4, 14); px(g, x + 6, base - 32, "#8a93a6", 4, 14);
  px(g, x + 9, base - 46, "#cdd5e2", 2, 28); px(g, x + 7, base - 28, "#ffd23f", 6, 2);
}

// ------------------------------------------------------------------ portales
const ESTADO_FONDO = "#3b3126";

/** `dentro`: una cabeza por jugador que ya está en la sala de este portal (null si aún no cargó su avatar). */
export type EstadoPortal = { izq: (HTMLCanvasElement | null)[]; der: (HTMLCanvasElement | null)[]; buscando: boolean; cerca: boolean };

/** Marco de piedra de un portal (se dibuja una vez y se reutiliza). Origen: centro de la base, en (50, 142). */
export function hornearMarco(): HTMLCanvasElement {
  const { canvas, g } = makeCanvas(100, 150);
  const bx = 50, by = 142, ph = 70, R = 42, r = 32;
  const cy = by - ph;
  g.fillStyle = "#8b7c66";
  g.fillRect(bx - R, cy, R * 2, ph);
  discoFilas(g, bx, cy, R, "#8b7c66", true);
  // ladrillos
  for (let y = cy - R; y < by; y += 8) {
    for (let x = bx - R; x < bx + R; x += 1) {
      const hh = hash2(Math.floor((x + ((y / 8) % 2) * 6) / 12), Math.floor(y / 8), 5);
      const px0 = x, py0 = y;
      const dentro = py0 >= cy ? true : Math.hypot(px0 - bx, py0 - cy) <= R;
      if (!dentro) continue;
      if ((x + ((y / 8) % 2) * 6) % 12 === 0) { g.fillStyle = "rgba(0,0,0,0.28)"; g.fillRect(x, y, 1, 8); }
      if (hh > 0.7) { g.fillStyle = "rgba(255,255,255,0.07)"; g.fillRect(x, y, 1, 8); }
    }
    g.fillStyle = "rgba(0,0,0,0.3)";
    for (let x = bx - R; x < bx + R; x++) { if (y >= cy || Math.hypot(x - bx, y - cy) <= R) g.fillRect(x, y, 1, 1); }
  }
  // luz por la izquierda, sombra por la derecha
  g.fillStyle = "rgba(255,240,210,0.18)"; g.fillRect(bx - R, cy, 5, ph);
  g.fillStyle = "rgba(0,0,0,0.25)"; g.fillRect(bx + R - 5, cy, 5, ph);
  // zócalo
  g.fillStyle = "#5d5143"; g.fillRect(bx - R - 3, by - 6, R * 2 + 6, 6); g.fillStyle = "#a08f77"; g.fillRect(bx - R - 3, by - 6, R * 2 + 6, 1);
  // clave del arco
  g.fillStyle = "#c8a02a"; g.fillRect(bx - 5, cy - R - 1, 10, 9); g.fillStyle = "#fff2a8"; g.fillRect(bx - 3, cy - R + 1, 3, 4);
  // vaciar el interior
  g.globalCompositeOperation = "destination-out";
  g.fillStyle = "#000";
  g.fillRect(bx - r, cy, r * 2, ph - 6);
  discoFilas(g, bx, cy, r, "#000", true);
  g.globalCompositeOperation = "source-over";
  return canvas;
}

/** Interior luminoso del portal: color de la modalidad con ondas y chispas que suben. */
export function interiorPortal(g: CanvasRenderingContext2D, p: Portal, t: number, brillo: number) {
  const bx = p.x, by = p.y, ph = 70, r = 32;
  const cy = by - ph;
  const oscuro = mix(p.color, "#0b0716", 0.72);
  const medio = mix(p.color, "#0b0716", 0.3);
  const claro = mix(p.color, "#ffffff", 0.35);
  for (let y = cy - r; y < by - 6; y++) {
    const hw = y < cy ? Math.floor(Math.sqrt(r * r - (y - cy) * (y - cy))) : r;
    const onda = Math.sin(t * 2.2 + y * 0.18) * 0.5 + 0.5;
    const k = Math.min(1, 0.25 + onda * 0.55 + brillo * 0.2 + (1 - (y - (cy - r)) / (ph + r)) * 0.2);
    g.fillStyle = mix(oscuro, medio, k);
    g.fillRect(bx - hw, y, hw * 2, 1);
    const xs = bx + Math.round(Math.sin(t * 1.4 + y * 0.09) * hw * 0.55);
    g.fillStyle = mix(medio, claro, 0.35 + onda * 0.35);
    g.fillRect(xs - 2, y, 4, 1);
  }
  for (let i = 0; i < 7; i++) {
    const fase = (t * 0.55 + i * 0.143) % 1;
    const sx = bx + Math.round((hash2(i, 3, 9) - 0.5) * 2 * (r - 6));
    const sy = by - 8 - fase * (ph + r - 8);
    px(g, sx, Math.round(sy), "#ffffff", 2, 2);
    px(g, sx, Math.round(sy) + 2, claro, 1, 2);
  }
  g.fillStyle = "rgba(255,255,255,0.1)"; g.fillRect(bx - r, by - 14, r * 2, 8);
}

function placa(g: CanvasRenderingContext2D, cx: number, y: number, w: number, h: number, borde: string, relleno = "#241a12") {
  g.fillStyle = "#0e0803"; g.fillRect(cx - w / 2 - 1, y - 1, w + 2, h + 2);
  g.fillStyle = borde; g.fillRect(cx - w / 2, y, w, h);
  g.fillStyle = relleno; g.fillRect(cx - w / 2 + 1, y + 1, w - 2, h - 2);
}

const FUENTE_TXT = "ui-rounded, 'Arial Rounded MT Bold', Nunito, system-ui, sans-serif";

export function textoContorno(g: CanvasRenderingContext2D, txt: string, x: number, y: number, size: number, relleno: string, contorno = "#0e0803", peso = 900, alinear: CanvasTextAlign = "center") {
  g.font = `${peso} ${size}px ${FUENTE_TXT}`;
  g.textAlign = alinear;
  g.textBaseline = "alphabetic";
  g.lineJoin = "round";
  g.lineWidth = Math.max(2, size / 3);
  g.strokeStyle = contorno;
  g.strokeText(txt, x, y);
  g.fillStyle = relleno;
  g.fillText(txt, x, y);
}

/** Letrero y placa de estado del portal (encima y debajo del arco). */
export function rotulosPortal(g: CanvasRenderingContext2D, p: Portal, e: EstadoPortal, t: number) {
  const bx = p.x, by = p.y;
  // Placa con el nombre de la modalidad sobre el arco
  placa(g, bx, by - 138, 50, 20, p.color, "#1b1410");
  textoContorno(g, p.nombre, bx, by - 122, 15, "#fff7dc", "#1b1410");
  // Tablero azul translúcido, como el de Roblox: izquierda y derecha, cada lado con su n/modo y las cabezas de quienes están en su plataforma.
  const cupos = p.modo;
  const ancho = 140;
  const alto = 48; // tamaño fijo: no crece ni se encoge al entrar o salir gente.
  const y0 = by + 6;
  g.fillStyle = e.cerca ? "rgba(120,190,255,0.62)" : "rgba(50,120,230,0.5)";
  g.fillRect(bx - ancho / 2, y0, ancho, alto);
  g.strokeStyle = e.buscando ? `rgba(255,255,255,${(0.65 + 0.35 * Math.sin(t * 6)).toFixed(2)})` : "rgba(190,225,255,0.85)";
  g.lineWidth = 1.5;
  g.strokeRect(bx - ancho / 2 + 0.5, y0 + 0.5, ancho - 1, alto - 1);
  textoContorno(g, p.titulo, bx, y0 + 10, 9, "#ffffff", "rgba(10,40,100,0.9)", 800);
  [e.izq, e.der].forEach((lado, k) => {
    const cx0 = bx + (k === 0 ? -35 : 35);
    const lleno = lado.length >= cupos;
    textoContorno(g, `${Math.min(lado.length, cupos)}/${cupos}`, cx0, y0 + 25, 13, lleno ? "#4cff7a" : "#ff5a5a", "rgba(10,40,100,0.9)", 900);
    const paso = Math.min(13, 66 / cupos);
    for (let i = 0; i < Math.min(lado.length, cupos); i++) {
      const cx = cx0 - ((Math.min(lado.length, cupos) - 1) * paso) / 2 + i * paso;
      const cy = y0 + 41;
      g.fillStyle = "rgba(10,40,110,0.55)";
      g.fillRect(cx - 7, cy - 7, 14, 14);
      const cab = lado[i];
      if (cab) { g.imageSmoothingEnabled = false; g.drawImage(cab, cx - 7, cy - 7, 14, 14); }
      g.strokeStyle = "rgba(255,255,255,0.95)"; g.lineWidth = 1;
      g.strokeRect(cx - 6.5, cy - 6.5, 13, 13);
    }
  });
}

/** Plataforma de equipo en el suelo (verde a la izquierda, roja a la derecha). */
export function dibujarPad(g: CanvasRenderingContext2D, x: number, y: number, completo: boolean, yoAqui: boolean, t: number) {
  // Cada equipo tiene su propio estado: permanece rojo mientras falten jugadores
  // y cambia a verde únicamente cuando alcanza todos sus cupos.
  const rgb = completo ? "60,210,100" : "230,60,70";
  const pulso = yoAqui ? 0.12 * Math.sin(t * 5) : 0;
  g.save();
  g.beginPath(); g.ellipse(x, y, 20, 12.4, 0, 0, Math.PI * 2);
  g.fillStyle = `rgba(${rgb},${(completo ? 0.62 : 0.4) + pulso})`; g.fill();
  g.lineWidth = 2; g.strokeStyle = `rgba(255,255,255,${completo ? 0.95 : 0.6})`; g.stroke();
  g.beginPath(); g.ellipse(x, y, 11, 6.8, 0, 0, Math.PI * 2);
  g.fillStyle = `rgba(255,255,255,${completo ? 0.5 : 0.28})`; g.fill();
  g.restore();
}

// ------------------------------------------------------------------ puerta grande de PvP
export function hornearPuertaGrande(): HTMLCanvasElement {
  const { canvas, g } = makeCanvas(220, 150);
  const bx = 110, by = 146, ph = 56, R = 78, r = 60, cy = by - ph;
  g.fillStyle = "#857662";
  g.fillRect(bx - R, cy, R * 2, ph);
  discoFilas(g, bx, cy, R, "#857662", true);
  for (let y = cy - R; y < by; y += 10) {
    for (let x = bx - R; x < bx + R; x++) {
      if (y < cy && Math.hypot(x - bx, y - cy) > R) continue;
      if ((x + ((y / 10) % 2) * 8) % 16 === 0) { g.fillStyle = "rgba(0,0,0,0.28)"; g.fillRect(x, y, 1, 10); }
      if (hash2(Math.floor((x + ((y / 10) % 2) * 8) / 16), Math.floor(y / 10), 2) > 0.72) { g.fillStyle = "rgba(255,255,255,0.08)"; g.fillRect(x, y, 1, 10); }
    }
    for (let x = bx - R; x < bx + R; x++) { if (y >= cy || Math.hypot(x - bx, y - cy) <= R) { g.fillStyle = "rgba(0,0,0,0.3)"; g.fillRect(x, y, 1, 1); } }
  }
  g.fillStyle = "rgba(255,240,210,0.16)"; g.fillRect(bx - R, cy, 6, ph);
  g.fillStyle = "rgba(0,0,0,0.25)"; g.fillRect(bx + R - 6, cy, 6, ph);
  // aro dorado
  for (let a = Math.PI; a <= Math.PI * 2; a += 0.004) { g.fillStyle = "#e8b22a"; g.fillRect(Math.round(bx + Math.cos(a) * (r + 5)), Math.round(cy + Math.sin(a) * (r + 5)), 2, 2); }
  g.fillStyle = "#e8b22a"; g.fillRect(bx - r - 6, cy, 2, ph); g.fillRect(bx + r + 4, cy, 2, ph);
  g.globalCompositeOperation = "destination-out";
  g.fillStyle = "#000"; g.fillRect(bx - r, cy, r * 2, ph); discoFilas(g, bx, cy, r, "#000", true);
  g.globalCompositeOperation = "source-over";
  return canvas;
}

export function interiorPuertaGrande(g: CanvasRenderingContext2D, ox: number, oy: number, t: number) {
  const bx = ox + 110, by = oy + 146, ph = 56, r = 60, cy = by - ph;
  for (let y = cy - r; y < by; y++) {
    const hw = y < cy ? Math.floor(Math.sqrt(r * r - (y - cy) * (y - cy))) : r;
    const o = Math.sin(t * 1.6 + y * 0.12) * 0.5 + 0.5;
    g.fillStyle = mix("#1a0b3d", "#6b2fd6", 0.2 + o * 0.5);
    g.fillRect(bx - hw, y, hw * 2, 1);
    const xs = bx + Math.round(Math.sin(t + y * 0.07) * hw * 0.5);
    g.fillStyle = mix("#6b2fd6", "#d9b8ff", 0.2 + o * 0.5);
    g.fillRect(xs - 3, y, 6, 1);
  }
  for (let i = 0; i < 10; i++) {
    const fase = (t * 0.4 + i * 0.1) % 1;
    px(g, bx + Math.round((hash2(i, 5, 4) - 0.5) * 2 * (r - 10)), Math.round(by - 6 - fase * (ph + r - 8)), "#f0e0ff", 2, 2);
  }
}

/** Letrero "PvP" sobre la puerta grande. */
export function emblemaPvp(g: CanvasRenderingContext2D, cx: number, y: number) {
  placa(g, cx, y, 74, 28, "#e8b22a", "#241a12");
  textoContorno(g, "PvP", cx, y + 22, 21, "#fff7dc", "#3a0f14");
}

/** Espadas cruzadas (sobre el brillo de la puerta). */
export function espadasCruzadas(g: CanvasRenderingContext2D, cx: number, cy: number, s = 1) {
  g.lineCap = "round";
  for (const [ancho, color] of [[7 * s, "#0e0803"], [3.5 * s, "#dfe6f2"]] as const) {
    g.strokeStyle = color; g.lineWidth = ancho;
    g.beginPath(); g.moveTo(cx - 18 * s, cy - 20 * s); g.lineTo(cx + 18 * s, cy + 16 * s); g.moveTo(cx + 18 * s, cy - 20 * s); g.lineTo(cx - 18 * s, cy + 16 * s); g.stroke();
  }
  g.strokeStyle = "#ffd23f"; g.lineWidth = 3.5 * s;
  g.beginPath(); g.moveTo(cx - 15 * s, cy + 6 * s); g.lineTo(cx - 6 * s, cy - 2 * s); g.moveTo(cx + 15 * s, cy + 6 * s); g.lineTo(cx + 6 * s, cy - 2 * s); g.stroke();
  g.lineCap = "butt";
}

export { ESTADO_FONDO };
