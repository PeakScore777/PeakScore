"use client";

import { territoriosDe } from "@/lib/game/clanes/mundo/territorio";
import type { PiezaColocada } from "@/lib/game/clanes/constructor/colocar";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase/browser";
import styles from "@/components/game/clanes/clanes.module.css";
import EjercitoPantalla from "@/components/game/clanes/EjercitoPantalla";
import MundoClanes from "@/components/game/clanes/MundoClanes";
import { ETAPAS } from "@/components/game/clanes/fortaleza";
import ConstructorReino from "@/components/game/clanes/ConstructorReino";
import { ESTRUCTURA, sumaNiveles } from "@/components/game/clanes/estructuras-historicas";
import { TIPO_POR_ID } from "@/lib/game/clanes/mundo/edificios";
import { Avisos, Icono, MonedaImg, useAvisos, type NombreIcono } from "@/components/game/clanes/ui";
import { ZONAS } from "@/lib/game/clanes/mundo/zonas";
import type { Lote } from "@/lib/game/clanes/mundo/territorio";
import type { GrupoPatrulla } from "@/lib/game/clanes/patrullas";
import { plazaDeClan } from "@/lib/game/clanes/mundo/plazas";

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
  fortalezas: { id: string; nombre: string; etiqueta: string; color: string; nivel: number; etapa: number; honor_total: number; x: number; y: number; region: string; niveles?: Record<string, number> | null }[];
  terrenos?: Record<string, number[]>;
  terrenosActivos?: boolean;
  edificios?: Record<string, { id: string; tipo: string; x: number; y: number }[]>;
  edificiosActivos?: boolean;
  bosquesDespejados?: string[];
  despejeActivo?: boolean;
  modoAdminPruebas?: boolean;
};
type EstadoEjercitoMapa = {
  tropas?: { unidad: string; destino: string; entrenando: boolean; cantidad: number; nivel: number }[];
};
type Pregunta = { asignacion: string; enunciado: string; pasaje: string | null; pasajeTitulo: string | null; opciones: string[]; materia: string; dificultad: number };

const TABS = ["mapa", "clan", "construir", "honor", "ejercito", "exploracion", "guerras", "historial", "buscar"] as const;
const TAB_LABEL: Record<(typeof TABS)[number], string> = { mapa: "Mapa", clan: "Mi clan", construir: "Construir", honor: "Honor", ejercito: "Ejército", exploracion: "Explorar", guerras: "Guerras", historial: "Historial", buscar: "Buscar" };
const TAB_ICONO: Record<(typeof TABS)[number], NombreIcono> = { mapa: "mapa", clan: "clan", construir: "fortaleza", honor: "honor", ejercito: "ejercito", exploracion: "exploracion", guerras: "guerras", historial: "historial", buscar: "buscar" };
const ROL: Record<Rol, string> = { lider: "Líder", colider: "Colíder", oficial: "Oficial", miembro: "Miembro" };
const REGION: Record<string, string> = Object.fromEntries(ZONAS.map((z) => [z.id, z.nombre]));
const EMBLEMAS = ["sol", "jaguar", "condor", "serpiente", "luna", "montana", "rana", "colibri", "mascara", "espiral"];
const ESTANDARTES = ["franjas", "cruz", "diagonal", "partido", "chevron", "liso"];
const HISTORIA: Record<string, string> = { clan_creado: "Se fundó el clan", miembro_entro: "Entró un integrante", miembro_salio: "Un integrante se fue", miembro_expulsado: "Un integrante fue expulsado", rol_cambiado: "Cambió un rango", liderazgo_transferido: "Se transfirió el liderazgo", estructura_mejorada: "Se mejoró una estructura", guerra_declarada: "Declaramos la guerra", guerra_recibida: "Nos declararon la guerra", guerra_iniciada: "Empezó la guerra (12 h)", guerra_cerrada: "Terminó una guerra", clan_editado: "Se cambió el estandarte", clan_disuelto: "El clan se disolvió", bosque_despejado: "Se despejó la vegetación del territorio" };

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

