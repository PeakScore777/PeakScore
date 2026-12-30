"use client";

/** /dev/nemesis/lobby?save=none|chapter|debates&tier=high — the real lobby with a sample save in memory. */
import { useEffect, useState } from "react";
import Lobby from "@/components/nemesis/Lobby";
import { completeBeat, createCampaign, markIntroDone } from "@/lib/nemesis/campaign";
import { ALL_STORY_BEATS } from "@/lib/nemesis/story";
import type { QualityTier } from "@/lib/nemesis/quality";
import type { CampaignState } from "@/lib/nemesis/types";

function sample(kind: string | null): CampaignState | null {
  if (!kind || kind === "none") return null;
  let c = markIntroDone(createCampaign());
  const n = kind === "debates" ? ALL_STORY_BEATS.length : 17;
  for (const b of ALL_STORY_BEATS.slice(0, n)) c = completeBeat(c, b.id);
  return { ...c, emotion: "neutral" };
}

export default function LobbyBench() {
  const [q, setQ] = useState<URLSearchParams | null>(null);
  useEffect(() => {
    const id = window.setTimeout(() => setQ(new URLSearchParams(window.location.search)), 0);
    return () => window.clearTimeout(id);
  }, []);
  if (!q) return null;
  const log = (what: string) => () => console.info(`[lobby] ${what}`);
  return <Lobby campaign={sample(q.get("save"))} loading={false} saveStatus="local-only" tier={(q.get("tier") as QualityTier) ?? "high"} audio={null} onContinue={log("continue")} onNew={log("new")} onExit={log("exit")} />;
}
