"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Folder } from "lucide-react";
import { supabase } from "@/lib/supabase/browser";

type ChannelItem = {
  id: string;
  title: string;
  description: string | null;
  content_type: "course";
  subject: string;
  created_at: string;
  published_at: string | null;
  thumbnail_url: string | null;
  thumbnail_fallback_url: string | null;
  preview_video_url: string | null;
  view_count: number;
};

type ChannelMode = "content" | "material";

type ChannelFolder = {
  id: string;
  name: string;
  color: string;
  created_at: string;
};

function waitForVideoEvent(video: HTMLVideoElement, eventName: "loadedmetadata" | "loadeddata" | "seeked") {
  return new Promise<void>((resolve, reject) => {
    const cleanup = () => {
      window.clearTimeout(timeoutId);
      video.removeEventListener(eventName, onReady);
      video.removeEventListener("error", onError);
    };
    const onReady = () => {
      cleanup();
      resolve();
    };
    const onError = () => {
      cleanup();
      reject(new Error("No se pudo leer el fotograma del vídeo."));
    };
    const timeoutId = window.setTimeout(() => {
      cleanup();
      reject(new Error("La generación de la miniatura superó el tiempo permitido."));
    }, 9000);

    video.addEventListener(eventName, onReady, { once: true });
    video.addEventListener("error", onError, { once: true });

    const requiredState = eventName === "loadedmetadata"
      ? HTMLMediaElement.HAVE_METADATA
      : eventName === "loadeddata"
        ? HTMLMediaElement.HAVE_CURRENT_DATA
        : -1;
    if (requiredState >= 0 && video.readyState >= requiredState) onReady();
  });
}

async function createVideoPoster(videoUrl: string): Promise<string> {
  const video = document.createElement("video");
  video.crossOrigin = "anonymous";
  video.muted = true;
  video.playsInline = true;
  video.preload = "metadata";

  try {
    video.src = videoUrl;
    video.load();
    if (video.readyState < HTMLMediaElement.HAVE_METADATA) {
      await waitForVideoEvent(video, "loadedmetadata");
    }
    if (!Number.isFinite(video.duration) || video.duration <= 0) {
      throw new Error("El vídeo no tiene una duración válida.");
    }

    const targetTime = Math.min(
      Math.max(video.duration * 0.18, 0.1),
      Math.max(video.duration - 0.05, 0.1),
    );
    const seeked = waitForVideoEvent(video, "seeked");
    video.currentTime = targetTime;
    await seeked;
    if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
      await waitForVideoEvent(video, "loadeddata");
    }
    if (!video.videoWidth || !video.videoHeight) {
      throw new Error("El vídeo no contiene un fotograma visible.");
    }

    const maxWidth = 960;
    const scale = Math.min(1, maxWidth / video.videoWidth);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("No se pudo preparar la miniatura.");

    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.86));
    if (!blob) throw new Error("No se pudo generar la imagen del fotograma.");
    return URL.createObjectURL(blob);
  } finally {
    video.pause();
    video.removeAttribute("src");
    video.load();
  }
}

