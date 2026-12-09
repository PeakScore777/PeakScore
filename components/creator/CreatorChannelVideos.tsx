"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Eye } from "lucide-react";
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
  fallback_video_url: string | null;
  view_count: number;
};

type ChannelMode = "recent" | "popular";

function formatCount(value: number) {
  return new Intl.NumberFormat("es-CO", {
    notation: value >= 10000 ? "compact" : "standard",
    maximumFractionDigits: 1,
  }).format(value);
}

function formatDate(value: string | null) {
  if (!value) return "Publicado recientemente";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Publicado recientemente";
  return new Intl.DateTimeFormat("es-CO", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

function CreatorChannelThumbnail({ item }: { item: ChannelItem }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const posterAttemptedRef = useRef(false);
  const [useFallbackPoster, setUseFallbackPoster] = useState(!item.thumbnail_url);
  const [generatedPosterUrl, setGeneratedPosterUrl] = useState<string | null>(null);

  useEffect(() => {
    posterAttemptedRef.current = false;
    setGeneratedPosterUrl(null);
    setUseFallbackPoster(!item.thumbnail_url);
  }, [item.id, item.thumbnail_url, item.fallback_video_url]);

  useEffect(() => {
    if (!useFallbackPoster || !item.fallback_video_url || generatedPosterUrl || posterAttemptedRef.current) return;

    let cancelled = false;
    const container = containerRef.current;
    if (!container) return;

    const cacheKey = "peakscore:creator-channel-poster:v1:" + item.id;
    try {
      const cachedPoster = window.localStorage.getItem(cacheKey);
      if (cachedPoster?.startsWith("data:image/")) {
        setGeneratedPosterUrl(cachedPoster);
        return;
      }
    } catch {
      // Poster extraction remains available when local storage is disabled.
    }

    const observer = new IntersectionObserver((entries) => {
      if (posterAttemptedRef.current || !entries.some((entry) => entry.isIntersecting)) return;
      posterAttemptedRef.current = true;
      observer.disconnect();

      void (async () => {
        const video = document.createElement("video");
        video.crossOrigin = "anonymous";
        video.preload = "metadata";
        video.muted = true;
        video.playsInline = true;

        const waitFor = (eventName: string, timeoutMs = 10000) => new Promise<void>((resolve, reject) => {
          const timeout = window.setTimeout(() => {
            cleanup();
            reject(new Error("Video poster timeout"));
          }, timeoutMs);
          const cleanup = () => {
            window.clearTimeout(timeout);
            video.removeEventListener(eventName, onReady);
            video.removeEventListener("error", onError);
          };
          const onReady = () => {
            cleanup();
            resolve();
          };
          const onError = () => {
            cleanup();
            reject(new Error("Video poster could not load"));
          };
          video.addEventListener(eventName, onReady, { once: true });
          video.addEventListener("error", onError, { once: true });
        });

        try {
          video.src = item.fallback_video_url as string;
          video.load();
          if (video.readyState < HTMLMediaElement.HAVE_METADATA) {
            await waitFor("loadedmetadata");
          }
          if (cancelled || !Number.isFinite(video.duration) || video.duration <= 0) return;

          const targetTime = Math.min(
            Math.max(video.duration * 0.2, 0.25),
            Math.max(video.duration - 0.1, 0.25),
          );
          const seeked = waitFor("seeked");
          video.currentTime = targetTime;
          await seeked;
          if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
            await waitFor("loadeddata");
          }
          if (cancelled || !video.videoWidth || !video.videoHeight) return;

          const scale = Math.min(1, 640 / video.videoWidth);
          const canvas = document.createElement("canvas");
          canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
          canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
          const context = canvas.getContext("2d");
          if (!context) return;
          context.drawImage(video, 0, 0, canvas.width, canvas.height);

          const poster = canvas.toDataURL("image/jpeg", 0.72);
          if (cancelled) return;
          setGeneratedPosterUrl(poster);
          try {
            window.localStorage.setItem(cacheKey, poster);
          } catch {
            // Keep the generated poster for this visit.
          }
        } catch {
          // Keep the clean, neutral fallback if a browser cannot read this video.
        } finally {
          video.pause();
          video.removeAttribute("src");
          video.load();
        }
      })();
    }, { rootMargin: "180px 0px" });

    observer.observe(container);
    return () => {
      cancelled = true;
      observer.disconnect();
    };
  }, [generatedPosterUrl, item.fallback_video_url, item.id, useFallbackPoster]);

  const imageSource = item.thumbnail_url && !useFallbackPoster
    ? item.thumbnail_url
    : generatedPosterUrl;

  return (
    <div
      ref={containerRef}
      role="img"
      aria-label={item.subject + ": " + item.title}
      className="group/thumbnail relative aspect-video overflow-hidden rounded-[24px] bg-[#111714]"
    >
      {imageSource && (
        <Image
          src={imageSource}
          alt=""
          fill
          sizes="(min-width: 1280px) 33vw, (min-width: 640px) 50vw, 100vw"
          unoptimized
          className="object-cover transition-transform duration-300 group-hover/thumbnail:scale-[1.02]"
          onError={() => {
            if (item.thumbnail_url && !useFallbackPoster) setUseFallbackPoster(true);
          }}
        />
      )}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/15 to-transparent"
      />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 p-3.5 pb-5 text-white sm:p-4 sm:pb-6">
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
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [mode, setMode] = useState<ChannelMode>("recent");

  const loadChannelItems = useCallback(async () => {
    setLoading(true);
    setError("");

    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user) {
      setError("No se pudo cargar el contenido del canal.");
      setItems([]);
      setLoading(false);
      return;
    }

    const { data: contentRows, error: contentError } = await supabase
      .from("creator_contents")
      .select("id,title,description,content_type,subject,created_at,published_at")
      .eq("owner_id", authData.user.id)
      .eq("publication_status", "published")
      .eq("visibility", "public")
      .eq("content_type", "course")
      .order("published_at", { ascending: false })
      .limit(100);

    if (contentError) {
      setError("No se pudo cargar el contenido publicado.");
      setItems([]);
      setLoading(false);
      return;
    }

    const rows = contentRows ?? [];
    if (rows.length === 0) {
      setItems([]);
      setLoading(false);
      return;
    }

    const ids = rows.map((row) => row.id);
    const [{ data: assets }, { data: metricRows }] = await Promise.all([
      supabase
        .from("creator_content_assets")
        .select("content_id,object_path,created_at,asset_type")
        .eq("owner_id", authData.user.id)
        .eq("upload_status", "uploaded")
        .in("asset_type", ["thumbnail", "course_video"])
        .in("content_id", ids)
        .order("created_at", { ascending: false }),
      supabase.rpc("get_creator_content_public_metrics", { p_content_ids: ids }),
    ]);

    const thumbnailPathByContent = new Map<string, string>();
    const videoPathByContent = new Map<string, string>();
    for (const asset of assets ?? []) {
      if (asset.asset_type === "thumbnail" && !thumbnailPathByContent.has(asset.content_id)) {
        thumbnailPathByContent.set(asset.content_id, asset.object_path);
      } else if (asset.asset_type === "course_video" && !videoPathByContent.has(asset.content_id)) {
        videoPathByContent.set(asset.content_id, asset.object_path);
      }
    }

    const pathsToSign = Array.from(new Set(
      Array.from(videoPathByContent.entries())
        .filter(([contentId]) => !thumbnailPathByContent.has(contentId))
        .map(([, path]) => path),
    ));
    const { data: signedVideos } = pathsToSign.length
      ? await supabase.storage.from("creator-content").createSignedUrls(pathsToSign, 60 * 60)
      : { data: [] as Array<{ path?: string; signedUrl?: string | null }> };

    const signedVideoByPath = new Map<string, string>();
    (signedVideos ?? []).forEach((video) => {
      if (video.path && video.signedUrl) signedVideoByPath.set(video.path, video.signedUrl);
    });

    const metricByContent = new Map<string, number>();
    const typedMetrics = (metricRows ?? []) as Array<{
      content_id: string;
      view_count: number | string | null;
    }>;
    typedMetrics.forEach((row) => metricByContent.set(row.content_id, Number(row.view_count ?? 0)));

    setItems(rows.map((row) => {
      const thumbnailPath = thumbnailPathByContent.get(row.id);
      const videoPath = videoPathByContent.get(row.id);
      const thumbnailUrl = thumbnailPath
        ? supabase.storage.from("creator-public-thumbnails").getPublicUrl(thumbnailPath).data.publicUrl
        : null;

      return {
        ...row,
        content_type: "course" as const,
        thumbnail_url: thumbnailUrl,
        fallback_video_url: !thumbnailPath && videoPath ? signedVideoByPath.get(videoPath) ?? null : null,
        view_count: metricByContent.get(row.id) ?? 0,
      };
    }));
    setLoading(false);
  }, []);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      void loadChannelItems();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [loadChannelItems]);

  const visibleItems = useMemo(() => items.slice().sort((a, b) => {
    if (mode === "popular") return b.view_count - a.view_count;
    return new Date(b.published_at ?? b.created_at).getTime()
      - new Date(a.published_at ?? a.created_at).getTime();
  }), [items, mode]);

  return (
    <section className="mt-2 pb-9" aria-label="Vídeos del canal">
      <div className="border-b border-[#303030]">
        <div className="flex items-center gap-7">
          <button
            type="button"
            onClick={() => setMode("recent")}
            aria-pressed={mode === "recent"}
            className={"relative -mb-px min-h-12 border-b-2 px-1 text-sm font-bold transition " + (mode === "recent" ? "border-white text-white" : "border-transparent text-[#989f99] hover:text-white")}
          >
            Más recientes
          </button>
          <button
            type="button"
            onClick={() => setMode("popular")}
            aria-pressed={mode === "popular"}
            className={"relative -mb-px min-h-12 border-b-2 px-1 text-sm font-bold transition " + (mode === "popular" ? "border-white text-white" : "border-transparent text-[#989f99] hover:text-white")}
          >
            Popular
          </button>
        </div>
      </div>

      <div className="min-h-[280px] pt-6">
        {loading ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3" aria-label="Cargando vídeos">
            {[0, 1, 2].map((key) => (
              <div key={key} className="animate-pulse">
                <div className="aspect-video rounded-[24px] bg-[#1d1d1d]" />
              </div>
            ))}
          </div>
        ) : error ? (
          <p role="alert" className="py-10 text-center text-sm text-[#d49b9b]">{error}</p>
        ) : visibleItems.length === 0 ? (
          <div className="flex min-h-[260px] flex-col items-center justify-center px-5 text-center">
            <h2 className="text-base font-bold text-[#e5e9e5]">
              {mode === "recent" ? "Todavía no hay vídeos publicados" : "Todavía no hay vídeos populares"}
            </h2>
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
                <p className="mt-3 flex items-center gap-1.5 text-[11px] text-[#8e9890]">
                  <Eye className="h-3 w-3" />
                  {formatCount(item.view_count)} visualizaciones · {formatDate(item.published_at)}
                </p>
              </Link>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
