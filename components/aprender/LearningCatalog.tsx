"use client";

import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { Play } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { supabase } from "@/lib/supabase/browser";
import { ModularCubeLoader } from "@/components/loading-ui/modular-cube-loader";
import CreatorContentActions from "@/components/aprender/CreatorContentActions";
import ChispasChannelRail from "@/components/creator/ChispasChannelRail";

export default function LearningCatalog() {
  return (
    <main className="learning-catalog-page min-h-[calc(100dvh-72px)] overflow-x-clip bg-[#f7fbf5] text-[#263329] max-sm:bg-[#0f0f0f] max-sm:text-white">
      <div className="mx-auto w-full max-w-6xl px-4 pb-16 pt-4 max-sm:px-0 max-sm:pt-3 sm:px-7 sm:pt-5 lg:px-8">
        <LearningExplorerSection />
      </div>
    </main>
  );
}

const EXPLORER_SUBJECTS = [
  "Todos",
  "Matemáticas",
  "Lectura Crítica",
  "Ciencias Naturales",
  "Sociales y Ciudadanas",
  "Inglés",
] as const;

type ExplorerContent = {
  id: string;
  title: string;
  description: string;
  subject: string;
  content_type: "course" | "material";
  creator_name: string | null;
  owner_id: string;
  course_name: string | null;
  material_type: string | null;
  published_at: string | null;
  creator_content_assets?: Array<{ asset_type: string; object_path: string; upload_status: string }>;
};

type ExplorerCardItem = ExplorerContent & {
  thumbnailUrl: string | null;
  fallbackVideoUrl: string | null;
  creatorDisplayName: string;
  creatorHandle: string;
  creatorAvatarUrl: string;
  viewCount: number;
  likeCount: number;
  commentCount: number;
  viewerReaction: "like" | "dislike" | null;
  initialSaved: boolean;
  isOwnContent: boolean;
};

type ExplorerCardMetadataRow = {
  content_id: string;
  owner_id: string;
  creator_name: string | null;
  creator_handle: string | null;
  avatar_url: string | null;
  view_count: number | string | null;
  like_count: number | string | null;
};

type ExplorerCardInteractionsRow = {
  content_id: string;
  comment_count: number | string | null;
  viewer_reaction: "like" | "dislike" | null;
  is_saved: boolean;
};

const EXPLORER_PAGE_SIZE = 48;
const EXPLORER_RANDOM_POOL_SIZE = 120;
const EXPLORER_MAX_ITEMS = 120;

function getExplorerMaxItems() {
  return window.matchMedia("(min-width: 640px)").matches
    ? EXPLORER_MAX_ITEMS
    : Number.MAX_SAFE_INTEGER;
}
const EXPLORER_INITIAL_SKELETON_COUNT = 6;

function shuffleExplorerItems<T>(values: T[]): T[] {
  const shuffled = [...values];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled;
}

async function resolveExplorerCards(rows: ExplorerContent[]): Promise<ExplorerCardItem[]> {
  const uploadedAssets = rows.flatMap((item) =>
    (item.creator_content_assets ?? [])
      .filter((asset) => asset.upload_status === "uploaded" && Boolean(asset.object_path))
      .map((asset) => ({ contentId: item.id, assetType: asset.asset_type, objectPath: asset.object_path })),
  );

  const assetsByContent = new Map<string, typeof uploadedAssets>();
  uploadedAssets.forEach((asset) => {
    const list = assetsByContent.get(asset.contentId) ?? [];
    list.push(asset);
    assetsByContent.set(asset.contentId, list);
  });

  // Only sign the private video when a published item has no saved poster.
  // New/healthy cards never request a video during catalogue loading.
  const missingPosterVideoPaths = rows.flatMap((item) => {
    const assets = assetsByContent.get(item.id) ?? [];
    const hasThumbnail = assets.some((asset) => asset.assetType === "thumbnail");
    if (hasThumbnail) return [];
    const video = assets.find((asset) => asset.assetType === "course_video");
    return video ? [video.objectPath] : [];
  });
  const uniqueVideoPaths = Array.from(new Set(missingPosterVideoPaths));
  const signedVideoByPath = new Map<string, string>();

  if (uniqueVideoPaths.length > 0) {
    const { data: signedVideos } = await supabase
      .storage
      .from("creator-content")
      .createSignedUrls(uniqueVideoPaths, 60 * 60);

    (signedVideos ?? []).forEach((asset) => {
      if (asset.path && asset.signedUrl) signedVideoByPath.set(asset.path, asset.signedUrl);
    });
  }

  return rows.map((item) => {
    const assets = assetsByContent.get(item.id) ?? [];
    const thumbnail = assets.find((asset) => asset.assetType === "thumbnail");
    const courseVideo = assets.find((asset) => asset.assetType === "course_video");
    const thumbnailUrl = thumbnail
      ? supabase.storage.from("creator-public-thumbnails").getPublicUrl(thumbnail.objectPath).data.publicUrl
      : null;

    return {
      ...item,
      thumbnailUrl,
      fallbackVideoUrl: !thumbnail && courseVideo
        ? signedVideoByPath.get(courseVideo.objectPath) ?? null
        : null,
      creatorDisplayName: item.creator_name?.trim() || "Profesor PeakScore",
      creatorHandle: "",
      creatorAvatarUrl: "/avatars/default-user.webp",
      viewCount: 0,
      likeCount: 0,
      commentCount: 0,
      viewerReaction: null,
      initialSaved: false,
      isOwnContent: false,
    };
  });
}