function CreatorChannelThumbnail({ item }: { item: ChannelItem }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [primaryFailed, setPrimaryFailed] = useState(!item.thumbnail_url);
  const [fallbackFailed, setFallbackFailed] = useState(false);
  const [generatedPosterUrl, setGeneratedPosterUrl] = useState<string | null>(null);
  const generatedPosterRef = useRef<string | null>(null);
  const imageUrl = primaryFailed ? item.thumbnail_fallback_url : item.thumbnail_url;
  const hasImage = Boolean(imageUrl) && !fallbackFailed;

  useEffect(() => {
    const needsGeneratedPoster = (!item.thumbnail_url || primaryFailed)
      && (!item.thumbnail_fallback_url || fallbackFailed)
      && Boolean(item.preview_video_url);
    if (!needsGeneratedPoster || generatedPosterRef.current) return;

    let cancelled = false;
    let objectUrl: string | null = null;
    let observer: IntersectionObserver | null = null;

    const generate = async () => {
      if (cancelled || !item.preview_video_url) return;
      try {
        const poster = await createVideoPoster(item.preview_video_url);
        if (cancelled) {
          URL.revokeObjectURL(poster);
          return;
        }
        objectUrl = poster;
        generatedPosterRef.current = poster;
        setGeneratedPosterUrl(poster);
      } catch (posterError) {
        console.warn("[CreatorChannelVideos] Could not generate a legacy video poster.", posterError);
      }
    };

    const element = containerRef.current;
    if (element && typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer?.disconnect();
          void generate();
        }
      }, { rootMargin: "240px" });
      observer.observe(element);
    } else {
      void generate();
    }

    return () => {
      cancelled = true;
      observer?.disconnect();
      if (objectUrl && generatedPosterRef.current === objectUrl) {
        generatedPosterRef.current = null;
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [
    item.thumbnail_url,
    item.thumbnail_fallback_url,
    item.preview_video_url,
    primaryFailed,
    fallbackFailed,
  ]);

  const displayedImageUrl = hasImage ? imageUrl : generatedPosterUrl;

  return (
    <div
      ref={containerRef}
      role="group"
      aria-label={item.subject + ": " + item.title}
      className="group/thumbnail relative aspect-video overflow-hidden rounded-[24px] bg-[#111111]"
    >
      {displayedImageUrl ? (
        <Image
          src={displayedImageUrl}
          alt=""
          fill
          sizes="(min-width: 1280px) 33vw, (min-width: 640px) 50vw, 100vw"
          unoptimized
          className="object-cover"
          onError={() => {
            if (!primaryFailed) setPrimaryFailed(true);
            else setFallbackFailed(true);
          }}
        />
      ) : (
        <div className="absolute inset-0 bg-[#111111]" />
      )}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/15 to-transparent"
      />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 p-3.5 pb-7 text-white sm:p-4 sm:pb-8">
        <p className="text-[9px] font-bold uppercase tracking-[.12em] text-white/80 sm:text-[10px]">
          {item.subject}
        </p>
        <p className="mt-0.5 line-clamp-2 text-[14px] font-extrabold leading-snug text-white sm:text-[15px]">
          {item.title}
        </p>
      </div>
    </div>
  );
}

