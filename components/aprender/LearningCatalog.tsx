"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { supabase } from "@/lib/supabase/browser";
import { ModularCubeLoader } from "@/components/loading-ui/modular-cube-loader";

export default function LearningCatalog() {
  return (
    <main className="learning-catalog-page min-h-[calc(100dvh-72px)] overflow-x-clip bg-[#f7fbf5] text-[#263329]">
      <div className="mx-auto w-full max-w-6xl px-4 pb-16 pt-7 sm:px-7 sm:pt-10 lg:px-8">
        <header className="relative overflow-hidden rounded-[28px] border border-[#dcebd8] bg-[#e8f8df] px-5 py-7 sm:px-8 sm:py-9 lg:px-10">
          <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-20 h-64 w-64 rounded-full border-[26px] border-white/35 sm:-right-4 sm:-top-28 sm:h-80 sm:w-80" />
          <div aria-hidden="true" className="pointer-events-none absolute bottom-[-5rem] right-[20%] h-40 w-40 rounded-full bg-[#c5edb7]/55 blur-2xl" />
          <div className="relative max-w-3xl">
            <h1 className="mt-0 text-[2rem] font-black leading-[1.08] tracking-[-.045em] text-[#23452b] sm:text-[2.7rem] lg:text-5xl">
              ¿Qué quieres aprender hoy?
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-[#4d6d50] sm:text-base sm:leading-7">
              Escoge cómo quieres estudiar. Puedes tomar una clase con OmegaX,
              practicar inglés o descubrir videos por materia.
            </p>
          </div>
        </header>

        <section className="mt-7" aria-labelledby="study-options-title">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 id="study-options-title" className="mt-1 text-xl font-black tracking-tight text-[#263329] sm:text-2xl">
                Tu forma de estudiar
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Link
              href="/orby"
              className="group relative flex min-h-[250px] min-w-0 flex-col justify-between overflow-hidden rounded-[24px] border border-[#b8e4c3] bg-[#dff6e6] p-5 shadow-[0_5px_0_#c9ead2] transition duration-200 hover:-translate-y-1 hover:shadow-[0_8px_0_#b9e3c5] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#38a95a]/25 sm:p-7"
            >
              <div aria-hidden="true" className="pointer-events-none absolute -right-9 -top-10 h-48 w-48 rounded-full bg-[#b9e9c7]/75 transition duration-300 group-hover:scale-110 sm:h-56 sm:w-56" />
              <div className="relative">
                <h3 className="mt-0 max-w-lg text-[1.55rem] font-black leading-tight tracking-[-.035em] text-[#1f5833] sm:text-3xl">
                  Entiende los temas, no te quedes memorizando.
                </h3>
                <p className="mt-2 max-w-lg text-sm leading-6 text-[#416b4c]">
                  Escribe qué necesitas aprender y toma una clase paso a paso.
                  Pregunta, interrumpe y revisa la explicación en la pizarra.
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <span className="rounded-lg border border-white/70 bg-white/70 px-2.5 py-1.5 text-[10px] font-bold text-[#39734a]">Clase conversacional</span>
                  <span className="rounded-lg border border-white/70 bg-white/70 px-2.5 py-1.5 text-[10px] font-bold text-[#39734a]">Pizarra y apuntes</span>
                </div>
              </div>
              <span className="relative mt-6 inline-flex min-h-11 items-center justify-center self-start rounded-xl bg-[#249b50] px-5 text-sm font-extrabold text-white shadow-[0_3px_0_#18763b] transition group-hover:bg-[#1d8c46]">
                Abrir tutor OmegaX
              </span>
            </Link>

            <Link
              href="/orby?view=english"
              className="group relative flex min-h-[250px] min-w-0 flex-col justify-between overflow-hidden rounded-[24px] border border-[#b8dff4] bg-[#e1f3ff] p-5 shadow-[0_5px_0_#cbe8f7] transition duration-200 hover:-translate-y-1 hover:shadow-[0_8px_0_#b8dcf1] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#1cb0f6]/25 sm:p-7"
            >
              <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-12 h-52 w-52 rounded-full bg-[#c8eaff]/90 transition duration-300 group-hover:scale-110 sm:h-60 sm:w-60" />
              <div className="relative">
                <h3 className="mt-0 max-w-lg text-[1.55rem] font-black leading-tight tracking-[-.035em] text-[#174e70] sm:text-3xl">
                  Habla, escucha, lee y escribe en inglés.
                </h3>
                <p className="mt-2 max-w-lg text-sm leading-6 text-[#466c83]">
                  Practica las cinco destrezas con ejercicios guiados, feedback
                  y oportunidades para volver a intentarlo.
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <span className="rounded-lg border border-white/80 bg-white/75 px-2.5 py-1.5 text-[10px] font-bold text-[#286e95]">Speaking y pronunciación</span>
                  <span className="rounded-lg border border-white/80 bg-white/75 px-2.5 py-1.5 text-[10px] font-bold text-[#286e95]">Ruta Saber 11</span>
                </div>
              </div>
              <span className="relative mt-6 inline-flex min-h-11 items-center justify-center self-start rounded-xl bg-[#1598d0] px-5 text-sm font-extrabold text-white shadow-[0_3px_0_#0e70a0] transition group-hover:bg-[#087fb7]">
                Entrar a English Studio
              </span>
            </Link>


          </div>
        </section>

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
  course_name: string | null;
  material_type: string | null;
  published_at: string | null;
  creator_content_assets?: Array<{ asset_type: string; object_path: string; upload_status: string }>;
};

type ExplorerCardItem = ExplorerContent & {
  thumbnailUrl: string | null;
  fallbackVideoUrl: string | null;
};

const EXPLORER_PAGE_SIZE = 24;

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
    };
  });
}

