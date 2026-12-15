"use client";

import { useEffect, useRef, useState } from "react";
import styles from "@/components/game/juego.module.css";
import { PixelIcon } from "@/components/game/icons";
import { useKeys } from "@/components/game/panels";
import type { World } from "@/lib/game/world/engine";
import { TILE } from "@/lib/game/world/map";

/**
 * Mapa interactivo: se mueve en vivo mientras el mundo sigue. Arrastra para
 * moverlo, rueda o botones para acercar, clic para marcar un destino. Al
 * acercarse se ve el arte real del juego con las criaturas caminando.
 */
export function WorldMap({ world, mini, onClose }: { world: World; mini: HTMLCanvasElement; onClose: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const view = useRef({ cx: world.player.x, cy: world.player.y, scale: 0, follow: true });
  const drag = useRef<{ x: number; y: number; cx: number; cy: number; moved: boolean } | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [zoomPct, setZoomPct] = useState(0);
  const [hasWaypoint, setHasWaypoint] = useState(Boolean(world.waypoint));

  const mapW = world.map.w * TILE;
  const mapH = world.map.h * TILE;

  const limits = () => {
    const c = canvasRef.current;
    if (!c) return { min: 0.1, max: 2 };
    return { min: Math.max(c.width / mapW, c.height / mapH), max: 2.2 };
  };

  const setScale = (next: number, anchor?: { x: number; y: number }) => {
    const c = canvasRef.current;
    if (!c) return;
    const { min, max } = limits();
    const v = view.current;
    const s = Math.min(max, Math.max(min, next));
    if (anchor) {
      // Acercar hacia el cursor: el punto bajo el cursor se queda quieto.
      const wx = v.cx + (anchor.x - c.width / 2) / v.scale;
      const wy = v.cy + (anchor.y - c.height / 2) / v.scale;
      v.cx = wx - (anchor.x - c.width / 2) / s;
      v.cy = wy - (anchor.y - c.height / 2) / s;
      v.follow = false;
    }
    v.scale = s;
    setZoomPct(Math.round(((s - min) / (max - min)) * 100));
  };

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const fit = () => {
      // Tamaño de diseño (sin la animación de entrada, que escala el panel).
      c.width = Math.max(320, Math.round(c.clientWidth));
      c.height = Math.max(240, Math.round(c.clientHeight));
      const { min } = limits();
      if (!view.current.scale) { view.current.follow = false; view.current.cx = mapW / 2; view.current.cy = mapH / 2; setScale(min); }
      else setScale(view.current.scale);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(c);
    let raf = 0;
    const loop = () => {
      const v = view.current;
      if (v.follow) {
        v.cx += (world.player.x - v.cx) * 0.18;
        v.cy += (world.player.y - v.cy) * 0.18;
      }
      // Que no se salga del todo del mapa.
      v.cx = Math.min(mapW, Math.max(0, v.cx));
      v.cy = Math.min(mapH, Math.max(0, v.cy));
      world.renderMap(c, v.cx, v.cy, v.scale, mini);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
    // Se monta una vez por apertura del mapa.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toWorld = (clientX: number, clientY: number) => {
    const c = canvasRef.current!;
    const box = c.getBoundingClientRect();
    const x = (clientX - box.left) * (c.width / box.width);
    const y = (clientY - box.top) * (c.height / box.height);
    const v = view.current;
    return { sx: x, sy: y, wx: v.cx + (x - c.width / 2) / v.scale, wy: v.cy + (y - c.height / 2) / v.scale };
  };

  const center = () => { view.current.follow = true; };
  const clearWaypoint = () => { world.setWaypoint(null); setHasWaypoint(false); };

  useKeys((key) => {
    if (key === "Escape" || key === "m" || key === "M") onClose();
    if (key === "+" || key === "=") setScale(view.current.scale * 1.35);
    if (key === "-") setScale(view.current.scale / 1.35);
    if (key === "c" || key === "C") center();
  });

  return (
    <div className={styles.pause} role="dialog" aria-label="Mapa de El Dorado">
      <div className={styles.mapCard}>
        <div className={styles.mapHead}>
          <h2 className={styles.pxTitle} data-small><PixelIcon name="map" size={24} /> Mapa de El Dorado</h2>
          <div className={styles.mapTools}>
            <button type="button" className={styles.pbtn} data-color="gray" data-size="s" onClick={() => setScale(view.current.scale / 1.35)} aria-label="Alejar">−</button>
            <span className={styles.zoomBar} aria-label={`Zoom ${zoomPct} %`}><span style={{ width: `${zoomPct}%` }} /></span>
            <button type="button" className={styles.pbtn} data-color="gray" data-size="s" onClick={() => setScale(view.current.scale * 1.35)} aria-label="Acercar">+</button>
            <button type="button" className={styles.pbtn} data-color="gold" data-size="s" onClick={center}>◎ Centrar <kbd>C</kbd></button>
            {hasWaypoint && <button type="button" className={styles.pbtn} data-color="blue" data-size="s" onClick={clearWaypoint}>Quitar destino</button>}
            <button type="button" className={styles.pbtn} data-color="red" data-size="s" onClick={onClose}>Cerrar <kbd>M</kbd></button>
          </div>
        </div>
        <div className={styles.mapParchment}>
          <canvas
            ref={canvasRef}
            className={styles.mapCanvas}
            data-live
            onWheel={(e) => {
              const p = toWorld(e.clientX, e.clientY);
              setScale(view.current.scale * (e.deltaY < 0 ? 1.18 : 1 / 1.18), { x: p.sx, y: p.sy });
            }}
            onPointerDown={(e) => {
              (e.target as HTMLElement).setPointerCapture(e.pointerId);
              drag.current = { x: e.clientX, y: e.clientY, cx: view.current.cx, cy: view.current.cy, moved: false };
            }}
            onPointerMove={(e) => {
              const d = drag.current;
              const p = toWorld(e.clientX, e.clientY);
              setHover(world.placeAt(p.wx, p.wy));
              if (!d) return;
              const c = canvasRef.current!;
              const k = c.width / c.getBoundingClientRect().width / view.current.scale;
              const dx = (e.clientX - d.x) * k;
              const dy = (e.clientY - d.y) * k;
              if (Math.abs(dx) + Math.abs(dy) > 4 / view.current.scale) {
                d.moved = true;
                view.current.follow = false;
              }
              if (d.moved) {
                view.current.cx = d.cx - dx;
                view.current.cy = d.cy - dy;
              }
            }}
            onPointerUp={(e) => {
              const d = drag.current;
              drag.current = null;
              if (d && !d.moved) {
                const p = toWorld(e.clientX, e.clientY);
                world.setWaypoint({ x: p.wx, y: p.wy });
                setHasWaypoint(true);
              }
            }}
          />
          {hover && <span className={styles.mapHover}>{hover}</span>}
        </div>
        <div className={styles.mapFoot}>
          <ul className={styles.legend}>
            <li><span style={{ background: "#ffd54a" }} />Tú</li>
            <li><span style={{ background: "#ffd54a", borderRadius: 0 }} />Misión</li>
            <li><span style={{ background: "#7ad7ff" }} />Tu destino</li>
            <li><span style={{ background: "#b06cff", borderRadius: 0 }} />Criaturas</li>
            <li><span style={{ background: "#ff9a3a" }} />Fogatas</li>
          </ul>
          <span className={styles.mapHelp}>Arrastra para moverte · rueda para acercar · clic para marcar destino</span>
        </div>
      </div>
    </div>
  );
}
