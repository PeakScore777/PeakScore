"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowDownUp,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Clock3,
  FileText,
  Filter,
  LayoutDashboard,
  Library,
  MoreHorizontal,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Video,
  X,
} from "lucide-react";
import { supabase } from "@/lib/supabase/browser";

type ContentStatus = "draft" | "published" | "pending_review" | "rejected";
type ContentFilter = "all" | "course" | "material" | "draft" | "pending" | "published";

type CreatorContentRow = {
  id: string;
  title: string;
  content_type: "course" | "material";
  subject: string;
  access_type: "free" | "premium";
  publication_status: ContentStatus;
  created_at: string;
  published_at: string | null;
  material_type: string | null;
  course_name: string | null;
  thumbnail_url?: string | null;
};

const FILTERS: { id: ContentFilter; label: string }[] = [
  { id: "all", label: "Todo" },
  { id: "course", label: "Cursos" },
  { id: "material", label: "Materiales" },
  { id: "draft", label: "Borradores" },
  { id: "pending", label: "En revisión" },
  { id: "published", label: "Publicados" },
];

const SUBJECT_TONES: Record<string, string> = {
  "Matemáticas": "from-[#152f46] via-[#315b71] to-[#82a3a0]",
  "Lectura Crítica": "from-[#332941] via-[#65506c] to-[#b58c91]",
  "Ciencias Naturales": "from-[#183c36] via-[#3f7968] to-[#9ab5a0]",
  "Sociales y Ciudadanas": "from-[#4a3425] via-[#8a6543] to-[#c3a17a]",
  "Inglés": "from-[#26314e] via-[#4b638f] to-[#9aabc8]",
};

function statusLabel(status: ContentStatus) {
  switch (status) {
    case "published": return "Publicado";
    case "pending_review": return "En revisión";
    case "rejected": return "Requiere cambios";
    default: return "Borrador";
  }
}

function statusTone(status: ContentStatus) {
  switch (status) {
    case "published": return "border-[#cfe5d4] bg-[#f0f8f1] text-[#28733d]";
    case "pending_review": return "border-[#eadfc8] bg-[#fbf6eb] text-[#8a6424]";
    case "rejected": return "border-[#efd5d2] bg-[#fcf2f1] text-[#a44840]";
    default: return "border-[#e3e7e4] bg-[#f6f7f6] text-[#69736c]";
  }
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Fecha no disponible";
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
  if (filter === "pending") return item.publication_status === "pending_review";
  return item.publication_status === "published";
}

function ContentArtwork({ item }: { item: CreatorContentRow }) {
  const tone = SUBJECT_TONES[item.subject] ?? "from-[#27352e] via-[#536b5c] to-[#a0b2a3]";

  if (item.thumbnail_url) {
    return (
      <div
        role="img"
        aria-label={"Portada de " + item.title}
        className="h-full w-full bg-cover bg-center"
        style={{ backgroundImage: "url(" + item.thumbnail_url + ")" }}
      />
    );
  }

  return (
    <div className={"relative flex h-full w-full items-center justify-center overflow-hidden bg-gradient-to-br " + tone}>
      <div className="absolute -right-6 -top-10 h-28 w-28 rounded-full border border-white/15" />
      <div className="absolute -bottom-12 -left-7 h-32 w-32 rounded-full border border-white/15" />
      <div className="relative flex flex-col items-center gap-2 text-white/90">
        {item.content_type === "course" ? <Video className="h-7 w-7 stroke-[1.4]" /> : <FileText className="h-7 w-7 stroke-[1.4]" />}
        <span className="max-w-[150px] truncate text-[9px] font-bold uppercase tracking-[.18em] text-white/80">{item.subject}</span>
      </div>
      <span className="absolute bottom-2 right-2 rounded bg-black/35 px-1.5 py-0.5 text-[9px] font-semibold text-white">
        {item.content_type === "course" ? "CURSO" : "MATERIAL"}
      </span>
    </div>
  );
}