export default function ClanesApp() {
  const [panel, setPanel] = useState<Panel | null>(null);
  const [tab, setTab] = useState<(typeof TABS)[number]>("mapa");
  const { avisos, avisar, cerrar: cerrarAviso } = useAvisos();
  const setMsg = (m: { tone: "ok" | "error"; text: string } | null) => { if (m) avisar(m.tone, m.text); };
  const [coins, setCoins] = useState<number | null>(null);
  const [patrullasMapa, setPatrullasMapa] = useState<GrupoPatrulla[]>([]);
  const [piezasMapa, setPiezasMapa] = useState<PiezaColocada[]>([]);
  const [foco, setFoco] = useState<{ x: number; y: number; z: number; k: number } | null>(null);
  const [explorando, setExplorando] = useState<string | null>(null);
  const [miId, setMiId] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [resultados, setResultados] = useState<(Descubierto & { descripcion: string; victorias: number })[]>([]);
  const [form, setForm] = useState({ nombre: "", etiqueta: "", region: "pradera", emblema: "sol", estandarte: "franjas", color: "#b3262e", descripcion: "" });
  const [error, setError] = useState<string | null>(null);
  const [arriba, setArriba] = useState(78);
  const principal = useRef<HTMLElement>(null);
  const enMapa = tab === "mapa";
  const enConstructor = tab === "construir" && Boolean(panel?.clan);
  const paginaCompleta = enMapa || enConstructor;
  // Debe ejecutarse en todos los renders, incluso mientras panel está cargando o hay un error.
  const nivelesPropias = useMemo(
    () => panel?.estructuras ? Object.fromEntries(Object.entries(panel.estructuras).map(([k, v]) => [k, v.nivel])) : null,
    [panel],
  );

  // Mapa y constructor ocupan todo el alto disponible bajo la barra global; no dejan scroll ni márgenes vacíos.
  useLayoutEffect(() => {
    if (!paginaCompleta) return;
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
  }, [paginaCompleta, panel]);

  const load = useCallback(async () => {
    const [r, ejercito] = await Promise.all([
      api<Panel>("/api/el-dorado/clanes"),
      api<EstadoEjercitoMapa>("/api/el-dorado/clanes/ejercito"),
    ]);
    if (!r.ok) return setError(r.data.error ?? "No se pudieron cargar los clanes.");
    setError(null);
    setPanel(r.data);
    setPatrullasMapa(ejercito.ok
      ? (ejercito.data.tropas ?? [])
          .filter((g) => g.destino === "patrulla" && !g.entrenando && g.cantidad > 0)
          .map((g) => ({ unidad: g.unidad, cantidad: g.cantidad, nivel: g.nivel }))
      : []);
  }, []);
  useEffect(() => {
    const t = window.setTimeout(() => void load(), 0);
    void supabase.auth.getUser().then(({ data }) => setMiId(data.user?.id ?? null));
    void fetch("/api/juego/saldo", { cache: "no-store" }).then((r) => r.json()).then((d: { saldo: number | null }) => setCoins(d.saldo)).catch(() => {});
    return () => window.clearTimeout(t);
  }, [load]);

  /** `local` aplica el resultado al panel en memoria (sin recargarlo todo); si falla o no se da, se vuelve a leer del servidor. */
  const act = async (body: Record<string, unknown>, ok?: string, local?: (p: Panel, data: Record<string, unknown>) => Panel) => {
    const r = await api<Record<string, unknown>>("/api/el-dorado/clanes", body);
    if (r.ok) { if (ok) avisar("ok", ok); } else avisar("error", r.data.error ?? "No se pudo.");
    if (r.ok && local) setPanel((p) => (p ? local(p, r.data) : p));
    else await load();
    return r;
  };
  const buscar = async () => {
    const r = await api<{ clanes: typeof resultados }>(`/api/el-dorado/clanes/buscar?q=${encodeURIComponent(busqueda)}`);
    if (r.ok) setResultados(r.data.clanes);
  };
  const openTab = (t: (typeof TABS)[number]) => {
    setTab(t);
    if (t === "buscar") void buscar();
  };

  // Piezas del constructor para el mapa (murallas, torres...) y para que las patrullas respeten su huella. Sincroniza cada 8 s.
  const hayClan = Boolean(panel?.clan);
  useEffect(() => {
    if (!hayClan || (tab !== "mapa" && tab !== "exploracion")) return;
    let vivo = true;
    const leer = async () => {
      try {
        const r = await fetch("/api/el-dorado/clanes/piezas", { cache: "no-store" });
        const j = (await r.json()) as { activo?: boolean; piezas?: PiezaColocada[] };
        if (vivo && j.activo && Array.isArray(j.piezas)) setPiezasMapa(j.piezas);
      } catch { /* sin red: se conserva lo último */ }
    };
    void leer();
    const id = window.setInterval(leer, 8000);
    return () => { vivo = false; window.clearInterval(id); };
  }, [hayClan, tab]);
  if (error) return <main className={styles.page}><div className={styles.board}><h1 className={styles.title}>Clanes</h1><p className={styles.error}>{error}</p><Link className={styles.btn} href="/aprender/el-dorado">Volver a El Dorado</Link></div></main>;
  if (!panel) return <main className={styles.page}><div className={styles.board}><p>Cargando clanes…</p></div></main>;

  const clan = panel.clan;
  const rol = panel.yo?.rol;
  const puede = (accion: "mejorar" | "guerra" | "invitar" | "gestionar") => rol && (accion === "invitar" ? rol !== "miembro" : rol === "lider" || rol === "colider");
  const mapaProps = {
    piezas: piezasMapa,
    onAbrirConstructor: () => openTab("construir"),
    fortalezas: panel.fortalezas, propio: clan?.id ?? null, regiones: panel.regiones, exploradas: panel.exploradas,
    puedeAtacar: Boolean(clan && puede("guerra")),
    guerraViva: Boolean(panel.guerras?.some((g) => g.estado === "activa" || g.estado === "desafio")),
    terrenos: panel.terrenos ?? {}, terrenosActivos: Boolean(panel.terrenosActivos), puedeComprar: Boolean(clan && puede("mejorar")), coins,
    edificios: panel.edificios ?? {}, edificiosActivos: Boolean(panel.edificiosActivos), bosquesDespejados: panel.bosquesDespejados ?? [], despejeActivo: Boolean(panel.despejeActivo), patrullas: patrullasMapa, honor: clan ? (clan as unknown as { honor_disponible?: number }).honor_disponible ?? null : null,
    onConstruir: async (tipo: string, nombre: string, x: number, y: number) => (await act({ accion: "construir", tipo, x, y }, `${nombre} construido.`, (p, d) => {
      const e = (d as { edificio?: { id: string; tipo: string; x: number; y: number; honor_disponible?: number } }).edificio;
      if (!e || !p.clan) return p;
      const id = p.clan.id;
      return { ...p, clan: { ...p.clan, ...(e.honor_disponible != null ? { honor_disponible: e.honor_disponible } : {}) }, edificios: { ...(p.edificios ?? {}), [id]: [...((p.edificios ?? {})[id] ?? []).filter((x) => x.id !== e.id), { id: e.id, tipo: e.tipo, x: e.x, y: e.y }] } };
    })).ok,
    onMover: async (id: string, x: number, y: number) =>
      (await act({ accion: "mover", id, x, y }, "Edificio movido.", (p) => (p.clan ? { ...p, edificios: { ...(p.edificios ?? {}), [p.clan.id]: ((p.edificios ?? {})[p.clan.id] ?? []).map((q) => (q.id === id ? { ...q, x, y } : q)) } } : p))).ok,
    onDemoler: async (id: string) => {
      await act({ accion: "demoler", id }, "Edificio demolido.", (p) => (p.clan ? { ...p, edificios: { ...(p.edificios ?? {}), [p.clan.id]: ((p.edificios ?? {})[p.clan.id] ?? []).filter((x) => x.id !== id) } } : p));
    },
    onDespejar: async () => (await act({ accion: "despejar" }, "Vegetación despejada. Ya puedes aprovechar el espacio del territorio base.", (p) => p.clan ? { ...p, bosquesDespejados: [...new Set([...(p.bosquesDespejados ?? []), p.clan.id])] } : p)).ok,
    sumaPropia: panel.estructuras ? sumaNiveles(panel.estructuras) : null,
    nivelesPropias,
    onComprar: async (l: Lote) => {
      const r = await act({ accion: "comprar", lote: l.id }, `Terreno comprado: ${l.area.toLocaleString("es-CO")} m²${l.tipo === "bosque" ? ". Los árboles desaparecieron." : "."}`, (p) => (p.clan ? { ...p, terrenos: { ...(p.terrenos ?? {}), [p.clan.id]: [...new Set([...((p.terrenos ?? {})[p.clan.id] ?? []), l.id])] } } : p));
      if (r.ok) void fetch("/api/juego/saldo", { cache: "no-store" }).then((x) => x.json()).then((d: { saldo: number | null }) => setCoins(d.saldo)).catch(() => {});
    },
    onExplorar: async (r: string) => {
      const res = await act({ accion: "explorar", region: r });
      if (!res.ok) return;
      const n = (res.data as { descubiertos?: unknown[] }).descubiertos?.length ?? 0;
      avisar("ok", n ? `Descubriste ${n} fortaleza${n > 1 ? "s" : ""} en ${REGION[r] ?? r}` : `Exploraste ${REGION[r] ?? r}`, n ? undefined : "No hay fortalezas nuevas por ahora.");
    },
    onAtacar: (f: { id: string; nombre: string }) => { if (confirm(`¿Declarar la guerra a ${f.nombre}? Si aceptan, durará exactamente 12 horas.`)) void act({ accion: "declarar", clan: f.id }, "Desafío enviado. Si lo aceptan, empieza la guerra de 12 horas."); },
    onFundar: () => setTab("clan"),
  };

  return (
    <main ref={principal}
      className={enMapa ? `${styles.page} ${styles.pageMap}` : enConstructor ? `${styles.page} ${styles.pageConstructor}` : styles.page}
      style={paginaCompleta ? { height: `calc(100dvh - ${arriba}px)` } : undefined}>
      <div className={enMapa ? styles.boardMap : enConstructor ? styles.boardConstructor : styles.board}>
        <header className={enMapa ? styles.mapHead : enConstructor ? styles.constructorHead : styles.head}>
          <Link href="/aprender/el-dorado" className={styles.back}>El Dorado</Link>
          <h1 className={styles.title}>{enMapa ? "Clanes" : TAB_LABEL[tab]}</h1>
          {clan && <span className={styles.clanTag}><Escudo color={clan.color} etiqueta={clan.etiqueta} /><span>{clan.nombre}</span><em>{ROL[rol!]}</em></span>}
          {coins != null && <span className={styles.saldo} title="Tu saldo"><MonedaImg size={20} />{coins.toLocaleString("es-CO")}</span>}
        </header>
        <nav className={styles.dock} aria-label="Secciones de clanes">
          {TABS.filter((t) => clan || ["mapa", "clan", "buscar", "exploracion"].includes(t)).map((t) => (
            <button key={t} type="button" className={styles.dockBtn} data-t={t} aria-current={tab === t ? "page" : undefined} onClick={() => openTab(t)}>
              <span className={styles.dockIco}><Icono n={TAB_ICONO[t]} size={24} /></span><span className={styles.dockTxt}>{TAB_LABEL[t]}</span>
            </button>
          ))}
        </nav>
        <Avisos avisos={avisos} cerrar={cerrarAviso} />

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
              <button className={styles.btnGold} type="submit">Fundar clan · 250 <MonedaImg size={16} /></button>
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

        {tab === "construir" && clan && (() => {
          const f = panel.fortalezas.find((q) => q.id === clan.id);
          if (!f) return <p className={styles.error}>No se encontró la plaza de tu clan.</p>;
          const plaza = plazaDeClan(f.id, f.region, f.x, f.y);
          const viejos = (panel.edificios?.[clan.id] ?? []).flatMap((q) => { const t = TIPO_POR_ID.get(q.tipo); return t ? [{ x: q.x, y: q.y, w: t.w, h: t.h }] : []; });
          return <ConstructorReino modoAdmin={Boolean(panel.modoAdminPruebas)} plaza={plaza} nivel={Math.max(1, clan.nivel)} lotes={panel.terrenos?.[clan.id] ?? []} edificiosViejos={viejos}
            territorios={territoriosDe(panel.fortalezas.map((q) => { const pz = plazaDeClan(q.id, q.region, q.x, q.y); return { id: q.id, color: q.color, px: pz.x, py: pz.y, nivel: q.nivel }; }), panel.terrenos ?? {}, panel.bosquesDespejados ?? [])}
            honorInicial={(clan as unknown as { honor_disponible?: number }).honor_disponible ?? 0} colorClan={clan.color} avisar={avisar} />;
        })()}

        {tab === "honor" && clan && (
          <section className={styles.grid2}>
            <div className={styles.card}><h2>Ganar honor</h2><PreguntaPanel contexto="honor" onDone={load} /></div>
            <div className={styles.card}>
              <h2>Aportes</h2>
              <ol className={styles.ranking}>{panel.miembros?.map((m) => <li key={m.user_id}><span>{m.nombre}</span><b>{m.honor}</b></li>)}</ol>
            </div>
          </section>
        )}

        {/* El mapa principal no se desmonta al cambiar de pestaña: conserva motor, chunks, workers, cámara y zoom. */}
        <div className={styles.mapaPersistente} hidden={tab !== "mapa"}>
          <MundoClanes {...mapaProps} activo={tab === "mapa"} />
        </div>

        {tab === "ejercito" && clan && <EjercitoPantalla puede={Boolean(puede("mejorar"))} coins={coins} onCoins={setCoins} avisar={avisar} onMapaTropas={setPatrullasMapa} />}

        {tab === "exploracion" && (
          <section className={styles.explora}>
            <div className={styles.exploraLista}>
              <h2 className={styles.seccion}>Regiones</h2>
              <ul className={styles.regiones}>
                {panel.regiones.map((r) => {
                  const hecha = panel.exploradas.includes(r);
                  const zn = ZONAS.find((q) => q.id === r);
                  return (
                    <li key={r} data-explorada={hecha || undefined}>
                      <span className={styles.regionNombre}><i aria-hidden="true" />{REGION[r] ?? r}</span>
                      <button type="button" className={styles.btnSmall} disabled={explorando === r} onClick={async () => {
                        if (zn) setFoco({ x: zn.x, y: zn.y, z: Math.min(0.9, 520 / zn.r / 2.2), k: Date.now() });
                        setExplorando(r);
                        const res = await act({ accion: "explorar", region: r });
                        setExplorando(null);
                        if (!res.ok) return;
                        const n = (res.data as { descubiertos?: unknown[] }).descubiertos?.length ?? 0;
                        avisar("ok", n ? `Descubriste ${n} fortaleza${n > 1 ? "s" : ""} en ${REGION[r] ?? r}` : `Exploraste ${REGION[r] ?? r}`, n ? undefined : "No hay fortalezas nuevas por ahora.");
                      }}>{explorando === r ? "Explorando" : hecha ? "Volver a ver" : "Explorar"}</button>
                    </li>
                  );
                })}
              </ul>
              {clan && (
                <>
                  <h2 className={styles.seccion}>Clanes descubiertos</h2>
                  {panel.descubiertos?.length ? panel.descubiertos.map((d) => {
                    const f = panel.fortalezas.find((q) => q.id === d.id);
                    return (
                      <div key={d.id} className={styles.invite}>
                        <button type="button" className={styles.linkClan} onClick={() => { if (f) { const q = plazaDeClan(f.id, f.region, f.x, f.y); setFoco({ x: q.x, y: q.y, z: 1.7, k: Date.now() }); } }}>
                          <Escudo color={d.color} etiqueta={d.etiqueta} /><span><b>{d.nombre}</b><small>{ETAPAS[d.etapa - 1]} · {d.honor_total} honor · {d.miembros} integrantes</small></span>
                        </button>
                        {puede("guerra") && <button type="button" className={styles.btnDanger} onClick={() => { if (confirm(`¿Declarar la guerra a ${d.nombre}? Si aceptan, durará exactamente 12 horas.`)) void act({ accion: "declarar", clan: d.id }, "Desafío enviado. Si lo aceptan, empieza la guerra de 12 horas."); }}>Guerra</button>}
                      </div>
                    );
                  }) : <p className={styles.vacio}>Aún no has descubierto otros clanes. Explora una región para encontrarlos.</p>}
                </>
              )}
            </div>
            <div className={styles.mapaEmbebido}>
              <MundoClanes {...mapaProps} foco={foco} />
            </div>
          </section>
        )}

        {tab === "guerras" && clan && (
          <section className={styles.guerras}>
            {panel.guerras?.length ? panel.guerras.map((g) => <GuerraCard key={g.id} g={g} clanId={clan.id} puede={Boolean(puede("guerra"))} act={act} reload={load} />) : <p className={styles.card}>Sin guerras todavía. Descubre un clan en Exploración para desafiarlo.</p>}
          </section>
        )}

        {tab === "historial" && clan && (
          <ol className={styles.historial}>
            {panel.historial?.map((h, i) => <li key={i}><time>{new Date(h.at).toLocaleString("es-CO")}</time> {HISTORIA[h.tipo] ?? h.tipo}{h.tipo === "estructura_mejorada" ? `: ${ESTRUCTURA[String(h.datos.estructura)] ?? ""} nivel ${String(h.datos.nivel)}` : ""}</li>)}
          </ol>
        )}

        {tab === "buscar" && (
          <section>
            <form className={styles.buscador} onSubmit={(e) => { e.preventDefault(); void buscar(); }}>
              <Icono n="buscar" size={22} />
              <input className={styles.buscadorInput} value={busqueda} maxLength={40} placeholder="Nombre o etiqueta del clan" onChange={(e) => setBusqueda(e.target.value)} aria-label="Buscar clan" />
              <button type="submit" className={styles.btnGold}>Buscar</button>
            </form>
            <ul className={styles.clanes}>
              {resultados.map((c) => (
                <li key={c.id} className={styles.clanCarta} style={{ ["--c" as string]: c.color }}>
                  <div className={styles.clanBanda}>
                    <span className={styles.clanEscudo}><Escudo color={c.color} etiqueta={c.etiqueta} /></span>
                    <span className={styles.clanNivel}>{c.nivel ?? Math.max(1, c.etapa)}<small>nivel</small></span>
                  </div>
                  <div className={styles.clanCuerpo}>
                    <h3>{c.nombre}</h3>
                    <p className={styles.clanTagTxt}>#{c.etiqueta} · {ETAPAS[c.etapa - 1]}</p>
                    <p className={styles.clanDesc}>{c.descripcion || "Un clan sin descripción todavía."}</p>
                    <ul className={styles.clanDatos}>
                      <li><Icono n="honor" size={16} /><b>{c.honor_total.toLocaleString("es-CO")}</b><span>honor</span></li>
                      <li><Icono n="clan" size={16} /><b>{c.miembros}/50</b><span>integrantes</span></li>
                      <li><Icono n="guerras" size={16} /><b>{c.victorias}</b><span>victorias</span></li>
                    </ul>
                    {!clan && <button type="button" className={styles.btnMejorar} onClick={() => act({ accion: "solicitar", clan: c.id }, "Solicitud enviada.")}>Pedir ingreso</button>}
                  </div>
                </li>
              ))}
            </ul>
            {!resultados.length && <p className={styles.vacio}>Escribe un nombre o una etiqueta y toca Buscar.</p>}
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
