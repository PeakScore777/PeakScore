/**
 * Campaign state: what the student has lived, as plain data that can be saved,
 * merged between devices and restored exactly. All transitions are pure.
 */
import { CHALLENGES, orderChallenges, maxPointsFor } from "./challenges";
import { getCase, planCases, CASE_AREAS, type CaseArea } from "./cases";
import { FINAL_RECORD, STORY_CHAPTERS, beatAt, nextBeatPosition } from "./story";
import {
  CAMPAIGN_MAX_SCORE,
  type CampaignState,
  type CaseRecord,
  type ChallengeRecord,
  type ChapterId,
  type NemesisEmotion,
} from "./types";

const MAX_MEMORY = 30;
const MAX_ATTEMPT_CHARS = 1500;
const MAX_SEEN = 200;

export function createCampaign(now = Date.now()): CampaignState {
  const order = orderChallenges();
  return {
    version: 1,
    seq: now,
    startedAt: now,
    updatedAt: now,
    phase: "story",
    introDone: false,
    chapterIndex: 0,
    beatIndex: 0,
    seenBeats: [],
    chaptersDone: [],
    emotion: "neutral",
    grudges: 0,
    challenges: {},
    challengeOrder: order,
    currentChallenge: null,
    score: 0,
    maxScore: CAMPAIGN_MAX_SCORE,
    argumentMemory: [],
    casePlan: planCases(now % 2_147_483_000),
    cases: {},
  };
}

/** The case that has to be faced before a chapter, or null if it is done (or the campaign is past it). */
export function pendingCase(state: CampaignState, before: number): string | null {
  const id = state.casePlan?.[before];
  if (!id || !getCase(id)) return null;
  return state.cases?.[id]?.completedAt ? null : id;
}

export function caseRecord(state: CampaignState, caseId: string): CaseRecord {
  return state.cases?.[caseId] ?? { caseId, stage: "accusation", picks: [[], []] };
}

/** Saves a case. When it closes, what the student defended joins the memory of the campaign. */
export function saveCase(state: CampaignState, record: CaseRecord, now = Date.now()): CampaignState {
  const clean: CaseRecord = { ...record, ...(record.defence ? { defence: record.defence.slice(0, MAX_ATTEMPT_CHARS) } : {}) };
  const closed = Boolean(clean.completedAt) && !state.cases?.[clean.caseId]?.completedAt;
  const argumentMemory = closed && clean.thesis ? [...state.argumentMemory, { challengeId: clean.caseId, position: clean.thesis.slice(0, 240), at: now }].slice(-MAX_MEMORY) : state.argumentMemory;
  const weak = closed && (clean.points ?? 0) < 45;
  return touch({ ...state, cases: { ...state.cases, [clean.caseId]: clean }, argumentMemory, grudges: Math.max(0, Math.min(6, state.grudges + (weak ? 1 : closed && (clean.points ?? 0) >= 80 ? -1 : 0))) }, now);
}

export type AreaProgress = { area: CaseArea; done: number; mean: number | null; hard: string[] };
/** What this student shows in each test of Saber 11: only from finished cases, apart from the points of the debates. */
export function areaProgress(state: Pick<CampaignState, "cases">): AreaProgress[] {
  return CASE_AREAS.map((area) => {
    const list = Object.values(state.cases ?? {}).filter((r) => r.completedAt && getCase(r.caseId)?.area === area);
    return { area, done: list.length, mean: list.length ? Math.round(list.reduce((a, r) => a + (r.points ?? 0), 0) / list.length) : null, hard: [...new Set(list.flatMap((r) => r.missed ?? []))].slice(0, 4) };
  });
}

const touch = (state: CampaignState, now: number): CampaignState => ({ ...state, seq: Math.max(state.seq + 1, now), updatedAt: now });

export function markIntroDone(state: CampaignState, now = Date.now()): CampaignState {
  return touch({ ...state, introDone: true }, now);
}

export function setEmotion(state: CampaignState, emotion: NemesisEmotion, now = Date.now()): CampaignState {
  if (state.emotion === emotion) return state;
  return touch({ ...state, emotion }, now);
}

