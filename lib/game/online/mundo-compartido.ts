"use client";

import type { RealtimeChannel } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase/browser";

/**
 * Mundo compartido de El Dorado sobre Supabase Realtime (plan Free).
 *
 * - La instancia la asigna el servidor (/api/el-dorado/mundo) con cupo; el
 *   canal `eldorado:<n>` es privado y sus políticas RLS solo dejan entrar a
 *   quien tiene sesión en esa instancia.
 * - Presence: quién está (nombre y apariencia), una vez al entrar. No se usa
 *   para el movimiento.
 * - Broadcast: posición a 4 Hz como máximo y solo cuando cambia (quieto no
 *   manda nada salvo un recordatorio cada 5 s). Nada se guarda en Postgres.
 * - Latido cada 30 s para conservar el cupo; al salir se libera.
 * - Nada de esto da recompensas: son eventos efímeros.
 */

export type RemoteMeta = { id: string; nombre: string; avatar: unknown };
export type RemoteState = { x: number; y: number; dir: number; moving: boolean; running: boolean };
export type MundoEstado = { estado: "fuera" | "conectando" | "dentro" | "lleno" | "error"; instancia?: number; conectados?: number; mensaje?: string };

type Opts = {
  yo: { nombre: string; avatar: unknown };
  posicion: () => RemoteState | null;
  onJoin: (m: RemoteMeta) => void;
  onLeave: (id: string) => void;
  onMove: (id: string, s: RemoteState) => void;
  onEvent?: (tipo: string, from: string, data: Record<string, unknown>) => void;
  onEstado: (e: MundoEstado) => void;
};

const SEND_MS = 250;
const IDLE_MS = 5000;
const BEAT_MS = 30_000;

export function conectarMundo(opts: Opts) {
  let channel: RealtimeChannel | null = null;
  let timer: number | null = null;
  let beat: number | null = null;
  let closed = false;
  let last: RemoteState | null = null;
  let lastSent = 0;
  let myKey = "";

  const post = (accion: string) => fetch("/api/el-dorado/mundo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ accion }), keepalive: accion === "salir" });

  async function start() {
    opts.onEstado({ estado: "conectando" });
    const res = await post("entrar").catch(() => null);
    const body = (await res?.json().catch(() => null)) as { estado?: string; instancia?: number; canal?: string; conectados?: number; error?: string } | null;
    if (closed) return;
    if (!res?.ok || !body) return opts.onEstado({ estado: "error", mensaje: body?.error ?? "No se pudo entrar al mundo compartido." });
    if (body.estado === "lleno") return opts.onEstado({ estado: "lleno", mensaje: "El Dorado está lleno ahora mismo. Sigues jugando en tu mundo; vuelve a intentar en unos minutos." });
    const { data } = await supabase.auth.getUser();
    myKey = data.user?.id.slice(0, 12) ?? Math.random().toString(36).slice(2, 14);
    await supabase.realtime.setAuth();
    channel = supabase.channel(body.canal!, { config: { private: true, presence: { key: myKey }, broadcast: { self: false } } });
    channel
      .on("presence", { event: "sync" }, () => {
        const state = channel!.presenceState<{ nombre: string; avatar: unknown }>();
        for (const [key, metas] of Object.entries(state)) {
          if (key === myKey || !metas[0]) continue;
          opts.onJoin({ id: key, nombre: String(metas[0].nombre ?? "Aventurero").slice(0, 24), avatar: metas[0].avatar });
        }
      })
      .on("presence", { event: "leave" }, ({ key }) => { if (key !== myKey) opts.onLeave(key); })
      .on("broadcast", { event: "pos" }, ({ payload }) => {
        const p = payload as { k?: string } & Partial<RemoteState>;
        if (typeof p.k !== "string" || p.k === myKey) return;
        opts.onMove(p.k, { x: Number(p.x), y: Number(p.y), dir: Number(p.dir), moving: Boolean(p.moving), running: Boolean(p.running) });
      })
      .on("broadcast", { event: "evento" }, ({ payload }) => {
        const p = payload as { k?: string; tipo?: string; data?: Record<string, unknown> };
        if (typeof p.k === "string" && typeof p.tipo === "string" && p.k !== myKey) opts.onEvent?.(p.tipo, p.k, p.data ?? {});
      })
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          await channel!.track({ nombre: opts.yo.nombre.slice(0, 24), avatar: opts.yo.avatar });
          opts.onEstado({ estado: "dentro", instancia: body.instancia, conectados: body.conectados });
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          opts.onEstado({ estado: "error", mensaje: "Se perdió la conexión con el mundo compartido; reintentando." });
        }
      });
    timer = window.setInterval(() => {
      const s = opts.posicion();
      if (!s || !channel) return;
      const now = Date.now();
      const changed = !last || Math.abs(s.x - last.x) > 0.5 || Math.abs(s.y - last.y) > 0.5 || s.dir !== last.dir || s.moving !== last.moving;
      if (!changed && now - lastSent < IDLE_MS) return;
      last = s;
      lastSent = now;
      void channel.send({ type: "broadcast", event: "pos", payload: { k: myKey, x: Math.round(s.x), y: Math.round(s.y), dir: s.dir, moving: s.moving, running: s.running } });
    }, SEND_MS);
    beat = window.setInterval(() => { void post("latido"); }, BEAT_MS);
  }

  void start();
  const onUnload = () => { void post("salir"); };
  window.addEventListener("pagehide", onUnload);

  return {
    /** Mensaje efímero a los jugadores de la instancia (por ejemplo, una invitación a grupo PvP). */
    enviar(tipo: string, data: Record<string, unknown>) {
      void channel?.send({ type: "broadcast", event: "evento", payload: { k: myKey, tipo, data } });
    },
    cerrar() {
      closed = true;
      window.removeEventListener("pagehide", onUnload);
      if (timer) window.clearInterval(timer);
      if (beat) window.clearInterval(beat);
      if (channel) void supabase.removeChannel(channel);
      void post("salir");
    },
  };
}
