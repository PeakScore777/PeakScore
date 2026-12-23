"use client";

import type { RealtimeChannel } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase/browser";
import { EMOTE_IDS } from "@/lib/game/duelos/lobby-mapa";
import { moderar } from "@/lib/game/duelos/chat";

/**
 * Red del lobby de Duelos sobre el mismo Realtime privado de El Dorado:
 * el servidor reparte a cada jugador en una instancia con cupo (/api/el-dorado/mundo)
 * y el canal `eldorado:<n>` solo deja entrar a quien tiene sesión ahí (RLS).
 *
 * - Presence: quién está en el lobby y cómo se ve (una vez al entrar o al cambiar el rango/grupo).
 * - Broadcast `lobby-pos`: posición a 4 Hz como máximo y solo si cambió (quieto: un latido cada 5 s).
 * - Broadcast `lobby`: chat, emotes e invitaciones. Efímeros; nada se guarda ni da recompensas.
 * - Si el canal se cae, reintenta con espera creciente (y al volver la red) y limpia a quien se fue.
 */
export type MetaLobby = { nombre: string; avatar: unknown; rango?: string; rangoColor?: string; lider?: boolean; grupo?: string | null; portal?: number | null; lado?: 0 | 1 | null; racha?: number };
export type JugadorLobby = MetaLobby & { id: string };
export type EstadoRed = { estado: "conectando" | "dentro" | "reconectando" | "lleno" | "error"; instancia?: number; conectados?: number; mensaje?: string };
export type PosLobby = { x: number; y: number; dir: number; moving: boolean; running: boolean };

type Opts = {
  yo: MetaLobby;
  posicion: () => PosLobby | null;
  grupoActual: () => string | null;
  onJoin: (j: JugadorLobby) => void;
  onUpdate: (j: JugadorLobby) => void;
  onLeave: (id: string) => void;
  onMove: (id: string, s: PosLobby) => void;
  onChat: (m: { id: string; nombre: string; texto: string; canal: "global" | "grupo" }) => void;
  onEmote: (id: string, emote: string) => void;
  onInvite: (i: { de: string; deNombre: string; token: string; modo: number; reagrupar: boolean }) => void;
  onEstado: (e: EstadoRed) => void;
};

const SEND_MS = 250;
const IDLE_MS = 5000;
const BEAT_MS = 30_000;
const SALA = "duelos";

