import { autotile, mascara, tilePorMascara } from "@/lib/game/clanes/constructor/autotile";
import { TILESETS, TILE_TERRENO_INFERIOR, capasPorton, capasTorre, cuadroAnimado, origenTile, parseTorre, type CapaKit, type EstadoPorton, type Material, type NombreTileset } from "@/lib/game/clanes/castillo-kit";
import { imagen } from "@/lib/game/clanes/constructor/render";
import { COLGANTE, ESCUDO, ESTANDARTE, GALLARDETE, TABARDO, heraldicaDe, type Heraldica } from "@/lib/game/clanes/heraldica";
import { PIEZA_POR_ID } from "@/lib/game/clanes/constructor/catalogo";
import { CELDA, CH, CW, capitalDe, poseAnimal, poseDe, type Animal, type Capital, type Npc, type Obj } from "@/lib/game/clanes/capital";
import { nv } from "@/lib/game/clanes/reino";
import { ESPECIES, alturaDeRol, escalaHabitante, escalaFrameCivil, escalaFrameAnimal, alturaCasaSerene } from "@/lib/game/clanes/escala-visual";
import { celdasMuro, sombrasMuro } from "@/lib/game/clanes/muralla-geometria";
import { datosBloque, datosMuralla, dibujarFilaMuralla, tilesMuro } from "@/components/game/clanes/muralla-dibujo";
import { spritePixor, PIXOR_BASE } from "@/lib/game/clanes/pixor";
import { AGUA_HAY, CAMINO_HAY, hash32, spriteMedieval } from "@/lib/game/clanes/medieval";
import { asset, dibujarAntorcha, dibujarTorreMadera, type FortalezaAssets, type FortalezaDatos } from "@/components/game/clanes/fortaleza";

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

