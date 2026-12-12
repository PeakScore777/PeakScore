"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { supabase } from "@/lib/supabase/browser";
import CreatorContentComments from "@/components/aprender/CreatorContentComments";
import CreatorContentActions from "@/components/aprender/CreatorContentActions";
import { motion, useReducedMotion } from "framer-motion";
import {
  BookOpen,
  ChevronRight,
  FileText,
  LoaderCircle,
  Maximize,
  MoreVertical,
  Pause,
  PictureInPicture2,
  Play,
  Settings2,
  Video,
  Volume2,
  X,
  VolumeX,
} from "lucide-react";

type AnimatedNumberProps = {
  value: number;
  className?: string;
};

function AnimatedNumber({ value, className = "" }: AnimatedNumberProps) {
  const reducedMotion = useReducedMotion();
  const safeValue = Number.isFinite(value) ? Math.max(0, Math.trunc(value)) : 0;
  const formatted = safeValue.toLocaleString("es-CO");
  const [frame, setFrame] = useState({ previous: formatted, current: formatted, revision: 0 });

  useEffect(() => {
    setFrame((current) => current.current === formatted
      ? current
      : { previous: current.current, current: formatted, revision: current.revision + 1 });
  }, [formatted]);

  if (reducedMotion) {
    return <span className={"tabular-nums " + className}>{frame.current}</span>;
  }

  const previousDigits = Array.from(frame.previous)
    .filter((character) => /\d/.test(character))
    .reverse()
    .map(Number);
  const characters = Array.from(frame.current);
  const previousByPosition = new Map<number, number>();
  let digitOrdinal = 0;

  for (let index = characters.length - 1; index >= 0; index -= 1) {
    if (!/\d/.test(characters[index])) continue;
    const nextDigit = Number(characters[index]);
    previousByPosition.set(index, previousDigits[digitOrdinal] ?? (nextDigit + 9) % 10);
    digitOrdinal += 1;
  }

  const previousTotal = Number(frame.previous.replace(/\D/g, "")) || 0;
  const direction: 1 | -1 = safeValue >= previousTotal ? 1 : -1;
  let currentDigitOrdinal = 0;

  return (
    <span
      className={"tabular-nums " + className}
      aria-label={frame.current}
      aria-live="polite"
      aria-atomic="true"
      style={{ fontVariantNumeric: "tabular-nums", lineHeight: "inherit" }}
    >
      {characters.map((character, index) => {
        if (!/\d/.test(character)) {
          return <span aria-hidden="true" key={"separator-" + index}>{character}</span>;
        }

        const ordinal = currentDigitOrdinal++;
        const from = previousByPosition.get(index) ?? (Number(character) + 9) % 10;
        const to = Number(character);
        if (from === to) {
          return <span aria-hidden="true" key={"static-" + index}>{character}</span>;
        }

        const distance = direction === 1 ? (to - from + 10) % 10 : (from - to + 10) % 10;
        const steps = distance === 0 ? 0 : 10 + distance;
        const reel = Array.from(
          { length: steps + 1 },
          (_, step) => (from + step * direction + 20) % 10,
        );

        return (
          <span
            aria-hidden="true"
            key={"reel-" + frame.revision + "-" + index}
            className="relative inline-block align-baseline overflow-hidden"
            style={{
              width: "0.62em",
              height: "1em",
              lineHeight: "1em",
              verticalAlign: "baseline",
              fontSize: "1em",
            }}
          >
            <motion.span
              initial={{ y: 0 }}
              animate={{ y: direction === 1 ? "-" + steps + "em" : steps + "em" }}
              transition={{
                duration: 0.62 + Math.min(distance, 5) * 0.035,
                delay: Math.min(0.14, ordinal * 0.026),
                ease: [0.12, 0.82, 0.16, 1],
              }}
              className="absolute left-0 top-0 flex flex-col"
              style={{ willChange: "transform", lineHeight: "1em" }}
            >
              {reel.map((digit, reelIndex) => (
                <span
                  key={reelIndex}
                  className="block shrink-0 text-center"
                  style={{
                    width: "0.62em",
                    height: "1em",
                    lineHeight: "1em",
                    fontSize: "1em",
                  }}
                >
                  {digit}
                </span>
              ))}
            </motion.span>
          </span>
        );
      })}
    </span>
  );
}

type Chapter = {
  id: string;
  title: string;
  sort_order: number;
  signedUrl: string | null;
};

type Recommendation = {
  id: string;
  title: string;
  creatorName: string;
  viewCount: number;
  likeCount: number;
  thumbnailUrl: string | null;
  hasVideo: boolean;
};

type ChispaRecommendation = {
  id: string;
  title: string;
  creatorName: string;
  viewCount: number;
  publishedAt: string | null;
  thumbnailUrl: string | null;
};

