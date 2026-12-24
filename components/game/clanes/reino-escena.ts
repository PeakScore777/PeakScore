import { autotile, recinto } from "@/lib/game/clanes/constructor/autotile";
import { imagen } from "@/lib/game/clanes/constructor/render";
import { PIEZA_POR_ID } from "@/lib/game/clanes/constructor/catalogo";
import { fosoProgreso, muroAntorchas, muroBanderas, muroEstilo, muroProgreso, nv, portonEstilo, torreEstilo, torrePieza, torresCantidad, vigiaEstilo } from "@/lib/game/clanes/reino";
import { H, W, asset, dibujarAntorcha, dibujarTorreMadera, drawBanner, edificiosAldea, type FortalezaAssets, type FortalezaDatos, type Plano } from "@/components/game/clanes/fortaleza";

/**
 * Escena del Reino: 720×480. Cada estructura se dibuja con SU nivel y nada más. Las murallas, torres, portón, vigía y foso
 * usan el arte del pack CastleKingdom (el mismo del mapa); los edificios del pueblo, el del kit de la aldea.
 */
const S = 32; // píxeles por celda de muralla (la hoja es de 16 px, ampliada ×2 sin suavizar)
const A = [3, 2] as const, B = [19, 12] as const; // esquinas del anillo, en celdas
const HUECO = { x0: 9, x1: 13, y: 12 }; // las 5 celdas de la entrada, en el lado sur

const sprite = (id: string) => { const p = PIEZA_POR_ID.get(id); return p ? { p, im: imagen(p.sprite) } : null; };

function celdasAnillo(): [number, number][] {
  // Sentido horario empezando a la izquierda del hueco: así la empalizada "crece" desde la entrada.
  const todas = recinto([A[0], A[1]], [B[0], B[1]]);
  const clave = new Set(todas.map(([x, y]) => `${x},${y}`));
  const orden: [number, number][] = [];
  const vistos = new Set<string>();
  let x: number = HUECO.x0 - 1, y: number = B[1];
  const dirs: [number, number][] = [[-1, 0], [0, -1], [1, 0], [0, 1]];
  let d = 0;
  for (let i = 0; i < todas.length + 8 && !vistos.has(`${x},${y}`); i++) {
    orden.push([x, y]); vistos.add(`${x},${y}`);
    // gira a la derecha mientras pueda (recorrido por el perímetro)
    let movido = false;
    for (const g of [d, (d + 1) % 4, (d + 3) % 4]) {
      const [dx, dy] = dirs[g];
      const nx = x + dx, ny = y + dy;
      if (clave.has(`${nx},${ny}`) && !vistos.has(`${nx},${ny}`)) { x = nx; y = ny; d = g; movido = true; break; }
    }
    if (!movido) break;
  }
  for (const c of todas) if (!vistos.has(`${c[0]},${c[1]}`)) orden.push(c as [number, number]);
  return orden;
}
const ANILLO = celdasAnillo();
const enHueco = (x: number, y: number) => y === HUECO.y && x >= HUECO.x0 && x <= HUECO.x1;

function tierra(g: CanvasRenderingContext2D, a: FortalezaAssets, niveles: Record<string, number>) {
  const hierba = asset(a, "village-grass-tile-32");
  g.imageSmoothingEnabled = false;
  if (hierba) for (let y = 0; y < H; y += 32) for (let x = 0; x < W; x += 32) g.drawImage(hierba, x, y);
  else { g.fillStyle = "#5c8a3a"; g.fillRect(0, 0, W, H); }
  // Camino empedrado de la entrada al salón cuando el salón llega al 17.
  if (nv(niveles.salon) >= 17) {
    const camino = asset(a, "village-cobblestone-32");
    if (camino) for (let y = 316; y < H; y += 32) { g.drawImage(camino, 320, y); g.drawImage(camino, 352, y); }
  }
}

/** Celdas de muro con su tile de autotile. */
function dibujarMuros(g: CanvasRenderingContext2D, id: string, celdas: [number, number][], t: number) {
  void t;
  const sp = sprite(id);
  if (!sp?.im) return;
  for (const q of autotile(celdas)) g.drawImage(sp.im, (q.tile % 8) * 16, Math.floor(q.tile / 8) * 16, 16, 16, q.x * S, q.y * S - 6, S, S);
}

