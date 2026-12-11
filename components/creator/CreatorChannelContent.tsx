"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUpDown,
  ChevronDown,
  Clapperboard,
  FileText,
  Library,
  LoaderCircle,
  MessageCircle,
  Pencil,
  Search,
  SlidersHorizontal,
  Trash2,
  Video,
  X,
} from "lucide-react";
import { supabase } from "@/lib/supabase/browser";
import { useCreatorStudio } from "./CreatorStudioContext";
import CreatorStudioDropdown from "./CreatorStudioDropdown";
import CreatorChannelMaterialLibrary from "./CreatorChannelMaterialLibrary";
import CreatorPublicationEditor from "./CreatorPublicationEditor";
import CreatorCommentsManager from "./CreatorCommentsManager";
import CreatorChispasUploader from "./CreatorChispasUploader";

type ContentType = "course" | "material";
type PublicationStatus = "draft" | "private" | "scheduled" | "published" | "pending_review" | "rejected";
type ChannelFilter = "all" | "course" | "material" | "draft" | "pending" | "published";

type CreatorContentRow = {
  id: string;
  title: string;
  description: string;
  content_type: ContentType;
  subject: string;
  access_type: "free" | "premium";
  premium_preview_path: string | null;
  visibility: "private" | "unlisted" | "public";
  publication_status: PublicationStatus;
  created_at: string;
  published_at: string | null;
  material_type: string | null;
  course_name: string | null;
  thumbnail_url: string | null;
  video_preview_url: string | null;
  thumbnail_preview_generated?: boolean;
};

const FILTERS: { id: ChannelFilter; label: string }[] = [
  { id: "all", label: "Todo el contenido" },
  { id: "course", label: "Cursos" },
  { id: "material", label: "Materiales" },
  { id: "draft", label: "Borradores" },
  { id: "pending", label: "En revisión" },
  { id: "published", label: "Publicados" },
];

const SUBJECTS = [
  "Matemáticas",
  "Lectura Crítica",
  "Ciencias Naturales",
  "Sociales y Ciudadanas",
  "Inglés",
];

function statusLabel(status: PublicationStatus) {
  switch (status) {
    case "published": return "Publicado";
    case "pending_review": return "En revisión";
    case "rejected": return "Requiere cambios";
    default: return "Borrador";
  }
}