/** A beat finished: remember it and move the cursor. At the end of the story the phase changes. */
export function completeBeat(state: CampaignState, beatId: string, now = Date.now()): CampaignState {
  const chapter = STORY_CHAPTERS[state.chapterIndex];
  const beat = chapter?.beats[state.beatIndex];
  if (!chapter || !beat || beat.id !== beatId) return state; // stale or duplicated event: ignore
  const seenBeats = state.seenBeats.includes(beatId) ? state.seenBeats : [...state.seenBeats, beatId].slice(-MAX_SEEN);
  const next = nextBeatPosition(state.chapterIndex, state.beatIndex);
  let chaptersDone = state.chaptersDone;
  if (!next || next.chapterIndex !== state.chapterIndex) {
    chaptersDone = chaptersDone.includes(chapter.id) ? chaptersDone : [...chaptersDone, chapter.id];
  }
  if (!next) {
    return touch({ ...state, seenBeats, chaptersDone, emotion: beat.emotion, phase: "challenges", currentChallenge: state.currentChallenge ?? firstOpenChallenge(state) }, now);
  }
  return touch({ ...state, seenBeats, chaptersDone, chapterIndex: next.chapterIndex, beatIndex: next.beatIndex, emotion: beat.emotion }, now);
}

export function firstOpenChallenge(state: Pick<CampaignState, "challenges" | "challengeOrder">): string | null {
  return state.challengeOrder.find((id) => !state.challenges[id]?.completedAt) ?? null;
}

export function currentBeat(state: CampaignState) {
  return beatAt(state.chapterIndex, state.beatIndex);
}

export function storyProgress(state: CampaignState): { done: number; total: number; ratio: number } {
  const total = STORY_CHAPTERS.reduce((sum, c) => sum + c.beats.length, 0);
  const done = state.seenBeats.length;
  return { done, total, ratio: total ? Math.min(1, done / total) : 0 };
}

export function recordedStatus(state: CampaignState): "intro" | "story" | "challenges" | "complete" {
  if (state.phase === "challenges") return firstOpenChallenge(state) ? "challenges" : "complete";
  if (!state.introDone) return "intro";
  return "story";
}

export function ensureChallengeRecord(state: CampaignState, challengeId: string): ChallengeRecord {
  const existing = state.challenges[challengeId];
  if (existing) return existing;
  return { challengeId, stage: "context", attempts: [], maxPoints: maxPointsFor(challengeId) };
}

export function saveChallenge(state: CampaignState, record: ChallengeRecord, now = Date.now()): CampaignState {
  const challenges = { ...state.challenges, [record.challengeId]: sanitizeRecord(record) };
  const score = recomputeScore({ ...state, challenges });
  return touch({ ...state, challenges, score, currentChallenge: state.currentChallenge ?? record.challengeId }, now);
}

function sanitizeRecord(record: ChallengeRecord): ChallengeRecord {
  return {
    ...record,
    attempts: record.attempts.slice(-3).map((a) => ({ ...a, text: a.text.slice(0, MAX_ATTEMPT_CHARS) })),
  };
}

export function recomputeScore(state: Pick<CampaignState, "challenges">): number {
  return Math.round(Object.values(state.challenges).reduce((sum, c) => sum + (c.completedAt ? c.points ?? 0 : 0), 0));
}

/** A challenge was judged: close it, add the points, remember the position, move to the next one. */
export function finishChallenge(
  state: CampaignState,
  record: ChallengeRecord,
  position: string,
  grudgeDelta: number,
  now = Date.now(),
): CampaignState {
  const closed: ChallengeRecord = sanitizeRecord({ ...record, stage: "verdict", completedAt: now });
  const challenges = { ...state.challenges, [closed.challengeId]: closed };
  const grudges = Math.max(0, Math.min(6, state.grudges + grudgeDelta));
  const argumentMemory = [
    ...state.argumentMemory,
    { challengeId: closed.challengeId, position: position.replace(/\s+/g, " ").slice(0, 240), at: now },
  ].slice(-MAX_MEMORY);
  const next: CampaignState = {
    ...state,
    challenges,
    grudges,
    argumentMemory,
    score: recomputeScore({ challenges }),
    emotion: closed.verdict?.emotion ?? state.emotion,
    currentChallenge: null,
  };
  next.currentChallenge = firstOpenChallenge(next);
  return touch(next, now);
}

export function isCampaignComplete(state: CampaignState): boolean {
  return state.challengeOrder.every((id) => Boolean(state.challenges[id]?.completedAt));
}

/** Records the player can read: those of the chapters heard in full, and the sealed one once every debate is over. */
export function unlockedRecords(state: Pick<CampaignState, "chaptersDone"> & Partial<Pick<CampaignState, "challengeOrder" | "challenges">>) {
  const list = STORY_CHAPTERS.filter((chapter) => state.chaptersDone.includes(chapter.id)).map((chapter) => ({
    chapterId: chapter.id as ChapterId,
    ...chapter.record,
    chapterTitle: chapter.title,
  }));
  if (state.challengeOrder?.length && state.challenges && state.challengeOrder.every((id) => Boolean(state.challenges?.[id]?.completedAt))) {
    list.push({ chapterId: "chosen" as ChapterId, ...FINAL_RECORD, chapterTitle: "La pregunta" });
  }
  return list;
}

