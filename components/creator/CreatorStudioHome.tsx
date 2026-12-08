"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock3,
  FileText,
  Library,
  Plus,
  RefreshCw,
  Video,
} from "lucide-react";
import { supabase } from "@/lib/supabase/browser";
import CreatorStudioNav from "./CreatorStudioNav";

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
    case "pending_review": return "En revisión";
    case "rejected": return "Requiere cambios";
    default: return "Borrador";
  }
}

function statusTone(status: CreatorContentRow["publication_status"]) {
  switch (status) {
    case "published": return "border-[#315e40] bg-[#193324] text-[#a8ddb7]";
    case "pending_review": return "border-[#6a5732] bg-[#302819] text-[#e4c98d]";
    case "rejected": return "border-[#70403c] bg-[#351f1d] text-[#e5aaa4]";
    default: return "border-[#454a46] bg-[#262a27] text-[#c0c7c1]";
  }
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("es-CO", { day: "2-digit", month: "short", year: "numeric" }).format(date);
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
      setLoadError("Tu sesión no está disponible. Inicia sesión nuevamente.");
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
      setLoadError("No se pudo cargar el resumen de tu contenido.");
      setLoading(false);
      return;
    }

    setContents((data ?? []) as unknown as CreatorContentRow[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadContents();
  }, [loadContents]);

  const stats = useMemo(() => ({
    courses: contents.filter((item) => item.content_type === "course").length,
    materials: contents.filter((item) => item.content_type === "material").length,
    published: contents.filter((item) => item.publication_status === "published").length,
    pending: contents.filter((item) => item.publication_status === "pending_review").length,
  }), [contents]);

  const recent = contents.slice(0, 5);

  return (
    <main className="min-h-[calc(100dvh-76px)] bg-[#0f1010] text-[#f1f3f1]">
      <div className="mx-auto flex min-h-[calc(100dvh-76px)] max-w-[1800px] flex-col lg:flex-row">
        <CreatorStudioNav />

        <section className="min-w-0 flex-1 px-4 py-6 sm:px-7 lg:px-9 lg:py-8">
          <div className="mx-auto max-w-[1420px]">
            <header className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#7f8982]">PeakScore Creator</p>
                <h1 className="mt-1 text-[27px] font-extrabold tracking-[-.04em] sm:text-[30px]">Panel</h1>
                <p className="mt-1 text-sm text-[#969e98]">Resumen de tus cursos y materiales.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link href="/profesor/material" className="inline-flex min-h-10 items-center gap-2 rounded-full border border-[#414743] px-4 text-xs font-semibold text-[#e0e5e1] transition-colors hover:bg-[#202421]">
                  <FileText className="h-4 w-4" /> Subir material
                </Link>
                <Link href="/profesor/crear" className="inline-flex min-h-10 items-center gap-2 rounded-full bg-[#f1f3f1] px-4 text-xs font-bold text-[#202421] transition-colors hover:bg-white">
                  <Plus className="h-4 w-4" /> Crear curso
                </Link>
              </div>
            </header>

            {loadError && <p role="alert" className="mt-5 rounded-lg border border-[#70403c] bg-[#291b1a] p-3 text-sm text-[#e7b6b1]">{loadError}</p>}

            <div className="mt-7 grid grid-cols-2 gap-3 xl:grid-cols-4">
              {[
                { label: "Cursos", value: stats.courses, icon: Video },
                { label: "Materiales", value: stats.materials, icon: BookOpen },
                { label: "Publicados", value: stats.published, icon: CheckCircle2 },
                { label: "En revisión", value: stats.pending, icon: Clock3 },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.label} className="rounded-xl border border-[#303632] bg-[#171b18] px-4 py-4 sm:px-5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-[#8f9992]">{item.label}</span>
                      <Icon className="h-4 w-4 text-[#8c978f]" strokeWidth={1.7} />
                    </div>
                    <p className="mt-3 text-[27px] font-bold leading-none tracking-[-.04em] tabular-nums text-[#f0f3f0]">{loading ? "—" : item.value}</p>
                  </div>
                );
              })}
            </div>

            <section className="mt-8 overflow-hidden rounded-xl border border-[#303632] bg-[#141715]">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#303632] px-4 py-4 sm:px-5">
                <div>
                  <h2 className="text-sm font-bold text-[#e8ece9]">Actividad reciente</h2>
                  <p className="mt-1 text-[11px] text-[#88928b]">Tus últimas publicaciones y borradores.</p>
                </div>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => void loadContents()} disabled={loading} className="inline-flex h-9 items-center gap-2 rounded-lg px-3 text-xs font-semibold text-[#a5aea7] transition-colors hover:bg-[#252a26] hover:text-white disabled:opacity-40">
                    <RefreshCw className={"h-3.5 w-3.5 " + (loading ? "animate-spin" : "")} /> Actualizar
                  </button>
                  <Link href="/profesor/contenido" className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#252b26] px-3 text-xs font-semibold text-[#e2e8e3] transition-colors hover:bg-[#303831]">
                    Ver contenido <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>

              {loading ? (
                <div className="space-y-3 p-5" aria-live="polite">
                  {[0, 1, 2].map((item) => <div key={item} className="h-14 animate-pulse rounded-lg bg-[#202521]" />)}
                </div>
              ) : recent.length === 0 ? (
                <div className="flex min-h-[220px] flex-col items-center justify-center px-5 text-center">
                  <Library className="h-7 w-7 text-[#667169]" strokeWidth={1.5} />
                  <h3 className="mt-3 text-sm font-bold text-[#e0e6e1]">Todavía no has creado contenido</h3>
                  <p className="mt-1 max-w-sm text-xs leading-5 text-[#8b958e]">Cuando prepares tu primer curso o material, aparecerá aquí.</p>
                  <Link href="/profesor/crear" className="mt-4 inline-flex h-9 items-center gap-2 rounded-full bg-[#f1f3f1] px-4 text-xs font-bold text-[#202421] hover:bg-white">
                    <Plus className="h-3.5 w-3.5" /> Crear curso
                  </Link>
                </div>
              ) : (
                <div className="divide-y divide-[#2b302c]">
                  {recent.map((item) => (
                    <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-[#191d1a] sm:px-5">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[9px] font-bold uppercase tracking-[.12em] text-[#8d9890]">{item.content_type === "course" ? "Curso" : "Material ICFES"}</span>
                          <span className={"rounded-full border px-2 py-0.5 text-[9px] font-semibold " + statusTone(item.publication_status)}>{statusLabel(item.publication_status)}</span>
                        </div>
                        <p className="mt-1.5 truncate text-[12px] font-semibold text-[#e3e8e4]">{item.title}</p>
                        <p className="mt-1 text-[10px] text-[#89938c]">{item.subject} · {formatDate(item.created_at)}</p>
                      </div>
                      {item.publication_status === "published" && (
                        <Link href={"/explorador/" + item.id} className="inline-flex min-h-8 items-center gap-1 rounded-md px-2 text-[10px] font-semibold text-[#a8cdb1] hover:bg-[#202a22] hover:text-white">
                          Abrir <ArrowRight className="h-3 w-3" />
                        </Link>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </section>
      </div>
    </main>
  );
}