async function attachExplorerCardMetadata(cards: ExplorerCardItem[]): Promise<ExplorerCardItem[]> {
  if (cards.length === 0) return cards;

  // Both metadata RPCs deliberately cap requests at 48 ids. The initial
  // Explorer pool is larger, so split it into bounded batches instead of
  // losing all creator actions when the pool grows beyond one page.
  const cardBatches: ExplorerCardItem[][] = [];
  for (let offset = 0; offset < cards.length; offset += 48) {
    cardBatches.push(cards.slice(offset, offset + 48));
  }

  const [batchResults, sessionResult] = await Promise.all([
    Promise.all(cardBatches.map(async (batch) => {
      const ids = batch.map((item) => item.id);
      return Promise.all([
        supabase.rpc("get_creator_explorer_card_metadata", { p_content_ids: ids }),
        supabase.rpc("get_creator_explorer_card_interactions", { p_content_ids: ids }),
      ]);
    })),
    supabase.auth.getSession(),
  ]);

  const metadataRows: ExplorerCardMetadataRow[] = [];
  const interactionRows: ExplorerCardInteractionsRow[] = [];
  batchResults.forEach(([metadataResult, interactionsResult]) => {
    if (metadataResult.error) {
      console.warn("[LearningExplorer] Could not load public creator card metadata.", metadataResult.error);
    } else {
      metadataRows.push(...((metadataResult.data ?? []) as ExplorerCardMetadataRow[]));
    }
    if (interactionsResult.error) {
      console.warn("[LearningExplorer] Could not load creator card interactions.", interactionsResult.error);
    } else {
      interactionRows.push(...((interactionsResult.data ?? []) as ExplorerCardInteractionsRow[]));
    }
  });

  const metadataById = new Map(
    metadataRows.map((row) => [row.content_id, row]),
  );
  const interactionsById = new Map(
    interactionRows.map((row) => [row.content_id, row]),
  );
  const viewerId = sessionResult.data.session?.user.id ?? "";

  return cards.map((item) => {
    const metadata = metadataById.get(item.id);
    const interactions = interactionsById.get(item.id);
    const views = Number(metadata?.view_count ?? 0);
    const likes = Number(metadata?.like_count ?? 0);
    const comments = Number(interactions?.comment_count ?? 0);
    return {
      ...item,
      creatorDisplayName: metadata?.creator_name?.trim() || item.creatorDisplayName,
      creatorHandle: metadata?.creator_handle?.trim() || "",
      creatorAvatarUrl: metadata?.avatar_url?.trim() || "/avatars/default-user.webp",
      viewCount: Number.isFinite(views) ? Math.max(0, Math.trunc(views)) : 0,
      likeCount: Number.isFinite(likes) ? Math.max(0, Math.trunc(likes)) : 0,
      commentCount: Number.isFinite(comments) ? Math.max(0, Math.trunc(comments)) : 0,
      viewerReaction: interactions?.viewer_reaction ?? null,
      initialSaved: Boolean(interactions?.is_saved),
      isOwnContent: Boolean(viewerId && viewerId === item.owner_id),
    };
  });
}

function formatExplorerViewCount(value: number) {
  const count = Math.max(0, Math.trunc(Number.isFinite(value) ? value : 0));
  return new Intl.NumberFormat("es-CO", {
    notation: count >= 1000 ? "compact" : "standard",
    maximumFractionDigits: 1,
  }).format(count);
}

