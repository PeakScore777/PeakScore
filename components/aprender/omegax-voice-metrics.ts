/**
 * Measurements of one spoken line, from the request to the end of playback.
 *
 * The class had two voice symptoms — sentences that went silent and
 * sentences that came out too fast — and no way to tell where each one
 * started. Every line now records its stages and ends with ONE reason, so
 * "the model produced no audio", "the audio stopped arriving", "the player
 * could not play it", "it was scheduled but not heard", "the student
 * interrupted", "the session closed" and "the fallback failed" are different
 * log lines. Generation speed (time to first chunk, gaps between chunks) and
 * playback speed (words per minute actually heard) are measured apart.
 *
 * No text of the line is logged: only counts and timings.
 */

export type VoiceEndReason =
  | "completed"
  | "no-audio"          // neither Live nor TTS produced anything
  | "stalled"           // Live audio stopped arriving mid-line
  | "player-failed"     // audio arrived but could not be scheduled/decoded
  | "not-heard"         // scheduled, yet nothing was audible
  | "interrupted"       // the student interrupted (intentional, not an error)
  | "session-closed"    // the Live session ended with the line in flight
  | "fallback-unavailable"
  | "fallback-failed"
  | "muted";

export type VoiceEngine = "live" | "tts" | "subtitles";

export type VoiceLineReport = {
  id: number;
  words: number;
  pace: number;
  targetWpm: number;
  engine: VoiceEngine;
  firstChunkMs: number | null;
  firstAudibleMs: number | null;
  chunks: number;
  bytes: number;
  maxChunkGapMs: number;
  estimatedSeconds: number;
  scheduledSeconds: number;
  playedSeconds: number;
  effectiveWpm: number | null;
  playbackRate: number;
  recovered: boolean;
  fallback: "none" | "used" | "unavailable" | "failed";
  reason: VoiceEndReason;
  /** Final state of the line and how much of its text was heard (omegax-line-state.ts). */
  state?: string;
  heardPercent?: number;
  /** Written reason why a completed line left something out. */
  truncated?: string;
  totalMs: number;
};

/** Words per minute of a calm teacher at pace 1 (the class's unit of pace). */
export const BASE_WPM = 130;

export function createVoiceLineMetrics(input: { id: number; words: number; pace: number; now?: () => number }) {
  const now = input.now ?? (() => performance.now());
  const started = now();
  let firstChunkAt: number | null = null;
  let firstAudibleAt: number | null = null;
  let lastChunkAt: number | null = null;
  let chunks = 0;
  let bytes = 0;
  let maxGap = 0;
  let scheduledSeconds = 0;
  let playedSeconds = 0;
  let engine: VoiceEngine = "subtitles";
  let playbackRate = 1;
  let recovered = false;
  let fallback: VoiceLineReport["fallback"] = "none";
  let report: VoiceLineReport | null = null;
  const targetWpm = BASE_WPM * input.pace;

  return {
    engine(value: VoiceEngine) { engine = value; },
    chunk(size: number) {
      const at = now();
      if (firstChunkAt === null) firstChunkAt = at;
      if (lastChunkAt !== null) maxGap = Math.max(maxGap, at - lastChunkAt);
      lastChunkAt = at;
      chunks += 1;
      bytes += size;
    },
    audible() { if (firstAudibleAt === null) firstAudibleAt = now(); },
    /** Added up: a line finished by another voice has two stretches of audio. */
    played(scheduled: number, heard: number) { scheduledSeconds += scheduled; playedSeconds += heard; },
    rate(value: number) { playbackRate = value; },
    recovered() { recovered = true; },
    fallback(value: VoiceLineReport["fallback"]) { fallback = value; },
    /** Ends the line once; later calls return the first report. */
    end(reason: VoiceEndReason, heard: { state?: string; heardPercent?: number; truncated?: string } = {}): VoiceLineReport {
      if (report) return report;
      const effectiveWpm = playedSeconds > 0.5 ? Math.round(input.words / (playedSeconds / 60)) : null;
      report = {
        id: input.id,
        words: input.words,
        pace: input.pace,
        targetWpm: Math.round(targetWpm),
        engine,
        firstChunkMs: firstChunkAt === null ? null : Math.round(firstChunkAt - started),
        firstAudibleMs: firstAudibleAt === null ? null : Math.round(firstAudibleAt - started),
        chunks,
        bytes,
        maxChunkGapMs: Math.round(maxGap),
        estimatedSeconds: Math.round((0.6 + input.words / (targetWpm / 60)) * 10) / 10,
        scheduledSeconds: Math.round(scheduledSeconds * 10) / 10,
        playedSeconds: Math.round(playedSeconds * 10) / 10,
        effectiveWpm,
        playbackRate: Math.round(playbackRate * 100) / 100,
        recovered,
        fallback,
        reason,
        ...heard,
        totalMs: Math.round(now() - started),
      };
      return report;
    },
  };
}

/**
 * Playback rate for a fallback (TTS) clip so it sounds at the SAME speed as
 * the rest of the class. The class used to play every TTS clip at
 * 0.95 × pace (1.43× at the default pace): the TTS voice already speaks at a
 * natural speed, so those lines — and the recovered tails of Live lines —
 * came out much faster than the Live voice around them. Now the clip's own
 * speed (words over its real duration) is compared with the target, and the
 * correction is kept small so a voice never jumps to an extreme speed.
 */
export function fallbackPlaybackRate(words: number, clipSeconds: number, pace: number): number {
  if (!(clipSeconds > 0.4) || words < 2) return 1;
  const clipWpm = words / (clipSeconds / 60);
  const target = BASE_WPM * pace;
  return Math.round(Math.min(1.2, Math.max(0.9, target / clipWpm)) * 100) / 100;
}

/** One log line per line spoken; warnings only for real failures. */
export function logVoiceLine(report: VoiceLineReport) {
  const failure = report.reason !== "completed" && report.reason !== "interrupted" && report.reason !== "muted";
  const payload = { ...report };
  if (failure) console.warn("[OmegaX Voice] line ended: " + report.reason, payload);
  else console.info("[OmegaX Voice] line " + report.reason, payload);
}
