"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { FileText, Plus, RefreshCw } from "lucide-react";
import { supabase } from "@/lib/supabase/browser";

type CreatorContentRow = {
  id: string;
  title: string;
  content_type: "course" | "material";
  subject: string;
  access_type: "free" | "premium";
  publication_status: "draft" | "published" | "pending_review" | "rejected";
  created_at: string;
  published_at: string | null;
  material_type: string | null;
  course_name: string | null;
};

function statusLabel(status: CreatorContentRow["publication_status"]) {
  switch (status) {
    case "published": return "Publicado";
    case "pending_review": return "En revisión comercial";
    case "rejected": return "Requiere cambios";
    default: return "Borrador";
  }
}

export default function CreatorStudioHome() {
  const [contents, setContents] = useState<CreatorContentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const loadContents = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError || !userData.user) {
      setLoadError("Inicia sesión nuevamente para consultar tus publicaciones.");
      setLoading(false);
      return;
    }

    const { data, error } = await supabase
      .from("creator_contents")
      .select("id,title,content_type,subject,access_type,publication_status,created_at,published_at,material_type,course_name")
      .eq("owner_id", userData.user.id)
      .order("created_at", { ascending: false })
      .limit(100);

    if (error) {
      setLoadError("No se pudieron cargar tus publicaciones. Inténtalo de nuevo.");
      setLoading(false);
      return;
    }

    setContents((data ?? []) as unknown as CreatorContentRow[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadContents();
  }, [loadContents]);

  const counts = useMemo(() => ({
    published: contents.filter((item) => item.publication_status === "published").length,
    pending: contents.filter((item) => item.publication_status === "pending_review").length,
    drafts: contents.filter((item) => item.publication_status === "draft").length,
    materials: contents.filter((item) => item.content_type === "material").length,
  }), [contents]);

  return (
    <main className="min-h-[calc(100dvh-76px)] bg-[#f7faf7] px-4 py-7 text-[#202a23] sm:px-7 sm:py-10">
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div>
            <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">Creator Studio</h1>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/profesor/crear"
              className="group relative inline-flex min-h-12 items-center justify-center gap-2 overflow-hidden rounded-xl border border-[#1e8d49] bg-gradient-to-b from-[#2fb96b] to-[#198447] px-6 text-sm font-extrabold text-white shadow-[0_4px_0_#116b37,0_9px_22px_rgba(29,145,72,.20)] transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_6px_0_#116b37,0_14px_26px_rgba(29,145,72,.25)] active:translate-y-[2px] active:shadow-[0_1px_0_#116b37] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#39a965]/25"
            >
              <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/3 -skew-x-[-20deg] bg-white/20 transition-transform duration-700 group-hover:translate-x-[420%]" />
              <Plus className="relative z-10 h-4 w-4 transition-transform duration-200 group-hover:rotate-90" />
              <span className="relative z-10">Crear curso</span>
            </Link>
            <Link
              href="/profesor/material"
              className="group relative inline-flex min-h-12 items-center justify-center gap-2 overflow-hidden rounded-xl border border-[#bfd9c3] bg-gradient-to-b from-white to-[#edf7ee] px-5 text-sm font-extrabold text-[#326b40] shadow-[0_3px_0_#d6e7d8,0_8px_18px_rgba(35,85,47,.06)] transition-all duration-200 hover:-translate-y-1 hover:border-[#9bc6a3] hover:shadow-[0_5px_0_#c5dfc9,0_13px_24px_rgba(35,85,47,.10)] active:translate-y-[2px] active:shadow-none focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#39a965]/20"
            >
              <FileText className="h-4 w-4 transition-transform duration-200 group-hover:-translate-y-0.5" />
              Subir material ICFES
            </Link>
          </div>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { label: "Publicados", value: counts.published },
            { label: "En revisión", value: counts.pending },
            { label: "Borradores", value: counts.drafts },
            { label: "Materiales", value: counts.materials },
          ].map((metric) => (
            <div key={metric.label} className="rounded-2xl border border-[#e0e8e0] bg-white p-5 shadow-sm">
              <span className="text-xs font-semibold text-[#6e7b70]">{metric.label}</span>
              <p className="mt-4 text-3xl font-black text-[#29382d]">{loading ? "—" : metric.value}</p>
            </div>
          ))}
        </div>

        <div className="mt-7 grid gap-5 lg:grid-cols-[minmax(0,1.55fr)_minmax(280px,.85fr)]">
          <section className="rounded-3xl border border-[#dfe8df] bg-white p-6 shadow-sm sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-black">Mis publicaciones</h2>
              <button
                type="button"
                onClick={() => void loadContents()}
                disabled={loading}
                className="inline-flex min-h-9 items-center gap-2 rounded-lg px-3 text-xs font-bold text-[#647468] transition hover:bg-[#f1f6f1] disabled:opacity-40"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> Actualizar
              </button>
            </div>

            {loadError && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{loadError}</p>}

            {loading ? (
              <div className="mt-6 space-y-3" aria-live="polite">
                {[0, 1, 2].map((item) => <div key={item} className="h-[76px] animate-pulse rounded-xl bg-[#f0f5f0]" />)}
              </div>
            ) : contents.length === 0 ? (
              <div className="flex min-h-[250px] flex-col items-center justify-center px-5 py-8 text-center">
                <h3 className="text-lg font-extrabold">Todavía no has publicado contenido</h3>
                <p className="mt-2 max-w-sm text-sm leading-6 text-[#78837a]">Tus cursos y materiales aparecerán aquí después de subirlos.</p>
              </div>
            ) : (
              <div className="mt-5 divide-y divide-[#edf1ed]">
                {contents.map((item) => (
                  <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-4 first:pt-1">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold ${item.content_type === "course" ? "bg-[#edf5ff] text-[#365b88]" : "bg-[#eef6ed] text-[#3c7045]"}`}>
                          {item.content_type === "course" ? "Curso" : "Material ICFES"}
                        </span>
                        <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${item.publication_status === "published" ? "bg-[#eaf7ec] text-[#367146]" : item.publication_status === "pending_review" ? "bg-[#fff4e3] text-[#946529]" : "bg-[#f0f2f0] text-[#677168]"}`}>
                          {statusLabel(item.publication_status)}
                        </span>
                      </div>
                      <p className="mt-2 truncate text-sm font-extrabold text-[#29362d]">{item.title}</p>
                      <p className="mt-1 text-[11px] text-[#758176]">{item.subject} · {item.access_type === "premium" ? "Premium" : "Gratis"}</p>
                    </div>
                    {item.publication_status === "published" ? (
                      <Link href={`/explorador/${item.id}`} className="inline-flex min-h-9 items-center rounded-lg border border-[#d6e5d7] bg-white px-3 text-xs font-bold text-[#356b42] transition hover:-translate-y-0.5 hover:bg-[#f2f8f2]">
                        Ver publicación
                      </Link>
                    ) : (
                      <span className="text-[10px] font-semibold text-[#8a958b]">{item.publication_status === "pending_review" ? "Esperando revisión" : "Sin publicar"}</span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          <aside className="rounded-3xl border border-[#f0dcc3] bg-[#fff5e9] p-6 sm:p-7">
            <h2 className="mt-0 text-xl font-black text-[#302a25]">Enseña gratis. Crece. Monetiza.</h2>
            <p className="mt-2 text-sm leading-6 text-[#716357]">
              Cualquier creador puede preparar contenido gratuito. Para vender cursos o activar membresías, PeakScore habilitará una revisión comercial.
            </p>
            <div className="mt-5 space-y-3 border-t border-[#efddc8] pt-5 text-sm font-semibold text-[#51483e]">
              <div>Tu contenido debe ser propio o contar con permisos.</div>
              <div>Los precios se elegirán dentro de bandas autorizadas.</div>
            </div>
            <p className="mt-5 text-[11px] leading-5 text-[#887867]">
              Las ventas y membresías se habilitarán después de conectar la revisión comercial y los pagos.
            </p>
          </aside>
        </div>
      </div>
    </main>
  );
}
