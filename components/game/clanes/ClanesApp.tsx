"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase/browser";
import styles from "@/components/game/clanes/clanes.module.css";
import MundoClanes from "@/components/game/clanes/MundoClanes";
import { ETAPAS, H, W, drawFortaleza, loadFortalezaAssets } from "@/components/game/clanes/fortaleza";
import { ZONAS } from "@/lib/game/clanes/mundo/zonas";

/**
 * CLANES de El Dorado: crear y buscar clanes, integrantes y jerarquías,
 * fortaleza que evoluciona, honor por preguntas Saber 11, exploración,
 * guerras de 12 h, historial, PvP 1v1–5v5 y clasificación. Todo lo que
 * cambia algo pasa por /api/el-dorado/* (el servidor valida y la base decide).
 */

type Clan = { id: string; nombre: string; etiqueta: string; emblema: string; estandarte: string; color: string; descripcion: string; honor_total: number; honor_disponible: number; nivel: number; etapa: number; region: string; victorias: number; derrotas: number };
type Miembro = { user_id: string; nombre: string; rol: Rol; honor: number; desde: string };
type Rol = "lider" | "colider" | "oficial" | "miembro";
type Guerra = { id: string; estado: string; rival: { id: string; nombre: string; etiqueta: string; color: string }; soy_atacante: boolean; puntos_mios: number; puntos_rival: number; inicia_at: string | null; termina_at: string | null; desafio_vence_at: string; ganador: string | null; aportes: { nombre: string; puntos: number; aciertos: number; respuestas: number }[] | null };
type Descubierto = { id: string; nombre: string; etiqueta: string; color: string; emblema: string; nivel: number; etapa: number; honor_total: number; region: string; miembros: number };
type Panel = {
  clan: Clan | null;
  yo?: { rol: Rol; honor_aportado: number };
  miembros?: Miembro[];
  estructuras?: Record<string, { nivel: number; lista: boolean; mejora_hasta: string | null }>;
  costos?: Record<string, { honor: number; materiales: Record<string, number>; minutos: number; nivel: number }>;
  solicitudes?: { id: string; user_id: string; nombre: string; tipo: string }[];
  guerras?: Guerra[];
  historial?: { tipo: string; datos: Record<string, unknown>; at: string }[];
  descubiertos?: Descubierto[];
  invitaciones?: { id: string; clan: { id: string; nombre: string; etiqueta: string; color: string } }[];
  exploradas: string[];
  regiones: string[];
  fortalezas: { id: string; nombre: string; etiqueta: string; color: string; nivel: number; etapa: number; honor_total: number; x: number; y: number; region: string }[];
};
type Pregunta = { asignacion: string; enunciado: string; pasaje: string | null; pasajeTitulo: string | null; opciones: string[]; materia: string; dificultad: number };

const TABS = ["mapa", "clan", "fortaleza", "honor", "exploracion", "guerras", "pvp", "historial", "buscar", "clasificacion"] as const;
const TAB_LABEL: Record<(typeof TABS)[number], string> = { mapa: "Mapa del mundo", clan: "Mi clan", fortaleza: "Fortaleza", honor: "Honor", exploracion: "Exploración", guerras: "Guerras", pvp: "PvP", historial: "Historial", buscar: "Buscar", clasificacion: "Clasificación" };
const ROL: Record<Rol, string> = { lider: "Líder", colider: "Colíder", oficial: "Oficial", miembro: "Miembro" };
const ESTRUCTURA: Record<string, string> = { murallas: "Murallas", torres: "Torres", porton: "Portón", salon: "Salón del trono", cuartel: "Cuartel", herreria: "Herrería", biblioteca: "Biblioteca", establos: "Establos", almacen: "Almacén", jardines: "Jardines", estandartes: "Estandartes", vigia: "Torre de vigía" };
const REGION: Record<string, string> = Object.fromEntries(ZONAS.map((z) => [z.id, z.nombre]));
const EMBLEMAS = ["sol", "jaguar", "condor", "serpiente", "luna", "montana", "rana", "colibri", "mascara", "espiral"];
const ESTANDARTES = ["franjas", "cruz", "diagonal", "partido", "chevron", "liso"];
const HISTORIA: Record<string, string> = { clan_creado: "Se fundó el clan", miembro_entro: "Entró un integrante", miembro_salio: "Un integrante se fue", miembro_expulsado: "Un integrante fue expulsado", rol_cambiado: "Cambió un rango", liderazgo_transferido: "Se transfirió el liderazgo", estructura_mejorada: "Se mejoró una estructura", guerra_declarada: "Declaramos la guerra", guerra_recibida: "Nos declararon la guerra", guerra_iniciada: "Empezó la guerra (12 h)", guerra_cerrada: "Terminó una guerra", clan_editado: "Se cambió el estandarte", clan_disuelto: "El clan se disolvió" };

async function api<T>(url: string, body?: Record<string, unknown>): Promise<{ ok: boolean; data: T & { error?: string } }> {
  const res = await fetch(url, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : { cache: "no-store" });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  return { ok: res.ok, data };
}

function useCountdown(iso: string | null | undefined) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);
  if (!iso) return null;
  const ms = Math.max(0, new Date(iso).getTime() - now);
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  return `${h}h ${String(m).padStart(2, "0")}m ${String(s).padStart(2, "0")}s`;
}

function Escudo({ color, etiqueta }: { color: string; etiqueta: string }) {
  return <span className={styles.escudo} style={{ background: color }} aria-hidden="true">{etiqueta.slice(0, 3)}</span>;
}