function formatExplorerRelativeDate(value: string | null) {
  if (!value) return "publicado";
  const timestamp = new Date(value).getTime();
  if (!Number.isFinite(timestamp)) return "publicado";
  const elapsedMinutes = Math.max(0, Math.floor((Date.now() - timestamp) / 60_000));
  if (elapsedMinutes < 1) return "ahora";
  if (elapsedMinutes < 60) return "hace " + elapsedMinutes + " min";
  const elapsedHours = Math.floor(elapsedMinutes / 60);
  if (elapsedHours < 24) return "hace " + elapsedHours + " h";
  const elapsedDays = Math.floor(elapsedHours / 24);
  if (elapsedDays < 7) return "hace " + elapsedDays + " d";
  if (elapsedDays < 30) return "hace " + Math.floor(elapsedDays / 7) + " sem";
  if (elapsedDays < 365) return "hace " + Math.floor(elapsedDays / 30) + " mes";
  return "hace " + Math.floor(elapsedDays / 365) + " a";
}

function ExplorerCardThumbnail({
  title,
  subject,
  thumbnailUrl,
  fallbackVideoUrl,
  prioritize,
  presentation = "overlay",
}: {
  title: string;
  subject: string;
  thumbnailUrl: string | null;
  fallbackVideoUrl: string | null;
  prioritize: boolean;
  presentation?: "overlay" | "feed";
}) {
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const [showLoader, setShowLoader] = useState(true);
  const [generatedPosterUrl, setGeneratedPosterUrl] = useState<string | null>(null);
  const posterAttemptedRef = useRef(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Never hold a card on a spinner for more than one second.
    const timeoutId = window.setTimeout(() => setShowLoader(false), 1000);
    return () => window.clearTimeout(timeoutId);
  }, []);

  useEffect(() => {
    if (thumbnailUrl || !fallbackVideoUrl || posterAttemptedRef.current) return;

    let cancelled = false;
    let objectUrl: string | null = null;
    const container = containerRef.current;
    if (!container) return;

    const cacheKey = "ps-explorer-poster-v1:" + fallbackVideoUrl.split("?")[0];
    try {
      const cachedPoster = window.localStorage.getItem(cacheKey);
      if (cachedPoster?.startsWith("data:image/")) {
        posterAttemptedRef.current = true;
        const frameId = window.requestAnimationFrame(() => {
          if (cancelled) return;
          // The cached poster is applied in the next animation frame, not during render.
          // eslint-disable-next-line react-hooks/set-state-in-effect -- apply an external cache result after the effect has committed.
          setGeneratedPosterUrl(cachedPoster);
          // eslint-disable-next-line react-hooks/set-state-in-effect -- paired with the cached poster frame update above.
          setImageLoaded(true);
          // eslint-disable-next-line react-hooks/set-state-in-effect -- dismiss the loading affordance with the cached frame.
          setShowLoader(false);
        });
        return () => {
          cancelled = true;
          window.cancelAnimationFrame(frameId);
        };
      }
    } catch {
      // Storage may be disabled; poster generation still works for this visit.
    }

    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting) || posterAttemptedRef.current) return;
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
          const onReady = () => { cleanup(); resolve(); };
          const onError = () => { cleanup(); reject(new Error("Video poster could not load")); };
          video.addEventListener(eventName, onReady, { once: true });
          video.addEventListener("error", onError, { once: true });
        });

        try {
          video.src = fallbackVideoUrl;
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

          const blob = await new Promise<Blob | null>((resolve) => {
            canvas.toBlob(resolve, "image/jpeg", 0.72);
          });
          if (cancelled || !blob) return;

          objectUrl = URL.createObjectURL(blob);
          setGeneratedPosterUrl(objectUrl);
          setImageLoaded(true);
          setShowLoader(false);

          try {
            const reader = new FileReader();
            reader.onload = () => {
              if (typeof reader.result !== "string" || cancelled) return;
              try { window.localStorage.setItem(cacheKey, reader.result); } catch { /* quota/permissions */ }
            };
            reader.readAsDataURL(blob);
          } catch {
            // Keep the in-memory object URL for this visit.
          }
        } catch {
          // The card keeps its clean fallback instead of blocking the catalogue.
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
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [thumbnailUrl, fallbackVideoUrl]);

  function handleImageLoaded() {
    setImageLoaded(true);
    setImageFailed(false);
    setShowLoader(false);
  }

  function handleImageFailed() {
    setImageFailed(true);
    setShowLoader(false);
  }

  return (
    <div
      role="img"
      aria-label={subject + ": " + title}
      ref={containerRef}
      className={"group/thumbnail relative aspect-video overflow-hidden bg-[#111714] " + (
        presentation === "feed" ? "rounded-t-[18px] rounded-b-none" : "rounded-[24px]"
      )}
    >
      {(thumbnailUrl || generatedPosterUrl) && !imageFailed && (
        <Image
          src={thumbnailUrl || generatedPosterUrl || ""}
          alt=""
          fill
          sizes="(min-width: 1280px) 33vw, (min-width: 640px) 50vw, 100vw"
          loading={prioritize ? "eager" : "lazy"}
          fetchPriority={prioritize ? "high" : "auto"}
          unoptimized
          onLoad={handleImageLoaded}
          onError={handleImageFailed}
          className={"object-cover transition-opacity duration-200 " + (imageLoaded ? "opacity-100" : "opacity-0")}
        />
      )}

      {showLoader && !imageLoaded && (
        <div
          role="status"
          aria-label="Cargando miniatura"
          className="absolute inset-0 z-[2] grid place-items-center bg-[#111714]"
        >
          <div className="scale-[0.42]">
            <ModularCubeLoader />
          </div>
        </div>
      )}

      {presentation === "overlay" && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/15 to-transparent"
          />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 p-3.5 pb-5 text-white sm:p-4 sm:pb-6">
            <p className="text-[9px] font-bold uppercase tracking-[.12em] text-white/80 sm:text-[10px]">
              {subject}
            </p>
            <h3 className="mt-0.5 line-clamp-2 text-[14px] font-extrabold leading-snug text-white sm:text-[15px]">
              {title}
            </h3>
          </div>
        </>
      )}
    </div>
  );
}

