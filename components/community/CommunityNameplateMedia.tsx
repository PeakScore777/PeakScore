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
}: {
  src: string;
  title: string;
  compact?: boolean;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [nearViewport, setNearViewport] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    if (typeof IntersectionObserver === "undefined") {
      setNearViewport(true);
      return;
    }

    const observer = new IntersectionObserver((entries) => {
      const visible = entries.some((entry) => entry.isIntersecting);
      setNearViewport(visible);
      if (!visible) {
        video.pause();
        try { video.currentTime = 0; } catch { /* Metadata may not be loaded yet. */ }
      }
    }, { rootMargin: compact ? "48px 0px" : "120px 0px", threshold: 0.01 });

    observer.observe(video);
    return () => {
      observer.disconnect();
      video.pause();
    };
  }, [compact]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (!nearViewport) {
      video.pause();
      return;
    }
    video.muted = true;
    video.defaultMuted = true;
    video.volume = 0;
    void video.play().catch(() => undefined);
  }, [nearViewport, src]);

  return (
    <video
      ref={videoRef}
      className={"ps-community-nameplate-media" + (compact ? " is-compact" : "")}
      src={nearViewport ? src : undefined}
      autoPlay
      muted
      loop
      playsInline
      preload={nearViewport ? "metadata" : "none"}
      disablePictureInPicture
      aria-label={"Placa de identificación animada: " + title}
      aria-hidden="true"
      style={{
        position: "absolute",
        zIndex: 0,
        inset: compact ? "-13px -20px" : "-24px -34px",
        width: compact ? "calc(100% + 40px)" : "calc(100% + 68px)",
        height: compact ? "calc(100% + 26px)" : "calc(100% + 48px)",
        objectFit: "cover",
        objectPosition: compact ? "center 72%" : "center 70%",
        transform: compact ? "scale(1.08)" : "scale(1.12)",
        transformOrigin: "center 72%",
        mixBlendMode: "screen",
        pointerEvents: "none",
        filter: "drop-shadow(0 1px 2px rgb(0 0 0 / 28%))",
      }}
      onLoadedMetadata={(event) => {
        const video = event.currentTarget;
        video.muted = true;
        video.defaultMuted = true;
        video.volume = 0;
        if (nearViewport && video.paused) void video.play().catch(() => undefined);
      }}
      onCanPlay={(event) => {
        const video = event.currentTarget;
        if (nearViewport && video.paused) void video.play().catch(() => undefined);
      }}
    />
  );
}
