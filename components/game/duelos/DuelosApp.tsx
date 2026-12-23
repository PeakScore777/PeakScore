"use client";

import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { loadCatalog } from "@/lib/avatar/lpc-renderer";
import { sanitizeAvatarConfig, type AvatarConfig, type LpcCatalog } from "@/lib/avatar/lpc-catalog";
import { prepareActor, type ActorSprites } from "@/lib/game/sprites";
import { LobbyMotor } from "@/lib/game/duelos/lobby-motor";
import { EMOTES, PORTALES, type Portal } from "@/lib/game/duelos/lobby-mapa";
import { MODOS, rangoDe, type Rango } from "@/lib/game/duelos/rangos";
import { CHAT_MAX, crearLimitador, moderar, esOfensivo, limpiarMensaje } from "@/lib/game/duelos/chat";
import { conectarLobby, type EstadoRed, type JugadorLobby } from "@/lib/game/online/lobby-red";
import type { EstadoPortal } from "@/lib/game/duelos/lobby-arte";
import { Ico, EmoteIcono, EscudoRango, type NombreIconoDuelos } from "./iconos";
import Partida, { type PvpEstado } from "./Partida";
import styles from "./duelos.module.css";

type Miembro = { key: string; nombre: string; lider: boolean; yo: boolean };
type Info = {
  yo: { id: string; key: string; nombre: string; rating: number; partidas: number; victorias: number; derrotas: number; empates: number; rango: Rango };
  colas: Record<string, number>;
  ranking: { puesto: number; nombre: string; rating: number; victorias: number; derrotas: number; rango: string; yo: boolean }[];
  historial: { modo: number; resultado: "victoria" | "derrota" | "empate"; mis_puntos: number; fecha: string | null; motivo: string | null }[];
  grupo: null | { id: string; modo: number; soy_lider: boolean; lider_key: string; miembros: Miembro[] };
};
type PerfilAjeno = { nombre: string; rating: number; rango: Rango; partidas: number; victorias: number; derrotas: number; empates: number };
type Msg = { id: number; de: string; texto: string; canal: "global" | "grupo"; yo?: boolean; sistema?: boolean };
type Invitacion = { de: string; deNombre: string; token: string; modo: number; vence: number };
type Aviso = { id: number; tono: "ok" | "error" | "info"; texto: string };
type PanelId = "buscar" | "grupo" | "ranking" | "recompensas" | "historial" | "jugadores" | "perfil";

const MENU: { id: PanelId; etiqueta: string; icono: NombreIconoDuelos }[] = [
  { id: "buscar", etiqueta: "Buscar partida", icono: "espadas" },
  { id: "grupo", etiqueta: "Mi grupo", icono: "grupo" },
  { id: "ranking", etiqueta: "Ranking", icono: "trofeo" },
  { id: "recompensas", etiqueta: "Recompensas", icono: "cofre" },
  { id: "historial", etiqueta: "Historial", icono: "libro" },
];
const ENLACES = [
  { href: "/aprender/el-dorado", t: "El Dorado" },
  { href: "/aprender/el-dorado/clanes", t: "Clanes" },
  { href: "/aprender/el-dorado/duelos", t: "Duelos", activo: true },
  { href: "/aprender", t: "Aprende" },
  { href: "/explorador", t: "Explora" },
];

