"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { loadCatalog } from "@/lib/avatar/lpc-renderer";
import { sanitizeAvatarConfig, type AvatarConfig, type LpcCatalog } from "@/lib/avatar/lpc-catalog";
import { prepareActor, type ActorSprites } from "@/lib/game/sprites";
import { LobbyMotor } from "@/lib/game/duelos/lobby-motor";
import { PORTALES, padXY, type Portal } from "@/lib/game/duelos/lobby-mapa";
import { MODOS, rangoDe, type Rango, type Liga } from "@/lib/game/duelos/rangos";
import { CHAT_MAX, crearLimitador, moderar, esOfensivo, limpiarMensaje } from "@/lib/game/duelos/chat";
import { conectarLobby, type EstadoRed, type JugadorLobby } from "@/lib/game/online/lobby-red";
import type { EstadoPortal } from "@/lib/game/duelos/lobby-arte";
import { cabezaDe } from "@/lib/game/duelos/cabeza";
import { NIVELES, NIVELES_PVP, nivelPvp, puntosPvp, estadoPremioPvp, TEMA_PASE_PVP, type NivelPvp } from "@/lib/game/duelos/pase-pvp";
import { Ico, EscudoRango } from "./iconos";
import Partida, { type PvpEstado } from "./Partida";
import Cabeza from "./Cabeza";
import { MonedaImg } from "@/components/game/clanes/ui";
import AvatarCanvas from "@/components/avatar/AvatarCanvas";
import styles from "./duelos.module.css";

type Miembro = { key: string; nombre: string; lider: boolean; yo: boolean };
type HistorialFila = { modo: number; resultado: "victoria" | "derrota" | "empate"; mis_puntos: number; puntos_propios?: number; puntos_rival?: number; fecha: string | null; motivo: string | null };
type Info = {
  yo: { id: string; key: string; nombre: string; rating: number; partidas: number; victorias: number; derrotas: number; empates: number; aciertos?: number; rango: Rango };
  colas: Record<string, number>;
  ranking: { puesto: number; nombre: string; rating: number; victorias: number; derrotas: number; rango: string; yo: boolean }[];
  historial: HistorialFila[];
  grupo: null | { id: string; modo: number; soy_lider: boolean; lider_key: string; miembros: Miembro[] };
};
type PerfilAjeno = { key?: string; nombre: string; rating: number; rango: Rango; partidas: number; victorias: number; derrotas: number; empates: number; aciertos?: number; historial?: HistorialFila[] };
type Msg = { id: number; de: string; texto: string; canal: "global" | "grupo"; yo?: boolean; sistema?: boolean };
type Invitacion = { de: string; deNombre: string; token: string; modo: number; vence: number };
type Aviso = { id: number; tono: "ok" | "error" | "info"; texto: string };
type Modal = "stats" | "invitar" | "ranked" | "perfil" | "pase";
type PestanaRanked = "jugar" | "ranking" | "recompensas" | "misiones" | "historial";
type PestanaPase = "recompensas" | "misiones";

async function api<T>(url: string, body?: Record<string, unknown>): Promise<{ ok: boolean; status: number; data: T & { error?: string } }> {
  try {
    const res = await fetch(url, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : { cache: "no-store" });
    const data = (await res.json().catch(() => ({}))) as T & { error?: string };
    return { ok: res.ok, status: res.status, data };
  } catch {
    return { ok: false, status: 0, data: { error: "Sin conexión con el servidor." } as T & { error?: string } };
  }
}

const LIGA_ORDEN: Liga[] = ["Bronce", "Plata", "Oro", "Platino", "Diamante"];
const PALETA_NOMBRES =["#ff7b7b", "#5db4ff", "#62e276", "#c995ff", "#ffb95a", "#ff86dc", "#58e6d6", "#e8e866"];
const colorNombre = (n: string) => { let h = 0; for (const c of n) h = (h * 31 + c.charCodeAt(0)) >>> 0; return PALETA_NOMBRES[h % PALETA_NOMBRES.length]; };

