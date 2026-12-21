"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import styles from "@/components/game/clanes/clanes.module.css";
import { ETAPAS, H as FH, W as FW, drawFortaleza, loadFortalezaAssets } from "@/components/game/clanes/fortaleza";

/**
 * Aldea de clanes: terreno y edificios del mundo de El Dorado a resolución
 * real, con las fortalezas integradas al escenario y una cámara libre que
 * abre enfocada en la base propia, como una pantalla de aldea.
 */

type Fortaleza = { id: string; nombre: string; etiqueta: string; color: string; nivel: number; etapa: number; honor_total: number; x: number; y: number; region: string };
type Zona = { id: string; x: number; y: number; r: number; nombre: string };
type RenderWorld = {
  ground: HTMLCanvasElement;
  objects: { x: number; y: number; sprite: { canvas: HTMLCanvasElement; ax: number; ay: number } }[];
  w: number;
  h: number;
  zonas: Zona[];
};

const REGION: Record<string, string> = { aldea: "Aldea Guatavita", pradera: "Pradera del Colibrí", laguna: "Laguna de Iraca", ruinas: "Ruinas del Sol", rio: "Río Funza", bosque: "Bosque de la Niebla", cueva: "Cueva de los Huesos", templo: "Templo del Jaguar", paramo: "Páramo de Sumapaz", desierto: "Desierto de la Tatacoa", cementerio: "Cementerio Olvidado", puerto: "Puerto del Río", campamento: "Campamento Orco", torre: "Torre del Astrónomo" };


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

  // Terreno original del juego, a resolución real (no un minimapa de 1 px por tile).
  useEffect(() => {
    let alive = true;
    void Promise.all([import("@/lib/game/world/map"), import("@/lib/game/world/art")]).then(([m, a]) => {
      const map = m.buildWorld();
      const ground = a.bakeGround(map).canvas;
      const art = a.buildArt();
      const objects = map.objects.flatMap((o) => {
        const sprite = art.get(o.kind, o.v, 0);
        return sprite ? [{ x: o.x, y: o.y, sprite }] : [];
      }).sort((a, b) => a.y - b.y);
      if (alive) setWorld({
        ground,
        objects,
        w: map.w * m.TILE,
        h: map.h * m.TILE,
        zonas: map.zones.filter((z) => regiones.includes(z.id)).map((z) => ({
          id: z.id, x: z.x, y: z.y, r: z.r, nombre: REGION[z.id] ?? z.id,
        })),
      });
    }).catch(() => {
      if (alive) setWorld(null);
    });
    return () => { alive = false; };
  }, [regiones]);

  // Cada fortaleza se compone como una aldea completa, no como un pin recortado.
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

  // Primera carga: encuadrar la base propia con un zoom de aldea.
  useEffect(() => {
    const el = wrap.current;
    if (!world || !el || cam.current.fitted) return;
    const mine = fortalezas.find((f) => f.id === propio);
    const fit = Math.min(el.clientWidth / (world.w * 0.55), el.clientHeight / (world.h * 0.55));
    cam.current = mine
      ? { x: mine.x, y: mine.y, z: Math.max(fit, 0.92), fitted: true }
      : { x: world.w * 0.48, y: world.h * 0.52, z: Math.max(fit, 0.58), fitted: true };
    force((n) => n + 1);
  }, [world, fortalezas, propio]);

  // Escenario de aldea con profundidad por posición Y.
  useEffect(() => {
    const c = canvas.current;
    const el = wrap.current;
    if (!c || !el || !world) return;
    let raf = 0;
    const draw = (t: number) => {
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

      // El fondo cubre el lienzo completo: no hay tarjeta, margen azul ni minimapa.
      g.fillStyle = "#4d8d3f";
      g.fillRect(0, 0, W, H);
      g.drawImage(world.ground, sx(0), sy(0), world.w * z, world.h * z);

      // Fusionar el arte ambiental con las fortalezas para respetar el orden de profundidad.
      const items: { y: number; x: number; sprite: HTMLCanvasElement; ax: number; ay: number; clan?: Fortaleza }[] =
        world.objects.map((o) => ({ y: o.y, x: o.x, sprite: o.sprite.canvas, ax: o.sprite.ax, ay: o.sprite.ay }));
      for (const f of fortalezas) {
        const img = thumbs.get(f.id);
        if (img) items.push({ y: f.y, x: f.x, sprite: img, ax: img.width / 2, ay: img.height / 2, clan: f });
      }
      items.sort((a, b) => a.y - b.y);

      const left = x - W / (2 * z) - 220;
      const right = x + W / (2 * z) + 220;
      const top = y - H / (2 * z) - 260;
      const bottom = y + H / (2 * z) + 260;
      for (const item of items) {
        if (item.x < left || item.x > right || item.y < top || item.y > bottom) continue;
        const dx = sx(item.x), dy = sy(item.y);
        g.save();
        if (item.clan) {
          g.shadowColor = "#10160c99";
          g.shadowBlur = 16 * z;
          g.shadowOffsetY = 8 * z;
        }
        g.drawImage(item.sprite, dx - item.ax * z, dy - item.ay * z, item.sprite.width * z, item.sprite.height * z);
        g.restore();

        if (item.clan && z > 0.55) {
          const f = item.clan;
          g.fillStyle = "#171912e8";
          g.beginPath();
          g.roundRect(dx - 36, dy - item.ay * z - 27, 72, 19, 9);
          g.fill();
          g.fillStyle = "#fff";
          g.font = "700 10px system-ui, sans-serif";
          g.textAlign = "center";
          g.fillText(f.id === propio ? "NIVEL " + f.nivel : f.etiqueta, dx, dy - item.ay * z - 14);
        }
      }

      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [world, thumbs, fortalezas, propio]);

  // Arrastrar, acercar (rueda / pellizco) y tocar.
  useEffect(() => {
    const el = wrap.current;
    if (!el || !world) return;
    const pts = new Map<number, { x: number; y: number }>();
    let moved = 0;
    let pinch = 0;
    const clampZ = (z: number) => Math.min(2.3, Math.max(0.22, z));
    const clampXY = () => {
      cam.current.x = Math.min(world.w, Math.max(0, cam.current.x));
      cam.current.y = Math.min(world.h, Math.max(0, cam.current.y));
    };
    const toWorld = (px: number, py: number) => {
      const r = el.getBoundingClientRect();
      const { x, y, z } = cam.current;
      return { x: (px - r.left - r.width / 2) / z + x, y: (py - r.top - r.height / 2) / z + y };
    };
    const isUi = (e: Event) => Boolean((e.target as HTMLElement | null)?.closest("button, [role=dialog]"));
    const down = (e: PointerEvent) => { if (isUi(e)) return; el.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = 0; };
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
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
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
      const hit = [...fortalezas].reverse().find((f) => {
        const img = thumbs.get(f.id);
        const width = img?.width ?? 720;
        const height = img?.height ?? 450;
        return Math.abs(w.x - f.x) < width / 2 && Math.abs(w.y - f.y) < height / 2;
      });
      if (hit) return setSel({ kind: "clan", f: hit });
      const zona = world.zonas.find((z) => Math.hypot(w.x - z.x, w.y - z.y) < z.r);
      setSel(zona ? { kind: "zona", z: zona } : null);
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      cam.current.z = clampZ(cam.current.z * (e.deltaY < 0 ? 1.15 : 1 / 1.15));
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

  const zoom = (k: number) => { cam.current.z = Math.min(2.3, Math.max(0.22, cam.current.z * k)); };
  const irA = (f: Fortaleza) => {
    cam.current = { ...cam.current, x: f.x, y: f.y, z: Math.max(cam.current.z, f.id === propio ? 0.92 : 0.72), fitted: true };
    setSel({ kind: "clan", f });
  };
  const mio = fortalezas.find((f) => f.id === propio);
  const rivales = fortalezas.filter((f) => f.id !== propio).sort((a, b) => Math.abs(a.nivel - (mio?.nivel ?? 1)) - Math.abs(b.nivel - (mio?.nivel ?? 1)));

  return (
    <section className={styles.mundo}>
      <div ref={wrap} className={styles.mundoMapa} role="application" aria-label="Mapa del mundo de los clanes. Arrastra para moverte y toca una fortaleza.">
        <canvas ref={canvas} className={styles.mundoCanvas} />
        {!world && <p className={styles.mundoCargando}>Cargando el mundo…</p>}
        <div className={styles.mundoZoom}>
          <button type="button" aria-label="Acercar" onClick={() => zoom(1.3)}>+</button>
          <button type="button" aria-label="Alejar" onClick={() => zoom(1 / 1.3)}>−</button>
          {mio && <button type="button" aria-label="Centrar cámara en mi fortaleza" onClick={() => { irA(mio); setSel(null); }}>Fortaleza</button>}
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
            <p>{explored.has(sel.z.id) ? "Ya exploraste esta región. Vuelve a explorarla para encontrar clanes nuevos." : "Región cubierta de nubes. Explórala para descubrir las fortalezas que hay aquí."}</p>
            <button type="button" className={styles.btnGold} disabled={busy} onClick={async () => { setBusy(true); await onExplorar(sel.z.id); setBusy(false); setSel(null); }}>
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
          <p>Aún no conoces otros clanes. Toca una región con nubes y explórala para encontrar rivales.</p>
        )}
      </aside>}
      <div className={styles.mundoEstado}>
        <span className={styles.mundoEstadoDot} />
        <div><b>{mio?.nombre ?? "Territorios de El Dorado"}</b><small>{mio ? `Nivel ${mio.nivel} · ${REGION[mio.region] ?? mio.region}` : "Explora las regiones para descubrir clanes"}</small></div>
      </div>
    </section>
  );
}
