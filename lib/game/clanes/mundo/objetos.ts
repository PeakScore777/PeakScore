import { ZONAS, centroDe } from "./zonas";
import { SEA, campo, floraDe, muestraNueva, zonaMasCercana } from "./terreno";
import { redes, plazasDe } from "./rutas";
import { hash2, hashStr, mulberry32 } from "./ruido";
import type { Flora } from "./zonas";

/**
 * Objetos del mundo (árboles, casas, rocas, flores…) colocados por celdas de
 * 14 m: cada celda decide lo suyo con la semilla del mundo, así que cualquier
 * pedazo del mapa se puede dibujar solo y siempre queda igual.
 * Los nombres: "sv:" y "sr:" salen del catálogo de adornos, "vb:" de los edificios
 * de la aldea y "p:" son sprites dibujados por código.
 */

export type Obj = { k: string; x: number; y: number };
export type Decal = { t: "muelle"; x: number; y: number; ang: number; largo: number; ancho: number } | { t: "pad"; x: number; y: number; r: number } | { t: "plaza"; x: number; y: number; r: number } | { t: "campo"; x: number; y: number };

export const CE = 14;
/** Tamaño de cada sprite en metros por píxel del arte (los árboles miden ~11 m). */
export const ESC = 0.14;

const tmp = muestraNueva();
const cache = new Map<number, Obj[]>();

const pick = <T,>(a: T[], r: number) => a[Math.min(a.length - 1, Math.floor(r * a.length))];

export function arbolDe(f: Flora, r: number): string | null {
  switch (f) {
    case "roble": return r < 0.35 ? "sv:tree_oak" : r < 0.6 ? "sv:tree_oak_large" : r < 0.88 ? "sv:tree_oak_small" : "sv:tree_apple";
    case "pino": return r < 0.4 ? "sv:tree_pine" : r < 0.7 ? "sv:tree_pine_large" : "sv:tree_pine_small";
    case "mixto": return r < 0.28 ? "sv:tree_oak" : r < 0.42 ? "sv:tree_oak_large" : r < 0.68 ? "sv:tree_pine" : r < 0.84 ? "sv:tree_pine_large" : r < 0.95 ? "sv:tree_oak_small" : "sv:tree_round_autumn";
    case "selva": return `sr:arbol_${1 + Math.floor(r * 5)}`;
    case "cerezo": return r < 0.55 ? "sv:tree_round_blossom" : r < 0.8 ? "sv:tree_oak_small" : "sv:tree_apple";
    case "otono": return r < 0.55 ? "sv:tree_round_autumn" : "p:muerto";
    case "muerto": return r < 0.75 ? "p:muerto" : r < 0.9 ? "sv:tree_round_autumn" : "sv:tree_pine_small";
    case "acacia": return "p:acacia";
    case "palma": return "p:palma";
    case "cactus": return r < 0.8 ? "p:cactus" : "p:palma";
    case "frailejon": return "p:frailejon";
    case "manglar": return r < 0.5 ? "sr:arbol_2" : "sr:arbol_5";
    default: return null;
  }
}

// ---------------------------------------------------------------- Poblados

const CASAS = ["roja", "verde", "azul"];
const casa = (r: number, g: number) => `sr:casa_${CASAS[Math.floor(r * 3) % 3]}_${1 + Math.floor(g * 8)}`;

type Estructuras = { obj: Obj[]; dec: Decal[]; huella: [number, number, number][] };
const pobladoCache = new Map<number, Estructuras>();

