"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUpDown,
  BarChart3,
  ChevronDown,
  FileText,
  Library,
  MessageCircle,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Trash2,
  LoaderCircle,
  Video,
  X,
} from "lucide-react";
import { supabase } from "@/lib/supabase/browser";
import { useCreatorStudio } from "./CreatorStudioContext";
import CreatorStudioDropdown from "./CreatorStudioDropdown";
import CreatorPublicationEditor from "./CreatorPublicationEditor";
import CreatorCommentsManager from "./CreatorCommentsManager";
import CreatorChispasUploader from "./CreatorChispasUploader";

type PublicationStatus = "draft" | "private" | "scheduled" | "published" | "pending_review" | "rejected";
type ContentFilter = "all" | "course" | "chispas" | "material" | "draft" | "private" | "pending" | "scheduled" | "published";

type CreatorContentRow = {
  id: string;
  title: string;
  description: string;
  content_type: "course" | "material";
  is_short: boolean;
  subject: string;
  access_type: "free" | "premium";
  premium_preview_path: string | null;
  visibility: "private" | "unlisted" | "public";
  publication_status: PublicationStatus;
  created_at: string;
  published_at: string | null;
  scheduled_at: string | null;
  material_type: string | null;
  course_name: string | null;
  thumbnail_url: string | null;
  thumbnail_fallback_url: string | null;
  video_preview_url: string | null;
  thumbnail_cache_scope: string;
  thumbnail_preview_generated?: boolean;
};

type RowAction = {
  kind: "analytics" | "comments" | "edit";
  item: CreatorContentRow;
};

const FILTERS: { id: ContentFilter; label: string }[] = [
  { id: "all", label: "Todo" },
  { id: "course", label: "Cursos" },
  { id: "chispas", label: "Chispas" },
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
      return item.visibility === "unlisted" ? "Solo con enlace" : item.visibility === "private" ? "Privado" : "Público";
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
  if (filter === "chispas") return item.is_short;
  if (filter === "course") return item.content_type === "course" && !item.is_short;
  if (filter === "material") return item.content_type === "material";
  if (filter === "draft") return item.publication_status === "draft";
  if (filter === "private") return item.publication_status === "private";
  if (filter === "pending") return item.publication_status === "pending_review";
  if (filter === "scheduled") return item.publication_status === "scheduled";
  return item.publication_status === "published";
}

function creatorPosterCacheKey(item: CreatorContentRow) {
  return "peakscore:creator-poster:v1:" + item.thumbnail_cache_scope + ":" + item.id;
}

async function captureCreatorPoster(videoUrl: string): Promise<string> {
  const video = document.createElement("video");
  video.crossOrigin = "anonymous";
  video.preload = "metadata";
  video.muted = true;
  video.playsInline = true;

  const waitFor = (eventName: string, timeoutMs = 10000) => new Promise<void>((resolve, reject) => {
    const timeout = window.setTimeout(() => {
      cleanup();
      reject(new Error("No se pudo preparar la portada del vídeo."));
    }, timeoutMs);
    const cleanup = () => {
      window.clearTimeout(timeout);
      video.removeEventListener(eventName, onReady);
      video.removeEventListener("error", onError);
    };
    const onReady = () => { cleanup(); resolve(); };
    const onError = () => { cleanup(); reject(new Error("No se pudo leer el vídeo para generar la portada.")); };
    video.addEventListener(eventName, onReady, { once: true });
    video.addEventListener("error", onError, { once: true });
  });

  try {
    video.src = videoUrl;
    video.load();
    if (video.readyState < HTMLMediaElement.HAVE_METADATA) {
      await waitFor("loadedmetadata");
    }
    if (!Number.isFinite(video.duration) || video.duration <= 0) {
      throw new Error("El vídeo no tiene una duración válida.");
    }

    const targetTime = Math.min(Math.max(video.duration * 0.2, 0.25), Math.max(video.duration - 0.1, 0.25));
    const seeked = waitFor("seeked");
    video.currentTime = targetTime;
    await seeked;
    if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
      await waitFor("loadeddata");
    }
    if (!video.videoWidth || !video.videoHeight) {
      throw new Error("No se pudo obtener un fotograma del vídeo.");
    }

    const scale = Math.min(1, 480 / video.videoWidth);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("No se pudo preparar la portada.");

    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.66));
    if (!blob) throw new Error("No se pudo crear la portada.");

    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("No se pudo guardar la portada."));
      reader.onerror = () => reject(new Error("No se pudo guardar la portada."));
      reader.readAsDataURL(blob);
    });
  } finally {
    video.pause();
    video.removeAttribute("src");
    video.load();
  }
}

