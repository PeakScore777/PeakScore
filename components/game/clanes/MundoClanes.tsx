"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import styles from "@/components/game/clanes/clanes.module.css";
import { ETAPAS, H as FH, W as FW, drawFortaleza, loadFortalezaAssets } from "@/components/game/clanes/fortaleza";

/**
 * Mapa del mundo de los clanes, al estilo Clash of Clans: el mundo de El
 * Dorado visto desde arriba, con la fortaleza de cada clan dibujada en su
 * territorio (según su nivel), nubes sobre las regiones que aún no has
 * explorado y una ficha para declarar la guerra al tocar un clan.
 * Se arrastra con el dedo o el ratón y se acerca con la rueda o pellizcando.
 */

type Fortaleza = { id: string; nombre: string; etiqueta: string; color: string; nivel: number; etapa: number; honor_total: number; x: number; y: number; region: string };
type Zona = { id: string; x: number; y: number; r: number; nombre: string };

const REGION: Record<string, string> = { aldea: "Aldea Guatavita", pradera: "Pradera del Colibrí", laguna: "Laguna de Iraca", ruinas: "Ruinas del Sol", rio: "Río Funza", bosque: "Bosque de la Niebla", cueva: "Cueva de los Huesos", templo: "Templo del Jaguar", paramo: "Páramo de Sumapaz", desierto: "Desierto de la Tatacoa", cementerio: "Cementerio Olvidado", puerto: "Puerto del Río", campamento: "Campamento Orco", torre: "Torre del Astrónomo" };
const TILE = 32;
// Tamaño de cada fortaleza en el mapa (px del mundo) según su etapa: crecen como las aldeas de Clash.
const SIZE = [150, 180, 215, 250, 290];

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
  const [world, setWorld] = useState<{ mini: HTMLCanvasElement; w: number; h: number; zonas: Zona[] } | null>(null);
  const [thumbs, setThumbs] = useState<Map<string, HTMLCanvasElement>>(new Map());
  const [sel, setSel] = useState<{ kind: "clan"; f: Fortaleza } | { kind: "zona"; z: Zona } | null>(null);
  const [busy, setBusy] = useState(false);
  const [showList, setShowList] = useState(false);
  const cam = useRef({ x: 0, y: 0, z: 0.25, fitted: false });
  const [, force] = useState(0);
  const explored = useMemo(() => new Set(exploradas), [exploradas]);

  // Mundo: el mismo mapa del juego (generado con su semilla).
  useEffect(() => {
    let alive = true;
    void Promise.all([import("@/lib/game/world/map"), import("@/lib/game/world/art")]).then(([m, a]) => {
      const map = m.buildWorld();
      const mini = a.bakeMinimap(map);
      if (alive) setWorld({ mini, w: map.w * TILE, h: map.h * TILE, zonas: map.zones.filter((z) => regiones.includes(z.id)).map((z) => ({ id: z.id, x: z.x, y: z.y, r: z.r, nombre: REGION[z.id] ?? z.id })) });
    });
    return () => { alive = false; };
  }, [regiones]);

  // Miniatura de cada fortaleza (arte real del juego, según etapa y nivel).
  useEffect(() => {
    let alive = true;
    void loadFortalezaAssets().then((a) => {
      const out = new Map<string, HTMLCanvasElement>();
      for (const f of fortalezas) {
        const c = document.createElement("canvas");
        c.width = FW;
        c.height = FH;
        const lv = Math.min(5, Math.ceil(f.nivel / 8));
        const niveles = Object.fromEntries(["murallas", "torres", "porton", "salon", "cuartel", "herreria", "biblioteca", "establos", "almacen", "jardines", "estandartes", "vigia"].map((k) => [k, lv]));
        drawFortaleza(c.getContext("2d")!, a, { etapa: f.etapa, color: f.color, estandarte: "franjas", emblema: "sol", niveles }, 0);
        out.set(f.id, c);
      }
      if (alive) setThumbs(out);
    });
    return () => { alive = false; };
  }, [fortalezas]);

  // Encuadre inicial: tu fortaleza (o todo el mundo) al centro.
  useEffect(() => {
    const el = wrap.current;
    if (!world || !el || cam.current.fitted) return;
    const fit = Math.min(el.clientWidth / world.w, el.clientHeight / world.h);
    const mine = fortalezas.find((f) => f.id === propio);
    cam.current = mine ? { x: mine.x, y: mine.y, z: Math.max(fit, 0.32), fitted: true } : { x: world.w / 2, y: world.h / 2, z: fit, fitted: true };
    force((n) => n + 1);
  }, [world, fortalezas, propio]);

  // Dibujo.
  useEffect(() => {
    const c = canvas.current;
    const el = wrap.current;
    if (!c || !el || !world) return;
    let raf = 0;
    const draw = (t: number) => {
      const dpr = window.devicePixelRatio || 1;
      const W = el.clientWidth;
      const H = el.clientHeight;
      if (c.width !== Math.round(W * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
      const g = c.getContext("2d")!;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.imageSmoothingEnabled = false;
      g.fillStyle = "#1b5a88";
      g.fillRect(0, 0, W, H);
      const { x, y, z } = cam.current;
      const sx = (wx: number) => (wx - x) * z + W / 2;
      const sy = (wy: number) => (wy - y) * z + H / 2;
      g.drawImage(world.mini, sx(0), sy(0), world.w * z, world.h * z);
      // Nubes sobre regiones sin explorar.
      for (const zn of world.zonas) {
        if (explored.has(zn.id)) continue;
        const cx = sx(zn.x), cy = sy(zn.y), r = zn.r * z * 1.05;
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * Math.PI * 2 + t / 9000;
          g.fillStyle = i % 2 ? "#f4f6fbe6" : "#dde3eef0";
          g.beginPath();
          g.arc(cx + Math.cos(a) * r * 0.45, cy + Math.sin(a) * r * 0.35, r * 0.55, 0, Math.PI * 2);
          g.fill();
        }
        g.fillStyle = "#e9edf5";
        g.beginPath();
        g.arc(cx, cy, r * 0.6, 0, Math.PI * 2);
        g.fill();
      }
      // Nombres de las regiones.
      g.textAlign = "center";
      g.font = "700 12px system-ui, sans-serif";
      for (const zn of world.zonas) {
        const lx = sx(zn.x), ly = sy(zn.y - zn.r * 0.92);
        g.lineWidth = 3;
        g.strokeStyle = "#0b1a2acc";
        g.strokeText(zn.nombre, lx, ly);
        g.fillStyle = explored.has(zn.id) ? "#fff7da" : "#33415c";
        g.fillText(zn.nombre, lx, ly);
      }
      // Fortalezas.
      for (const f of fortalezas) {
        const img = thumbs.get(f.id);
        const size = Math.max(SIZE[Math.max(0, Math.min(4, f.etapa - 1))] * z, 64 + f.etapa * 8);
        const w = size, h = size * (FH / FW);
        const fx = sx(f.x), fy = sy(f.y);
        if (fx < -w || fy < -h || fx > W + w || fy > H + h) continue;
        g.save();
        g.beginPath();
        g.ellipse(fx, fy, w * 0.52, h * 0.55, 0, 0, Math.PI * 2);
        g.clip();
        if (img) g.drawImage(img, fx - w / 2, fy - h / 2, w, h);
        else { g.fillStyle = "#5d8f3a"; g.fillRect(fx - w / 2, fy - h / 2, w, h); }
        g.restore();
        g.lineWidth = f.id === propio ? 3 : 2;
        g.strokeStyle = f.id === propio ? "#ffd54a" : f.color;
        g.beginPath();
        g.ellipse(fx, fy, w * 0.52, h * 0.55, 0, 0, Math.PI * 2);
        g.stroke();
        // Placa con nivel y nombre.
        const label = `${f.nombre}`;
        g.font = "800 12px system-ui, sans-serif";
        const tw = g.measureText(label).width + 34;
        const py = fy - h * 0.55 - 14;
        g.fillStyle = "#0d1424e6";
        g.beginPath();
        g.roundRect(fx - tw / 2, py - 11, tw, 22, 11);
        g.fill();
        g.fillStyle = f.color;
        g.beginPath();
        g.arc(fx - tw / 2 + 11, py, 9, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = "#fff";
        g.font = "800 10px system-ui, sans-serif";
        g.fillText(String(f.nivel), fx - tw / 2 + 11, py + 3.5);
        g.font = "800 12px system-ui, sans-serif";
        g.textAlign = "left";
        g.fillText(label, fx - tw / 2 + 24, py + 4);
        g.textAlign = "center";
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [world, thumbs, fortalezas, explored, propio]);

  // Arrastrar, acercar (rueda / pellizco) y tocar.
  useEffect(() => {
    const el = wrap.current;
    if (!el || !world) return;
    const pts = new Map<number, { x: number; y: number }>();
    let moved = 0;
    let pinch = 0;
    const clampZ = (z: number) => Math.min(2.2, Math.max(Math.min(el.clientWidth / world.w, el.clientHeight / world.h) * 0.9, z));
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
        const s = Math.max(SIZE[Math.max(0, Math.min(4, f.etapa - 1))], (64 + f.etapa * 8) / cam.current.z);
        return Math.abs(w.x - f.x) < s * 0.52 && Math.abs(w.y - f.y) < s * (FH / FW) * 0.6;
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
  }, [world, fortalezas]);

  const zoom = (k: number) => { cam.current.z = Math.min(2.2, Math.max(0.05, cam.current.z * k)); };
  const irA = (f: Fortaleza) => { cam.current = { ...cam.current, x: f.x, y: f.y, z: Math.max(cam.current.z, 0.7), fitted: true }; setSel({ kind: "clan", f }); };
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
          {mio && <button type="button" aria-label="Centrar cámara en mi fortaleza" onClick={() => irA(mio)}>Fortaleza</button>}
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