function formatVideoDuration(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return "";
  const total = Math.floor(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const remainder = total % 60;
  return hours > 0
    ? hours + ":" + String(minutes).padStart(2, "0") + ":" + String(remainder).padStart(2, "0")
    : minutes + ":" + String(remainder).padStart(2, "0");
}


const SPIRAL_DOTS = [
  { top: 2, left: 22, size: 4, opacity: 0.28 },
  { top: 6, left: 32, size: 5, opacity: 0.4 },
  { top: 15, left: 38, size: 6, opacity: 0.55 },
  { top: 27, left: 36, size: 7, opacity: 0.7 },
  { top: 36, left: 27, size: 9, opacity: 0.88 },
  { top: 37, left: 15, size: 10, opacity: 1 },
  { top: 28, left: 5, size: 8, opacity: 0.78 },
  { top: 16, left: 2, size: 6, opacity: 0.54 },
] as const;

function SpiralLoader({ label }: { label: string }) {
  return (
    <span role="status" aria-label={label} className="inline-flex items-center justify-center">
      <span aria-hidden="true" className="relative size-12 animate-spin" style={{ animationDuration: "900ms" }}>
        {SPIRAL_DOTS.map((dot, index) => (
          <span
            key={index}
            className="absolute rounded-full bg-white"
            style={{
              top: dot.top,
              left: dot.left,
              width: dot.size,
              height: dot.size,
              opacity: dot.opacity,
            }}
          />
        ))}
      </span>
      <span className="sr-only">{label}</span>
    </span>
  );
}

type CreatorVideoPlayerProps = {
  src: string;
  posterUrl: string | null;
  autoPlay: boolean;
  videoRef: RefObject<HTMLVideoElement | null>;
  onPlay: () => void;
  onPlaybackProgress: (positionSeconds: number, durationSeconds: number) => void;
  onEnded: (positionSeconds: number, durationSeconds: number) => void;
};

function CreatorVideoPlayer({
  src,
  posterUrl,
  autoPlay,
  videoRef,
  onPlay,
  onPlaybackProgress,
  onEnded,
}: CreatorVideoPlayerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const seekTrackRef = useRef<HTMLDivElement>(null);
  const scrubTargetRef = useRef(0);
  const draggingRef = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(true);
  const hasStartedPlaybackRef = useRef(false);
  const autoPlayAttemptedRef = useRef(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [menuOpen, setMenuOpen] = useState(false);
  const [speedMenuOpen, setSpeedMenuOpen] = useState(false);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [scrubTime, setScrubTime] = useState(0);
  const [scrubRatio, setScrubRatio] = useState(0);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.playbackRate = speed;
  }, [speed, videoRef]);

  useEffect(() => {
    autoPlayAttemptedRef.current = false;
    hasStartedPlaybackRef.current = false;
    setPlaying(false);
    setIsBuffering(true);
  }, [src]);

  const playbackProgressCallbackRef = useRef(onPlaybackProgress);

  useEffect(() => {
    playbackProgressCallbackRef.current = onPlaybackProgress;
  }, [onPlaybackProgress]);

  // Some browsers emit timeupdate irregularly, especially with background tabs.
  // Use a steady playback heartbeat as a second source of progress updates.
  useEffect(() => {
    if (!playing) return;
    const heartbeat = window.setInterval(() => {
      const video = videoRef.current;
      if (!video || video.paused || video.seeking || !Number.isFinite(video.duration)) return;
      playbackProgressCallbackRef.current(video.currentTime, video.duration);
    }, 8000);
    return () => window.clearInterval(heartbeat);
  }, [playing, src, videoRef]);

  function updateScrubPosition(clientX: number) {
    const track = seekTrackRef.current;
    if (!track || duration <= 0) return;
    const rect = track.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const target = ratio * duration;
    scrubTargetRef.current = target;
    setScrubRatio(ratio);
    setScrubTime(target);
    setIsScrubbing(true);
  }

  function startScrub(event: React.PointerEvent<HTMLDivElement>) {
    if (!duration) return;
    event.preventDefault();
    event.stopPropagation();
    draggingRef.current = true;
    event.currentTarget.setPointerCapture(event.pointerId);
    updateScrubPosition(event.clientX);
  }

  function finishScrub(event: React.PointerEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();
    if (!draggingRef.current) return;
    draggingRef.current = false;
    const video = videoRef.current;
    if (video && duration > 0) {
      const target = Math.max(0, Math.min(duration, scrubTargetRef.current));
      try {
        video.currentTime = target;
        setCurrentTime(target);
      } catch {
        // Preserve playback if the browser cannot seek to this frame yet.
      }
    }
    setIsScrubbing(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  function handleSeekKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (!duration) return;
    let next = currentTime;
    if (event.key === "ArrowLeft") next -= 5;
    else if (event.key === "ArrowRight") next += 5;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = duration;
    else return;
    event.preventDefault();
    event.stopPropagation();
    const target = Math.max(0, Math.min(duration, next));
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = target;
    setCurrentTime(target);
  }

  const progress = duration > 0 ? Math.max(0, Math.min(100, (currentTime / duration) * 100)) : 0;
  const previewLeft = Math.max(12, Math.min(88, scrubRatio * 100));

  function togglePlayback() {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      void video.play().catch(() => setPlaying(false));
    } else {
      video.pause();
    }
  }

  function skip(seconds: number) {
    const video = videoRef.current;
    if (!video || !Number.isFinite(video.duration)) return;
    video.currentTime = Math.max(0, Math.min(video.duration, video.currentTime + seconds));
    setCurrentTime(video.currentTime);
  }

  function changeVolume(nextVolume: number) {
    const video = videoRef.current;
    const safeVolume = Math.max(0, Math.min(1, nextVolume));
    setVolume(safeVolume);
    setMuted(safeVolume === 0);
    if (video) {
      video.volume = safeVolume;
      video.muted = safeVolume === 0;
    }
  }

  function toggleMute() {
    const video = videoRef.current;
    if (!video) return;
    const nextMuted = !video.muted;
    video.muted = nextMuted;
    setMuted(nextMuted);
    if (!nextMuted && video.volume === 0) {
      video.volume = 1;
      setVolume(1);
    }
  }

  function toggleFullscreen() {
    const container = containerRef.current;
    if (!container) return;
    if (document.fullscreenElement === container) {
      void document.exitFullscreen().catch(() => undefined);
    } else {
      void container.requestFullscreen().catch(() => undefined);
    }
  }

  async function openPictureInPicture() {
    const video = videoRef.current;
    if (!video || !("pictureInPictureEnabled" in document) || !document.pictureInPictureEnabled) return;
    try {
      if (document.pictureInPictureElement) await document.exitPictureInPicture();
      else await video.requestPictureInPicture();
      setMenuOpen(false);
    } catch {
      // Picture-in-picture is optional and may be unavailable in some browsers.
    }
  }

  return (
    <div
      ref={containerRef}
      className="group/player relative aspect-video w-full overflow-hidden bg-black"
      onContextMenu={(event) => event.preventDefault()}
    >
      <video
        ref={videoRef}
        src={src}
        poster={posterUrl ?? undefined}
        playsInline
        preload={autoPlay ? "auto" : "none"}
        autoPlay={autoPlay}
        onLoadedMetadata={(event) => setDuration(Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0)}
        onDurationChange={(event) => setDuration(Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0)}
        onCanPlay={(event) => {
          const video = event.currentTarget;
          if (!autoPlay) {
            setIsBuffering(false);
            return;
          }
          if (autoPlayAttemptedRef.current) return;
          autoPlayAttemptedRef.current = true;
          void video.play().catch(async () => {
            // Browser autoplay policies may reject playback with sound. Retry muted
            // so opening the video still starts the lesson without a second click.
            try {
              video.muted = true;
              setMuted(true);
              await video.play();
            } catch {
              setPlaying(false);
              setIsBuffering(false);
            }
          });
        }}
        onWaiting={() => {
          if (!hasStartedPlaybackRef.current) setIsBuffering(true);
        }}
        onStalled={() => {
          if (!hasStartedPlaybackRef.current) setIsBuffering(true);
        }}
        onPlaying={() => {
          hasStartedPlaybackRef.current = true;
          setPlaying(true);
          setIsBuffering(false);
        }}
        onError={() => setIsBuffering(false)}
        onTimeUpdate={(event) => {
          const video = event.currentTarget;
          setCurrentTime(video.currentTime);
          if (!video.paused && !video.seeking) onPlaybackProgress(video.currentTime, video.duration);
        }}
        onPlay={() => { setPlaying(true); onPlay(); }}
        onPause={() => {
          setPlaying(false);
          setIsBuffering(false);
        }}
        onEnded={(event) => {
          setPlaying(false);
          onEnded(event.currentTarget.currentTime, event.currentTarget.duration);
        }}
        onClick={togglePlayback}
        className="absolute inset-0 h-full w-full bg-black object-contain"
        aria-label="Reproductor de vídeo"
      />

      {isBuffering && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-black/15">
          <SpiralLoader label="Cargando vídeo..." />
        </div>
      )}

      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/90 via-black/45 to-transparent px-3 pb-3 pt-10 sm:px-4 sm:pb-4">
        <div className="pointer-events-auto relative mb-1 h-6">
          {isScrubbing && duration > 0 && (
            <span
              className="pointer-events-none absolute bottom-5 z-30 -translate-x-1/2 rounded-lg bg-[#080808]/95 px-2.5 py-1.5 text-[11px] font-semibold tabular-nums text-white shadow-lg"
              style={{ left: previewLeft + "%" }}
            >
              {formatVideoDuration(scrubTime)}
            </span>
          )}
          <div
            ref={seekTrackRef}
            role="slider"
            tabIndex={0}
            aria-label="Buscar en el vídeo"
            aria-valuemin={0}
            aria-valuemax={Math.floor(duration)}
            aria-valuenow={Math.floor(isScrubbing ? scrubTime : currentTime)}
            aria-valuetext={formatVideoDuration(isScrubbing ? scrubTime : currentTime) + " de " + formatVideoDuration(duration)}
            onPointerEnter={(event) => updateScrubPosition(event.clientX)}
            onPointerMove={(event) => updateScrubPosition(event.clientX)}
            onPointerLeave={() => {
              if (!draggingRef.current) setIsScrubbing(false);
            }}
            onPointerDown={startScrub}
            onPointerUp={finishScrub}
            onPointerCancel={() => {
              draggingRef.current = false;
              setIsScrubbing(false);
            }}
            onKeyDown={handleSeekKeyDown}
            className="absolute inset-x-0 inset-y-0 z-20 flex h-full cursor-pointer touch-none items-center outline-none"
          >
            <div className="relative h-[3px] w-full overflow-visible rounded-full bg-white/45 transition-[height] duration-100 group-hover/player:h-[5px]">
              <div className="absolute inset-y-0 left-0 rounded-full bg-[#2788ff]" style={{ width: progress + "%" }} />
              {isScrubbing && (
                <div className="absolute inset-y-[-1px] left-0 rounded-full bg-[#2788ff]/55" style={{ width: scrubRatio * 100 + "%" }} />
              )}
              <div className="absolute -top-[3px] h-[9px] w-[9px] -translate-x-1/2 rounded-full bg-[#2788ff] shadow-[0_0_0_2px_rgba(0,0,0,.25)]" style={{ left: (isScrubbing ? scrubRatio * 100 : progress) + "%" }} />
            </div>
          </div>
        </div>
        <div className="pointer-events-auto flex items-center justify-between gap-2 text-white">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <button type="button" onClick={togglePlayback} aria-label={playing ? "Pausar" : "Reproducir"}
              className="flex size-8 shrink-0 items-center justify-center rounded-full text-white transition-colors hover:bg-white/15">
              {playing ? <Pause className="size-5 fill-white" /> : <Play className="size-5 fill-white" />}
            </button>
            <span className="whitespace-nowrap text-[11px] font-medium tabular-nums sm:text-xs">
              {formatVideoDuration(currentTime)} / {formatVideoDuration(duration)}
            </span>
            <button type="button" onClick={() => skip(-10)} aria-label="Retroceder 10 segundos"
              className="relative flex size-8 shrink-0 items-center justify-center rounded-full text-white transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70">
              <svg viewBox="0 0 32 32" aria-hidden="true" className="h-[27px] w-[27px]" fill="none">
                <g transform="translate(32 0) scale(-1 1)">
                  <path d="M17 6 A11 11 0 1 0 27 17" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
                  <path d="M17 1.5 L29 6 L18 11.5 Z" fill="currentColor" />
                </g>
                <text x="16" y="17" fill="currentColor" fontSize="10.5" fontWeight="800" fontFamily="Arial, sans-serif" textAnchor="middle" dominantBaseline="central">10</text>
              </svg>
            </button>
            <button type="button" onClick={() => skip(10)} aria-label="Adelantar 10 segundos"
              className="relative flex size-8 shrink-0 items-center justify-center rounded-full text-white transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70">
              <svg viewBox="0 0 32 32" aria-hidden="true" className="h-[27px] w-[27px]" fill="none">
                <path d="M17 6 A11 11 0 1 0 27 17" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
                <path d="M17 1.5 L29 6 L18 11.5 Z" fill="currentColor" />
                <text x="16" y="17" fill="currentColor" fontSize="10.5" fontWeight="800" fontFamily="Arial, sans-serif" textAnchor="middle" dominantBaseline="central">10</text>
              </svg>
            </button>
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <button type="button" onClick={toggleMute} aria-label={muted ? "Activar sonido" : "Silenciar"}
              className="flex size-8 items-center justify-center rounded-full text-white transition-colors hover:bg-white/15">
              {muted || volume === 0 ? <VolumeX className="size-[18px]" /> : <Volume2 className="size-[18px]" />}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={muted ? 0 : volume}
              onChange={(event) => changeVolume(Number(event.target.value))}
              aria-label="Volumen"
              className="hidden h-1 w-16 cursor-pointer accent-white sm:block"
            />
            <div className="relative">
              <button type="button" onClick={() => { setMenuOpen((open) => !open); setSpeedMenuOpen(false); }}
                aria-label="Más opciones del vídeo" aria-expanded={menuOpen}
                className="flex size-8 items-center justify-center rounded-full text-white transition-colors hover:bg-white/15">
                <MoreVertical className="size-[18px]" />
              </button>
              {menuOpen && (
                <>
                  <button type="button" aria-label="Cerrar opciones" onClick={() => setMenuOpen(false)}
                    className="fixed inset-0 z-20 cursor-default" />
                  <div className="absolute bottom-11 right-0 z-30 w-56 overflow-hidden rounded-xl border border-white/10 bg-[#111111]/75 p-1.5 text-white shadow-[0_14px_40px_rgba(0,0,0,.42)] backdrop-blur-2xl">
                    {speedMenuOpen ? (
                      <>
                        <button type="button" onClick={() => setSpeedMenuOpen(false)}
                          className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-xs font-semibold text-white/75 transition-colors hover:bg-white/10">
                          <Settings2 className="size-4" /> Velocidad de reproducción
                        </button>
                        {[0.5, 0.75, 1, 1.25, 1.5, 1.75, 2].map((value) => (
                          <button key={value} type="button" onClick={() => { setSpeed(value); setSpeedMenuOpen(false); setMenuOpen(false); }}
                            className={"flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs transition-colors hover:bg-white/10 " + (speed === value ? "font-bold text-white" : "text-white/75")}>
                            <span>{value === 1 ? "Normal" : value + "×"}</span>
                            {speed === value && <span aria-hidden="true" className="text-[#7db8ff]">✓</span>}
                          </button>
                        ))}
                      </>
                    ) : (
                      <>
                        <button type="button" onClick={() => setSpeedMenuOpen(true)}
                          className="flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-xs font-medium text-white/90 transition-colors hover:bg-white/10">
                          <span className="flex items-center gap-2"><Settings2 className="size-4 text-white/70" /> Velocidad</span>
                          <span className="text-white/55">{speed === 1 ? "Normal" : speed + "×"}</span>
                        </button>
                        <button type="button" onClick={() => void openPictureInPicture()}
                          className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-xs font-medium text-white/90 transition-colors hover:bg-white/10">
                          <PictureInPicture2 className="size-4 text-white/70" /> Pantalla en pantalla
                        </button>
                      </>
                    )}
                  </div>
                </>
              )}
            </div>
            <button type="button" onClick={toggleFullscreen} aria-label="Pantalla completa"
              className="flex size-8 items-center justify-center rounded-full text-white transition-colors hover:bg-white/15">
              <Maximize className="size-[18px]" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

type ClassRating = {
  label: string;
  emoji: string;
};

const CLASS_RATINGS: ClassRating[] = [
  { label: "Muy mala", emoji: "😣" },
  { label: "Mala", emoji: "😕" },
  { label: "Normal", emoji: "😐" },
  { label: "Buena", emoji: "🙂" },
  { label: "Excelente", emoji: "😍" },
];

function CreatorClassReviewDialog({
  onClose,
  onSubmit,
}: {
  onClose: () => void;
  onSubmit: (rating: number, suggestion: string) => Promise<void>;
}) {
  const [selectedRating, setSelectedRating] = useState<number | null>(null);
  const [suggestions, setSuggestions] = useState("");
  const [animationKey, setAnimationKey] = useState(0);
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [showRequiredBorder, setShowRequiredBorder] = useState(false);
  const [shakeKey, setShakeKey] = useState(0);
  const suggestionsRef = useRef<HTMLTextAreaElement>(null);

  const hasRequiredFields = selectedRating !== null && suggestions.trim().length > 0;

  useEffect(() => {
    const textarea = suggestionsRef.current;
    if (!textarea) return;
    textarea.style.height = "auto";
    textarea.style.height = Math.max(76, textarea.scrollHeight) + "px";
  }, [suggestions]);

  useEffect(() => {
    if (hasRequiredFields) setShowRequiredBorder(false);
  }, [hasRequiredFields]);

  function chooseRating(index: number) {
    setSelectedRating(index);
    setAnimationKey((current) => current + 1);
    setSubmitError("");
  }

  async function submit() {
    if (saving) return;
    if (!hasRequiredFields) {
      setShowRequiredBorder(true);
      setSubmitError("");
      return;
    }

    setSaving(true);
    setSubmitError("");
    try {
      await onSubmit(selectedRating! + 1, suggestions.trim());
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : "No se pudo guardar tu valoración. Inténtalo de nuevo.");
      setSaving(false);
    }
  }

  function requestClose() {
    if (saving) return;
    if (!hasRequiredFields) {
      setShowRequiredBorder(true);
      setShakeKey((current) => current + 1);
      return;
    }
    // The X also saves the review when both required fields are complete.
    void submit();
  }

  return (
    <div
      className="fixed inset-0 z-[12000] flex items-center justify-center bg-black/55 p-4 backdrop-blur-[3px]"
      role="presentation"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) requestClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="creator-class-review-title"
        aria-busy={saving}
        key={shakeKey}
        className={[
          "creator-class-review-dialog w-full max-w-[470px] rounded-[24px] border-2 bg-white px-5 py-6 text-[#171717] shadow-[0_24px_90px_rgba(0,0,0,.32)] transition-[border-color] duration-150 sm:px-7 sm:py-7",
          showRequiredBorder ? "border-[#e5484d] creator-class-review-dialog-shake" : "border-transparent",
        ].join(" ")}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 id="creator-class-review-title" className="text-[21px] font-black tracking-[-.035em] sm:text-[24px]">
              ¿Qué te ha parecido la clase?
            </h2>
            <p className="mt-1 text-[13px] text-[#777]">Tu opinión puede ayudar a mejorar las próximas clases.</p>
          </div>
          <button
            type="button"
            onClick={requestClose}
            aria-label="Cerrar valoración"
            disabled={saving}
            className="flex size-8 shrink-0 items-center justify-center rounded-full text-[#777] transition hover:bg-[#f1f1f1] hover:text-black disabled:opacity-40"
          >
            <X className="size-[18px]" />
          </button>
        </div>

        <div
          className={[
            "mt-6 rounded-xl border-2 px-1 py-1 transition-colors duration-150",
            showRequiredBorder && selectedRating === null ? "border-[#e5484d]" : "border-transparent",
          ].join(" ")}
        >
          <div className="grid grid-cols-5 gap-1 sm:gap-2" role="group" aria-label="Selecciona tu valoración">
          {CLASS_RATINGS.map((rating, index) => {
            const selected = selectedRating === index;
            return (
              <button
                key={rating.label}
                type="button"
                aria-pressed={selected}
                aria-label={rating.label}
                disabled={saving}
                onClick={() => chooseRating(index)}
                className="group flex min-w-0 flex-col items-center gap-2 rounded-xl px-1 py-2 transition-colors hover:bg-[#f7f4fb] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9b59d0] disabled:opacity-60"
              >
                <span
                  className={[
                    "creator-review-face inline-flex size-12 items-center justify-center text-[34px] leading-none transition-all duration-200 sm:size-[54px] sm:text-[39px]",
                    selected ? "creator-review-face-selected" : "creator-review-face-muted",
                    selected ? "creator-review-face-pop" : "",
                  ].join(" ")}
                  key={selected ? "selected-" + index + "-" + animationKey : "idle-" + index}
                >
                  {rating.emoji}
                </span>
                <span className={"text-center text-[10px] font-bold leading-tight sm:text-[11px] " + (selected ? "text-[#6d269b]" : "text-[#888]")}>
                  {rating.label}
                </span>
              </button>
            );
          })}
          </div>
        </div>

        <div className="mt-6">
          <label htmlFor="creator-class-review-suggestions" className="text-[15px] font-extrabold">
            ¿Qué sugerencias tienes?
          </label>
          <textarea
            ref={suggestionsRef}
            id="creator-class-review-suggestions"
            value={suggestions}
            onChange={(event) => setSuggestions(event.target.value.slice(0, 250))}
            placeholder="Escribe aquí tus ideas para el profesor..."
            rows={1}
            maxLength={250}
            disabled={saving}
            className={[
              "creator-class-review-suggestions mt-2 block min-h-[76px] w-full resize-none overflow-hidden rounded-xl border bg-white px-3.5 py-3 text-[13px] leading-5 text-[#171717] outline-none transition-[height,border-color,box-shadow] duration-150 placeholder:text-[#a0a0a0] focus:ring-2 focus:ring-[#9b59d0]/15 disabled:opacity-70",
              showRequiredBorder && suggestions.trim().length === 0
                ? "border-[#e5484d] focus:border-[#e5484d]"
                : "border-[#dedede] focus:border-[#9b59d0]",
            ].join(" ")}
          />
        </div>

        {submitError && (
          <p role="alert" className="mt-3 text-[12px] font-semibold text-[#bd3333]">{submitError}</p>
        )}

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={() => void submit()}
            disabled={!hasRequiredFields || saving}
            className="inline-flex h-10 min-w-[150px] items-center justify-center gap-2 rounded-full bg-[#171717] px-5 text-[13px] font-extrabold text-white transition hover:bg-[#353535] active:scale-[.97] disabled:cursor-not-allowed disabled:opacity-40"
          >
            {saving ? <LoaderCircle className="size-4 animate-spin" /> : "Enviar valoración"}
          </button>
        </div>
      </section>
    </div>
  );
}