function ExplorerFeedSkeleton() {
  return (
    <div aria-hidden="true" className="overflow-hidden rounded-[18px] bg-[#202020]">
      <div className="aspect-video animate-pulse bg-gradient-to-br from-[#303030] via-[#202020] to-[#303030]" />
      <div className="space-y-3 px-3.5 py-3.5">
        <div className="h-4 w-4/5 animate-pulse rounded bg-white/10" />
        <div className="flex items-center gap-2">
          <div className="size-10 shrink-0 animate-pulse rounded-full bg-white/10" />
          <div className="flex-1 space-y-2">
            <div className="h-3 w-2/5 animate-pulse rounded bg-white/10" />
            <div className="h-2.5 w-3/5 animate-pulse rounded bg-white/10" />
          </div>
        </div>
      </div>
    </div>
  );
}

function ExplorerThumbnailSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="relative aspect-video overflow-hidden rounded-[24px] bg-[#e5ebe3]"
    >
      <div className="absolute inset-0 animate-pulse bg-gradient-to-br from-[#eef2ec] via-[#dce5d9] to-[#eef2ec]" />
      <div className="absolute inset-x-0 bottom-0 space-y-2 bg-gradient-to-t from-[#d7dfd3]/90 to-transparent p-4 pt-8">
        <div className="h-2.5 w-1/3 animate-pulse rounded bg-[#cbd6c8]" />
        <div className="h-4 w-3/5 animate-pulse rounded bg-[#cbd6c8]" />
      </div>
    </div>
  );
}