// ---------------------------------------------------------------- Fortaleza (canvas)
function FortalezaVista({ clan, estructuras }: { clan: Pick<Clan, "etapa" | "color" | "estandarte" | "emblema">; estructuras: Record<string, { nivel: number }> }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const niveles = useMemo(() => Object.fromEntries(Object.entries(estructuras).map(([k, v]) => [k, Math.min(5, Math.ceil(v.nivel / 8))])), [estructuras]);
  useEffect(() => {
    let raf = 0;
    let alive = true;
    void loadFortalezaAssets().then((a) => {
      const loop = (t: number) => {
        if (!alive || !ref.current) return;
        drawFortaleza(ref.current.getContext("2d")!, a, { etapa: clan.etapa, color: clan.color, estandarte: clan.estandarte, emblema: clan.emblema, niveles }, t);
        raf = window.requestAnimationFrame(loop);
      };
      raf = window.requestAnimationFrame(loop);
    });
    return () => { alive = false; window.cancelAnimationFrame(raf); };
  }, [clan.etapa, clan.color, clan.estandarte, clan.emblema, niveles]);
  return <canvas ref={ref} width={W} height={H} className={styles.fortaleza} role="img" aria-label={`Fortaleza: ${ETAPAS[clan.etapa - 1]}`} />;
}

// ---------------------------------------------------------------- Pregunta Saber 11 (honor y guerra)
function PreguntaPanel({ contexto, guerra, onDone }: { contexto: "honor" | "guerra"; guerra?: string; onDone: () => void }) {
  const [q, setQ] = useState<Pregunta | null>(null);
  const [res, setRes] = useState<{ estado: string; correcta?: string; honor?: number; puntos?: number; elegida: string } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const pedir = async () => {
    setBusy(true); setRes(null); setMsg(null);
    const r = await api<Pregunta>("/api/el-dorado/preguntas", { accion: "pedir", contexto, guerra });
    setBusy(false);
    if (!r.ok) return setMsg(r.data.error ?? "No se pudo traer una pregunta.");
    setQ(r.data);
  };
  const responder = async (op: string) => {
    if (!q || res || busy) return;
    setBusy(true);
    const r = await api<{ estado: string; correcta?: string; honor?: number; puntos?: number }>("/api/el-dorado/preguntas", { accion: "responder", asignacion: q.asignacion, opcion: op });
    setBusy(false);
    if (!r.ok) return setMsg(r.data.error ?? "No se pudo registrar.");
    setRes({ ...r.data, elegida: op });
    onDone();
  };
  if (!q) {
    return (
      <div className={styles.pregunta}>
        <p>{contexto === "honor" ? "Cada respuesta correcta a una pregunta Saber 11 suma honor a tu clan (tope diario). Cada pregunta paga una sola vez." : "Cada acierto suma puntos de guerra a tu clan según la dificultad."}</p>
        <button type="button" className={styles.btn} onClick={pedir} disabled={busy}>{busy ? "Buscando…" : "Pedir pregunta"}</button>
        {msg && <p className={styles.error} role="alert">{msg}</p>}
      </div>
    );
  }
  return (
    <div className={styles.pregunta}>
      <p className={styles.meta}>{q.materia} · dificultad {q.dificultad}</p>
      {q.pasaje && <details className={styles.pasaje}><summary>{q.pasajeTitulo ?? "Texto"}</summary><p>{q.pasaje}</p></details>}
      <p className={styles.enunciado}>{q.enunciado}</p>
      <div className={styles.opciones}>
        {q.opciones.map((o) => (
          <button key={o} type="button" className={styles.opcion} disabled={Boolean(res) || busy} onClick={() => responder(o)}
            data-estado={res ? (o === res.correcta ? "correcta" : o === res.elegida ? "mal" : undefined) : undefined}>
            {o}
          </button>
        ))}
      </div>
      {res && (
        <p className={styles.resultado} aria-live="polite">
          {res.estado === "acierto" ? (contexto === "honor" ? `Correcto. +${res.honor} de honor para el clan.` : `Correcto. +${res.puntos} puntos de guerra.`)
            : res.estado === "vencida" ? "Se acabó el tiempo de esta pregunta." : res.estado === "guerra_cerrada" ? "La guerra ya terminó." : "No era esa. La correcta está marcada."}
        </p>
      )}
      {(res || msg) && <button type="button" className={styles.btn} onClick={pedir} disabled={busy}>Otra pregunta</button>}
      {msg && <p className={styles.error} role="alert">{msg}</p>}
    </div>
  );
}

// ---------------------------------------------------------------- PvP
type PvpEstado = {
  partida: null | { id: string; modo: number; estado: string; ronda: number; rondas: number; puntos_1: number; puntos_2: number; ganador: number | null; motivo: string | null; mi_equipo: number; ahora: string };
  ronda?: null | { n: number; pregunta: { texto: string; opciones: string[]; pasaje?: string | null; pasajeTitulo?: string | null }; materia: string; inicia_at: string; termina_at: string; cerrada: boolean; correcta: string | null; mi_respuesta: { opcion: string; acierto: boolean | null; puntos: number | null } | null };
  jugadores?: { nombre: string; equipo: number; puntos: number; aciertos: number; racha: number; abandono: boolean; yo: boolean; respondio: boolean }[];
  cola?: { modo: number; desde: string; en_cola: number } | null;
  grupo?: { id: string; modo: number; lider: string; miembros: string[] } | null;
};