async function api<T>(url: string, body?: Record<string, unknown>): Promise<{ ok: boolean; status: number; data: T & { error?: string } }> {
  try {
    const res = await fetch(url, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : { cache: "no-store" });
    const data = (await res.json().catch(() => ({}))) as T & { error?: string };
    return { ok: res.ok, status: res.status, data };
  } catch {
    return { ok: false, status: 0, data: { error: "Sin conexión con el servidor." } as T & { error?: string } };
  }
}

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.max(0, s) % 60).padStart(2, "0")}`;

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
  const limitadorEmote = useRef(crearLimitador(1500, 5, 10_000));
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
  const [jugadores, setJugadores] = useState<JugadorLobby[]>([]);
  const [panel, setPanel] = useState<PanelId | null>(null);
  const [modoSel, setModoSel] = useState(1);
  const [cerca, setCerca] = useState<Portal | null>(null);
  const [chat, setChat] = useState<Msg[]>([]);
  const [canalChat, setCanalChat] = useState<"global" | "grupo">("global");
  const [textoChat, setTextoChat] = useState("");
  const [chatAbierto, setChatAbierto] = useState(true);
  const [invs, setInvs] = useState<Invitacion[]>([]);
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  const [perfil, setPerfil] = useState<PerfilAjeno | null>(null);
  const [saldo, setSaldo] = useState<number | null>(null);
  const [vista, setVista] = useState<null | "transicion" | "juego">(null);
  const [ahora, setAhora] = useState(() => Date.now());
  const [ratingAntes, setRatingAntes] = useState<number | null>(null);
  const aceptarRef = useRef<(i: Invitacion, silencioso?: boolean) => Promise<void>>(async () => {});
  const [enviando, setEnviando] = useState(false);
  const [tocar, setTocar] = useState(false);
  const [listoMotor, setListoMotor] = useState(false);
  const [segundosCola, setSegundosCola] = useState(0);
  const [emoteAbierto, setEmoteAbierto] = useState(false);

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
    const m = new LobbyMotor(canvas, { reducido, onCerca: (p) => setCerca(p), onPortal: (p) => { setModoSel(p.modo); setPanel("buscar"); }, onJugador: (id) => void verPerfil(id) });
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
        const meta = { nombre: datos.yo.nombre, rango: datos.yo.rango.nombre, rangoColor: datos.yo.rango.color, lider: Boolean(datos.grupo?.soy_lider), grupo: datos.grupo?.id ?? null };
        m.setYo(await spritesDe(avatar), meta);
        if (!vivo) return;
        red.current = conectarLobby({
          yo: { nombre: datos.yo.nombre, avatar, rango: meta.rango, rangoColor: meta.rangoColor, lider: meta.lider, grupo: meta.grupo },
          posicion: () => m.posicion(),
          grupoActual: () => infoRef.current?.grupo?.id ?? null,
          onJoin: (j) => {
            jugadoresRef.current.set(j.id, j);
            m.setRemote(j.id, { nombre: j.nombre, rango: j.rango, rangoColor: j.rangoColor, lider: j.lider, grupo: j.grupo });
            void spritesDe(j.avatar).then((sp) => { if (vivo && jugadoresRef.current.has(j.id)) m.setRemote(j.id, { nombre: j.nombre, rango: j.rango, rangoColor: j.rangoColor, lider: j.lider, grupo: j.grupo }, sp); });
            refrescarLista();
          },
          onUpdate: (j) => { jugadoresRef.current.set(j.id, j); m.setRemote(j.id, { nombre: j.nombre, rango: j.rango, rangoColor: j.rangoColor, lider: j.lider, grupo: j.grupo }); refrescarLista(); },
          onLeave: (id) => { jugadoresRef.current.delete(id); m.removeRemote(id); refrescarLista(); },
          onMove: (id, s) => m.pushRemote(id, s),
          onChat: (c) => { nuevoMsg({ de: c.nombre, texto: c.texto, canal: c.canal }); m.burbuja(c.id, { texto: c.texto }); },
          onEmote: (id, e) => m.burbuja(id, { emote: e }),
          onInvite: (i) => {
            const prev = previoGrupo.current;
            if (i.reagrupar && prev && prev.liderKey === i.de) { void aceptarRef.current({ ...i, vence: Date.now() + 60_000 }, true); return; }
            setInvs((l) => [...l.filter((x) => x.de !== i.de), { ...i, vence: Date.now() + 170_000 }]);
          },
          onEstado: (e) => { if (vivo) setEstadoRed(e); },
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

  // Estado de las colas en los portales
  useEffect(() => {
    if (!info || !motor.current) return;
    const mapa = new Map<number, EstadoPortal>();
    for (const p of PORTALES) {
      const esperando = Number(info.colas[p.modo] ?? 0);
      mapa.set(p.modo, { esperando, faltan: Math.max(0, p.jugadores - esperando), buscando: pvp?.cola?.modo === p.modo, cerca: false });
    }
    motor.current.setPortales(mapa);
  }, [info, pvp?.cola?.modo, listoMotor]);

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
    setPanel("grupo");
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
  }, [textoChat, canalChat, avisar, nuevoMsg]);

  const emote = useCallback((id: string) => {
    if (limitadorEmote.current.intentar() > 0) return;
    motor.current?.burbuja("yo", { emote: id });
    red.current?.emote(id);
    setEmoteAbierto(false);
  }, []);

  // El chat se desplaza solo al último mensaje
  const listaChat = useRef<HTMLUListElement>(null);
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
  const modoInfo = MODOS.find((m) => m.modo === (grupo ? grupo.modo : modoSel)) ?? MODOS[0];
  const enColaModo = cola?.modo ?? 0;
  const jugadoresFuera = jugadores.filter((j) => !grupo?.miembros.some((m) => m.key === j.id));
  const conectados = jugadores.length + 1;
  const canalEfectivo = grupo ? canalChat : "global";
  const mensajesVisibles = chat.filter((m) => m.canal === canalEfectivo);
  const siguienteRango = rango.hasta !== null ? Math.max(0, rango.hasta - (info?.yo.rating ?? 1000)) : 0;

  return (
    <main ref={pagina} className={styles.page} style={{ height: `calc(100dvh - ${arriba}px)` }}>
      <canvas ref={lienzo} className={styles.lienzo} aria-label="Arena de Duelos: plaza multijugador" role="img" />
      {!listoMotor && !error && <div className={styles.cargando}><span className={styles.spinner} aria-hidden="true" /><p>Armando la plaza…</p></div>}

      {/* Barra superior */}
      <header className={styles.barra}>
        <nav className={styles.enlaces} aria-label="Secciones">
          {ENLACES.map((e) => <Link key={e.t} href={e.href} className={styles.enlace} data-activo={e.activo || undefined}>{e.t}</Link>)}
        </nav>
        <div className={styles.moneda} title="Tus PeakCoins"><span className={styles.monedaIco} aria-hidden="true" />{saldo === null ? "—" : saldo.toLocaleString("es-CO")}</div>
      </header>

      {/* Título */}
      <div className={styles.titulo}>
        <span className={styles.tituloIco}><Ico n="espadas" size={30} /></span>
        <div><h1>Arena de Duelos</h1><p>Lobby multijugador</p></div>
      </div>

      {/* Menú izquierdo */}
      <nav className={styles.menu} aria-label="Duelos">
        {MENU.map((m) => (
          <button key={m.id} type="button" className={styles.menuBtn} data-activo={panel === m.id || undefined} data-primario={m.id === "buscar" || undefined} onClick={() => { setPanel(panel === m.id ? null : m.id); if (m.id === "buscar") setModoSel(grupo?.modo ?? cerca?.modo ?? modoSel); }}>
            <span className={styles.menuIco}><Ico n={m.icono} size={24} /></span><span className={styles.menuTxt}>{m.etiqueta}</span>
            {m.id === "grupo" && grupo && <i className={styles.menuPunto}>{grupo.miembros.length}</i>}
          </button>
        ))}
        <button type="button" className={styles.menuBtn} data-activo={panel === "jugadores" || undefined} onClick={() => setPanel(panel === "jugadores" ? null : "jugadores")}>
          <span className={styles.menuIco}><Ico n="jugadores" size={24} /></span><span className={styles.menuTxt}>Jugadores</span><i className={styles.menuPunto}>{conectados}</i>
        </button>
      </nav>

      {/* Temporada y rango */}
      <aside className={styles.rango} aria-label="Tu rango">
        <div className={styles.rangoTop}><EscudoRango color={rango.color} size={46} /><div><h2>Temporada inaugural</h2><p>Rango: <b style={{ color: rango.color }}>{rango.nombre}</b></p></div></div>
        <div className={styles.barraRango} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(rango.progreso * 100)} aria-label="Progreso de rango"><i style={{ width: `${Math.round(rango.progreso * 100)}%`, background: rango.color }} /><span>{info?.yo.rating ?? "—"} / {rango.hasta ?? "máx."}</span></div>
        {rango.siguiente && <p className={styles.rangoNota}>Te faltan {siguienteRango} puntos para {rango.siguiente}.</p>}
        <div className={styles.record}><span><b>{info?.yo.victorias ?? 0}</b> victorias</span><span><b>{info?.yo.derrotas ?? 0}</b> derrotas</span><span><b>{info?.yo.empates ?? 0}</b> empates</span></div>
        <button type="button" className={styles.recompensasMini} onClick={() => setPanel("recompensas")}><Ico n="cofre" size={20} /> Recompensas de temporada</button>
      </aside>

      {/* Estado de búsqueda */}
      {cola && (
        <div className={styles.buscando} role="status">
          <span className={styles.pulso} aria-hidden="true" />
          <div><b>Buscando {cola.modo}v{cola.modo}</b><small>{cola.en_cola} de {cola.modo * 2} jugadores · {mmss(segundosCola)}</small></div>
          <button type="button" onClick={() => void cancelar()}><Ico n="cerrar" size={16} /> Cancelar</button>
        </div>
      )}

      {/* Aviso de portal cercano */}
      {cerca && !panel && !cola && vista === null && (
        <div className={styles.cerca} style={{ ["--c" as string]: cerca.color }}>
          <div><b>{cerca.nombre}</b><span>{cerca.titulo}</span></div>
          <button type="button" className={styles.btnOro} onClick={() => { setModoSel(cerca.modo); setPanel("buscar"); }}>{tocar ? "Abrir" : "Entrar (E)"}</button>
        </div>
      )}

      {/* Invitaciones */}
      {invs.length > 0 && (
        <div className={styles.invitaciones}>
          {invs.map((i) => (
            <div key={i.de} className={styles.invitacion}>
              <Ico n="grupo" size={22} /><p><b>{i.deNombre}</b> te invita a su grupo {i.modo}v{i.modo}</p>
              <button type="button" className={styles.btnJade} onClick={() => void aceptarInvitacion(i)}>Aceptar</button>
              <button type="button" className={styles.btnGris} onClick={() => setInvs((l) => l.filter((x) => x.de !== i.de))}>Rechazar</button>
            </div>
          ))}
        </div>
      )}

      {/* Avisos */}
      <div className={styles.avisos} aria-live="polite">{avisos.map((a) => <div key={a.id} className={styles.aviso} data-tono={a.tono}>{a.texto}</div>)}</div>

      {/* Conexión */}
      {estadoRed.estado !== "dentro" && !error && (
        <div className={styles.conexion} data-estado={estadoRed.estado} role="status">
          {estadoRed.estado === "lleno" ? estadoRed.mensaje : estadoRed.estado === "reconectando" ? "Reconectando con el lobby…" : estadoRed.estado === "error" ? estadoRed.mensaje : "Conectando con otros jugadores…"}
        </div>
      )}

      {/* Chat */}
      <section className={styles.chat} data-abierto={chatAbierto || undefined} aria-label="Chat">
        <div className={styles.chatTabs}>
          <button type="button" data-activo={canalEfectivo === "global" || undefined} onClick={() => setCanalChat("global")}>Global</button>
          <button type="button" data-activo={canalEfectivo === "grupo" || undefined} disabled={!grupo} onClick={() => setCanalChat("grupo")}>Grupo</button>
          <button type="button" className={styles.chatToggle} onClick={() => setChatAbierto((v) => !v)} aria-label={chatAbierto ? "Ocultar chat" : "Mostrar chat"}><Ico n="chat" size={18} /></button>
        </div>
        {chatAbierto && (
          <>
            <ul ref={listaChat} className={styles.chatLista}>
              {mensajesVisibles.length === 0 && <li className={styles.chatVacio}>{canalEfectivo === "grupo" ? "Aquí habla tu grupo." : "Saluda a la plaza. Los mensajes no se guardan."}</li>}
              {mensajesVisibles.map((m) => <li key={m.id} data-yo={m.yo || undefined}><b>{m.de}:</b> {m.texto}</li>)}
            </ul>
            <form className={styles.chatForm} onSubmit={enviarChat}>
              <input value={textoChat} onChange={(e) => setTextoChat(e.target.value)} maxLength={CHAT_MAX} placeholder="Escribe un mensaje…" aria-label="Mensaje" autoComplete="off" />
              <button type="submit" aria-label="Enviar"><Ico n="enviar" size={20} /></button>
            </form>
          </>
        )}
      </section>

      {/* Emotes */}
      <div className={styles.emotes} data-abierto={emoteAbierto || undefined}>
        {EMOTES.map((e) => <button key={e.id} type="button" onClick={() => emote(e.id)} aria-label={e.nombre} title={e.nombre}><EmoteIcono id={e.id} size={32} /></button>)}
      </div>
      <button type="button" className={styles.emotesToggle} onClick={() => setEmoteAbierto((v) => !v)} aria-label="Emotes"><EmoteIcono id="risa" size={30} /></button>

      {/* Contador */}
      <div className={styles.contador}><span className={styles.punto} data-estado={estadoRed.estado} />Jugadores en lobby: <b>{conectados}</b></div>

      {/* Joystick */}
      {tocar && vista === null && (
        <div ref={joyRef} className={styles.joystick} onPointerDown={(e) => { (e.target as Element).setPointerCapture?.(e.pointerId); moverJoy(e); }} onPointerMove={(e) => { if (e.buttons || e.pointerType === "touch") moverJoy(e); }} onPointerUp={soltarJoy} onPointerCancel={soltarJoy} aria-label="Mover personaje">
          <i style={{ transform: `translate(${joyPos.x * 28}px, ${joyPos.y * 28}px)` }} />
        </div>
      )}

      {/* Paneles */}
      {panel && (
        <div className={styles.panelCaja} role="dialog" aria-label="Panel">
          <div className={styles.panel}>
            <button type="button" className={styles.cerrar} onClick={() => setPanel(null)} aria-label="Cerrar"><Ico n="cerrar" size={20} /></button>

            {panel === "buscar" && (
              <>
                <h2>Buscar partida</h2>
                <p className={styles.nota}>Tu rango: <b style={{ color: rango.color }}>{rango.nombre}</b> · {info?.yo.rating ?? "—"} puntos</p>
                <div className={styles.modos} role="radiogroup" aria-label="Modalidad">
                  {MODOS.map((m) => (
                    <button key={m.modo} type="button" role="radio" aria-checked={modoInfo.modo === m.modo} disabled={Boolean(grupo) && !soyLider} style={{ ["--c" as string]: m.color }}
                      onClick={() => { if (grupo) { if (soyLider && m.modo >= 2) void accionDuelos({ accion: "modo", modo: m.modo }, `Modalidad ${m.nombre}.`); } else setModoSel(m.modo); }}>
                      <b>{m.nombre}</b><span>{m.titulo}</span><small>{Number(info?.colas[m.modo] ?? 0)}/{m.jugadores} en cola</small>
                    </button>
                  ))}
                </div>
                <p className={styles.nota}>Preguntas Saber 11 contra jugadores reales: misma pregunta para todos y el reloj lo marca el servidor. El nivel, las PeakCoins y los cosméticos no dan ventaja.</p>
                {grupo && <p className={styles.nota}>Grupo de {grupo.miembros.length} · {soyLider ? "Tú eliges la modalidad y buscas." : "El líder elige la modalidad y busca."}</p>}
                {cola ? (
                  <button type="button" className={styles.btnGris} onClick={() => void cancelar()}>Cancelar búsqueda {cola.modo}v{cola.modo}</button>
                ) : (
                  <button type="button" className={styles.btnOro} disabled={Boolean(grupo) && !soyLider} onClick={() => void buscar(modoInfo.modo)}>
                    <Ico n="espadas" size={22} /> Buscar partida {modoInfo.nombre}
                  </button>
                )}
                {enColaModo > 0 && <p className={styles.nota}>Ya buscas {enColaModo}v{enColaModo}. Puedes seguir paseando por la plaza.</p>}
                {!grupo && modoInfo.modo >= 2 && <button type="button" className={styles.btnLinea} onClick={() => void accionPvp({ accion: "grupo", grupo: "crear", modo: modoInfo.modo }, "Grupo creado. Invita a tus amigos.").then(() => setPanel("grupo"))}><Ico n="grupo" size={20} /> Crear grupo {modoInfo.nombre}</button>}
              </>
            )}

            {panel === "grupo" && (
              <>
                <h2>Mi grupo</h2>
                {grupo ? (
                  <>
                    <p className={styles.nota}>{grupo.miembros.length} de {grupo.modo} jugadores · {MODOS.find((m) => m.modo === grupo.modo)?.nombre}</p>
                    <ul className={styles.lista}>
                      {grupo.miembros.map((m) => (
                        <li key={m.key} data-yo={m.yo || undefined}>
                          <span className={styles.avatarLetra}>{m.nombre.slice(0, 1).toUpperCase()}</span>
                          <span className={styles.liNombre}>{m.nombre}{m.yo ? " (tú)" : ""}</span>
                          {m.lider && <span className={styles.etiquetaLider}><Ico n="corona" size={14} /> Líder</span>}
                          {soyLider && !m.yo && <button type="button" className={styles.btnIco} aria-label={`Expulsar a ${m.nombre}`} title="Expulsar" onClick={() => void accionDuelos({ accion: "expulsar", key: m.key }, `${m.nombre} salió del grupo.`)}><Ico n="expulsar" size={18} /></button>}
                        </li>
                      ))}
                    </ul>
                    {soyLider && grupo.miembros.length < grupo.modo && (
                      <>
                        <h3>Invitar jugadores</h3>
                        <ul className={styles.lista}>
                          {jugadoresFuera.length === 0 && <li className={styles.vacio}>No hay más jugadores en la plaza ahora mismo.</li>}
                          {jugadoresFuera.map((j) => (
                            <li key={j.id}><span className={styles.avatarLetra}>{j.nombre.slice(0, 1).toUpperCase()}</span><span className={styles.liNombre}>{j.nombre}<small>{j.rango ?? ""}</small></span>
                              <button type="button" className={styles.btnSmall} onClick={() => void invitar(j)}>Invitar</button></li>
                          ))}
                        </ul>
                      </>
                    )}
                    <div className={styles.fila}>
                      {soyLider && <button type="button" className={styles.btnOro} disabled={Boolean(cola)} onClick={() => void buscar(grupo.modo)}>Buscar {grupo.modo}v{grupo.modo}</button>}
                      <button type="button" className={styles.btnGris} onClick={() => void accionPvp({ accion: "grupo", grupo: "salir" }, "Saliste del grupo.")}><Ico n="salir" size={18} /> Salir</button>
                    </div>
                  </>
                ) : (
                  <>
                    <p className={styles.nota}>Un grupo entra junto a la cola. Elige la modalidad y crea el grupo; después invita a quien veas en la plaza.</p>
                    <div className={styles.modosCortos}>
                      {MODOS.filter((m) => m.modo >= 2).map((m) => <button key={m.modo} type="button" style={{ ["--c" as string]: m.color }} onClick={() => void accionPvp({ accion: "grupo", grupo: "crear", modo: m.modo }, `Grupo ${m.nombre} creado.`)}>{m.nombre}</button>)}
                    </div>
                  </>
                )}
              </>
            )}

            {panel === "ranking" && (
              <>
                <h2>Ranking</h2>
                <ol className={styles.ranking}>
                  {(info?.ranking ?? []).length === 0 && <li className={styles.vacio}>Todavía no hay partidas jugadas. Sé el primero.</li>}
                  {(info?.ranking ?? []).map((r) => (
                    <li key={r.puesto} data-yo={r.yo || undefined}><span className={styles.puesto}>{r.puesto}</span><span className={styles.liNombre}>{r.nombre}<small>{r.rango}</small></span><b>{r.rating}</b><small>{r.victorias}V · {r.derrotas}D</small></li>
                  ))}
                </ol>
              </>
            )}

            {panel === "recompensas" && (
              <>
                <h2>Recompensas de temporada</h2>
                <p className={styles.nota}>Las recompensas de temporada todavía no están activas. Lo que sí cuenta hoy: tu rating sube y baja con cada partida y el honor de tu clan crece al jugar.</p>
                <div className={styles.premios}>
                  {["Cofre de temporada", "Medalla de liga", "Corona del campeón", "Gema de arena"].map((n) => <div key={n} className={styles.premio}><Ico n="candado" size={26} /><span>{n}</span><small>Próximamente</small></div>)}
                </div>
              </>
            )}

            {panel === "historial" && (
              <>
                <h2>Historial</h2>
                <ul className={styles.lista}>
                  {(info?.historial ?? []).length === 0 && <li className={styles.vacio}>Aún no terminas ninguna partida.</li>}
                  {(info?.historial ?? []).map((h, i) => (
                    <li key={i} data-r={h.resultado}><span className={styles.resChip} data-r={h.resultado}>{h.resultado === "victoria" ? "Victoria" : h.resultado === "derrota" ? "Derrota" : "Empate"}</span><span className={styles.liNombre}>{h.modo}v{h.modo}{h.motivo === "abandono" ? <small>Un equipo abandonó</small> : <small>{h.mis_puntos} pts</small>}</span><small>{h.fecha ? new Date(h.fecha).toLocaleDateString("es-CO", { day: "numeric", month: "short" }) : ""}</small></li>
                  ))}
                </ul>
              </>
            )}

            {panel === "jugadores" && (
              <>
                <h2>Jugadores conectados ({conectados})</h2>
                <ul className={styles.lista}>
                  <li data-yo><span className={styles.avatarLetra}>{(info?.yo.nombre ?? "T").slice(0, 1).toUpperCase()}</span><span className={styles.liNombre}>{info?.yo.nombre ?? "Tú"} (tú)<small>{rango.nombre}</small></span></li>
                  {jugadores.map((j) => (
                    <li key={j.id}><span className={styles.avatarLetra}>{j.nombre.slice(0, 1).toUpperCase()}</span><span className={styles.liNombre}>{j.nombre}<small>{j.rango ?? ""}{j.grupo ? " · en grupo" : ""}</small></span>
                      <button type="button" className={styles.btnIco} aria-label={`Ver perfil de ${j.nombre}`} onClick={() => { setPerfil(null); setPanel("perfil"); void api<PerfilAjeno>(`/api/el-dorado/duelos?perfil=${encodeURIComponent(j.id)}`).then((r) => { if (r.ok) setPerfil({ ...r.data, nombre: j.nombre }); }); }}><Ico n="ojo" size={18} /></button>
                      {soyLider && grupo && grupo.miembros.length < grupo.modo && !grupo.miembros.some((m) => m.key === j.id) && <button type="button" className={styles.btnSmall} onClick={() => void invitar(j)}>Invitar</button>}
                    </li>
                  ))}
                </ul>
              </>
            )}

            {panel === "perfil" && (
              <>
                <h2>Perfil</h2>
                {!perfil ? <p className={styles.nota}>Cargando…</p> : (
                  <div className={styles.perfil}>
                    <EscudoRango color={perfil.rango.color} size={72} />
                    <h3>{perfil.nombre}</h3>
                    <p style={{ color: perfil.rango.color }}><b>{perfil.rango.nombre}</b> · {perfil.rating}</p>
                    <div className={styles.record}><span><b>{perfil.victorias}</b> victorias</span><span><b>{perfil.derrotas}</b> derrotas</span><span><b>{perfil.empates}</b> empates</span></div>
                    <p className={styles.nota}>{perfil.partidas} partidas jugadas</p>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* Error */}
      {error && (
        <div className={styles.panelCaja}>
          <div className={styles.panel}>
            <h2>Arena de Duelos</h2>
            <p className={styles.nota}>{error.texto}</p>
            {error.login ? <Link href="/login?next=/aprender/el-dorado/duelos" className={styles.btnOro}>Iniciar sesión</Link> : <button type="button" className={styles.btnOro} onClick={() => window.location.reload()}>Reintentar</button>}
          </div>
        </div>
      )}

      {/* Partida encontrada */}
      {vista === "transicion" && (
        <div className={styles.encontrada} role="status"><div><Ico n="espadas" size={72} /><h2>¡Partida encontrada!</h2><p>Prepárate: {partida?.modo}v{partida?.modo}</p></div></div>
      )}
      {vista === "juego" && pvp?.partida && (
        <Partida st={pvp} ahora={ahora} enviando={enviando} onResponder={(o) => void responder(o)} onVolver={() => void volverAlLobby()} ratingAntes={ratingAntes} ratingAhora={info?.yo.rating ?? null} />
      )}
    </main>
  );
}