// ---------- Suelo cacheado ----------
const SUELOS = new Map<string, HTMLCanvasElement>();
function suelo(a: FortalezaAssets, cap: Capital, sinHierba = false): HTMLCanvasElement | null {
  const clave = sinHierba ? `${cap.clave}|sh` : cap.clave;
  const hecho = SUELOS.get(clave);
  if (hecho) return hecho;
  const hierba = asset(a, "village-grass-tile-32"), tierra = asset(a, "village-dirt-path-32"), cultivo = asset(a, "village-farmland-32");
  const hojas = cap.suelos.filter((s) => s.id.startsWith("camino_") && s.id !== "camino_hay").map((s) => pieza(s.id));
  const urlHay = (r: string) => `${PIXOR_BASE}/${encodeURI(r)}`;
  const conCamino = cap.suelos.some((s) => s.id === "camino_hay"), conAgua = cap.suelos.some((s) => s.id === "agua_hay");
  const caminoHay = conCamino ? imagen(urlHay(CAMINO_HAY.ruta)) : null, aguaHay = conAgua ? imagen(urlHay(AGUA_HAY.ruta)) : null;
  const conLadrillo = cap.suelos.some((s) => s.id === "ladrillo_real"), ladrillo = conLadrillo ? imagen(urlHay("castle-02.png")) : null;
  const cosechas = ["wheat", "cabbage", "carrot", "pumpkin", "tomato"].map((q) => imagen(`/game/el-dorado/aldea16/crop_${q}.png`));
  if (!hierba || !tierra || !cultivo || hojas.some((h) => !h?.im) || cosechas.some((q) => !q) || (conCamino && !caminoHay) || (conLadrillo && !ladrillo) || (conAgua && !aguaHay)) return null; // aún cargando: se intenta el siguiente cuadro
  // 6.0: el lienzo del suelo cubre la rejilla de la capital (el núcleo de 1920 × 1280 más lo que ganan las parcelas compradas);
  // todo se dibuja en coordenadas de escena y `g.translate` lo lleva al origen del lienzo.
  const R = cap.rejilla, RW = R.x1 - R.x0, RH = R.y1 - R.y0;
  const c = document.createElement("canvas");
  c.width = RW; c.height = RH;
  const g = c.getContext("2d")!;
  g.imageSmoothingEnabled = false;
  g.translate(-R.x0, -R.y0);
  const gx0 = Math.floor(R.x0 / 32) * 32, gy0 = Math.floor(R.y0 / 32) * 32;
  if (!sinHierba) for (let y = gy0; y < R.y1; y += 32) for (let x = gx0; x < R.x1; x += 32) g.drawImage(hierba, x, y);
  // Césped con variación natural (4.0): manchas más oscuras y más claras de forma irregular, fijadas por un hash de la posición
  // (nunca al azar, así el suelo es idéntico en cada render) y de baja opacidad para no ensuciar el pixel art.
  {
    for (let y = Math.floor(R.y0 / 16) * 16; y < R.y1; y += 16) for (let x = Math.floor(R.x0 / 16) * 16; x < R.x1; x += 16) {
      const h = hash32(x >> 4, y >> 4, 91) % 100;
      if (h < 5) { g.fillStyle = "rgba(24, 84, 40, 0.045)"; g.fillRect(x - 8, y, 32, 16); g.fillRect(x, y - 8, 16, 32); }
      else if (h > 96) { g.fillStyle = "rgba(190, 230, 110, 0.04)"; g.fillRect(x - 4, y, 24, 16); g.fillRect(x, y - 4, 16, 24); }
      const m = hash32(x, y, 17) % 997;
      if (m === 0) { g.fillStyle = "rgba(20, 74, 34, 0.55)"; g.fillRect(x + 4, y + 8, 1, 3); g.fillRect(x + 6, y + 7, 1, 4); g.fillRect(x + 8, y + 9, 1, 2); }
      else if (m === 1) { g.fillStyle = "rgba(250, 244, 200, 0.7)"; g.fillRect(x + 7, y + 7, 2, 2); }
    }
  }
  for (const s of cap.suelos) {
    if (s.id === "tierra" || s.id === "cultivo") {
      const im = s.id === "tierra" ? tierra : cultivo;
      for (const [x, y] of s.celdas) g.drawImage(im, (x % 2) * 16, (y % 2) * 16, 16, 16, x * CELDA, y * CELDA, CELDA, CELDA);
    } else if (s.id === "jardin") {
      // Patios urbanos: césped cuidado con pequeñas flores; nunca se dibujan como hileras de cosecha.
      for (const [x, y] of s.celdas) {
        const X = x * CELDA, Y = y * CELDA, h = hash32(x, y, 613);
        g.fillStyle = h % 2 ? "rgba(49, 105, 43, 0.20)" : "rgba(117, 153, 65, 0.14)";
        g.fillRect(X + 1, Y + 1, CELDA - 2, CELDA - 2);
        if (h % 3 === 0) {
          g.fillStyle = h % 2 ? "#f1df9a" : "#e4a9a7";
          g.fillRect(X + 4 + (h % 5), Y + 5, 2, 2);
          g.fillStyle = "#d8e7a0"; g.fillRect(X + 10, Y + 10, 2, 1);
        }
      }
    } else if (s.id === "camino_hay") {
      // Calles de barrio: baldosas lisas de Tileset_Road, una variante por celda según su posición (nunca al azar).
      for (const [x, y] of s.celdas) { const [bx, by] = CAMINO_HAY.baldosas[hash32(x, y, 7) % CAMINO_HAY.baldosas.length]; g.drawImage(caminoHay!, bx, by, 16, 16, x * CELDA, y * CELDA, CELDA, CELDA); }
    } else if (s.id === "ladrillo_real") {
      // castle-02: panel liso de ladrillo (224,224, 64×64) con su variante manchada (320,224); cada celda toma su trozo de 16 px del panel por posición.
      const ocupa = new Set(s.celdas.map(([x, y]) => `${x},${y}`));
      for (const [x, y] of s.celdas) {
        const v = hash32(x >> 2, y >> 2, 3) % 5 === 0 ? 320 : 224;
        g.drawImage(ladrillo!, v + (x % 4) * 16, 224 + (y % 4) * 16, 16, 16, x * CELDA, y * CELDA, CELDA, CELDA);
        g.fillStyle = "rgba(74, 44, 66, 0.75)";
        if (!ocupa.has(`${x},${y - 1}`)) g.fillRect(x * CELDA, y * CELDA, CELDA, 2);
        if (!ocupa.has(`${x},${y + 1}`)) g.fillRect(x * CELDA, y * CELDA + CELDA - 2, CELDA, 2);
        if (!ocupa.has(`${x - 1},${y}`)) g.fillRect(x * CELDA, y * CELDA, 2, CELDA);
        if (!ocupa.has(`${x + 1},${y}`)) g.fillRect(x * CELDA + CELDA - 2, y * CELDA, 2, CELDA);
      }
    } else if (s.id === "agua_hay") {
      // El agua del estanque se pinta en cada cuadro (animada): aquí se deja el fondo del primer cuadro.
      for (const [x, y] of s.celdas) g.drawImage(aguaHay!, AGUA_HAY.base[0], AGUA_HAY.base[1], 16, 16, x * CELDA, y * CELDA, CELDA, CELDA);
    } else {
      const h = pieza(s.id);
      if (!h?.im) continue;
      for (const q of autotile(s.celdas)) g.drawImage(h.im, (q.tile % 8) * 16, Math.floor(q.tile / 8) * 16, 16, 16, q.x * CELDA, q.y * CELDA, CELDA, CELDA);
    }
  }
  // Bordes de camino (4.0): un reborde oscuro dentro del camino y una franja de hierba pisada fuera, solo donde el camino linda con césped.
  // Los caminos de tierra y de baldosa Hay dejan de ser rectángulos planos; el resto (piedra) ya trae su propia transición.
  {
    const ocupa = new Set<string>(), camino = new Set<string>();
    for (const sl of cap.suelos) for (const [x, y] of sl.celdas) { ocupa.add(`${x},${y}`); if (sl.id === "tierra" || sl.id === "camino_hay") camino.add(`${x},${y}`); }
    for (const k of camino) {
      const [x, y] = k.split(",").map(Number);
      for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]] as const) {
        if (ocupa.has(`${x + dx},${y + dy}`)) continue;
        const X = x * CELDA, Y = y * CELDA;
        g.fillStyle = "rgba(96, 66, 34, 0.55)";
        if (dy) g.fillRect(X, dy < 0 ? Y : Y + CELDA - 1, CELDA, 1); else g.fillRect(dx < 0 ? X : X + CELDA - 1, Y, 1, CELDA);
        g.fillStyle = "rgba(22, 70, 30, 0.30)";
        if (dy) g.fillRect(X, dy < 0 ? Y - 1 : Y + CELDA, CELDA, 1); else g.fillRect(dx < 0 ? X - 1 : X + CELDA, Y, 1, CELDA);
      }
    }
    // Guijarros sueltos: textura de tierra batida, uno cada pocas celdas según un hash.
    for (const k of camino) { const [x, y] = k.split(",").map(Number); const h = hash32(x, y, 5); if (h % 5 === 0) { g.fillStyle = h % 2 ? "rgba(255, 238, 190, 0.45)" : "rgba(92, 62, 34, 0.35)"; g.fillRect(x * CELDA + (h >> 3) % 13 + 1, y * CELDA + (h >> 7) % 13 + 1, 2, 1); } }
  }
  // Cultivos: cada hilera de un campo lleva su propia cosecha, ya crecida.
  for (const sl of cap.suelos) if (sl.id === "cultivo") for (const [x, y] of sl.celdas) { const q = cosechas[(Math.floor(y / 2) * 7 + Math.floor(x / 8)) % cosechas.length]; if (q) g.drawImage(q, x * CELDA, y * CELDA); }
  // 6.1: la muralla ya NO se pinta como suelo. Aquí solo queda su sombra de contacto sobre el terreno; la losa, el parapeto y la cara
  // de sillería se dibujan como volumen, ordenados por profundidad (muralla-dibujo.ts).
  // El camino de ronda (capa interior de la masa) es suelo de verdad: adoquín a ras del terreno, junto al muro.
  { const ad = pieza("camino_adoquin"); if (ad?.im) for (const l of cap.lienzos) if (l.ronda.length) for (const q of autotile(l.ronda)) g.drawImage(ad.im, (q.tile % 8) * 16, Math.floor(q.tile / 8) * 16, 16, 16, q.x * CELDA, q.y * CELDA, CELDA, CELDA); }
  g.fillStyle = "rgba(16, 24, 15, 0.30)";
  for (const l of cap.lienzos) for (const q of sombrasMuro(celdasMuro(l.muro))) g.fillRect(q.x, q.y, q.w, q.h);
  if (SUELOS.size > 12) SUELOS.delete(SUELOS.keys().next().value as string);
  SUELOS.set(clave, c);
  return c;
}

