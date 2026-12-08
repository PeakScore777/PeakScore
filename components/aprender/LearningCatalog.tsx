"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import Link from "next/link";
import Image from "next/image";
import { supabase } from "@/lib/supabase/browser";
import { BadgeCheck, BookOpen, GraduationCap, Users, Video, Wallet } from "lucide-react";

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

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_290px]">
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

            <aside className="relative flex min-w-0 flex-col overflow-hidden rounded-[24px] border border-[#f1d9bd] bg-[#fff3e5] p-5 shadow-[0_5px_0_#f5e3d0] sm:p-6">
              <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-[#ffe0b8]/70" />
              <div className="relative flex items-center gap-3">
                <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-[#ffe1ad] text-[#875218]">
                  <GraduationCap className="h-6 w-6" />
                </span>
                <div>
                  <h3 className="text-xl font-black tracking-tight text-[#282b31]">¿Eres profesor?</h3>
                  <p className="mt-0.5 text-xs text-[#66616a]">Enseña en PeakScore</p>
                </div>
              </div>
              <p className="relative mt-4 text-sm leading-6 text-[#56515a]">
                Comparte lo que sabes, crea cursos y construye una comunidad de estudiantes.
              </p>
              <Link href="/profesor" className="relative mt-5 inline-flex min-h-11 items-center justify-center rounded-xl bg-[#f45b16] px-4 text-sm font-extrabold text-white shadow-[0_3px_0_#c7440d] transition hover:bg-[#e64d0c] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#f59b64]/40">
                Ir a Creator Studio
              </Link>
              <div className="relative mt-5 space-y-3 border-t border-[#f1d8bd] pt-4">
                <div className="flex items-center gap-2.5 text-sm font-semibold text-[#383840]"><Video className="h-4 w-4 text-[#b65a1b]" />Publica videos y cursos</div>
                <div className="flex items-center gap-2.5 text-sm font-semibold text-[#383840]"><BookOpen className="h-4 w-4 text-[#b65a1b]" />Contenido gratuito o premium</div>
                <div className="flex items-center gap-2.5 text-sm font-semibold text-[#383840]"><Users className="h-4 w-4 text-[#b65a1b]" />Construye tu comunidad</div>
                <div className="flex items-center gap-2.5 text-sm font-semibold text-[#383840]"><Wallet className="h-4 w-4 text-[#b65a1b]" />Monetiza tu conocimiento</div>
              </div>
              <div className="relative mt-auto flex items-center gap-2 pt-5 text-[11px] font-semibold text-[#806345]"><BadgeCheck className="h-4 w-4" />Herramientas para enseñar y crecer</div>
            </aside>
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
  previewVideoUrl: string | null;
};

const EXPLORER_PAGE_SIZE = 24;

async function resolveExplorerCards(rows: ExplorerContent[]): Promise<ExplorerCardItem[]> {
  const uploadedAssets = rows.flatMap((item) =>
    (item.creator_content_assets ?? [])
      .filter((asset) => asset.upload_status === "uploaded" && Boolean(asset.object_path))
      .map((asset) => ({ contentId: item.id, assetType: asset.asset_type, objectPath: asset.object_path })),
  );
  const uniquePaths = Array.from(new Set(uploadedAssets.map((asset) => asset.objectPath)));
  const signedUrlByPath = new Map<string, string>();

  if (uniquePaths.length > 0) {
    const { data: signedAssets } = await supabase
      .storage
      .from("creator-content")
      .createSignedUrls(uniquePaths, 60 * 60);
    (signedAssets ?? []).forEach((asset) => {
      if (asset.path && asset.signedUrl) signedUrlByPath.set(asset.path, asset.signedUrl);
    });
  }

  return rows.map((item) => {
    const assets = uploadedAssets.filter((asset) => asset.contentId === item.id);
    const thumbnail = assets.find((asset) => asset.assetType === "thumbnail");
    const courseVideo = assets.find((asset) => asset.assetType === "course_video");
    return {
      ...item,
      thumbnailUrl: thumbnail ? signedUrlByPath.get(thumbnail.objectPath) ?? null : null,
      previewVideoUrl: courseVideo ? signedUrlByPath.get(courseVideo.objectPath) ?? null : null,
    };
  });
}

function formatExplorerTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const total = Math.floor(seconds);
  const minutes = Math.floor(total / 60);
  const remainder = total % 60;
  return minutes + ":" + String(remainder).padStart(2, "0");
}