export default function CreatorStudioHome() {
  const [contents, setContents] = useState<CreatorContentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [filter, setFilter] = useState<ContentFilter>("all");
  const [search, setSearch] = useState("");
  const [sortNewest, setSortNewest] = useState(true);

  const loadContents = useCallback(async () => {
    setLoading(true);
    setLoadError("");

    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError || !userData.user) {
      setLoadError("Tu sesión no está disponible. Inicia sesión nuevamente para consultar tus publicaciones.");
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

    const rows = (data ?? []) as unknown as CreatorContentRow[];
    let thumbnailByContent = new Map<string, string>();

    if (rows.length > 0) {
      const { data: assets } = await supabase
        .from("creator_content_assets")
        .select("content_id,object_path")
        .eq("owner_id", userData.user.id)
        .eq("asset_type", "thumbnail")
        .eq("upload_status", "uploaded")
        .in("content_id", rows.map((item) => item.id));

      const paths = (assets ?? []).map((asset) => asset.object_path).filter(Boolean);
      if (paths.length > 0) {
        const { data: signedImages } = await supabase.storage
          .from("creator-content")
          .createSignedUrls(paths, 60 * 60);

        if (signedImages) {
          const pathToUrl = new Map<string, string>();
          signedImages.forEach((image) => {
            if (image.path && image.signedUrl) pathToUrl.set(image.path, image.signedUrl);
          });
          thumbnailByContent = new Map(
            (assets ?? [])
              .map((asset) => [asset.content_id, pathToUrl.get(asset.object_path) ?? ""] as const)
              .filter((entry) => Boolean(entry[1])),
          );
        }
      }
    }

    setContents(rows.map((item) => ({
      ...item,
      thumbnail_url: thumbnailByContent.get(item.id) ?? null,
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
    published: contents.filter((item) => item.publication_status === "published").length,
    pending: contents.filter((item) => item.publication_status === "pending_review").length,
    drafts: contents.filter((item) => item.publication_status === "draft").length,
  }), [contents]);

  const visibleContents = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase("es");
    return contents
      .filter((item) => matchesFilter(item, filter))
      .filter((item) => {
        if (!normalizedSearch) return true;
        return [item.title, item.subject, item.course_name ?? "", item.material_type ?? ""]
          .join(" ")
          .toLocaleLowerCase("es")
          .includes(normalizedSearch);
      })
      .sort((a, b) => {
        const delta = new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
        return sortNewest ? -delta : delta;
      });
  }, [contents, filter, search, sortNewest]);

  const navigation = [
    { id: "all" as ContentFilter, label: "Panel", icon: LayoutDashboard },
    { id: "all" as ContentFilter, label: "Todo el contenido", icon: Library },
    { id: "course" as ContentFilter, label: "Cursos", icon: Video, count: counts.course },
    { id: "material" as ContentFilter, label: "Materiales", icon: FileText, count: counts.material },
    { id: "draft" as ContentFilter, label: "Borradores", icon: Clock3, count: counts.drafts },
    { id: "pending" as ContentFilter, label: "En revisión", icon: AlertCircle, count: counts.pending },
    { id: "published" as ContentFilter, label: "Publicados", icon: CheckCircle2, count: counts.published },
  ];

  return (
    <main className="min-h-[calc(100dvh-76px)] bg-[#f7f8f7] text-[#202722]">
      <div className="mx-auto flex min-h-[calc(100dvh-76px)] max-w-[1680px]">
        <aside className="hidden w-[238px] shrink-0 border-r border-[#e7eae7] bg-[#fbfcfb] px-4 py-6 lg:flex lg:flex-col">
          <div className="px-3 pb-6">
            <p className="text-[10px] font-extrabold uppercase tracking-[.18em] text-[#89938c]">PeakScore</p>
            <h1 className="mt-1 text-[21px] font-extrabold tracking-[-.04em] text-[#202922]">Creator Studio</h1>
            <p className="mt-1 text-xs text-[#87918a]">Centro de contenido</p>
          </div>

          <div className="space-y-1">
            <p className="mb-2 px-3 text-[9px] font-bold uppercase tracking-[.16em] text-[#9aa39d]">Workspace</p>
            {navigation.slice(0, 4).map((item, index) => {
              const Icon = item.icon;
              const active = index === 0 ? filter === "all" : filter === item.id;
              return (
                <button
                  type="button"
                  key={item.label}
                  onClick={() => setFilter(item.id)}
                  className={"flex min-h-10 w-full items-center gap-3 rounded-lg px-3 text-left text-[12px] font-semibold transition-colors " + (active ? "bg-[#eaf3ec] text-[#27683a]" : "text-[#647068] hover:bg-[#f0f3f0] hover:text-[#27342b]")}
                >
                  <Icon className="h-[16px] w-[16px] shrink-0" strokeWidth={1.8} />
                  <span className="flex-1">{item.label}</span>
                  {item.count !== undefined && <span className="text-[10px] tabular-nums text-[#8b958e]">{item.count}</span>}
                </button>
              );
            })}
          </div>

          <div className="mt-7 space-y-1">
            <p className="mb-2 px-3 text-[9px] font-bold uppercase tracking-[.16em] text-[#9aa39d]">Publicación</p>
            {navigation.slice(4).map((item) => {
              const Icon = item.icon;
              const active = filter === item.id;
              return (
                <button
                  type="button"
                  key={item.label}
                  onClick={() => setFilter(item.id)}
                  className={"flex min-h-10 w-full items-center gap-3 rounded-lg px-3 text-left text-[12px] font-semibold transition-colors " + (active ? "bg-[#eaf3ec] text-[#27683a]" : "text-[#647068] hover:bg-[#f0f3f0] hover:text-[#27342b]")}
                >
                  <Icon className="h-[16px] w-[16px] shrink-0" strokeWidth={1.8} />
                  <span className="flex-1">{item.label}</span>
                  {item.count !== undefined && <span className="text-[10px] tabular-nums text-[#8b958e]">{item.count}</span>}
                </button>
              );
            })}
          </div>

          <div className="mt-auto border-t border-[#e9ece9] pt-5">
            <div className="rounded-xl bg-[#f1f5f1] p-3">
              <p className="text-xs font-bold text-[#36443a]">Tu espacio de creación</p>
              <p className="mt-1 text-[11px] leading-5 text-[#77837a]">Organiza tus clases y recursos para estudiantes de PeakScore.</p>
            </div>
            <Link href="/profesor/crear" className="mt-3 flex min-h-10 items-center justify-center gap-2 rounded-lg bg-[#238447] px-3 text-xs font-bold text-white transition-colors hover:bg-[#1c713b]">
              <Plus className="h-4 w-4" />
              Crear contenido
            </Link>
          </div>
        </aside>

        <section className="min-w-0 flex-1 px-4 py-6 sm:px-7 lg:px-9 lg:py-8">
          <div className="mx-auto max-w-[1280px]">
            <header className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.16em] text-[#849087] lg:hidden">
                  <Library className="h-3.5 w-3.5" /> PeakScore Creator
                </div>
                <h2 className="text-[25px] font-extrabold tracking-[-.045em] text-[#202922] sm:text-[30px]">Panel</h2>
                <p className="mt-1 text-sm text-[#79847c]">Administra tus cursos y materiales desde un solo lugar.</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href="/profesor/material"
                  className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-[#dce3dd] bg-white px-3.5 text-xs font-bold text-[#46534a] transition-colors hover:border-[#bdcbbf] hover:bg-[#f9fbf9]"
                >
                  <FileText className="h-4 w-4" strokeWidth={1.8} />
                  <span className="hidden sm:inline">Subir material</span>
                  <span className="sm:hidden">Material</span>
                </Link>
                <Link
                  href="/profesor/crear"
                  className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#238447] px-4 text-xs font-bold text-white shadow-[0_2px_5px_rgba(29,115,57,.14)] transition-colors hover:bg-[#1c713b]"
                >
                  <Plus className="h-4 w-4" />
                  Crear curso
                </Link>
              </div>
            </header>

            <div className="mt-7 grid grid-cols-2 gap-3 xl:grid-cols-4">
              {[
                { label: "Total de contenido", value: counts.all, icon: Library, detail: "En tu biblioteca" },
                { label: "Publicados", value: counts.published, icon: CheckCircle2, detail: "Disponibles para estudiantes" },
                { label: "En revisión", value: counts.pending, icon: AlertCircle, detail: "Pendientes de evaluación" },
                { label: "Borradores", value: counts.drafts, icon: Clock3, detail: "Aún no publicados" },
              ].map((metric) => {
                const Icon = metric.icon;
                return (
                  <div key={metric.label} className="rounded-xl border border-[#e6eae6] bg-white px-4 py-4 shadow-[0_1px_2px_rgba(18,32,22,.025)] sm:px-5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11px] font-semibold text-[#7d887f]">{metric.label}</p>
                      <Icon className="h-4 w-4 text-[#87938a]" strokeWidth={1.7} />
                    </div>
                    <p className="mt-3 text-[27px] font-bold leading-none tracking-[-.04em] text-[#202922] tabular-nums">{loading ? "—" : metric.value}</p>
                    <p className="mt-2 hidden text-[10px] text-[#98a199] sm:block">{metric.detail}</p>
                  </div>
                );
              })}
            </div>

            <div className="mt-8">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h3 className="text-[17px] font-bold tracking-[-.025em] text-[#263129]">Contenido</h3>
                  <p className="mt-1 text-xs text-[#89938c]">Tus publicaciones, cursos y recursos.</p>
                </div>
                <button
                  type="button"
                  onClick={() => void loadContents()}
                  disabled={loading}
                  className="inline-flex min-h-9 items-center gap-2 rounded-lg px-3 text-xs font-semibold text-[#667269] transition-colors hover:bg-[#edf1ed] disabled:opacity-45"
                >
                  <RefreshCw className={"h-3.5 w-3.5 " + (loading ? "animate-spin" : "")} />
                  Actualizar
                </button>
              </div>

              <div className="mt-4 flex flex-col gap-3 border-b border-[#e2e7e2] sm:flex-row sm:items-center sm:justify-between">
                <div className="-mb-px flex max-w-full gap-5 overflow-x-auto">
                  {FILTERS.map((item) => (
                    <button
                      type="button"
                      key={item.id}
                      onClick={() => setFilter(item.id)}
                      aria-pressed={filter === item.id}
                      className={"relative shrink-0 border-b-2 px-0.5 pb-3 text-xs font-semibold transition-colors " + (filter === item.id ? "border-[#248449] text-[#246c3d]" : "border-transparent text-[#78847b] hover:text-[#354339]")}
                    >
                      {item.label}
                      {item.id === "all" && <span className="ml-1.5 text-[10px] text-[#9aa39d]">{counts.all}</span>}
                    </button>
                  ))}
                </div>
                <div className="mb-2 flex items-center gap-2 sm:mb-2">
                  <label className="relative min-w-0 flex-1 sm:w-[230px] sm:flex-none">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9aa39d]" />
                    <input
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                      placeholder="Buscar contenido"
                      aria-label="Buscar contenido"
                      className="h-9 w-full rounded-lg border border-[#e0e6e0] bg-white pl-9 pr-3 text-xs text-[#263129] outline-none transition placeholder:text-[#a0a9a2] focus:border-[#8ab397] focus:ring-3 focus:ring-[#238447]/10"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => setSortNewest((value) => !value)}
                    className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-[#e0e6e0] bg-white px-2.5 text-[11px] font-semibold text-[#667269] transition-colors hover:bg-[#f7f9f7]"
                    aria-label={sortNewest ? "Ordenar por más antiguos" : "Ordenar por más recientes"}
                  >
                    <ArrowDownUp className="h-3.5 w-3.5" />
                    <span className="hidden md:inline">{sortNewest ? "Más recientes" : "Más antiguos"}</span>
                    <ChevronDown className="h-3 w-3" />
                  </button>
                </div>
              </div>

              {loadError && (
                <div role="alert" className="mt-5 flex items-start gap-3 rounded-xl border border-[#eed5d2] bg-[#fcf3f2] p-4 text-sm text-[#98483f]">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{loadError}</span>
                </div>
              )}

              <div className="mt-2">
                <div className="hidden grid-cols-[minmax(250px,1.8fr)_minmax(120px,.8fr)_minmax(130px,.8fr)_minmax(110px,.65fr)_minmax(100px,.65fr)] gap-4 px-3 py-3 text-[9px] font-bold uppercase tracking-[.13em] text-[#9aa39d] xl:grid">
                  <span>Contenido</span>
                  <span>Tipo</span>
                  <span>Asignatura</span>
                  <span>Estado</span>
                  <span>Fecha</span>
                </div>

                {loading ? (
                  <div className="space-y-2 py-2" aria-live="polite" aria-label="Cargando contenido">
                    {[0, 1, 2, 3].map((item) => (
                      <div key={item} className="flex animate-pulse items-center gap-3 rounded-xl border border-[#edf0ed] bg-white p-3">
                        <div className="h-[62px] w-[104px] shrink-0 rounded-md bg-[#edf1ed]" />
                        <div className="min-w-0 flex-1 space-y-2">
                          <div className="h-3 w-2/5 rounded bg-[#edf1ed]" />
                          <div className="h-2.5 w-1/4 rounded bg-[#f1f3f1]" />
                        </div>
                        <div className="hidden h-5 w-20 rounded-full bg-[#edf1ed] sm:block" />
                      </div>
                    ))}
                  </div>
                ) : visibleContents.length === 0 ? (
                  <div className="flex min-h-[270px] flex-col items-center justify-center rounded-xl border border-dashed border-[#dce4dc] bg-white px-5 py-10 text-center">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#f0f5f0] text-[#728078]">
                      {search || filter !== "all" ? <Search className="h-5 w-5" /> : <BookOpen className="h-5 w-5" />}
                    </div>
                    <h4 className="mt-4 text-sm font-bold text-[#303b33]">
                      {search || filter !== "all" ? "No encontramos contenido" : "Tu biblioteca está lista"}
                    </h4>
                    <p className="mt-1 max-w-sm text-xs leading-5 text-[#87928a]">
                      {search || filter !== "all"
                        ? "Prueba con otra búsqueda o cambia el filtro seleccionado."
                        : "Cuando publiques tu primer curso o material, aparecerá aquí."}
                    </p>
                    {!search && filter === "all" && (
                      <Link href="/profesor/crear" className="mt-4 inline-flex min-h-9 items-center gap-2 rounded-lg bg-[#238447] px-3.5 text-xs font-bold text-white transition-colors hover:bg-[#1c713b]">
                        <Plus className="h-3.5 w-3.5" /> Crear primer curso
                      </Link>
                    )}
                    {(search || filter !== "all") && (
                      <button type="button" onClick={() => { setSearch(""); setFilter("all"); }} className="mt-4 inline-flex min-h-9 items-center gap-2 rounded-lg border border-[#dfe6df] px-3.5 text-xs font-semibold text-[#58655c] hover:bg-[#f7f9f7]">
                        <X className="h-3.5 w-3.5" /> Limpiar filtros
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="divide-y divide-[#edf0ed] overflow-hidden rounded-xl border border-[#e7ebe7] bg-white">
                    {visibleContents.map((item) => (
                      <article key={item.id} className="group grid gap-3 px-3 py-3 transition-colors hover:bg-[#fbfcfb] sm:px-4 xl:grid-cols-[minmax(250px,1.8fr)_minmax(120px,.8fr)_minmax(130px,.8fr)_minmax(110px,.65fr)_minmax(100px,.65fr)] xl:items-center xl:gap-4">
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="aspect-video h-[66px] w-[116px] shrink-0 overflow-hidden rounded-md bg-[#e9eee9] sm:h-[72px] sm:w-[128px]">
                            <ContentArtwork item={item} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <h4 className="truncate text-[12px] font-bold text-[#2c362f] sm:text-[13px]">{item.title}</h4>
                            <p className="mt-1 truncate text-[10px] text-[#87918a]">{item.content_type === "course" ? item.course_name : item.material_type}</p>
                            <div className="mt-2 flex items-center gap-2 xl:hidden">
                              <span className={"rounded-full border px-2 py-0.5 text-[9px] font-semibold " + statusTone(item.publication_status)}>{statusLabel(item.publication_status)}</span>
                              <span className="text-[9px] text-[#929b94]">{item.subject}</span>
                            </div>
                          </div>
                        </div>
                        <div className="hidden xl:block">
                          <span className="text-[11px] font-medium text-[#58645b]">{item.content_type === "course" ? "Curso en vídeo" : "Material ICFES"}</span>
                        </div>
                        <div className="hidden xl:block">
                          <span className="text-[11px] text-[#69756c]">{item.subject}</span>
                        </div>
                        <div className="hidden xl:block">
                          <span className={"inline-flex rounded-full border px-2.5 py-1 text-[10px] font-semibold " + statusTone(item.publication_status)}>{statusLabel(item.publication_status)}</span>
                        </div>
                        <div className="flex items-center justify-between gap-3 xl:block">
                          <span className="text-[10px] text-[#8a948d] xl:text-[11px]">{formatDate(item.created_at)}</span>
                          {item.publication_status === "published" ? (
                            <Link href={"/explorador/" + item.id} className="inline-flex min-h-8 items-center gap-1 rounded-md px-2 text-[10px] font-bold text-[#347448] opacity-100 transition-colors hover:bg-[#edf6ef] xl:opacity-0 xl:group-hover:opacity-100">
                              Ver contenido <ArrowUpRight className="h-3 w-3" />
                            </Link>
                          ) : (
                            <span className="text-[9px] text-[#9ba49d] xl:hidden">{item.access_type === "premium" ? "Premium" : "Gratis"}</span>
                          )}
                        </div>
                      </article>
                    ))}
                  </div>
                )}

                {!loading && visibleContents.length > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-2 px-1 py-3 text-[10px] text-[#929b94]">
                    <span>{visibleContents.length} {visibleContents.length === 1 ? "elemento" : "elementos"}</span>
                    <span>Se muestran hasta 100 publicaciones recientes</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
      </div>

      <div className="sticky bottom-0 z-20 flex items-center justify-around border-t border-[#e4e9e4] bg-white/95 px-2 py-2 backdrop-blur lg:hidden">
        {[
          { id: "all" as ContentFilter, label: "Panel", icon: LayoutDashboard },
          { id: "course" as ContentFilter, label: "Cursos", icon: Video },
          { id: "material" as ContentFilter, label: "Materiales", icon: FileText },
          { id: "published" as ContentFilter, label: "Publicados", icon: CheckCircle2 },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={"flex min-w-[62px] flex-col items-center gap-1 rounded-lg px-3 py-1.5 text-[9px] font-semibold " + (filter === item.id ? "text-[#247541]" : "text-[#849088]")}
            >
              <Icon className="h-4 w-4" strokeWidth={1.8} />
              {item.label}
            </button>
          );
        })}
      </div>
    </main>
  );
}