const MUR = "/game/el-dorado/clanes/muralla";
/** Animaciones del StarterVillage a 16 px: tiras horizontales. */
const ANIM_A: Record<string, { w: number; frames: number; fps: number }> = { windmill_anim: { w: 86, frames: 8, fps: 8 }, blacksmith_forge_anim: { w: 64, frames: 6, fps: 8 }, fountain_anim: { w: 54, frames: 6, fps: 8 } };


// ---------- CastleKingdom modular: torres apiladas y casa de guardia (castillo-kit.ts) ----------
function capasDe(id: string): CapaKit[] | null {
  const tw = parseTorre(id);
  if (tw) return capasTorre(tw);
  const m = /^c:porton:(light|dark):(cerrado|entreabierto|abierto|rastrillo)$/.exec(id);
  return m ? capasPorton(m[1] as Material, m[2] as EstadoPorton) : null;
}
/** Dibuja un sprite compuesto a tamaño nativo (escala 1, sin interpolar): cada capa es un PNG entero del paquete. */
function dibujarKit(g: CanvasRenderingContext2D, o: Obj, t: number) {
  const capas = capasDe(o.id);
  if (!capas) return;
  const ims = capas.map((c) => imagen(c.archivo));
  if (ims.some((im) => !im)) return;
  sombra(g, o.x, o.y, o.id.startsWith("c:torre") ? 30 : 64);
  capas.forEach((c, i) => {
    const frame = c.cuadros ? (c.estatico ?? Math.floor(t / 160) % c.cuadros) : 0;
    g.drawImage(ims[i]!, frame * c.w, 0, c.w, c.h, Math.round(o.x + c.dx), Math.round(o.y + c.dy), c.w, c.h);
  });
}

