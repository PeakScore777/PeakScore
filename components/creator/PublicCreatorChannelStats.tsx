"use client";

import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { supabase } from "@/lib/supabase/browser";
import { formatSocialCount } from "@/lib/format-social-count";

type PublicChannelMetricKind = "followers" | "likes" | "videos" | "views";

function PublicChannelMetricIcon({ kind }: { kind: PublicChannelMetricKind }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      className="size-[18px] shrink-0"
      fill="#050505"
      stroke="#ffffff"
      strokeWidth={1.65}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {kind === "followers" ? (
        <>
          <circle cx="7" cy="6" r="2.65" />
          <circle cx="14" cy="6.5" r="2.25" />
          <path d="M1.8 16.7c.25-3.1 2.05-5.05 5.15-5.05s4.9 1.95 5.15 5.05H1.8Z" />
          <path d="M11.1 12.2c.75-.75 1.7-1.12 2.9-1.12 2.35 0 3.9 1.55 4.15 4.45h-5.1" />
        </>
      ) : kind === "likes" ? (
        <path d="M7.2 9.1 10.7 3c.45-.8 1.65-.55 1.75.35l.18 3.35h3.25c1.25 0 2.05 1.15 1.65 2.3l-2.05 6.05c-.3.9-1.05 1.35-2.05 1.35H7.2M3 8.3h4.2v8.1H3z" />
      ) : kind === "videos" ? (
        <>
          <path d="M2 6.8h16v10.3H2z" />
          <path d="M2.5 2.8 18 5.1l-.75 3.2L1.9 6z" />
          <path d="m5 3.2 2.4 3.2M10.2 4l2.4 3.2M15.2 4.7l2.1 2.8" />
        </>
      ) : (
        <>
          <path d="M1.4 10s3.05-5.2 8.6-5.2 8.6 5.2 8.6 5.2-3.05 5.2-8.6 5.2S1.4 10 1.4 10Z" />
          <circle cx="10" cy="10" r="2.55" />
        </>
      )}
    </svg>
  );
}

type ChannelStats = {
  followers: number;
  likes: number;
  videos: number;
  views: number;
};

function RollingStatNumber({ value }: { value: number }) {
  const reduceMotion = useReducedMotion();
  const safeValue = Number.isFinite(value) ? Math.max(0, Math.trunc(value)) : 0;
  const formatted = formatSocialCount(safeValue);
  const [frame, setFrame] = useState({ previous: formatted, current: formatted, previousValue: safeValue, currentValue: safeValue, revision: 0 });

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- preserve the outgoing digits for the count-transition animation.
    setFrame((current) => current.current === formatted
      ? current.currentValue === safeValue ? current : { ...current, currentValue: safeValue }
      : {
          previous: current.current,
          current: formatted,
          previousValue: current.currentValue,
          currentValue: safeValue,
          revision: current.revision + 1,
        });
  }, [formatted, safeValue]);

  if (reduceMotion) return <span className="tabular-nums">{frame.current}</span>;

  const oldDigits = Array.from(frame.previous).filter((character) => /\d/.test(character)).reverse().map(Number);
  const characters = Array.from(frame.current);
  const previousAt = new Map<number, number>();
  let previousIndex = 0;
  for (let index = characters.length - 1; index >= 0; index -= 1) {
    if (!/\d/.test(characters[index])) continue;
    const digit = Number(characters[index]);
    previousAt.set(index, oldDigits[previousIndex] ?? (digit + 9) % 10);
    previousIndex += 1;
  }

  const direction: 1 | -1 = safeValue >= frame.previousValue ? 1 : -1;
  let ordinal = 0;

  return (
    <span className="inline-flex h-[1em] flex-nowrap items-center whitespace-nowrap leading-none tabular-nums" aria-label={frame.current} aria-live="polite" aria-atomic="true">
      {characters.map((character, index) => {
        if (!/\d/.test(character)) return <span aria-hidden="true" key={"separator-" + index} className="inline-flex h-[1em] flex-none items-center leading-none">{character}</span>;
        const position = ordinal++;
        const from = previousAt.get(index) ?? (Number(character) + 9) % 10;
        const to = Number(character);
        if (from === to) return <span aria-hidden="true" key={"static-" + index} className="inline-flex h-[1em] flex-none items-center leading-none">{character}</span>;

        const distance = direction === 1 ? (to - from + 10) % 10 : (from - to + 10) % 10;
        const steps = distance === 0 ? 0 : 10 + distance;
        const reel = Array.from({ length: steps + 1 }, (_, step) => (from + step * direction + 20) % 10);
        return (
          <span key={"reel-" + frame.revision + "-" + index} aria-hidden="true"
            className="relative inline-flex h-[1em] flex-none items-center justify-center overflow-hidden align-middle"
            style={{ width: "0.62em", height: "1em", lineHeight: "1em" }}>
            <motion.span
              initial={{ y: 0 }}
              // The digit strip always moves upward to bring the target reel cell into view.
              // `direction` changes the reel order, not the transform direction.
              animate={{ y: "-" + steps + "em" }}
              transition={{ duration: 0.62 + Math.min(distance, 5) * 0.035, delay: Math.min(0.14, position * 0.026), ease: [0.12, 0.82, 0.16, 1] }}
              className="absolute left-0 top-0 flex flex-col"
              style={{ lineHeight: "1em", willChange: "transform" }}>
              {reel.map((digit, reelIndex) => (
                <span key={reelIndex} className="block shrink-0 text-center"
                  style={{ width: "0.62em", height: "1em", lineHeight: "1em" }}>{digit}</span>
              ))}
            </motion.span>
          </span>
        );
      })}
    </span>
  );
}