export default function CreatorChannelVideos() {
  const [items, setItems] = useState<ChannelItem[]>([]);
  const [folders, setFolders] = useState<ChannelFolder[]>([]);
  const [loading, setLoading] = useState(true);
  const [contentError, setContentError] = useState("");
  const [folderError, setFolderError] = useState("");
  const [mode, setMode] = useState<ChannelMode>("content");

  const loadChannelItems = useCallback(async () => {
    setLoading(true);
    setContentError("");
    setFolderError("");

    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user) {
      const message = "No se pudo cargar la información del canal.";
      setContentError(message);
      setFolderError(message);
      setItems([]);
      setFolders([]);
      setLoading(false);
      return;
    }

    const [contentResult, folderResult] = await Promise.all([
      supabase
        .from("creator_contents")
        .select("id,title,description,content_type,subject,created_at,published_at")
        .eq("owner_id", authData.user.id)
        .eq("publication_status", "published")
        .eq("visibility", "public")
        .eq("content_type", "course")
        .order("published_at", { ascending: false })
        .limit(100),
      supabase
        .from("creator_drive_folders")
        .select("id,name,color,created_at")
        .eq("owner_id", authData.user.id)
        .is("parent_id", null)
        .order("created_at", { ascending: false }),
    ]);

    if (folderResult.error) {
      console.warn("[CreatorChannelVideos] Could not load teacher material folders.", folderResult.error);
      setFolderError("No se pudieron cargar las carpetas de material.");
      setFolders([]);
    } else {
      setFolders((folderResult.data ?? []) as ChannelFolder[]);
    }

    if (contentResult.error) {
      setContentError("No se pudo cargar el contenido publicado.");
      setItems([]);
      setLoading(false);
      return;
    }

    const rows = contentResult.data ?? [];
    if (rows.length === 0) {
      setItems([]);
      setLoading(false);
      return;
    }

    const ids = rows.map((row) => row.id);
    const [
      { data: assets, error: assetError },
      { data: chapters, error: chapterError },
      { data: metricRows, error: metricsError },
    ] = await Promise.all([
      supabase
        .from("creator_content_assets")
        .select("id,content_id,object_path,created_at,asset_type")
        .eq("upload_status", "uploaded")
        .in("asset_type", ["thumbnail", "course_video"])
        .in("content_id", ids)
        .order("created_at", { ascending: true }),
      supabase
        .from("creator_content_chapters")
        .select("content_id,asset_id,sort_order")
        .in("content_id", ids)
        .order("sort_order", { ascending: true }),
      supabase.rpc("get_creator_content_public_metrics", { p_content_ids: ids }),
    ]);

    if (assetError) {
      console.error("[CreatorChannelVideos] Could not load video and thumbnail assets.", assetError);
    }
    if (chapterError) {
      console.warn("[CreatorChannelVideos] Could not load chapter order for legacy video posters.", chapterError);
    }
    if (metricsError) {
      console.warn("[CreatorChannelVideos] Could not load public video metrics.", metricsError);
    }

    const thumbnailPathByContent = new Map<string, string>();
    const videoPathByAssetId = new Map<string, string>();
    const firstVideoPathByContent = new Map<string, string>();
    for (const asset of assets ?? []) {
      if (asset.asset_type === "thumbnail") {
        thumbnailPathByContent.set(asset.content_id, asset.object_path);
      } else if (asset.asset_type === "course_video") {
        videoPathByAssetId.set(asset.id, asset.object_path);
        if (!firstVideoPathByContent.has(asset.content_id)) {
          firstVideoPathByContent.set(asset.content_id, asset.object_path);
        }
      }
    }

    const firstChapterAssetByContent = new Map<string, string>();
    for (const chapter of chapters ?? []) {
      if (!firstChapterAssetByContent.has(chapter.content_id)) {
        firstChapterAssetByContent.set(chapter.content_id, chapter.asset_id);
      }
    }

    const metricByContent = new Map<string, number>();
    const typedMetrics = (metricRows ?? []) as Array<{
      content_id: string;
      view_count: number | string | null;
    }>;
    typedMetrics.forEach((row) => metricByContent.set(row.content_id, Number(row.view_count ?? 0)));

    const videoPathByContent = new Map<string, string>();
    for (const row of rows) {
      if (thumbnailPathByContent.has(row.id)) continue;
      const firstChapterAssetId = firstChapterAssetByContent.get(row.id);
      const chapterVideoPath = firstChapterAssetId
        ? videoPathByAssetId.get(firstChapterAssetId)
        : null;
      const fallbackVideoPath = firstVideoPathByContent.get(row.id);
      if (chapterVideoPath || fallbackVideoPath) {
        videoPathByContent.set(row.id, chapterVideoPath ?? fallbackVideoPath!);
      }
    }

    const thumbnailPaths = Array.from(new Set([
      ...thumbnailPathByContent.values(),
      ...videoPathByContent.values(),
    ]));
    const signedUrlByPath = new Map<string, string>();
    if (thumbnailPaths.length > 0) {
      const { data: signedImages, error: signingError } = await supabase.storage
        .from("creator-content")
        .createSignedUrls(thumbnailPaths, 60 * 60);

      if (signingError) {
        console.warn("[CreatorChannelVideos] Private media signing failed; public thumbnail fallback will be used.", signingError);
      }

      (signedImages ?? []).forEach((image, index) => {
        const objectPath = image.path || thumbnailPaths[index];
        if (image.signedUrl && objectPath) signedUrlByPath.set(objectPath, image.signedUrl);
      });
    }

    const channelItems = rows.map((row) => {
      const thumbnailPath = thumbnailPathByContent.get(row.id) ?? null;
      const videoPath = videoPathByContent.get(row.id) ?? null;
      const publicThumbnailUrl = thumbnailPath
        ? supabase.storage.from("creator-public-thumbnails").getPublicUrl(thumbnailPath).data.publicUrl
        : null;

      return {
        ...row,
        content_type: "course" as const,
        thumbnail_url: thumbnailPath ? signedUrlByPath.get(thumbnailPath) ?? null : null,
        thumbnail_fallback_url: publicThumbnailUrl,
        preview_video_url: videoPath ? signedUrlByPath.get(videoPath) ?? null : null,
        view_count: metricByContent.get(row.id) ?? 0,
      };
    });

    setItems(channelItems);
    setLoading(false);
  }, []);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      void loadChannelItems();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [loadChannelItems]);

  const visibleItems = useMemo(() => items.slice().sort((a, b) =>
    new Date(b.published_at ?? b.created_at).getTime()
      - new Date(a.published_at ?? a.created_at).getTime(),
  ), [items]);

  return (
    <section className="mt-2 pb-9" aria-label="Contenido y material del canal">
      <div className="border-b border-[#303030]">
        <div className="flex items-center gap-7">
          <button
            type="button"
            onClick={() => setMode("content")}
            aria-pressed={mode === "content"}
            className={"relative -mb-px min-h-12 border-b-2 px-1 text-sm font-bold transition " + (mode === "content" ? "border-white text-white" : "border-transparent text-[#989f99] hover:text-white")}
          >
            Contenido
          </button>
          <button
            type="button"
            onClick={() => setMode("material")}
            aria-pressed={mode === "material"}
            className={"relative -mb-px min-h-12 border-b-2 px-1 text-sm font-bold transition " + (mode === "material" ? "border-white text-white" : "border-transparent text-[#989f99] hover:text-white")}
          >
            Material
          </button>
        </div>
      </div>

      <div className="min-h-[280px] pt-6">
        {loading ? (
          mode === "material" ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3" aria-label="Cargando carpetas de material">
              {[0, 1, 2].map((key) => (
                <div key={key} className="h-[82px] animate-pulse rounded-2xl border border-[#292929] bg-[#151515]" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3" aria-label="Cargando vídeos">
              {[0, 1, 2].map((key) => (
                <div key={key} className="animate-pulse">
                  <div className="aspect-video rounded-[24px] bg-[#1d1d1d]" />
                </div>
              ))}
            </div>
          )
        ) : mode === "material" ? (
          folderError ? (
            <p role="alert" className="py-10 text-center text-sm text-[#d49b9b]">{folderError}</p>
          ) : folders.length === 0 ? (
            <div className="flex min-h-[260px] flex-col items-center justify-center px-5 text-center">
              <h2 className="text-base font-bold text-[#e5e9e5]">Todavía no hay carpetas de material</h2>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {folders.map((folder) => (
                <article key={folder.id} className="flex min-h-[82px] min-w-0 items-center gap-3 rounded-2xl border border-[#303030] bg-[#101010] px-4 py-4 transition-colors hover:border-[#484848] hover:bg-[#151515]">
                  <Folder className="h-7 w-7 shrink-0" style={{ color: folder.color }} strokeWidth={1.8} />
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-bold text-[#eef2ee]">{folder.name}</h3>
                    <p className="mt-1 text-[11px] text-[#89928b]">Carpeta de material</p>
                  </div>
                </article>
              ))}
            </div>
          )
        ) : contentError ? (
          <p role="alert" className="py-10 text-center text-sm text-[#d49b9b]">{contentError}</p>
        ) : visibleItems.length === 0 ? (
          <div className="flex min-h-[260px] flex-col items-center justify-center px-5 text-center">
            <h2 className="text-base font-bold text-[#e5e9e5]">Todavía no hay vídeos publicados</h2>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-x-5 gap-y-8 sm:grid-cols-2 xl:grid-cols-3">
            {visibleItems.map((item) => (
              <Link
                key={item.id}
                href={"/explorador/" + item.id}
                className="group block min-w-0"
              >
                <CreatorChannelThumbnail item={item} />
              </Link>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
