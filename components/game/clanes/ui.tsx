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
  ejercito: <><path d="M12 3 5 6v5c0 4.4 2.9 8 7 10 4.1-2 7-5.6 7-10V6l-7-3Z" /><path d="M12 8v8M9 11h6" /></>,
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


const O = "#3a2210";
/** Ilustraciones de las estructuras: planas, de colores y con contorno grueso, como los iconos de los juegos de móvil. */
const ILUS = {
  murallas: <><path d="M5 40V16h6v-5h6v5h4v-5h6v5h4v-5h6v5h2v24z" fill="#c9c2b2" stroke={O} strokeWidth="2.6" strokeLinejoin="round" /><path d="M5 25h38M5 33h38M16 25v8M30 25v8M11 33v7M24 33v7M37 33v7M22 16v9M34 16v9" stroke="#8d8676" strokeWidth="2" /><path d="M7 18h34" stroke="#fff" strokeWidth="2" opacity=".6" /></>,
  torres: <><path d="M14 43V20h20v23z" fill="#c9c2b2" stroke={O} strokeWidth="2.6" strokeLinejoin="round" /><path d="M10 20 24 4l14 16z" fill="#e2563a" stroke={O} strokeWidth="2.6" strokeLinejoin="round" /><path d="M20 43v-9a4 4 0 0 1 8 0v9" fill="#4a2c16" stroke={O} strokeWidth="2.2" /><rect x="21.5" y="24" width="5" height="6" rx="2" fill="#ffd23f" stroke={O} strokeWidth="2" /><path d="M14 31h20" stroke="#8d8676" strokeWidth="2" /></>,
  porton: <><path d="M5 43V14l19-9 19 9v29z" fill="#c9c2b2" stroke={O} strokeWidth="2.6" strokeLinejoin="round" /><path d="M13 43V28a11 11 0 0 1 22 0v15z" fill="#a8693a" stroke={O} strokeWidth="2.6" strokeLinejoin="round" /><path d="M24 17v26M13 30h22M13 37h22" stroke={O} strokeWidth="2.2" /><circle cx="20.5" cy="34" r="1.6" fill="#ffd23f" /><circle cx="27.5" cy="34" r="1.6" fill="#ffd23f" /></>,
  salon: <><path d="M5 17l9 8 10-15 10 15 9-8-4 22H9z" fill="#ffc82e" stroke={O} strokeWidth="2.6" strokeLinejoin="round" /><path d="M9 39h30" stroke={O} strokeWidth="2.6" /><circle cx="24" cy="30" r="3.4" fill="#e2273b" stroke={O} strokeWidth="2" /><circle cx="5" cy="16" r="2.6" fill="#ff8a1f" stroke={O} strokeWidth="2" /><circle cx="43" cy="16" r="2.6" fill="#ff8a1f" stroke={O} strokeWidth="2" /><circle cx="24" cy="9" r="2.6" fill="#ff8a1f" stroke={O} strokeWidth="2" /></>,
  cuartel: <><path d="M24 4 8 9v13c0 10 6 17 16 22 10-5 16-12 16-22V9z" fill="#e2563a" stroke={O} strokeWidth="2.6" strokeLinejoin="round" /><path d="M14 14l20 20M34 14 14 34" stroke="#f4f4f4" strokeWidth="4.5" strokeLinecap="round" /><path d="M14 14l20 20M34 14 14 34" stroke={O} strokeWidth="1.6" strokeLinecap="round" /><path d="M31 31l5 5M17 31l-5 5" stroke="#ffc82e" strokeWidth="3.5" strokeLinecap="round" /></>,
  herreria: <><path d="M6 15h28c0 5 4 7 8 7v4h-8c0 5-3 6-6 6v4H16v-4c-3 0-6-1-6-6V19c-2 0-4-2-4-4z" fill="#6c6a72" stroke={O} strokeWidth="2.6" strokeLinejoin="round" /><path d="M10 19h22" stroke="#a7a5ae" strokeWidth="2.4" /><path d="M10 43h28" stroke={O} strokeWidth="3" strokeLinecap="round" /><path d="m36 7 2 5 5 1-4 3 1 5-4-3-5 2 2-5-3-4 5 0z" fill="#ff9f1c" stroke={O} strokeWidth="1.8" strokeLinejoin="round" /></>,
  biblioteca: <><path d="M5 11c7-2 14-1 19 3 5-4 12-5 19-3v27c-7-2-14-1-19 3-5-4-12-5-19-3z" fill="#fff7e3" stroke={O} strokeWidth="2.6" strokeLinejoin="round" /><path d="M24 14v27" stroke={O} strokeWidth="2.4" /><path d="M9 18c4-1 9-1 12 1M9 24c4-1 9-1 12 1M27 19c3-2 8-2 12-1M27 25c3-2 8-2 12-1" stroke="#b9a77e" strokeWidth="2" strokeLinecap="round" /><path d="M5 39c7-2 14-1 19 3 5-4 12-5 19-3v4c-7-2-14-1-19 3-5-4-12-5-19-3z" fill="#2fae6a" stroke={O} strokeWidth="2.4" strokeLinejoin="round" /></>,
  establos: <><path d="M4 43V19L24 5l20 14v24z" fill="#d84a37" stroke={O} strokeWidth="2.6" strokeLinejoin="round" /><path d="M4 19 24 5l20 14" fill="none" stroke="#ffd9a0" strokeWidth="2" /><path d="M12 43V26h24v17z" fill="#fff3d9" stroke={O} strokeWidth="2.6" strokeLinejoin="round" /><path d="M12 26l24 17M36 26 12 43M24 26v17" stroke="#d84a37" strokeWidth="2.6" /><rect x="20" y="13" width="8" height="6" rx="1.5" fill="#fff3d9" stroke={O} strokeWidth="2" /></>,
  almacen: <><rect x="6" y="20" width="36" height="23" rx="3" fill="#c98a4b" stroke={O} strokeWidth="2.6" /><path d="M6 28h36M6 36h36" stroke={O} strokeWidth="2" opacity=".5" /><path d="M16 20v23M32 20v23" stroke="#8a5a2c" strokeWidth="3" /><path d="M10 20 24 7l14 13z" fill="#e8b36a" stroke={O} strokeWidth="2.6" strokeLinejoin="round" /><circle cx="24" cy="30" r="3" fill="#ffd23f" stroke={O} strokeWidth="2" /></>,
  jardines: <><path d="M24 44V28" stroke={O} strokeWidth="6" strokeLinecap="round" /><path d="M24 44V28" stroke="#8a5a2c" strokeWidth="2.6" strokeLinecap="round" /><circle cx="24" cy="17" r="12" fill="#3fbf5f" stroke={O} strokeWidth="2.6" /><circle cx="17" cy="21" r="7" fill="#58d675" stroke={O} strokeWidth="2.2" /><circle cx="32" cy="20" r="6" fill="#58d675" stroke={O} strokeWidth="2.2" /><circle cx="22" cy="12" r="2.4" fill="#ff6b8b" /><circle cx="30" cy="15" r="2.4" fill="#ff6b8b" /><circle cx="16" cy="19" r="2.4" fill="#ff6b8b" /><path d="M8 43h32" stroke={O} strokeWidth="3" strokeLinecap="round" /></>,
  estandartes: <><path d="M10 44V6" stroke={O} strokeWidth="5" strokeLinecap="round" /><path d="M10 44V6" stroke="#c98a4b" strokeWidth="2" strokeLinecap="round" /><circle cx="10" cy="5.5" r="3.4" fill="#ffc82e" stroke={O} strokeWidth="2" /><path d="M13 9h27l-6 8 6 8H13z" fill="#e2273b" stroke={O} strokeWidth="2.6" strokeLinejoin="round" /><circle cx="25" cy="17" r="3.6" fill="#ffd23f" stroke={O} strokeWidth="2" /></>,
  vigia: <><path d="M13 44 17 22h14l4 22z" fill="#c98a4b" stroke={O} strokeWidth="2.6" strokeLinejoin="round" /><path d="M15 36h18M16 29h16" stroke={O} strokeWidth="2" /><path d="M10 22h28v-5H10z" fill="#a8693a" stroke={O} strokeWidth="2.6" strokeLinejoin="round" /><path d="M13 17V9l11-5 11 5v8" fill="#e2563a" stroke={O} strokeWidth="2.6" strokeLinejoin="round" /><circle cx="24" cy="12.5" r="3" fill="#fff3d9" stroke={O} strokeWidth="2" /></>,
} as const;
export type NombreIlustracion = keyof typeof ILUS;
export const esIlustracion = (n: string): n is NombreIlustracion => n in ILUS;

export function Ilustracion({ n, size = 48, className }: { n: NombreIlustracion; size?: number; className?: string }) {
  return <svg className={className} width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true" focusable="false">{ILUS[n]}</svg>;
}

export type NombreIcono = keyof typeof P;

/** La moneda global de PeakScore (la del mercado, avatar y perfil), solo como imagen. */
export function MonedaImg({ size = 18, className }: { size?: number; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/images/currency/peakcoin.webp" alt="" width={size} height={size} className={className} style={{ imageRendering: "pixelated", flex: "none", verticalAlign: "middle" }} />;
}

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
          {esIlustracion(mejora.clave) ? <Ilustracion n={mejora.clave} size={96} /> : <Icono n={mejora.clave as NombreIcono} size={64} />}
          <span className={styles.celebraNivel}>{mejora.nivel}</span>
        </div>
        <p className={styles.celebraNombre}>{mejora.nombre}</p>
        <p className={styles.celebraSub}>De nivel {mejora.antes} a <b>nivel {mejora.nivel}</b></p>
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