export default function PublicCreatorChannelStats({
  creatorId,
  initialStats,
}: {
  creatorId: string;
  initialStats: ChannelStats;
}) {
  const [stats, setStats] = useState<ChannelStats>(initialStats);

  useEffect(() => {
    let disposed = false;
    let channel: ReturnType<typeof supabase.channel> | null = null;

    const refresh = async () => {
      const { data, error } = await supabase.rpc("get_public_creator_channel_stats", {
        p_creator_id: creatorId,
      });
      if (disposed || error || !data || typeof data !== "object") return;
      const row = data as Partial<Record<keyof ChannelStats, number | string | null>>;
      setStats({
        followers: Math.max(0, Number(row.followers ?? 0)),
        likes: Math.max(0, Number(row.likes ?? 0)),
        videos: Math.max(0, Number(row.videos ?? 0)),
        views: Math.max(0, Number(row.views ?? 0)),
      });
    };

    void refresh();
    void supabase.realtime.setAuth().then(() => {
      if (disposed) return;
      channel = supabase
        .channel("creator-channel:" + creatorId, { config: { private: true } })
        .on("broadcast", { event: "followers_updated" }, () => { void refresh(); })
        .on("broadcast", { event: "channel_stats_updated" }, () => { void refresh(); })
        .subscribe();
    }).catch((error) => {
      console.warn("[PublicCreatorChannelStats] Could not authorize channel statistics.", error);
    });

    return () => {
      disposed = true;
      if (channel) void supabase.removeChannel(channel);
    };
  }, [creatorId]);

  return (
    <div className="mt-2 flex w-full min-w-0 flex-nowrap items-center gap-x-2 whitespace-nowrap text-[11px] font-semibold text-white/80 sm:w-auto sm:flex-wrap sm:gap-x-4 sm:gap-y-2" aria-label="Estadísticas del canal">
      <span className="inline-flex min-w-0 shrink-0 items-center gap-1" aria-label={stats.followers.toLocaleString("es-CO") + " seguidores"} title="Seguidores">
        <PublicChannelMetricIcon kind="followers" />
        <RollingStatNumber value={stats.followers} />
      </span>
      <span className="inline-flex min-w-0 shrink-0 items-center gap-1" aria-label={stats.likes.toLocaleString("es-CO") + " likes"} title="Me gusta">
        <PublicChannelMetricIcon kind="likes" />
        <RollingStatNumber value={stats.likes} />
      </span>
      <span className="inline-flex min-w-0 shrink-0 items-center gap-1" aria-label={stats.videos.toLocaleString("es-CO") + " videos"} title="Videos">
        <PublicChannelMetricIcon kind="videos" />
        <RollingStatNumber value={stats.videos} />
      </span>
      <span className="inline-flex min-w-0 shrink-0 items-center gap-1" aria-label={stats.views.toLocaleString("es-CO") + " vistas"} title="Vistas">
        <PublicChannelMetricIcon kind="views" />
        <RollingStatNumber value={stats.views} />
      </span>
    </div>
  );
}