// ---------- Heráldica del clan (08_Heraldry): identidad estable a partir de color, estandarte y emblema ----------
const HERALDICAS = new Map<string, Heraldica>();
const heraldicaDelClan = (d: FortalezaDatos) => {
  const k = `${d.color}|${d.estandarte}|${d.emblema}`;
  return HERALDICAS.get(k) ?? HERALDICAS.set(k, heraldicaDe(d.color, d.estandarte, d.emblema)).get(k)!;
};
/** Piezas nativas (sin escalar). El estandarte lleva su asta en el borde izquierdo; el escudo se compone campo -> emblema -> marco. */
function dibujarHeraldica(g: CanvasRenderingContext2D, o: Obj, d: FortalezaDatos, t: number) {
  const h = heraldicaDelClan(d), x = Math.round(o.x), y = Math.round(o.y);
  switch (o.id) {
    case "h:estandarte": {
      const im = imagen(h.estandarte); if (!im) return;
      sombra(g, o.x + 3, o.y, 14);
      g.drawImage(im, (Math.floor(t / (1000 / ESTANDARTE.fps) + o.x) % ESTANDARTE.cuadros) * ESTANDARTE.w, 0, ESTANDARTE.w, ESTANDARTE.h, x - 4, y - ESTANDARTE.h, ESTANDARTE.w, ESTANDARTE.h);
      return;
    }
    case "h:colgante": { const im = imagen(h.colgante); if (im) g.drawImage(im, x - 8, y - COLGANTE.h); return; }
    case "h:gallardete": { const im = imagen(h.gallardete); if (im) g.drawImage(im, x, y - GALLARDETE.h); return; }
    case "h:tabardo": { const im = imagen(h.tabardo); if (im) g.drawImage(im, x - 8, y - TABARDO.h); return; }
    case "h:escudo": {
      const campo = imagen(h.escudo.campo), em = imagen(h.escudo.emblema), marco = imagen(h.escudo.marco);
      if (!campo || !em || !marco) return;
      g.drawImage(campo, x - 16, y - ESCUDO.h); g.drawImage(em, x - 16 + ESCUDO.emblemaDx, y - ESCUDO.h + ESCUDO.emblemaDy); g.drawImage(marco, x - 16, y - ESCUDO.h);
      return;
    }
  }
}

// ---------- Caballos (10_Tournament_Horses): hojas de 4 direcciones (abajo, arriba, derecha, izquierda) x 4 cuadros de 32 x 32; apoyo en los cascos (16, 30) ----------
const FILA_CABALLO = { down: 0, up: 1, right: 2, left: 3 } as const;
function dibujarCaballo(g: CanvasRenderingContext2D, o: Obj, t: number) {
  const [, tipo, a, b] = o.id.split(":");
  const x = Math.round(o.x - 16), y = Math.round(o.y - 30);
  sombra(g, o.x, o.y, 26);
  if (tipo === "armoured") {
    const im = imagen("/game/el-dorado/clanes/kingdom/assets/armoured_horse_idle_right_32x32_2f.png");
    if (im) g.drawImage(im, (Math.floor(t / 500) % 2) * 32, 0, 32, 32, x, y, 32, 32);
    return;
  }
  const im = imagen(`/game/el-dorado/clanes/kingdom/assets/horse_${a === "base" ? "" : `${a}_`}walk_4dir_4f.png`);
  if (im) g.drawImage(im, 0, FILA_CABALLO[b as keyof typeof FILA_CABALLO] * 32, 32, 32, x, y, 32, 32);
}
/** Resplandor cálido aditivo (12_Light_Atmosphere/Glow): solo junto a braseros, tenue y de día. */
function dibujarHalo(g: CanvasRenderingContext2D, a: FortalezaAssets, o: Obj) {
  const p = a.kingdom["torch_halo"]; if (!p) return;
  g.save(); g.globalCompositeOperation = "lighter"; g.globalAlpha = 0.3;
  g.drawImage(p.image, 0, 0, p.frameW, p.frameH, Math.round(o.x - p.frameW / 2), Math.round(o.y - p.frameH / 2), p.frameW, p.frameH);
  g.restore();
}