/** Casas, plaza y edificios de la región. Cada región tiene su manera de ser un pueblo. */
export function poblado(zi: number): Estructuras {
  const hit = pobladoCache.get(zi);
  if (hit) return hit;
  const z = ZONAS[zi];
  const [cx, cy] = centroDe(z);
  const R = redes();
  const rnd = mulberry32(hashStr(z.id) ^ 0x51ed);
  const out: Estructuras = { obj: [], dec: [], huella: [] };
  const libre = (x: number, y: number, r: number) => {
    const m = campo(x, y, tmp);
    if (m.E < SEA + 0.03 || m.E > 0.6) return false;
    if (R.distRio(x, y, r + 40) < r + 6 || R.distCamino(x, y, r + 30) < r * 0.5) return false;
    return !out.huella.some(([a, b, c]) => Math.hypot(a - x, b - y) < c + r);
  };
  const poner = (k: string, x: number, y: number, r: number, cerca = false) => {
    // Con `cerca`, si el sitio está ocupado prueba alrededor (edificios importantes: capilla, posada…).
    for (let t = 0; t < (cerca ? 18 : 1); t++) {
      const a = t * 2.4, d = t * 5;
      const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d;
      if (!libre(px, py, r)) continue;
      out.obj.push({ k, x: Math.round(px), y: Math.round(py) });
      out.huella.push([px, py, r]);
      return true;
    }
    return false;
  };
  const casas = (n: number, r0: number, r1: number, fn?: (r: number, g: number) => string) => {
    let hecho = 0;
    for (let t = 0; t < n * 14 && hecho < n; t++) {
      const a = rnd() * Math.PI * 2, d = r0 + (r1 - r0) * Math.sqrt(rnd());
      if (poner(fn ? fn(rnd(), rnd()) : casa(rnd(), rnd()), cx + Math.cos(a) * d, cy + Math.sin(a) * d, 9)) hecho++;
    }
  };
  const sueltos = (k: string | string[], n: number, r0: number, r1: number, r: number) => {
    let hecho = 0;
    for (let t = 0; t < n * 12 && hecho < n; t++) {
      const a = rnd() * Math.PI * 2, d = r0 + (r1 - r0) * Math.sqrt(rnd());
      if (poner(Array.isArray(k) ? pick(k, rnd()) : k, cx + Math.cos(a) * d, cy + Math.sin(a) * d, r)) hecho++;
    }
  };
  out.dec.push({ t: "plaza", x: cx, y: cy, r: 26 });
  switch (z.id) {
    case "aldea":
      out.obj.push({ k: "vb:fountain_anim", x: cx, y: cy + 6 });
      out.huella.push([cx, cy, 14]);
      casas(20, 40, 150);
      poner("vb:chapel", cx - 62, cy - 44, 12, true);
      poner("vb:inn", cx + 58, cy - 40, 12, true);
      poner("vb:shop_bakery", cx - 52, cy + 48, 9, true);
      poner("vb:shop_potions", cx + 50, cy + 50, 9, true);
      poner("vb:market_stall_fruit", cx - 24, cy + 30, 6, true);
      poner("vb:market_stall_bread", cx + 24, cy + 32, 6, true);
      poner("vb:blacksmith_forge_anim", cx + 96, cy + 10, 10, true);
      poner("vb:windmill_anim", cx - 180, cy + 120, 14, true);
      poner("vb:barn", cx + 200, cy + 150, 16, true);
      break;
    case "pradera": casas(5, 35, 120); poner("vb:barn", cx - 70, cy + 50, 16, true); sueltos("sv:hay_bale", 6, 40, 130, 4); sueltos("vb:well", 1, 20, 40, 5); break;
    case "valle-flores": casas(7, 40, 140, (r, g) => `sr:casa_${CASAS[Math.floor(r * 3) % 3]}_${1 + Math.floor(g * 6)}`); sueltos("sv:rose_arch", 3, 20, 80, 6); sueltos("vb:well", 1, 14, 30, 5); break;
    case "laguna": casas(10, 50, 160); poner("vb:inn", cx - 40, cy - 30, 12, true); sueltos("vb:market_stall_green", 2, 20, 60, 6); break;
    case "rio": casas(7, 40, 140); poner("vb:windmill_anim", cx + 90, cy - 70, 14, true); poner("vb:barn", cx - 100, cy + 70, 16, true); break;
    case "bosque": casas(6, 40, 150, (r, g) => `sr:casa_verde_${1 + Math.floor(g * 8)}`); sueltos("sv:woodpile", 3, 30, 110, 5); sueltos("sv:campfire", 2, 15, 60, 4); sueltos("sv:log_pile", 3, 30, 130, 5); break;
    case "cementerio": poner("vb:chapel_night", cx, cy - 20, 12, true); for (let i = 0; i < 46; i++) { const a = rnd() * 6.28, d = 25 + rnd() * 150; poner(rnd() < 0.7 ? "p:lapida" : "p:cruz", cx + Math.cos(a) * d, cy + 40 + Math.sin(a) * d * 0.8, 3.5); } break;
    case "manglar": casas(7, 30, 150, (r, g) => `sr:casa_azul_${1 + Math.floor(g * 8)}`); sueltos("p:bote", 4, 40, 160, 5); break;
    case "cueva": poner("p:cueva", cx, cy, 24); sueltos(["sv:rock_large", "sv:rock_mossy", "sv:rock_medium"], 14, 30, 160, 4); sueltos("sv:campfire", 1, 40, 60, 4); break;
    case "templo": poner("p:piramide", cx, cy, 36); sueltos("p:columna", 8, 45, 110, 3); sueltos("p:columna_rota", 6, 45, 130, 3); casas(4, 120, 220, (r, g) => `sr:casa_verde_${1 + Math.floor(g * 8)}`); break;
    case "torre": poner("p:torre", cx, cy, 14); casas(4, 40, 120); sueltos(["sv:rock_large", "sv:rock_mossy"], 8, 40, 150, 4); break;
    case "nevado": casas(6, 30, 130, (r, g) => `sr:casa_azul_${1 + Math.floor(g * 8)}`); sueltos("sv:campfire", 2, 20, 60, 4); sueltos("sv:woodpile", 3, 25, 90, 5); break;
    case "cascada": poner("p:cascada", cx, cy - 60, 20); casas(3, 70, 140); sueltos(["sv:rock_large", "sv:rock_mossy"], 10, 30, 160, 4); break;
    case "paramo": casas(4, 40, 120, (r, g) => `sr:casa_roja_${1 + Math.floor(g * 8)}`); sueltos(["sv:rock_large", "sv:rock_mossy"], 10, 30, 160, 4); sueltos("sv:hay_bale", 4, 30, 100, 4); break;
    case "volcan": for (let i = 0; i < 9; i++) { const a = i * 0.7 + rnd(), d = 20 + rnd() * 90; poner("p:tienda", cx + Math.cos(a) * d, cy + Math.sin(a) * d, 9); } sueltos("sv:campfire", 3, 10, 70, 4); sueltos(["sv:rock_large", "sv:rock_mossy"], 14, 30, 160, 4); break;
    case "campamento": for (let i = 0; i < 14; i++) { const a = i * 0.9 + rnd(), d = 25 + rnd() * 120; poner("p:tienda", cx + Math.cos(a) * d, cy + Math.sin(a) * d, 9); } sueltos("sv:campfire", 4, 10, 80, 4); sueltos("sv:crate", 6, 20, 100, 3); sueltos("sv:barrel", 6, 20, 100, 3); break;
    case "ruinas": poner("p:arco", cx, cy, 18); sueltos("p:columna", 14, 25, 150, 3); sueltos("p:columna_rota", 14, 25, 170, 3); sueltos("p:muro", 10, 40, 170, 8); break;
    case "mina": poner("p:bocamina", cx, cy, 22); sueltos("sv:cart", 3, 30, 90, 6); sueltos(["sv:rock_large", "sv:rock_mossy", "sv:rock_medium"], 16, 30, 170, 4); sueltos("sv:crate", 5, 30, 100, 3); casas(3, 80, 150, (r, g) => `sr:casa_roja_${1 + Math.floor(g * 8)}`); break;
    case "desierto": casas(8, 35, 150, (r, g) => `sr:casa_roja_${1 + Math.floor(g * 8)}`); sueltos("sv:water_trough", 1, 15, 30, 6); break;
    case "sabana": casas(6, 40, 160); poner("vb:barn", cx - 80, cy + 60, 16, true); sueltos("sv:hay_bale", 8, 40, 170, 4); sueltos("sv:fence_h", 8, 50, 170, 4); sueltos("sv:water_trough", 3, 20, 100, 6); break;
    case "cafetal": casas(10, 40, 170); poner("vb:barn", cx + 90, cy - 70, 16, true); sueltos("sv:sack", 6, 25, 110, 3); sueltos("sv:crate", 4, 25, 110, 3); break;
    case "puerto": casas(10, 45, 160); poner("vb:inn", cx + 40, cy - 40, 12, true); sueltos(["vb:market_stall_fruit", "vb:market_stall_bread", "vb:market_stall_green"], 4, 20, 80, 6); sueltos("sv:barrel", 8, 20, 120, 3); sueltos("sv:crate", 6, 20, 120, 3); break;
    case "playa": casas(7, 40, 150, (r, g) => `sr:casa_azul_${1 + Math.floor(g * 8)}`); sueltos("sv:picnic_basket", 3, 20, 120, 3); break;
    case "isla-tesoro": out.obj.push({ k: "p:cofre", x: cx, y: cy }); out.huella.push([cx, cy, 8]); sueltos("p:bote", 1, 60, 120, 5); break;
    default: casas(6, 40, 140);
  }
  // Muelles: hacia el agua más cercana, en los lugares donde la gente vive de ella.
  if (["puerto", "laguna", "playa", "manglar", "isla-tesoro"].includes(z.id)) {
    let nm = 0;
    for (let k = 0; k < 24 && nm < (z.id === "puerto" ? 4 : 2); k++) {
      const ang = (k / 24) * Math.PI * 2 + 0.3;
      let px = cx, py = cy, visto = false;
      for (let d = 30; d < 420; d += 6) {
        const x = cx + Math.cos(ang) * d, y = cy + Math.sin(ang) * d;
        const e = campo(x, y, tmp).E;
        if (e < SEA - 0.004) { visto = true; break; }
        px = x; py = y;
      }
      if (!visto || out.dec.some((d) => d.t === "muelle" && Math.hypot(d.x - px, d.y - py) < 90)) continue;
      out.dec.push({ t: "muelle", x: px - Math.cos(ang) * 8, y: py - Math.sin(ang) * 8, ang, largo: 46, ancho: 6 });
      out.obj.push({ k: "p:bote", x: px + Math.cos(ang) * 30 - Math.sin(ang) * 7, y: py + Math.sin(ang) * 30 + Math.cos(ang) * 7 });
      nm++;
    }
  }
  pobladoCache.set(zi, out);
  return out;
}