function ExplorerCardThumbnail({
  title,
  subject,
  thumbnailUrl,
  previewVideoUrl,
}: {
  title: string;
  subject: string;
  thumbnailUrl: string | null;
  previewVideoUrl: string | null;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const timelineRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const scrubPreviewRef = useRef<HTMLVideoElement>(null);
  const scrubTargetRef = useRef(0);
  const draggingRef = useRef(false);
  const pointerLeftCardRef = useRef(false);
  const isHoveredRef = useRef(false);
  const posterCapturedRef = useRef(false);
  const [shouldLoadVideo, setShouldLoadVideo] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [frameReady, setFrameReady] = useState(false);
  const [generatedPosterUrl, setGeneratedPosterUrl] = useState<string | null>(null);
  const [frameFailed, setFrameFailed] = useState(false);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [scrubTime, setScrubTime] = useState(0);
  const [scrubRatio, setScrubRatio] = useState(0);
  const [scrubPreviewLeft, setScrubPreviewLeft] = useState(80);

  useEffect(() => {
    if (thumbnailUrl || !previewVideoUrl) return;
    const container = containerRef.current;
    if (!container || typeof IntersectionObserver === "undefined") {
      setShouldLoadVideo(true);
      return;
    }

    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setShouldLoadVideo(true);
        observer.disconnect();
      }
    }, { rootMargin: "360px 0px" });

    observer.observe(container);
    return () => observer.disconnect();
  }, [thumbnailUrl, previewVideoUrl]);

  useEffect(() => {
    const preview = scrubPreviewRef.current;
    if (!preview || !isScrubbing || !Number.isFinite(scrubTime)) return;
    if (preview.readyState < 1) return;
    try {
      if (Math.abs(preview.currentTime - scrubTime) > 0.18) preview.currentTime = scrubTime;
    } catch {
      // The preview remains on the most recent decoded frame until the next seek.
    }
  }, [scrubTime, isScrubbing]);

  function captureFallbackPoster(video: HTMLVideoElement) {
    if (thumbnailUrl || posterCapturedRef.current || !video.videoWidth || !video.videoHeight) return;
    try {
      const canvas = document.createElement("canvas");
      const maxWidth = 640;
      const scale = Math.min(1, maxWidth / video.videoWidth);
      canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
      canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
      const context = canvas.getContext("2d");
      if (!context) return;
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      const poster = canvas.toDataURL("image/webp", 0.78);
      posterCapturedRef.current = true;
      setGeneratedPosterUrl(poster);
    } catch {
      // Cross-origin storage settings may block canvas capture; the card remains on its dark fallback.
    }
  }

  function beginPreview() {
    pointerLeftCardRef.current = false;
    isHoveredRef.current = true;
    setIsHovered(true);
    if (!previewVideoUrl || frameFailed) return;
    setShouldLoadVideo(true);
    const video = videoRef.current;
    if (video?.readyState && video.readyState >= 2) {
      void video.play().catch(() => undefined);
    }
  }

  function stopPreview() {
    pointerLeftCardRef.current = true;
    isHoveredRef.current = false;
    setIsHovered(false);
    setIsScrubbing(false);
    draggingRef.current = false;
    const video = videoRef.current;
    if (video) {
      video.pause();
      // The visible idle cover is a captured still frame, never the live preview element.
      if (Number.isFinite(video.duration) && video.duration > 0) {
        try {
          video.currentTime = Math.min(1, Math.max(0, video.duration - 0.1));
        } catch {
          // The live element is hidden as soon as hover ends regardless of seek support.
        }
      }
    }
  }

  function updateScrubPosition(clientX: number) {
    const track = timelineRef.current;
    const video = videoRef.current;
    const total = video?.duration || duration;
    if (!track || !Number.isFinite(total) || total <= 0) return;

    const rect = track.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const target = ratio * total;
    scrubTargetRef.current = target;
    const cardRect = containerRef.current?.getBoundingClientRect();
    if (cardRect) {
      // Keep the entire preview bubble inside the card at both timeline extremes.
      const halfBubbleWithMargin = Math.min(88, cardRect.width / 2);
      const desiredLeft = clientX - cardRect.left;
      const safeLeft = Math.max(
        halfBubbleWithMargin,
        Math.min(cardRect.width - halfBubbleWithMargin, desiredLeft),
      );
      setScrubPreviewLeft(safeLeft);
    }
    setScrubRatio(ratio);
    setScrubTime(target);
    setIsScrubbing(true);
  }

  function startScrub(event: PointerEvent<HTMLDivElement>) {
    if (!previewVideoUrl || !duration) return;
    event.preventDefault();
    event.stopPropagation();
    draggingRef.current = true;
    event.currentTarget.setPointerCapture(event.pointerId);
    updateScrubPosition(event.clientX);
  }

  function finishScrub(event: PointerEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();
    if (!draggingRef.current) return;
    draggingRef.current = false;
    const video = videoRef.current;
    if (video && duration > 0) {
      try {
        video.currentTime = Math.min(duration, Math.max(0, scrubTargetRef.current));
      } catch {
        // The click remains on the timeline; playback resumes from the last valid seek.
      }
      if (isHoveredRef.current && !pointerLeftCardRef.current) void video.play().catch(() => undefined);
    }
    setIsScrubbing(false);
    if (pointerLeftCardRef.current) stopPreview();
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  function handleTimelineKey(event: KeyboardEvent<HTMLDivElement>) {
    if (!previewVideoUrl || !duration) return;
    let next = currentTime;
    if (event.key === "ArrowLeft") next -= 5;
    else if (event.key === "ArrowRight") next += 5;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = duration;
    else return;
    event.preventDefault();
    event.stopPropagation();
    if (videoRef.current) {
      videoRef.current.currentTime = Math.max(0, Math.min(duration, next));
      if (isHoveredRef.current && !pointerLeftCardRef.current) void videoRef.current.play().catch(() => undefined);
    }
  }

  const progress = duration > 0 ? Math.max(0, Math.min(100, (currentTime / duration) * 100)) : 0;
  const previewActive = isHovered && Boolean(previewVideoUrl) && !frameFailed;

  return (
    <div
      ref={containerRef}
      role="group"
      aria-label={subject + ": " + title}
      onPointerEnter={beginPreview}
      onPointerLeave={() => {
        // Pointer capture can keep the timeline alive after the cursor leaves the card.
        stopPreview();
      }}
      onMouseLeave={stopPreview}
      onFocus={beginPreview}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) stopPreview();
      }}
      className="group/thumbnail relative aspect-video overflow-hidden rounded-[24px] bg-[#080808]"
    >
      {thumbnailUrl ? (
        <Image
          src={thumbnailUrl}
          alt=""
          fill
          sizes="(min-width: 1280px) 33vw, (min-width: 640px) 50vw, 100vw"
          unoptimized
          className={"object-cover transition-opacity duration-150 " + (isHovered && frameReady ? "opacity-0" : "opacity-100")}
        />
      ) : generatedPosterUrl ? (
        <img
          src={generatedPosterUrl}
          alt=""
          draggable={false}
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : null}

      {previewVideoUrl && shouldLoadVideo && !frameFailed && (
        <video
          ref={videoRef}
          src={previewVideoUrl}
          muted
          playsInline
          preload={isHovered ? "auto" : "metadata"}
          tabIndex={-1}
          aria-hidden="true"
          onLoadedMetadata={(event) => {
            const video = event.currentTarget;
            setDuration(Number.isFinite(video.duration) ? video.duration : 0);
            if (!thumbnailUrl && video.duration > 0) {
              try {
                video.currentTime = Math.min(1, Math.max(0, video.duration - 0.1));
              } catch {
                // Some codecs become seekable only after the first frame is decoded.
              }
            }
            if (isHoveredRef.current && !pointerLeftCardRef.current) void video.play().catch(() => undefined);
          }}
          onLoadedData={(event) => {
            const video = event.currentTarget;
            setFrameReady(true);
            captureFallbackPoster(video);
            if (isHoveredRef.current && !pointerLeftCardRef.current) void video.play().catch(() => undefined);
          }}
          onCanPlay={(event) => {
            if (isHoveredRef.current && !pointerLeftCardRef.current) void event.currentTarget.play().catch(() => undefined);
          }}
          onSeeked={(event) => {
            setFrameReady(true);
            captureFallbackPoster(event.currentTarget);
          }}
          onTimeUpdate={(event) => setCurrentTime(event.currentTarget.currentTime)}
          onDurationChange={(event) => {
            if (Number.isFinite(event.currentTarget.duration)) setDuration(event.currentTarget.duration);
          }}
          onError={() => setFrameFailed(true)}
          className={"absolute inset-0 h-full w-full object-cover " + (frameReady && (isHovered || !thumbnailUrl) ? "opacity-100" : "opacity-0")}
        />
      )}

      {!thumbnailUrl && !generatedPosterUrl && (
        <div className="absolute inset-0 bg-[#080808]" />
      )}

      {!previewActive && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-transparent"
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

      {isHovered && previewVideoUrl && frameReady && duration > 0 && (
        <>
          {isScrubbing && (
            <div
              className="pointer-events-none absolute bottom-7 z-20 h-[78px] w-[132px] -translate-x-1/2 overflow-hidden rounded-lg border border-white/90 bg-[#080808] shadow-[0_4px_18px_rgba(0,0,0,.55)] sm:h-[90px] sm:w-[160px]"
              style={{ left: scrubPreviewLeft + "px" }}
            >
              <video
                ref={scrubPreviewRef}
                src={previewVideoUrl}
                muted
                playsInline
                preload="metadata"
                tabIndex={-1}
                aria-hidden="true"
                onLoadedMetadata={(event) => {
                  const preview = event.currentTarget;
                  try {
                    preview.currentTime = Math.min(duration, Math.max(0, scrubTargetRef.current));
                  } catch {
                    // Wait for the next pointer position if this codec is not seekable yet.
                  }
                }}
                className="h-full w-full object-cover"
              />
              <span className="absolute bottom-1 right-1 rounded bg-black/80 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-white">
                {formatExplorerTime(scrubTime)}
              </span>
            </div>
          )}

          <div
            ref={timelineRef}
            role="slider"
            tabIndex={0}
            aria-label="Vista previa del vídeo"
            aria-valuemin={0}
            aria-valuemax={Math.floor(duration)}
            aria-valuenow={Math.floor(isScrubbing ? scrubTime : currentTime)}
            aria-valuetext={formatExplorerTime(isScrubbing ? scrubTime : currentTime) + " de " + formatExplorerTime(duration)}
            onPointerEnter={(event) => {
              event.stopPropagation();
              updateScrubPosition(event.clientX);
            }}
            onPointerMove={(event) => {
              event.stopPropagation();
              updateScrubPosition(event.clientX);
            }}
            onPointerLeave={(event) => {
              event.stopPropagation();
              if (!draggingRef.current) setIsScrubbing(false);
            }}
            onPointerDown={startScrub}
            onPointerUp={finishScrub}
            onPointerCancel={(event) => {
              event.stopPropagation();
              draggingRef.current = false;
              setIsScrubbing(false);
              if (pointerLeftCardRef.current) stopPreview();
            }}
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
            }}
            onKeyDown={handleTimelineKey}
            className="absolute inset-x-3 bottom-2 z-30 flex h-4 cursor-pointer touch-none items-center outline-none"
          >
            <div className="relative h-[3px] w-full overflow-visible rounded-full bg-white/45 transition-[height] duration-100 group-hover/thumbnail:h-[5px]">
              <div className="absolute inset-y-0 left-0 rounded-full bg-[#2788ff]" style={{ width: progress + "%" }} />
              <div className="absolute -top-[3px] h-[9px] w-[9px] -translate-x-1/2 rounded-full bg-[#2788ff] shadow-[0_0_0_2px_rgba(0,0,0,.25)]" style={{ left: progress + "%" }} />
              {isScrubbing && (
                <div className="absolute inset-y-[-1px] left-0 rounded-full bg-[#2788ff]/55" style={{ width: scrubRatio * 100 + "%" }} />
              )}
            </div>
          </div>
          <span className="pointer-events-none absolute bottom-3 right-3 z-10 rounded bg-black/65 px-1.5 py-0.5 text-[9px] font-semibold tabular-nums text-white">
            {formatExplorerTime(isScrubbing ? scrubTime : currentTime)} / {formatExplorerTime(duration)}
          </span>
        </>
      )}
    </div>
  );
}
function LearningExplorerSection() {
  const [activeSubject, setActiveSubject] = useState<(typeof EXPLORER_SUBJECTS)[number]>("Todos");
  const [items, setItems] = useState<ExplorerCardItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [loadError, setLoadError] = useState("");
  const requestGenerationRef = useRef(0);

  useEffect(() => {
    let cancelled = false;
    const generation = ++requestGenerationRef.current;

    async function loadContents() {
      setLoading(true);
      setLoadingMore(false);
      setHasMore(false);
      setLoadError("");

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
        <div className="mt-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-3" aria-live="polite">
          {[0, 1, 2].map((item) => (
            <div key={item} className="aspect-video animate-pulse rounded-[24px] bg-[#080808]" />
          ))}
        </div>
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
          {items.map((item) => (
            <Link
              key={item.id}
              href={`/explorador/${item.id}`}
              className="group block min-w-0 overflow-hidden rounded-[24px] border border-[#dfe6df] bg-[#080808] shadow-[0_3px_12px_rgba(27,55,31,.04)] transition-[border-color,box-shadow] duration-300 hover:border-[#aebfaf] hover:shadow-[0_12px_28px_rgba(27,55,31,.16)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#39a965]/20"
            >
              <ExplorerCardThumbnail
                title={item.title}
                subject={item.subject}
                thumbnailUrl={item.thumbnailUrl}
                previewVideoUrl={item.previewVideoUrl}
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