// ---------- Foso (CastleKingdom, 47 piezas × 6 cuadros de 160 ms) ----------
type FosoTiles = { agua: [number, number][]; orilla: { x: number; y: number; t: number }[]; muro: { x: number; y: number; t: number; q: number; oscuro: boolean }[] };
const FOSOS = new Map<string, FosoTiles>();
/** Reparte el foso en piezas UNA vez por capital (no por cuadro): agua continua, orilla de césped por máscara de 8 vecinas y muro dentro del agua. */
function fosoTiles(cap: Capital): FosoTiles {
  const hit = FOSOS.get(cap.clave);
  if (hit) return hit;
  const k = (x: number, y: number) => `${x},${y}`;
  const agua = new Set(cap.foso.map(([x, y]) => k(x, y)));
  const banda = new Set<string>(), bandas = cap.lienzos.map((l) => ({ l, set: new Set(l.masa.map(([x, y]) => k(x, y))) }));
  for (const b of bandas) for (const c of b.set) banda.add(c);
  const camino = new Set<string>();
  for (const s of cap.suelos) for (const [x, y] of s.celdas) camino.add(k(x, y));
  const w = (x: number, y: number) => agua.has(k(x, y));
  const toca = (x: number, y: number) => w(x - 1, y - 1) || w(x, y - 1) || w(x + 1, y - 1) || w(x - 1, y) || w(x + 1, y) || w(x - 1, y + 1) || w(x, y + 1) || w(x + 1, y + 1);
  const orilla: FosoTiles["orilla"] = [];
  const vistos = new Set<string>();
  for (const a of agua) {
    const [ax, ay] = a.split(",").map(Number);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const x = ax + dx, y = ay + dy, kk = k(x, y);
      if (vistos.has(kk) || agua.has(kk) || banda.has(kk) || camino.has(kk) || false) continue;
      vistos.add(kk);
      const t = tilePorMascara(mascara((qx, qy) => !w(qx, qy), x, y));
      if (t != null && toca(x, y)) orilla.push({ x, y, t });
    }
  }
  const muro: FosoTiles["muro"] = [];
  for (const { l, set } of bandas) for (const [x, y] of l.masa) {
    if (!toca(x, y)) continue;
    const t = tilePorMascara(mascara((qx, qy) => set.has(k(qx, qy)), x, y));
    if (t == null) continue;
    // Un cuarto de pieza (8 × 8) se pinta "mojado" si el agua toca alguno de sus dos bordes.
    let q = 0;
    if (w(x, y - 1) || w(x - 1, y)) q |= 1;
    if (w(x, y - 1) || w(x + 1, y)) q |= 2;
    if (w(x, y + 1) || w(x - 1, y)) q |= 4;
    if (w(x, y + 1) || w(x + 1, y)) q |= 8;
    muro.push({ x, y, t, q, oscuro: l.oscuro });
  }
  const hecho: FosoTiles = { agua: [...agua].map((c) => c.split(",").map(Number) as [number, number]), orilla, muro };
  if (FOSOS.size > 12) FOSOS.delete(FOSOS.keys().next().value as string);
  FOSOS.set(cap.clave, hecho);
  return hecho;
}
const hoja = (n: NombreTileset) => imagen(TILESETS[n].archivo);
function dibujarFoso(g: CanvasRenderingContext2D, cap: Capital, t: number) {
  if (!cap.foso.length) return;
  const orillaIm = hoja("orilla"), claro = hoja("muro_agua_claro"), oscuro = hoja("muro_agua_oscuro");
  if (!orillaIm || !claro || !oscuro) return;
  const ft = fosoTiles(cap), fr = cuadroAnimado(TILESETS.orilla, t);
  const [ax, ay] = origenTile(TILE_TERRENO_INFERIOR, fr);
  for (const [x, y] of ft.agua) g.drawImage(orillaIm, ax, ay, 16, 16, x * CELDA, y * CELDA, CELDA, CELDA);
  for (const c of ft.orilla) { const [sx, sy] = origenTile(c.t, fr); g.drawImage(orillaIm, sx, sy, 16, 16, c.x * CELDA, c.y * CELDA, CELDA, CELDA); }
  for (const c of ft.muro) {
    const [sx, sy] = origenTile(c.t, fr), im = c.oscuro ? oscuro : claro;
    for (let q = 0; q < 4; q++) if (c.q & (1 << q)) { const ox = (q % 2) * 8, oy = Math.floor(q / 2) * 8; g.drawImage(im, sx + ox, sy + oy, 8, 8, c.x * CELDA + ox, c.y * CELDA + oy, 8, 8); }
  }
}

type Dib = { y: number; f: () => void };

function sombra(g: CanvasRenderingContext2D, x: number, y: number, w: number) {
  g.fillStyle = "rgba(16, 24, 15, 0.28)";
  g.beginPath();
  g.ellipse(x, y - 1, w * 0.42, Math.max(2, w * 0.1), 0, 0, Math.PI * 2);
  g.fill();
}

type CajaOpaca = { left: number; top: number; right: number; bottom: number; width: number; height: number };
const CAJAS_OPACAS = new WeakMap<HTMLImageElement, Map<string, CajaOpaca>>();
let LIENZO_MEDICION: HTMLCanvasElement | null = null;
/** Caja visible del recorte exacto (frame) del sprite. Los márgenes transparentes no cuentan como tamaño ni como punto de apoyo. */
function cajaOpaca(im: HTMLImageElement, sx: number, sy: number, sw: number, sh: number): CajaOpaca {
  const completa = { left: 0, top: 0, right: sw - 1, bottom: sh - 1, width: sw, height: sh };
  if (typeof document === "undefined" || sw <= 0 || sh <= 0) return completa;
  const key = `${sx},${sy},${sw},${sh}`;
  let cache = CAJAS_OPACAS.get(im);
  const hit = cache?.get(key);
  if (hit) return hit;
  try {
    LIENZO_MEDICION ??= document.createElement("canvas");
    LIENZO_MEDICION.width = sw; LIENZO_MEDICION.height = sh;
    const ctx = LIENZO_MEDICION.getContext("2d", { willReadFrequently: true });
    if (!ctx) return completa;
    ctx.clearRect(0, 0, sw, sh);
    ctx.drawImage(im, sx, sy, sw, sh, 0, 0, sw, sh);
    const data = ctx.getImageData(0, 0, sw, sh).data;
    let left = sw, top = sh, right = -1, bottom = -1;
    for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
      if (data[(y * sw + x) * 4 + 3] <= 20) continue;
      if (x < left) left = x; if (x > right) right = x;
      if (y < top) top = y; if (y > bottom) bottom = y;
    }
    const box = right < left || bottom < top ? completa : { left, top, right, bottom, width: right - left + 1, height: bottom - top + 1 };
    if (!cache) { cache = new Map(); CAJAS_OPACAS.set(im, cache); }
    cache.set(key, box);
    return box;
  } catch { return completa; }
}

