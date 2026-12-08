"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUpDown,
  BarChart3,
  ChevronDown,
  Clapperboard,
  FileText,
  Library,
  MessageCircle,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Video,
  X,
} from "lucide-react";
import { supabase } from "@/lib/supabase/browser";
import { useCreatorStudio } from "./CreatorStudioContext";
import CreatorStudioDropdown from "./CreatorStudioDropdown";

type PublicationStatus = "draft" | "private" | "scheduled" | "published" | "pending_review" | "rejected";
type ContentFilter = "all" | "course" | "material" | "draft" | "private" | "pending" | "scheduled" | "published";

type CreatorContentRow = {
  id: string;
  title: string;
  content_type: "course" | "material";
  subject: string;
  access_type: "free" | "premium";
  visibility: "private" | "unlisted" | "public";
  publication_status: PublicationStatus;
  created_at: string;
  published_at: string | null;
  scheduled_at: string | null;
  material_type: string | null;
  course_name: string | null;
  thumbnail_url: string | null;
  video_preview_url: string | null;
};

type RowAction = {
  kind: "analytics" | "comments" | "edit";
  item: CreatorContentRow;
};

const FILTERS: { id: ContentFilter; label: string }[] = [
  { id: "all", label: "Todo" },
  { id: "course", label: "Cursos" },
  { id: "material", label: "Materiales" },
  { id: "draft", label: "Borradores" },
  { id: "private", label: "Privados" },
  { id: "pending", label: "En revisión" },
  { id: "scheduled", label: "Programados" },
  { id: "published", label: "Publicados" },
];

function statusLabel(item: CreatorContentRow) {
  switch (item.publication_status) {
    case "published":
      return item.visibility === "unlisted" ? "No listado" : item.visibility === "private" ? "Privado" : "Público";
    case "private": return "Privado";
    case "scheduled": return "Programado";
    case "pending_review": return "En revisión";
    case "rejected": return "Requiere cambios";
    default: return "Borrador";
  }
}