function ContentThumbnail({ item, prioritize }: { item: CreatorContentRow; prioritize: boolean }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [cachedPoster, setCachedPoster] = useState<string | null>(null);
  const [usingFallback, setUsingFallback] = useState(false);
  const [fallbackFailed, setFallbackFailed] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset thumbnail fallback state when the content item changes.
    setCachedPoster(null);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset thumbnail fallback state when the content item changes.
    setUsingFallback(false);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset thumbnail fallback state when the content item changes.
    setFallbackFailed(false);

    if (item.thumbnail_url) return;

    const cacheKey = creatorPosterCacheKey(item);
    try {
      const cached = window.localStorage.getItem(cacheKey);
      if (cached?.startsWith("data:image/")) {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- hydrate the generated poster from the browser cache.
        setCachedPoster(cached);
        return;
      }
    } catch {
      // Storage may be unavailable; extraction still works for this visit.
    }

    if (!item.video_preview_url) return;

    const container = containerRef.current;
    if (!container) return;

    let cancelled = false;
    let attempted = false;
    const observer = new IntersectionObserver((entries) => {
      if (attempted || !entries.some((entry) => entry.isIntersecting)) return;
      attempted = true;
      observer.disconnect();

      void captureCreatorPoster(item.video_preview_url as string)
        .then((poster) => {
          if (cancelled) return;
          setCachedPoster(poster);
          try { window.localStorage.setItem(cacheKey, poster); } catch { /* Storage quota/permissions */ }
        })
        .catch(() => {
          // Keep the stable fallback card; never block the Creator table.
        });
    }, { rootMargin: "180px 0px" });

    observer.observe(container);
    return () => {
      cancelled = true;
      observer.disconnect();
    };
  }, [
    item.id,
    item.thumbnail_cache_scope,
    item.thumbnail_url,
    item.thumbnail_fallback_url,
    item.video_preview_url,
  ]);

  const primaryImage = item.thumbnail_url;
  const fallbackImage = item.thumbnail_fallback_url;
  const src = primaryImage
    ? (usingFallback ? fallbackImage : primaryImage)
    : cachedPoster;

  return (
    <div ref={containerRef} className="relative h-full w-full overflow-hidden bg-[#222222]">
      {src && !fallbackFailed ? (
        <img
          src={src}
          alt={"Miniatura de " + item.title}
          loading={prioritize ? "eager" : "lazy"}
          decoding="async"
          fetchPriority={prioritize ? "high" : "low"}
          onError={() => {
            if (primaryImage && fallbackImage && !usingFallback) {
              setUsingFallback(true);
            } else {
              setFallbackFailed(true);
            }
          }}
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-[#222222] text-[#929b94]">
          {item.content_type === "course"
            ? <Video className="h-5 w-5" strokeWidth={1.6} />
            : <FileText className="h-5 w-5" strokeWidth={1.6} />}
        </div>
      )}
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
  const [openingEditorId, setOpeningEditorId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CreatorContentRow | null>(null);
  const [deletingContent, setDeletingContent] = useState(false);
  const [deleteContentError, setDeleteContentError] = useState("");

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
      .select("id,title,description,content_type,is_short,subject,access_type,premium_preview_path,visibility,publication_status,created_at,published_at,scheduled_at,material_type,course_name")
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
        .in("content_id", rows.map((item) => item.id))
        .order("created_at", { ascending: false });

      const availableAssets = assets ?? [];
      const thumbnailsByContent = new Map<string, (typeof availableAssets)[number]>();
      const videosByContent = new Map<string, (typeof availableAssets)[number]>();

      // Results are newest first. Keep only the latest uploaded asset of each kind.
      availableAssets.forEach((asset) => {
        if (asset.asset_type === "thumbnail" && !thumbnailsByContent.has(asset.content_id)) {
          thumbnailsByContent.set(asset.content_id, asset);
        } else if (asset.asset_type === "course_video" && !videosByContent.has(asset.content_id)) {
          videosByContent.set(asset.content_id, asset);
        }
      });

      const rowById = new Map(rows.map((item) => [item.id, item]));
      const thumbnailFallbackAssets = Array.from(thumbnailsByContent.values());
      const videoAssetsToSign = Array.from(videosByContent.values()).filter((asset) => {
        if (thumbnailsByContent.has(asset.content_id)) return false;
        const cacheKey = "peakscore:creator-poster:v1:" + userData.user.id + ":" + asset.content_id;
        try {
          return !window.localStorage.getItem(cacheKey);
        } catch {
          return true;
        }
      });

      const assetsToSign = [...thumbnailFallbackAssets, ...videoAssetsToSign];
      const paths = Array.from(new Set(assetsToSign.map((asset) => asset.object_path).filter(Boolean)));
      const signedUrlByPath = new Map<string, string>();

      if (paths.length > 0) {
        const { data: signedAssets } = await supabase.storage
          .from("creator-content")
          .createSignedUrls(paths, 6 * 60 * 60);

        (signedAssets ?? []).forEach((asset) => {
          if (asset.path && asset.signedUrl) signedUrlByPath.set(asset.path, asset.signedUrl);
        });
      }

      availableAssets.forEach((asset) => {
        if (asset.asset_type !== "thumbnail" || thumbnailByContent.has(asset.content_id)) return;
        const row = rowById.get(asset.content_id);
        const publicEligible = row?.publication_status === "published"
          && row.access_type === "free"
          && row.visibility === "public";
        const signedFallback = signedUrlByPath.get(asset.object_path);
        if (publicEligible) {
          thumbnailByContent.set(
            asset.content_id,
            supabase.storage.from("creator-public-thumbnails").getPublicUrl(asset.object_path).data.publicUrl,
          );
          if (signedFallback) videoPreviewByContent.set(asset.content_id, signedFallback);
        } else if (signedFallback) {
          thumbnailByContent.set(asset.content_id, signedFallback);
        }
      });

      // Sign a source video only if there is no saved thumbnail and no locally
      // cached poster for this account/content pair.
      videoAssetsToSign.forEach((asset) => {
        const signedUrl = signedUrlByPath.get(asset.object_path);
        if (signedUrl) videoPreviewByContent.set(asset.content_id, signedUrl);
      });
    }

    setContents(rows.map((item) => ({
      ...item,
      thumbnail_url: thumbnailByContent.get(item.id) ?? null,
      thumbnail_fallback_url: videoPreviewByContent.get(item.id) ?? null,
      video_preview_url: videoPreviewByContent.get(item.id) ?? null,
      thumbnail_cache_scope: userData.user.id,
    })));
    setLoading(false);
  }, []);

  async function openPublicationEditor(item: CreatorContentRow) {
    if (openingEditorId) return;
    setOpeningEditorId(item.id);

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

      let generatedPoster: string | null = null;
      if (!signedThumbnail) {
        try {
          const cachedPoster = window.localStorage.getItem(creatorPosterCacheKey({
            ...item,
            thumbnail_cache_scope: userData.user.id,
          }));
          if (cachedPoster?.startsWith("data:image/")) generatedPoster = cachedPoster;
        } catch {
          // El editor todavía puede generar una portada desde la URL firmada del vídeo.
        }
      }

      setRowAction({
        kind: "edit",
        item: {
          ...item,
          thumbnail_url: signedThumbnail ?? item.thumbnail_url ?? generatedPoster,
          thumbnail_fallback_url: signedVideo,
          video_preview_url: signedVideo,
          thumbnail_preview_generated: !signedThumbnail && Boolean(generatedPoster),
        },
      });
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "No se pudieron preparar la miniatura y el vídeo.");
    } finally {
      setOpeningEditorId(null);
    }
  }

  async function confirmDeleteContent() {
    const target = deleteTarget;
    if (!target || deletingContent) return;

    setDeletingContent(true);
    setDeleteContentError("");

    try {
      const { data: userData, error: authError } = await supabase.auth.getUser();
      if (authError || !userData.user) {
        throw new Error("Tu sesión no está disponible. Inicia sesión nuevamente.");
      }

      const { data: assets, error: assetsError } = await supabase
        .from("creator_content_assets")
        .select("object_path,asset_type")
        .eq("content_id", target.id)
        .eq("owner_id", userData.user.id);

      if (assetsError) throw assetsError;

      const privatePaths = Array.from(new Set((assets ?? []).map((asset) => asset.object_path).filter(Boolean)));
      const publicThumbnailPaths = Array.from(new Set(
        (assets ?? [])
          .filter((asset) => asset.asset_type === "thumbnail")
          .map((asset) => asset.object_path)
          .filter(Boolean),
      ));

      // Storage files must be removed through the Storage API, never by
      // deleting storage.objects rows in SQL.
      if (publicThumbnailPaths.length > 0) {
        const { error: publicDeleteError } = await supabase.storage
          .from("creator-public-thumbnails")
          .remove(publicThumbnailPaths);
        if (publicDeleteError) throw publicDeleteError;
      }

      if (privatePaths.length > 0) {
        const { error: privateDeleteError } = await supabase.storage
          .from("creator-content")
          .remove(privatePaths);
        if (privateDeleteError) throw privateDeleteError;
      }

      const { data: deleteResult, error: deleteError } = await supabase.rpc("delete_creator_content", {
        p_content_id: target.id,
      });
      if (deleteError) throw deleteError;

      const result = deleteResult as { deleted?: boolean } | null;
      if (!result?.deleted) {
        throw new Error("Supabase no confirmó la eliminación de la publicación.");
      }

      setDeleteTarget(null);
      setDeleteContentError("");
      setPage(0);
      await loadContents();
    } catch (error) {
      setDeleteContentError(
        error instanceof Error
          ? error.message
          : "No se pudo eliminar el vídeo. Comprueba tu conexión e inténtalo de nuevo.",
      );
    } finally {
      setDeletingContent(false);
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch the initial creator library and populate its remote state.
    void loadContents();
  }, [loadContents]);

  const counts = useMemo(() => ({
    all: contents.length,
    course: contents.filter((item) => item.content_type === "course" && !item.is_short).length,
    chispas: contents.filter((item) => item.is_short).length,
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
      {deleteTarget && (
        <div
          className="fixed inset-0 z-[10020] flex items-center justify-center bg-black/75 px-4 py-6 backdrop-blur-[3px]"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !deletingContent) {
              setDeleteTarget(null);
              setDeleteContentError("");
            }
          }}
        >
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="creator-delete-title"
            aria-describedby="creator-delete-description"
            className="relative w-full max-w-[560px] rounded-[24px] border border-[#363636] bg-[#0b0b0b] px-5 pb-6 pt-7 text-[#f1f1f1] shadow-[0_28px_90px_rgba(0,0,0,.78)] sm:px-8 sm:pb-7 sm:pt-8"
          >
            <button
              type="button"
              aria-label="Cerrar"
              disabled={deletingContent}
              onClick={() => { setDeleteTarget(null); setDeleteContentError(""); }}
              className="absolute right-4 top-4 flex size-8 items-center justify-center rounded-lg text-[#9a9a9a] transition-colors hover:bg-[#242424] hover:text-white disabled:opacity-40"
            >
              <X className="h-5 w-5" />
            </button>

            <h2 id="creator-delete-title" className="max-w-[470px] pr-8 text-[23px] font-extrabold leading-[1.2] tracking-[-.025em] sm:text-[27px]">
              ¿De verdad quieres eliminar este vídeo?
            </h2>
            <p id="creator-delete-description" className="mt-4 max-w-[480px] text-[14px] leading-6 text-[#a4a4a4] sm:text-[16px] sm:leading-7">
              Se eliminarán el vídeo, sus miniaturas, capítulos, comentarios y estadísticas. No podrás recuperarlo después.
            </p>

            {deleteContentError && (
              <p role="alert" className="mt-4 rounded-xl border border-[#633333] bg-[#241010] px-3 py-2.5 text-xs leading-5 text-[#ffaaaa]">
                {deleteContentError}
              </p>
            )}

            <div className="mt-7 flex flex-col-reverse items-stretch justify-end gap-3 sm:flex-row sm:items-center">
              <button
                type="button"
                disabled={deletingContent}
                onClick={() => { setDeleteTarget(null); setDeleteContentError(""); }}
                className="inline-flex min-h-[48px] items-center justify-center rounded-full border border-[#424242] bg-[#202020] px-7 text-[14px] font-bold text-[#ededed] transition-colors hover:bg-[#2b2b2b] disabled:cursor-not-allowed disabled:opacity-50 sm:min-w-[145px]"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={deletingContent}
                onClick={() => void confirmDeleteContent()}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-[#e84b55] px-7 text-[14px] font-extrabold text-white shadow-[0_8px_22px_rgba(232,75,85,.2)] transition-colors hover:bg-[#d83d47] disabled:cursor-not-allowed disabled:opacity-55 sm:min-w-[205px]"
              >
                {deletingContent ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                {deletingContent ? "Eliminando..." : "Eliminar publicación"}
              </button>
            </div>
          </section>
        </div>
      )}
      {rowAction?.kind === "analytics" && (
        <div className="fixed inset-0 z-[10010] flex items-center justify-center bg-black/75 p-4 backdrop-blur-[3px]" onMouseDown={(event) => { if (event.target === event.currentTarget) setRowAction(null); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="creator-row-action-title" className="w-full max-w-[520px] overflow-hidden rounded-2xl border border-[#383838] bg-[#0c0c0c] text-[#edf1ed] shadow-[0_28px_90px_rgba(0,0,0,.65)]">
            <header className="flex items-start justify-between gap-4 border-b border-[#303030] px-5 py-4">
              <div className="min-w-0">
                <p className="text-[9px] font-bold uppercase tracking-[.18em] text-[#9ba69d]">PeakScore Creator</p>
                <h2 id="creator-row-action-title" className="mt-1 truncate text-base font-bold">Analíticas</h2>
                <p className="mt-1 truncate text-[11px] text-[#89938b]">{rowAction.item.title}</p>
              </div>
              <button type="button" onClick={() => setRowAction(null)} aria-label="Cerrar" className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-[#aeb7b0] transition-colors hover:bg-white/10 hover:text-white"><X className="h-4 w-4" /></button>
            </header>
            <div className="space-y-4 p-5">
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-xl border border-[#343434] bg-[#171717] p-3"><p className="text-[9px] text-[#879189]">Estado</p><p className="mt-1 text-xs font-semibold text-white">{statusLabel(rowAction.item)}</p></div>
                <div className="rounded-xl border border-[#343434] bg-[#171717] p-3"><p className="text-[9px] text-[#879189]">Acceso</p><p className="mt-1 text-xs font-semibold text-white">{rowAction.item.access_type === "premium" ? "Premium" : "Gratis"}</p></div>
                <div className="rounded-xl border border-[#343434] bg-[#171717] p-3"><p className="text-[9px] text-[#879189]">Formato</p><p className="mt-1 text-xs font-semibold text-white">{rowAction.item.content_type === "course" ? "Vídeo" : "Material"}</p></div>
              </div>
              <p className="text-xs leading-5 text-[#a4ada6]">Las métricas reales de reproducciones, tiempo de visualización y retención todavía no están conectadas a Creator Studio.</p>
            </div>
            <footer className="flex justify-end border-t border-[#303030] px-5 py-3"><button type="button" onClick={() => setRowAction(null)} className="inline-flex h-9 items-center justify-center rounded-full bg-white px-5 text-xs font-bold text-[#161916] transition-colors hover:bg-[#e7ebe7]">Cerrar</button></footer>
          </section>
        </div>
      )}
      {rowAction?.kind === "comments" && <CreatorCommentsManager item={rowAction.item} onClose={() => setRowAction(null)} />}
      {rowAction?.kind === "edit" && <CreatorPublicationEditor item={rowAction.item} onClose={() => setRowAction(null)} onSaved={() => { void loadContents(); }} />}
      <main className="min-h-[calc(100dvh-76px)] bg-transparent text-[#f1f3f1]">
      <section className="px-4 py-6 sm:px-7 lg:px-9 lg:py-8">
        <div className="mx-auto max-w-[1500px]">
          
          <header className="mt-9 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="mt-1 text-[27px] font-extrabold tracking-[-.04em] sm:text-[30px]">Mis publicaciones</h1>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <CreatorChispasUploader onCreated={() => { void loadContents(); }} />
              <button type="button" onClick={() => openCreator("course")} className="hidden min-[761px]:inline-flex h-11 items-center gap-1 rounded-full border border-[#7145a5] bg-[#542b83] px-3.5 text-xs font-bold text-white transition-colors hover:bg-[#66369b]">
                <Plus className="size-5 shrink-0" strokeWidth={2.4} aria-hidden="true" /> Añadir curso
              </button>
            </div>
          </header>

          {loadError && (
            <div role="alert" className="mt-5 rounded-xl border border-[#70403c] bg-[#291b1a] p-4 text-sm text-[#e7b6b1]">
              {loadError}
            </div>
          )}

          <div className="mt-7 border-b border-[#323232]">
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

          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#323232] py-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowFilters((value) => !value)}
                aria-expanded={showFilters}
                className={"inline-flex h-9 items-center gap-2 rounded-lg px-3 text-xs font-semibold transition-colors " + (showFilters || subject !== "all" ? "bg-[#252525] text-white" : "text-[#a7aea9] hover:bg-[#1d1d1d] hover:text-white")}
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
                  className="h-9 w-full rounded-full border border-[#383838] bg-[#151515] pl-9 pr-4 text-xs text-white outline-none transition placeholder:text-[#727b75] focus:border-[#777777] focus:ring-2 focus:ring-[#238447]/20"
                />
              </label>
              <button
                type="button"
                onClick={() => void loadContents()}
                disabled={loading}
                aria-label="Actualizar publicaciones"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#a7aea9] transition-colors hover:bg-[#1d1d1d] hover:text-white disabled:opacity-40"
              >
                <RefreshCw className={"h-4 w-4 " + (loading ? "animate-spin" : "")} />
              </button>
              <button
                type="button"
                onClick={() => setNewestFirst((value) => !value)}
                className="inline-flex h-9 shrink-0 items-center gap-2 rounded-lg px-2.5 text-[11px] font-semibold text-[#a7aea9] transition-colors hover:bg-[#1d1d1d] hover:text-white"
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
            <div className="flex flex-wrap items-end gap-3 border-b border-[#323232] bg-[#111111] px-3 py-4">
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
              <button type="button" onClick={() => { setSubject("all"); setPage(0); }} className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-[#a8cdb1] transition-colors hover:bg-[#1a1a1a] hover:text-white">
                <X className="h-3.5 w-3.5" /> Limpiar asignatura
              </button>
            </div>
          )}

          <div className="mt-1 overflow-x-auto">
            <div className="min-w-[1080px]">
              <div className="grid grid-cols-[minmax(330px,2fr)_135px_175px_145px_125px_105px] items-center gap-4 border-b border-[#323232] px-4 py-3 text-[10px] font-semibold text-[#a5ada7]">
                <span>Contenido</span>
                <span>Formato</span>
                <span>Asignatura</span>
                <span>Estado</span>
                <span>Fecha</span>
                <span>Acceso</span>
              </div>

              {loading ? (
                <div className="divide-y divide-[#252525]" aria-live="polite" aria-label="Cargando publicaciones">
                  {[0, 1, 2].map((item) => (
                    <div key={item} className="grid grid-cols-[minmax(330px,2fr)_135px_175px_145px_125px_105px] items-center gap-4 px-4 py-4">
                      <div className="flex items-center gap-4">
                        <div className="h-[66px] w-[116px] animate-pulse rounded-md bg-[#222222]" />
                        <div className="flex-1 space-y-2">
                          <div className="h-3 w-2/5 animate-pulse rounded bg-[#222222]" />
                          <div className="h-2.5 w-1/4 animate-pulse rounded bg-[#1d1d1d]" />
                        </div>
                      </div>
                      {[0, 1, 2, 3, 4].map((cell) => <div key={cell} className="h-3 w-3/4 animate-pulse rounded bg-[#222222]" />)}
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
                      <button type="button" onClick={() => openCreator("course")} className="inline-flex h-11 items-center gap-1 rounded-full border border-[#7145a5] bg-[#542b83] px-4 text-xs font-bold text-white transition hover:bg-[#66369b]">
                        <Plus className="size-5 shrink-0" strokeWidth={2.4} aria-hidden="true" /> Añadir curso
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="divide-y divide-[#292929]">
                  {pageItems.map((item, index) => (
                    <article key={item.id} className="group grid grid-cols-[minmax(330px,2fr)_135px_175px_145px_125px_105px] items-center gap-4 px-4 py-3.5 transition-colors hover:bg-[#151515]">
                      <div className="flex min-w-0 items-center gap-4">
                        <div className="h-[66px] w-[116px] shrink-0 overflow-hidden rounded-md bg-[#222222]">
                          <ContentThumbnail item={item} prioritize={index < 5} />
                        </div>
                        <div className="min-w-0">
                          <h3 className="truncate text-[12px] font-semibold text-[#e7ebe8]">{item.title}</h3>
                          <p className="mt-1 truncate text-[10px] text-[#8e9891]">{item.is_short ? "Chispa · Video vertical" : item.content_type === "course" ? item.course_name || "Curso en vídeo" : item.material_type || "Material ICFES"}</p>
                          <div className="mt-1.5 flex items-center gap-3">
                            {(["published", "private", "scheduled", "pending_review"].includes(item.publication_status) && (!item.is_short || item.publication_status === "published")) && (
                              <Link href={item.is_short ? "/chispas?video=" + encodeURIComponent(item.id) : "/explorador/" + item.id} className="inline-flex items-center text-[10px] font-semibold text-[#d1d6d2] transition-colors hover:text-white">
                                Ver contenido
                              </Link>
                            )}
                            <button type="button" onClick={() => setRowAction({ kind: "analytics", item })} aria-label={"Analíticas de " + item.title} title="Analíticas" className="inline-flex size-6 items-center justify-center rounded-md text-white/85 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50">
                              <BarChart3 className="h-4 w-4" strokeWidth={2} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setRowAction({ kind: "comments", item })}
                              disabled={item.content_type !== "course" || item.publication_status !== "published" || item.access_type !== "free" || item.visibility === "private"}
                              aria-label={"Comentarios de " + item.title}
                              title={item.content_type !== "course" ? "Los comentarios están disponibles para vídeos" : item.publication_status !== "published" || item.access_type !== "free" || item.visibility === "private" ? "Los comentarios estarán disponibles cuando el vídeo esté publicado y visible" : "Comentarios"}
                              className="inline-flex size-6 items-center justify-center rounded-md text-white/85 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50 disabled:cursor-not-allowed disabled:opacity-25"
                            >
                              <MessageCircle className="h-4 w-4" strokeWidth={1.9} />
                            </button>
                            <button type="button" onClick={() => void openPublicationEditor(item)} disabled={openingEditorId === item.id} aria-label={"Editar " + item.title} title="Editar publicación" className="inline-flex size-6 items-center justify-center rounded-md text-white transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 disabled:cursor-wait disabled:opacity-50">
                              {openingEditorId === item.id ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Pencil className="h-4 w-4" strokeWidth={1.9} />}
                            </button>
                          </div>
                        </div>
                      </div>
                      <span className="text-[11px] text-[#c4cbc5]">{item.is_short ? "Chispas" : item.content_type === "course" ? "Curso en vídeo" : "Material ICFES"}</span>
                      <span className="text-[11px] text-[#c4cbc5]">{item.subject}</span>
                      <span className={"text-[11px] font-semibold " + statusTextTone(item)}>{statusLabel(item)}</span>
                      <span className="text-[11px] text-[#b6beb8]">{formatDate(item.scheduled_at ?? item.published_at ?? item.created_at)}</span>
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-[11px] text-[#c4cbc5]">{item.access_type === "premium" ? "Premium" : "Gratis"}</span>
                        {item.content_type === "course" && (
                          <button
                            type="button"
                            onClick={() => { setDeleteContentError(""); setDeleteTarget(item); }}
                            aria-label={"Eliminar vídeo " + item.title}
                            title="Eliminar vídeo"
                            className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-[#f07b7b] transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ef5555]/70"
                          >
                            <Trash2 className="h-4 w-4" strokeWidth={1.9} />
                          </button>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </div>

          {!loading && filtered.length > 0 && (
            <div className="flex flex-wrap items-center justify-end gap-4 border-t border-[#323232] px-4 py-3 text-[11px] text-[#a2aaa4]">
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
                <button type="button" onClick={() => setPage(0)} disabled={safePage === 0} aria-label="Primera página" className="rounded p-2 hover:bg-[#222222] disabled:opacity-30"><ArrowLeft className="h-3.5 w-3.5" /></button>
                <button type="button" onClick={() => setPage((value) => Math.max(0, value - 1))} disabled={safePage === 0} aria-label="Página anterior" className="rounded p-2 hover:bg-[#222222] disabled:opacity-30"><ArrowLeft className="h-3.5 w-3.5" /></button>
                <button type="button" onClick={() => setPage((value) => Math.min(pageCount - 1, value + 1))} disabled={safePage >= pageCount - 1} aria-label="Página siguiente" className="rounded p-2 hover:bg-[#222222] disabled:opacity-30"><ArrowRight className="h-3.5 w-3.5" /></button>
                <button type="button" onClick={() => setPage(pageCount - 1)} disabled={safePage >= pageCount - 1} aria-label="Última página" className="rounded p-2 hover:bg-[#222222] disabled:opacity-30"><ArrowRight className="h-3.5 w-3.5" /></button>
              </div>
            </div>
          )}
        </div>
      </section>
      </main>
    </>
  );
}