function dibujarObj(g: CanvasRenderingContext2D, a: FortalezaAssets, d: FortalezaDatos, o: Obj, t: number) {
  const e = o.e ?? 1;
  if (o.id.startsWith("c:")) return dibujarKit(g, o, t);
  if (o.id === "bandera") return dibujarHeraldica(g, { ...o, id: "h:estandarte" }, d, t);
  if (o.id.startsWith("h:")) return dibujarHeraldica(g, o, d, t);
  if (o.id.startsWith("j:")) return dibujarCaballo(g, o, t);
  if (o.id === "k:torch_halo") return dibujarHalo(g, a, o);
  if (o.id === "antorcha") return dibujarAntorcha(g, o.x, o.y, t + o.x * 7);
  if (o.id === "torre_madera") return dibujarTorreMadera(g, o.x, o.y, Math.max(1, nv(d.niveles.torres)));
  if (o.id === "puente") {
    const pu = pieza("puente_levadizo");
    if (pu?.im) g.drawImage(pu.im, 7 * 32, 0, 32, 80, Math.round(o.x - 16), Math.round(o.y - 56), 32, 80);
    return;
  }
  let im: HTMLImageElement | null = null, sx = 0, sy = 0, sw = 0, sh = 0;
  let apoyo: [number, number] | null = null, suave = false;
  if (o.id.startsWith("a:")) {
    const nombre = o.id.slice(2);
    im = imagen(`/game/el-dorado/aldea16/${nombre}.png`);
    if (im) {
      const an = ANIM_A[nombre];
      sh = im.naturalHeight; sw = an ? an.w : im.naturalWidth;
      if (an) sx = (Math.floor(t / (1000 / an.fps)) % an.frames) * sw;
    }
  } else if (o.id.startsWith("v:")) { im = asset(a, o.id.slice(2)); if (im) { sw = im.naturalWidth; sh = im.naturalHeight; } }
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
  } else if (o.id.startsWith("x:")) {
    const px = spritePixor(o.id);
    if (px) { im = imagen(px.url); if (im) { sw = sh = px.lado; sy = px.fila * px.lado; apoyo = [px.px, px.py]; } }
  } else if (o.id.startsWith("m:")) {
    // Biblioteca medieval: un solo sprite recortado (nunca la hoja entera). Las animaciones avanzan por cuadros de su fila.
    const sm = spriteMedieval(o.id);
    if (sm) { im = imagen(sm.url); if (im) { sw = sm.sw; sh = sm.sh; sx = sm.sx + (sm.cuadros > 1 ? (Math.floor(t / (1000 / sm.fps)) % sm.cuadros) * sm.paso : 0); sy = sm.sy; suave = sm.suave && e < 0.95; } }
  } else if (o.id.startsWith("k:")) {
    const p = a.kingdom[o.id.slice(2)];
    if (p) {
      im = p.image; sw = p.frameW; sh = p.frameH;
      if (p.frames > 1) sx = (Math.floor(t / (1000 / p.fps)) % p.frames) * sw;
    }
  }
  if (!im) return;
  const box = apoyo ? null : cajaOpaca(im, sx, sy, sw, sh);
  // Las casas Serene de cada categoría comparten altura visible aunque sus PNG midan 76×120, 86×102 o 134×108.
  const casaSerene = /^d:sr:casa_(?:roja|azul|verde)_(1|3|5|7)$/.exec(o.id);
  const altoCasa = casaSerene ? (Number(casaSerene[1]) >= 7 ? 52 : Number(casaSerene[1]) >= 5 ? 48 : 44) : 0;
  const escala = box && altoCasa ? altoCasa / box.height : e;
  const w = Math.max(1, Math.round(sw * escala)), h = Math.max(1, Math.round(sh * escala));
  // Pixor trae pivote de apoyo explícito. El resto se alinea por su silueta opaca: ni tiendas flotantes ni casas enterradas.
  const centroVisible = box ? (box.left + box.right + 1) / 2 : 0;
  const centroX = o.espejo && box ? sw - centroVisible : centroVisible;
  const x = apoyo ? Math.round(o.x - apoyo[0] * escala) : Math.round(o.x - centroX * escala);
  const y = apoyo ? Math.round(o.y - apoyo[1] * escala) : Math.round(o.y - ((box?.bottom ?? sh - 1) + 1) * escala);
  if (apoyo ? w >= 40 : (box?.width ?? sw) * escala >= 16 && o.anim !== "fuente") sombra(g, o.x, o.y, apoyo ? w * 0.55 : (box?.width ?? sw) * escala);
  if (suave) { g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; }
  if (o.espejo) { g.save(); g.translate(x + w, y); g.scale(-1, 1); g.drawImage(im, sx, sy, sw, sh, 0, 0, w, h); g.restore(); }
  else g.drawImage(im, sx, sy, sw, sh, x, y, w, h);
  if (suave) g.imageSmoothingEnabled = false;
  if (o.anim === "fuego") {
    const k = Math.floor(t / 110) % 3;
    g.fillStyle = ["#ffb52e", "#ff7a1f", "#ffd84a"][k];
    g.fillRect(Math.round(o.x - 2), y + 2 - k, 4, 4 + k);
  }
}