function statusTextTone(item: CreatorContentRow) {
  switch (item.publication_status) {
    case "published": return "text-[#e0e5e1]";
    case "private": return "text-[#c0c7c1]";
    case "scheduled": return "text-[#c2d1d7]";
    case "pending_review": return "text-[#e4c98d]";
    case "rejected": return "text-[#e5aaa4]";
    default: return "text-[#c0c7c1]";
  }
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("es-CO", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

function matchesFilter(item: CreatorContentRow, filter: ContentFilter) {
  if (filter === "all") return true;
  if (filter === "course" || filter === "material") return item.content_type === filter;
  if (filter === "draft") return item.publication_status === "draft";
  if (filter === "private") return item.publication_status === "private";
  if (filter === "pending") return item.publication_status === "pending_review";
  if (filter === "scheduled") return item.publication_status === "scheduled";
  return item.publication_status === "published";
}

function ContentThumbnail({ item }: { item: CreatorContentRow }) {
  if (item.thumbnail_url) {
    return <img src={item.thumbnail_url} alt={"Miniatura de " + item.title} loading="lazy" decoding="async" className="h-full w-full object-cover" />;
  }

  if (item.content_type === "course" && item.video_preview_url) {
    return (
      <video
        src={item.video_preview_url}
        muted
        playsInline
        preload="metadata"
        aria-label={"Fotograma de " + item.title}
        className="h-full w-full bg-[#161a17] object-cover"
        onLoadedMetadata={(event) => {
          const video = event.currentTarget;
          if (Number.isFinite(video.duration) && video.duration > 0) {
            video.currentTime = Math.min(0.4, video.duration / 2);
          }
        }}
        onSeeked={(event) => event.currentTarget.pause()}
      />
    );
  }

  return (
    <div className="flex h-full w-full items-center justify-center bg-[#252a26] text-[#929b94]">
      {item.content_type === "course"
        ? <Video className="h-5 w-5" strokeWidth={1.6} />
        : <FileText className="h-5 w-5" strokeWidth={1.6} />}
    </div>
  );
}

export default function CreatorStudioHome() {
  const { openCreator } = useCreatorStudio();
  const [contents, setContents] = useState<CreatorContentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [filter, setFilter] = useState<ContentFilter>("all");
  const [search, setSearch] = useState("");
  const [subject, setSubject] = useState("all");
  const [showFilters, setShowFilters] = useState(false);
  const [newestFirst, setNewestFirst] = useState(true);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(30);
  const [rowAction, setRowAction] = useState<RowAction | null>(null);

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
      .select("id,title,content_type,subject,access_type,visibility,publication_status,created_at,published_at,scheduled_at,material_type,course_name")
      .eq("owner_id", userData.user.id)
      .order("created_at", { ascending: false })
      .limit(100);

    if (error) {
      setLoadError("No se pudieron cargar tus publicaciones. Inténtalo de nuevo.");
      setLoading(false);
      return;
    }

    const rows = (data ?? []) as unknown as Omit<CreatorContentRow, "thumbnail_url" | "video_preview_url">[];
    const thumbnailByContent = new Map<string, string>();
    const videoPreviewByContent = new Map<string, string>();

    if (rows.length > 0) {
      const { data: assets } = await supabase
        .from("creator_content_assets")
        .select("content_id,object_path,asset_type")
        .eq("owner_id", userData.user.id)
        .in("asset_type", ["thumbnail", "course_video"])
        .eq("upload_status", "uploaded")
        .in("content_id", rows.map((item) => item.id));

      const availableAssets = assets ?? [];
      const contentsWithThumbnails = new Set(
        availableAssets.filter((asset) => asset.asset_type === "thumbnail").map((asset) => asset.content_id),
      );
      const assetsToSign = availableAssets.filter((asset) =>
        asset.asset_type === "thumbnail" || (asset.asset_type === "course_video" && !contentsWithThumbnails.has(asset.content_id)),
      );
      const paths = assetsToSign.map((asset) => asset.object_path).filter(Boolean);
      if (paths.length > 0) {
        const { data: signedAssets } = await supabase.storage
          .from("creator-content")
          .createSignedUrls(paths, 60 * 60);

        if (signedAssets) {
          const urlByPath = new Map<string, string>();
          signedAssets.forEach((asset) => {
            if (asset.path && asset.signedUrl) urlByPath.set(asset.path, asset.signedUrl);
          });
          assetsToSign.forEach((asset) => {
            const signedUrl = urlByPath.get(asset.object_path);
            if (!signedUrl) return;
            if (asset.asset_type === "thumbnail") thumbnailByContent.set(asset.content_id, signedUrl);
            else if (asset.asset_type === "course_video") videoPreviewByContent.set(asset.content_id, signedUrl);
          });
        }
      }
    }

    setContents(rows.map((item) => ({
      ...item,
      thumbnail_url: thumbnailByContent.get(item.id) ?? null,
      video_preview_url: videoPreviewByContent.get(item.id) ?? null,
    })));
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadContents();
  }, [loadContents]);

  const counts = useMemo(() => ({
    all: contents.length,
    course: contents.filter((item) => item.content_type === "course").length,
    material: contents.filter((item) => item.content_type === "material").length,
    draft: contents.filter((item) => item.publication_status === "draft").length,
    private: contents.filter((item) => item.publication_status === "private").length,
    pending: contents.filter((item) => item.publication_status === "pending_review").length,
    scheduled: contents.filter((item) => item.publication_status === "scheduled").length,
    published: contents.filter((item) => item.publication_status === "published").length,
  }), [contents]);

  const filtered = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("es");
    return contents
      .filter((item) => matchesFilter(item, filter))
      .filter((item) => subject === "all" || item.subject === subject)
      .filter((item) => {
        if (!query) return true;
        return [item.title, item.subject, item.course_name ?? "", item.material_type ?? ""]
          .join(" ")
          .toLocaleLowerCase("es")
          .includes(query);
      })
      .sort((a, b) => {
        const delta = new Date(a.published_at ?? a.created_at).getTime() - new Date(b.published_at ?? b.created_at).getTime();
        return newestFirst ? -delta : delta;
      });
  }, [contents, filter, subject, search, newestFirst]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, pageCount - 1);
  const pageItems = filtered.slice(safePage * pageSize, safePage * pageSize + pageSize);
  const rangeStart = filtered.length === 0 ? 0 : safePage * pageSize + 1;
  const rangeEnd = Math.min((safePage + 1) * pageSize, filtered.length);

  function clearFilters() {
    setSearch("");
    setSubject("all");
    setFilter("all");
    setPage(0);
  }

  return (
    <>
      {rowAction && (
        <div
          className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/70 p-4 backdrop-blur-[3px]"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setRowAction(null);
          }}
        >
          <section role="dialog" aria-modal="true" aria-labelledby="creator-row-action-title" className="w-full max-w-[440px] overflow-hidden rounded-2xl border border-[#444a45] bg-[#111411] text-[#edf1ed] shadow-[0_28px_90px_rgba(0,0,0,.65)]">
            <header className="flex items-start justify-between gap-4 border-b border-[#2d332e] px-5 py-4">
              <div className="min-w-0">
                <p className="text-[9px] font-bold uppercase tracking-[.18em] text-[#9ba69d]">PeakScore Creator</p>
                <h2 id="creator-row-action-title" className="mt-1 truncate text-base font-bold">
                  {rowAction.kind === "analytics" ? "Analíticas" : rowAction.kind === "comments" ? "Comentarios" : "Editar contenido"}
                </h2>
                <p className="mt-1 truncate text-[11px] text-[#89938b]">{rowAction.item.title}</p>
              </div>
              <button type="button" onClick={() => setRowAction(null)} aria-label="Cerrar" className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-[#aeb7b0] transition-colors hover:bg-white/10 hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </header>
            {rowAction.kind === "analytics" ? (
              <div className="space-y-4 p-5">
                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-xl border border-[#303831] bg-[#181e19] p-3">
                    <p className="text-[9px] text-[#879189]">Estado</p>
                    <p className="mt-1 text-xs font-semibold text-white">{statusLabel(rowAction.item)}</p>
                  </div>
                  <div className="rounded-xl border border-[#303831] bg-[#181e19] p-3">
                    <p className="text-[9px] text-[#879189]">Acceso</p>
                    <p className="mt-1 text-xs font-semibold text-white">{rowAction.item.access_type === "premium" ? "Premium" : "Gratis"}</p>
                  </div>
                  <div className="rounded-xl border border-[#303831] bg-[#181e19] p-3">
                    <p className="text-[9px] text-[#879189]">Formato</p>
                    <p className="mt-1 text-xs font-semibold text-white">{rowAction.item.content_type === "course" ? "Vídeo" : "Material"}</p>
                  </div>
                </div>
                <p className="text-xs leading-5 text-[#a4ada6]">Las métricas de reproducciones, tiempo de visualización y retención todavía no están conectadas a Creator Studio. No se muestran cifras estimadas ni inventadas.</p>
              </div>
            ) : rowAction.kind === "comments" ? (
              <div className="p-5">
                <p className="text-sm font-semibold text-[#e8ece8]">Conversación del contenido</p>
                <p className="mt-2 text-xs leading-5 text-[#a4ada6]">El panel de comentarios para cursos y materiales aún no está conectado. Este acceso queda preparado junto a cada publicación.</p>
              </div>
            ) : (
              <div className="p-5">
                <p className="text-sm font-semibold text-[#e8ece8]">Edición Premium</p>
                <p className="mt-2 text-xs leading-5 text-[#a4ada6]">El editor de publicaciones existentes todavía no está habilitado. El botón no modificará ni reemplazará el contenido actual.</p>
              </div>
            )}
            <footer className="flex justify-end border-t border-[#2d332e] px-5 py-3">
              <button type="button" onClick={() => setRowAction(null)} className="inline-flex h-9 items-center justify-center rounded-full bg-white px-5 text-xs font-bold text-[#161916] transition-colors hover:bg-[#e7ebe7]">Cerrar</button>
            </footer>
          </section>
        </div>
      )}
      <main className="min-h-[calc(100dvh-76px)] bg-transparent text-[#f1f3f1]">
      <section className="px-4 py-6 sm:px-7 lg:px-9 lg:py-8">
        <div className="mx-auto max-w-[1500px]">
          <header className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="mt-1 text-[27px] font-extrabold tracking-[-.04em] sm:text-[30px]">Mis publicaciones</h1>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => openCreator("material")} className="inline-flex min-h-9 items-center gap-2 rounded-full border border-[#414743] px-3.5 text-xs font-semibold text-[#e0e5e1] transition-colors hover:bg-[#202421]">
                <FileText className="h-4 w-4" /> Subir material
              </button>
              <button type="button" onClick={() => openCreator("course")} className="inline-flex min-h-9 items-center gap-2 rounded-full bg-[#f1f3f1] px-3.5 text-xs font-bold text-[#202421] transition-colors hover:bg-white">
                <Plus className="h-4 w-4" /> Crear curso
              </button>
            </div>
          </header>

          {loadError && (
            <div role="alert" className="mt-5 rounded-xl border border-[#70403c] bg-[#291b1a] p-4 text-sm text-[#e7b6b1]">
              {loadError}
            </div>
          )}

          <div className="mt-7 border-b border-[#343937]">
            <div className="-mb-px flex max-w-full gap-7 overflow-x-auto">
              {FILTERS.map((item) => (
                <button
                  type="button"
                  key={item.id}
                  onClick={() => { setFilter(item.id); setPage(0); }}
                  aria-pressed={filter === item.id}
                  className={"relative shrink-0 border-b-2 px-0.5 pb-3 text-[13px] font-semibold transition-colors " + (filter === item.id ? "border-white text-white" : "border-transparent text-[#a7aea9] hover:text-white")}
                >
                  {item.label}
                  <span className={"ml-2 text-[10px] tabular-nums " + (filter === item.id ? "text-[#d8ded9]" : "text-[#737c76]")}>{counts[item.id]}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#343937] py-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowFilters((value) => !value)}
                aria-expanded={showFilters}
                className={"inline-flex h-9 items-center gap-2 rounded-lg px-3 text-xs font-semibold transition-colors " + (showFilters || subject !== "all" ? "bg-[#292d2a] text-white" : "text-[#a7aea9] hover:bg-[#202421] hover:text-white")}
              >
                <SlidersHorizontal className="h-4 w-4" /> Filtrar
                <ChevronDown className={"h-3.5 w-3.5 transition-transform " + (showFilters ? "rotate-180" : "")} />
              </button>
              {(subject !== "all" || search) && (
                <button type="button" onClick={clearFilters} className="text-[11px] font-semibold text-[#a6cdb0] hover:text-white">Limpiar filtros</button>
              )}
            </div>

            <div className="flex min-w-0 flex-1 items-center justify-end gap-2 sm:flex-none">
              <label className="relative w-full max-w-[280px]">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#77817a]" />
                <input
                  value={search}
                  onChange={(event) => { setSearch(event.target.value); setPage(0); }}
                  placeholder="Buscar publicaciones"
                  aria-label="Buscar publicaciones"
                  className="h-9 w-full rounded-full border border-[#3b413d] bg-[#171a18] pl-9 pr-4 text-xs text-white outline-none transition placeholder:text-[#727b75] focus:border-[#75877a] focus:ring-2 focus:ring-[#238447]/20"
                />
              </label>
              <button
                type="button"
                onClick={() => void loadContents()}
                disabled={loading}
                aria-label="Actualizar publicaciones"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#a7aea9] transition-colors hover:bg-[#202421] hover:text-white disabled:opacity-40"
              >
                <RefreshCw className={"h-4 w-4 " + (loading ? "animate-spin" : "")} />
              </button>
              <button
                type="button"
                onClick={() => setNewestFirst((value) => !value)}
                className="inline-flex h-9 shrink-0 items-center gap-2 rounded-lg px-2.5 text-[11px] font-semibold text-[#a7aea9] transition-colors hover:bg-[#202421] hover:text-white"
                aria-label={newestFirst ? "Ordenar por más antiguos" : "Ordenar por más recientes"}
                title={newestFirst ? "Más recientes primero" : "Más antiguos primero"}
              >
                <ArrowUpDown className="h-4 w-4" />
                Fecha
                {newestFirst ? <ArrowDown className="h-3.5 w-3.5" /> : <ArrowLeft className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>

          {showFilters && (
            <div className="flex flex-wrap items-end gap-3 border-b border-[#343937] bg-[#151816] px-3 py-4">
              <CreatorStudioDropdown
                value={subject}
                onChange={(value) => { setSubject(value); setPage(0); }}
                ariaLabel="Filtrar por asignatura"
                minWidth={232}
                options={[
                  { value: "all", label: "Todas las asignaturas" },
                  ...["Matemáticas", "Lectura Crítica", "Ciencias Naturales", "Sociales y Ciudadanas", "Inglés"].map((item) => ({ value: item, label: item })),
                ]}
              />
              <button type="button" onClick={() => { setSubject("all"); setPage(0); }} className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-[#a8cdb1] transition-colors hover:bg-[#202a22] hover:text-white">
                <X className="h-3.5 w-3.5" /> Limpiar asignatura
              </button>
            </div>
          )}

          <div className="mt-1 overflow-x-auto">
            <div className="min-w-[900px]">
              <div className="grid grid-cols-[minmax(330px,2fr)_135px_175px_145px_125px_105px] items-center gap-4 border-b border-[#343937] px-4 py-3 text-[10px] font-semibold text-[#a5ada7]">
                <span>Contenido</span>
                <span>Formato</span>
                <span>Asignatura</span>
                <span>Estado</span>
                <span>Fecha</span>
                <span>Acceso</span>
              </div>

              {loading ? (
                <div className="divide-y divide-[#282d29]" aria-live="polite" aria-label="Cargando publicaciones">
                  {[0, 1, 2].map((item) => (
                    <div key={item} className="grid grid-cols-[minmax(330px,2fr)_135px_175px_145px_125px_105px] items-center gap-4 px-4 py-4">
                      <div className="flex items-center gap-4">
                        <div className="h-[66px] w-[116px] animate-pulse rounded-md bg-[#252a26]" />
                        <div className="flex-1 space-y-2">
                          <div className="h-3 w-2/5 animate-pulse rounded bg-[#252a26]" />
                          <div className="h-2.5 w-1/4 animate-pulse rounded bg-[#202421]" />
                        </div>
                      </div>
                      {[0, 1, 2, 3, 4].map((cell) => <div key={cell} className="h-3 w-3/4 animate-pulse rounded bg-[#252a26]" />)}
                    </div>
                  ))}
                </div>
              ) : pageItems.length === 0 ? (
                <div className="flex min-h-[260px] flex-col items-center justify-center px-5 text-center">
                  <Library className="h-6 w-6 text-[#707b73]" strokeWidth={1.5} />
                  <h2 className="mt-3 text-sm font-bold text-[#e3e9e4]">{search || filter !== "all" || subject !== "all" ? "No encontramos publicaciones" : "Todavía no tienes publicaciones"}</h2>
                  <p className="mt-1 max-w-sm text-xs leading-5 text-[#89948c]">{search || filter !== "all" || subject !== "all" ? "Cambia los filtros o prueba otra búsqueda." : "Tus cursos y materiales aparecerán aquí cuando los crees."}</p>
                  {search || filter !== "all" || subject !== "all" ? (
                    <button type="button" onClick={clearFilters} className="mt-3 text-xs font-semibold text-[#a8cdb1] hover:text-white">Limpiar filtros</button>
                  ) : (
                    <div className="mt-4 flex flex-wrap justify-center gap-2">
                      <button type="button" onClick={() => openCreator("course")} className="inline-flex h-9 items-center gap-2 rounded-full bg-[#f1f3f1] px-4 text-xs font-bold text-[#202421] hover:bg-white">
                        <Clapperboard className="h-3.5 w-3.5" /> Crear curso
                      </button>
                      <button type="button" onClick={() => openCreator("material")} className="inline-flex h-9 items-center gap-2 rounded-full border border-[#414743] px-4 text-xs font-semibold text-white hover:bg-[#202421]">
                        <FileText className="h-3.5 w-3.5" /> Subir material
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="divide-y divide-[#2b302c]">
                  {pageItems.map((item) => (
                    <article key={item.id} className="group grid grid-cols-[minmax(330px,2fr)_135px_175px_145px_125px_105px] items-center gap-4 px-4 py-3.5 transition-colors hover:bg-[#181b19]">
                      <div className="flex min-w-0 items-center gap-4">
                        <div className="h-[66px] w-[116px] shrink-0 overflow-hidden rounded-md bg-[#252a26]">
                          <ContentThumbnail item={item} />
                        </div>
                        <div className="min-w-0">
                          <h3 className="truncate text-[12px] font-semibold text-[#e7ebe8]">{item.title}</h3>
                          <p className="mt-1 truncate text-[10px] text-[#8e9891]">{item.content_type === "course" ? item.course_name || "Curso en vídeo" : item.material_type || "Material ICFES"}</p>
                          <div className="mt-1.5 flex items-center gap-3">
                            {["published", "private", "scheduled", "pending_review"].includes(item.publication_status) && (
                              <Link href={"/explorador/" + item.id} className="inline-flex items-center text-[10px] font-semibold text-[#d1d6d2] transition-colors hover:text-white">
                                Ver contenido
                              </Link>
                            )}
                            <button type="button" onClick={() => setRowAction({ kind: "analytics", item })} aria-label={"Analíticas de " + item.title} title="Analíticas" className="inline-flex size-6 items-center justify-center rounded-md text-white/85 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50">
                              <BarChart3 className="h-4 w-4" strokeWidth={2} />
                            </button>
                            <button type="button" onClick={() => setRowAction({ kind: "comments", item })} aria-label={"Comentarios de " + item.title} title="Comentarios" className="inline-flex size-6 items-center justify-center rounded-md text-white/85 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50">
                              <MessageCircle className="h-4 w-4" strokeWidth={1.9} />
                            </button>
                            <button type="button" onClick={() => setRowAction({ kind: "edit", item })} aria-label={"Editar " + item.title} title="Editar · Premium" className="inline-flex size-7 items-center justify-center rounded-md border border-[#8c7448]/55 bg-[linear-gradient(135deg,rgba(109,86,47,.22),rgba(24,24,24,.72))] text-[#e9d5ab] shadow-[0_0_12px_rgba(176,143,82,.09)] transition-all hover:border-[#b89a63] hover:bg-[linear-gradient(135deg,rgba(143,111,57,.34),rgba(34,30,23,.92))] hover:text-[#fff1cf] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c6a66b]/60">
                              <Pencil className="h-3.5 w-3.5" strokeWidth={2} />
                            </button>
                          </div>
                        </div>
                      </div>
                      <span className="text-[11px] text-[#c4cbc5]">{item.content_type === "course" ? "Curso en vídeo" : "Material ICFES"}</span>
                      <span className="text-[11px] text-[#c4cbc5]">{item.subject}</span>
                      <span className={"text-[11px] font-semibold " + statusTextTone(item)}>{statusLabel(item)}</span>
                      <span className="text-[11px] text-[#b6beb8]">{formatDate(item.scheduled_at ?? item.published_at ?? item.created_at)}</span>
                      <span className="text-[11px] text-[#c4cbc5]">{item.access_type === "premium" ? "Premium" : "Gratis"}</span>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </div>

          {!loading && filtered.length > 0 && (
            <div className="flex flex-wrap items-center justify-end gap-4 border-t border-[#343937] px-4 py-3 text-[11px] text-[#a2aaa4]">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-medium text-[#89948c]">Filas</span>
                <CreatorStudioDropdown
                  value={String(pageSize)}
                  onChange={(value) => { setPageSize(Number(value)); setPage(0); }}
                  ariaLabel="Filas por página"
                  side="top"
                  minWidth={82}
                  compact
                  options={[
                    { value: "10", label: "10 filas" },
                    { value: "30", label: "30 filas" },
                    { value: "50", label: "50 filas" },
                  ]}
                />
              </div>
              <span className="tabular-nums">{rangeStart}–{rangeEnd} de {filtered.length}</span>
              <div className="flex items-center gap-1">
                <button type="button" onClick={() => setPage(0)} disabled={safePage === 0} aria-label="Primera página" className="rounded p-2 hover:bg-[#252a26] disabled:opacity-30"><ArrowLeft className="h-3.5 w-3.5" /></button>
                <button type="button" onClick={() => setPage((value) => Math.max(0, value - 1))} disabled={safePage === 0} aria-label="Página anterior" className="rounded p-2 hover:bg-[#252a26] disabled:opacity-30"><ArrowLeft className="h-3.5 w-3.5" /></button>
                <button type="button" onClick={() => setPage((value) => Math.min(pageCount - 1, value + 1))} disabled={safePage >= pageCount - 1} aria-label="Página siguiente" className="rounded p-2 hover:bg-[#252a26] disabled:opacity-30"><ArrowRight className="h-3.5 w-3.5" /></button>
                <button type="button" onClick={() => setPage(pageCount - 1)} disabled={safePage >= pageCount - 1} aria-label="Última página" className="rounded p-2 hover:bg-[#252a26] disabled:opacity-30"><ArrowRight className="h-3.5 w-3.5" /></button>
              </div>
            </div>
          )}
        </div>
      </section>
      </main>
    </>
  );
}