// ---------------------------------------------------------------- Celdas

const PEQ_PRADO = ["sv:tall_grass_a", "sv:tall_grass_b", "sv:bush_green", "sv:bush_round"];
const FLORES = ["sv:flowers_mixed", "sv:flowers_red", "sv:flowers_blue", "sv:flowers_white_yellow", "sv:bush_flowers_pink", "sv:bush_flowers_yellow"];
const ROCAS = ["sv:rock_large", "sv:rock_medium", "sv:rock_small", "sv:rock_mossy"];

function celda(i: number, j: number): Obj[] {
  const key = (j + 4000) * 10000 + (i + 4000);
  const hit = cache.get(key);
  if (hit) return hit;
  if (cache.size > 40000) cache.clear();
  const out: Obj[] = [];
  cache.set(key, out);
  const x0 = i * CE, y0 = j * CE;
  if (x0 < 0 || y0 < 0 || x0 > 10000 || y0 > 10000) return out;
  const m = campo(x0 + CE / 2, y0 + CE / 2, tmp);
  const E = m.E;
  const R = redes();
  const zi = zonaMasCercana(x0 + CE / 2, y0 + CE / 2);
  const z = ZONAS[zi];
  const H = (n: number) => hash2(i, j, n);
  const flora = floraDe(m.dom);

  if (E < SEA - 0.003) {
    // Agua: nenúfares en aguas bajas de lagos y juncos en el manglar.
    if (E > SEA - 0.05 && m.pantano < 0.3 && H(1) < 0.05) out.push({ k: "sv:lily_pad_flower", x: x0 + H(2) * CE, y: y0 + H(3) * CE });
    if (m.pantano > 0.2 && E > SEA - 0.03 && H(4) < 0.1) out.push({ k: "sv:lily_pad", x: x0 + H(5) * CE, y: y0 + H(6) * CE });
    return out;
  }
  const pl = plazasDe(z.id);
  const est = poblado(zi);
  const bloqueado = (x: number, y: number, r: number) => {
    for (const p of pl) if (Math.hypot(p.x - x, p.y - y) < 64) return true;
    for (const [a, b, c] of est.huella) if (Math.hypot(a - x, b - y) < c + r) return true;
    const [cx, cy] = centroDe(z);
    if (Math.hypot(cx - x, cy - y) < 34) return true;
    if (R.distCamino(x, y, 20) < 6 + r * 0.4) return true;
    const dr = R.distRio(x, y, 40);
    return dr < 5 + r * 0.4;
  };
  const dry = E > SEA + 0.016;

  // Orilla: juncos.
  if (!dry && E >= SEA - 0.003) {
    if (H(7) < 0.35 && m.pantano < 0.5) { const x = x0 + H(8) * CE, y = y0 + H(9) * CE; if (!bloqueado(x, y, 2)) out.push({ k: "sv:reeds", x, y }); }
    if (flora === "palma" && H(10) < 0.18) { const x = x0 + H(11) * CE, y = y0 + H(12) * CE; if (!bloqueado(x, y, 4)) out.push({ k: "p:palma", x, y }); }
    return out;
  }

  // Árboles.
  const nieveOk = m.nieve < 0.92;
  const dens = m.bosque;
  if (dens > 0.04 && nieveOk && m.lava < 0.05) {
    for (let a = 0; a < 3; a++) {
      if (H(20 + a) > dens * 1.5) continue;
      const x = x0 + H(30 + a) * CE, y = y0 + H(40 + a) * CE;
      const k = arbolDe(m.nieve > 0.35 ? "pino" : flora, H(50 + a));
      if (!k || bloqueado(x, y, 5)) continue;
      if (E < SEA + 0.04) { const e2 = campo(x, y, tmp).E; if (e2 < SEA + 0.018) continue; }
      out.push({ k, x, y });
    }
  }
  // Árboles sueltos en zonas abiertas (huertos, acacias, cactus).
  if (dens <= 0.04 && flora !== "ninguna" && z.arbol > 0.04 && H(60) < z.arbol * 0.22 && m.agr < 0.3 && m.nieve < 0.5 && m.lava < 0.05) {
    const x = x0 + H(61) * CE, y = y0 + H(62) * CE;
    const k = arbolDe(flora, H(63));
    if (k && !bloqueado(x, y, 5) && campo(x, y, tmp).E > SEA + 0.02) out.push({ k, x, y });
  }
  // Pastos, arbustos y flores.
  const pasto = m.nieve < 0.4 && m.lava < 0.1 && m.duna < 0.5 && flora !== "cactus";
  if (pasto && H(70) < 0.34 && m.agr < 0.4) {
    const x = x0 + H(71) * CE, y = y0 + H(72) * CE;
    if (!bloqueado(x, y, 2)) out.push({ k: pick(PEQ_PRADO, H(73)), x, y });
  }
  if (m.flores > 0.1 && H(74) < m.flores * 0.8) {
    const x = x0 + H(75) * CE, y = y0 + H(76) * CE;
    if (!bloqueado(x, y, 2)) out.push({ k: pick(FLORES, H(77)), x, y });
  }
  // Rocas donde el terreno es de roca.
  const rocoso = z.alt > 0.25 || m.nieve > 0.1 || m.duna > 0.3 || m.lava > 0.02;
  if ((rocoso && H(80) < 0.14) || H(81) < 0.012) {
    const x = x0 + H(82) * CE, y = y0 + H(83) * CE;
    if (!bloqueado(x, y, 3) && m.lava < 0.2) out.push({ k: pick(ROCAS, H(84)), x, y });
  }
  if (flora === "mixto" || flora === "selva" || flora === "roble") {
    if (H(90) < 0.025) { const x = x0 + H(91) * CE, y = y0 + H(92) * CE; if (!bloqueado(x, y, 2)) out.push({ k: H(93) < 0.5 ? "sv:mushrooms_red" : "sv:mushrooms_brown", x, y }); }
    if (H(94) < 0.012) { const x = x0 + H(95) * CE, y = y0 + H(96) * CE; if (!bloqueado(x, y, 3)) out.push({ k: H(97) < 0.5 ? "sv:stump" : "sv:log_pile", x, y }); }
  }
  if (flora === "frailejon" && H(98) < 0.22) { const x = x0 + H(99) * CE, y = y0 + H(100) * CE; if (!bloqueado(x, y, 3)) out.push({ k: "p:frailejon", x, y }); }
  if (flora === "cactus" && H(101) < 0.07 && m.duna > 0.3) { const x = x0 + H(102) * CE, y = y0 + H(103) * CE; if (!bloqueado(x, y, 3)) out.push({ k: "p:cactus", x, y }); }
  return out;
}