function dibujarFauna(g: CanvasRenderingContext2D, a: FortalezaAssets, animal: Animal, t: number) {
  const sprite = a.fauna[animal.especie];
  const anim = sprite?.anims.idle ?? sprite?.anims.walk;
  if (!sprite || !anim) return;
  const pz = poseAnimal(animal, t);
  const mov = pz.andando ? (sprite.anims.walk ?? anim) : anim;
  const row = mov.rows[pz.dir] ?? mov.rows.down;
  const frame = Math.floor((t + animal.desfase) / (1000 / mov.fps)) % mov.frames;
  const b = sprite.bounds[row]?.[frame] ?? { left: sprite.frameW * 0.18, top: sprite.frameH * 0.12, right: sprite.frameW * 0.82, bottom: sprite.frameH - 3, width: sprite.frameW * 0.64, height: sprite.frameH * 0.78 };
  const k = escalaFrameAnimal(b.height, animal.especie), ax = pz.x, ay = pz.y;
  const dw = sprite.frameW * k, dh = sprite.frameH * k;
  const dx = Math.round(ax - ((b.left + b.right + 1) / 2) * k), dy = Math.round(ay - (b.bottom + 1) * k);
  sombra(g, ax, ay, Math.max(3, b.width * k));
  const prev = g.imageSmoothingEnabled; g.imageSmoothingEnabled = false;
  g.drawImage(sprite.image, frame * sprite.frameW, row * sprite.frameH, sprite.frameW, sprite.frameH, dx, dy, Math.round(dw), Math.round(dh));
  g.imageSmoothingEnabled = prev;
}
/** 6.1: ya no hay un factor único. Cada familia y rol se escala para que su figura VISIBLE mida su altura objetivo (escala-visual.ts). */
function dibujarNpc(g: CanvasRenderingContext2D, a: FortalezaAssets, npc: Npc, t: number, elegido: boolean) {
  const pose = poseDe(npc, t);
  const x = Math.round(pose.x), y = Math.round(pose.y);
  const sheet = a.vecinos[npc.skin ?? npc.rol] ?? a.vecinos.villager;
  if (!sheet) return;
  const poseSet = pose.andando ? sheet.walk : sheet.idle;
  const image = poseSet.dirs[pose.dir];
  const frame = Math.floor((t + npc.desfase) / (1000 / poseSet.fps)) % poseSet.frames;
  const w = poseSet.frameW, h = poseSet.frameH;
  // Cada oficio puede tener distinto padding transparente. Se escala la silueta opaca de CADA frame a la misma altura.
  const b = poseSet.bounds[pose.dir]?.[frame] ?? { left: w * 0.2, right: w * 0.8, top: h * 0.08, bottom: h - 3, width: w * 0.6, height: h * 0.78 };
  const k = escalaFrameCivil(b.height);
  const dw = Math.max(1, Math.round(w * k)), dh = Math.max(1, Math.round(h * k));
  const dx = Math.round(x - ((b.left + b.right + 1) / 2) * k);
  const dy = Math.round(y - (b.bottom + 1) * k);
  if (elegido) { g.strokeStyle = "#ffd23f"; g.lineWidth = 1.5; g.beginPath(); g.ellipse(x, y - 1, 6, 2.5, 0, 0, Math.PI * 2); g.stroke(); }
  sombra(g, x, y, Math.max(4, b.width * k));
  // Pixel art sin interpolación; todos los habitantes, incluidos los cargos reales, pasan por el mismo renderer civil.
  const prev = g.imageSmoothingEnabled;
  g.imageSmoothingEnabled = false;
  g.drawImage(image, frame * w, 0, w, h, dx, dy, dw, dh);
  g.imageSmoothingEnabled = prev;
}
/** Compatibilidad: factor del adulto de la corte (los clics sobre habitantes lo usan para el área de toque). */
export const ESCALA_NPC = escalaHabitante("corte", "villager");

/** `sinHierba`: el suelo queda transparente para que el reino se funda con el pasto del mapa del mundo. */
export type OpcionesEscena = { lotes?: number | number[]; elegido?: string | null; sinHierba?: boolean; plaza?: { x: number; y: number }; nivelClan?: number };

