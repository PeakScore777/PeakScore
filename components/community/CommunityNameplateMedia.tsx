"use client";

import { useEffect, useRef, useState } from "react";

export type CommunityNameplateAsset = {
  id: string;
  name: string;
  assetUrl: string;
  previewUrl: string;
  metadata: Record<string, unknown>;
};

/**
 * Animated nameplate media is only decoded while it is close to the viewport.
 * The source videos are black-backed; screen blending removes the black field
 * while retaining the highlights and texture of the hands.
 */
export default function CommunityNameplateMedia({
  src,
  title,
  compact = false,
  eager = false,
  metadata,
}: {
  src: string;
  title: string;
  compact?: boolean;
  eager?: boolean;
  metadata?: Record<string, unknown>;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const trimStart = typeof metadata?.trimStartSeconds === "number" && Number.isFinite(metadata.trimStartSeconds)
    ? Math.max(0, metadata.trimStartSeconds) : 0;
  const trimEnd = typeof metadata?.trimEndSeconds === "number" && Number.isFinite(metadata.trimEndSeconds)
    ? Math.max(trimStart + 0.1, metadata.trimEndSeconds) : Number.POSITIVE_INFINITY;
  const cropX = typeof metadata?.cropX === "number" && Number.isFinite(metadata.cropX)
    ? Math.min(100, Math.max(0, metadata.cropX)) : 50;
  const cropY = typeof metadata?.cropY === "number" && Number.isFinite(metadata.cropY)
    ? Math.min(100, Math.max(0, metadata.cropY)) : 80;
  const cropZoom = typeof metadata?.cropZoom === "number" && Number.isFinite(metadata.cropZoom)
    ? Math.min(2.5, Math.max(1, metadata.cropZoom)) : 1;
  const [nearViewport, setNearViewport] = useState(false);
  const shouldLoadMedia = eager || nearViewport;

  useEffect(() => {
    const video = videoRef.current;
    if (!video || eager) return;

    if (typeof IntersectionObserver === "undefined") {
      const frame = window.requestAnimationFrame(() => setNearViewport(true));
      return () => window.cancelAnimationFrame(frame);
    }

    const observer = new IntersectionObserver((entries) => {
      const visible = entries.some((entry) => entry.isIntersecting);
      setNearViewport(visible);
      if (!visible) {
        video.pause();
        try { video.currentTime = trimStart; } catch { /* Metadata may not be loaded yet. */ }
      }
    }, { rootMargin: compact ? "48px 0px" : "120px 0px", threshold: 0.01 });

    observer.observe(video);
    return () => {
      observer.disconnect();
      video.pause();
    };
  }, [compact, eager, trimStart]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (!shouldLoadMedia) {
      video.pause();
      return;
    }
    video.muted = true;
    video.defaultMuted = true;
    video.volume = 0;
    void video.play().catch(() => undefined);
  }, [shouldLoadMedia, src, trimStart]);

  return (
    <video
      ref={videoRef}
      className={"ps-community-nameplate-media" + (compact ? " is-compact" : "")}
      src={shouldLoadMedia ? src : undefined}
      autoPlay
      muted
      loop
      playsInline
      preload={shouldLoadMedia ? "metadata" : "none"}
      disablePictureInPicture
      aria-label={"Firma visual animada: " + title}
      aria-hidden="true"
      style={{
        position: "absolute",
        zIndex: 0,
        left: "50%",
        top: "50%",
        width: compact ? "calc(100% + 46px)" : "calc(100% + 70px)",
        height: "auto",
        aspectRatio: "120 / 31",
        objectFit: "cover",
        objectPosition: cropX + "% " + cropY + "%",
        transform: "translate(-50%, -50%) scale(" + cropZoom + ")",
        mixBlendMode: "screen",
        pointerEvents: "none",
        filter: "drop-shadow(0 1px 2px rgb(0 0 0 / 28%))",
      }}
      onLoadedMetadata={(event) => {
        const video = event.currentTarget;
        video.muted = true;
        video.defaultMuted = true;
        video.volume = 0;
        if (nearViewport) {
          if (Number.isFinite(video.duration) && video.duration > trimStart) {
            try { video.currentTime = Math.min(trimStart, Math.max(0, video.duration - 0.05)); } catch { /* Wait for seekable data. */ }
          }
          if (video.paused) void video.play().catch(() => undefined);
        }
      }}
      onTimeUpdate={(event) => {
        const video = event.currentTarget;
        const end = Math.min(trimEnd, Number.isFinite(video.duration) ? video.duration : trimEnd);
        if (video.currentTime >= end - 0.04) {
          try {
            video.currentTime = Math.min(trimStart, Math.max(0, end - 0.1));
            if (nearViewport) void video.play().catch(() => undefined);
          } catch { /* The browser may be switching media segments. */ }
        }
      }}
      onCanPlay={(event) => {
        const video = event.currentTarget;
        if (nearViewport && video.paused) void video.play().catch(() => undefined);
      }}
    />
  );
}
