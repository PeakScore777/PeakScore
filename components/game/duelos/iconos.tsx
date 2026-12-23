import type { ReactNode } from "react";
import { EMOTES } from "@/lib/game/duelos/lobby-mapa";

/** Iconos propios del lobby (SVG de trazo grueso, sin emojis) y los emotes en pixel art. */
const P: Record<string, ReactNode> = {
  espadas: <><path d="M5 4l9 9M19 4l-9 9" /><path d="M3.5 17.5l3 3M20.5 17.5l-3 3M6 14l-3 3 3 3 3-3M18 14l3 3-3 3-3-3" /></>,
  grupo: <><circle cx="9" cy="8" r="3.2" /><path d="M3 20c0-3.4 2.7-6 6-6s6 2.6 6 6" /><circle cx="17" cy="9" r="2.4" /><path d="M16.5 14.2c2.9 0 4.7 2 4.7 4.8" /></>,
  trofeo: <><path d="M7 4h10v5a5 5 0 0 1-10 0z" /><path d="M7 6H4a3 3 0 0 0 3.5 4M17 6h3a3 3 0 0 1-3.5 4" /><path d="M12 14v4M8 20h8M9 18h6" /></>,
  cofre: <><path d="M4 11V8a8 8 0 0 1 16 0v3" /><rect x="3" y="11" width="18" height="9" rx="2" /><path d="M12 11v9M10 15h4" /></>,
  libro: <><path d="M12 6c-2-1.5-5-2-8-1.5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5v-13C17 4 14 4.5 12 6z" /><path d="M12 6v13" /></>,
  chat: <><path d="M4 5h16v11H9l-5 4z" /></>,
  enviar: <><path d="M4 12l16-8-6 17-3-7z" /></>,
  jugadores: <><circle cx="12" cy="8" r="3.4" /><path d="M5 20c0-4 3.1-7 7-7s7 3 7 7" /></>,
  cerrar: <><path d="M6 6l12 12M18 6L6 18" /></>,
  mas: <><path d="M12 5v14M5 12h14" /></>,
  reloj: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7v5l3 2" /></>,
  check: <><path d="M5 12.5l4.5 4.5L19 7.5" /></>,
  corona: <><path d="M4 17l-1-9 5 4 4-7 4 7 5-4-1 9z" /><path d="M5 20h14" /></>,
  candado: <><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
  salir: <><path d="M10 5H5v14h5M14 8l4 4-4 4M18 12H9" /></>,
  joystick: <><circle cx="12" cy="12" r="8" /><path d="M12 7v10M7 12h10" /></>,
  expulsar: <><circle cx="10" cy="8" r="3.2" /><path d="M4 20c0-3.4 2.7-6 6-6 1 0 2 .2 2.8.6" /><path d="M16 14l5 5M21 14l-5 5" /></>,
  ojo: <><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="2.8" /></>,
  grafica: <><path d="M5 20V11M12 20V4M19 20v-6" /></>,
  escudo: <><path d="M12 3l8 3v6c0 4.5-3.2 7.8-8 9-4.8-1.2-8-4.5-8-9V6z" /><path d="M12 8v8M8.5 11.5h7" /></>,
  volver: <><path d="M9 6l-6 6 6 6M3 12h18" /></>,
  reliquia: <><path d="M12 3l3 3-3 3-3-3z" /><rect x="6" y="9" width="12" height="4" rx="1" /><path d="M7 13l-1.5 7h13L17 13" /><path d="M10 16h4" /></>,
  objetivo: <><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="4.5" /><circle cx="12" cy="12" r="1" fill="currentColor" /></>,
  lista: <><path d="M8 6h12M8 12h12M8 18h12" /><circle cx="4" cy="6" r="1.4" fill="currentColor" /><circle cx="4" cy="12" r="1.4" fill="currentColor" /><circle cx="4" cy="18" r="1.4" fill="currentColor" /></>,
};
export type NombreIconoDuelos = keyof typeof P;

export function Ico({ n, size = 22, className }: { n: NombreIconoDuelos; size?: number; className?: string }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {P[n]}
    </svg>
  );
}

/** Emote en pixel art (misma imagen que ve el resto en el lobby). */
export function EmoteIcono({ id, size = 36 }: { id: string; size?: number }) {
  const def = EMOTES.find((e) => e.id === id);
  if (!def) return null;
  const rects: ReactNode[] = [];
  def.filas.forEach((fila, y) => [...fila].forEach((c, x) => { const col = def.paleta[c]; if (col) rects.push(<rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill={col} />); }));
  return <svg width={size} height={size} viewBox="0 0 12 12" shapeRendering="crispEdges" aria-hidden="true" focusable="false">{rects}</svg>;
}

/** Escudo de liga (rango) dibujado con la paleta del rango. */
export function EscudoRango({ color, size = 44 }: { color: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <path d="M24 3 6 9v13c0 11 7 19 18 23 11-4 18-12 18-23V9z" fill="#0e0803" />
      <path d="M24 6.5 9 11.5V22c0 9.4 6 16.3 15 19.9C33 38.3 39 31.4 39 22V11.5z" fill={color} />
      <path d="M24 6.5 9 11.5V22c0 9.4 6 16.3 15 19.9z" fill="rgba(255,255,255,0.28)" />
      <path d="M16 17l8 3 8-3M24 20v13" stroke="#0e0803" strokeWidth="3" strokeLinecap="round" fill="none" opacity="0.55" />
    </svg>
  );
}