export function conectarLobby(opts: Opts) {
  let channel: RealtimeChannel | null = null;
  let timer: number | null = null;
  let beat: number | null = null;
  let reintento: number | null = null;
  let espera = 2000;
  let closed = false;
  let last: PosLobby | null = null;
  let lastSent = 0;
  let cierre: Promise<void> = Promise.resolve();
  let myKey = "";
  let meta: MetaLobby = opts.yo;
  let instancia: number | undefined;
  const conocidos = new Map<string, string>();
  const envios: number[] = [];

  const post = (accion: string) => fetch("/api/el-dorado/mundo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ accion }), keepalive: accion === "salir" });

  /** Tope de salida: 30 eventos cada 10 s por cliente (el servidor de Realtime tiene sus propios límites). */
  const puedeEnviar = () => {
    const ahora = Date.now();
    while (envios.length && ahora - envios[0] > 10_000) envios.shift();
    if (envios.length >= 30) return false;
    envios.push(ahora);
    return true;
  };

  function limpiarCanal() {
    if (timer) { window.clearInterval(timer); timer = null; }
    if (beat) { window.clearInterval(beat); beat = null; }
    if (channel) {
      // Primero se suelta la referencia: removeChannel dispara CLOSED y ese aviso no debe volver a entrar aquí.
      const viejo = channel;
      channel = null;
      cierre = supabase.removeChannel(viejo).then(() => undefined, () => undefined);
    }
  }

  function programarReintento(motivo: string) {
    if (closed || reintento) return;
    limpiarCanal();
    opts.onEstado({ estado: "reconectando", mensaje: motivo });
    reintento = window.setTimeout(() => { reintento = null; void start(); }, espera);
    espera = Math.min(20_000, espera * 2);
  }

  async function start() {
    if (closed) return;
    opts.onEstado({ estado: conocidos.size || instancia ? "reconectando" : "conectando" });
    const res = await post("entrar").catch(() => null);
    const body = (await res?.json().catch(() => null)) as { estado?: string; instancia?: number; canal?: string; conectados?: number; error?: string } | null;
    if (closed) return;
    if (res?.status === 429) espera = Math.max(espera, 15_000);
    if (!res?.ok || !body) return programarReintento(body?.error ?? "No se pudo entrar al lobby.");
    if (body.estado === "lleno") { opts.onEstado({ estado: "lleno", mensaje: "El lobby está lleno ahora mismo. Intenta de nuevo en unos minutos." }); return; }
    const { data } = await supabase.auth.getUser();
    myKey = data.user?.id.slice(0, 12) ?? Math.random().toString(36).slice(2, 14);
    instancia = body.instancia;
    await supabase.realtime.setAuth();
    await cierre;
    if (closed || channel) return;
    const ch = supabase.channel(body.canal!, { config: { private: true, presence: { key: myKey }, broadcast: { self: false } } });
    channel = ch;
    ch
      .on("presence", { event: "sync" }, () => {
        const estado = ch.presenceState<MetaLobby & { sala?: string }>();
        const vistos = new Set<string>();
        for (const [key, metas] of Object.entries(estado)) {
          const m = metas[metas.length - 1];
          if (key === myKey || !m || m.sala !== SALA) continue;
          vistos.add(key);
          const j: JugadorLobby = { id: key, nombre: String(m.nombre ?? "Aventurero").slice(0, 24), avatar: m.avatar, rango: m.rango, rangoColor: m.rangoColor, lider: Boolean(m.lider), grupo: m.grupo ?? null, portal: Number.isInteger(m.portal) && Number(m.portal) >= 1 && Number(m.portal) <= 5 ? Number(m.portal) : null, lado: m.lado === 1 ? 1 : m.lado === 0 ? 0 : null, racha: Number.isInteger(m.racha) ? Math.max(0, Math.min(99, Number(m.racha))) : 0 };
          const firma = JSON.stringify([j.nombre, j.rango, j.lider, j.grupo, j.portal, j.lado, j.racha]);
          if (!conocidos.has(key)) { conocidos.set(key, firma); opts.onJoin(j); }
          else if (conocidos.get(key) !== firma) { conocidos.set(key, firma); opts.onUpdate(j); }
        }
        for (const id of [...conocidos.keys()]) if (!vistos.has(id)) { conocidos.delete(id); opts.onLeave(id); }
      })
      .on("broadcast", { event: "lobby-pos" }, ({ payload }) => {
        const p = payload as { k?: string } & Partial<PosLobby>;
        if (typeof p.k !== "string" || p.k === myKey || !conocidos.has(p.k)) return;
        opts.onMove(p.k, { x: Number(p.x), y: Number(p.y), dir: Number(p.dir), moving: Boolean(p.moving), running: Boolean(p.running) });
      })
      .on("broadcast", { event: "lobby" }, ({ payload }) => {
        const p = payload as { k?: string; tipo?: string; data?: Record<string, unknown> };
        if (typeof p.k !== "string" || p.k === myKey || typeof p.tipo !== "string") return;
        const d = p.data ?? {};
        if (p.tipo === "chat") {
          const texto = moderar(d.texto);
          if (!texto) return;
          const canal = d.canal === "grupo" ? "grupo" : "global";
          if (canal === "grupo" && (typeof d.grupo !== "string" || d.grupo !== opts.grupoActual())) return;
          opts.onChat({ id: p.k, nombre: String(d.nombre ?? "Aventurero").slice(0, 24), texto, canal });
        } else if (p.tipo === "emote") {
          if (typeof d.emote === "string" && EMOTE_IDS.has(d.emote)) opts.onEmote(p.k, d.emote);
        } else if (p.tipo === "invite") {
          if (d.para === myKey && typeof d.token === "string" && d.token.length < 600) opts.onInvite({ de: p.k, deNombre: String(d.lider ?? "Un jugador").slice(0, 24), token: d.token, modo: Number(d.modo) || 2, reagrupar: d.reagrupar === true });
        }
      })
      .subscribe(async (status) => {
        if (closed || channel !== ch) return;
        if (status === "SUBSCRIBED") {
          espera = 2000;
          await ch.track({ ...meta, sala: SALA });
          opts.onEstado({ estado: "dentro", instancia, conectados: body.conectados });
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
          programarReintento("Se perdió la conexión con el lobby; reintentando.");
        }
      });
    timer = window.setInterval(() => {
      const s = opts.posicion();
      if (!s || !channel) return;
      const now = Date.now();
      const cambio = !last || Math.abs(s.x - last.x) > 0.5 || Math.abs(s.y - last.y) > 0.5 || s.dir !== last.dir || s.moving !== last.moving;
      if (!cambio && now - lastSent < IDLE_MS) return;
      if (!puedeEnviar()) return;
      last = s;
      lastSent = now;
      void channel.send({ type: "broadcast", event: "lobby-pos", payload: { k: myKey, x: Math.round(s.x), y: Math.round(s.y), dir: s.dir, moving: s.moving, running: s.running } });
    }, SEND_MS);
    beat = window.setInterval(() => { void post("latido"); }, BEAT_MS);
  }

  const alVolverRed = () => { if (reintento) { window.clearTimeout(reintento); reintento = null; } espera = 2000; if (!channel) void start(); };
  const alSalir = () => { void post("salir"); };
  window.addEventListener("online", alVolverRed);
  window.addEventListener("pagehide", alSalir);
  void start();

  const evento = (tipo: string, data: Record<string, unknown>) => {
    if (!channel || !puedeEnviar()) return false;
    void channel.send({ type: "broadcast", event: "lobby", payload: { k: myKey, tipo, data } });
    return true;
  };

  return {
    get key() { return myKey; },
    chat(texto: string, canal: "global" | "grupo", grupo: string | null, nombre: string) { return evento("chat", { texto, canal, grupo, nombre }); },
    emote(emote: string) { return evento("emote", { emote }); },
    invitar(para: string, token: string, lider: string, modo: number, reagrupar = false) { return evento("invite", { para, token, lider, modo, reagrupar }); },
    /** Cambia lo que los demás ven de mí (rango, líder de grupo, grupo). */
    actualizar(m: Partial<MetaLobby>) {
      meta = { ...meta, ...m };
      if (channel) void channel.track({ ...meta, sala: SALA });
    },
    cerrar() {
      closed = true;
      window.removeEventListener("online", alVolverRed);
      window.removeEventListener("pagehide", alSalir);
      if (reintento) window.clearTimeout(reintento);
      limpiarCanal();
      conocidos.clear();
      void post("salir");
    },
  };
}