function PvpPanel({ miId, clanId, clanMiembros }: { miId: string | null; clanId: string | null; clanMiembros: Miembro[] }) {
  const [st, setSt] = useState<PvpEstado | null>(null);
  const [modo, setModo] = useState(1);
  const [msg, setMsg] = useState<string | null>(null);
  const [invites, setInvites] = useState<{ lider: string; nombre: string; modo: number }[]>([]);
  const chan = useRef<RealtimeChannel | null>(null);
  const skew = useRef(0);
  const refresh = useCallback(async () => {
    const r = await api<PvpEstado>("/api/el-dorado/pvp");
    if (r.ok) {
      setSt(r.data);
      if (r.data.partida?.ahora) skew.current = new Date(r.data.partida.ahora).getTime() - Date.now();
    } else setMsg(r.data.error ?? "PvP no disponible.");
  }, []);
  const [now, setNow] = useState(0);
  useEffect(() => {
    const first = window.setTimeout(() => void refresh(), 0);
    const t = window.setInterval(() => void refresh(), st?.partida?.estado === "en_curso" ? 1000 : 3000);
    // Reloj local corregido con la hora del servidor (solo para mostrar la cuenta atrás).
    const clock = window.setInterval(() => setNow(Date.now() + skew.current), 250);
    return () => { window.clearTimeout(first); window.clearInterval(t); window.clearInterval(clock); };
  }, [refresh, st?.partida?.estado]);
  // Invitaciones a grupo por el canal privado del clan (efímeras; unirse lo valida el servidor).
  useEffect(() => {
    if (!clanId) return;
    let ch: RealtimeChannel | null = null;
    void supabase.realtime.setAuth().then(() => {
      ch = supabase.channel(`clan:${clanId}`, { config: { private: true, broadcast: { self: false } } })
        .on("broadcast", { event: "pvp-invite" }, ({ payload }) => {
          const p = payload as { para?: string; lider?: string; nombre?: string; modo?: number };
          if (p.para === miId && typeof p.lider === "string") setInvites((l) => [...l.filter((x) => x.lider !== p.lider), { lider: p.lider!, nombre: String(p.nombre ?? "Un compañero"), modo: Number(p.modo ?? 2) }]);
        })
        .subscribe();
      chan.current = ch;
    });
    return () => { if (ch) void supabase.removeChannel(ch); };
  }, [clanId, miId]);

  const act = async (body: Record<string, unknown>) => {
    setMsg(null);
    const r = await api<{ estado?: string; faltan?: number; error?: string }>("/api/el-dorado/pvp", body);
    if (!r.ok) setMsg(r.data.error ?? "No se pudo.");
    await refresh();
    return r;
  };
  const p = st?.partida;
  const ronda = st?.ronda;
  const left = ronda ? Math.max(0, Math.ceil((new Date(ronda.termina_at).getTime() - now) / 1000)) : 0;
  const starts = ronda ? Math.max(0, Math.ceil((new Date(ronda.inicia_at).getTime() - now) / 1000)) : 0;

  if (p && (p.estado === "en_curso" || p.ronda > 0)) {
    const mio = p.mi_equipo === 1 ? p.puntos_1 : p.puntos_2;
    const rival = p.mi_equipo === 1 ? p.puntos_2 : p.puntos_1;
    return (
      <div className={styles.pvp}>
        <div className={styles.marcador}>
          <span>Tu equipo <b>{mio}</b></span>
          <span>Ronda {p.ronda}/{p.rondas} · {p.modo}v{p.modo}</span>
          <span><b>{rival}</b> Rivales</span>
        </div>
        {p.estado === "terminada" ? (
          <div className={styles.final}>
            <h3>{p.ganador === 0 ? "Empate" : p.ganador === p.mi_equipo ? "¡Victoria!" : "Derrota"}</h3>
            <p>{p.motivo === "abandono" ? "Un equipo abandonó la partida." : "La partida terminó."} El resultado ya quedó guardado.</p>
          </div>
        ) : ronda ? (
          <div className={styles.pregunta}>
            <p className={styles.meta}>{ronda.materia} · {starts > 0 ? `empieza en ${starts}` : ronda.cerrada ? "ronda cerrada" : `${left} s`}</p>
            {ronda.pregunta.pasaje && <details className={styles.pasaje}><summary>{ronda.pregunta.pasajeTitulo ?? "Texto"}</summary><p>{ronda.pregunta.pasaje}</p></details>}
            <p className={styles.enunciado}>{ronda.pregunta.texto}</p>
            <div className={styles.opciones}>
              {ronda.pregunta.opciones.map((o) => (
                <button key={o} type="button" className={styles.opcion} disabled={Boolean(ronda.mi_respuesta) || ronda.cerrada || starts > 0}
                  data-estado={ronda.cerrada ? (o === ronda.correcta ? "correcta" : ronda.mi_respuesta?.opcion === o ? "mal" : undefined) : ronda.mi_respuesta?.opcion === o ? "elegida" : undefined}
                  onClick={() => act({ accion: "responder", partida: p.id, n: ronda.n, opcion: o })}>
                  {o}
                </button>
              ))}
            </div>
            {ronda.mi_respuesta && !ronda.cerrada && <p className={styles.meta}>Respuesta enviada. Esperando a los demás…</p>}
          </div>
        ) : <p>Preparando la primera ronda…</p>}
        <ul className={styles.jugadores}>
          {(st?.jugadores ?? []).map((j, i) => (
            <li key={i} data-equipo={j.equipo === p.mi_equipo ? "mio" : "rival"} data-yo={j.yo || undefined}>
              <span>{j.nombre}{j.abandono ? " (se fue)" : ""}</span>
              <span>{j.puntos} pts · {j.aciertos} aciertos{j.racha > 1 ? ` · racha ${j.racha}` : ""}{p.estado === "en_curso" && j.respondio ? " · listo" : ""}</span>
            </li>
          ))}
        </ul>
        {msg && <p className={styles.error} role="alert">{msg}</p>}
        {p.estado === "terminada" && <button type="button" className={styles.btn} onClick={() => setSt(null)}>Volver</button>}
      </div>
    );
  }

  const grupo = st?.grupo;
  const soyLider = grupo?.lider === miId;
  return (
    <div className={styles.pvp}>
      <p>Combates de preguntas Saber 11 contra jugadores reales: misma pregunta para todos, tiempo del servidor, la precisión manda. El nivel, las PeakCoins y los cosméticos no dan ventaja.</p>
      <div className={styles.modos} role="radiogroup" aria-label="Modalidad">
        {[1, 2, 3, 4, 5].map((m) => (
          <button key={m} type="button" role="radio" aria-checked={modo === m} className={styles.modo} onClick={() => setModo(m)}>{m}v{m}</button>
        ))}
      </div>
      {st?.cola ? (
        <div className={styles.cola}>
          <p>Buscando {st.cola.modo}v{st.cola.modo}: {st.cola.en_cola} de {st.cola.modo * 2} jugadores reales en cola.</p>
          <button type="button" className={styles.btn} onClick={() => act({ accion: "salir" })}>Salir de la cola</button>
        </div>
      ) : (
        <button type="button" className={styles.btnGold} onClick={() => act({ accion: "cola", modo: grupo ? grupo.modo : modo })} disabled={Boolean(grupo && !soyLider)}>
          {grupo ? (soyLider ? `Buscar partida con mi grupo (${grupo.modo}v${grupo.modo})` : "El líder del grupo busca la partida") : `Buscar partida ${modo}v${modo}`}
        </button>
      )}
      <section className={styles.grupo}>
        <h3>Grupo</h3>
        {grupo ? (
          <>
            <p>{grupo.miembros.length} de {grupo.modo} jugadores.</p>
            {soyLider && clanMiembros.filter((m) => m.user_id !== miId && !grupo.miembros.includes(m.user_id)).map((m) => (
              <button key={m.user_id} type="button" className={styles.btnSmall} onClick={() => {
                void chan.current?.send({ type: "broadcast", event: "pvp-invite", payload: { para: m.user_id, lider: miId, nombre: "Tu compañero de clan", modo: grupo.modo } });
                setMsg(`Invitación enviada a ${m.nombre}.`);
              }}>Invitar a {m.nombre}</button>
            ))}
            <button type="button" className={styles.btnSmall} onClick={() => act({ accion: "grupo", grupo: "salir" })}>Salir del grupo</button>
          </>
        ) : (
          <button type="button" className={styles.btn} disabled={modo < 2} onClick={() => act({ accion: "grupo", grupo: "crear", modo })}>Crear grupo {modo >= 2 ? `${modo}v${modo}` : "(elige 2v2 o más)"}</button>
        )}
        {invites.map((i) => (
          <div key={i.lider} className={styles.invite}>
            <span>{i.nombre} te invita a su grupo {i.modo}v{i.modo}.</span>
            <button type="button" className={styles.btnSmall} onClick={async () => { await act({ accion: "grupo", grupo: "unir", jugador: i.lider }); setInvites((l) => l.filter((x) => x.lider !== i.lider)); }}>Unirme</button>
          </div>
        ))}
      </section>
      {msg && <p className={styles.note} role="status">{msg}</p>}
    </div>
  );
}

