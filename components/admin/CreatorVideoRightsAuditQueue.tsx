"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CheckCircle2, FileVideo, LoaderCircle, ShieldAlert, ShieldCheck } from "lucide-react";

export type CreatorVideoAuditItem = {
  auditId: string;
  contentId: string;
  ownerName: string;
  title: string;
  description: string;
  subject: string;
  videoKind: "chispas" | "course_video";
  accessType: "free" | "premium";
  visibility: string;
  submittedAt: string;
  videoUrl: string;
};

export default function CreatorVideoRightsAuditQueue({ items }: { items: CreatorVideoAuditItem[] }) {
  const router = useRouter();
  const [checks, setChecks] = useState<Record<string, { audio: boolean; visuals: boolean }>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  async function review(item: CreatorVideoAuditItem, action: "clear" | "takedown") {
    const check = checks[item.auditId] ?? { audio: false, visuals: false };
    const note = (notes[item.auditId] ?? "").trim();
    if (action === "clear" && (!check.audio || !check.visuals)) {
      setErrors((current) => ({ ...current, [item.auditId]: "Confirma ambas comprobaciones antes de cerrar la auditoría." }));
      return;
    }
    if (note.length < 10) {
      setErrors((current) => ({ ...current, [item.auditId]: "Registra qué licencia, permiso o evidencia revisaste (mínimo 10 caracteres)." }));
      return;
    }

    setBusyId(item.auditId);
    setErrors((current) => ({ ...current, [item.auditId]: "" }));
    try {
      const response = await fetch("/api/admin/creator-video-audit/" + item.auditId + "/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, note }),
      });
      const payload = await response.json().catch(() => null) as { error?: string } | null;
      if (!response.ok) throw new Error(payload?.error ?? "No se pudo guardar la revisión.");
      router.refresh();
    } catch (error) {
      setErrors((current) => ({
        ...current,
        [item.auditId]: error instanceof Error ? error.message : "No se pudo guardar la revisión.",
      }));
    } finally {
      setBusyId(null);
    }
  }

  if (items.length === 0) {
    return (
      <section className="mt-8 rounded-2xl border border-dashed border-white/15 bg-white/[0.02] px-6 py-20 text-center">
        <CheckCircle2 className="mx-auto size-10 text-emerald-300"/>
        <h2 className="mt-4 text-base font-bold text-white">No hay videos pendientes de auditoría</h2>
        <p className="mt-2 text-xs text-slate-500">Las nuevas Chispas y los videos de cursos aparecerán aquí después de publicarse.</p>
      </section>
    );
  }

  return (
    <section className="mt-7 grid gap-5">
      {items.map((item) => {
        const check = checks[item.auditId] ?? { audio: false, visuals: false };
        const busy = busyId === item.auditId;
        return (
          <article key={item.auditId} className="overflow-hidden rounded-2xl border border-white/10 bg-[#0d1628]">
            <header className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[.07] p-5">
              <div className="min-w-0">
                <h2 className="text-base font-bold text-white">{item.title}</h2>
                <p className="mt-1 text-xs text-slate-400">{item.ownerName} · {item.subject}</p>
                <p className="mt-1 text-[10px] text-slate-600">{new Intl.DateTimeFormat("es-CO", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Bogota" }).format(new Date(item.submittedAt))}</p>
              </div>
              <div className="flex flex-wrap gap-2 text-[9px] font-bold uppercase tracking-wider">
                <span className="rounded-md border border-cyan-300/20 bg-cyan-300/[.05] px-2.5 py-1.5 text-cyan-100">{item.videoKind === "chispas" ? "Chispas" : "Curso"}</span>
                <span className="rounded-md border border-white/10 bg-white/[.04] px-2.5 py-1.5 text-slate-300">{item.accessType === "premium" ? "Premium" : "Gratis"}</span>
                <span className="rounded-md border border-amber-300/20 bg-amber-300/[.05] px-2.5 py-1.5 text-amber-100">Publicado · auditoría pendiente</span>
              </div>
            </header>

            <div className="grid gap-5 p-5 lg:grid-cols-[minmax(0,1fr)_270px]">
              <div className="min-w-0">
                <video src={item.videoUrl} controls playsInline preload="metadata" className="max-h-[560px] w-full rounded-xl border border-white/10 bg-black object-contain" aria-label={"Video de " + item.title}/>
                <p className="mt-3 whitespace-pre-wrap text-xs leading-5 text-slate-400">{item.description || "Sin descripción."}</p>
                <p className="mt-2 text-[10px] text-slate-600">ID de contenido: {item.contentId}</p>
              </div>

              <aside className="space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-[.14em] text-slate-400">Comprobación manual</h3>
                <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-white/10 bg-white/[.025] p-3 text-xs leading-5 text-slate-300">
                  <input type="checkbox" checked={check.audio} disabled={busy} onChange={(event) => setChecks((current) => ({ ...current, [item.auditId]: { ...check, audio: event.target.checked } }))} className="mt-0.5 size-4 accent-cyan-300"/>
                  <span>Revisé la música y el audio, y no detecté material sin autorización.</span>
                </label>
                <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-white/10 bg-white/[.025] p-3 text-xs leading-5 text-slate-300">
                  <input type="checkbox" checked={check.visuals} disabled={busy} onChange={(event) => setChecks((current) => ({ ...current, [item.auditId]: { ...check, visuals: event.target.checked } }))} className="mt-0.5 size-4 accent-cyan-300"/>
                  <span>Revisé las imágenes, clips y fragmentos visuales, y no detecté material sin autorización.</span>
                </label>
                <label className="block text-xs font-semibold text-slate-300">
                  Nota de auditoría
                  <textarea value={notes[item.auditId] ?? ""} disabled={busy} onChange={(event) => setNotes((current) => ({ ...current, [item.auditId]: event.target.value.slice(0,1000) }))} rows={3} maxLength={1000} placeholder="Describe la licencia, autorización o evidencia revisada..." className="mt-2 w-full resize-y rounded-lg border border-white/10 bg-[#080f1e] p-3 text-xs font-normal text-white outline-none placeholder:text-slate-600 focus:border-cyan-300/40"/>
                </label>
                {errors[item.auditId] && <p role="alert" className="rounded-lg border border-red-300/20 bg-red-300/[.05] p-3 text-xs text-red-200">{errors[item.auditId]}</p>}
                <button type="button" disabled={busy || !check.audio || !check.visuals || (notes[item.auditId] ?? "").trim().length < 10} onClick={() => void review(item, "clear") } className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 text-xs font-bold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-40">
                  {busy ? <LoaderCircle className="size-4 animate-spin"/> : <ShieldCheck className="size-4"/>}
                  Marcar sin incidencias
                </button>
                <button type="button" disabled={busy || (notes[item.auditId] ?? "").trim().length < 10} onClick={() => void review(item, "takedown")} className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-red-300/25 bg-red-300/[.05] px-4 text-xs font-bold text-red-100 transition hover:bg-red-300/10 disabled:cursor-not-allowed disabled:opacity-40">
                  <ShieldAlert className="size-4"/> Retirar publicación
                </button>
                <p className="text-[10px] leading-5 text-slate-600">La auditoría se realiza después de publicar. Registra la evidencia revisada; si no puedes acreditar los derechos, no marques el video como limpio. Retirar oculta el contenido del feed y del canal público.</p>
              </aside>
            </div>
          </article>
        );
      })}
    </section>
  );
}