export function dibujarEscenaReino(g: CanvasRenderingContext2D, a: FortalezaAssets, d: FortalezaDatos, t: number) {
  const n = (k: string) => nv(d.niveles[k]);
  g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, W, H);
  tierra(g, a, d.niveles);
  // Baja todo 14 px para que las torres de las esquinas superiores no queden cortadas por el borde.
  g.save();
  g.translate(0, 14);

  // Foso (debajo de todo): un anillo de agua una celda fuera de la muralla, sin cortar la entrada.
  const fp = fosoProgreso(n("murallas"));
  const foso = sprite("foso");
  if (fp > 0 && foso?.im) {
    const anillo = recinto([A[0] - 1, A[1] - 1], [B[0] + 1, B[1] + 1]).filter(([x, y]) => !(y === B[1] + 1 && x >= HUECO.x0 && x <= HUECO.x1));
    const k = Math.ceil(anillo.length * fp), fr = Math.floor(t / 140) % 6;
    for (const [x, y] of anillo.slice(0, k)) g.drawImage(foso.im, fr * 16, 0, 16, 16, x * S, y * S - 6, S, S);
  }

  // Edificios del pueblo (cada uno con su propio nivel) y su ordenación por profundidad.
  const plano: Plano = { dibujables: [], bloques: [] };
  edificiosAldea(g, a, d, t, plano);

  // Murallas
  const estilo = muroEstilo(n("murallas"));
  if (estilo !== "ninguno") {
    const hay = n("porton") > 0;
    const celdas = ANILLO.filter(([x, y]) => !(hay && enHueco(x, y)));
    const k = Math.ceil(celdas.length * muroProgreso(n("murallas")));
    const usadas = celdas.slice(0, k);
    if (estilo === "empalizada") {
      const pal = sprite("muro_empalizada");
      if (pal?.im) for (const [x, y] of usadas) plano.dibujables.push({ y: y * S + S, dibujar: () => g.drawImage(pal.im!, x * S, y * S - 32, S, 64) });
    } else {
      const id = estilo === "piedra_oscura" ? "muro_piedra_oscura" : "muro_piedra_clara";
      g.save();
      dibujarMuros(g, id, usadas, t);
      g.restore();
      // Antorchas y banderas: sobre el muro, repartidas por el anillo.
      const ant = muroAntorchas(n("murallas"));
      for (let i = 0; i < ant; i++) {
        const c = usadas[Math.floor(((i + 0.5) / Math.max(1, ant)) * usadas.length)];
        if (c) plano.dibujables.push({ y: c[1] * S + S + 2, dibujar: () => dibujarAntorcha(g, c[0] * S + S / 2 - 2, c[1] * S + 6, t + i * 90) });
      }
      const bn = muroBanderas(n("murallas"));
      if (bn) for (const [cx, cy] of [[A[0] + 3, A[1]], [B[0] - 3, A[1]], [A[0] + 3, B[1]], [B[0] - 3, B[1]]]) {
        plano.dibujables.push({ y: cy * S + S + 3, dibujar: () => drawBanner(g, cx * S + 14, cy * S + 12, d.color, d.estandarte, t / 90 + cx) });
      }
    }
  }

  // Torres de esquina (independientes de las murallas)
  const esquinas: [number, number][] = [[A[0], B[1]], [B[0], B[1]], [A[0], A[1]], [B[0], A[1]]]; // sur-izq, sur-der, norte-izq, norte-der
  const tn = torresCantidad(n("torres")), ts = torreEstilo(n("torres")), tp = torrePieza(ts);
  for (let i = 0; i < tn; i++) {
    const [cx, cy] = esquinas[i];
    const x = cx * S + S / 2, base = cy * S + S + 8;
    if (!tp) plano.dibujables.push({ y: base, dibujar: () => dibujarTorreMadera(g, x, base, Math.max(1, n("torres"))) });
    else { const sp = sprite(tp); if (sp?.im) plano.dibujables.push({ y: base, dibujar: () => { const w = sp.p.pxW * 1.5, h = sp.p.pxH * 1.5; g.drawImage(sp.im!, Math.round(x - w / 2), Math.round(base - h), w, h); } }); }
  }

  // Torre de vigía: al fondo, en el centro del lado norte
  const ve = vigiaEstilo(n("vigia"));
  if (ve !== "ninguno") {
    const x = 238, base = 124;
    const pieza = torrePieza(ve);
    if (!pieza) plano.dibujables.push({ y: base, dibujar: () => dibujarTorreMadera(g, x, base, Math.max(1, n("vigia"))) });
    else { const sp = sprite(pieza); if (sp?.im) plano.dibujables.push({ y: base, dibujar: () => { const w = sp.p.pxW * 1.5, h = sp.p.pxH * 1.5; g.drawImage(sp.im!, Math.round(x - w / 2), Math.round(base - h), w, h); if (n("vigia") >= 30) drawBanner(g, x + 16, base - h + 14, d.color, d.estandarte, t / 90); } }); }
  }

  // Portón (independiente de todo)
  const pe = portonEstilo(n("porton"));
  const cx = ((HUECO.x0 + HUECO.x1 + 1) / 2) * S, baseP = HUECO.y * S + S + 6;
  if (pe === "empalizada") {
    const sp = sprite("porton_empalizada");
    if (sp?.im) plano.dibujables.push({ y: baseP, dibujar: () => g.drawImage(sp.im!, Math.round(cx - 48), baseP - 96, 96, 96) });
  } else if (pe !== "ninguno") {
    const casa = sprite(pe === "casa_guardia_oscura" ? "casa_guardia_oscura" : "casa_guardia");
    if (pe !== "casa_guardia") {
      const pu = sprite("puente_levadizo");
      if (pu?.im) g.drawImage(pu.im, (Math.floor(t / 150) % 8) * 32, 0, 32, 80, Math.round(cx - 18), baseP - 30, 36, 90);
    }
    if (casa?.im) plano.dibujables.push({ y: baseP, dibujar: () => {
      g.drawImage(casa.im!, Math.round(cx - 64), baseP - 102, 128, 102);
      if (pe === "casa_guardia_oscura") { dibujarAntorcha(g, cx - 76, baseP - 14, t); dibujarAntorcha(g, cx + 72, baseP - 14, t + 120); }
    } });
  }

  plano.dibujables.sort((p, q) => p.y - q.y);
  for (const item of plano.dibujables) item.dibujar();
  g.restore();
}