function ExplorerCardThumbnail({
  title,
  subject,
  thumbnailUrl,
  fallbackVideoUrl,
  prioritize,
}: {
  title: string;
  subject: string;
  thumbnailUrl: string | null;
  fallbackVideoUrl: string | null;
  prioritize: boolean;
}) {
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const [showLoader, setShowLoader] = useState(true);
  const [generatedPosterUrl, setGeneratedPosterUrl] = useState<string | null>(null);
  const posterAttemptedRef = useRef(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setImageLoaded(false);
    setImageFailed(false);
    setShowLoader(true);
    setGeneratedPosterUrl(null);
    posterAttemptedRef.current = false;

    // Never hold the card on a spinner for more than one second.
    const timeoutId = window.setTimeout(() => setShowLoader(false), 1000);
    return () => window.clearTimeout(timeoutId);
  }, [thumbnailUrl, fallbackVideoUrl]);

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
        setGeneratedPosterUrl(cachedPoster);
        setImageLoaded(true);
        setShowLoader(false);
        posterAttemptedRef.current = true;
        return;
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
      className="group/thumbnail relative aspect-video overflow-hidden rounded-[24px] bg-[#111714]"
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
    </div>
  );
}

function ExplorerThumbnailSkeleton() {
  const [showLoader, setShowLoader] = useState(true);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => setShowLoader(false), 1000);
    return () => window.clearTimeout(timeoutId);
  }, []);

  return (
    <div className="grid aspect-video place-items-center overflow-hidden rounded-[24px] bg-[#111714]">
      {showLoader ? (
        <div className="scale-[0.42]">
          <ModularCubeLoader />
        </div>
      ) : null}
    </div>
  );
}

