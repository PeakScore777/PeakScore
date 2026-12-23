"use client";

import styles from "./duelos.module.css";
import { Ico } from "./iconos";

export type PvpEstado = {
  partida: null | { id: string; modo: number; estado: string; ronda: number; rondas: number; puntos_1: number; puntos_2: number; ganador: number | null; motivo: string | null; mi_equipo: number; ahora: string };
  ronda?: null | { n: number; pregunta: { texto: string; opciones: string[]; pasaje?: string | null; pasajeTitulo?: string | null }; materia: string; inicia_at: string; termina_at: string; cerrada: boolean; correcta: string | null; mi_respuesta: { opcion: string; acierto: boolean | null; puntos: number | null } | null };
  jugadores?: { nombre: string; equipo: number; puntos: number; aciertos: number; racha: number; abandono: boolean; yo: boolean; respondio: boolean }[];
  cola?: { modo: number; desde: string; en_cola: number } | null;
  grupo?: { id: string; modo: number; lider: string; miembros: string[] } | null;
};

/**
 * La partida (el servidor es la autoridad): la pregunta, el reloj y el puntaje salen de
 * /api/el-dorado/pvp. Aquí solo se muestra y se envía la opción elegida.
 */
export default function Partida({ st, ahora, enviando, onResponder, onVolver, ratingAntes, ratingAhora }: {
  st: PvpEstado; ahora: number; enviando: boolean; onResponder: (opcion: string) => void; onVolver: () => void; ratingAntes: number | null; ratingAhora: number | null;
}) {
  const p = st.partida;
  if (!p) return null;
  const ronda = st.ronda;
  const left = ronda ? Math.max(0, Math.ceil((new Date(ronda.termina_at).getTime() - ahora) / 1000)) : 0;
  const empieza = ronda ? Math.max(0, Math.ceil((new Date(ronda.inicia_at).getTime() - ahora) / 1000)) : 0;
  const total = ronda ? Math.max(1, (new Date(ronda.termina_at).getTime() - new Date(ronda.inicia_at).getTime()) / 1000) : 1;
  const mio = p.mi_equipo === 1 ? p.puntos_1 : p.puntos_2;
  const rival = p.mi_equipo === 1 ? p.puntos_2 : p.puntos_1;
  const jugadores = st.jugadores ?? [];
  const terminada = p.estado === "terminada";
  const gane = p.ganador === p.mi_equipo;
  const delta = ratingAntes !== null && ratingAhora !== null ? ratingAhora - ratingAntes : null;

  return (
    <div className={styles.partida} role="dialog" aria-modal="true" aria-label="Partida en curso">
      <div className={styles.partidaCaja}>
        <header className={styles.marcadorPartida}>
          <div className={styles.equipoMarca} data-equipo="mio"><span>Tu equipo</span><b>{mio}</b></div>
          <div className={styles.rondaMarca}>
            <em>{p.modo}v{p.modo}</em>
            <span>Ronda {Math.min(p.ronda, p.rondas)} de {p.rondas}</span>
          </div>
          <div className={styles.equipoMarca} data-equipo="rival"><b>{rival}</b><span>Rivales</span></div>
        </header>

        {terminada ? (
          <div className={styles.resultado} data-r={p.ganador === 0 ? "empate" : gane ? "victoria" : "derrota"}>
            <Ico n={p.ganador === 0 ? "check" : gane ? "trofeo" : "espadas"} size={56} />
            <h2>{p.ganador === 0 ? "Empate" : gane ? "¡Victoria!" : "Derrota"}</h2>
            <p>{p.motivo === "abandono" ? "Un equipo abandonó la partida." : "La partida terminó."} El resultado ya quedó guardado en el servidor.</p>
            {delta !== null && <p className={styles.delta} data-signo={delta >= 0 ? "mas" : "menos"}>{delta >= 0 ? "+" : ""}{delta} de rating</p>}
          </div>
        ) : ronda ? (
          <div className={styles.preguntaCaja}>
            <div className={styles.relojBarra} aria-hidden="true"><i style={{ width: `${ronda.cerrada ? 0 : Math.min(100, Math.max(0, (left / total) * 100))}%` }} data-bajo={left <= 5 || undefined} /></div>
            <p className={styles.preguntaMeta}>
              <span>{ronda.materia}</span>
              <span>{empieza > 0 ? `Empieza en ${empieza}` : ronda.cerrada ? "Ronda cerrada" : `${left} s`}</span>
            </p>
            {ronda.pregunta.pasaje && <details className={styles.pasajeCaja}><summary>{ronda.pregunta.pasajeTitulo ?? "Leer el texto"}</summary><p>{ronda.pregunta.pasaje}</p></details>}
            <p className={styles.enunciado}>{ronda.pregunta.texto}</p>
            <div className={styles.opciones}>
              {ronda.pregunta.opciones.map((o, i) => (
                <button key={o} type="button" disabled={Boolean(ronda.mi_respuesta) || ronda.cerrada || empieza > 0 || enviando}
                  data-estado={ronda.cerrada ? (o === ronda.correcta ? "correcta" : ronda.mi_respuesta?.opcion === o ? "mal" : undefined) : ronda.mi_respuesta?.opcion === o ? "elegida" : undefined}
                  onClick={() => onResponder(o)}>
                  <i>{String.fromCharCode(65 + i)}</i><span>{o}</span>
                </button>
              ))}
            </div>
            {ronda.mi_respuesta && !ronda.cerrada && <p className={styles.espera}>Respuesta enviada. Esperando a los demás…</p>}
            {ronda.cerrada && ronda.mi_respuesta && <p className={styles.espera} data-ok={ronda.mi_respuesta.acierto || undefined}>{ronda.mi_respuesta.acierto ? `Acertaste${ronda.mi_respuesta.puntos ? ` · +${ronda.mi_respuesta.puntos}` : ""}` : "No acertaste esta vez."}</p>}
          </div>
        ) : <p className={styles.espera}>Preparando la primera ronda…</p>}

        <ul className={styles.listaPartida}>
          {jugadores.map((j, i) => (
            <li key={i} data-equipo={j.equipo === p.mi_equipo ? "mio" : "rival"} data-yo={j.yo || undefined}>
              <span className={styles.jNombre}>{j.nombre}{j.abandono ? " (se fue)" : ""}</span>
              <span className={styles.jDatos}>{j.puntos} pts{j.racha > 1 ? ` · racha ${j.racha}` : ""}{!terminada && j.respondio ? " · listo" : ""}</span>
            </li>
          ))}
        </ul>
        {terminada && <button type="button" className={styles.btnOro} onClick={onVolver}><Ico n="volver" size={20} /> Volver al lobby</button>}
      </div>
    </div>
  );
}
