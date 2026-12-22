"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import styles from "@/components/game/clanes/clanes.module.css";

/**
 * Piezas de interfaz del reino: iconos (SVG propios, sin emojis), avisos y la
 * celebración de una mejora. Todo con CSS, sin imágenes ni librerías extra.
 */

const P = {
  mapa: <><path d="M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20z" /><path d="M9 4v13.5M15 6.5V20" /></>,
  clan: <><path d="M12 2.5 4.5 5v6.2c0 4.6 3 8.2 7.5 10.3 4.5-2.1 7.5-5.7 7.5-10.3V5z" /><path d="M12 7v9M8.5 11h7" /></>,
  fortaleza: <><path d="M3 21V9h3V6h2v3h2V6h4v3h2V6h2v3h3v12z" /><path d="M10.5 21v-5a1.5 1.5 0 0 1 3 0v5" /></>,
  honor: <><path d="m12 3 2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.4 6.8 19.2l1-5.9L3.5 9.2l5.9-.8z" /></>,
  exploracion: <><circle cx="12" cy="12" r="9" /><path d="m15.5 8.5-2 5-5 2 2-5z" /></>,
  guerras: <><path d="m4 4 9 9M20 4l-9 9" /><path d="m4 20 3-3M20 20l-3-3M6.5 14.5l3 3M17.5 14.5l-3 3" /><path d="M13 13 20 20M11 13 4 20" /></>,
  historial: <><path d="M6 3h11a2 2 0 0 1 2 2v13a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V4" /><path d="M9 8h7M9 12h7M9 16h4" /></>,
  buscar: <><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" /></>,
  murallas: <><path d="M2 20V8h4V5h3v3h2V5h3v3h2V5h3v3h3v12z" /><path d="M2 14h20M8 8v6M14 14v6M5 14v6" /></>,
  torres: <><path d="M7 21V9L6 4h12l-1 5v12z" /><path d="M7 9h10M11 21v-4h2v4" /></>,
  porton: <><path d="M3 21V7l9-4 9 4v14z" /><path d="M8 21v-8a4 4 0 0 1 8 0v8M12 10v11M8 15h8" /></>,
  salon: <><path d="m3 8 4.5 4L12 5l4.5 7L21 8l-2 11H5z" /><path d="M6 19h12" /></>,
  cuartel: <><path d="M12 3 5 6v6c0 4 2.7 6.6 7 9 4.3-2.4 7-5 7-9V6z" /><path d="m9 9 6 6M15 9l-6 6" /></>,
  herreria: <><path d="M3 9h12l3-2h3v4h-3l-2 2v3H8v3H5v-3H4v-4a1 1 0 0 1-1-1z" /></>,
  biblioteca: <><path d="M4 4h6a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H4z" /><path d="M20 4h-6a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h6z" /></>,
  establos: <><path d="M3 21V10l9-6 9 6v11z" /><path d="M8 21v-6h8v6M8 15l8 6M16 15l-8 6" /></>,
  almacen: <><path d="M3 8 12 3l9 5v13H3z" /><path d="M7 21v-8h10v8M7 17h10M12 13v8" /></>,
  jardines: <><path d="M12 21v-8" /><path d="M12 13c-5 0-7-3-7-7 4 0 7 2 7 7ZM12 15c5 0 7-3 7-7-4 0-7 2-7 7Z" /></>,
  estandartes: <><path d="M5 21V3" /><path d="M5 4h14l-3 4.5L19 13H5" /></>,
  vigia: <><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" /><circle cx="12" cy="12" r="3" /></>,
  ok: <path d="m4.5 12.5 5 5 10-11" />,
  error: <path d="m6 6 12 12M18 6 6 18" />,
  info: <><path d="M12 11v6" /><path d="M12 7.2v.1" /></>,
  arbol: <><path d="M12 21v-5" /><path d="M12 3 6 11h3l-4 6h14l-4-6h3z" /></>,
  moneda: <><circle cx="12" cy="12" r="9" /><path d="M12 7v10M9.5 9.5c0-1.3 1.2-2 2.5-2s2.5.7 2.5 2-1.2 1.7-2.5 2-2.5.7-2.5 2 1.2 2 2.5 2 2.5-.7 2.5-2" /></>,
  cerrar: <path d="m6 6 12 12M18 6 6 18" />,
  flecha: <path d="M5 12h14M13 6l6 6-6 6" />,
  candado: <><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
  volver: <path d="m10 6-6 6 6 6M4 12h16" />,
} as const;

export type NombreIcono = keyof typeof P;

