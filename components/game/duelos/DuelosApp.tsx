"use client";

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
import { Ico, EmoteIcono, EscudoRango } from "./iconos";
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
type Modal = "stats" | "invitar" | "ranked" | "perfil";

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
  const [panel, setPanel] = useState<Modal | null>(null);
  const [pestana, setPestana] = useState<"rango" | "pase">("rango");
  const [lista, setLista] = useState(false);
  const [busqueda, setBusqueda] = useState("");
  const portalRef = useRef<(modo: number) => void>(() => {});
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

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== "Tab" || e.ctrlKey || e.altKey || e.metaKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return;
      e.preventDefault();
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
    const m = new LobbyMotor(canvas, { reducido, onCerca: (p) => setCerca(p), onPortal: (p) => { setModoSel(p.modo); portalRef.current(p.modo); }, onJugador: (id) => void verPerfil(id) });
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
  const modoActivo = grupo ? grupo.modo : modoSel;
  const modoInfo = MODOS.find((m) => m.modo === modoActivo) ?? MODOS[0];
  const yo = info?.yo;
  const canalEfectivo = grupo ? canalChat : "global";
  const mensajesVisibles = chat.filter((m) => m.canal === canalEfectivo);
  const conectados = jugadores.length + 1;
  const puntosPase = yo ? yo.victorias * 3 + yo.empates * 2 + yo.derrotas : 0;
  const PASE_NIVELES = 10;
  const PASE_PASO = 8;
  const nivelPase = Math.min(PASE_NIVELES, Math.floor(puntosPase / PASE_PASO));
  const progresoPase = nivelPase >= PASE_NIVELES ? 1 : (puntosPase % PASE_PASO) / PASE_PASO;
  const miembros = grupo?.miembros ?? (yo ? [{ key: yo.key, nombre: yo.nombre, lider: true, yo: true }] : []);
  const casillas = Array.from({ length: Math.max(1, modoActivo) }, (_, i) => miembros[i] ?? null);
  const filtrados = jugadores.filter((j) => !grupo?.miembros.some((m) => m.key === j.id) && j.nombre.toLowerCase().includes(busqueda.trim().toLowerCase()));

  useEffect(() => {
    portalRef.current = (modo: number) => {
      const g = infoRef.current?.grupo;
      if (g && !g.soy_lider) { avisar("info", "Solo el líder del grupo busca partida."); return; }
      if (g && g.modo !== modo) { avisar("info", `Tu grupo juega ${g.modo}v${g.modo}.`); return; }
      if (modo >= 2 && !g) setModoSel(modo);
      void buscar(modo);
    };
  }, [buscar, avisar]);

  const elegirModo = (m: number) => {
    if (cola) return;
    if (grupo) {
      if (!soyLider) return avisar("info", "El líder elige la modalidad.");
      if (m < 2) return avisar("info", "Para 1v1 sal primero del grupo.");
      void accionDuelos({ accion: "modo", modo: m }, `Modalidad ${m}v${m}.`);
    } else setModoSel(m);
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
    void api<PerfilAjeno>(`/api/el-dorado/duelos?perfil=${encodeURIComponent(j.id)}`).then((r) => { if (r.ok) setPerfil({ ...r.data, nombre: j.nombre }); else { setPanel(null); avisar("error", r.data.error ?? "No se pudo abrir ese perfil."); } });
  };

  const wlr = (v: number, d: number) => (d === 0 ? v.toFixed(1) : (v / d).toFixed(1));

  return (
    <main ref={pagina} className={styles.page} style={{ height: `calc(100dvh - ${arriba}px)` }}>
      <canvas ref={lienzo} className={styles.lienzo} aria-label="Arena de Duelos: plaza multijugador" role="img" />
      {!listoMotor && !error && <div className={styles.cargando}><span className={styles.spinner} aria-hidden="true" /><p>Armando la plaza…</p></div>}

      {/* Chat arriba a la izquierda, como en Roblox */}
      <section className={styles.chat} data-abierto={chatAbierto || undefined} aria-label="Chat">
        <div className={styles.chatTabs}>
          <button type="button" data-activo={canalEfectivo === "global" || undefined} onClick={() => { setCanalChat("global"); setChatAbierto(true); }}>Aquí</button>
          <button type="button" data-activo={canalEfectivo === "grupo" || undefined} disabled={!grupo} onClick={() => { setCanalChat("grupo"); setChatAbierto(true); }}>Grupo</button>
          <button type="button" className={styles.chatToggle} onClick={() => setChatAbierto((v) => !v)} aria-label={chatAbierto ? "Ocultar chat" : "Mostrar chat"}><Ico n="chat" size={18} /></button>
        </div>
        {chatAbierto && (
          <>
            <ul ref={listaChat} className={styles.chatLista}>
              {mensajesVisibles.length === 0 && <li className={styles.chatVacio}>{canalEfectivo === "grupo" ? "Aquí habla tu grupo." : "Saluda a todos los que están jugando."}</li>}
              {mensajesVisibles.map((m) => <li key={m.id} data-yo={m.yo || undefined}><b>{m.de}:</b> {m.texto}</li>)}
            </ul>
            <form className={styles.chatForm} onSubmit={enviarChat}>
              <input value={textoChat} onChange={(e) => setTextoChat(e.target.value)} maxLength={CHAT_MAX} placeholder="Para chatear, haz clic aquí" aria-label="Mensaje" autoComplete="off" />
              <button type="submit" aria-label="Enviar"><Ico n="enviar" size={20} /></button>
            </form>
          </>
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
      <nav className={styles.rail} aria-label="Accesos">
        <div className={styles.moneda} title="Tus PeakCoins"><span className={styles.monedaIco} aria-hidden="true" />{saldo === null ? "—" : saldo.toLocaleString("es-CO")}</div>
        <button type="button" className={styles.pase} onClick={() => { setPestana("pase"); setPanel("ranked"); }}>
          <span className={styles.paseIco}><Ico n="cofre" size={26} /></span>
          <span className={styles.paseTxt}><b>Pase de temporada</b><small>Gratis · Nivel {nivelPase}/{PASE_NIVELES}</small><i><u style={{ width: `${Math.round(progresoPase * 100)}%` }} /></i></span>
        </button>
        <div className={styles.fichas}>
          <a href="/aprender/el-dorado/clanes" className={styles.ficha} data-tono="clan"><Ico n="escudo" size={30} /><span>CLAN</span></a>
          <button type="button" className={styles.ficha} data-tono="ranked" onClick={() => { setPestana("rango"); setPanel("ranked"); }}><EscudoRango color={rango.color} size={30} /><span>RANKED</span></button>
          <button type="button" className={styles.ficha} data-tono="emote" data-activo={emoteAbierto || undefined} onClick={() => setEmoteAbierto((v) => !v)}><EmoteIcono id="saludo" size={30} /><span>EMOTE</span></button>
        </div>
        {emoteAbierto && (
          <div className={styles.emotes}>
            {EMOTES.map((e) => <button key={e.id} type="button" onClick={() => emote(e.id)} aria-label={e.nombre} title={e.nombre}><EmoteIcono id={e.id} size={34} /></button>)}
          </div>
        )}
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
              <span className={styles.letra}>{m.nombre.slice(0, 1).toUpperCase()}</span>
              {m.lider && grupo && <i className={styles.coronita}><Ico n="corona" size={13} /></i>}
              {soyLider && !m.yo && <button type="button" className={styles.equis} aria-label={`Expulsar a ${m.nombre}`} onClick={() => void accionDuelos({ accion: "expulsar", key: m.key }, `${m.nombre} salió del grupo.`)}><Ico n="cerrar" size={12} /></button>}
              <small>{m.yo ? "Tú" : m.nombre.split(" ")[0]}</small>
            </div>
          ) : (
            <button key={`v${i}`} type="button" className={styles.casilla} data-vacia onClick={() => void masJugadores()} disabled={Boolean(cola) || Boolean(grupo && !soyLider)} aria-label="Invitar jugador"><Ico n="mas" size={26} /></button>
          ))}
          {grupo && <button type="button" className={styles.salirGrupo} onClick={() => void accionPvp({ accion: "grupo", grupo: "salir" }, "Saliste del grupo.")}><Ico n="salir" size={16} /> Salir</button>}
        </div>
        <div className={styles.modos} role="radiogroup" aria-label="Modalidad">
          {MODOS.map((m) => (
            <button key={m.modo} type="button" role="radio" aria-checked={modoActivo === m.modo} style={{ ["--c" as string]: m.color }} onClick={() => elegirModo(m.modo)} disabled={Boolean(cola)}>
              {m.nombre}<small>{Number(info?.colas[m.modo] ?? 0)}/{m.jugadores}</small>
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
        <div className={styles.velo} role="dialog" aria-modal="true" onClick={(e) => { if (e.target === e.currentTarget) setPanel(null); }}>
          <div className={styles.modal} data-ancho={panel === "ranked" ? "grande" : undefined}>
            <header className={styles.modalTop}>
              <h2>{panel === "stats" ? "Mis estadísticas" : panel === "invitar" ? "Invitar al grupo" : panel === "ranked" ? "Ranked" : perfil?.nombre ?? "Jugador"}</h2>
              {panel === "ranked" && <span className={styles.temporada}>Temporada inaugural</span>}
              <button type="button" className={styles.equisRoja} onClick={() => setPanel(null)} aria-label="Cerrar"><Ico n="cerrar" size={22} /></button>
            </header>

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
                  {(info?.historial ?? []).map((h, i) => (
                    <li key={i} data-r={h.resultado}><span>{h.modo}v{h.modo}</span><b>{h.resultado === "victoria" ? "Victoria" : h.resultado === "derrota" ? "Derrota" : "Empate"}</b><small>{h.motivo === "abandono" ? "Abandono" : `${h.mis_puntos} pts`}</small><small>{h.fecha ? new Date(h.fecha).toLocaleDateString("es-CO", { day: "numeric", month: "short" }) : ""}</small></li>
                  ))}
                </ul>
              </div>
            )}

            {panel === "perfil" && (
              <div className={styles.cuerpo}>
                {!perfil ? <p className={styles.nota}>Cargando…</p> : (
                  <>
                    <div className={styles.cabeza}><EscudoRango color={perfil.rango.color} size={64} /><div><h3>{perfil.nombre}</h3><p style={{ color: perfil.rango.color }}><b>{perfil.rango.nombre}</b> · {perfil.rating} puntos</p></div></div>
                    <div className={styles.cifras}>
                      <div><b>{perfil.victorias}</b><span>Victorias</span></div>
                      <div><b>{perfil.derrotas}</b><span>Derrotas</span></div>
                      <div><b>{perfil.partidas}</b><span>Partidas</span></div>
                      <div><b>{wlr(perfil.victorias, perfil.derrotas)}</b><span>V/D</span></div>
                    </div>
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
                    <li key={j.id}><span className={styles.letra}>{j.nombre.slice(0, 1).toUpperCase()}</span><span className={styles.liNombre}>{j.nombre}<small>{j.rango ?? ""}</small></span>
                      <button type="button" className={styles.btnVerde} disabled={!grupo || grupo.miembros.length >= grupo.modo} onClick={() => void invitar(j)}>Invitar</button></li>
                  ))}
                </ul>
              </div>
            )}

            {panel === "ranked" && yo && (
              <div className={styles.rankedGrid}>
                <nav className={styles.rankedMenu}>
                  <button type="button" data-activo={pestana === "rango" || undefined} onClick={() => setPestana("rango")}>Mi rango</button>
                  <button type="button" data-activo={pestana === "pase" || undefined} onClick={() => setPestana("pase")}>Pase gratis</button>
                  <button type="button" onClick={() => { setPanel(null); }}>Jugar</button>
                </nav>
                {pestana === "rango" ? (
                  <div className={styles.cuerpo}>
                    <div className={styles.cabeza}><EscudoRango color={rango.color} size={76} /><div><h3>{rango.nombre}</h3><p>{yo.rating} puntos{rango.siguiente ? ` · faltan ${Math.max(0, (rango.hasta ?? yo.rating) - yo.rating)} para ${rango.siguiente}` : ""}</p></div></div>
                    <div className={styles.barra} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(rango.progreso * 100)}><i style={{ width: `${Math.round(rango.progreso * 100)}%`, background: rango.color }} /></div>
                    <div className={styles.rejilla}>
                      {MODOS.map((m) => (
                        <button key={m.modo} type="button" style={{ ["--c" as string]: m.color }} onClick={() => { elegirModo(m.modo); setPanel(null); }}>
                          <b>{m.nombre}</b><span>{m.titulo}</span><small>{Number(info?.colas[m.modo] ?? 0)}/{m.jugadores} en cola</small>
                        </button>
                      ))}
                    </div>
                    <p className={styles.nota}>Toda partida de Duelos cuenta para tu rango. El servidor calcula el resultado y el rating.</p>
                  </div>
                ) : (
                  <div className={styles.cuerpo}>
                    <p className={styles.nota}>Pase gratis: avanzas jugando (3 puntos por victoria, 2 por empate, 1 por derrota). Tienes {puntosPase} puntos.</p>
                    <ol className={styles.pasePistas}>
                      {Array.from({ length: PASE_NIVELES }, (_, i) => i + 1).map((n) => (
                        <li key={n} data-listo={n <= nivelPase || undefined}>
                          <span className={styles.paseN}>{n}</span>
                          <Ico n={n <= nivelPase ? "check" : "candado"} size={20} />
                          <small>{n <= nivelPase ? "Alcanzado" : `${n * PASE_PASO} pts`}</small>
                        </li>
                      ))}
                    </ol>
                    <p className={styles.nota}>Las recompensas del pase todavía no se pueden reclamar: se activarán con la primera temporada. Tu progreso ya cuenta.</p>
                  </div>
                )}
              </div>
            )}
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