type PublishedCreatorContentProps = {
  content: {
    id: string;
    creatorId: string;
    viewerId: string;
    commentCount: number;
    title: string;
    description: string;
    subject: string;
    content_type: "course" | "material";
    creator_name: string | null;
    creatorAvatarUrl: string;
    creatorRatingAvg: number;
    creatorRatingCount: number;
    creatorIsVerified: boolean;
    viewCount: number;
    publishedAt: string | null;
    likeCount: number;
    dislikeCount: number;
    followerCount: number;
    viewerReaction: "like" | "dislike" | null;
    isFollowing: boolean;
    isOwnContent: boolean;
    course_name: string | null;
    material_type: string | null;
    material_topic: string | null;
    access_type: "free" | "premium";
    visibility: "private" | "unlisted" | "public";
    publication_status: "private" | "scheduled" | "published" | "pending_review";
  };
  chapters: Chapter[];
  materialUrl: string | null;
  thumbnailUrl: string | null;
  materialFilename: string | null;
  recommendations: Recommendation[];
  chispasRecommendations: ChispaRecommendation[];
  initialAutoPlay: boolean;
  autoplayQueue: string[];
};

function relativePublicationDate(value: string | null) {
  if (!value) return "fecha no disponible";
  const timestamp = new Date(value).getTime();
  if (!Number.isFinite(timestamp)) return "fecha no disponible";
  const seconds = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (seconds < 60) return "hace unos segundos";
  if (seconds < 3600) return "hace " + Math.floor(seconds / 60) + " min";
  if (seconds < 86400) return "hace " + Math.floor(seconds / 3600) + " h";
  const days = Math.floor(seconds / 86400);
  if (days < 30) return "hace " + days + (days === 1 ? " día" : " días");
  const months = Math.floor(days / 30);
  if (months < 12) return "hace " + months + (months === 1 ? " mes" : " meses");
  const years = Math.floor(months / 12);
  return "hace " + years + (years === 1 ? " año" : " años");
}

