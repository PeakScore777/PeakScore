"use client";

/**
 * /dev/nemesis/play?at=lobby|intro|<beat id>|case|debate&case=<id>&stage=<stage>&tier=low&debate=<id>|final — the whole
 * experience without a session. Saves stay in this browser; the debate answers
 * with the local evaluator because the API needs a real account.
 */
import { useEffect, useState } from "react";
import NemesisExperience from "@/components/nemesis/NemesisExperience";
import { completeBeat, createCampaign, markIntroDone, saveCase } from "@/lib/nemesis/campaign";
import { evaluateCase } from "@/lib/nemesis/case-evaluation";
import { getCase } from "@/lib/nemesis/cases";
import { extractThesis } from "@/lib/nemesis/evaluation";
import type { FetchLike } from "@/lib/nemesis/persistence";
import type { QualityTier } from "@/lib/nemesis/quality";
import { ALL_STORY_BEATS } from "@/lib/nemesis/story";
import type { CampaignState, CaseStage } from "@/lib/nemesis/types";

const offline: FetchLike = async () => ({ ok: false, status: 503, json: async () => ({ error: "NO_TABLE" }) });

function build(at: string, debate: string | null, caseId: string | null, stage: string | null): { start: "lobby" | "room"; seed?: CampaignState | null } {
  if (at === "lobby") return { start: "lobby" };
  let c = createCampaign();
  if (at === "intro") return { start: "room", seed: c };
  c = markIntroDone(c);
  if (at === "case") {
    const file = getCase(caseId) ?? getCase("precio-del-progreso");
    if (!file) return { start: "room", seed: c };
    c = { ...c, casePlan: [file.id, ...(c.casePlan ?? []).slice(1)] };
    const said = "Compararía el nivel del agua antes y después con otra cuenca donde no hubo vía, y descontaría el efecto de la lluvia, porque una coincidencia no demuestra la causa.";
    const later = stage && stage !== "accusation" && stage !== "evidence" && stage !== "question";
    const picks: [number[], number[]] = [later ? [file.question.correct] : [], stage === "resolution" ? [(file.deepen.question.correct + 1) % 4, file.deepen.question.correct] : []];
    const done = evaluateCase(file, picks, said);
    return { start: "room", seed: saveCase(c, { caseId: file.id, stage: (stage as CaseStage | null) ?? "accusation", picks, ...(later && stage !== "defence" ? { defence: said, thesis: extractThesis(said), counter: file.ideas[2].counter } : {}), ...(stage === "resolution" ? { scores: done.scores, points: done.points } : {}) }) };
  }
  // the bench jumps straight to a line of the story: the cases on the way count as done
  c = { ...c, cases: Object.fromEntries((c.casePlan ?? []).map((id) => [id, { caseId: id, stage: "resolution" as const, picks: [[], []] as [number[], number[]], points: 70, completedAt: 1 }])) };
  for (const b of ALL_STORY_BEATS) {
    if (b.id === at) return { start: "room", seed: c };
    c = completeBeat(c, b.id);
  }
  if (debate === "final") for (const id of c.challengeOrder) c = { ...c, challenges: { ...c.challenges, [id]: { challengeId: id, stage: "verdict", attempts: [], maxPoints: 50, points: 34, completedAt: 1 } }, score: 340, currentChallenge: null };
  else if (debate && c.challengeOrder.includes(debate)) c = { ...c, currentChallenge: debate };
  return { start: "room", seed: c };
}

export default function PlayBench() {
  const [q, setQ] = useState<{ plan: ReturnType<typeof build>; tier?: QualityTier } | null>(null);
  useEffect(() => {
    const id = window.setTimeout(() => {
      const p = new URLSearchParams(window.location.search);
      setQ({ plan: build(p.get("at") ?? "lobby", p.get("debate"), p.get("case"), p.get("stage")), tier: (p.get("tier") as QualityTier | null) ?? undefined });
    }, 0);
    return () => window.clearTimeout(id);
  }, []);
  return q ? <NemesisExperience userId="dev-bench" start={q.plan.start} seed={q.plan.seed} fetchImpl={offline} tier={q.tier} /> : null;
}
