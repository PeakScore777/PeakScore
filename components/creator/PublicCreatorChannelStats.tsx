"use client";

import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { supabase } from "@/lib/supabase/browser";

type ChannelStats = {
  followers: number;
  likes: number;
  videos: number;
  views: number;
};

function RollingStatNumber({ value }: { value: number }) {
  const reduceMotion = useReducedMotion();
  const safeValue = Number.isFinite(value) ? Math.max(0, Math.trunc(value)) : 0;
  const formatted = safeValue.toLocaleString("es-CO");
  const [frame, setFrame] = useState({ previous: formatted, current: formatted, revision: 0 });

  useEffect(() => {
    setFrame((current) => current.current === formatted
      ? current
      : { previous: current.current, current: formatted, revision: current.revision + 1 });
  }, [formatted]);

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

  const previousValue = Number(frame.previous.replace(/\D/g, "")) || 0;
  const direction: 1 | -1 = safeValue >= previousValue ? 1 : -1;
  let ordinal = 0;

  return (
    <span className="inline-flex items-baseline whitespace-nowrap tabular-nums" aria-label={frame.current} aria-live="polite" aria-atomic="true">
      {characters.map((character, index) => {
        if (!/\d/.test(character)) return <span aria-hidden="true" key={"separator-" + index}>{character}</span>;
        const position = ordinal++;
        const from = previousAt.get(index) ?? (Number(character) + 9) % 10;
        const to = Number(character);
        if (from === to) return <span aria-hidden="true" key={"static-" + index}>{character}</span>;

        const distance = direction === 1 ? (to - from + 10) % 10 : (from - to + 10) % 10;
        const steps = distance === 0 ? 0 : 10 + distance;
        const reel = Array.from({ length: steps + 1 }, (_, step) => (from + step * direction + 20) % 10);
        return (
          <span key={"reel-" + frame.revision + "-" + index} aria-hidden="true"
            className="relative inline-block align-baseline overflow-hidden"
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
    <p className="mt-2 inline-flex flex-wrap items-center gap-x-1 text-[11px] font-semibold text-white/55">
      <RollingStatNumber value={stats.followers} /> seguidores
      <span aria-hidden="true">·</span>
      <RollingStatNumber value={stats.likes} /> likes
      <span aria-hidden="true">·</span>
      <RollingStatNumber value={stats.videos} /> videos
      <span aria-hidden="true">·</span>
      <RollingStatNumber value={stats.views} /> vistas
    </p>
  );
}