export function Icono({ n, size = 24, className }: { n: NombreIcono; size?: number; className?: string }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {P[n]}
    </svg>
  );
}

// ---------------------------------------------------------------- Avisos
export type Aviso = { id: number; tono: "ok" | "error" | "info"; titulo: string; detalle?: string };

/** Pila de avisos: entran con un rebote, se apagan solos y el de error dura más. Sustituye a las barras verdes y rojas. */
export function Avisos({ avisos, cerrar }: { avisos: Aviso[]; cerrar: (id: number) => void }) {
  return (
    <div className={styles.avisos} role="region" aria-label="Avisos" aria-live="polite">
      {avisos.map((a) => <AvisoItem key={a.id} a={a} cerrar={cerrar} />)}
    </div>
  );
}

function AvisoItem({ a, cerrar }: { a: Aviso; cerrar: (id: number) => void }) {
  const dur = a.tono === "error" ? 7000 : 4200;
  useEffect(() => {
    const t = window.setTimeout(() => cerrar(a.id), dur);
    return () => window.clearTimeout(t);
  }, [a.id, dur, cerrar]);
  return (
    <div className={styles.aviso} data-tono={a.tono} role={a.tono === "error" ? "alert" : "status"}>
      <span className={styles.avisoIcono}><Icono n={a.tono === "ok" ? "ok" : a.tono === "error" ? "error" : "info"} size={20} /></span>
      <span className={styles.avisoTexto}><b>{a.titulo}</b>{a.detalle && <small>{a.detalle}</small>}</span>
      <button type="button" className={styles.avisoCerrar} aria-label="Cerrar aviso" onClick={() => cerrar(a.id)}><Icono n="cerrar" size={14} /></button>
      <span className={styles.avisoBarra} style={{ animationDuration: `${dur}ms` }} />
    </div>
  );
}

/** Estado de avisos con ids crecientes. */
export function useAvisos() {
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  const n = useRef(0);
  const cerrar = useCallback((id: number) => setAvisos((l) => l.filter((x) => x.id !== id)), []);
  const avisar = useCallback((tono: Aviso["tono"], titulo: string, detalle?: string) => {
    const id = ++n.current;
    setAvisos((l) => [...l.filter((x) => !(x.titulo === titulo && x.detalle === detalle)).slice(-2), { id, tono, titulo, detalle }]);
  }, []);
  return { avisos, avisar, cerrar };
}

// ---------------------------------------------------------------- Celebración
export type Mejora = { clave: string; nombre: string; nivel: number; antes: number };

const CONFETI = Array.from({ length: 26 }, (_, i) => ({
  a: (i / 26) * 360 + ((i * 37) % 13),
  d: 110 + ((i * 53) % 90),
  c: ["#ffd23f", "#ff7a3d", "#3be08a", "#fff1b8", "#ff5a4d"][i % 5],
  t: 0.9 + ((i * 17) % 7) / 10,
  s: 6 + ((i * 11) % 6),
}));

/** Pantalla de "¡Mejorado!": rayos de oro, el icono que cae con rebote, el nivel que sube y confeti. Se cierra con un toque. */
export function Celebracion({ mejora, cerrar, children }: { mejora: Mejora; cerrar: () => void; children?: ReactNode }) {
  useEffect(() => {
    const t = window.setTimeout(cerrar, 3800);
    return () => window.clearTimeout(t);
  }, [mejora, cerrar]);
  return (
    <div className={styles.celebra} role="dialog" aria-label={`${mejora.nombre} ahora es nivel ${mejora.nivel}`} onClick={cerrar}>
      <div className={styles.celebraRayos} aria-hidden="true" />
      <div className={styles.celebraCentro}>
        <p className={styles.celebraTitulo}>¡Mejorado!</p>
        <div className={styles.celebraMedalla}>
          <Icono n={mejora.clave as NombreIcono} size={64} />
          <span className={styles.celebraNivel}>{mejora.nivel}</span>
        </div>
        <p className={styles.celebraNombre}>{mejora.nombre}</p>
        <p className={styles.celebraSub}>Nivel {mejora.antes} <Icono n="flecha" size={14} /> <b>Nivel {mejora.nivel}</b></p>
        {children}
        <span className={styles.celebraPista}>Toca para seguir</span>
      </div>
      <div className={styles.confeti} aria-hidden="true">
        {CONFETI.map((c, i) => (
          <i key={i} style={{ ["--a" as string]: `${c.a}deg`, ["--d" as string]: `${c.d}px`, ["--t" as string]: `${c.t}s`, width: c.s, height: c.s * 0.6, background: c.c }} />
        ))}
      </div>
    </div>
  );
}