function statusClass(status: PublicationStatus) {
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
  return new Intl.DateTimeFormat("es-CO", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

function matchesFilter(item: CreatorContentRow, filter: ChannelFilter) {
  if (filter === "all") return true;
  if (filter === "course" || filter === "material") return item.content_type === filter;
  if (filter === "draft") return item.publication_status === "draft";
  if (filter === "pending") return item.publication_status === "pending_review";
  return item.publication_status === "published";
}

function ContentThumbnail({ item }: { item: CreatorContentRow }) {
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
    <div className="flex h-full w-full items-center justify-center bg-[#252a26] text-[#929b94]">
      {item.content_type === "course"
        ? <Video className="h-5 w-5" strokeWidth={1.6} />
        : <FileText className="h-5 w-5" strokeWidth={1.6} />}
    </div>
  );
}

export default function CreatorChannelContent({ initialFilter = "all" }: { initialFilter?: ChannelFilter }) {
  const { openCreator } = useCreatorStudio();
  const [contents, setContents] = useState<CreatorContentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [filter, setFilter] = useState<ChannelFilter>(initialFilter);
  const [search, setSearch] = useState("");
  const [subject, setSubject] = useState("all");
  const [access, setAccess] = useState("all");
  const [showFilters, setShowFilters] = useState(false);
  const [newestFirst, setNewestFirst] = useState(true);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(30);
  const [deleteTarget, setDeleteTarget] = useState<CreatorContentRow | null>(null);
  const [deletingContentId, setDeletingContentId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const [activeEditorItem, setActiveEditorItem] = useState<CreatorContentRow | null>(null);
  const [activeCommentsItem, setActiveCommentsItem] = useState<CreatorContentRow | null>(null);
  const [openingEditorId, setOpeningEditorId] = useState<string | null>(null);

  const loadContents = useCallback(async () => {
    if (initialFilter === "material") {
      setContents([]);
      setLoading(false);
      setLoadError("");
      return;
    }

    setLoading(true);
    setLoadError("");

    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError || !userData.user) {
      setLoadError("Tu sesión no está disponible. Inicia sesión nuevamente para consultar tu contenido.");
      setLoading(false);
      return;
    }

    const { data, error } = await supabase
      .from("creator_contents")
      .select("id,title,description,content_type,subject,access_type,premium_preview_path,visibility,publication_status,created_at,published_at,material_type,course_name")
      .eq("owner_id", userData.user.id)
      .order("created_at", { ascending: false })
      .limit(100);

    if (error) {
      setLoadError("No se pudo cargar el contenido. Inténtalo nuevamente.");
      setLoading(false);
      return;
    }

    const rows = (data ?? []) as unknown as Omit<CreatorContentRow, "thumbnail_url" | "video_preview_url">[];
    let thumbnailsByContent = new Map<string, string>();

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
        const { data: signedImages } = await supabase
          .storage
          .from("creator-content")
          .createSignedUrls(paths, 60 * 60);

        if (signedImages) {
          const urlsByPath = new Map<string, string>();
          signedImages.forEach((image) => {
            if (image.path && image.signedUrl) urlsByPath.set(image.path, image.signedUrl);
          });
          thumbnailsByContent = new Map(
            (assets ?? [])
              .map((asset) => [asset.content_id, urlsByPath.get(asset.object_path) ?? ""] as const)
              .filter((entry) => Boolean(entry[1])),
          );
        }
      }
    }

    setContents(rows.map((item) => ({
      ...item,
      thumbnail_url: thumbnailsByContent.get(item.id) ?? null,
      video_preview_url: null,
    })));
    setLoading(false);
  }, [initialFilter]);

  async function openPublicationEditor(item: CreatorContentRow) {
    if (openingEditorId) return;
    setOpeningEditorId(item.id);
    setLoadError("");

    try {
      const { data: userData, error: userError } = await supabase.auth.getUser();
      if (userError || !userData.user) {
        throw new Error("Tu sesión no está disponible. Inicia sesión nuevamente.");
      }

      const { data: assets, error: assetsError } = await supabase
        .from("creator_content_assets")
        .select("object_path,asset_type,created_at")
        .eq("content_id", item.id)
        .eq("owner_id", userData.user.id)
        .in("asset_type", ["thumbnail", "course_video"])
        .eq("upload_status", "uploaded")
        .order("created_at", { ascending: false });

      if (assetsError) throw assetsError;

      const latestThumbnail = assets?.find((asset) => asset.asset_type === "thumbnail") ?? null;
      const latestVideo = assets?.find((asset) => asset.asset_type === "course_video") ?? null;
      const assetPaths = Array.from(new Set(
        [latestThumbnail?.object_path, latestVideo?.object_path].filter((value): value is string => Boolean(value)),
      ));
      const signedUrlByPath = new Map<string, string>();

      if (assetPaths.length > 0) {
        const { data: signedAssets, error: signingError } = await supabase.storage
          .from("creator-content")
          .createSignedUrls(assetPaths, 60 * 60);
        if (signingError) throw signingError;
        (signedAssets ?? []).forEach((asset) => {
          if (asset.path && asset.signedUrl) signedUrlByPath.set(asset.path, asset.signedUrl);
        });
      }

      const signedThumbnail = latestThumbnail?.object_path
        ? signedUrlByPath.get(latestThumbnail.object_path) ?? null
        : null;
      const signedVideo = latestVideo?.object_path
        ? signedUrlByPath.get(latestVideo.object_path) ?? null
        : null;

      setActiveEditorItem({
        ...item,
        thumbnail_url: signedThumbnail ?? item.thumbnail_url,
        video_preview_url: signedVideo,
        thumbnail_preview_generated: false,
      });
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "No se pudo abrir el editor de la publicación.");
    } finally {
      setOpeningEditorId(null);
    }
  }

  async function confirmDeleteContent() {
    if (!deleteTarget || deletingContentId) return;
    const target = deleteTarget;
    setDeletingContentId(target.id);
    setDeleteError("");

    try {
      const { data: userData, error: userError } = await supabase.auth.getUser();
      if (userError || !userData.user) {
        throw new Error("Tu sesión no está disponible. Inicia sesión nuevamente.");
      }

      const { data: assets, error: assetsError } = await supabase
        .from("creator_content_assets")
        .select("bucket_id,object_path,upload_status")
        .eq("content_id", target.id)
        .eq("owner_id", userData.user.id);

      if (assetsError) throw new Error("No se pudieron preparar los archivos para eliminar el vídeo.");

      // Storage objects must be removed while their asset rows still exist,
      // because the owner's Storage delete policy validates against those rows.
      const pathsByBucket = new Map<string, string[]>();
      for (const asset of assets ?? []) {
        if (asset.upload_status !== "uploaded" || !asset.object_path) continue;
        const paths = pathsByBucket.get(asset.bucket_id) ?? [];
        paths.push(asset.object_path);
        pathsByBucket.set(asset.bucket_id, paths);
      }

      for (const [bucketId, paths] of pathsByBucket) {
        for (let index = 0; index < paths.length; index += 100) {
          const { error: storageError } = await supabase.storage
            .from(bucketId)
            .remove(paths.slice(index, index + 100));
          if (storageError) {
            throw new Error("No se pudieron retirar todos los archivos del vídeo. No se eliminó la publicación.");
          }
        }
      }

      const { data, error } = await supabase.rpc("delete_creator_content", {
        p_content_id: target.id,
      });
      if (error) throw new Error("No se pudo eliminar el vídeo. Inténtalo nuevamente.");

      const result = data as { deleted?: boolean } | null;
      if (!result?.deleted) {
        throw new Error("No se pudo confirmar la eliminación del vídeo.");
      }

      setContents((current) => current.filter((item) => item.id !== target.id));
      if (pageItems.length === 1 && safePage > 0) {
        setPage((current) => Math.max(0, current - 1));
      }
      setDeleteTarget(null);
      setDeleteError("");
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : "No se pudo eliminar el vídeo.");
    } finally {
      setDeletingContentId(null);
    }
  }

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      void loadContents();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [loadContents]);

  useEffect(() => {
    const refreshContents = () => {
      setPage(0);
      void loadContents();
    };
    window.addEventListener("peakscore:creator-content-refresh", refreshContents);
    return () => window.removeEventListener("peakscore:creator-content-refresh", refreshContents);
  }, [loadContents]);

  const counts = useMemo(() => ({
    all: contents.length,
    course: contents.filter((item) => item.content_type === "course").length,
    material: contents.filter((item) => item.content_type === "material").length,
    draft: contents.filter((item) => item.publication_status === "draft").length,
    pending: contents.filter((item) => item.publication_status === "pending_review").length,
    published: contents.filter((item) => item.publication_status === "published").length,
  }), [contents]);

  const filtered = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("es");
    return contents
      .filter((item) => matchesFilter(item, filter))
      .filter((item) => subject === "all" || item.subject === subject)
      .filter((item) => access === "all" || item.access_type === access)
      .filter((item) => {
        if (!query) return true;
        return [
          item.title,
          item.subject,
          item.course_name ?? "",
          item.material_type ?? "",
        ].join(" ").toLocaleLowerCase("es").includes(query);
      })
      .sort((a, b) => {
        const delta = new Date(a.published_at ?? a.created_at).getTime() - new Date(b.published_at ?? b.created_at).getTime();
        return newestFirst ? -delta : delta;
      });
  }, [contents, filter, subject, access, search, newestFirst]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, pageCount - 1);
  const pageItems = filtered.slice(safePage * pageSize, safePage * pageSize + pageSize);
  const rangeStart = filtered.length === 0 ? 0 : safePage * pageSize + 1;
  const rangeEnd = Math.min((safePage + 1) * pageSize, filtered.length);

  if (initialFilter === "material") {
    return (
      <main className="min-h-[calc(100dvh-76px)] w-full bg-[#080808] text-[#f1f3f1]">
        <section className="w-full px-6 pb-8 pt-4 sm:px-8 lg:px-10">
          <CreatorChannelMaterialLibrary
            onUploadDocument={() => openCreator("document")}
          />
        </section>
      </main>
    );
  }

  function chooseFilter(next: ChannelFilter) {
    setFilter(next);
    setPage(0);
  }

  function clearFilters() {
    setSearch("");
    setSubject("all");
    setAccess("all");
    setFilter("all");
    setPage(0);
  }

  return (
    <main className="min-h-[calc(100dvh-76px)] bg-transparent text-[#f1f3f1]">
        <section className="min-w-0 px-4 py-6 sm:px-7 lg:px-9 lg:py-8">
          <div className="mx-auto max-w-[1500px]">
            {filter !== "material" && (
              <header className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="mt-1 text-[26px] font-extrabold tracking-[-.04em] sm:text-[30px]">Contenido del canal</h1>
                  <p className="mt-1 text-sm text-[#969e98]">Gestiona tus cursos y materiales para estudiantes.</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <CreatorChispasUploader onCreated={() => {
                    void loadContents();
                    window.dispatchEvent(new Event("peakscore:creator-content-refresh"));
                  }} />
                  <button type="button" onClick={() => openCreator("material")} className="inline-flex min-h-10 items-center gap-2 rounded-full border border-[#414743] bg-transparent px-4 text-xs font-semibold text-[#e0e5e1] transition-colors hover:bg-[#202421]">
                    <FileText className="h-4 w-4" strokeWidth={1.8} />
                    Subir material
                  </button>
                  <button type="button" onClick={() => openCreator("course")} className="inline-flex min-h-10 items-center gap-2 rounded-full border border-[#7145a5] bg-[#542b83] px-4 text-xs font-bold text-white transition-colors hover:bg-[#66369b]">
                    <Image src="/images/branding/peakscore-navbar-logo.png" alt="" width={20} height={20} unoptimized className="size-5 object-contain" />
                    Añadir curso
                  </button>
                </div>
              </header>
            )}

            {filter !== "material" && (
              <>
                <div className="mt-7 border-b border-[#343937]">
                  <div className="-mb-px flex max-w-full gap-7 overflow-x-auto">
                    {FILTERS.map((item) => (
                      <button
                        type="button"
                        key={item.id}
                        onClick={() => chooseFilter(item.id)}
                        aria-pressed={filter === item.id}
                        className={"relative shrink-0 border-b-2 px-0.5 pb-3 text-[13px] font-semibold transition-colors " + (filter === item.id ? "border-white text-white" : "border-transparent text-[#a7aea9] hover:text-white")}
                      >
                        {item.label}
                        <span className={"ml-2 text-[10px] tabular-nums " + (filter === item.id ? "text-[#d8ded9]" : "text-[#737c76]")}>
                          {counts[item.id]}
                        </span>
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
                  className={"inline-flex h-9 items-center gap-2 rounded-lg px-3 text-xs font-semibold transition-colors " + (showFilters || subject !== "all" || access !== "all" ? "bg-[#292d2a] text-white" : "text-[#a7aea9] hover:bg-[#202421] hover:text-white")}
                >
                  <SlidersHorizontal className="h-4 w-4" />
                  Filtrar
                  <ChevronDown className={"h-3.5 w-3.5 transition-transform " + (showFilters ? "rotate-180" : "")} />
                </button>
                {(subject !== "all" || access !== "all") && (
                  <button type="button" onClick={() => { setSubject("all"); setAccess("all"); setPage(0); }} className="text-[11px] font-semibold text-[#a6cdb0] hover:text-white">
                    Limpiar filtros
                  </button>
                )}
              </div>

              <div className="flex min-w-0 flex-1 items-center justify-end gap-2 sm:flex-none">
                <label className="relative w-full max-w-[280px]">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#77817a]" />
                  <input
                    value={search}
                    onChange={(event) => { setSearch(event.target.value); setPage(0); }}
                    placeholder="Buscar contenido"
                    aria-label="Buscar contenido"
                    className="h-9 w-full rounded-full border border-[#3b413d] bg-[#171a18] pl-9 pr-4 text-xs text-white outline-none transition placeholder:text-[#727b75] focus:border-[#75877a] focus:ring-2 focus:ring-[#238447]/20"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setNewestFirst((value) => !value)}
                  className="inline-flex h-9 shrink-0 items-center gap-2 rounded-lg px-2.5 text-[11px] font-semibold text-[#a7aea9] transition-colors hover:bg-[#202421] hover:text-white"
                  aria-label={newestFirst ? "Ordenar por más antiguos" : "Ordenar por más recientes"}
                  title={newestFirst ? "Más recientes primero" : "Más antiguos primero"}
                >
                  <ArrowUpDown className="h-4 w-4" />
                  <span className="hidden sm:inline">{newestFirst ? "Fecha" : "Fecha"}</span>
                  {newestFirst ? <ArrowDown className="h-3.5 w-3.5" /> : <ArrowRight className="h-3.5 w-3.5 rotate-180" />}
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
                    ...SUBJECTS.map((item) => ({ value: item, label: item })),
                  ]}
                />
                <CreatorStudioDropdown
                  value={access}
                  onChange={(value) => { setAccess(value); setPage(0); }}
                  ariaLabel="Filtrar por acceso"
                  minWidth={158}
                  options={[
                    { value: "all", label: "Cualquier acceso" },
                    { value: "free", label: "Gratis" },
                    { value: "premium", label: "Premium" },
                  ]}
                />
                <button type="button" onClick={clearFilters} className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-[#a8cdb1] transition-colors hover:bg-[#202a22] hover:text-white">
                  <X className="h-3.5 w-3.5" /> Restablecer
                </button>
              </div>
            )}
              </>
            )}


            {filter !== "material" && loadError && (
              <div role="alert" className="mt-5 rounded-xl border border-[#70403c] bg-[#291b1a] px-4 py-3 text-sm text-[#e7b6b1]">
                {loadError}
              </div>
            )}

            {filter === "material" && (
              <div className="mt-0">
                <CreatorChannelMaterialLibrary
                  onUploadDocument={() => openCreator("document")}
                />
              </div>
            )}

            {filter !== "material" && (
              <div className="mt-1 overflow-x-auto">
              <div className="min-w-[940px]">
                <div className="grid grid-cols-[minmax(340px,2.1fr)_135px_180px_145px_130px_120px_48px] items-center gap-4 border-b border-[#343937] px-4 py-3 text-[10px] font-semibold text-[#a5ada7]">
                  <span>Contenido</span>
                  <span>Formato</span>
                  <span>Asignatura</span>
                  <span>Estado</span>
                  <span>Fecha</span>
                  <span>Acceso</span>
                  <span>Acciones</span>
                </div>

                {loading ? (
                  <div className="divide-y divide-[#282d29]" aria-live="polite" aria-label="Cargando contenido">
                    {[0, 1, 2, 3].map((item) => (
                      <div key={item} className="grid grid-cols-[minmax(340px,2.1fr)_135px_180px_145px_130px_120px_48px] items-center gap-4 px-4 py-4">
                        <div className="flex items-center gap-4">
                          <div className="h-[66px] w-[116px] animate-pulse rounded-md bg-[#252a26]" />
                          <div className="flex-1 space-y-2">
                            <div className="h-3 w-2/5 animate-pulse rounded bg-[#252a26]" />
                            <div className="h-2.5 w-1/4 animate-pulse rounded bg-[#202421]" />
                          </div>
                        </div>
                        {[0, 1, 2, 3, 4, 5].map((cell) => <div key={cell} className="h-3 w-3/4 animate-pulse rounded bg-[#252a26]" />)}
                      </div>
                    ))}
                  </div>
                ) : pageItems.length === 0 ? (
                  <div className="flex min-h-[300px] flex-col items-center justify-center px-5 text-center">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#343a35] bg-[#191d1a] text-[#aeb8b0]">
                      {search || filter !== "all" || subject !== "all" || access !== "all" ? <Search className="h-5 w-5" /> : <Library className="h-5 w-5" />}
                    </div>
                    <h2 className="mt-4 text-sm font-bold text-[#e3e8e4]">
                      {search || filter !== "all" || subject !== "all" || access !== "all" ? "Sin resultados para esta búsqueda" : "Todavía no hay contenido"}
                    </h2>
                    <p className="mt-1 max-w-sm text-xs leading-5 text-[#8f9991]">
                      {search || filter !== "all" || subject !== "all" || access !== "all"
                        ? "Prueba otra búsqueda o cambia los filtros."
                        : "Tus cursos y materiales aparecerán aquí cuando los publiques."}
                    </p>
                    {search || filter !== "all" || subject !== "all" || access !== "all" ? (
                      <button type="button" onClick={clearFilters} className="mt-3 text-xs font-semibold text-[#a8cdb1] hover:text-white">Limpiar filtros</button>
                    ) : (
                      <div className="mt-4 flex flex-wrap justify-center gap-2">
                        <button type="button" onClick={() => openCreator("course")} className="inline-flex h-9 items-center gap-2 rounded-full border border-[#7145a5] bg-[#542b83] px-4 text-xs font-bold text-white transition hover:bg-[#66369b]">
                          <Image src="/images/branding/peakscore-navbar-logo.png" alt="" width={18} height={18} unoptimized className="size-[18px] object-contain" /> Añadir curso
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
                      <article key={item.id} className="grid grid-cols-[minmax(340px,2.1fr)_135px_180px_145px_130px_120px_48px] items-center gap-4 px-4 py-3.5 transition-colors hover:bg-[#181b19]">
                        <div className="flex min-w-0 items-center gap-4">
                          <div className="h-[66px] w-[116px] shrink-0 overflow-hidden rounded-md bg-[#242925]">
                            <ContentThumbnail item={item} />
                          </div>
                          <div className="min-w-0">
                            <h3 className="truncate text-[12px] font-semibold text-[#e7ebe8]">{item.title}</h3>
                            <p className="mt-1 truncate text-[10px] text-[#8e9891]">{item.content_type === "course" ? item.course_name || "Curso en vídeo" : item.material_type || "Material ICFES"}</p>
                            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                              {item.publication_status === "published" && (
                                <Link href={"/explorador/" + item.id} className="inline-flex items-center text-[10px] font-semibold text-white transition-colors hover:text-white/80">
                                  Ver publicación
                                </Link>
                              )}
                              <button
                                type="button"
                                onClick={() => void openPublicationEditor(item)}
                                disabled={openingEditorId !== null}
                                aria-label={"Editar " + item.title}
                                title="Editar publicación"
                                className="inline-flex items-center text-white transition-colors hover:text-white/80 disabled:cursor-wait disabled:opacity-50"
                              >
                                {openingEditorId === item.id
                                  ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                                  : <Pencil className="h-3.5 w-3.5" />}
                              </button>
                              <button
                                type="button"
                                onClick={() => setActiveCommentsItem(item)}
                                disabled={item.content_type !== "course" || item.publication_status !== "published" || item.access_type !== "free" || item.visibility === "private"}
                                aria-label={"Comentarios de " + item.title}
                                title={item.content_type !== "course"
                                  ? "Los comentarios están disponibles para vídeos"
                                  : item.publication_status !== "published" || item.access_type !== "free" || item.visibility === "private"
                                    ? "Los comentarios estarán disponibles cuando el vídeo esté publicado, sea gratuito y visible"
                                    : "Comentarios"}
                                className="inline-flex items-center text-white transition-colors hover:text-white/80 disabled:cursor-not-allowed disabled:opacity-35"
                              >
                                <MessageCircle className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                        <span className="text-[11px] text-[#c4cbc5]">{item.content_type === "course" ? "Curso en vídeo" : "Material ICFES"}</span>
                        <span className="text-[11px] text-[#c4cbc5]">{item.subject}</span>
                        <span className={"inline-flex w-fit rounded-full border px-2.5 py-1 text-[10px] font-semibold " + statusClass(item.publication_status)}>{statusLabel(item.publication_status)}</span>
                        <span className="text-[11px] text-[#b6beb8]">{formatDate(item.published_at ?? item.created_at)}</span>
                        <span className="text-[11px] text-[#c4cbc5]">{item.access_type === "premium" ? "Premium" : "Gratis"}</span>
                        {item.content_type === "course" ? (
                          <button
                            type="button"
                            onClick={() => { setDeleteTarget(item); setDeleteError(""); }}
                            disabled={Boolean(deletingContentId)}
                            aria-label={"Eliminar vídeo " + item.title}
                            title="Eliminar vídeo"
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#9d9d9d] transition-colors hover:bg-[#342020] hover:text-[#f08b8b] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9a5555] disabled:cursor-wait disabled:opacity-40"
                          >
                            <Trash2 className="h-4 w-4" strokeWidth={1.8} />
                          </button>
                        ) : <span aria-hidden="true" className="h-9 w-9" />}
                      </article>
                    ))}
                  </div>
                )}
                </div>
              </div>
            )}

            {filter !== "material" && !loading && filtered.length > 0 && (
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

            {activeEditorItem && (
              <CreatorPublicationEditor
                item={activeEditorItem}
                onClose={() => setActiveEditorItem(null)}
                onSaved={() => { void loadContents(); }}
              />
            )}
            {activeCommentsItem && (
              <CreatorCommentsManager
                item={activeCommentsItem}
                onClose={() => setActiveCommentsItem(null)}
              />
            )}
            {deleteTarget && (
              <div
                className="fixed inset-0 z-[120] flex items-center justify-center bg-black/75 p-4"
                onMouseDown={(event) => {
                  if (event.target === event.currentTarget && !deletingContentId) {
                    setDeleteTarget(null);
                    setDeleteError("");
                  }
                }}
              >
                <section
                  role="alertdialog"
                  aria-modal="true"
                  aria-labelledby="delete-creator-video-title"
                  className="w-full max-w-md overflow-hidden rounded-2xl border border-[#414141] bg-[#111111] shadow-[0_24px_80px_rgba(0,0,0,.75)]"
                >
                  <div className="px-5 py-5">
                    <h2 id="delete-creator-video-title" className="text-base font-bold text-white">¿Eliminar este vídeo?</h2>
                    <p className="mt-2 break-words text-sm font-semibold text-[#dedede]">{deleteTarget.title}</p>
                    <p className="mt-2 text-xs leading-5 text-[#929292]">
                      Se eliminará la publicación, sus capítulos y los archivos asociados. Esta acción no se puede deshacer.
                    </p>
                    {deleteError && <p role="alert" className="mt-3 rounded-lg border border-[#70403c] bg-[#291b1a] px-3 py-2 text-xs text-[#e7b6b1]">{deleteError}</p>}
                  </div>
                  <div className="flex justify-end gap-2 border-t border-[#303030] px-5 py-4">
                    <button
                      type="button"
                      onClick={() => { setDeleteTarget(null); setDeleteError(""); }}
                      disabled={Boolean(deletingContentId)}
                      className="h-10 rounded-full border border-[#424242] px-4 text-xs font-semibold text-[#dddddd] transition hover:bg-[#242424] disabled:opacity-40"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={() => void confirmDeleteContent()}
                      disabled={Boolean(deletingContentId)}
                      className="h-10 rounded-full bg-[#a63f46] px-5 text-xs font-extrabold text-white transition hover:bg-[#bc4b53] disabled:cursor-wait disabled:opacity-50"
                    >
                      {deletingContentId === deleteTarget.id ? "Eliminando..." : "Eliminar vídeo"}
                    </button>
                  </div>
                </section>
              </div>
            )}
          </div>
        </section>
    </main>
  );
}