export function LearningExplorerSection() {
  const [activeSubject, setActiveSubject] = useState<(typeof EXPLORER_SUBJECTS)[number]>("Todos");
  const [items, setItems] = useState<ExplorerCardItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasLoadedExplorerOnce, setHasLoadedExplorerOnce] = useState(false);
  const [loadingCardCount, setLoadingCardCount] = useState(EXPLORER_INITIAL_SKELETON_COUNT);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [loadError, setLoadError] = useState("");
  const requestGenerationRef = useRef(0);
  const nextOffsetRef = useRef(0);
  const overflowCardsRef = useRef<ExplorerCardItem[]>([]);
  const totalCountRef = useRef(0);
  const scrollRestoredRef = useRef(false);
  const desktopFeedSentinelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const scrollKey = "peakscore:learning-explorer:scroll:v1:" + window.location.pathname + window.location.search;

    // Let this page own refresh restoration so the browser does not restore
    // against a temporarily shorter loading document.
    const previousScrollRestoration = window.history.scrollRestoration;
    window.history.scrollRestoration = "manual";

    const saveScrollPosition = () => {
      try {
        sessionStorage.setItem(scrollKey, String(Math.max(0, window.scrollY)));
      } catch {
        // Scroll restoration remains best-effort if session storage is blocked.
      }
    };

    window.addEventListener("pagehide", saveScrollPosition);
    window.addEventListener("beforeunload", saveScrollPosition);

    return () => {
      saveScrollPosition();
      window.removeEventListener("pagehide", saveScrollPosition);
      window.removeEventListener("beforeunload", saveScrollPosition);
      window.history.scrollRestoration = previousScrollRestoration;
    };
  }, []);

  useEffect(() => {
    if (loading || scrollRestoredRef.current) return;
    scrollRestoredRef.current = true;

    const navigationEntry = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    if (navigationEntry?.type !== "reload") return;

    const scrollKey = "peakscore:learning-explorer:scroll:v1:" + window.location.pathname + window.location.search;
    let savedY = 0;
    try {
      savedY = Number(sessionStorage.getItem(scrollKey) || 0);
    } catch {
      return;
    }
    if (!Number.isFinite(savedY) || savedY <= 0) return;

    let firstFrame = 0;
    let secondFrame = 0;
    firstFrame = window.requestAnimationFrame(() => {
      secondFrame = window.requestAnimationFrame(() => {
        const maxScrollY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
        window.scrollTo({ top: Math.min(savedY, maxScrollY), left: 0, behavior: "auto" });
      });
    });

    return () => {
      window.cancelAnimationFrame(firstFrame);
      window.cancelAnimationFrame(secondFrame);
    };
  }, [loading]);

  useEffect(() => {
    let cancelled = false;
    const generation = ++requestGenerationRef.current;

    async function loadContents() {
      setLoading(true);
      setLoadingMore(false);
      setHasMore(false);
      setLoadError("");
      nextOffsetRef.current = 0;
      overflowCardsRef.current = [];
      totalCountRef.current = 0;

      // Reuse the last real result count so F5 immediately paints one
      // skeleton per known publication instead of a single fake card.
      const loadingCountKey = "peakscore:explorer-count:v1:" + activeSubject;
      try {
        const cachedCount = Number(window.localStorage.getItem(loadingCountKey));
        if (Number.isInteger(cachedCount) && cachedCount > 0) {
          setLoadingCardCount(Math.min(Math.max(cachedCount, EXPLORER_INITIAL_SKELETON_COUNT), EXPLORER_PAGE_SIZE));
        }
      } catch {
        // The live count below remains the source of truth.
      }

      let query = supabase
        .from("creator_contents")
        .select("id,owner_id,title,description,subject,content_type,creator_name,course_name,material_type,published_at,creator_content_assets(asset_type,object_path,upload_status)", { count: "exact" })
        .eq("publication_status", "published")
        .eq("content_type", "course")
        .eq("is_short", false)
        .eq("access_type", "free")
        .eq("visibility", "public")
        .order("published_at", { ascending: false })
        .range(0, EXPLORER_RANDOM_POOL_SIZE - 1);

      if (activeSubject !== "Todos") query = query.eq("subject", activeSubject);

      const { data, error, count } = await query;
      if (cancelled || generation !== requestGenerationRef.current) return;
      if (error) {
        setLoadError("No se pudo cargar el Explorador. Inténtalo de nuevo.");
        setItems([]);
        setHasLoadedExplorerOnce(true);
        setLoading(false);
        return;
      }

      const rows = (data ?? []) as unknown as ExplorerContent[];
      const actualCount = count ?? rows.length;
      const nextLoadingCardCount = Math.min(
        Math.max(actualCount, rows.length),
        EXPLORER_PAGE_SIZE,
      );
      setLoadingCardCount(nextLoadingCardCount);
      try {
        window.localStorage.setItem(loadingCountKey, String(actualCount));
      } catch {
        // Do not let storage restrictions affect the catalogue.
      }

      const shuffledCards = shuffleExplorerItems(await attachExplorerCardMetadata(await resolveExplorerCards(rows)));
      const cards = shuffledCards.slice(0, EXPLORER_PAGE_SIZE);

      if (!cancelled && generation === requestGenerationRef.current) {
        overflowCardsRef.current = shuffledCards.slice(EXPLORER_PAGE_SIZE);
        nextOffsetRef.current = rows.length;
        totalCountRef.current = count ?? rows.length;
        setItems(cards);
        setHasMore(overflowCardsRef.current.length > 0 || nextOffsetRef.current < Math.min(totalCountRef.current, getExplorerMaxItems()));
        setHasLoadedExplorerOnce(true);
        setLoading(false);
      }
    }

    void loadContents();
    return () => { cancelled = true; };
  }, [activeSubject]);

  const loadMoreContents = useCallback(async () => {
    if (loadingMore || !hasMore) return;
    const generation = requestGenerationRef.current;
    setLoadingMore(true);
    setLoadError("");

    try {
      const maxItems = getExplorerMaxItems();
      if (overflowCardsRef.current.length > 0) {
        const remainingSlots = Math.max(0, maxItems - items.length);
        if (remainingSlots === 0) {
          setHasMore(false);
          return;
        }
        const bufferedCards = overflowCardsRef.current.splice(0, Math.min(EXPLORER_PAGE_SIZE, remainingSlots));
        setItems((current) => [...current, ...bufferedCards]);
        setHasMore(
          overflowCardsRef.current.length > 0
          || nextOffsetRef.current < Math.min(totalCountRef.current, maxItems),
        );
        return;
      }

      const start = nextOffsetRef.current;
      if (start >= maxItems) {
        setHasMore(false);
        return;
      }
      let query = supabase
        .from("creator_contents")
        .select("id,owner_id,title,description,subject,content_type,creator_name,course_name,material_type,published_at,creator_content_assets(asset_type,object_path,upload_status)", { count: "exact" })
        .eq("publication_status", "published")
        .eq("content_type", "course")
        .eq("is_short", false)
        .eq("access_type", "free")
        .eq("visibility", "public")
        .order("published_at", { ascending: false })
        .range(start, Math.min(start + EXPLORER_PAGE_SIZE, maxItems) - 1);

      if (activeSubject !== "Todos") query = query.eq("subject", activeSubject);

      const { data, error, count } = await query;
      if (generation !== requestGenerationRef.current) return;
      if (error) {
        setLoadError("No se pudieron cargar más publicaciones. Inténtalo de nuevo.");
        return;
      }

      const rows = (data ?? []) as unknown as ExplorerContent[];
      const cards = shuffleExplorerItems(await attachExplorerCardMetadata(await resolveExplorerCards(rows)));
      if (generation !== requestGenerationRef.current) return;

      setItems((current) => {
        const existingIds = new Set(current.map((item) => item.id));
        return [...current, ...cards.filter((item) => !existingIds.has(item.id))];
      });
      nextOffsetRef.current = start + rows.length;
      totalCountRef.current = count ?? totalCountRef.current;
      const nextEnd = nextOffsetRef.current;
      setHasMore(nextEnd < Math.min(totalCountRef.current, maxItems));
    } finally {
      if (generation === requestGenerationRef.current) setLoadingMore(false);
    }
  }, [activeSubject, hasMore, items.length, loadingMore]);

  const renderDesktopExplorerCard = (item: ExplorerCardItem, index: number) => (
    <Link
      key={item.id}
      href={"/explorador/" + item.id}
      className="group block min-w-0 overflow-hidden rounded-[24px] border border-[#dfe6df] bg-[#080808] shadow-[0_3px_12px_rgba(27,55,31,.04)] transition-[border-color,box-shadow] duration-300 hover:border-[#aebfaf] hover:shadow-[0_12px_28px_rgba(27,55,31,.16)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#39a965]/20"
    >
      <ExplorerCardThumbnail
        key={item.id + ":" + (item.thumbnailUrl ?? "") + ":" + (item.fallbackVideoUrl ?? "")}
        title={item.title}
        subject={item.subject}
        thumbnailUrl={item.thumbnailUrl}
        fallbackVideoUrl={item.fallbackVideoUrl}
        prioritize={index < 3}
      />
    </Link>
  );

  useEffect(() => {
    const sentinel = desktopFeedSentinelRef.current;
    if (!sentinel || !hasMore || loading || loadingMore) return;
    if (!window.matchMedia("(min-width: 640px)").matches) return;

    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        void loadMoreContents();
      }
    }, { rootMargin: "900px 0px" });

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [activeSubject, hasMore, items.length, loadMoreContents, loading, loadingMore]);

  return (
    <section className="mt-1 sm:mt-2" aria-labelledby="learning-explorer-title">
      {loading && !hasLoadedExplorerOnce && (
        <div
          aria-label="Cargando primero las Chispas"
          aria-busy="true"
          className="mb-5 hidden grid grid-cols-5 gap-3 sm:grid"
        >
          {Array.from({ length: 5 }, (_, index) => (
            <div
              key={"explorer-chispa-first-loading-" + index}
              className="relative aspect-[9/16] overflow-hidden rounded-xl border border-black/10 bg-[#151515]"
              style={{ animationDelay: (index * 65) + "ms" }}
            >
              <div className="absolute inset-0 animate-pulse bg-gradient-to-br from-[#303030] via-[#1a1a1a] to-[#303030]" />
              <div className="absolute inset-x-0 bottom-0 h-16 animate-pulse bg-gradient-to-t from-black/80 to-transparent" />
            </div>
          ))}
        </div>
      )}
      <div className="px-4 sm:px-0">
        <h2
          id="learning-explorer-title"
          className="flex scroll-mt-24 items-center gap-4 text-[2rem] font-black leading-none tracking-[-0.04em] text-[#263329] max-sm:text-white sm:text-[2.25rem]"
        >
          <Image
            src="/images/illustrations/books-stack.webp"
            alt=""
            width={64}
            height={64}
            sizes="(min-width: 640px) 64px, 56px"
            className="h-14 w-14 shrink-0 object-contain sm:h-16 sm:w-16"
          />
          <span className="-ml-2">Explorador</span>
        </h2>

        <div
          className="mt-5 flex gap-2 overflow-x-auto pb-2 [scrollbar-color:#263d68_transparent] [scrollbar-width:thin] max-sm:[scrollbar-color:#666_transparent]"
          aria-label="Filtrar publicaciones por materia"
        >
          {EXPLORER_SUBJECTS.map((subject) => {
            const selected = activeSubject === subject;
            return (
              <button
                key={subject}
                type="button"
                aria-pressed={selected}
                onClick={() => setActiveSubject(subject)}
                className={`shrink-0 rounded-full border px-4 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#263d68] focus-visible:ring-offset-2 focus-visible:ring-offset-[#f7fbf5] max-sm:focus-visible:ring-offset-[#0f0f0f] ${
                  selected
                    ? "border-[#263d68] bg-[#263d68] text-white max-sm:border-white max-sm:bg-white max-sm:text-[#111111]"
                    : "border-[#d7dfd6] bg-white text-[#263329] hover:border-[#9aa99b] hover:bg-[#edf4eb] max-sm:border-white/15 max-sm:bg-[#242424] max-sm:text-white max-sm:hover:bg-[#303030]"
                }`}
              >
                {subject}
              </button>
            );
          })}
        </div>
      </div>

      {loading ? (
        <>
          <div className="mt-4 space-y-4 px-3 sm:hidden" aria-live="polite" aria-busy="true">
            {Array.from({ length: Math.max(1, loadingCardCount) }, (_, index) => (
              <ExplorerFeedSkeleton key={activeSubject + "-feed-loading-" + index} />
            ))}
          </div>
          <div className="mt-5 hidden grid gap-5 sm:grid sm:grid-cols-2 lg:grid-cols-3" aria-live="polite" aria-busy="true">
            {Array.from({ length: Math.max(1, loadingCardCount) }, (_, index) => (
              <ExplorerThumbnailSkeleton key={activeSubject + "-loading-" + index} />
            ))}
          </div>
        </>
      ) : loadError ? (
        <p role="alert" className="mx-4 mt-5 rounded-xl border border-[#f0d8d3] bg-white p-5 text-sm text-[#8b4138] max-sm:border-white/10 max-sm:bg-[#202020] max-sm:text-white/80 sm:mx-0">{loadError}</p>
      ) : items.length === 0 ? (
        <p className="mx-4 mt-5 rounded-xl border border-[#e0e8df] bg-white p-5 text-sm text-[#6f7c70] max-sm:border-white/10 max-sm:bg-[#202020] max-sm:text-white/70 sm:mx-0">
          {activeSubject === "Todos"
            ? "Todavía no hay videos gratuitos publicados."
            : "Todavía no hay videos gratuitos para esta materia."}
        </p>
      ) : (
        <>
          <div className="mt-4 space-y-4 px-3 sm:hidden">
            {items.map((item, index) => (
              <Fragment key={item.id}>
              <article className="group block min-w-0 overflow-hidden rounded-[18px] bg-[#202020] text-white shadow-[0_3px_14px_rgba(0,0,0,.18)] transition-colors hover:bg-[#252525]">
                <Link
                  href={"/explorador/" + item.id}
                  aria-label={"Ver vídeo: " + item.title}
                  className="block min-w-0 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/60"
                >
                  <ExplorerCardThumbnail
                    key={item.id + ":" + (item.thumbnailUrl ?? "") + ":" + (item.fallbackVideoUrl ?? "")}
                    title={item.title}
                    subject={item.subject}
                    thumbnailUrl={item.thumbnailUrl}
                    fallbackVideoUrl={item.fallbackVideoUrl}
                    prioritize={index < 2}
                    presentation="feed"
                  />
                  <div className="px-3.5 pt-3">
                    <h3 className="line-clamp-2 text-[16px] font-semibold leading-[1.35] tracking-[-0.01em] text-white">
                      {item.title}
                    </h3>
                  </div>
                </Link>
                <div className="mt-3 flex min-w-0 items-center gap-2 px-3.5 pb-3.5">
                  <Image
                    src={item.creatorAvatarUrl}
                    alt=""
                    width={40}
                    height={40}
                    unoptimized
                    className="size-10 shrink-0 rounded-full bg-[#343434] object-cover"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-medium text-white/75">
                      {item.creatorHandle ? "@" + item.creatorHandle : item.creatorDisplayName}
                    </span>
                    <span className="mt-1 flex min-w-0 items-center gap-1 text-[11px] text-white/55">
                      <Play className="size-3 shrink-0" fill="currentColor" strokeWidth={0}/>
                      <span className="truncate">{formatExplorerViewCount(item.viewCount)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="shrink-0">{formatExplorerRelativeDate(item.published_at)}</span>
                    </span>
                  </span>
                  <CreatorContentActions
                    contentId={item.id}
                    creatorId={item.owner_id}
                    initialLikes={item.likeCount}
                    initialDislikes={0}
                    initialReaction={item.viewerReaction}
                    initialFollowing={false}
                    isOwnContent={item.isOwnContent}
                    initialCommentCount={item.commentCount}
                    initialSaved={item.initialSaved}
                    compact
                  />
                </div>
              </article>
              {index === Math.min(1, items.length - 1) && (
                <ChispasChannelRail creatorId={null} mode="explorer" mobileInline />
              )}
              </Fragment>
            ))}
          </div>

          <div className="mt-5 hidden grid gap-5 sm:grid-cols-2 lg:grid-cols-3 sm:grid">
            {items.slice(0, 3).map((item, index) => renderDesktopExplorerCard(item, index))}
          </div>

          <div className="mt-8 hidden sm:block">
            <ChispasChannelRail creatorId={null} mode="explorer" desktopOnly />
          </div>

          {items.length > 3 && (
            <div className="mt-7 hidden grid gap-5 sm:grid-cols-2 lg:grid-cols-3 sm:grid">
              {items.slice(3).map((item, index) => renderDesktopExplorerCard(item, index + 3))}
            </div>
          )}

          {loadingMore && (
            <div className="mt-6 hidden grid gap-5 sm:grid-cols-2 lg:grid-cols-3 sm:grid" aria-label="Cargando más videos" aria-busy="true">
              {Array.from({ length: 6 }, (_, index) => (
                <ExplorerThumbnailSkeleton key={"explorer-more-skeleton-" + index} />
              ))}
            </div>
          )}
        </>
      )}

      {hasMore && !loading && (
        <>
          <div ref={desktopFeedSentinelRef} className="hidden h-1 w-full sm:block" aria-hidden="true" />
          <div className="mt-8 flex justify-center px-4 sm:hidden">
          <button
            type="button"
            onClick={() => void loadMoreContents()}
            disabled={loadingMore}
            className="inline-flex min-h-11 items-center justify-center rounded-full border border-[#d7dfd6] bg-white px-7 text-sm font-bold text-[#263329] transition-colors hover:border-[#a7b8a8] hover:bg-[#edf4eb] disabled:cursor-wait disabled:opacity-60 max-sm:border-white/15 max-sm:bg-[#242424] max-sm:text-white max-sm:hover:bg-[#303030]"
          >
            {loadingMore ? "Cargando..." : "Cargar más"}
          </button>
          </div>
        </>
      )}
    </section>
  );
}