/** Caja (px de escena) que ocupa el reino con estas parcelas: el que dibuja traslada el contexto por (−x0, −y0) y da un lienzo de ese tamaño. */
export function rejillaReino(niveles: Record<string, number>, lotes: number | number[], op: { plaza?: { x: number; y: number }; nivelClan?: number } = {}) {
  return capitalDe(niveles, lotes, op).rejilla;
}

/** Dibuja la capital. `g` debe tener ya la escala deseada (1 = 960 × 640). */
export function dibujarEscenaReino(g: CanvasRenderingContext2D, a: FortalezaAssets, d: FortalezaDatos, t: number, op: OpcionesEscena = {}) {
  const cap = capitalDe(d.niveles, op.lotes ?? 0, { plaza: op.plaza, nivelClan: op.nivelClan });
  g.imageSmoothingEnabled = false;
  const base = suelo(a, cap, op.sinHierba);
  if (base) g.drawImage(base, cap.rejilla.x0, cap.rejilla.y0);
  else if (!op.sinHierba) { g.fillStyle = "#5c8a3a"; g.fillRect(cap.rejilla.x0, cap.rejilla.y0, cap.rejilla.x1 - cap.rejilla.x0, cap.rejilla.y1 - cap.rejilla.y0); }

  // Foso animado (debajo de todo): agua continua, orilla de césped y muros dentro del agua, con caché por capital.
  dibujarFoso(g, cap, t);

  // Estanque de Fan-tasy: cuatro cuadros de agua y ondas en celdas fijas (hash de la celda, sin azar).
  const agua = cap.suelos.find((q) => q.id === "agua_hay"), aguaIm = agua ? imagen(`${PIXOR_BASE}/${encodeURI(AGUA_HAY.ruta)}`) : null;
  if (agua && aguaIm) {
    const fr = Math.floor(t / 260) % AGUA_HAY.cuadros;
    for (const [x, y] of agua.celdas) {
      const h = hash32(x, y, 3), onda = h % 5 === 0;
      const [bx, by] = onda ? AGUA_HAY.ondas[h % AGUA_HAY.ondas.length] : [AGUA_HAY.base[0] + fr * AGUA_HAY.paso, AGUA_HAY.base[1]];
      g.drawImage(aguaIm, bx, by, 16, 16, x * CELDA, y * CELDA, CELDA, CELDA);
    }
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
  // 6.1: muralla con volumen. Una entrada de profundidad por fila de planta: losa elevada, parapeto, repisa y cara de sillería.
  cap.lienzos.forEach((l, i) => {
    const idx = (i === 0 ? 0 : 1) as 0 | 1, tiles = tilesMuro(l.oscuro, idx);
    if (!tiles) return;
    const datos = datosMuralla(l, idx);
    for (const fila of datos.filas) lista.push({ y: (fila.y + 1) * CELDA, f: () => dibujarFilaMuralla(g, fila, tiles) });
    const ant = imagen(`${MUR}/wall_torch_16x16_6f.png`);
    if (ant) for (const c of l.antorchas) lista.push({ y: c.y + 0.3, f: () => g.drawImage(ant, (Math.floor(t / 130) % 6) * 16, 0, 16, 16, c.x, c.y - 22, 16, 16) });
  });
  // 6.1: cuerpos del palacio, con el mismo volumen que la muralla (losa, almenas, repisa y sillería con ventanas).
  for (const b of cap.bloques) {
    const tiles = tilesMuro(b.oscuro, b.perfil);
    if (!tiles) continue;
    const datos = datosBloque(b);
    for (const fila of datos.filas) lista.push({ y: (fila.y + 1) * CELDA, f: () => dibujarFilaMuralla(g, fila, tiles) });
  }
  for (const o of cap.objs) lista.push({ y: o.y, f: () => dibujarObj(g, a, d, o, t) });
  for (const animal of cap.fauna) lista.push({ y: poseAnimal(animal, t).y + 0.25, f: () => dibujarFauna(g, a, animal, t) });
  for (const n of cap.npcs) { const pz = poseDe(n, t); lista.push({ y: pz.y + 0.5, f: () => dibujarNpc(g, a, n, t, op.elegido === n.id) }); }
  lista.sort((p, q) => p.y - q.y);
  for (const it of lista) it.f();
}

/** El habitante bajo un punto del lienzo (coordenadas de 960 × 640), o null. */
export function npcEn(niveles: Record<string, number>, lotes: number | number[], x: number, y: number, t: number, op: { plaza?: { x: number; y: number }; nivelClan?: number } = {}) {
  const cap = capitalDe(niveles, lotes, op);
  let mejor: { npc: Npc; texto: string; x: number; y: number; d: number } | null = null;
  for (const n of cap.npcs) {
    const p = poseDe(n, t);
    const dx = x - p.x, dy = y - (p.y - alturaDeRol(n.rol) / 2);
    const dist = Math.hypot(dx, dy * 0.8);
    if (dist < 11 && (!mejor || dist < mejor.d)) mejor = { npc: n, texto: p.texto, x: p.x, y: p.y, d: dist };
  }
  return mejor;
}
