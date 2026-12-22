"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { WorldMap, Zone as MapZone } from "@/lib/game/world/map";
import type { ArtSet, Sprite } from "@/lib/game/world/art";
import styles from "@/components/game/clanes/clanes.module.css";
import { ETAPAS, H as FH, W as FW, drawFortaleza, loadFortalezaAssets } from "@/components/game/clanes/fortaleza";

type Fortaleza = { id: string; nombre: string; etiqueta: string; color: string; nivel: number; etapa: number; honor_total: number; x: number; y: number; region: string };
type Zona = { id: string; x: number; y: number; r: number; nombre: string };
type RenderObject = { x: number; y: number; sprite: Sprite };
type RenderChunk = {
  col: number;
  row: number;
  map: WorldMap;
  mini: HTMLCanvasElement;
  ground?: HTMLCanvasElement;
  objects?: RenderObject[];
  flipX: boolean;
  flipY: boolean;
};
type RenderWorld = {
  chunks: Map<string, RenderChunk>;
  chunkW: number;
  chunkH: number;
  width: number;
  height: number;
  center: number;
  zones: Zona[];
  mapApi: typeof import("@/lib/game/world/map");
  artApi: typeof import("@/lib/game/world/art");
  artSet: ArtSet;
};
const WORLD_SIDE = 9;
const WORLD_CENTER = Math.floor(WORLD_SIDE / 2);
const REGION: Record<string, string> = {
  aldea: "Aldea Guatavita", pradera: "Pradera del Colibrí", laguna: "Laguna de Iraca",
  ruinas: "Ruinas del Sol", rio: "Río Funza", bosque: "Bosque de la Niebla",
  cueva: "Cueva de los Huesos", templo: "Templo del Jaguar", paramo: "Páramo de Sumapaz",
  desierto: "Desierto de la Tatacoa", cementerio: "Cementerio Olvidado", puerto: "Puerto del Río",
  campamento: "Campamento Orco", torre: "Torre del Astrónomo",
};
const chunkKey = (col: number, row: number) => col + ":" + row;
function makeChunk(world: RenderWorld, col: number, row: number): RenderChunk {
  const isHomeChunk = col === world.center && row === world.center;
  const dx = col - world.center;
  const dy = row - world.center;
  // Cada cuadrante tiene su propia variación del mundo, pero el mapa central
  // conserva exactamente las coordenadas guardadas para las fortalezas.
  const seed = isHomeChunk ? 7719 : ((7719 ^ Math.imul(col + 17, 73856093) ^ Math.imul(row + 31, 19349663)) >>> 0);
  const map = world.mapApi.buildWorld(seed);
  return {
    col, row, map,
    mini: world.artApi.bakeMinimap(map),
    flipX: !isHomeChunk && Math.abs(dx + dy) % 2 === 1,
    flipY: !isHomeChunk && Math.abs(dx * 2 + dy) % 3 === 1,
  };
}
function buildChunkDetail(world: RenderWorld, chunk: RenderChunk) {
  if (chunk.ground && chunk.objects) return;
  chunk.ground = world.artApi.bakeGround(chunk.map).canvas;
  const objects: RenderObject[] = [];
  for (const o of chunk.map.objects) {
    const sprite = world.artSet.get(o.kind, o.v, 0);
    if (sprite) objects.push({ x: o.x, y: o.y, sprite });
  }
  chunk.objects = objects.sort((a, b) => a.y - b.y);
}