function LearningExplorerSection() {
  const [activeSubject, setActiveSubject] = useState<(typeof EXPLORER_SUBJECTS)[number]>("Todos");
  const [items, setItems] = useState<ExplorerCardItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingCardCount, setLoadingCardCount] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [loadError, setLoadError] = useState("");
  const requestGenerationRef = useRef(0);
  const scrollRestoredRef = useRef(false);

  useEffect(() => {
    const scrollKey = "peakscore:learning-explorer:scroll:v1:" + window.location.pathname + window.location.search;
    const navigationEntry = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    const isHardRefresh = navigationEntry?.type === "reload";

    // Let this component own restoration so a short loading state cannot make
    // the browser restore against a temporarily shorter document.
    if ("scrollRestoration" in window.history) {
      window.history.scrollRestoration = "manual";
    }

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

      // Reuse the last real result count so F5 immediately paints one
      // skeleton per known publication instead of a single fake card.
      const loadingCountKey = "peakscore:explorer-count:v1:" + activeSubject;
      try {
        const cachedCount = Number(window.localStorage.getItem(loadingCountKey));
        if (Number.isInteger(cachedCount) && cachedCount > 0) {
          setLoadingCardCount(Math.min(cachedCount, EXPLORER_PAGE_SIZE));
        }
      } catch {
        // The live count below remains the source of truth.
      }

      let query = supabase
        .from("creator_contents")
        .select("id,title,description,subject,content_type,creator_name,course_name,material_type,published_at,creator_content_assets(asset_type,object_path,upload_status)", { count: "exact" })
        .eq("publication_status", "published")
        .eq("access_type", "free")
        .eq("visibility", "public")
        .order("published_at", { ascending: false })
        .range(0, EXPLORER_PAGE_SIZE - 1);

      if (activeSubject !== "Todos") query = query.eq("subject", activeSubject);

      const { data, error, count } = await query;
      if (cancelled || generation !== requestGenerationRef.current) return;
      if (error) {
        setLoadError("No se pudo cargar el Explorador. Inténtalo de nuevo.");
        setItems([]);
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

      const cards = await resolveExplorerCards(rows);

      if (!cancelled && generation === requestGenerationRef.current) {
        setItems(cards);
        setHasMore((count ?? rows.length) > rows.length);
        setLoading(false);
      }
    }

    void loadContents();
    return () => { cancelled = true; };
  }, [activeSubject]);

  async function loadMoreContents() {
    if (loadingMore || !hasMore) return;
    const generation = requestGenerationRef.current;
    const start = items.length;
    setLoadingMore(true);
    setLoadError("");

    try {
      let query = supabase
        .from("creator_contents")
        .select("id,title,description,subject,content_type,creator_name,course_name,material_type,published_at,creator_content_assets(asset_type,object_path,upload_status)", { count: "exact" })
        .eq("publication_status", "published")
        .eq("access_type", "free")
        .eq("visibility", "public")
        .order("published_at", { ascending: false })
        .range(start, start + EXPLORER_PAGE_SIZE - 1);

      if (activeSubject !== "Todos") query = query.eq("subject", activeSubject);

      const { data, error, count } = await query;
      if (generation !== requestGenerationRef.current) return;
      if (error) {
        setLoadError("No se pudieron cargar más publicaciones. Inténtalo de nuevo.");
        return;
      }

      const rows = (data ?? []) as unknown as ExplorerContent[];
      const cards = await resolveExplorerCards(rows);
      if (generation !== requestGenerationRef.current) return;

      setItems((current) => {
        const existingIds = new Set(current.map((item) => item.id));
        return [...current, ...cards.filter((item) => !existingIds.has(item.id))];
      });
      const nextEnd = start + rows.length;
      setHasMore((count ?? nextEnd) > nextEnd);
    } finally {
      if (generation === requestGenerationRef.current) setLoadingMore(false);
    }
  }

  return (
    <section className="mt-10 sm:mt-12" aria-labelledby="learning-explorer-title">
      <h2
        id="learning-explorer-title"
        className="flex scroll-mt-24 items-center gap-4 text-[2rem] font-black leading-none tracking-[-0.04em] text-[#263329] sm:text-[2.25rem]"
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
        className="mt-5 flex gap-2 overflow-x-auto pb-2 [scrollbar-color:#263d68_transparent] [scrollbar-width:thin]"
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
              className={`shrink-0 rounded-full border px-4 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#263d68] focus-visible:ring-offset-2 focus-visible:ring-offset-[#f7fbf5] ${
                selected
                  ? "border-[#263d68] bg-[#263d68] text-white"
                  : "border-[#d7dfd6] bg-white text-[#263329] hover:border-[#9aa99b] hover:bg-[#edf4eb]"
              }`}
            >
              {subject}
            </button>
          );
        })}
      </div>

      {loading ? (
        loadingCardCount > 0 ? (
          <div className="mt-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-3" aria-live="polite">
            {Array.from({ length: loadingCardCount }, (_, index) => (
              <ExplorerThumbnailSkeleton key={activeSubject + "-loading-" + index} />
            ))}
          </div>
        ) : (
          <div className="mt-5 min-h-[1px]" aria-live="polite" />
        )
      ) : loadError ? (
        <p role="alert" className="mt-5 rounded-xl border border-[#f0d8d3] bg-white p-5 text-sm text-[#8b4138]">{loadError}</p>
      ) : items.length === 0 ? (
        <p className="mt-5 rounded-xl border border-[#e0e8df] bg-white p-5 text-sm text-[#6f7c70]">
          {activeSubject === "Todos"
            ? "Todavía no hay cursos ni materiales gratuitos publicados."
            : "Todavía no hay publicaciones gratuitas para esta materia."}
        </p>
      ) : (
        <div className="mt-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((item, index) => (
            <Link
              key={item.id}
              href={`/explorador/${item.id}`}
              className="group block min-w-0 overflow-hidden rounded-[24px] border border-[#dfe6df] bg-[#080808] shadow-[0_3px_12px_rgba(27,55,31,.04)] transition-[border-color,box-shadow] duration-300 hover:border-[#aebfaf] hover:shadow-[0_12px_28px_rgba(27,55,31,.16)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#39a965]/20"
            >
              <ExplorerCardThumbnail
                title={item.title}
                subject={item.subject}
                thumbnailUrl={item.thumbnailUrl}
                fallbackVideoUrl={item.fallbackVideoUrl}
                prioritize={index < 3}
              />
            </Link>
          ))}
        </div>
      )}

      {hasMore && !loading && (
        <div className="mt-8 flex justify-center">
          <button
            type="button"
            onClick={() => void loadMoreContents()}
            disabled={loadingMore}
            className="inline-flex min-h-11 items-center justify-center rounded-full border border-[#d7dfd6] bg-white px-7 text-sm font-bold text-[#263329] transition-colors hover:border-[#a7b8a8] hover:bg-[#edf4eb] disabled:cursor-wait disabled:opacity-60"
          >
            {loadingMore ? "Cargando..." : "Cargar más"}
          </button>
        </div>
      )}
    </section>
  );
}

