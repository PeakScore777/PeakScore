"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/browser";

type Badge = { id: string; name: string; description: string | null; icon: string | null };
const MAX = 12;

/**
 * Vitrina de insignias: el estudiante elige (en orden) cuáles de sus
 * insignias desbloqueadas se muestran en el ranking de la comunidad. El
 * servidor (set_my_badge_showcase) solo acepta insignias desbloqueadas.
 */
export default function VitrinaInsignias() {
  const [mias, setMias] = useState<Badge[]>([]);
  const [elegidas, setElegidas] = useState<string[]>([]);
  const [estado, setEstado] = useState<"cargando" | "listo" | "guardando" | "guardado" | "error" | "sin-sesion" | "inactivo">("cargando");

  useEffect(() => {
    (async () => {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return setEstado("sin-sesion");
      const [{ data: ub, error: e1 }, { data: show, error: e2 }] = await Promise.all([
        supabase.from("user_badges").select("badge_id, badges(id, name, description, icon)").eq("user_id", auth.user.id),
        supabase.from("user_badge_showcase").select("badge_key, position").eq("user_id", auth.user.id).order("position"),
      ]);
      if (e2?.code === "42P01" || e2?.code === "PGRST205") return setEstado("inactivo");
      if (e1 || e2) return setEstado("error");
      const list = (ub ?? []).flatMap((r) => {
        const b = (Array.isArray(r.badges) ? r.badges[0] : r.badges) as Badge | null;
        return b ? [b] : [];
      });
      setMias(list);
      setElegidas((show ?? []).map((s) => s.badge_key.replace(/^badge:/, "")));
      setEstado("listo");
    })().catch(() => setEstado("error"));
  }, []);

  const toggle = (id: string) => {
    setElegidas((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : cur.length >= MAX ? cur : [...cur, id]));
    setEstado("listo");
  };

  const guardar = async () => {
    setEstado("guardando");
    const { error } = await supabase.rpc("set_my_badge_showcase", { p_badges: elegidas.map((id) => `badge:${id}`) });
    setEstado(error ? "error" : "guardado");
  };

  if (estado === "sin-sesion" || estado === "inactivo") return null;

  return (
    <section aria-labelledby="vitrina-title" className="rounded-2xl border border-[var(--insignias-panel-border)] bg-[var(--insignias-panel)] p-4 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="vitrina-title" className="text-[11px] leading-relaxed sm:text-sm" style={{ fontFamily: "var(--font-press-start), monospace" }}>
            Insignias equipadas
          </h2>
          <p className="mt-1 text-sm text-[var(--insignias-muted)]">
            Elige hasta {MAX}, en el orden en que quieres mostrarlas. En el ranking se ven las 4 primeras; al pasar el cursor por tu fila, todas.
          </p>
        </div>
        <button
          type="button"
          onClick={guardar}
          disabled={estado === "guardando" || estado === "cargando"}
          className="rounded-lg bg-[#4fd1d9] px-4 py-2 text-sm font-bold text-[#10343a] shadow-[0_4px_0_#2a9fa8] transition active:translate-y-[3px] active:shadow-[0_1px_0_#2a9fa8] disabled:opacity-60"
        >
          {estado === "guardando" ? "Guardando…" : estado === "guardado" ? "Guardado" : "Guardar vitrina"}
        </button>
      </div>
      {estado === "cargando" && <p className="text-sm text-[var(--insignias-muted)]">Cargando tus insignias…</p>}
      {estado === "error" && <p className="text-sm text-red-500">No se pudo cargar o guardar la vitrina. Intenta de nuevo.</p>}
      {estado !== "cargando" && mias.length === 0 && (
        <p className="text-sm text-[var(--insignias-muted)]">Aún no tienes insignias desbloqueadas. Completa simulacros para ganar la primera.</p>
      )}
      <ul className="flex flex-wrap gap-3">
        {mias.map((b) => {
          const pos = elegidas.indexOf(b.id);
          const icon = b.icon ?? "";
          return (
            <li key={b.id}>
              <button
                type="button"
                aria-pressed={pos >= 0}
                onClick={() => toggle(b.id)}
                title={b.description ?? b.name}
                className={`relative flex w-[104px] flex-col items-center gap-2 rounded-xl border p-3 text-xs transition ${pos >= 0 ? "border-[#4fd1d9] bg-[color-mix(in_srgb,#4fd1d9_12%,transparent)]" : "border-[var(--insignias-panel-border)] hover:bg-[var(--insignias-panel-hover)]"}`}
              >
                {pos >= 0 && <span className="absolute left-1.5 top-1.5 rounded-full bg-[#4fd1d9] px-1.5 text-[10px] font-bold text-[#10343a]">{pos + 1}</span>}
                <span className="grid h-12 w-12 place-items-center overflow-hidden rounded-full border-[3px] border-[#191431] bg-[radial-gradient(circle_at_35%_30%,#4b3a8c,#1d1640)] text-lg text-white">
                  {(icon.startsWith("/") && !icon.startsWith("//")) || icon.startsWith("https://") ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={icon} alt="" width={36} height={36} />
                  ) : (
                    icon || b.name.slice(0, 1)
                  )}
                </span>
                <span className="line-clamp-2 text-center leading-tight">{b.name}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