/** Todos los objetos cuya base cae en el rectángulo (más un margen para los que sobresalen). */
export function objetosEn(x0: number, y0: number, x1: number, y1: number, margen = 22, celdas = true): Obj[] {
  const out: Obj[] = [];
  const i0 = Math.floor((x0 - margen) / CE), i1 = Math.floor((x1 + margen) / CE);
  const j0 = Math.floor((y0 - margen) / CE), j1 = Math.floor((y1 + margen + 8) / CE);
  const zonas = new Set<number>();
  if (celdas) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) for (const o of celda(i, j)) out.push(o);
  // Poblados de las regiones cercanas.
  for (let zi = 0; zi < ZONAS.length; zi++) {
    const z = ZONAS[zi];
    const [cx, cy] = centroDe(z);
    if (cx + z.r * 0.8 < x0 - 60 || cx - z.r * 0.8 > x1 + 60 || cy + z.r * 0.8 < y0 - 60 || cy - z.r * 0.8 > y1 + 80) continue;
    zonas.add(zi);
    for (const o of poblado(zi).obj) if (o.x > x0 - 60 && o.x < x1 + 60 && o.y > y0 - 30 && o.y < y1 + 90) out.push(o);
  }
  return out;
}

export function decalesEn(x0: number, y0: number, x1: number, y1: number, pads = true): Decal[] {
  const out: Decal[] = [];
  for (let zi = 0; zi < ZONAS.length; zi++) {
    const z = ZONAS[zi];
    if (z.x + z.r * 1.5 < x0 || z.x - z.r * 1.5 > x1 || z.y + z.r * 1.5 < y0 || z.y - z.r * 1.5 > y1) continue;
    for (const d of poblado(zi).dec) out.push(d);
    if (pads) for (const p of plazasDe(z.id)) if (p.x > x0 - 90 && p.x < x1 + 90 && p.y > y0 - 90 && p.y < y1 + 90) out.push({ t: "pad", x: p.x, y: p.y, r: 62 });
  }
  return out;
}