export default function PublishedCreatorContent({
  content,
  chapters,
  materialUrl,
  thumbnailUrl,
  materialFilename,
  recommendations,
  chispasRecommendations,
  initialAutoPlay,
  autoplayQueue,
}: PublishedCreatorContentProps) {
  const router = useRouter();
  const playable = chapters.filter((chapter) => Boolean(chapter.signedUrl));
  const [activeChapterId, setActiveChapterId] = useState(playable[0]?.id ?? "");
  const [descriptionExpanded, setDescriptionExpanded] = useState(false);
  const [viewCount, setViewCount] = useState(content.viewCount);
  const [creatorRatingSummary, setCreatorRatingSummary] = useState({
    average: content.creatorRatingAvg,
    count: content.creatorRatingCount,
    isVerified: content.creatorIsVerified,
  });
  const [shouldAutoplayChapter, setShouldAutoplayChapter] = useState(initialAutoPlay);
  const [classReviewOpen, setClassReviewOpen] = useState(false);
  const [classReviewSessionId, setClassReviewSessionId] = useState<string | null>(null);
  const ratingAlreadySubmittedRef = useRef(false);
  const playerContainerRef = useRef<HTMLDivElement>(null);
  const chispasCarouselRef = useRef<HTMLDivElement>(null);
  const [chispasCanGoBack, setChispasCanGoBack] = useState(false);
  const [chispasCanGoForward, setChispasCanGoForward] = useState(false);

  const updateChispasArrows = useCallback(() => {
    const viewport = chispasCarouselRef.current;
    if (!viewport) return;
    setChispasCanGoBack(viewport.scrollLeft > 3);
    setChispasCanGoForward(
      viewport.scrollLeft + viewport.clientWidth < viewport.scrollWidth - 3,
    );
  }, []);

  const moveChispas = (direction: -1 | 1) => {
    const viewport = chispasCarouselRef.current;
    if (!viewport) return;
    viewport.scrollBy({
      left: direction * viewport.clientWidth,
      behavior: "smooth",
    });
  };
  const ratingSessionIdRef = useRef<string | null>(null);
  const ratingSessionAttemptedRef = useRef(false);
  const ratingSessionStartPromiseRef = useRef<Promise<string | null> | null>(null);
  const ratingHeartbeatPromiseRef = useRef<Promise<void> | null>(null);
  const lastRatingHeartbeatAtRef = useRef(0);
  const playerVideoRef = useRef<HTMLVideoElement>(null);
  const viewSessionIdRef = useRef<string | null>(null);
  const viewSessionAttemptedRef = useRef(false);
  const viewSessionStartPromiseRef = useRef<Promise<string | null> | null>(null);
  const viewHeartbeatInFlightRef = useRef(false);
  const lastViewHeartbeatAtRef = useRef(0);
  const viewCountedRef = useRef(false);
  const chapterAdvanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeChapter = playable.find((chapter) => chapter.id === activeChapterId) ?? playable[0];
  const canInteract = content.publication_status === "published"
    && content.access_type === "free"
    && content.visibility !== "private";

  useEffect(() => {
    return () => {
      if (chapterAdvanceTimerRef.current) clearTimeout(chapterAdvanceTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const viewport = chispasCarouselRef.current;
    if (!viewport) return;
    const frame = window.requestAnimationFrame(updateChispasArrows);
    const observer = typeof ResizeObserver !== "undefined"
      ? new ResizeObserver(updateChispasArrows)
      : null;
    observer?.observe(viewport);
    return () => {
      window.cancelAnimationFrame(frame);
      observer?.disconnect();
    };
  }, [chispasRecommendations.length, updateChispasArrows]);

  async function ensureClassRatingSession(): Promise<string | null> {
    if (
      content.content_type !== "course"
      || content.isOwnContent
      || content.publication_status !== "published"
      || content.access_type !== "free"
      || content.visibility === "private"
      || ratingAlreadySubmittedRef.current
    ) {
      return ratingSessionIdRef.current;
    }

    if (ratingSessionIdRef.current) return ratingSessionIdRef.current;
    if (ratingSessionStartPromiseRef.current) return ratingSessionStartPromiseRef.current;
    if (ratingSessionAttemptedRef.current) return null;

    ratingSessionAttemptedRef.current = true;
    const request = (async () => {
      const { data, error } = await supabase.rpc("start_creator_content_rating_session", {
        p_content_id: content.id,
      });
      if (error) {
        console.warn("[CreatorClassRating] Could not start a rating session.", error);
        ratingSessionAttemptedRef.current = false;
        return null;
      }
      const result = data && typeof data === "object"
        ? data as { session_id?: string; already_rated?: boolean }
        : {};
      if (typeof result.session_id === "string" && result.session_id) {
        ratingSessionIdRef.current = result.session_id;
        lastRatingHeartbeatAtRef.current = 0;
        return result.session_id;
      }
      if (result.already_rated) {
        ratingAlreadySubmittedRef.current = true;
      }
      // No retry is needed for a video the student has already rated.
      return null;
    })();

    ratingSessionStartPromiseRef.current = request;
    try {
      return await request;
    } finally {
      ratingSessionStartPromiseRef.current = null;
    }
  }

  async function recordClassRatingProgress(
    chapterId: string,
    positionSeconds: number,
    durationSeconds: number,
    isEnded = false,
  ): Promise<string | null> {
    if (
      content.content_type !== "course"
      || content.isOwnContent
      || !Number.isFinite(positionSeconds)
      || !Number.isFinite(durationSeconds)
      || durationSeconds <= 0
    ) {
      return null;
    }

    const video = playerVideoRef.current;
    if (!isEnded && (!video || video.paused || video.seeking)) {
      return ratingSessionIdRef.current;
    }

    const sessionId = await ensureClassRatingSession();
    if (!sessionId) return null;

    // Do not send concurrent heartbeats for the same player session. The final
    // ended heartbeat waits for the previous progress update before submitting.
    if (ratingHeartbeatPromiseRef.current) {
      if (!isEnded) return sessionId;
      await ratingHeartbeatPromiseRef.current;
    }

    const heartbeatAt = Date.now();
    if (!isEnded && heartbeatAt - lastRatingHeartbeatAtRef.current < 8000) {
      return sessionId;
    }

    lastRatingHeartbeatAtRef.current = heartbeatAt;
    const heartbeatRequest = (async () => {
      const { error } = await supabase.rpc("heartbeat_creator_content_rating_session", {
        p_session_id: sessionId,
        p_chapter_id: chapterId,
        p_position_seconds: Math.max(0, Math.min(21600, positionSeconds)),
        p_duration_seconds: Math.max(0.1, Math.min(21600, durationSeconds)),
        p_is_ended: isEnded,
      });
      if (error) {
        console.warn("[CreatorClassRating] Playback heartbeat was rejected.", error);
      }
    })();

    ratingHeartbeatPromiseRef.current = heartbeatRequest;
    try {
      await heartbeatRequest;
    } catch (error) {
      console.warn("[CreatorClassRating] Playback heartbeat request failed.", error);
    } finally {
      if (ratingHeartbeatPromiseRef.current === heartbeatRequest) {
        ratingHeartbeatPromiseRef.current = null;
      }
    }
    return sessionId;
  }

  function continueToNextVideo() {
    const playableRecommendations = recommendations.filter((item) => item.hasVideo);
    const nextVideoId = initialAutoPlay ? autoplayQueue[0] : playableRecommendations[0]?.id;
    if (!nextVideoId) return;

    const remainingQueue = initialAutoPlay
      ? autoplayQueue.slice(1)
      : playableRecommendations.slice(1).map((item) => item.id);
    const query = new URLSearchParams({
      autoplay: "1",
      queue: remainingQueue.join(","),
    });
    router.push("/explorador/" + encodeURIComponent(nextVideoId) + "?" + query.toString());
  }

  function closeClassReview() {
    setClassReviewOpen(false);
    setClassReviewSessionId(null);
    if (chapterAdvanceTimerRef.current) clearTimeout(chapterAdvanceTimerRef.current);
    chapterAdvanceTimerRef.current = setTimeout(() => {
      chapterAdvanceTimerRef.current = null;
      continueToNextVideo();
    }, 5000);
  }

  async function submitClassRating(rating: number, suggestion: string) {
    const sessionId = classReviewSessionId ?? ratingSessionIdRef.current;
    if (!sessionId) throw new Error("No encontramos una reproducción completada para esta valoración.");

    const { data, error } = await supabase.rpc("submit_creator_content_rating", {
      p_session_id: sessionId,
      p_rating: rating,
      p_suggestion: suggestion,
    });
    if (error) {
      if (error.code === "23505") throw new Error("Ya calificaste este video.");
      throw new Error("No se pudo guardar la reseña. Inténtalo nuevamente.");
    }
    const result = data && typeof data === "object"
      ? data as {
          saved?: boolean;
          already_rated?: boolean;
          creator_rating_avg?: number | string;
          creator_rating_count?: number;
          creator_is_verified?: boolean;
        }
      : {};
    if (!result.saved && !result.already_rated) {
      throw new Error("La reseña no pudo confirmarse.");
    }
    if (result.saved) {
      setCreatorRatingSummary((current) => ({
        average: Number(result.creator_rating_avg ?? current.average),
        count: Number(result.creator_rating_count ?? current.count),
        isVerified: Boolean(result.creator_is_verified ?? current.isVerified),
      }));
    }

    ratingSessionIdRef.current = null;
    ratingSessionAttemptedRef.current = true;
    ratingAlreadySubmittedRef.current = true;
    closeClassReview();
  }

  async function ensurePlaybackViewSession(): Promise<string | null> {
    if (!canInteract || viewCountedRef.current || viewSessionIdRef.current) {
      return viewSessionIdRef.current;
    }

    if (viewSessionStartPromiseRef.current) {
      return viewSessionStartPromiseRef.current;
    }

    if (viewSessionAttemptedRef.current) return null;
    viewSessionAttemptedRef.current = true;

    const request = (async () => {
      const { data, error } = await supabase.rpc("start_creator_content_view_session", {
        p_content_id: content.id,
      });

      if (error) {
        // Allow a later Play event to retry a transient network/database failure.
        viewSessionAttemptedRef.current = false;
        return null;
      }

      if (typeof data === "string" && data.length > 0) {
        viewSessionIdRef.current = data;
        // Start the client throttle from the server-created session, not from page load.
        lastViewHeartbeatAtRef.current = Date.now();
        return data;
      }

      // Null is intentional for the owner, a view already counted today,
      // or content that is not eligible for public view counting.
      return null;
    })();

    viewSessionStartPromiseRef.current = request;
    try {
      return await request;
    } finally {
      viewSessionStartPromiseRef.current = null;
    }
  }

  async function recordPlaybackProgress(
    positionSeconds: number,
    durationSeconds: number,
    chapterId: string,
  ) {
    void recordClassRatingProgress(chapterId, positionSeconds, durationSeconds);
    const video = playerVideoRef.current;
    if (
      !canInteract
      || !video
      || video.paused
      || video.seeking
      || viewCountedRef.current
      || !Number.isFinite(positionSeconds)
      || viewHeartbeatInFlightRef.current
      || Date.now() - lastViewHeartbeatAtRef.current < 9000
    ) {
      return;
    }

    const sessionId = await ensurePlaybackViewSession();
    if (!sessionId) return;

    const currentVideo = playerVideoRef.current;
    if (
      !currentVideo
      || currentVideo.paused
      || currentVideo.seeking
      || viewHeartbeatInFlightRef.current
      || Date.now() - lastViewHeartbeatAtRef.current < 9000
    ) {
      return;
    }

    lastViewHeartbeatAtRef.current = Date.now();
    viewHeartbeatInFlightRef.current = true;

    try {
      const { data, error } = await supabase.rpc("heartbeat_creator_content_view_session", {
        p_session_id: sessionId,
        p_position_seconds: Math.max(0, Math.min(86400, positionSeconds)),
      });

      if (error) {
        if (error.code === "42501" || error.message?.includes("playback_session_not_found")) {
          viewSessionIdRef.current = null;
          viewSessionAttemptedRef.current = false;
          lastViewHeartbeatAtRef.current = 0;
        }
        return;
      }

      const result = data && typeof data === "object"
        ? data as {
            counted_now?: boolean;
            already_counted?: boolean;
            daily_limit_reached?: boolean;
            expired?: boolean;
            view_count?: number;
          }
        : {};

      if (result.expired) {
        viewSessionIdRef.current = null;
        viewSessionAttemptedRef.current = false;
        lastViewHeartbeatAtRef.current = 0;
        return;
      }

      if (result.counted_now || result.already_counted || result.daily_limit_reached) {
        viewCountedRef.current = true;
      }
      if (typeof result.view_count === "number" && Number.isFinite(result.view_count)) {
        setViewCount(result.view_count);
      }
    } finally {
      viewHeartbeatInFlightRef.current = false;
    }
  }

  return (
    <main className="min-h-[calc(100dvh-76px)] bg-white px-3 py-5 text-[#111111] sm:px-6 sm:py-7">
      <div className="mx-auto max-w-[1600px]">
        <Link
          href="/aprender#learning-explorer-title"
          prefetch
          className="mb-3 inline-flex items-center gap-2 text-lg font-semibold leading-none text-[#606060] transition-colors hover:text-black"
        >
          <Image
            src="/images/illustrations/books-stack.webp"
            alt=""
            width={40}
            height={40}
            sizes="40px"
            className="h-10 w-10 shrink-0 object-contain"
          />
          <span>Explorador</span>
        </Link>

        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_430px]">
          <section className="min-w-0">
            {content.content_type === "course" ? (
              <div ref={playerContainerRef} className="overflow-hidden rounded-2xl bg-black shadow-sm scroll-mt-24">
                {activeChapter?.signedUrl ? (
                  <CreatorVideoPlayer
                    key={activeChapter.id}
                    src={activeChapter.signedUrl}
                    posterUrl={thumbnailUrl}
                    autoPlay={shouldAutoplayChapter}
                    videoRef={playerVideoRef}
                    onPlay={() => {
                      setShouldAutoplayChapter(false);
                      void ensurePlaybackViewSession();
                      void ensureClassRatingSession();
                    }}
                    onPlaybackProgress={(positionSeconds, durationSeconds) => {
                      void recordPlaybackProgress(positionSeconds, durationSeconds, activeChapter.id);
                    }}
                    onEnded={async (positionSeconds, durationSeconds) => {
                      if (chapterAdvanceTimerRef.current) clearTimeout(chapterAdvanceTimerRef.current);
                      const ratingSessionId = await recordClassRatingProgress(
                        activeChapter.id,
                        positionSeconds,
                        durationSeconds,
                        true,
                      );
                      const currentIndex = playable.findIndex((chapter) => chapter.id === activeChapter.id);
                      const nextChapter = playable[currentIndex + 1];

                      if (nextChapter) {
                        chapterAdvanceTimerRef.current = setTimeout(() => {
                          chapterAdvanceTimerRef.current = null;
                          setActiveChapterId(nextChapter.id);
                          setShouldAutoplayChapter(true);
                        }, 5000);
                        return;
                      }

                      if (ratingAlreadySubmittedRef.current) {
                        chapterAdvanceTimerRef.current = setTimeout(() => {
                          chapterAdvanceTimerRef.current = null;
                          continueToNextVideo();
                        }, 5000);
                        return;
                      }

                      // The review dialog must never appear without a valid server session.
                      // Owners, already-rated students, failed session starts, and incomplete
                      // courses are not eligible to submit a rating.
                      if (!ratingSessionId) {
                        closeClassReview();
                        return;
                      }

                      const { data, error } = await supabase.rpc("complete_creator_content_rating_session", {
                        p_session_id: ratingSessionId,
                      });
                      const result = data && typeof data === "object"
                        ? data as { eligible?: boolean; already_rated?: boolean; session_id?: string }
                        : {};

                      if (!error && result.already_rated) {
                        ratingAlreadySubmittedRef.current = true;
                        closeClassReview();
                        return;
                      }

                      if (error || !result.eligible) {
                        console.warn(
                          "[CreatorClassRating] Rating dialog withheld because the server did not confirm a completed course.",
                          error ?? result,
                        );
                        closeClassReview();
                        return;
                      }

                      setClassReviewSessionId(
                        typeof result.session_id === "string" && result.session_id
                          ? result.session_id
                          : ratingSessionId,
                      );
                      setClassReviewOpen(true);
                    }}
                  />
                ) : (
                  <div className="flex aspect-video items-center justify-center px-5 text-center text-sm text-white/70">
                    El vídeo no está disponible en este momento.
                  </div>
                )}
              </div>
            ) : (
              <div className="flex aspect-video flex-col items-center justify-center rounded-2xl border border-[#e5e5e5] bg-[#f7f7f7] p-6 text-center">
                <span className="flex size-16 items-center justify-center rounded-2xl bg-[#e9e9e9] text-[#333]">
                  <FileText className="h-8 w-8" />
                </span>
                <h2 className="mt-4 text-lg font-extrabold">Material disponible</h2>
                <p className="mt-1 max-w-md text-sm text-[#777]">{materialFilename ?? content.material_type ?? "Recurso ICFES"}</p>
                {materialUrl ? (
                  <a
                    href={materialUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-full bg-[#171717] px-5 text-sm font-bold text-white transition hover:bg-[#333]"
                  >
                    Abrir material
                  </a>
                ) : (
                  <p className="mt-4 text-xs text-[#888]">El enlace temporal del archivo no está disponible.</p>
                )}
              </div>
            )}

            <h1 className="mt-5 text-2xl font-black tracking-tight sm:text-3xl">{content.title}</h1>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
              <Link
                href={"/canal/" + encodeURIComponent(content.creatorId)}
                aria-label={"Ver canal de " + (content.creator_name || "Profesor PeakScore")}
                title="Ver canal del profesor"
                className="group flex min-w-0 items-center gap-3 rounded-xl outline-none transition-opacity hover:opacity-80 focus-visible:ring-2 focus-visible:ring-[#923BD0]"
              >
                <img
                  src={content.creatorAvatarUrl || "/avatars/default-user.webp"}
                  alt={"Foto de perfil de " + (content.creator_name || "Profesor PeakScore")}
                  width={44}
                  height={44}
                  loading="lazy"
                  decoding="async"
                  className="size-11 shrink-0 rounded-full border border-[#e4e4e4] bg-[#f2f2f2] object-cover"
                />
                <div className="min-w-0">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <p className="truncate text-sm font-extrabold text-[#111]">{content.creator_name || "Profesor PeakScore"}</p>
                    {creatorRatingSummary.isVerified && (
                      <svg viewBox="0 0 32 32" role="img" aria-label="Profesor verificado" className="size-[17px] shrink-0">
                        <path d="M16 1.5c2.2 0 3.1 2.6 5.1 3.1 2 .5 4.1-.8 5.7.8 1.6 1.6.3 3.7.8 5.7.5 2 3.1 2.9 3.1 5.1s-2.6 3.1-3.1 5.1c-.5 2 .8 4.1-.8 5.7-1.6 1.6-3.7.3-5.7.8-2 .5-2.9 3.1-5.1 3.1s-3.1-2.6-5.1-3.1c-2-.5-4.1.8-5.7-.8-1.6-1.6-.3-3.7-.8-5.7C3.9 19.3 1.3 18.4 1.3 16.2s2.6-3.1 3.1-5.1c.5-2-.8-4.1.8-5.7 1.6-1.6 3.7-.3 5.7-.8 2-.5 2.9-3.1 5.1-3.1Z" fill="#923BD0" stroke="#C98AF5" strokeWidth="1.1"/>
                        <path d="m9.8 16.1 4.2 4.1 8.4-8.8" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
                      </svg>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-[#777]">{content.subject}</p>
                </div>
              </Link>
              {canInteract ? (
                <CreatorContentActions
                  contentId={content.id}
                  creatorId={content.creatorId}
                  initialLikes={content.likeCount}
                  initialDislikes={content.dislikeCount}
                  initialReaction={content.viewerReaction}
                  initialFollowing={content.isFollowing}
                  isOwnContent={content.isOwnContent}
                  onViewCount={setViewCount}
                />
              ) : (
                <div className="text-xs text-[#777]">Interacciones no disponibles</div>
              )}
            </div>

            <section className="mt-5 rounded-xl bg-[#f1f1f1] px-4 py-3 text-sm text-[#202020]">
              <div className="mb-1 flex flex-wrap items-center gap-x-2 text-xs font-bold">
                <span className="inline-flex items-baseline gap-1"><AnimatedNumber value={viewCount} className="font-bold" /> vistas</span>
                <span>{relativePublicationDate(content.publishedAt)}</span>
              </div>
              {content.description.trim() && (
                <p className={"whitespace-pre-wrap text-sm leading-6 " + (descriptionExpanded ? "" : "line-clamp-2")}>
                  {content.description}
                </p>
              )}
              {content.description.trim().length > 150 && (
                <button
                  type="button"
                  onClick={() => setDescriptionExpanded((expanded) => !expanded)}
                  className="mt-1 text-xs font-extrabold text-[#252525] hover:underline"
                >
                  {descriptionExpanded ? "Mostrar menos" : "más"}
                </button>
              )}
              {content.material_topic && (
                <p className="mt-2 text-xs font-semibold text-[#555]">Tema ICFES: {content.material_topic}</p>
              )}
            </section>

            {content.content_type === "course" && canInteract && (
              <CreatorContentComments contentId={content.id} creatorId={content.creatorId} initialCount={content.commentCount} />
            )}
          </section>

          <aside className="min-w-0 space-y-6">
            {content.content_type === "course" ? (
              <section>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h2 className="text-base font-black">Contenido del curso</h2>
                  <span className="text-[10px] font-semibold text-[#777]">{playable.length} capítulos</span>
                </div>
                {playable.length > 0 ? (
                  <div className="space-y-2">
                    {playable.map((chapter, index) => (
                      <button
                        key={chapter.id}
                        type="button"
                        onClick={() => {
                          if (chapterAdvanceTimerRef.current) {
                            clearTimeout(chapterAdvanceTimerRef.current);
                            chapterAdvanceTimerRef.current = null;
                          }
                          if (chapter.id === activeChapterId) {
                            void playerVideoRef.current?.play().catch(() => undefined);
                          } else {
                            setActiveChapterId(chapter.id);
                            setShouldAutoplayChapter(true);
                          }
                          requestAnimationFrame(() => {
                            playerContainerRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
                          });
                        }}
                        aria-pressed={activeChapterId === chapter.id}
                        className={"flex w-full items-center gap-3 rounded-xl p-2 text-left transition-colors " + (activeChapterId === chapter.id ? "bg-[#eeeeee]" : "hover:bg-[#f3f3f3]")}
                      >
                        <span className="relative block aspect-video w-[124px] shrink-0 overflow-hidden rounded-lg bg-[#171717]">
                          {thumbnailUrl ? (
                            <img src={thumbnailUrl} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
                          ) : (
                            <span className="absolute inset-0 flex items-center justify-center bg-[#171717] text-white/75"><Video className="h-5 w-5" /></span>
                          )}
                                                    <span className="absolute bottom-1 right-1 rounded bg-black/80 px-1.5 py-0.5 text-[9px] font-bold text-white">{String(index + 1).padStart(2, "0")}</span>
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block line-clamp-2 text-xs font-bold leading-5 text-[#202020]">{chapter.title}</span>
                          <span className="mt-1 block text-[10px] text-[#777]">Capítulo {index + 1}</span>
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="rounded-xl bg-[#f3f3f3] p-4 text-xs leading-5 text-[#777]">Todavía no hay capítulos disponibles.</p>
                )}
              </section>
            ) : (
              <section className="rounded-xl border border-[#e5e5e5] p-4">
                <div className="flex items-center gap-2">
                  <BookOpen className="h-5 w-5 text-[#444]" />
                  <h2 className="text-base font-black">Ficha del material</h2>
                </div>
                <p className="mt-4 rounded-lg bg-[#f2f2f2] p-4 text-sm font-semibold text-[#333]">{content.material_type}</p>
                <p className="mt-3 text-xs leading-5 text-[#777]">{content.subject} · {content.material_topic}</p>
              </section>
            )}

            {chispasRecommendations.length > 0 && (
              <section aria-label="Chispas relacionadas" className="min-w-0">
                <div className="relative">
                  <div
                    ref={chispasCarouselRef}
                    role="region"
                    aria-label="Carrusel de Chispas"
                    onScroll={updateChispasArrows}
                    className="flex snap-x snap-mandatory gap-2.5 overflow-x-auto scroll-smooth pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                  >
                    {chispasRecommendations.map((item) => (
                      <Link
                        key={item.id}
                        href={"/chispas?video=" + encodeURIComponent(item.id) + "&returnTo=" + encodeURIComponent("/explorador/" + content.id)}
                        prefetch
                        aria-label={"Ver Chispa: " + item.title}
                        className="group w-[calc((100%_-_20px)_/_3)] shrink-0 snap-start rounded-xl text-left outline-none focus-visible:ring-2 focus-visible:ring-[#4c9b61] focus-visible:ring-offset-2"
                      >
                        <span className="relative mb-2 block aspect-[2/3] w-full overflow-hidden rounded-xl bg-[#151515]">
                          {item.thumbnailUrl ? (
                            <Image
                              src={item.thumbnailUrl}
                              alt=""
                              fill
                              unoptimized
                              sizes="(min-width: 1280px) 130px, (min-width: 640px) 30vw, 28vw"
                              className="object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                            />
                          ) : (
                            <span className="absolute inset-0 flex items-center justify-center bg-[radial-gradient(ellipse_at_top,#443026,#101010_68%)] text-white/80">
                              <Play className="size-7 fill-white" />
                            </span>
                          )}
                          <span className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/70 to-transparent" />
                          <span className="absolute bottom-2 left-2 rounded bg-black/65 px-1.5 py-0.5 text-[9px] font-bold text-white">
                            CHISPA
                          </span>
                          <span className="absolute right-2 top-2 flex size-7 items-center justify-center rounded-full bg-black/55 text-white opacity-0 backdrop-blur-sm transition-opacity group-hover:opacity-100">
                            <Play className="ml-0.5 size-3.5 fill-white" />
                          </span>
                        </span>
                        <span className="block line-clamp-2 text-[11px] font-bold leading-4 text-[#202020] group-hover:text-black">
                          {item.title}
                        </span>
                        <span className="mt-1 block truncate text-[10px] text-[#777]">
                          {item.creatorName}
                        </span>
                        <span className="mt-0.5 block text-[10px] text-[#777]">
                          <AnimatedNumber value={item.viewCount} /> vistas · {relativePublicationDate(item.publishedAt)}
                        </span>
                      </Link>
                    ))}
                  </div>
                  {chispasCanGoBack && (
                    <button
                      type="button"
                      aria-label="Volver en Chispas"
                      onClick={() => moveChispas(-1)}
                      style={{ top: "calc(50% - 4px)", left: "-19px" }}
                      className="absolute z-[40] isolate flex size-12 -translate-y-1/2 items-center justify-center rounded-full border border-[#333333] bg-[#080808] text-[#eef2ee] shadow-[0_4px_18px_rgba(0,0,0,0.6)] transition hover:bg-[#080808] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#888888]"
                    >
                      <ChevronRight className="h-6 w-6 rotate-180" strokeWidth={2.5} />
                    </button>
                  )}
                  {chispasCanGoForward && (
                    <button
                      type="button"
                      aria-label="Ver más Chispas"
                      onClick={() => moveChispas(1)}
                      style={{ top: "calc(50% - 4px)", right: "-19px" }}
                      className="absolute z-[40] isolate flex size-12 -translate-y-1/2 items-center justify-center rounded-full border border-[#333333] bg-[#080808] text-[#eef2ee] shadow-[0_4px_18px_rgba(0,0,0,0.6)] transition hover:bg-[#080808] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#888888]"
                    >
                      <ChevronRight className="h-6 w-6" strokeWidth={2.5} />
                    </button>
                  )}
                </div>
              </section>
            )}

            <section>
              {recommendations.length > 0 ? (
                <div className="space-y-3">
                  {recommendations.map((item) => (
                    <Link key={item.id} href={"/explorador/" + item.id} prefetch className="group flex min-w-0 gap-3 rounded-xl p-1.5 transition-colors hover:bg-[#f3f3f3]">
                      <span className="relative block aspect-video w-[142px] shrink-0 overflow-hidden rounded-lg bg-[#171717]">
                        {item.thumbnailUrl ? (
                          <img src={item.thumbnailUrl} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
                        ) : (
                          <span className="absolute inset-0 flex items-center justify-center bg-[#171717] text-white/70"><Video className="h-5 w-5" /></span>
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block line-clamp-2 text-xs font-bold leading-5 text-[#202020] group-hover:text-black">{item.title}</span>
                        <span className="mt-1 block truncate text-[10px] text-[#777]">{item.creatorName}</span>
                        <span className="mt-1 block text-[10px] text-[#777]">
                          <AnimatedNumber value={item.viewCount} /> vistas · {item.likeCount.toLocaleString("es-CO")} me gusta
                        </span>
                      </span>
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#888]">Todavía no hay más vídeos disponibles.</p>
              )}
            </section>
          </aside>
        </div>
      </div>
      {classReviewOpen && (
        <CreatorClassReviewDialog
          onClose={closeClassReview}
          onSubmit={submitClassRating}
        />
      )}
    </main>
  );
}