// ---------------------------------------------------------------- Aplicación
export default function ClanesApp() {
  const [panel, setPanel] = useState<Panel | null>(null);
  const [tab, setTab] = useState<(typeof TABS)[number]>("mapa");
  const [msg, setMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [miId, setMiId] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [resultados, setResultados] = useState<(Descubierto & { descripcion: string; victorias: number })[]>([]);
  const [ranking, setRanking] = useState<{ clanes: { nombre: string; etiqueta: string; color: string; honor: number; etapa: number; victorias: number }[]; pvp: { nombre: string; rating: number; victorias: number; partidas: number }[] } | null>(null);
  const [form, setForm] = useState({ nombre: "", etiqueta: "", region: "pradera", emblema: "sol", estandarte: "franjas", color: "#b3262e", descripcion: "" });
  const [error, setError] = useState<string | null>(null);
  const [menuAbierto, setMenuAbierto] = useState(false);
  const [arriba, setArriba] = useState(78);
  const principal = useRef<HTMLElement>(null);
  const enMapa = tab === "mapa";

  // El mapa ocupa todo el alto bajo la barra global: se mide dónde empieza y se bloquea el scroll de la página.
  useLayoutEffect(() => {
    if (!enMapa) return;
    const medir = () => {
      const r = principal.current;
      if (r) setArriba(Math.max(0, Math.round(r.getBoundingClientRect().top + window.scrollY)));
    };
    medir();
    window.addEventListener("resize", medir);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.scrollTo(0, 0);
    return () => { window.removeEventListener("resize", medir); document.body.style.overflow = prev; };
  }, [enMapa, panel]);

  const load = useCallback(async () => {
    const r = await api<Panel>("/api/el-dorado/clanes");
    if (!r.ok) return setError(r.data.error ?? "No se pudieron cargar los clanes.");
    setError(null);
    setPanel(r.data);
  }, []);
  useEffect(() => {
    const t = window.setTimeout(() => void load(), 0);
    void supabase.auth.getUser().then(({ data }) => setMiId(data.user?.id ?? null));
    return () => window.clearTimeout(t);
  }, [load]);

  const act = async (body: Record<string, unknown>, ok?: string) => {
    setMsg(null);
    const r = await api<Record<string, unknown>>("/api/el-dorado/clanes", body);
    setMsg(r.ok ? (ok ? { tone: "ok", text: ok } : null) : { tone: "error", text: r.data.error ?? "No se pudo." });
    await load();
    return r;
  };
  const buscar = async () => {
    const r = await api<{ clanes: typeof resultados }>(`/api/el-dorado/clanes/buscar?q=${encodeURIComponent(busqueda)}`);
    if (r.ok) setResultados(r.data.clanes);
  };
  const openTab = (t: (typeof TABS)[number]) => {
    setTab(t);
    if (t === "buscar") void buscar();
    if (t === "clasificacion") void api<NonNullable<typeof ranking>>("/api/el-dorado/clasificacion").then((r) => r.ok && setRanking(r.data));
  };

  if (error) return <main className={styles.page}><div className={styles.board}><h1 className={styles.title}>Clanes</h1><p className={styles.error}>{error}</p><Link className={styles.btn} href="/aprender/el-dorado">Volver a El Dorado</Link></div></main>;
  if (!panel) return <main className={styles.page}><div className={styles.board}><p>Cargando clanes…</p></div></main>;

  const clan = panel.clan;
  const rol = panel.yo?.rol;
  const puede = (accion: "mejorar" | "guerra" | "invitar" | "gestionar") => rol && (accion === "invitar" ? rol !== "miembro" : rol === "lider" || rol === "colider");

  return (
    <main ref={principal} className={enMapa ? `${styles.page} ${styles.pageMap}` : styles.page} style={enMapa ? { height: `calc(100dvh - ${arriba}px)` } : undefined}>
      <div className={enMapa ? styles.boardMap : styles.board}>
        <header className={enMapa ? styles.mapHead : styles.head}>
          <Link href="/aprender/el-dorado" className={styles.back}>El Dorado</Link>
          <h1 className={styles.title}>Clanes</h1>
          {clan && <span className={styles.clanTag}><Escudo color={clan.color} etiqueta={clan.etiqueta} /> {clan.nombre} · {ROL[rol!]}</span>}
          {enMapa && <button type="button" className={styles.mapMenuBtn} aria-expanded={menuAbierto} onClick={() => setMenuAbierto((v) => !v)}>Menú</button>}
        </header>
        {enMapa && menuAbierto && (
          <nav className={styles.mapMenu} aria-label="Secciones de clanes">
            {TABS.filter((t) => t !== "mapa" && (clan || ["clan", "buscar", "pvp", "clasificacion", "exploracion"].includes(t))).map((t) => (
              <button key={t} type="button" onClick={() => { setMenuAbierto(false); openTab(t); }}>{TAB_LABEL[t]}</button>
            ))}
          </nav>
        )}
        {!enMapa && (
          <nav className={styles.tabs} role="tablist">
            {TABS.filter((t) => clan || ["mapa", "clan", "buscar", "pvp", "clasificacion", "exploracion"].includes(t)).map((t) => (
              <button key={t} type="button" role="tab" aria-selected={tab === t} className={styles.tab} onClick={() => openTab(t)}>{TAB_LABEL[t]}</button>
            ))}
          </nav>
        )}
        {msg && <p className={`${msg.tone === "error" ? styles.error : styles.note} ${enMapa ? styles.mapToast : ""}`} role="status">{msg.text}</p>}

        {tab === "clan" && !clan && (
          <section className={styles.grid2}>
            <form className={styles.card} onSubmit={(e) => { e.preventDefault(); void act({ accion: "crear", ...form }, "Clan fundado."); }}>
              <h2>Fundar un clan</h2>
              <label>Nombre<input value={form.nombre} maxLength={32} required onChange={(e) => setForm({ ...form, nombre: e.target.value })} /></label>
              <label>Etiqueta (2–5)<input value={form.etiqueta} maxLength={5} required pattern="[A-Za-z0-9]{2,5}" onChange={(e) => setForm({ ...form, etiqueta: e.target.value.toUpperCase() })} /></label>
              <label>Territorio<select value={form.region} onChange={(e) => setForm({ ...form, region: e.target.value })}>{panel.regiones.map((r) => <option key={r} value={r}>{REGION[r] ?? r}</option>)}</select></label>
              <div className={styles.row}>
                <label>Emblema<select value={form.emblema} onChange={(e) => setForm({ ...form, emblema: e.target.value })}>{EMBLEMAS.map((x) => <option key={x}>{x}</option>)}</select></label>
                <label>Estandarte<select value={form.estandarte} onChange={(e) => setForm({ ...form, estandarte: e.target.value })}>{ESTANDARTES.map((x) => <option key={x}>{x}</option>)}</select></label>
                <label>Color<input type="color" value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} /></label>
              </div>
              <label>Descripción<textarea maxLength={280} value={form.descripcion} onChange={(e) => setForm({ ...form, descripcion: e.target.value })} /></label>
              <button className={styles.btnGold} type="submit">Fundar clan · 250 PeakCoins</button>
            </form>
            <div className={styles.card}>
              <h2>Invitaciones</h2>
              {panel.invitaciones?.length ? panel.invitaciones.map((i) => (
                <div key={i.id} className={styles.invite}>
                  <span><Escudo color={i.clan.color} etiqueta={i.clan.etiqueta} /> {i.clan.nombre}</span>
                  <span>
                    <button type="button" className={styles.btnSmall} onClick={() => act({ accion: "resolver", solicitud: i.id, aceptar: true }, `Ahora eres parte de ${i.clan.nombre}.`)}>Aceptar</button>
                    <button type="button" className={styles.btnSmall} onClick={() => act({ accion: "resolver", solicitud: i.id, aceptar: false })}>Rechazar</button>
                  </span>
                </div>
              )) : <p>No tienes invitaciones. Busca un clan y pide entrar.</p>}
            </div>
          </section>
        )}

        {tab === "clan" && clan && (
          <section className={styles.grid2}>
            <div className={styles.card}>
              <h2><Escudo color={clan.color} etiqueta={clan.etiqueta} /> {clan.nombre} [{clan.etiqueta}]</h2>
              <p>{clan.descripcion || "Sin descripción."}</p>
              <dl className={styles.stats}>
                <div><dt>Honor histórico</dt><dd>{clan.honor_total}</dd></div>
                <div><dt>Honor disponible</dt><dd>{clan.honor_disponible}</dd></div>
                <div><dt>Nivel del clan</dt><dd>{clan.nivel} de 40 · {ETAPAS[clan.etapa - 1]}</dd></div>
                <div><dt>Guerras</dt><dd>{clan.victorias} V · {clan.derrotas} D</dd></div>
                <div><dt>Territorio</dt><dd>{REGION[clan.region] ?? clan.region}</dd></div>
                <div><dt>Mi aporte</dt><dd>{panel.yo?.honor_aportado} de honor</dd></div>
              </dl>
              <div className={styles.row}>
                {rol !== "lider" && <button type="button" className={styles.btnSmall} onClick={() => { if (confirm("¿Abandonar el clan?")) void act({ accion: "abandonar" }, "Saliste del clan."); }}>Abandonar clan</button>}
                {rol === "lider" && <button type="button" className={styles.btnDanger} onClick={() => { if (confirm("¿Disolver el clan? No se puede deshacer.")) void act({ accion: "disolver" }, "El clan se disolvió."); }}>Disolver clan</button>}
              </div>
            </div>
            <div className={styles.card}>
              <h2>Integrantes ({panel.miembros?.length})</h2>
              <ul className={styles.miembros}>
                {panel.miembros?.map((m) => (
                  <li key={m.user_id}>
                    <span><b>{m.nombre}</b> · {ROL[m.rol]} · {m.honor} honor</span>
                    {puede("gestionar") && m.user_id !== miId && m.rol !== "lider" && (
                      <span className={styles.row}>
                        {rol === "lider" && <button type="button" className={styles.btnSmall} onClick={() => act({ accion: "rol", jugador: m.user_id, rol: m.rol === "colider" ? "oficial" : "colider" }, "Rango actualizado.")}>{m.rol === "colider" ? "Bajar a oficial" : "Hacer colíder"}</button>}
                        {m.rol === "miembro" && <button type="button" className={styles.btnSmall} onClick={() => act({ accion: "rol", jugador: m.user_id, rol: "oficial" }, "Rango actualizado.")}>Hacer oficial</button>}
                        {rol === "lider" && <button type="button" className={styles.btnSmall} onClick={() => { if (confirm(`¿Transferir el liderazgo a ${m.nombre}?`)) void act({ accion: "transferir", jugador: m.user_id }, "Liderazgo transferido."); }}>Transferir liderazgo</button>}
                        <button type="button" className={styles.btnDanger} onClick={() => { if (confirm(`¿Expulsar a ${m.nombre}?`)) void act({ accion: "expulsar", jugador: m.user_id }, "Integrante expulsado."); }}>Expulsar</button>
                      </span>
                    )}
                  </li>
                ))}
              </ul>
              {Boolean(panel.solicitudes?.length) && (
                <>
                  <h3>Solicitudes de ingreso</h3>
                  {panel.solicitudes!.map((s) => (
                    <div key={s.id} className={styles.invite}>
                      <span>{s.nombre} {s.tipo === "invitacion" ? "(invitado)" : "quiere entrar"}</span>
                      {s.tipo === "solicitud" && (
                        <span>
                          <button type="button" className={styles.btnSmall} onClick={() => act({ accion: "resolver", solicitud: s.id, aceptar: true }, "Integrante aceptado.")}>Aceptar</button>
                          <button type="button" className={styles.btnSmall} onClick={() => act({ accion: "resolver", solicitud: s.id, aceptar: false })}>Rechazar</button>
                        </span>
                      )}
                    </div>
                  ))}
                </>
              )}
            </div>
          </section>
        )}

        {tab === "fortaleza" && clan && panel.estructuras && (
          <section>
            <div className={styles.fortalezaWrap}>
              <FortalezaVista clan={clan} estructuras={panel.estructuras} />
              <p className={styles.etapa}>Nivel {clan.nivel} de 40 · {ETAPAS[clan.etapa - 1]}{clan.nivel < 40 ? ` · nivel ${clan.nivel + 1} con ${50 * clan.nivel * clan.nivel} de honor histórico` : " · nivel máximo"}</p>
            </div>
            <ul className={styles.estructuras}>
              {Object.keys(ESTRUCTURA).map((k) => {
                const e = panel.estructuras![k];
                const costo = panel.costos?.[`${k}:${(e?.nivel ?? 0) + 1}`];
                const enObra = e && !e.lista;
                return (
                  <li key={k} className={styles.estructura}>
                    <b>{ESTRUCTURA[k]}</b>
                    <span>Nivel {e?.nivel ?? 0} de 40{enObra ? " · en construcción" : ""}</span>
                    {costo && <small>{costo.honor} honor{Object.keys(costo.materiales).length ? ` · ${Object.entries(costo.materiales).map(([m, n]) => `${n} ${m}`).join(", ")}` : ""}{costo.minutos ? ` · ${costo.minutos} min` : ""}{costo.nivel > clan.nivel ? ` · requiere clan nivel ${costo.nivel}` : ""}</small>}
                    {puede("mejorar") && costo && (
                      <button type="button" className={styles.btnSmall} disabled={Boolean(enObra) || clan.honor_disponible < costo.honor || costo.nivel > clan.nivel}
                        onClick={() => act({ accion: "mejorar", estructura: k }, `${ESTRUCTURA[k]} mejorada.`)}>Mejorar</button>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {tab === "honor" && clan && (
          <section className={styles.grid2}>
            <div className={styles.card}><h2>Ganar honor</h2><PreguntaPanel contexto="honor" onDone={load} /></div>
            <div className={styles.card}>
              <h2>Aportes</h2>
              <ol className={styles.ranking}>{panel.miembros?.map((m) => <li key={m.user_id}><span>{m.nombre}</span><b>{m.honor}</b></li>)}</ol>
            </div>
          </section>
        )}

        {tab === "mapa" && (
          <MundoClanes fortalezas={panel.fortalezas} propio={clan?.id ?? null} regiones={panel.regiones} exploradas={panel.exploradas}
            puedeAtacar={Boolean(clan && puede("guerra"))}
            guerraViva={Boolean(panel.guerras?.some((g) => g.estado === "activa" || g.estado === "desafio"))}
            onExplorar={async (r) => {
              const res = await act({ accion: "explorar", region: r });
              const n = (res.data as { descubiertos?: unknown[] }).descubiertos?.length ?? 0;
              setMsg({ tone: "ok", text: n ? `Descubriste ${n} fortaleza(s) en ${REGION[r] ?? r}.` : `Exploraste ${REGION[r] ?? r}. No hay fortalezas nuevas.` });
            }}
            onAtacar={(f) => { if (confirm(`¿Declarar la guerra a ${f.nombre}? Si aceptan, durará exactamente 12 horas.`)) void act({ accion: "declarar", clan: f.id }, "Desafío enviado. Si lo aceptan, empieza la guerra de 12 horas."); }}
            onFundar={() => setTab("clan")} />
        )}

        {tab === "exploracion" && (
          <section className={styles.grid2}>
            <div className={styles.card}>
              <h2>Regiones</h2>
              <p>Explorar una región registra tu llegada y descubre las fortalezas de los clanes que viven ahí. Solo se ven en el mapa las fortalezas descubiertas.</p>
              <ul className={styles.regiones}>
                {panel.regiones.map((r) => (
                  <li key={r} data-explorada={panel.exploradas.includes(r) || undefined}>
                    <span>{REGION[r] ?? r}</span>
                    <button type="button" className={styles.btnSmall} onClick={async () => {
                      const res = await act({ accion: "explorar", region: r });
                      const n = (res.data as { descubiertos?: unknown[] }).descubiertos?.length ?? 0;
                      setMsg({ tone: "ok", text: n ? `Descubriste ${n} fortaleza(s) en ${REGION[r] ?? r}.` : `Exploraste ${REGION[r] ?? r}. No hay fortalezas nuevas.` });
                    }}>{panel.exploradas.includes(r) ? "Volver a explorar" : "Explorar"}</button>
                  </li>
                ))}
              </ul>
            </div>
            <div className={styles.card}>
              <h2>Mapa de fortalezas</h2>
              <MapaFortalezas fortalezas={panel.fortalezas} propio={clan?.id ?? null} />
              {clan && (
                <>
                  <h3>Clanes descubiertos</h3>
                  {panel.descubiertos?.length ? panel.descubiertos.map((d) => (
                    <div key={d.id} className={styles.invite}>
                      <span><Escudo color={d.color} etiqueta={d.etiqueta} /> {d.nombre} · {ETAPAS[d.etapa - 1]} · {d.honor_total} honor · {d.miembros} integrantes</span>
                      {puede("guerra") && <button type="button" className={styles.btnDanger} onClick={() => { if (confirm(`¿Declarar la guerra a ${d.nombre}? Si aceptan, durará exactamente 12 horas.`)) void act({ accion: "declarar", clan: d.id }, "Desafío enviado."); }}>Declarar guerra</button>}
                    </div>
                  )) : <p>Aún no has descubierto otros clanes.</p>}
                </>
              )}
            </div>
          </section>
        )}

        {tab === "guerras" && clan && (
          <section className={styles.guerras}>
            {panel.guerras?.length ? panel.guerras.map((g) => <GuerraCard key={g.id} g={g} clanId={clan.id} puede={Boolean(puede("guerra"))} act={act} reload={load} />) : <p className={styles.card}>Sin guerras todavía. Descubre un clan en Exploración para desafiarlo.</p>}
          </section>
        )}

        {tab === "pvp" && <PvpPanel miId={miId} clanId={clan?.id ?? null} clanMiembros={panel.miembros ?? []} />}

        {tab === "historial" && clan && (
          <ol className={styles.historial}>
            {panel.historial?.map((h, i) => <li key={i}><time>{new Date(h.at).toLocaleString("es-CO")}</time> {HISTORIA[h.tipo] ?? h.tipo}{h.tipo === "estructura_mejorada" ? `: ${ESTRUCTURA[String(h.datos.estructura)] ?? ""} nivel ${String(h.datos.nivel)}` : ""}</li>)}
          </ol>
        )}

        {tab === "buscar" && (
          <section>
            <form className={styles.row} onSubmit={(e) => { e.preventDefault(); void buscar(); }}>
              <input className={styles.search} value={busqueda} maxLength={40} placeholder="Nombre o etiqueta" onChange={(e) => setBusqueda(e.target.value)} aria-label="Buscar clan" />
              <button type="submit" className={styles.btn}>Buscar</button>
            </form>
            <ul className={styles.resultados}>
              {resultados.map((c) => (
                <li key={c.id} className={styles.card}>
                  <h3><Escudo color={c.color} etiqueta={c.etiqueta} /> {c.nombre} [{c.etiqueta}]</h3>
                  <p>{c.descripcion}</p>
                  <p className={styles.meta}>{ETAPAS[c.etapa - 1]} · {c.honor_total} honor · {c.miembros} integrantes · {c.victorias} victorias</p>
                  {!clan && <button type="button" className={styles.btnSmall} onClick={() => act({ accion: "solicitar", clan: c.id }, "Solicitud enviada.")}>Pedir ingreso</button>}
                </li>
              ))}
            </ul>
          </section>
        )}

        {tab === "clasificacion" && (
          <section className={styles.grid2}>
            <div className={styles.card}><h2>Clanes por honor</h2><ol className={styles.ranking}>{ranking?.clanes.map((c, i) => <li key={i}><span><Escudo color={c.color} etiqueta={c.etiqueta} /> {c.nombre}</span><b>{c.honor}</b></li>)}</ol></div>
            <div className={styles.card}><h2>PvP</h2><ol className={styles.ranking}>{ranking?.pvp.map((j, i) => <li key={i}><span>{j.nombre} · {j.victorias}/{j.partidas}</span><b>{j.rating}</b></li>)}</ol></div>
          </section>
        )}
      </div>
    </main>
  );
}

function GuerraCard({ g, clanId, puede, act, reload }: { g: Guerra; clanId: string; puede: boolean; act: (b: Record<string, unknown>, ok?: string) => Promise<unknown>; reload: () => void }) {
  const left = useCountdown(g.estado === "activa" ? g.termina_at : g.estado === "desafio" ? g.desafio_vence_at : null);
  const gane = g.ganador === clanId;
  return (
    <article className={styles.card} data-estado={g.estado}>
      <h3><Escudo color={g.rival.color} etiqueta={g.rival.etiqueta} /> {g.soy_atacante ? "Contra" : "Desafiados por"} {g.rival.nombre}</h3>
      <p className={styles.marcador}><span>Nosotros <b>{g.puntos_mios}</b></span><span><b>{g.puntos_rival}</b> Ellos</span></p>
      {g.estado === "activa" && <p className={styles.meta}>Termina en {left} (hora del servidor)</p>}
      {g.estado === "desafio" && <p className={styles.meta}>{g.soy_atacante ? "Esperando respuesta" : "Pendiente de aceptar"} · vence en {left}</p>}
      {g.estado === "cerrada" && <p className={styles.meta}>{g.ganador === null ? "Empate" : gane ? "Victoria" : "Derrota"} · resultado definitivo</p>}
      {(g.estado === "rechazada" || g.estado === "expirada") && <p className={styles.meta}>{g.estado === "rechazada" ? "Rechazada" : "Expiró"}</p>}
      {g.estado === "desafio" && !g.soy_atacante && puede && (
        <div className={styles.row}>
          <button type="button" className={styles.btnGold} onClick={() => act({ accion: "desafio", guerra: g.id, aceptar: true }, "¡Guerra aceptada! Dura 12 horas.")}>Aceptar (12 h)</button>
          <button type="button" className={styles.btnSmall} onClick={() => act({ accion: "desafio", guerra: g.id, aceptar: false })}>Rechazar</button>
        </div>
      )}
      {g.estado === "activa" && <PreguntaPanel contexto="guerra" guerra={g.id} onDone={reload} />}
      {g.aportes?.length ? (
        <ol className={styles.ranking}>{g.aportes.map((a, i) => <li key={i}><span>{a.nombre} · {a.aciertos}/{a.respuestas}</span><b>{a.puntos}</b></li>)}</ol>
      ) : null}
    </article>
  );
}

function MapaFortalezas({ fortalezas, propio }: { fortalezas: Panel["fortalezas"]; propio: string | null }) {
  // Mapa del mundo (136 × 104 casillas de 32 px) con las fortalezas visibles para el jugador.
  const W_PX = 136 * 32;
  const H_PX = 104 * 32;
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    // El mismo minimapa del juego, generado con la semilla del mundo.
    void Promise.all([import("@/lib/game/world/map"), import("@/lib/game/world/art")]).then(([m, a]) => {
      const mini = a.bakeMinimap(m.buildWorld());
      const c = ref.current;
      if (!c) return;
      c.width = mini.width;
      c.height = mini.height;
      c.getContext("2d")!.drawImage(mini, 0, 0);
    });
  }, []);
  return (
    <div className={styles.mapa} role="img" aria-label="Fortalezas que conoces en el mapa">
      <canvas ref={ref} className={styles.mapaFondo} aria-hidden="true" />
      {fortalezas.map((f) => (
        <span key={f.id} className={styles.pin} data-propio={f.id === propio || undefined} style={{ left: `${(f.x / W_PX) * 100}%`, top: `${(f.y / H_PX) * 100}%`, background: f.color }} title={`${f.nombre} · ${ETAPAS[f.etapa - 1]}`}>
          {f.etiqueta.slice(0, 3)}
        </span>
      ))}
    </div>
  );
}