export function lockedRecordCount(state: Pick<CampaignState, "chaptersDone">): number {
  return STORY_CHAPTERS.length - state.chaptersDone.length;
}

/** Plain-language status of the campaign for the lobby, taken from the real state. */
export function describeProgress(state: CampaignState | null): { label: string; detail: string } {
  if (!state) return { label: "PRIMER ACCESO", detail: "Sin campaña iniciada" };
  const story = storyProgress(state);
  if (state.phase === "challenges" || firstOpenChallenge(state) === null) {
    const done = Object.values(state.challenges).filter((c) => c.completedAt).length;
    return { label: done >= CHALLENGES.length ? "CAMPAÑA COMPLETADA" : "FASE DE DESAFÍOS", detail: `${done}/${CHALLENGES.length} desafíos · ${state.score}/${state.maxScore}` };
  }
  if (!state.introDone) return { label: "ACTIVACIÓN PENDIENTE", detail: "Introducción sin ver" };
  const chapter = STORY_CHAPTERS[state.chapterIndex];
  return { label: `CAPÍTULO ${state.chapterIndex + 1} · ${chapter?.title.toUpperCase() ?? ""}`, detail: `${story.done}/${story.total} escenas vistas` };
}

/**
 * Newest copy wins, but never silently drops progress: if both copies advanced
 * differently, the one that has seen more of the story and scored more is kept.
 */
export function mergeCampaigns(a: CampaignState | null, b: CampaignState | null): CampaignState | null {
  if (!a) return b;
  if (!b) return a;
  if (a.startedAt !== b.startedAt) return a.startedAt > b.startedAt ? a : b; // a different (new) campaign supersedes
  const progress = (s: CampaignState) => s.seenBeats.length + Object.values(s.challenges).filter((c) => c.completedAt).length * 100;
  if (progress(a) !== progress(b)) return progress(a) > progress(b) ? a : b;
  return a.seq >= b.seq ? a : b;
}

/**
 * A save made with an earlier edition of the story or of the debates still
 * opens: finished debates keep their points, retired ones give way to the new,
 * and a scene that no longer exists becomes the last one of its chapter.
 */
export function normalizeCampaign(state: CampaignState): CampaignState {
  const known = new Set(orderChallenges());
  const finished = state.challengeOrder.filter((id) => state.challenges[id]?.completedAt);
  const kept = finished.filter((id) => known.has(id) || finished.length <= CHALLENGES.length);
  const pending = orderChallenges().filter((id) => !kept.includes(id));
  const challengeOrder = [...kept, ...pending].slice(0, CHALLENGES.length);
  const challenges = Object.fromEntries(Object.entries(state.challenges).filter(([id, c]) => challengeOrder.includes(id) && (known.has(id) || c.completedAt)));
  const chapterIndex = Math.min(state.chapterIndex, STORY_CHAPTERS.length - 1);
  const next = { ...state, chapterIndex, beatIndex: Math.min(state.beatIndex, STORY_CHAPTERS[chapterIndex].beats.length - 1), challengeOrder, challenges };
  // campaigns from before the cases get a plan; the chapters already heard are not asked for again
  if (!state.casePlan?.length || state.casePlan.length !== STORY_CHAPTERS.length || !state.casePlan.every((id) => getCase(id))) next.casePlan = planCases(state.startedAt % 2_147_483_000);
  next.cases = Object.fromEntries(Object.entries(state.cases ?? {}).filter(([id, r]) => getCase(id) && Array.isArray(r?.picks)));
  next.currentChallenge = state.phase === "challenges" ? firstOpenChallenge(next) : null;
  next.score = recomputeScore(next);
  return JSON.stringify(next) === JSON.stringify(state) ? state : next;
}

export function isValidCampaign(value: unknown): value is CampaignState {
  if (!value || typeof value !== "object") return false;
  const s = value as Partial<CampaignState>;
  return (
    s.version === 1 &&
    typeof s.seq === "number" &&
    typeof s.startedAt === "number" &&
    typeof s.chapterIndex === "number" &&
    s.chapterIndex >= 0 &&
    s.chapterIndex < STORY_CHAPTERS.length &&
    typeof s.beatIndex === "number" &&
    s.beatIndex >= 0 &&
    Array.isArray(s.seenBeats) &&
    Array.isArray(s.chaptersDone) &&
    Array.isArray(s.challengeOrder) &&
    typeof s.challenges === "object" &&
    s.challenges !== null &&
    typeof s.score === "number"
  );
}
