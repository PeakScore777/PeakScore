"use client";

/**
 * /dev/nemesis/play?at=lobby|intro|<beat id>|debate&tier=low&debate=<id>|final — the whole
 * experience without a session. Saves stay in this browser; the debate answers
 * with the local evaluator because the API needs a real account.
 */
import { useEffect, useState } from "react";
import NemesisExperience from "@/components/nemesis/NemesisExperience";
import { completeBeat, createCampaign, markIntroDone } from "@/lib/nemesis/campaign";
import type { FetchLike } from "@/lib/nemesis/persistence";
import type { QualityTier } from "@/lib/nemesis/quality";
import { ALL_STORY_BEATS } from "@/lib/nemesis/story";
import type { CampaignState } from "@/lib/nemesis/types";

const offline: FetchLike = async () => ({ ok: false, status: 503, json: async () => ({ error: "NO_TABLE" }) });

function build(at: string, debate: string | null): { start: "lobby" | "room" | "debate"; seed?: CampaignState | null } {
  if (at === "lobby") return { start: "lobby" };
  let c = createCampaign();
  if (at === "intro") return { start: "room", seed: c };
  c = markIntroDone(c);
  for (const b of ALL_STORY_BEATS) {
    if (b.id === at) return { start: "room", seed: c };
    c = completeBeat(c, b.id);
  }
  if (debate === "final") for (const id of c.challengeOrder) c = { ...c, challenges: { ...c.challenges, [id]: { challengeId: id, stage: "verdict", attempts: [], maxPoints: 50, points: 34, completedAt: 1 } }, score: 340, currentChallenge: null };
  else if (debate && c.challengeOrder.includes(debate)) c = { ...c, currentChallenge: debate };
  return { start: "debate", seed: c };
}

export default function PlayBench() {
  const [q, setQ] = useState<{ plan: ReturnType<typeof build>; tier?: QualityTier } | null>(null);
  useEffect(() => {
    const id = window.setTimeout(() => {
      const p = new URLSearchParams(window.location.search);
      setQ({ plan: build(p.get("at") ?? "lobby", p.get("debate")), tier: (p.get("tier") as QualityTier | null) ?? undefined });
    }, 0);
    return () => window.clearTimeout(id);
  }, []);
  return q ? <NemesisExperience userId="dev-bench" start={q.plan.start} seed={q.plan.seed} fetchImpl={offline} tier={q.tier} /> : null;
}