export default function MundoClanes({ fortalezas, propio, regiones, exploradas, puedeAtacar, guerraViva, onExplorar, onAtacar, onFundar }: {
  fortalezas: Fortaleza[];
  propio: string | null;
  regiones: string[];
  exploradas: string[];
  puedeAtacar: boolean;
  guerraViva: boolean;
  onExplorar: (region: string) => Promise<void>;
  onAtacar: (f: Fortaleza) => void;
  onFundar: () => void;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [world, setWorld] = useState<RenderWorld | null>(null);
  const [thumbs, setThumbs] = useState<Map<string, HTMLCanvasElement>>(new Map());
  const [sel, setSel] = useState<{ kind: "clan"; f: Fortaleza } | { kind: "zona"; z: Zona } | null>(null);
  const [busy, setBusy] = useState(false);
  const [showList, setShowList] = useState(false);
  const cam = useRef({ x: 0, y: 0, z: 0.25, fitted: false });
  const [, force] = useState(0);
  const explored = useMemo(() => new Set(exploradas), [exploradas]);
  const mine = fortalezas.find((f) => f.id === propio);

  // El mundo se expande a una cuadrícula 9 x 9 de territorios conectados.
  // Solo se genera el terreno detallado de la zona visible; los demás
  // territorios usan una vista previa liviana hasta acercar la cámara.
  useEffect(() => {
    let alive = true;
    void Promise.all([import("@/lib/game/world/map"), import("@/lib/game/world/art")]).then(([m, a]) => {
      const homeMap = m.buildWorld(7719);
      const artSet = a.buildArt();
      const chunkW = homeMap.w * m.TILE;
      const chunkH = homeMap.h * m.TILE;
      const nextWorld: RenderWorld = {
        chunks: new Map(),
        chunkW, chunkH,
        width: chunkW * WORLD_SIDE,
        height: chunkH * WORLD_SIDE,
        center: WORLD_CENTER,
        zones: homeMap.zones.filter((z) => regiones.includes(z.id)).map((z) => ({
          id: z.id, x: z.x + WORLD_CENTER * chunkW, y: z.y + WORLD_CENTER * chunkH,
          r: z.r, nombre: REGION[z.id] ?? z.id,
        })),
        mapApi: m,
        artApi: a,
        artSet,
      };
      const homeChunk: RenderChunk = {
        col: WORLD_CENTER, row: WORLD_CENTER, map: homeMap,
        mini: a.bakeMinimap(homeMap), flipX: false, flipY: false,
      };
      nextWorld.chunks.set(chunkKey(WORLD_CENTER, WORLD_CENTER), homeChunk);
      if (alive) setWorld(nextWorld);
    }).catch(() => {
      if (alive) setWorld(null);
    });
    return () => { alive = false; };
  }, [regiones]);

  // Render de fortalezas. Se mantiene un lienzo transparente para que
  // murallas, torres y edificios se integren con el suelo de cada territorio.
  useEffect(() => {
    let alive = true;
    void loadFortalezaAssets().then((a) => {
      const out = new Map<string, HTMLCanvasElement>();
      for (const f of fortalezas) {
        const scale = 1.5;
        const c = document.createElement("canvas");
        c.width = Math.round(FW * scale);
        c.height = Math.round(FH * scale);
        const g = c.getContext("2d")!;
        g.imageSmoothingEnabled = false;
        g.scale(scale, scale);
        const lv = Math.min(5, Math.ceil(f.nivel / 8));
        const niveles = Object.fromEntries(["murallas", "torres", "porton", "salon", "cuartel", "herreria", "biblioteca", "establos", "almacen", "jardines", "estandartes", "vigia"].map((k) => [k, lv]));
        drawFortaleza(g, a, { etapa: f.etapa, color: f.color, estandarte: "franjas", emblema: "sol", niveles }, 0, true);
        out.set(f.id, c);
      }
      if (alive) setThumbs(out);
    }).catch(() => {
      if (alive) setThumbs(new Map());
    });
    return () => { alive = false; };
  }, [fortalezas]);

  // Primera entrada: enfoca la fortaleza del clan en el territorio central.
  useEffect(() => {
    const el = wrap.current;
    if (!world || !el || cam.current.fitted) return;
    const x0 = WORLD_CENTER * world.chunkW;
    const y0 = WORLD_CENTER * world.chunkH;
    const fit = Math.min(el.clientWidth / (world.chunkW * 0.55), el.clientHeight / (world.chunkH * 0.55));
    cam.current = mine
      ? { x: x0 + mine.x, y: y0 + mine.y, z: Math.max(fit, 0.92), fitted: true }
      : { x: x0 + world.chunkW * 0.48, y: y0 + world.chunkH * 0.52, z: Math.max(fit, 0.58), fitted: true };
    force((n) => n + 1);
  }, [world, fortalezas, propio, mine]);

  // Dibuja solo los territorios que cruzan la cámara. La generación se limita
  // a dos chunks por frame para que abrir el mapa completo no congele la UI.
  useEffect(() => {
    const c = canvas.current;
    const el = wrap.current;
    if (!c || !el || !world) return;
    let raf = 0;
    const draw = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const W = el.clientWidth;
      const H = el.clientHeight;
      if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) {
        c.width = Math.round(W * dpr);
        c.height = Math.round(H * dpr);
      }
      const g = c.getContext("2d")!;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.imageSmoothingEnabled = false;
      const { x, y, z } = cam.current;
      const sx = (wx: number) => (wx - x) * z + W / 2;
      const sy = (wy: number) => (wy - y) * z + H / 2;
      const minZoom = Math.min(W / world.width, H / world.height) * 0.94;
      const left = Math.max(0, x - W / (2 * z));
      const right = Math.min(world.width, x + W / (2 * z));
      const top = Math.max(0, y - H / (2 * z));
      const bottom = Math.min(world.height, y + H / (2 * z));
      const firstCol = Math.max(0, Math.floor(left / world.chunkW));
      const lastCol = Math.min(WORLD_SIDE - 1, Math.floor(right / world.chunkW));
      const firstRow = Math.max(0, Math.floor(top / world.chunkH));
      const lastRow = Math.min(WORLD_SIDE - 1, Math.floor(bottom / world.chunkH));
      const focusCol = Math.max(0, Math.min(WORLD_SIDE - 1, Math.floor(x / world.chunkW)));
      const focusRow = Math.max(0, Math.min(WORLD_SIDE - 1, Math.floor(y / world.chunkH)));
      const focusKey = chunkKey(focusCol, focusRow);

      // Liberar canvases de detalle fuera de la zona actual (cada uno es grande).
      for (const chunk of world.chunks.values()) {
        if (chunk.ground && chunkKey(chunk.col, chunk.row) !== focusKey) {
          chunk.ground = undefined;
          chunk.objects = undefined;
        }
      }

      g.fillStyle = "#23462c";
      g.fillRect(0, 0, W, H);
      let generatedThisFrame = 0;
      const visible: RenderChunk[] = [];
      for (let row = firstRow; row <= lastRow; row++) {
        for (let col = firstCol; col <= lastCol; col++) {
          const key = chunkKey(col, row);
          let chunk = world.chunks.get(key);
          if (!chunk && generatedThisFrame < 2) {
            chunk = makeChunk(world, col, row);
            world.chunks.set(key, chunk);
            generatedThisFrame++;
          }
          if (!chunk) continue;
          visible.push(chunk);
        }
      }

      for (const chunk of visible) {
        const originX = chunk.col * world.chunkW;
        const originY = chunk.row * world.chunkH;
        const isFocus = chunk.col === focusCol && chunk.row === focusRow;
        const wantsDetail = isFocus && z >= 0.16;
        if (wantsDetail) buildChunkDetail(world, chunk);
        const image = wantsDetail && chunk.ground ? chunk.ground : chunk.mini;
        const px = sx(originX);
        const py = sy(originY);
        const flipX = chunk.flipX;
        const flipY = chunk.flipY;
        g.save();
        g.translate(px + (flipX ? world.chunkW * z : 0), py + (flipY ? world.chunkH * z : 0));
        g.scale((flipX ? -1 : 1) * z, (flipY ? -1 : 1) * z);
        g.drawImage(image, 0, 0, world.chunkW, world.chunkH);

        if (wantsDetail && chunk.objects) {
          const ordered = flipY ? [...chunk.objects].reverse() : chunk.objects;
          for (const o of ordered) {
            g.drawImage(o.sprite.canvas, o.x - o.sprite.ax, o.y - o.sprite.ay,
              o.sprite.canvas.width, o.sprite.canvas.height);
          }
        }

        // La fortaleza pertenece al territorio central y se dibuja sobre el
        // mundo, con el orden de profundidad correcto.
        if (chunk.col === WORLD_CENTER && chunk.row === WORLD_CENTER) {
          const clanItems: { y: number; x: number; sprite: HTMLCanvasElement; ax: number; ay: number; clan?: Fortaleza }[] = [];
          for (const f of fortalezas) {
            const img = thumbs.get(f.id);
            if (img) clanItems.push({ x: f.x, y: f.y, sprite: img, ax: img.width / 2, ay: img.height / 2, clan: f });
          }
          clanItems.sort((a, b) => a.y - b.y);
          for (const item of clanItems) {
            const dx = item.x;
            const dy = item.y;
            g.save();
            g.shadowColor = "#10160c99";
            g.shadowBlur = 16;
            g.shadowOffsetY = 8;
            g.drawImage(item.sprite, dx - item.ax, dy - item.ay, item.sprite.width, item.sprite.height);
            g.restore();
            if (z > 0.55) {
              g.fillStyle = "#171912e8";
              g.beginPath();
              g.roundRect(dx - 36, dy - item.ay - 27, 72, 19, 9);
              g.fill();
              g.fillStyle = "#fff";
              g.font = "700 10px system-ui, sans-serif";
              g.textAlign = "center";
              g.fillText(item.clan?.id === propio ? "NIVEL " + item.clan.nivel : item.clan?.etiqueta ?? "", dx, dy - item.ay - 14);
            }
          }
        }
        g.restore();
      }

      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [world, thumbs, fortalezas, propio]);

  // Arrastre y zoom de ratón/táctil sobre todo el mundo de 9 x 9.
  useEffect(() => {
    const el = wrap.current;
    if (!el || !world) return;
    const pts = new Map<number, { x: number; y: number }>();
    let moved = 0;
    let pinch = 0;
    const clampZ = (z: number) => {
      const fit = Math.min(el.clientWidth / world.width, el.clientHeight / world.height) * 0.94;
      return Math.min(2.3, Math.max(fit, z));
    };
    const clampXY = () => {
      const halfW = el.clientWidth / (2 * cam.current.z);
      const halfH = el.clientHeight / (2 * cam.current.z);
      const minX = Math.min(halfW, world.width / 2);
      const maxX = Math.max(world.width - halfW, world.width / 2);
      const minY = Math.min(halfH, world.height / 2);
      const maxY = Math.max(world.height - halfH, world.height / 2);
      cam.current.x = Math.min(maxX, Math.max(minX, cam.current.x));
      cam.current.y = Math.min(maxY, Math.max(minY, cam.current.y));
    };
    const toWorld = (px: number, py: number) => {
      const r = el.getBoundingClientRect();
      const { x, y, z } = cam.current;
      return { x: (px - r.left - r.width / 2) / z + x, y: (py - r.top - r.height / 2) / z + y };
    };
    const isUi = (e: Event) => Boolean((e.target as HTMLElement | null)?.closest("button, [role=dialog]"));
    const down = (e: PointerEvent) => {
      if (isUi(e)) return;
      el.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      moved = 0;
    };
    const move = (e: PointerEvent) => {
      const p = pts.get(e.pointerId);
      if (!p) return;
      if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        const d0 = Math.hypot(a.x - b.x, a.y - b.y);
        pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
        const [a2, b2] = [...pts.values()];
        const d1 = Math.hypot(a2.x - b2.x, a2.y - b2.y);
        if (d0 > 0) cam.current.z = clampZ(cam.current.z * (d1 / d0));
        pinch = 1;
        moved = 99;
        return;
      }
      const dx = e.clientX - p.x;
      const dy = e.clientY - p.y;
      moved += Math.abs(dx) + Math.abs(dy);
      cam.current.x -= dx / cam.current.z;
      cam.current.y -= dy / cam.current.z;
      clampXY();
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    };
    const up = (e: PointerEvent) => {
      if (!pts.has(e.pointerId)) return;
      pts.delete(e.pointerId);
      if (pinch) { if (pts.size === 0) pinch = 0; return; }
      if (moved > 8) return;
      const w = toWorld(e.clientX, e.clientY);
      const homeOffsetX = WORLD_CENTER * world.chunkW;
      const homeOffsetY = WORLD_CENTER * world.chunkH;
      const hit = [...fortalezas].reverse().find((f) => {
        const img = thumbs.get(f.id);
        const width = img?.width ?? 720;
        const height = img?.height ?? 450;
        return Math.abs(w.x - (homeOffsetX + f.x)) < width / 2 && Math.abs(w.y - (homeOffsetY + f.y)) < height / 2;
      });
      if (hit) return setSel({ kind: "clan", f: hit });
      const zone = world.zones.find((z) => Math.hypot(w.x - z.x, w.y - z.y) < z.r);
      if (zone) setSel({ kind: "zona", z: zone });
      else setSel(null);
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      cam.current.z = clampZ(cam.current.z * (e.deltaY < 0 ? 1.16 : 1 / 1.16));
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("wheel", wheel, { passive: false });
    return () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("wheel", wheel);
    };
  }, [world, fortalezas, thumbs]);

  const zoom = (k: number) => {
    if (!world) return;
    const el = wrap.current;
    const min = el ? Math.min(el.clientWidth / world.width, el.clientHeight / world.height) * 0.94 : 0.025;
    cam.current.z = Math.min(2.3, Math.max(min, cam.current.z * k));
  };
  const irA = (f: Fortaleza) => {
    if (!world) return;
    cam.current = {
      ...cam.current,
      x: WORLD_CENTER * world.chunkW + f.x,
      y: WORLD_CENTER * world.chunkH + f.y,
      z: Math.max(cam.current.z, 0.92),
      fitted: true,
    };
    setSel({ kind: "clan", f });
  };
  const verMundo = () => {
    if (!world || !wrap.current) return;
    const el = wrap.current;
    cam.current = {
      x: world.width / 2, y: world.height / 2,
      z: Math.min(el.clientWidth / world.width, el.clientHeight / world.height) * 0.94,
      fitted: true,
    };
    setSel(null);
  };
  const rivales = fortalezas.filter((f) => f.id !== propio).sort((a, b) => Math.abs(a.nivel - (mine?.nivel ?? 1)) - Math.abs(b.nivel - (mine?.nivel ?? 1)));

  return (
    <section className={styles.mundo}>
      <div ref={wrap} className={styles.mundoMapa} role="application" aria-label="Mundo de clanes ampliado. Arrastra para viajar entre territorios y toca fortalezas o regiones.">
        <canvas ref={canvas} className={styles.mundoCanvas} />
        {!world && <p className={styles.mundoCargando}>Cargando el mundo…</p>}
        <div className={styles.mundoZoom}>
          <button type="button" aria-label="Acercar" onClick={() => zoom(1.3)}>+</button>
          <button type="button" aria-label="Alejar" onClick={() => zoom(1 / 1.3)}>−</button>
          <button type="button" aria-label="Ver el mundo completo" onClick={verMundo}>Mundo</button>
          {mine && <button type="button" aria-label="Centrar cámara en mi fortaleza" onClick={() => { irA(mine); setSel(null); }}>Fortaleza</button>}
          <button type="button" aria-expanded={showList} onClick={() => setShowList((v) => !v)}>Clanes</button>
        </div>
        {sel?.kind === "clan" && (
          <div className={styles.mundoFicha} role="dialog" aria-label={sel.f.nombre}>
            <button type="button" className={styles.mundoCerrar} aria-label="Cerrar" onClick={() => setSel(null)}>×</button>
            <h3><span className={styles.mundoNivel} style={{ background: sel.f.color }}>{sel.f.nivel}</span> {sel.f.nombre} <small>[{sel.f.etiqueta}]</small></h3>
            <p>{ETAPAS[sel.f.etapa - 1]} · nivel {sel.f.nivel} de 40 · {sel.f.honor_total} de honor · {REGION[sel.f.region] ?? sel.f.region}</p>
            {sel.f.id === propio ? (
              <p className={styles.meta}>Esta es tu fortaleza.</p>
            ) : puedeAtacar ? (
              <button type="button" className={styles.btnDanger} disabled={guerraViva} onClick={() => onAtacar(sel.f)}>
                {guerraViva ? "Ya tienes una guerra en curso" : "Declarar guerra (12 h)"}
              </button>
            ) : (
              <p className={styles.meta}>{propio ? "Solo el líder o un colíder pueden declarar la guerra." : "Funda o únete a un clan para atacar."}</p>
            )}
          </div>
        )}
        {sel?.kind === "zona" && (
          <div className={styles.mundoFicha} role="dialog" aria-label={sel.z.nombre}>
            <button type="button" className={styles.mundoCerrar} aria-label="Cerrar" onClick={() => setSel(null)}>×</button>
            <h3>{sel.z.nombre}</h3>
            <p>{explored.has(sel.z.id) ? "Ya exploraste esta región. Vuelve a explorarla para encontrar clanes nuevos." : "Territorio sin explorar. Explóralo para descubrir fortalezas y nuevos rincones."}</p>
            <button type="button" className={styles.btnGold} disabled={busy} onClick={async () => {
              setBusy(true);
              try { await onExplorar(sel.z.id); } finally { setBusy(false); setSel(null); }
            }}>
              {busy ? "Explorando…" : explored.has(sel.z.id) ? "Volver a explorar" : "Explorar región"}
            </button>
          </div>
        )}
      </div>
      {showList && <aside className={styles.mundoLista}>
        <header className={styles.mundoListaHead}>
          <h2>Clanes descubiertos</h2>
          <button type="button" aria-label="Cerrar lista de clanes" onClick={() => setShowList(false)}>×</button>
        </header>
        {!propio && <button type="button" className={styles.btnGold} onClick={onFundar}>Fundar mi clan · 250 PeakCoins</button>}
        {rivales.length ? (
          <ul>
            {rivales.map((f) => (
              <li key={f.id}>
                <button type="button" onClick={() => irA(f)}>
                  <span className={styles.mundoNivel} style={{ background: f.color }}>{f.nivel}</span>
                  <span><b>{f.nombre}</b><small>{ETAPAS[f.etapa - 1]} · {f.honor_total} honor</small></span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p>Aún no hay clanes descubiertos. Explora nuevos territorios para encontrar rivales.</p>
        )}
      </aside>}
      <div className={styles.mundoEstado}>
        <span className={styles.mundoEstadoDot} />
        <div><b>{mine?.nombre ?? "Tu aldea"}</b><small>{mine ? `Nivel ${mine.nivel} · ${REGION[mine.region] ?? mine.region}` : "Tu aldea del clan"}</small></div>
      </div>
    </section>
  );
}