/** Arte de una recompensa del pase: la moneda de PeakScore o tu personaje con la pieza puesta. */
function PremioArte({ nivel, catalogo, base }: { nivel: NivelPvp; catalogo: LpcCatalog | null; base: AvatarConfig | null }) {
  if (nivel.kind === "coins") return <span className={styles.premioArte}><MonedaImg size={40} /></span>;
  const piece = nivel.pieza?.piece;
  if (!catalogo || !base || !piece || !catalogo.items[piece.id]) return <span className={styles.premioArte} />;
  const item = catalogo.items[piece.id];
  const bodyType = item.b.includes(base.bodyType) ? base.bodyType : item.b.includes("male") ? "male" : item.b[0];
  const cfg = sanitizeAvatarConfig(catalogo, { ...base, bodyType, pieces: { ...base.pieces, [item.t]: piece } });
  const cabeza = /^(hat_|facial_|face_|head_|neck_)/.test(piece.id);
  return <span className={styles.premioArte} data-zoom={cabeza || undefined}>{cfg && <AvatarCanvas catalog={catalogo} config={cfg} animation="idle" direction={2} scale={1} paused label={`${nivel.pieza?.name}, puesto`} />}</span>;
}

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.max(0, s) % 60).padStart(2, "0")}`;

/** Fila de historial: el marcador real (puntos_propios - puntos_rival) cuando el servidor lo manda, con fondo verde/rojo/gris según el resultado. */
function FilaHistorial({ h }: { h: HistorialFila }) {
  const marcador = h.puntos_propios !== undefined && h.puntos_rival !== undefined ? `${h.puntos_propios} - ${h.puntos_rival}` : null;
  return (
    <li data-r={h.resultado}>
      <span>{h.modo}v{h.modo}</span>
      <b>{marcador ?? (h.resultado === "victoria" ? "Victoria" : h.resultado === "derrota" ? "Derrota" : "Empate")}</b>
      <small>{h.motivo === "abandono" ? "Abandono" : `${h.mis_puntos} pts`}</small>
      <small>{h.fecha ? new Date(h.fecha).toLocaleDateString("es-CO", { day: "numeric", month: "short" }) : ""}</small>
    </li>
  );
}

export default function DuelosApp() {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const pagina = useRef<HTMLElement>(null);
  const motor = useRef<LobbyMotor | null>(null);
  const red = useRef<ReturnType<typeof conectarLobby> | null>(null);
  const catalogo = useRef<LpcCatalog | null>(null);
  const cacheSprites = useRef(new Map<string, Promise<ActorSprites | null>>());
  const infoRef = useRef<Info | null>(null);
  const jugadoresRef = useRef(new Map<string, JugadorLobby>());
  const limitador = useRef(crearLimitador());
  const descartada = useRef<string | null>(null);
  const previoGrupo = useRef<{ modo: number; lider: boolean; liderKey: string; miembros: string[] } | null>(null);
  const idMsg = useRef(0);
  const reloj = useRef(0);
  const ultimaPartida = useRef<string | null>(null);

  const [arriba, setArriba] = useState(78);
  const [info, setInfo] = useState<Info | null>(null);
  const [error, setError] = useState<{ texto: string; login?: boolean } | null>(null);
  const [pvp, setPvp] = useState<PvpEstado | null>(null);
  const [estadoRed, setEstadoRed] = useState<EstadoRed>({ estado: "conectando" });
  const [lobbyConectado, setLobbyConectado] = useState(false);
  const [jugadores, setJugadores] = useState<JugadorLobby[]>([]);
  const [panel, setPanel] = useState<Modal | null>(null);
  const [pestanaPase, setPestanaPase] = useState<PestanaPase>("recompensas");
  const [miPad, setMiPad] = useState<{ modo: number; lado: 0 | 1 } | null>(null);
  const [miSprites, setMiSprites] = useState<ActorSprites | null>(null);
  const [spritesRem, setSpritesRem] = useState<Record<string, ActorSprites>>({});
  const arranque = useRef(0);
  const filaPase = useRef<HTMLOListElement>(null);
  const [lista, setLista] = useState(false);
  const [busqueda, setBusqueda] = useState("");
  const buscarRef = useRef<(modo: number) => Promise<void>>(async () => {});
  const portalRef = useRef<(modo: number) => void>(() => {});
  const [modoSel, setModoSel] = useState(1);
  const [modoOptimista, setModoOptimista] = useState<number | null>(null);
  const [cerca, setCerca] = useState<Portal | null>(null);
  const [chat, setChat] = useState<Msg[]>([]);
  const [canalChat, setCanalChat] = useState<"global" | "grupo">("global");
  const [textoChat, setTextoChat] = useState("");
  const [chatAbierto, setChatAbierto] = useState(true);
  const [invs, setInvs] = useState<Invitacion[]>([]);
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  const [perfil, setPerfil] = useState<PerfilAjeno | null>(null);
  const [pestanaRanked, setPestanaRanked] = useState<PestanaRanked>("jugar");
  const [saldo, setSaldo] = useState<number | null>(null);
  const [paseReclamados, setPaseReclamados] = useState<number[]>([]);
  const [reclamandoPase, setReclamandoPase] = useState<number | null>(null);
  const [vista, setVista] = useState<null | "transicion" | "juego">(null);
  const [ahora, setAhora] = useState(() => Date.now());
  const [ratingAntes, setRatingAntes] = useState<number | null>(null);
  const aceptarRef = useRef<(i: Invitacion, silencioso?: boolean) => Promise<void>>(async () => {});
  const [enviando, setEnviando] = useState(false);
  const [tocar, setTocar] = useState(false);
  const [listoMotor, setListoMotor] = useState(false);
  const [segundosCola, setSegundosCola] = useState(0);
  const [railAbierto, setRailAbierto] = useState(true);
  const [catUi, setCatUi] = useState<LpcCatalog | null>(null);
  const [miAvatar, setMiAvatar] = useState<AvatarConfig | null>(null);

  const avisar = useCallback((tono: Aviso["tono"], texto: string) => {
    const id = ++idMsg.current;
    setAvisos((l) => [...l.slice(-3), { id, tono, texto }]);
    window.setTimeout(() => setAvisos((l) => l.filter((a) => a.id !== id)), 4200);
  }, []);

  // ------------------------------------------------------------ medir bajo la barra global
  useLayoutEffect(() => {
    const medir = () => { const r = pagina.current; if (r) setArriba(Math.max(0, Math.round(r.getBoundingClientRect().top + window.scrollY))); };
    medir();
    window.addEventListener("resize", medir);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.scrollTo(0, 0);
    return () => { window.removeEventListener("resize", medir); document.body.style.overflow = prev; };
  }, []);
  useEffect(() => { const t = window.setTimeout(() => { setTocar(window.matchMedia("(pointer: coarse)").matches); if (window.innerWidth <= 820) setChatAbierto(false); }, 0); return () => window.clearTimeout(t); }, []);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const abrirChat = e.key === "-" && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
      if ((e.key !== "Tab" && !abrirChat) || e.ctrlKey || e.altKey || e.metaKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      e.preventDefault();
      if (abrirChat) {
        setChatAbierto(true);
        window.setTimeout(() => entradaChat.current?.focus(), 0);
        return;
      }
      setLista((v) => !v);
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, []);

  // ------------------------------------------------------------ datos del servidor
  const recargar = useCallback(async () => {
    const r = await api<Info>("/api/el-dorado/duelos");
    if (r.ok) { infoRef.current = r.data; setInfo(r.data); setError(null); return r.data; }
    if (r.status === 401) setError({ texto: "Inicia sesión para entrar a la Arena de Duelos.", login: true });
    else if (r.status !== 0) setError({ texto: r.data.error ?? "No se pudo cargar Duelos." });
    return null;
  }, []);

  const recargarPvp = useCallback(async () => {
    const r = await api<PvpEstado>("/api/el-dorado/pvp");
    if (r.ok) { setPvp(r.data); if (r.data.partida?.ahora) reloj.current = new Date(r.data.partida.ahora).getTime() - Date.now(); }
    return r.ok ? r.data : null;
  }, []);
  const recargarPase = useCallback(async () => {
    const r = await api<{ reclamados: { nivel: number; estado: string }[] }>("/api/el-dorado/duelos/pase");
    if (r.ok) setPaseReclamados(r.data.reclamados.map((x) => x.nivel));
    return r.ok;
  }, []);

  const obtenerRecompensa = useCallback(async (nivel: number) => {
    if (reclamandoPase !== null) return;
    setReclamandoPase(nivel);
    const r = await api<{ estado: string; nivel: number; saldo: number; nombre: string }>("/api/el-dorado/duelos/pase", { nivel });
    if (!r.ok) {
      avisar("error", r.data.error ?? "No se pudo obtener la recompensa.");
    } else {
      setPaseReclamados((actuales) => actuales.includes(nivel) ? actuales : [...actuales, nivel]);
      setSaldo(Number(r.data.saldo ?? 0));
      if (r.data.estado === "ya_reclamado") avisar("info", "Esta recompensa ya estaba reclamada.");
      else if (r.data.estado === "ya_tenia") avisar("ok", `Ya tenías ${r.data.nombre}; el nivel quedó reclamado.`);
      else avisar("ok", `Recompensa obtenida: ${r.data.nombre}.`);
    }
    setReclamandoPase(null);
  }, [avisar, reclamandoPase]);

  useEffect(() => {
    if (panel !== "pase") return;
    const t = setTimeout(() => void recargarPase(), 0);
    return () => clearTimeout(t);
  }, [panel, recargarPase]);


  useEffect(() => {
    const t0 = window.setTimeout(() => { void recargar(); void recargarPvp(); void api<{ saldo: number | null }>("/api/juego/saldo").then((r) => { if (r.ok) setSaldo(r.data.saldo); }); }, 0);
    const a = window.setInterval(() => void recargar(), 6000);
    return () => { window.clearTimeout(t0); window.clearInterval(a); };
  }, [recargar, recargarPvp]);

  const enCurso = pvp?.partida?.estado === "en_curso";
  useEffect(() => {
    const t = window.setInterval(() => void recargarPvp(), enCurso ? 1000 : 3000);
    const c = window.setInterval(() => setAhora(Date.now() + reloj.current), 250);
    return () => { window.clearInterval(t); window.clearInterval(c); };
  }, [recargarPvp, enCurso]);

  // ------------------------------------------------------------ sprites de los personajes
  const spritesDe = useCallback((avatar: unknown): Promise<ActorSprites | null> => {
    const cat = catalogo.current;
    if (!cat) return Promise.resolve(null);
    const cfg = sanitizeAvatarConfig(cat, avatar);
    if (!cfg) return Promise.resolve(null);
    const clave = JSON.stringify(cfg);
    let p = cacheSprites.current.get(clave);
    if (!p) { p = prepareActor(cat, cfg, ["idle", "walk", "run"]).catch(() => null); cacheSprites.current.set(clave, p); }
    return p;
  }, []);

  const refrescarLista = useCallback(() => setJugadores([...jugadoresRef.current.values()].sort((a, b) => a.nombre.localeCompare(b.nombre))), []);
  const nuevoMsg = useCallback((m: Omit<Msg, "id">) => setChat((l) => [...l.slice(-79), { ...m, id: ++idMsg.current }]), []);

  // ------------------------------------------------------------ motor y red (una sola vez)
  useEffect(() => {
    const canvas = lienzo.current;
    if (!canvas) return;
    let vivo = true;
    const reducido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const m = new LobbyMotor(canvas, { reducido, onCerca: (p) => setCerca(p), onPortal: (p) => { setModoSel(p.modo); portalRef.current(p.modo); }, onPad: (pad) => setMiPad(pad), onJugador: (id) => void verPerfil(id) });
    motor.current = m;
    const limpiador = window.setInterval(() => {
      for (const id of m.limpiar(40_000)) jugadoresRef.current.delete(id);
      refrescarLista();
    }, 5000);

    async function verPerfil(id: string) {
      const j = jugadoresRef.current.get(id);
      setPanel("perfil");
      setPerfil(null);
      const r = await api<PerfilAjeno>(`/api/el-dorado/duelos?perfil=${encodeURIComponent(id)}`);
      if (vivo && r.ok) setPerfil({ ...r.data, nombre: j?.nombre ?? r.data.nombre });
      else if (vivo) { setPanel(null); avisar("error", r.data.error ?? "No se pudo abrir ese perfil."); }
    }

    void (async () => {
      try {
        await m.iniciar();
        const [cat, datos] = await Promise.all([loadCatalog(), recargar()]);
        if (!vivo) return;
        catalogo.current = cat;
        setCatUi(cat);
        setListoMotor(true);
        if (!datos) return;
        // Mi personaje real: el avatar guardado en mi cuenta (o el inicial).
        let avatar: unknown = null;
        const av = await api<{ config?: unknown }>("/api/profile/avatar");
        if (av.ok && av.data.config) avatar = av.data.config;
        if (!avatar) {
          const shop = await fetch("/avatar-assets/lpc/shop.json", { cache: "force-cache" }).then((r) => r.json()).catch(() => null) as { starter?: AvatarConfig } | null;
          avatar = shop?.starter ?? null;
        }
        if (!vivo) return;
        setMiAvatar(sanitizeAvatarConfig(cat, avatar));
        const meta = { nombre: datos.yo.nombre, rango: datos.yo.rango.nombre, rangoColor: datos.yo.rango.color, lider: Boolean(datos.grupo?.soy_lider), grupo: datos.grupo?.id ?? null };
        const mios = await spritesDe(avatar);
        m.setYo(mios, meta);
        if (vivo) setMiSprites(mios);
        if (!vivo) return;
        red.current = conectarLobby({
          yo: { nombre: datos.yo.nombre, avatar, rango: meta.rango, rangoColor: meta.rangoColor, lider: meta.lider, grupo: meta.grupo },
          posicion: () => m.posicion(),
          grupoActual: () => infoRef.current?.grupo?.id ?? null,
          onJoin: (j) => {
            jugadoresRef.current.set(j.id, j);
            m.setRemote(j.id, { nombre: j.nombre, rango: j.rango, rangoColor: j.rangoColor, lider: j.lider, grupo: j.grupo });
            void spritesDe(j.avatar).then((sp) => { if (vivo && jugadoresRef.current.has(j.id)) { m.setRemote(j.id, { nombre: j.nombre, rango: j.rango, rangoColor: j.rangoColor, lider: j.lider, grupo: j.grupo }, sp); if (sp) setSpritesRem((o) => ({ ...o, [j.id]: sp })); } });
            refrescarLista();
          },
          onUpdate: (j) => { jugadoresRef.current.set(j.id, j); m.setRemote(j.id, { nombre: j.nombre, rango: j.rango, rangoColor: j.rangoColor, lider: j.lider, grupo: j.grupo }); refrescarLista(); },
          onLeave: (id) => { jugadoresRef.current.delete(id); setSpritesRem((o) => { if (!(id in o)) return o; const n = { ...o }; delete n[id]; return n; }); m.removeRemote(id); refrescarLista(); },
          onMove: (id, s) => m.pushRemote(id, s),
          onChat: (c) => { nuevoMsg({ de: c.nombre, texto: c.texto, canal: c.canal }); m.burbuja(c.id, { texto: c.texto }); },
          onEmote: (id, e) => m.burbuja(id, { emote: e }),
          onInvite: (i) => {
            const prev = previoGrupo.current;
            if (i.reagrupar && prev && prev.liderKey === i.de) { void aceptarRef.current({ ...i, vence: Date.now() + 60_000 }, true); return; }
            setInvs((l) => [...l.filter((x) => x.de !== i.de), { ...i, vence: Date.now() + 170_000 }]);
          },
          onEstado: (e) => {
            if (!vivo) return;
            setEstadoRed(e);
            if (e.estado === "dentro") setLobbyConectado(true);
          },
        });
      } catch (e) {
        console.error("[duelos] no se pudo preparar la plaza", e instanceof Error ? e.stack : e);
        if (vivo) setError({ texto: "No se pudo preparar la plaza. Recarga la página." });
      }
    })();

    return () => {
      vivo = false;
      window.clearInterval(limpiador);
      red.current?.cerrar();
      red.current = null;
      m.destruir();
      motor.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // El rango y el grupo se ven sobre mi personaje y en la lista de los demás.
  useEffect(() => {
    if (!info || !motor.current) return;
    const meta = { nombre: info.yo.nombre, rango: info.yo.rango.nombre, rangoColor: info.yo.rango.color, lider: Boolean(info.grupo?.soy_lider), grupo: info.grupo?.id ?? null };
    motor.current.setYo(motor.current.yo.sprites, meta);
    red.current?.actualizar({ rango: meta.rango, rangoColor: meta.rangoColor, lider: meta.lider, grupo: meta.grupo });
  }, [info]);

  // Plataformas: pararse en una te une, salir caminando te saca. Solo cuentas si vas solo y no estás buscando.
  const grupoDuo = (info?.grupo?.miembros.length ?? 0) >= 2;
  const padActivo = !grupoDuo && !pvp?.cola && !pvp?.partida ? miPad : null;
  const padActivoRef = useRef(padActivo);
  useEffect(() => { padActivoRef.current = padActivo; red.current?.actualizar({ portal: padActivo?.modo ?? null, lado: padActivo?.lado ?? null }); }, [padActivo]);
  useEffect(() => {
    if (!miPad) return;
    if (grupoDuo) avisar("info", "Con tu grupo busca partida con JUGAR. Las plataformas son para entrar solo.");
    else if (pvp?.cola) avisar("info", "Ya estás buscando partida. Cancela la búsqueda para usar una plataforma.");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [miPad]);

  // Quién está en cada lado de cada portal (yo y los demás de la plaza)
  const ocupantes = (modo: number, lado: 0 | 1): string[] => {
    const miId = info?.yo.key ?? "";
    const ids = jugadores.filter((j) => j.portal === modo && j.lado === lado).map((j) => j.id);
    if (padActivo && padActivo.modo === modo && padActivo.lado === lado && miId) ids.push(miId);
    return ids.sort();
  };

  useEffect(() => {
    if (!motor.current) return;
    const miId = info?.yo.key ?? "";
    const mapa = new Map<number, EstadoPortal>();
    for (const p of PORTALES) {
      const cab = (id: string) => { const sp = id === miId ? miSprites : spritesRem[id] ?? null; return sp ? cabezaDe(sp) : null; };
      mapa.set(p.modo, { izq: ocupantes(p.modo, 0).slice(0, p.modo).map(cab), der: ocupantes(p.modo, 1).slice(0, p.modo).map(cab), buscando: pvp?.cola?.modo === p.modo, cerca: false });
    }
    motor.current.setPortales(mapa);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jugadores, padActivo, miSprites, spritesRem, pvp?.cola?.modo, listoMotor, info]);

  // Los dos lados llenos: los primeros de cada lado entran juntos a la búsqueda del servidor, que arma los equipos.
  useEffect(() => {
    if (!padActivo || !info) return;
    const modo = padActivo.modo;
    const izq = ocupantes(modo, 0).slice(0, modo), der = ocupantes(modo, 1).slice(0, modo);
    if (izq.length < modo || der.length < modo || ![...izq, ...der].includes(info.yo.key)) return;
    if (Date.now() - arranque.current < 5000) return;
    arranque.current = Date.now();
    const t = window.setTimeout(() => { void buscarRef.current(modo); }, 600);
    return () => window.clearTimeout(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jugadores, padActivo, info]);

  // ------------------------------------------------------------ partida: encontrada, en juego, resultado
  const partida = pvp?.partida ?? null;
  useEffect(() => {
    if (!partida || partida.id === descartada.current || partida.id === ultimaPartida.current) return;
    const primera = ultimaPartida.current === null;
    ultimaPartida.current = partida.id;
    const g = infoRef.current?.grupo;
    if (g) previoGrupo.current = { modo: g.modo, lider: g.soy_lider, liderKey: g.lider_key, miembros: g.miembros.filter((x) => !x.yo).map((x) => x.key) };
    const rating = infoRef.current?.yo.rating ?? null;
    if (motor.current) motor.current.bloqueado = true;
    const timers: number[] = [];
    timers.push(window.setTimeout(() => {
      setRatingAntes(rating);
      setPanel(null);
      if (partida.estado === "en_curso" && !primera) {
        setVista("transicion");
        timers.push(window.setTimeout(() => setVista("juego"), 1900));
      } else {
        setVista("juego");
        if (primera) avisar("info", "Volviste a tu partida.");
      }
    }, 0));
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [partida, avisar]);

  useEffect(() => {
    if (partida?.estado !== "terminada" || vista !== "juego") return;
    const t = window.setTimeout(() => void recargar(), 0);
    return () => window.clearTimeout(t);
  }, [partida?.estado, vista, recargar]);

  const volverAlLobby = useCallback(async () => {
    if (partida) descartada.current = partida.id;
    setVista(null);
    if (motor.current) { motor.current.bloqueado = false; motor.current.aparecer(); }
    await recargar();
    setPvp((p) => (p ? { ...p, partida: null, ronda: null } : p));
    // Mantener el grupo: el líder lo vuelve a armar y a invitar a quienes jugaron con él.
    const prev = previoGrupo.current;
    if (prev?.lider && prev.miembros.length) {
      const c = await api("/api/el-dorado/pvp", { accion: "grupo", grupo: "crear", modo: Math.max(2, prev.modo) });
      if (c.ok) {
        avisar("info", "Volviste a armar tu grupo.");
        await recargar();
        const enviar = async () => {
          const actual = infoRef.current?.grupo;
          for (const k of prev.miembros) {
            if (actual?.miembros.some((m) => m.key === k)) continue;
            if (!jugadoresRef.current.has(k)) continue;
            const r = await api<{ token: string; lider: string; modo: number }>("/api/el-dorado/duelos", { accion: "invitar", key: k });
            if (r.ok) red.current?.invitar(k, r.data.token, r.data.lider, r.data.modo, true);
          }
        };
        void enviar();
        window.setTimeout(() => { void enviar(); }, 8000);
        window.setTimeout(() => { void enviar(); void recargar(); }, 16000);
      }
    }
  }, [partida, recargar, avisar]);

  // ------------------------------------------------------------ acciones
  const accionPvp = useCallback(async (cuerpo: Record<string, unknown>, ok?: string) => {
    const r = await api<{ estado?: string; error?: string }>("/api/el-dorado/pvp", cuerpo);
    if (!r.ok) avisar("error", r.data.error ?? "No se pudo.");
    else if (ok) avisar("ok", ok);
    await Promise.all([recargar(), recargarPvp()]);
    return r;
  }, [avisar, recargar, recargarPvp]);

  const buscar = useCallback(async (modo: number) => {
    const g = infoRef.current?.grupo;
    const r = await accionPvp({ accion: "cola", modo: g ? g.modo : modo });
    if (r.ok && r.data.estado === "buscando") { setPanel(null); avisar("info", "Buscando partida. Sigue paseando por la plaza."); }
  }, [accionPvp, avisar]);

  const cancelar = useCallback(() => accionPvp({ accion: "salir" }, "Búsqueda cancelada."), [accionPvp]);

  const accionDuelos = useCallback(async (cuerpo: Record<string, unknown>, ok?: string) => {
    const r = await api<Record<string, unknown> & { error?: string }>("/api/el-dorado/duelos", cuerpo);
    if (!r.ok) avisar("error", r.data.error ?? "No se pudo.");
    else if (ok) avisar("ok", ok);
    await recargar();
    return r;
  }, [avisar, recargar]);

  const invitar = useCallback(async (j: JugadorLobby) => {
    const r = await api<{ token: string; lider: string; modo: number; error?: string }>("/api/el-dorado/duelos", { accion: "invitar", key: j.id });
    if (!r.ok) return avisar("error", r.data.error ?? "No se pudo invitar.");
    const enviada = red.current?.invitar(j.id, r.data.token, r.data.lider, r.data.modo);
    avisar(enviada ? "ok" : "error", enviada ? `Invitación enviada a ${j.nombre}.` : "Espera un momento e inténtalo otra vez.");
  }, [avisar]);

  const aceptarInvitacion = useCallback(async (i: Invitacion, silencioso = false) => {
    setInvs((l) => l.filter((x) => x.de !== i.de));
    const r = await api<{ error?: string }>("/api/el-dorado/duelos", { accion: "unir", token: i.token });
    if (!r.ok) { if (!silencioso) avisar("error", r.data.error ?? "No se pudo unir al grupo."); return; }
    avisar("ok", `Te uniste al grupo de ${i.deNombre}.`);
    previoGrupo.current = { modo: i.modo, lider: false, liderKey: i.de, miembros: [] };
    await recargar();
  }, [avisar, recargar]);

  useEffect(() => { aceptarRef.current = aceptarInvitacion; }, [aceptarInvitacion]);
  useEffect(() => {
    const t = window.setInterval(() => setInvs((l) => l.filter((i) => i.vence > Date.now())), 5000);
    return () => window.clearInterval(t);
  }, []);

  const enviarChat = useCallback((e: React.FormEvent) => {
    e.preventDefault();
    const limpio = limpiarMensaje(textoChat);
    if (!limpio) { if (textoChat.trim()) avisar("error", "Ese mensaje no se puede enviar (enlaces no)."); return; }
    if (esOfensivo(limpio)) { avisar("error", "Cuida el lenguaje: ese mensaje no se envió."); return; }
    const espera = limitador.current.intentar();
    if (espera > 0) { avisar("info", `Espera ${Math.ceil(espera / 1000)} s para escribir de nuevo.`); return; }
    const g = infoRef.current?.grupo;
    const canal = canalChat === "grupo" && g ? "grupo" : "global";
    const texto = moderar(limpio) ?? limpio;
    const enviado = red.current?.chat(texto, canal, g?.id ?? null, infoRef.current?.yo.nombre ?? "Aventurero");
    if (enviado === false) { avisar("error", "El chat no está conectado todavía."); return; }
    nuevoMsg({ de: infoRef.current?.yo.nombre ?? "Tú", texto, canal, yo: true });
    motor.current?.burbuja("yo", { texto });
    setTextoChat("");
    // Al enviar, el chat suelta el foco: así las teclas WASD vuelven a mover el personaje.
    // Para escribir otra vez, hay que volver a hacer clic en el campo.
    entradaChat.current?.blur();
  }, [textoChat, canalChat, avisar, nuevoMsg]);

  // El chat se desplaza solo al último mensaje
  const listaChat = useRef<HTMLUListElement>(null);
  const entradaChat = useRef<HTMLInputElement>(null);
  useEffect(() => { const l = listaChat.current; if (l) l.scrollTop = l.scrollHeight; }, [chat, canalChat, chatAbierto]);

  // Cuenta de la búsqueda
  const cola = pvp?.cola ?? null;
  useEffect(() => {
    if (!cola) return;
    const desde = new Date(cola.desde).getTime();
    const t = window.setInterval(() => setSegundosCola(Math.max(0, Math.round((Date.now() + reloj.current - desde) / 1000))), 500);
    return () => window.clearInterval(t);
  }, [cola]);

  // Respuestas de la partida
  const responder = useCallback(async (opcion: string) => {
    const p = pvp?.partida; const r = pvp?.ronda;
    if (!p || !r || enviando) return;
    setEnviando(true);
    const res = await api<{ error?: string }>("/api/el-dorado/pvp", { accion: "responder", partida: p.id, n: r.n, opcion });
    if (!res.ok) avisar("error", res.data.error ?? "No se pudo enviar la respuesta.");
    await recargarPvp();
    setEnviando(false);
  }, [pvp, enviando, avisar, recargarPvp]);

  // Joystick táctil
  const joyRef = useRef<HTMLDivElement>(null);
  const [joyPos, setJoyPos] = useState({ x: 0, y: 0 });
  const moverJoy = (e: React.PointerEvent) => {
    const r = joyRef.current?.getBoundingClientRect();
    if (!r) return;
    let dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
    let dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
    const l = Math.hypot(dx, dy);
    if (l > 1) { dx /= l; dy /= l; }
    setJoyPos({ x: dx, y: dy });
    motor.current?.setJoystick(Math.abs(dx) < 0.2 ? 0 : dx, Math.abs(dy) < 0.2 ? 0 : dy);
  };
  const soltarJoy = () => { setJoyPos({ x: 0, y: 0 }); motor.current?.setJoystick(0, 0); };

  // ------------------------------------------------------------ derivados
  const rango = info?.yo.rango ?? rangoDe(1000);
  const grupo = info?.grupo ?? null;
  const soyLider = Boolean(grupo?.soy_lider);
  const modoActivo = modoOptimista ?? (grupo ? grupo.modo : modoSel);
  // En cuanto el servidor confirma el modo real del grupo, se suelta el valor optimista (si no, se quedaría pisando un cambio posterior).
  useEffect(() => {
    if (modoOptimista === null || grupo?.modo !== modoOptimista) return;
    const t = setTimeout(() => setModoOptimista(null), 0);
    return () => clearTimeout(t);
  }, [grupo?.modo, modoOptimista]);
  const modoInfo = MODOS.find((m) => m.modo === modoActivo) ?? MODOS[0];
  const yo = info?.yo;
  const canalEfectivo = grupo ? canalChat : "global";
  const mensajesVisibles = chat.filter((m) => m.canal === canalEfectivo);
  const conectados = jugadores.length + 1;
  const puntos = yo ? puntosPvp(yo.victorias, yo.empates, yo.derrotas) : 0;
  const nivelPase = nivelPvp(puntos);
  const sigNivel = NIVELES[nivelPase] ?? null;
  const baseNivel = nivelPase > 0 ? NIVELES[nivelPase - 1].puntos : 0;
  const progresoPase = sigNivel ? Math.min(1, (puntos - baseNivel) / Math.max(1, sigNivel.puntos - baseNivel)) : 1;
  // Hitos acumulados calculados únicamente con las estadísticas reales de Duelos.
  // No se presentan como misiones diarias/semanales porque aún no existe un ciclo de reinicio en servidor.
  const misionesPase = [
    { id: "partidas-5", icon: "espadas" as const, titulo: "Primeros pasos", descripcion: "Completa 5 partidas en cualquier modalidad.", actual: yo?.partidas ?? 0, objetivo: 5 },
    { id: "victorias-3", icon: "trofeo" as const, titulo: "Victoria inicial", descripcion: "Consigue 3 victorias en la arena.", actual: yo?.victorias ?? 0, objetivo: 3 },
    { id: "partidas-20", icon: "espadas" as const, titulo: "Combatiente constante", descripcion: "Completa 20 partidas de Duelos.", actual: yo?.partidas ?? 0, objetivo: 20 },
    { id: "victorias-10", icon: "trofeo" as const, titulo: "Gloria del guerrero", descripcion: "Alcanza 10 victorias.", actual: yo?.victorias ?? 0, objetivo: 10 },
    ...(typeof yo?.aciertos === "number" ? [
      { id: "aciertos-25", icon: "objetivo" as const, titulo: "Buena puntería", descripcion: "Responde correctamente 25 preguntas.", actual: yo.aciertos, objetivo: 25 },
      { id: "aciertos-100", icon: "objetivo" as const, titulo: "Mente estratégica", descripcion: "Acumula 100 respuestas correctas.", actual: yo.aciertos, objetivo: 100 },
    ] : []),
  ];
  const misionesPaseCompletadas = misionesPase.filter((m) => m.actual >= m.objetivo).length;
  const miembros = grupo?.miembros ?? (yo ? [{ key: yo.key, nombre: yo.nombre, lider: true, yo: true }] : []);
  const puedeInvitar = modoActivo >= 2 && miembros.length < modoActivo && (!grupo || soyLider);
  const casillas: ((typeof miembros)[number] | null)[] = [...miembros, ...(puedeInvitar ? [null] : [])];
  const conGrupo = (grupo?.miembros.length ?? 0) >= 2;
  const filtrados = jugadores.filter((j) => !grupo?.miembros.some((m) => m.key === j.id) && j.nombre.toLowerCase().includes(busqueda.trim().toLowerCase()));

  useEffect(() => { buscarRef.current = buscar; }, [buscar]);
  useEffect(() => {
    portalRef.current = (modo: number) => {
      const p = PORTALES.find((q) => q.modo === modo);
      if (!p) return;
      const c = padXY(p, 0);
      motor.current?.irA(c.x, c.y);
    };
  }, []);

  const elegirModo = (m: number) => {
    if (cola) return;
    if (grupo) {
      if (!soyLider) return avisar("info", "El líder elige la modalidad.");
      if (m < 2 && grupo.miembros.length >= 2) return avisar("info", "Para 1v1 sal primero del grupo.");
      // Optimista: el botón y el letrero de JUGAR cambian al instante; la confirmación del servidor llega en segundo plano.
      setModoOptimista(m);
      if (m < 2) {
        void accionPvp({ accion: "grupo", grupo: "salir" }).then((r) => { if (!r.ok) setModoOptimista(null); });
        setModoSel(1);
      } else {
        void accionDuelos({ accion: "modo", modo: m }).then((r) => { if (!r.ok) setModoOptimista(null); });
      }
    } else { setModoOptimista(m); setModoSel(m); }
  };

  const masJugadores = async () => {
    if (cola) return;
    if (!grupo) {
      const modo = Math.max(2, modoSel);
      const r = await accionPvp({ accion: "grupo", grupo: "crear", modo });
      if (!r.ok) return;
      setModoSel(modo);
    } else if (!soyLider) return;
    setBusqueda("");
    setPanel("invitar");
  };

  const abrirPerfil = (j: JugadorLobby) => {
    setPerfil(null);
    setPanel("perfil");
    void api<PerfilAjeno>(`/api/el-dorado/duelos?perfil=${encodeURIComponent(j.id)}`).then((r) => { if (r.ok) setPerfil({ ...r.data, key: j.id, nombre: j.nombre }); else { setPanel(null); avisar("error", r.data.error ?? "No se pudo abrir ese perfil."); } });
  };

  const wlr = (v: number, d: number) => (d === 0 ? v.toFixed(1) : (v / d).toFixed(1));
  const perfilSprites = (perfil?.key && spritesRem[perfil.key]) || null;

  return (
    <main ref={pagina} className={styles.page} style={{ height: `calc(100dvh - ${arriba}px)` }}>
      <canvas ref={lienzo} className={styles.lienzo} aria-label="Arena de Duelos: plaza multijugador" role="img" />
      {!error && estadoRed.estado !== "lleno" && estadoRed.estado !== "error" && (!listoMotor || !lobbyConectado) && (
        <div className={styles.loadingScreen} role="status" aria-live="polite" aria-label="Entrando a la Arena de Duelos">
          <div className={styles.loadingCard}>
            <img
              className={styles.loadingPoster}
              src="/game/duelos/duelos-6v6-poster.webp"
              alt="Ilustración de la Arena de Duelos"
              decoding="async"
            />
            <div className={styles.loadingInfo}>
              <h1>[DUELOS] Arena de Duelos</h1>
            </div>
            <div className={styles.loadingProgress} aria-hidden="true"><i /></div>
          </div>
          <p className={styles.loadingStatus}>
            {!listoMotor
              ? "Preparando la arena..."
              : estadoRed.estado === "reconectando"
                ? "Reconectando con el servidor..."
                : "Uniéndose a un servidor..."}
          </p>
        </div>
      )}

      {/* Chat arriba a la izquierda, como en Roblox */}
      <section className={styles.chat} data-abierto={chatAbierto || undefined} aria-label="Chat">
        {chatAbierto ? (
          <>
            <div className={styles.chatTabs}>
              <button type="button" className={styles.chatToggle} onClick={() => setChatAbierto(false)} aria-label="Ocultar chat"><Ico n="chat" size={18} /></button>
              <button type="button" data-activo={canalEfectivo === "global" || undefined} onClick={() => setCanalChat("global")}>Aquí</button>
              <button type="button" data-activo={canalEfectivo === "grupo" || undefined} disabled={!grupo} onClick={() => setCanalChat("grupo")}>Grupo</button>
            </div>
            <ul ref={listaChat} className={styles.chatLista}>
              {mensajesVisibles.length === 0 && <li className={styles.chatVacio}>{canalEfectivo === "grupo" ? "Aquí habla tu grupo." : "Saluda a todos los que están jugando."}</li>}
              {mensajesVisibles.map((m) => <li key={m.id}><b style={{ color: colorNombre(m.de) }}>{m.de}:</b> {m.texto}</li>)}
            </ul>
            <form className={styles.chatForm} onSubmit={enviarChat}>
              <input ref={entradaChat} value={textoChat} onChange={(e) => setTextoChat(e.target.value.slice(0, CHAT_MAX))} maxLength={CHAT_MAX} placeholder={tocar ? "Escribe un mensaje..." : "Escribe aquí o presiona - para abrir el chat"} aria-label="Mensaje" autoComplete="off" onKeyDown={(e) => { if (e.key === "Escape") (e.target as HTMLInputElement).blur(); }} />
            </form>
          </>
        ) : (
          <button type="button" className={styles.chatToggle} data-solo onClick={() => setChatAbierto(true)} aria-label="Mostrar chat" title={tocar ? "Chat" : "Chat (-)"}><Ico n="chat" size={22} /></button>
        )}
      </section>

      {/* Botones de arriba a la derecha */}
      <div className={styles.esquina}>
        <button type="button" className={styles.botonRedondo} data-verde onClick={() => setPanel("stats")} aria-label="Mis estadísticas" title="Mis estadísticas"><Ico n="grafica" size={26} /></button>
        <button type="button" className={styles.botonRedondo} data-activo={lista || undefined} onClick={() => setLista((v) => !v)} aria-label="Jugadores (Tab)" title="Jugadores (Tab)"><Ico n="jugadores" size={26} /></button>
      </div>

      {/* Lista de jugadores (Tab) */}
      {lista && (
        <aside className={styles.personas} aria-label="Jugadores en la plaza">
          <header><button type="button" onClick={() => setLista(false)} aria-label="Ocultar lista"><Ico n="cerrar" size={16} /></button><span>Personas</span><span>Rango</span></header>
          <ul>
            <li data-yo><div className={styles.filaYo}><span className={styles.pNombre}>{yo?.nombre ?? "Tú"}</span><span>{rango.nombre}</span></div></li>
            {jugadores.map((j) => (
              <li key={j.id}><button type="button" onClick={() => abrirPerfil(j)}><span className={styles.pNombre}>{grupo?.miembros.some((m) => m.key === j.id) ? "● " : ""}{j.nombre}</span><span>{j.rango ?? "—"}</span></button></li>
            ))}
          </ul>
          <footer>{conectados} en la plaza</footer>
        </aside>
      )}

      {/* Rail izquierdo: monedas, pase, clan, ranked, emotes */}
      <button type="button" className={styles.railTirador} data-abierto={railAbierto || undefined} onClick={() => setRailAbierto((v) => !v)} aria-label={railAbierto ? "Ocultar accesos" : "Mostrar accesos"} aria-expanded={railAbierto}><span aria-hidden="true" /></button>
      <nav className={styles.rail} data-cerrado={!railAbierto || undefined} aria-label="Accesos">
        <div className={styles.moneda} title="Tu saldo"><MonedaImg size={26} />{saldo === null ? "—" : saldo.toLocaleString("es-CO")}</div>
        <button type="button" className={styles.pase} onClick={() => { setPestanaPase("recompensas"); setPanel("pase"); }} aria-label="Recompensas">
          <img className={styles.paseOrb} src="/game/events/orbe-encantado.webp" alt="" aria-hidden="true" draggable={false} />
          <span className={styles.paseTxt}><b>{TEMA_PASE_PVP.titulo}</b></span>
        </button>
        <div className={styles.fichas}>
          <button type="button" className={styles.ficha} data-tono="ranked" onClick={() => { setPestanaRanked("jugar"); setPanel("ranked"); }}><EscudoRango color={rango.color} size={30} /><span>RANKED</span></button>
        </div>
      </nav>

      {/* Invitaciones y avisos */}
      {invs.length > 0 && (
        <div className={styles.invitaciones}>
          {invs.map((i) => (
            <div key={i.de} className={styles.invitacion}>
              <Ico n="grupo" size={22} /><p><b>{i.deNombre}</b> te invita a su grupo {i.modo}v{i.modo}</p>
              <button type="button" className={styles.btnVerde} onClick={() => void aceptarInvitacion(i)}>Aceptar</button>
              <button type="button" className={styles.btnGris} onClick={() => setInvs((l) => l.filter((x) => x.de !== i.de))}>Rechazar</button>
            </div>
          ))}
        </div>
      )}
      <div className={styles.avisos} aria-live="polite">{avisos.map((a) => <div key={a.id} className={styles.aviso} data-tono={a.tono}>{a.texto}</div>)}</div>
      {estadoRed.estado !== "dentro" && !error && (
        <div className={styles.conexion} data-estado={estadoRed.estado} role="status">
          {estadoRed.estado === "lleno" ? estadoRed.mensaje : estadoRed.estado === "reconectando" ? "Reconectando con la plaza…" : estadoRed.estado === "error" ? estadoRed.mensaje : "Conectando con otros jugadores…"}
        </div>
      )}

      {/* Portal cercano */}
      {cerca && !panel && !cola && vista === null && (
        <div className={styles.cerca} style={{ ["--c" as string]: cerca.color }}>
          <div><b>{cerca.nombre}</b><span>{cerca.titulo}</span></div>
          <button type="button" className={styles.btnVerde} onClick={() => portalRef.current(cerca.modo)}>{tocar ? "Entrar" : "Entrar (E)"}</button>
        </div>
      )}

      {/* Grupo, modalidades y JUGAR (abajo al centro, como en Roblox) */}
      <section className={styles.hud} aria-label="Partida">
        <div className={styles.casillas}>
          {casillas.map((m, i) => m ? (
            <div key={m.key} className={styles.casilla} data-yo={m.yo || undefined} title={m.nombre}>
              <Cabeza sprites={m.yo ? miSprites : spritesRem[m.key] ?? null} nombre={m.nombre} tam={44} />
              {m.lider && conGrupo && <i className={styles.coronita}><Ico n="corona" size={13} /></i>}
              {soyLider && !m.yo && <button type="button" className={styles.equis} aria-label={`Expulsar a ${m.nombre}`} onClick={() => void accionDuelos({ accion: "expulsar", key: m.key }, `${m.nombre} salió del grupo.`)}><Ico n="cerrar" size={12} /></button>}
              <small>{m.yo ? "Tú" : m.nombre.split(" ")[0]}</small>
            </div>
          ) : (
            <button key={`v${i}`} type="button" className={styles.casilla} data-vacia onClick={() => void masJugadores()} disabled={Boolean(cola)} aria-label="Invitar jugador"><Ico n="mas" size={26} /></button>
          ))}
          {conGrupo && <button type="button" className={styles.salirGrupo} onClick={() => void accionPvp({ accion: "grupo", grupo: "salir" }, "Saliste del grupo.")}><Ico n="salir" size={16} /> Salir</button>}
        </div>
        <div className={styles.modos} role="radiogroup" aria-label="Modalidad">
          {MODOS.map((m) => (
            <button key={m.modo} type="button" role="radio" aria-checked={modoActivo === m.modo} style={{ ["--c" as string]: m.color }} onClick={() => void elegirModo(m.modo)} disabled={Boolean(cola)}>
              {m.nombre}
            </button>
          ))}
        </div>
        {cola ? (
          <button type="button" className={styles.jugar} data-buscando onClick={() => void cancelar()}>
            <span>Buscando {cola.modo}v{cola.modo} · {mmss(segundosCola)}</span><small>{cola.en_cola}/{cola.modo * 2} jugadores · tocar para cancelar</small>
          </button>
        ) : (
          <button type="button" className={styles.jugar} disabled={Boolean(grupo) && !soyLider} onClick={() => void buscar(modoActivo)}>
            <span>JUGAR {modoInfo.nombre}</span>{grupo && !soyLider && <small>Espera al líder</small>}
          </button>
        )}
      </section>

      {/* Joystick */}
      {tocar && vista === null && (
        <div ref={joyRef} className={styles.joystick} onPointerDown={(e) => { (e.target as Element).setPointerCapture?.(e.pointerId); moverJoy(e); }} onPointerMove={(e) => { if (e.buttons || e.pointerType === "touch") moverJoy(e); }} onPointerUp={soltarJoy} onPointerCancel={soltarJoy} aria-label="Mover personaje">
          <i style={{ transform: `translate(${joyPos.x * 28}px, ${joyPos.y * 28}px)` }} />
        </div>
      )}

      {/* Ventanas */}
      {panel && (
        <div className={panel === "pase" ? styles.veloPase : styles.velo} role="dialog" aria-modal="true" onClick={(e) => { if (e.target === e.currentTarget) setPanel(null); }}>
          {panel === "pase" && (
            <nav className={styles.paseNav} aria-label="Pass sections">
              <button type="button" data-activo={pestanaPase === "recompensas" || undefined} onClick={() => setPestanaPase("recompensas")}>
                <span>Rewards</span>
              </button>
              <button type="button" data-activo={pestanaPase === "misiones" || undefined} onClick={() => setPestanaPase("misiones")}>
                <span>Quests</span>
              </button>
            </nav>
          )}
          <div className={styles.modal} data-ancho={panel === "ranked" ? "grande" : panel === "pase" ? "pase" : undefined}>
            {panel === "pase" ? (
              <header className={styles.paseHeader}>
                <img className={styles.paseHeaderOrb} src="/game/events/orbe-encantado.webp" alt="" aria-hidden="true" draggable={false} />
                <div className={styles.paseHeaderInfo}>
                  <h2>{TEMA_PASE_PVP.titulo}</h2>
                  <p>{TEMA_PASE_PVP.subtitulo}</p>
                </div>
                <div className={styles.pasePoints} aria-label={puntos.toLocaleString("en-US") + " Duel Points"}>
                  <b>{puntos.toLocaleString("en-US")}</b>
                </div>
                <button type="button" className={styles.equisRoja} onClick={() => setPanel(null)} aria-label="Close pass"><Ico n="cerrar" size={22} /></button>
              </header>
            ) : (
              <header className={styles.modalTop}>
                <h2>{panel === "stats" ? "Mis estadísticas" : panel === "invitar" ? "Invitar al grupo" : panel === "ranked" ? "Ranked" : panel === "perfil" ? "Perfil" : "Jugador"}</h2>
                <button type="button" className={styles.equisRoja} onClick={() => setPanel(null)} aria-label="Cerrar"><Ico n="cerrar" size={22} /></button>
              </header>
            )}

            {panel === "stats" && yo && (
              <div className={styles.cuerpo}>
                <div className={styles.cabeza}><EscudoRango color={rango.color} size={64} /><div><h3>{yo.nombre}</h3><p style={{ color: rango.color }}><b>{rango.nombre}</b> · {yo.rating} puntos</p></div></div>
                <div className={styles.cifras}>
                  <div><b>{yo.victorias}</b><span>Victorias</span></div>
                  <div><b>{yo.derrotas}</b><span>Derrotas</span></div>
                  <div><b>{yo.empates}</b><span>Empates</span></div>
                  <div><b>{wlr(yo.victorias, yo.derrotas)}</b><span>V/D</span></div>
                </div>
                <h3>Últimas partidas</h3>
                <ul className={styles.partidas}>
                  {(info?.historial ?? []).length === 0 && <li className={styles.vacio}>Aún no terminas ninguna partida.</li>}
                  {(info?.historial ?? []).map((h, i) => <FilaHistorial key={i} h={h} />)}
                </ul>
              </div>
            )}

            {panel === "perfil" && (
              <div className={styles.cuerpo}>
                {!perfil ? <p className={styles.nota}>Cargando…</p> : (
                  <>
                    <div className={styles.perfilEncabezado}>
                      <Cabeza sprites={perfilSprites} nombre={perfil.nombre} tam={58} />
                      <div><h3>{perfil.nombre}</h3><p style={{ color: perfil.rango.color }}><b>{perfil.rango.nombre}</b> · {perfil.rating} puntos</p></div>
                    </div>
                    <div className={styles.cifrasIco}>
                      <div><Ico n="trofeo" size={20} /><b>{perfil.victorias}</b><span>Victorias</span></div>
                      <div><Ico n="espadas" size={20} /><b>{perfil.derrotas}</b><span>Derrotas</span></div>
                      <div><Ico n="check" size={20} /><b>{perfil.aciertos ?? 0}</b><span>Aciertos</span></div>
                      <div><Ico n="grafica" size={20} /><b>{wlr(perfil.victorias, perfil.derrotas)}</b><span>V/D</span></div>
                    </div>
                    <h3>Últimas partidas</h3>
                    <ul className={styles.partidas}>
                      {(perfil.historial ?? []).length === 0 && <li className={styles.vacio}>Aún no termina ninguna partida.</li>}
                      {(perfil.historial ?? []).map((h, i) => <FilaHistorial key={i} h={h} />)}
                    </ul>
                  </>
                )}
              </div>
            )}

            {panel === "invitar" && (
              <div className={styles.cuerpo}>
                <input className={styles.buscador} value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar jugador…" aria-label="Buscar jugador" />
                <ul className={styles.invLista}>
                  {filtrados.length === 0 && <li className={styles.vacio}>No hay más jugadores en la plaza ahora mismo.</li>}
                  {filtrados.map((j) => (
                    <li key={j.id}><Cabeza sprites={spritesRem[j.id] ?? null} nombre={j.nombre} tam={36} /><span className={styles.liNombre}>{j.nombre}<small>{j.rango ?? ""}</small></span>
                      <button type="button" className={styles.btnVerde} disabled={!grupo || grupo.miembros.length >= grupo.modo} onClick={() => void invitar(j)}>Invitar</button></li>
                  ))}
                </ul>
              </div>
            )}

            {panel === "ranked" && yo && (
              <div className={styles.rankedCuerpo}>
                <nav className={styles.rankedNav} aria-label="Secciones de Ranked">
                  {([
                    ["jugar", "joystick", "Jugar"],
                    ["ranking", "trofeo", "Ranking"],
                    ["recompensas", "reliquia", "Recompensas"],
                    ["misiones", "objetivo", "Misiones"],
                    ["historial", "lista", "Historial"],
                  ] as const).map(([k, ic, et]) => (
                    <button key={k} type="button" data-activo={pestanaRanked === k || undefined} onClick={() => setPestanaRanked(k)} aria-label={et} title={et}>
                      <Ico n={ic} size={19} /><span>{et}</span>
                    </button>
                  ))}
                </nav>
                <div className={styles.rankedContenido}>
                  {pestanaRanked === "jugar" && (
                    <>
                      <div className={styles.cabeza}><EscudoRango color={rango.color} size={76} /><div><h3>{rango.nombre}</h3><p>{yo.rating} puntos{rango.siguiente ? ` · faltan ${Math.max(0, (rango.hasta ?? yo.rating) - yo.rating)} para ${rango.siguiente}` : ""}</p></div></div>
                      <div className={styles.barra} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(rango.progreso * 100)}><i style={{ width: `${Math.round(rango.progreso * 100)}%`, background: rango.color }} /></div>
                      <div className={styles.rejilla}>
                        {MODOS.map((m) => (
                          <button key={m.modo} type="button" style={{ ["--c" as string]: m.color }} onClick={() => { void elegirModo(m.modo); setPanel(null); }}>
                            <b>{m.nombre}</b><span>{m.titulo}</span>
                          </button>
                        ))}
                      </div>
                      <p className={styles.nota}>Toda partida de Duelos cuenta para tu rango. El servidor calcula el resultado y el rating.</p>
                    </>
                  )}
                  {pestanaRanked === "ranking" && (
                    <>
                      <h3>Top jugadores</h3>
                      <p className={styles.nota}>El ranking es global: todavía no hay un puesto distinto por cada modalidad (1v1, 2v2…).</p>
                      <ul className={styles.rankingLista}>
                        {(info?.ranking ?? []).length === 0 && <li className={styles.vacio}>Aún no hay suficientes partidas para un ranking.</li>}
                        {(info?.ranking ?? []).map((r) => (
                          <li key={r.puesto} data-yo={r.yo || undefined}><b>#{r.puesto}</b><span>{r.nombre}</span><small>{r.rango}</small><em>{r.rating} pts</em></li>
                        ))}
                      </ul>
                    </>
                  )}
                  {pestanaRanked === "recompensas" && (
                    <>
                      <h3>Recompensas por rango</h3>
                      <p className={styles.nota}>Vista previa de las ligas que puedes alcanzar. La entrega automática al llegar a cada una todavía no está activa.</p>
                      <ul className={styles.recompensasRango}>
                        {[{ n: "Bronce", c: "#c47a3b" }, { n: "Plata", c: "#b9c6d4" }, { n: "Oro", c: "#ffc82e" }, { n: "Platino", c: "#5fe0d0" }, { n: "Diamante", c: "#b36bff" }].map((l) => (
                          <li key={l.n} data-alcanzada={rango.liga === l.n || LIGA_ORDEN.indexOf(rango.liga) > LIGA_ORDEN.indexOf(l.n as Liga) || undefined}>
                            <EscudoRango color={l.c} size={34} /><b>{l.n}</b><Ico n="candado" size={14} />
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                  {pestanaRanked === "misiones" && (
                    <>
                      <h3>Misiones</h3>
                      <p className={styles.nota}>Próximamente: misiones diarias y semanales con recompensas propias. Por ahora, cada partida sigue sumando a tu Ranked y a {TEMA_PASE_PVP.titulo}.</p>
                    </>
                  )}
                  {pestanaRanked === "historial" && (
                    <>
                      <h3>Historial de partidas</h3>
                      <ul className={styles.partidas}>
                        {(info?.historial ?? []).length === 0 && <li className={styles.vacio}>Aún no terminas ninguna partida.</li>}
                        {(info?.historial ?? []).map((h, i) => <FilaHistorial key={i} h={h} />)}
                      </ul>
                    </>
                  )}
                </div>
              </div>
            )}

            {panel === "pase" && (
              <div className={styles.paseLayout}>
                {pestanaPase === "recompensas" ? (
                  <section className={styles.paseTabPanel} aria-label="Season rewards">
                    <div className={styles.paseProgressHead}>
                      <div>
                        <h3>Season rewards</h3>
                        <p>Unlock relics and cosmetics by earning Duel Points.</p>
                      </div>
                      <div className={styles.paseLevel}>
                        <b>LEVEL {nivelPase}/{NIVELES_PVP}</b>
                        <small>{puntos.toLocaleString("en-US")} PTS</small>
                      </div>
                    </div>
                    <div className={styles.paseProgressBar} role="progressbar" aria-label="Season progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progresoPase * 100)}>
                      <i style={{ width: String(Math.round(progresoPase * 100)) + "%" }} />
                    </div>
                    <div className={styles.paseCarril}>
                      <ol className={styles.paseFila} ref={filaPase}>
                        {NIVELES.map((n) => {
                          const reclamada = paseReclamados.includes(n.nivel);
                          const estadoPremio = estadoPremioPvp(n, puntos, reclamada);
                          const listo = estadoPremio !== "bloqueada";
                          return (
                            <li key={n.nivel} data-listo={listo || undefined} data-reclamada={reclamada || undefined} data-actual={n.nivel === nivelPase + 1 || undefined} data-rareza={n.pieza?.rarity}>
                              <span className={styles.paseN}>TIER {n.nivel}</span>
                              <PremioArte nivel={n} catalogo={catUi} base={miAvatar} />
                              <b>{n.kind === "coins" ? <>{n.monedas} <MonedaImg size={16} /></> : n.pieza?.name}</b>
                              <small>
                                {estadoPremio === "bloqueada" ? String(n.puntos) + " PTS" : estadoPremio === "obtenida" ? <span className={styles.paseClaimed}><Ico n="check" size={15} /> CLAIMED</span> : (
                                  <button
                                    type="button"
                                    className={styles.obtenerPremio}
                                    disabled={reclamandoPase !== null}
                                    onClick={() => void obtenerRecompensa(n.nivel)}
                                    aria-label={"Claim reward at level " + n.nivel}
                                  >
                                    {reclamandoPase === n.nivel ? "..." : "CLAIM"}
                                  </button>
                                )}
                              </small>
                            </li>
                          );
                        })}
                      </ol>
                    </div>
                  </section>
                ) : (
                  <section className={styles.paseTabPanel} aria-label="Arena quests">
                    <div className={styles.paseQuestHead}>
                      <div>
                        <h3>Quests</h3>
                        <p>Permanent arena milestones · progress from your real Duel stats.</p>
                      </div>
                      <span>{misionesPaseCompletadas}/{misionesPase.length} COMPLETE</span>
                    </div>
                    <div className={styles.paseQuestList}>
                      {misionesPase.map((m) => {
                        const progreso = Math.min(m.actual, m.objetivo);
                        const completada = m.actual >= m.objetivo;
                        return (
                          <article key={m.id} className={styles.paseQuest} data-completa={completada || undefined}>
                            <span className={styles.paseQuestIcon}><Ico n={m.icon} size={22} /></span>
                            <div className={styles.paseQuestMain}>
                              <div className={styles.paseQuestCopy}>
                                <b>{m.titulo}</b>
                                <p>{m.descripcion}</p>
                              </div>
                              <div className={styles.paseQuestTrack}>
                                <div><i style={{ width: String(Math.round((progreso / m.objetivo) * 100)) + "%" }} /></div>
                                <small>{progreso}/{m.objetivo}</small>
                              </div>
                            </div>
                            <span className={styles.paseQuestStatus}>{completada ? "COMPLETE" : "IN PROGRESS"}</span>
                          </article>
                        );
                      })}
                      <p className={styles.paseQuestNote}>These are lifetime milestones, not daily resets. Quest-specific rewards will be added when their server claim system is ready.</p>
                    </div>
                  </section>
                )}
              </div>
            )}
          </div>
        </div>
        </div>
      )}

      {error && (
        <div className={styles.velo}>
          <div className={styles.modal}>
            <header className={styles.modalTop}><h2>Arena de Duelos</h2></header>
            <div className={styles.cuerpo}>
              <p className={styles.nota}>{error.texto}</p>
              {error.login ? <a href="/login?next=/aprender/el-dorado/duelos" className={styles.btnVerde}>Iniciar sesión</a> : <button type="button" className={styles.btnVerde} onClick={() => window.location.reload()}>Reintentar</button>}
            </div>
          </div>
        </div>
      )}

      {vista === "transicion" && (
        <div className={styles.encontrada} role="status"><div><Ico n="espadas" size={72} /><h2>¡Partida encontrada!</h2><p>Prepárate: {partida?.modo}v{partida?.modo}</p></div></div>
      )}
      {vista === "juego" && pvp?.partida && (
        <Partida st={pvp} ahora={ahora} enviando={enviando} onResponder={(o) => void responder(o)} onVolver={() => void volverAlLobby()} ratingAntes={ratingAntes} ratingAhora={info?.yo.rating ?? null} />
      )}
    </main>
  );
}
