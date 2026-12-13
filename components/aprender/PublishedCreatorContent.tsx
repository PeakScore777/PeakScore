"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { supabase } from "@/lib/supabase/browser";
import CreatorContentActions from "@/components/aprender/CreatorContentActions";
import CreatorContentComments from "@/components/aprender/CreatorContentComments";
import { motion, useReducedMotion } from "framer-motion";
import {
  BookOpen,
  FileText,
  Hash,
  Eye,
  ThumbsUp,
  LoaderCircle,
  Maximize,
  MoreVertical,
  ChevronLeft,
  ChevronRight,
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
  const [frame, setFrame] = useState({
    previous: formatted,
    current: formatted,
    revision: 0,
  });

  useEffect(() => {
    setFrame((current) => current.current === formatted
      ? current
      : {
          previous: current.current,
          current: formatted,
          revision: current.revision + 1,
        });
  }, [formatted]);

  if (reducedMotion) {
    return (
      <span
        className={"relative top-[2px] tabular-nums " + className}
        aria-label={formatted}
        aria-live="polite"
        aria-atomic="true"
        style={{ fontVariantNumeric: "tabular-nums", verticalAlign: "baseline" }}
      >
        {formatted}
      </span>
    );
  }

  const characters = Array.from(frame.current);
  const previousDigits = Array.from(frame.previous)
    .filter((character) => /\d/.test(character))
    .reverse()
    .map(Number);
  const previousTotal = Number(frame.previous.replace(/\D/g, "")) || 0;
  const direction: 1 | -1 = safeValue >= previousTotal ? 1 : -1;
  const digitCount = characters.filter((character) => /\d/.test(character)).length;
  let digitPosition = digitCount - 1;

  return (
    <span
      className={"relative top-[2px] tabular-nums " + className}
      aria-label={frame.current}
      aria-live="polite"
      aria-atomic="true"
      style={{ fontVariantNumeric: "tabular-nums", verticalAlign: "baseline" }}
    >
      {characters.map((character, index) => {
        if (!/\d/.test(character)) {
          return (
            <span aria-hidden="true" key={"separator-" + index}>
              {character}
            </span>
          );
        }

        // Match digits by their place from the right, not their character
        // index. This keeps the reels stable when a thousands separator
        // appears/disappears (999 -> 1.000) or the number loses a digit.
        const ordinal = digitPosition--;
        const to = Number(character);
        const from = previousDigits[ordinal] ?? (direction === 1 ? (to + 9) % 10 : (to + 1) % 10);
        const distance = direction === 1
          ? (to - from + 10) % 10
          : (from - to + 10) % 10;

        return (
          <span
            aria-hidden="true"
            key={"digit-place-" + ordinal}
            className="relative inline-block align-baseline overflow-hidden"
            style={{
              width: "0.62em",
              height: "1em",
              lineHeight: "1em",
              verticalAlign: "baseline",
              fontSize: "1em",
            }}
          >
            {distance === 0 ? (
              <span className="absolute inset-0 flex items-center justify-center">
                {to}
              </span>
            ) : (
              <motion.span
                key={"reel-" + frame.revision + "-" + ordinal}
                initial={{ y: 0 }}
                animate={{ y: "-" + distance + "em" }}
                transition={{
                  duration: 0.62 + Math.min(distance, 5) * 0.035,
                  ease: [0.12, 0.82, 0.16, 1],
                }}
                className="absolute left-0 top-0 flex flex-col"
                style={{ willChange: "transform", lineHeight: "1em" }}
              >
                {Array.from({ length: distance + 1 }, (_, step) => (
                  <span
                    key={step}
                    className="block shrink-0 text-center"
                    style={{
                      width: "0.62em",
                      height: "1em",
                      lineHeight: "1em",
                      fontSize: "1em",
                    }}
                  >
                    {(from + step * direction + 20) % 10}
                  </span>
                ))}
              </motion.span>
            )}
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
  const [playbackFeedback, setPlaybackFeedback] = useState<"play" | "pause" | "rewind" | "forward" | null>(null);
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const singleTapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTapRef = useRef<{ at: number; side: -1 | 0 | 1 } | null>(null);
  const mobileFullscreenRequestedRef = useRef(false);
  const orientationBeforeFullscreenRef = useRef<"portrait-primary" | "portrait-secondary" | "landscape-primary" | "landscape-secondary" | null>(null);
  const holdToSpeedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const holdToSpeedPointerIdRef = useRef<number | null>(null);
  const holdToSpeedRecognizedRef = useRef(false);
  const holdToSpeedActiveRef = useRef(false);
  const holdPreviousPlaybackRateRef = useRef(1);
  const lastTouchPointerUpAtRef = useRef(0);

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

  useEffect(() => () => {
    if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    if (singleTapTimerRef.current) clearTimeout(singleTapTimerRef.current);
    if (holdToSpeedTimerRef.current) clearTimeout(holdToSpeedTimerRef.current);
    if (holdToSpeedActiveRef.current && videoRef.current) {
      videoRef.current.playbackRate = holdPreviousPlaybackRateRef.current;
    }
    holdToSpeedActiveRef.current = false;
    holdToSpeedRecognizedRef.current = false;
    holdToSpeedPointerIdRef.current = null;
    lastTapRef.current = null;
  }, [src, videoRef]);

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

  function showPlaybackFeedback(next: "play" | "pause" | "rewind" | "forward") {
    setPlaybackFeedback(next);
    if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    feedbackTimerRef.current = setTimeout(() => {
      setPlaybackFeedback(null);
      feedbackTimerRef.current = null;
    }, 720);
  }

  function togglePlayback() {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      showPlaybackFeedback("play");
      void video.play().catch(() => setPlaying(false));
    } else {
      showPlaybackFeedback("pause");
      video.pause();
    }
  }

  function skip(seconds: number) {
    const video = videoRef.current;
    if (!video || !Number.isFinite(video.duration)) return;
    video.currentTime = Math.max(0, Math.min(video.duration, video.currentTime + seconds));
    setCurrentTime(video.currentTime);
    showPlaybackFeedback(seconds < 0 ? "rewind" : "forward");
  }

  function handleMobileVideoTap(clientX: number) {
    const bounds = containerRef.current?.getBoundingClientRect();
    if (!bounds || bounds.width <= 0) return;

    const relativeX = Math.max(0, Math.min(1, (clientX - bounds.left) / bounds.width));
    const side: -1 | 0 | 1 = relativeX < 0.36 ? -1 : relativeX > 0.64 ? 1 : 0;
    const now = Date.now();
    const previousTap = lastTapRef.current;

    if (previousTap && now - previousTap.at <= 320 && previousTap.side === side) {
      if (singleTapTimerRef.current) clearTimeout(singleTapTimerRef.current);
      singleTapTimerRef.current = null;
      lastTapRef.current = null;
      if (side === 0) togglePlayback();
      else skip(side * 10);
      return;
    }

    if (singleTapTimerRef.current) clearTimeout(singleTapTimerRef.current);
    lastTapRef.current = { at: now, side };
    singleTapTimerRef.current = setTimeout(() => {
      singleTapTimerRef.current = null;
      lastTapRef.current = null;

      // A single tap on either side is reserved for seeking gestures.
      // Never let a trailing tap from a repeated +10/-10 sequence toggle
      // playback. Only a single tap in the center controls play/pause.
      if (side === 0) togglePlayback();
    }, 320);
  }

  function handleVideoPointerDown(event: React.PointerEvent<HTMLVideoElement>) {
    if (event.pointerType !== "touch" || holdToSpeedPointerIdRef.current !== null) return;

    const video = event.currentTarget;
    const pointerId = event.pointerId;
    if (holdToSpeedTimerRef.current) clearTimeout(holdToSpeedTimerRef.current);
    holdToSpeedPointerIdRef.current = pointerId;
    holdToSpeedRecognizedRef.current = false;

    // YouTube-style press-and-hold: after a short hold, temporarily force 2x.
    // No label or speed badge is shown; releasing the finger restores the
    // playback rate that was selected in the player's speed menu.
    holdToSpeedTimerRef.current = setTimeout(() => {
      holdToSpeedTimerRef.current = null;
      if (holdToSpeedPointerIdRef.current !== pointerId) return;

      holdToSpeedRecognizedRef.current = true;
      if (singleTapTimerRef.current) clearTimeout(singleTapTimerRef.current);
      singleTapTimerRef.current = null;
      lastTapRef.current = null;

      if (!video.paused && !video.ended) {
        holdPreviousPlaybackRateRef.current = video.playbackRate;
        video.playbackRate = 2;
        holdToSpeedActiveRef.current = true;
      }
    }, 220);
  }

  function finishMobileHoldToSpeed(pointerId: number) {
    if (holdToSpeedPointerIdRef.current !== pointerId) return false;

    if (holdToSpeedTimerRef.current) {
      clearTimeout(holdToSpeedTimerRef.current);
      holdToSpeedTimerRef.current = null;
    }

    const wasLongPress = holdToSpeedRecognizedRef.current;
    if (holdToSpeedActiveRef.current) {
      const video = videoRef.current;
      if (video) video.playbackRate = holdPreviousPlaybackRateRef.current;
    }

    holdToSpeedActiveRef.current = false;
    holdToSpeedRecognizedRef.current = false;
    holdToSpeedPointerIdRef.current = null;
    return wasLongPress;
  }

  function handleVideoPointerCancel(event: React.PointerEvent<HTMLVideoElement>) {
    if (event.pointerType !== "touch") return;
    finishMobileHoldToSpeed(event.pointerId);
    lastTapRef.current = null;
    if (singleTapTimerRef.current) clearTimeout(singleTapTimerRef.current);
    singleTapTimerRef.current = null;
  }

  function handleVideoPointerUp(event: React.PointerEvent<HTMLVideoElement>) {
    if (event.pointerType !== "touch") return;
    lastTouchPointerUpAtRef.current = Date.now();

    // A recognized long press is a speed gesture, never a play/pause or seek tap.
    if (finishMobileHoldToSpeed(event.pointerId)) {
      event.preventDefault();
      return;
    }

    // Touch gestures work in both portrait and landscape, including fullscreen.
    event.preventDefault();
    handleMobileVideoTap(event.clientX);
  }

  function handleVideoClick(event: React.MouseEvent<HTMLVideoElement>) {
    // Ignore the synthetic click following any touch gesture. Keyboard and
    // mouse activation remain available on desktop.
    if (Date.now() - lastTouchPointerUpAtRef.current < 900) return;
    togglePlayback();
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

  useEffect(() => {
    const syncMobileFullscreen = () => {
      const active = document.fullscreenElement === containerRef.current;
      document.documentElement.classList.toggle("ps-video-mobile-fullscreen", active && mobileFullscreenRequestedRef.current);

      if (!active) {
        mobileFullscreenRequestedRef.current = false;
        orientationBeforeFullscreenRef.current = null;
        try {
          const orientation = screen.orientation as ScreenOrientation & { unlock?: () => void };
          orientation.unlock?.();
        } catch {
          // Orientation locking is optional and browser-dependent.
        }
      }
    };

    document.addEventListener("fullscreenchange", syncMobileFullscreen);
    return () => {
      document.removeEventListener("fullscreenchange", syncMobileFullscreen);
      document.documentElement.classList.remove("ps-video-mobile-fullscreen");
      try {
        const orientation = screen.orientation as ScreenOrientation & { unlock?: () => void };
        orientation.unlock?.();
      } catch {
        // Ignore unsupported orientation APIs during unmount.
      }
    };
  }, []);

  async function toggleFullscreen() {
    const container = containerRef.current;
    if (!container) return;

    if (document.fullscreenElement === container) {
      // Restore the orientation that was active before the player entered
      // landscape fullscreen, then exit and release the browser's orientation lock.
      try {
        const previousOrientation = orientationBeforeFullscreenRef.current;
        const orientation = screen.orientation as ScreenOrientation & {
          lock?: (nextOrientation: "portrait-primary" | "portrait-secondary" | "landscape-primary" | "landscape-secondary") => Promise<void>;
          unlock?: () => void;
        };
        if (mobileFullscreenRequestedRef.current && previousOrientation) {
          try {
            // Restore the pre-fullscreen orientation while fullscreen is still
            // active; the fullscreenchange handler releases the lock afterwards.
            await orientation.lock?.(previousOrientation);
          } catch {
            // Unlocking on fullscreenchange below remains the fallback.
          }
        }
        await document.exitFullscreen();
      } catch {
        // The browser may reject exiting fullscreen after an OS-level gesture.
      }
      return;
    }

    try {
      const isMobile = window.matchMedia("(max-width: 639px)").matches;
      mobileFullscreenRequestedRef.current = isMobile;
      if (isMobile) {
        const orientation = screen.orientation as ScreenOrientation;
        orientationBeforeFullscreenRef.current = orientation.type;
        document.documentElement.classList.add("ps-video-mobile-fullscreen");
      }
      await container.requestFullscreen({ navigationUI: "hide" });
      if (isMobile) {
        try {
          const orientation = screen.orientation as ScreenOrientation & {
            lock?: (nextOrientation: "landscape") => Promise<void>;
          };
          await orientation.lock?.("landscape");
        } catch {
          // Some mobile browsers (notably iOS Safari) do not expose orientation lock.
          // The video still enters fullscreen and uses the whole available viewport.
        }
      }
    } catch {
      mobileFullscreenRequestedRef.current = false;
      orientationBeforeFullscreenRef.current = null;
      document.documentElement.classList.remove("ps-video-mobile-fullscreen");
      // Fullscreen can be unavailable in embedded browsers or restricted contexts.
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

  function renderMoreMenu(placement: "top" | "bottom") {
    return (
      <div className="relative">
        <button
          type="button"
          onClick={() => { setMenuOpen((open) => !open); setSpeedMenuOpen(false); }}
          aria-label="Más opciones del vídeo"
          aria-expanded={menuOpen}
          className={"flex items-center justify-center rounded-full transition-colors " + (placement === "top" ? "size-9 bg-[#707070]/80 text-white shadow-[0_1px_6px_rgba(0,0,0,.28)] hover:bg-[#858585]/90" : "size-8 text-white hover:bg-white/15")}
        >
          <MoreVertical className={placement === "top" ? "size-5" : "size-[18px]"} />
        </button>
        {menuOpen && (
          <>
            <button type="button" aria-label="Cerrar opciones" onClick={() => setMenuOpen(false)}
              className="fixed inset-0 z-20 cursor-default" />
            <div className={"absolute right-0 z-30 w-56 overflow-hidden rounded-xl border border-white/10 bg-[#111111]/90 p-1.5 text-white shadow-[0_14px_40px_rgba(0,0,0,.42)] backdrop-blur-2xl " + (placement === "top" ? "top-11" : "bottom-11")}>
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
    );
  }

  return (
    <div
      ref={containerRef}
      data-ps-creator-video-player="true"
      className="group/player relative aspect-[4/3] w-full overflow-hidden bg-black sm:aspect-video"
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
        onPointerDown={handleVideoPointerDown}
        onPointerUp={handleVideoPointerUp}
        onPointerCancel={handleVideoPointerCancel}
        onClick={handleVideoClick}
        className="absolute inset-0 h-full w-full bg-black object-cover sm:object-contain" style={{ touchAction: "manipulation" }}
        aria-label="Reproductor de vídeo"
      />

      {isBuffering && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-black/15">
          <SpiralLoader label="Cargando vídeo..." />
        </div>
      )}

      {playbackFeedback && (
        <div className="pointer-events-none absolute inset-0 z-20 sm:hidden">
          <motion.div
            key={playbackFeedback}
            initial={{ opacity: 0, scale: 0.82 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            aria-hidden="true"
            className={
              playbackFeedback === "rewind"
                ? "absolute left-[12%] top-1/2 flex -translate-x-2 -translate-y-1/2 items-center gap-1.5 text-white drop-shadow-[0_2px_5px_rgba(0,0,0,.7)]"
                : playbackFeedback === "forward"
                  ? "absolute right-[12%] top-1/2 flex translate-x-2 -translate-y-1/2 items-center gap-1.5 text-white drop-shadow-[0_2px_5px_rgba(0,0,0,.7)]"
                  : "absolute inset-0 flex items-center justify-center"
            }
          >
            {playbackFeedback === "pause" && (
              <span className="flex size-[68px] items-center justify-center rounded-full bg-[#5b5b5b]/75 text-white shadow-lg backdrop-blur-[2px]">
                <Pause className="size-9 fill-white" strokeWidth={1.5} />
              </span>
            )}
            {playbackFeedback === "play" && (
              <span className="flex size-[68px] items-center justify-center rounded-full bg-[#5b5b5b]/75 text-white shadow-lg backdrop-blur-[2px]">
                <Play className="ml-1 size-9 fill-white" strokeWidth={1.5} />
              </span>
            )}
            {playbackFeedback === "rewind" && (
              <>
                <ChevronLeft className="size-7" strokeWidth={2.8} />
                <span className="text-[28px] font-extrabold leading-none">-10</span>
              </>
            )}
            {playbackFeedback === "forward" && (
              <>
                <span className="text-[28px] font-extrabold leading-none">+10</span>
                <ChevronRight className="size-7" strokeWidth={2.8} />
              </>
            )}
          </motion.div>
        </div>
      )}

      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/90 via-black/45 to-transparent px-3 pb-0 pt-8 sm:px-4 sm:pb-4 sm:pt-10">
        <div className="pointer-events-auto mb-[3px] flex h-8 items-end justify-between sm:hidden">
          <span className="rounded-md bg-black/30 px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-white">
            {formatVideoDuration(currentTime)} / {formatVideoDuration(duration)}
          </span>
          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label="Pantalla completa"
            className="flex size-8 items-center justify-center rounded-full bg-black/25 text-white"
          >
            <Maximize className="size-[18px]" />
          </button>
        </div>

        <div className="pointer-events-auto relative mb-0 h-[7px] sm:mb-1 sm:h-6">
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
            className="absolute inset-x-0 top-0 z-20 flex h-full cursor-pointer touch-none items-start outline-none sm:inset-y-0 sm:items-center"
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

        <div className="pointer-events-auto hidden items-center justify-between gap-2 text-white sm:flex">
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
            {renderMoreMenu("bottom")}
            <button type="button" onClick={toggleFullscreen} aria-label="Pantalla completa"
              className="flex size-8 items-center justify-center rounded-full text-white transition-colors hover:bg-white/15">
              <Maximize className="size-[18px]" />
            </button>
          </div>
        </div>
      </div>

      <div className="pointer-events-auto absolute right-[7px] top-3 z-30 flex items-center gap-1 sm:hidden">
        <button type="button" onClick={toggleMute} aria-label={muted ? "Activar sonido" : "Silenciar"}
          className="flex size-9 items-center justify-center rounded-full bg-[#707070]/80 text-white shadow-[0_1px_6px_rgba(0,0,0,.28)] backdrop-blur-[2px]">
          {muted || volume === 0 ? <VolumeX className="size-[19px]" /> : <Volume2 className="size-[19px]" />}
        </button>
        {renderMoreMenu("top")}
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
    initialSaved: boolean;
    creatorHandle: string;
    commentPreview: { authorName: string; body: string; avatarUrl: string | null } | null;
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
  initialAutoPlay,
  autoplayQueue,
}: PublishedCreatorContentProps) {
  const router = useRouter();
  const playable = chapters.filter((chapter) => Boolean(chapter.signedUrl));
  const [activeChapterId, setActiveChapterId] = useState(playable[0]?.id ?? "");
  const [descriptionExpanded, setDescriptionExpanded] = useState(false);
  const [titleExpanded, setTitleExpanded] = useState(false);
  const [isDesktopViewport, setIsDesktopViewport] = useState(false);
  const [mobileDescriptionOpen, setMobileDescriptionOpen] = useState(false);
  const [viewCount, setViewCount] = useState(content.viewCount);
  const [likeCount, setLikeCount] = useState(content.likeCount);
  const [commentCount, setCommentCount] = useState(content.commentCount);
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
  const playbackCycleEndedRef = useRef(false);
  const viewPlaybackOffsetRef = useRef(0);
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
    const media = window.matchMedia("(min-width: 768px)");
    const syncViewport = () => {
      setIsDesktopViewport(media.matches);
      if (!media.matches) setTitleExpanded(false);
    };
    syncViewport();
    media.addEventListener("change", syncViewport);
    return () => media.removeEventListener("change", syncViewport);
  }, []);

  useEffect(() => {
    if (!mobileDescriptionOpen) return;
    const previousBodyOverflow = document.body.style.overflow;
    const previousRootOverflow = document.documentElement.style.overflow;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileDescriptionOpen(false);
    };
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousBodyOverflow;
      document.documentElement.style.overflow = previousRootOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [mobileDescriptionOpen]);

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

      // Null means the content is not eligible for public view counting.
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
        p_position_seconds: Math.max(0, Math.min(86400, viewPlaybackOffsetRef.current + positionSeconds)),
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

  async function completePlaybackViewSession(positionSeconds: number, durationSeconds: number) {
    const video = playerVideoRef.current;
    if (!canInteract || !video || viewCountedRef.current
      || !Number.isFinite(positionSeconds) || !Number.isFinite(durationSeconds) || durationSeconds <= 0) return;

    const sessionId = await ensurePlaybackViewSession();
    if (!sessionId || viewCountedRef.current) return;

    try {
      const { data, error } = await supabase.rpc("complete_creator_content_view_session", {
        p_session_id: sessionId,
        p_duration_seconds: Math.max(0, Math.min(86400, durationSeconds)),
        p_position_seconds: Math.max(0, Math.min(86400, positionSeconds)),
      });
      if (error) {
        console.warn("[CreatorContentViews] Could not confirm completed playback.", error);
        return;
      }

      const result = data && typeof data === "object" ? data as {
        counted_now?: boolean;
        already_counted?: boolean;
        daily_limit_reached?: boolean;
        expired?: boolean;
        video_not_finished?: boolean;
        video_not_fully_verified?: boolean;
        playback_not_verified?: boolean;
        view_count?: number;
      } : {};

      if (result.counted_now || result.already_counted || result.daily_limit_reached) {
        viewCountedRef.current = true;
      }
      if (typeof result.view_count === "number" && Number.isFinite(result.view_count)) {
        setViewCount(result.view_count);
      }
      if (result.expired || result.video_not_finished || result.video_not_fully_verified || result.playback_not_verified) {
        viewSessionIdRef.current = null;
        viewSessionAttemptedRef.current = false;
        lastViewHeartbeatAtRef.current = 0;
      }
    } catch (completionError) {
      console.warn("[CreatorContentViews] Playback completion request failed.", completionError);
    }
  }

  return (
    <main className="min-h-[calc(100dvh-76px)] w-full min-w-0 max-w-full overflow-x-clip bg-white px-3 py-5 text-[#111111] sm:px-6 sm:py-7">
      <div className="mx-auto w-full min-w-0 max-w-[1600px]">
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

        <div className="grid w-full min-w-0 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_430px]">
          <section className="w-full min-w-0 max-w-full">
            {content.content_type === "course" ? (
              <div ref={playerContainerRef} className="-mx-3 overflow-hidden rounded-none bg-black shadow-sm scroll-mt-24 sm:mx-0 sm:rounded-2xl">
                {activeChapter?.signedUrl ? (
                  <CreatorVideoPlayer
                    key={activeChapter.id}
                    src={activeChapter.signedUrl}
                    posterUrl={thumbnailUrl}
                    autoPlay={shouldAutoplayChapter}
                    videoRef={playerVideoRef}
                    onPlay={() => {
                      setShouldAutoplayChapter(false);

                      // A new playback cycle starts only after the previous full
                      // video ended. Pausing and resuming does not reset its session.
                      if (playbackCycleEndedRef.current) {
                        playbackCycleEndedRef.current = false;
                        viewCountedRef.current = false;
                        viewSessionIdRef.current = null;
                        viewSessionAttemptedRef.current = false;
                        lastViewHeartbeatAtRef.current = 0;
                        viewPlaybackOffsetRef.current = 0;
                      }

                      void ensurePlaybackViewSession();
                      void ensureClassRatingSession();
                    }}
                    onPlaybackProgress={(positionSeconds, durationSeconds) => {
                      void recordPlaybackProgress(positionSeconds, durationSeconds, activeChapter.id);
                    }}
                    onEnded={async (positionSeconds, durationSeconds) => {
                      if (chapterAdvanceTimerRef.current) clearTimeout(chapterAdvanceTimerRef.current);
                      const currentIndex = playable.findIndex((chapter) => chapter.id === activeChapter.id);
                      const nextChapter = playable[currentIndex + 1];

                      // Confirm the whole video immediately at the final media-ended event.
                      if (!nextChapter) {
                        playbackCycleEndedRef.current = true;
                        await completePlaybackViewSession(
                          viewPlaybackOffsetRef.current + positionSeconds,
                          viewPlaybackOffsetRef.current + durationSeconds,
                        );
                      }

                      const ratingSessionId = await recordClassRatingProgress(
                        activeChapter.id,
                        positionSeconds,
                        durationSeconds,
                        true,
                      );

                      if (nextChapter) {
                        viewPlaybackOffsetRef.current += Math.max(0, durationSeconds);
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
                  <div className="flex aspect-[16/10] items-center justify-center px-5 text-center text-sm text-white/70 sm:aspect-video">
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

            <h1 className="mt-5 w-full min-w-0 max-w-full text-2xl font-black tracking-tight md:text-3xl">
              <button
                type="button"
                onClick={() => {
                  if (isDesktopViewport) setTitleExpanded((expanded) => !expanded);
                  else setMobileDescriptionOpen(true);
                }}
                aria-haspopup={isDesktopViewport ? undefined : "dialog"}
                aria-expanded={isDesktopViewport ? titleExpanded : undefined}
                aria-label={isDesktopViewport
                  ? titleExpanded ? "Contraer título" : "Ver título completo"
                  : "Ver título completo y detalles del video"}
                className="block w-full min-w-0 max-w-full text-left break-all"
                style={{
                  display: titleExpanded ? "block" : "-webkit-box",
                  WebkitBoxOrient: "vertical",
                  WebkitLineClamp: isDesktopViewport ? 2 : 3,
                  maxHeight: titleExpanded ? "none" : isDesktopViewport ? "2.3em" : "3.45em",
                  lineHeight: 1.15,
                  overflow: titleExpanded ? "visible" : "hidden",
                  overflowWrap: "anywhere",
                }}
              >
                {content.title}
              </button>
              {isDesktopViewport && titleExpanded && (
                <button
                  type="button"
                  onClick={() => setTitleExpanded(false)}
                  className="mt-1 text-xs font-extrabold text-[#555] hover:text-black"
                >
                  Ver menos
                </button>
              )}
            </h1>

            <div className="mt-2 w-full min-w-0 max-w-full md:hidden">
              <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-[13px] leading-5">
                <Link
                  href={"/canal/" + encodeURIComponent(content.creatorId)}
                  className="max-w-full truncate font-extrabold text-[#111] hover:underline"
                >
                  @{content.creatorHandle.replace(/^@+/, "") || "usuario"}
                </Link>
                <span className="text-[#777]">·</span>
                <span className="whitespace-nowrap text-[#606060]">
                  <AnimatedNumber value={likeCount} className="align-baseline" /> Me gusta
                </span>
                <span className="whitespace-nowrap text-[#606060]">
                  <AnimatedNumber value={viewCount} className="align-baseline" /> visualizaciones
                </span>
              </div>
              {content.description.trim() && (
                <div className="mt-2 box-border block w-full min-w-0 max-w-full overflow-hidden rounded-xl bg-[#f1f1f1] px-3.5 py-3 text-[#202020]">
                  {content.description.trim().length > 120 ? (
                    <div className="relative min-w-0">
                      <p
                        className="block w-full min-w-0 break-all whitespace-pre-wrap pr-1 text-[13px] leading-[1.55]"
                        style={{
                          display: "-webkit-box",
                          WebkitBoxOrient: "vertical",
                          WebkitLineClamp: 3,
                          maxHeight: "4.65em",
                          lineHeight: 1.55,
                          overflow: "hidden",
                          overflowWrap: "anywhere",
                        }}
                      >
                        {content.description}
                      </p>
                      <button
                        type="button"
                        onClick={() => setMobileDescriptionOpen(true)}
                        aria-haspopup="dialog"
                        className="absolute bottom-0 right-0 bg-[#f1f1f1] pl-1 text-[12px] font-extrabold leading-5 text-[#252525] hover:underline"
                      >
                        …Ver más
                      </button>
                    </div>
                  ) : (
                    <p className="block w-full min-w-0 break-all whitespace-pre-wrap text-[13px] leading-[1.55]">
                      {content.description}
                    </p>
                  )}
                </div>
              )}
            </div>

            <section className="mt-3 hidden rounded-xl bg-[#f1f1f1] px-4 py-3 text-sm text-[#202020] md:block">
              <div className="mb-2 flex flex-wrap items-center gap-x-2 text-xs font-bold">
                <span><AnimatedNumber value={viewCount} className="font-bold" /> vistas</span>
                <span>{relativePublicationDate(content.publishedAt)}</span>
              </div>
              {content.description.trim() && (
                <>
                  <p
                    className={"whitespace-pre-wrap break-words text-sm leading-6 " + (descriptionExpanded || content.description.trim().length <= 150 ? "" : "line-clamp-2")}
                    style={!descriptionExpanded && content.description.trim().length > 150 ? {
                      display: "-webkit-box",
                      WebkitBoxOrient: "vertical",
                      WebkitLineClamp: 2,
                      maxHeight: "3em",
                      overflow: "hidden",
                    } : undefined}
                  >
                    {content.description}
                  </p>
                  {content.description.trim().length > 150 && (
                    <button
                      type="button"
                      onClick={() => setDescriptionExpanded((expanded) => !expanded)}
                      aria-expanded={descriptionExpanded}
                      className="mt-1 text-xs font-extrabold text-[#252525] hover:underline"
                    >
                      {descriptionExpanded ? "Mostrar menos" : "más"}
                    </button>
                  )}
                </>
              )}
              {content.material_topic && (
                <p className="mt-2 text-xs font-semibold text-[#555]">Tema ICFES: {content.material_topic}</p>
              )}
            </section>

            <div className="mt-4 flex w-full flex-wrap items-center justify-between gap-4">
              <Link
                href={"/canal/" + encodeURIComponent(content.creatorId)}
                aria-label={"Ver canal de " + (content.creator_name || "Profesor PeakScore")}
                title="Ver canal del profesor"
                className="group hidden min-w-0 items-center gap-3 rounded-xl outline-none transition-opacity hover:opacity-80 focus-visible:ring-2 focus-visible:ring-[#923BD0] sm:flex"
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
                  key={content.id}
                  contentId={content.id}
                  creatorId={content.creatorId}
                  initialLikes={content.likeCount}
                  initialDislikes={content.dislikeCount}
                  initialReaction={content.viewerReaction}
                  initialFollowing={content.isFollowing}
                  isOwnContent={content.isOwnContent}
                  mobileIdentity={{
                    href: "/canal/" + encodeURIComponent(content.creatorId),
                    avatarUrl: content.creatorAvatarUrl || "/avatars/default-user.webp",
                    alt: content.creator_name || "Profesor PeakScore",
                  }}
                  initialCommentCount={commentCount}
                  initialSaved={content.initialSaved}
                  commentPreview={content.commentPreview}
                  showComments={content.content_type === "course"}
                  mobileOnlyComments
                  onCommentCountChange={setCommentCount}
                  showSave={false}
                  onViewCount={setViewCount}
                  onLikesCount={setLikeCount}
                />
              ) : (
                <div className="text-xs text-[#777]">Interacciones no disponibles</div>
              )}
            </div>

            {isDesktopViewport && canInteract && content.content_type === "course" && (
              <section className="mt-8 hidden min-w-0 md:block" aria-label="Comentarios del video">
                <CreatorContentComments
                  contentId={content.id}
                  creatorId={content.creatorId}
                  initialCount={commentCount}
                  theme="light"
                  showSorting
                  showDesktopSortControl={false}
                  onCountChange={setCommentCount}
                />
              </section>
            )}

          </section>

          <aside className="min-w-0 space-y-6">
            {content.content_type === "course" ? (
              <section className="md:hidden">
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
      {mobileDescriptionOpen && (
        <div
          className="fixed inset-0 z-[13000] flex flex-col overflow-hidden bg-white text-[#111111] md:hidden"
          role="dialog"
          aria-modal="true"
          aria-labelledby="creator-video-description-title"
        >
          <header className="flex min-h-[66px] shrink-0 items-center gap-3 border-b border-[#e7e7e7] px-4 pt-[env(safe-area-inset-top)]">
            <button
              type="button"
              onClick={() => setMobileDescriptionOpen(false)}
              aria-label="Volver al video"
              className="inline-flex size-10 shrink-0 items-center justify-center rounded-full text-[#171717] transition hover:bg-black/[.06]"
            >
              <ChevronLeft className="size-7" strokeWidth={2.2} />
            </button>
            <div className="min-w-0 flex-1">
              <h2 id="creator-video-description-title" className="line-clamp-2 break-words text-[15px] font-extrabold leading-5">{content.title}</h2>
            </div>
          </header>

          <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-[calc(28px+env(safe-area-inset-bottom))] pt-6">
            <section>
              <h3 className="text-[22px] font-black tracking-tight">Descripción</h3>
              <p className="mt-4 break-all whitespace-pre-wrap text-[15px] leading-[1.65] text-[#292929]">
                {content.description}
              </p>
            </section>

            <section className="mt-8 border-t border-[#e6e6e6] pt-6" aria-label="Información del video">
              <h3 className="text-[20px] font-black tracking-tight">Información del video</h3>
              <div className="mt-4 rounded-xl bg-[#f3f3f3] p-3">
                <p className="break-all text-sm font-extrabold leading-5 text-[#222]">{content.title}</p>
              </div>
              <div className="mt-5 space-y-4">
                <div className="flex min-w-0 items-center gap-3">
                  <img
                    src={content.creatorAvatarUrl || "/avatars/default-user.webp"}
                    alt=""
                    width={44}
                    height={44}
                    loading="lazy"
                    decoding="async"
                    className="size-11 shrink-0 rounded-full border border-[#e2e2e2] bg-[#f2f2f2] object-cover"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-extrabold">{content.creator_name || "Profesor PeakScore"}</p>
                    <Link href={"/canal/" + encodeURIComponent(content.creatorId)} onClick={() => setMobileDescriptionOpen(false)} className="text-xs font-semibold text-[#666] hover:underline">
                      @{content.creatorHandle.replace(/^@+/, "") || "usuario"}
                    </Link>
                  </div>
                </div>

                <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs font-semibold text-[#666]">
                  <span>{content.subject}</span>
                  {content.publishedAt && <span>Publicado {relativePublicationDate(content.publishedAt)}</span>}
                </div>
                {content.material_topic && (
                  <p className="text-xs leading-5 text-[#666]">Tema ICFES: {content.material_topic}</p>
                )}
              </div>
            </section>
          </main>
        </div>
      )}

      {classReviewOpen && (
        <CreatorClassReviewDialog
          onClose={closeClassReview}
          onSubmit={submitClassRating}
        />
      )}
    </main>
  );
}
