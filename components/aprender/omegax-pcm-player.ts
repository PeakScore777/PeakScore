"use client";

import { tapVoice } from "@/components/aprender/omegax-voice-tap";

/**
 * Progressive playback of Gemini Live audio (16-bit PCM, mono, 24 kHz by
 * default). Each chunk is scheduled on the Web Audio clock as soon as it
 * arrives, so the teacher starts speaking after the first ~250 ms of audio
 * instead of after the whole sentence was generated.
 *
 * Ordering: chunks are scheduled back to back on one timeline (`nextTime`),
 * in the order received; nothing is dropped or played twice. A short gain
 * ramp at the very start and end avoids clicks.
 */

/** A line being read by Gemini Live; chunks keep arriving while it plays. */
export interface OmegaXAudioStream {
  /** PCM chunks received so far, in order. */
  readonly chunks: Uint8Array[];
  readonly sampleRate: number;
  /** True once the provider finished the line (or gave up on it). */
  readonly done: boolean;
  /**
   * Byte offset where playback must stop. Set when the provider started
   * repeating the sentence: audio past this point is already scheduled but has
   * not been heard yet, so it is cancelled before it reaches the speakers.
   */
  readonly limitBytes?: number | null;
  /** Subscribe to new chunks and to completion. Returns an unsubscribe. */
  subscribe(listener: () => void): () => void;
}

export interface PcmPlaybackHandle {
  stop(): void;
}

const PREBUFFER_SECONDS = 0.25;
const SAFETY_LEAD_SECONDS = 0.04;

let sharedContext: AudioContext | null = null;

function context(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!sharedContext) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    sharedContext = new Ctor({ latencyHint: "interactive" });
  }
  return sharedContext;
}

/** Pause / resume the class voice exactly where it is (the audio clock stops). */
export function pauseOmegaXAudio() {
  const ctx = sharedContext;
  if (ctx && ctx.state === "running") void ctx.suspend().catch(() => undefined);
}

export function resumeOmegaXAudio() {
  const ctx = context();
  if (ctx && ctx.state === "suspended") void ctx.resume().catch(() => undefined);
}

/** Call from a user gesture (Start, mic, send) so the browser lets audio play. */
export function unlockOmegaXAudio() {
  const ctx = context();
  if (ctx && ctx.state === "suspended") void ctx.resume().catch(() => undefined);
}

function toFloat32(bytes: Uint8Array): Float32Array<ArrayBuffer> {
  const samples = Math.floor(bytes.byteLength / 2);
  const view = new DataView(bytes.buffer, bytes.byteOffset, samples * 2);
  const out = new Float32Array(new ArrayBuffer(samples * 4));
  for (let i = 0; i < samples; i += 1) out[i] = view.getInt16(i * 2, true) / 32768;
  return out;
}

/**
 * Plays a stream progressively.
 * - onStart: the first sample is actually audible (not when it was requested).
 * - onProgress: fraction (0..1) of the line already heard, for subtitles.
 * - onEnd: every scheduled sample finished, or the stream ended with no audio.
 */
export function playPcmStream(
  stream: OmegaXAudioStream,
  callbacks: { onStart: () => void; onProgress: (fraction: number) => void; onEnd: (heardAnything: boolean, played?: { scheduledSeconds: number; playedSeconds: number }) => void; estimateSeconds: number },
): PcmPlaybackHandle | null {
  const ctx = context();
  if (!ctx) return null;
  if (ctx.state === "suspended") void ctx.resume().catch(() => undefined);

  const gain = ctx.createGain();
  gain.connect(ctx.destination);
  // A second branch that only listens: the face reads the last instants of what is really being heard.
  const ear = ctx.createAnalyser(); ear.fftSize = 1024; gain.connect(ear);
  const heardNow = new Float32Array(ear.fftSize);
  let untap = () => undefined as void;
  type Span = { source: AudioBufferSourceNode; start: number; end: number; startByte: number; endByte: number };
  let spans: Span[] = [];
  let consumed = 0;
  let consumedBytes = 0;
  let nextTime = 0;
  let started = false;
  let stopped = false;
  let ended = false;
  let limited = false;
  let startTimer = 0;
  let progressTimer = 0;

  const totalScheduled = () => spans.reduce((sum, span) => sum + (span.end - span.start), 0);
  const heard = () => spans.reduce((sum, span) => sum + Math.max(0, Math.min(ctx.currentTime, span.end) - span.start), 0);

  /** Length of the whole line: what was received once it is complete, the estimate while it is still arriving. */
  const expected = () => stream.done ? totalScheduled() : Math.max(totalScheduled(), callbacks.estimateSeconds);

  const finish = () => {
    if (ended) return;
    ended = true;
    untap();
    window.clearTimeout(startTimer);
    window.clearTimeout(endWatch);
    window.clearInterval(progressTimer);
    unsubscribe();
    // Only a line that reached its end was heard whole. A line that is stopped keeps the place it was in: reporting "100 %" here made
    // the class believe that a sentence cut by the student had been heard to its end, and the rest of it was lost.
    if (stopped) { const total = expected(); if (spans.length && total > 0) callbacks.onProgress(Math.min(1, heard() / total)); }
    else callbacks.onProgress(1);
    // Scheduled vs actually played seconds: "scheduled but not heard" and a
    // line cut short are told apart in the voice metrics.
    callbacks.onEnd(spans.length > 0, { scheduledSeconds: totalScheduled(), playedSeconds: heard() });
    try { gain.disconnect(); ear.disconnect(); } catch { /* already disconnected */ }
  };

  // Ends on the audio clock, not on wall time: while the class is paused the
  // context is suspended, the clock stops, and the line does not "finish"
  // early (which would let the next sentence overlap it on resume).
  let endWatch = 0;
  const maybeEnd = () => {
    if (!stream.done || ended || stopped || endWatch) return;
    if (!spans.length) { finish(); return; }
    const watch = () => {
      if (stopped || ended) return;
      if (ctx.currentTime >= spans[spans.length - 1].end) { finish(); return; }
      endWatch = window.setTimeout(watch, Math.min(200, Math.max(20, (spans[spans.length - 1].end - ctx.currentTime) * 1000)));
    };
    watch();
  };

  /** Cancels audio past the cut point, including what was already scheduled. */
  const applyLimit = () => {
    const limit = stream.limitBytes;
    if (limit === undefined || limit === null || limited) return;
    limited = true;
    const kept: Span[] = [];
    for (const span of spans) {
      if (span.startByte >= limit) {
        try { span.source.stop(ctx.currentTime); } catch { /* not started yet */ }
        continue;
      }
      if (span.endByte > limit) {
        const seconds = (limit - span.startByte) / 2 / stream.sampleRate;
        try { span.source.stop(span.start + seconds); } catch { /* already stopped */ }
        span.end = span.start + seconds;
      }
      kept.push(span);
    }
    spans = kept;
    nextTime = spans.length ? spans[spans.length - 1].end : nextTime;
  };

  const schedule = () => {
    if (stopped) return;
    applyLimit();
    const limit = stream.limitBytes ?? null;
    const pending = stream.chunks.slice(consumed);
    if (!pending.length) { maybeEnd(); return; }
    // Prebuffer once, so the first words do not stutter.
    if (!started) {
      const bufferedSeconds = pending.reduce((sum, chunk) => sum + chunk.byteLength / 2, 0) / stream.sampleRate;
      if (bufferedSeconds < PREBUFFER_SECONDS && !stream.done) return;
    }
    for (const chunk of pending) {
      consumed += 1;
      const startByte = consumedBytes;
      consumedBytes += chunk.byteLength;
      if (limit !== null && startByte >= limit) continue;
      const usable = limit !== null && consumedBytes > limit ? chunk.subarray(0, limit - startByte) : chunk;
      const samples = toFloat32(usable);
      if (!samples.length) continue;
      const buffer = ctx.createBuffer(1, samples.length, stream.sampleRate);
      buffer.copyToChannel(samples, 0);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(gain);
      // Back to back on one clock; after an underrun, resume just ahead of now.
      const at = Math.max(nextTime, ctx.currentTime + SAFETY_LEAD_SECONDS);
      if (!started) {
        started = true;
        untap = tapVoice(() => { if (ctx.state !== "running") return null; ear.getFloatTimeDomainData(heardNow); return { samples: heardNow, rate: ctx.sampleRate }; });
        gain.gain.setValueAtTime(0, at);
        gain.gain.linearRampToValueAtTime(1, at + 0.012);
        startTimer = window.setTimeout(() => { if (!stopped) callbacks.onStart(); }, Math.max(0, (at - ctx.currentTime) * 1000));
        progressTimer = window.setInterval(() => {
          const total = expected();
          if (total > 0) callbacks.onProgress(Math.min(1, heard() / total));
        }, 90);
      }
      source.start(at);
      spans.push({ source, start: at, end: at + buffer.duration, startByte, endByte: startByte + usable.byteLength });
      nextTime = at + buffer.duration;
    }
    maybeEnd();
  };

  const unsubscribe = stream.subscribe(schedule);
  schedule();

  return {
    stop() {
      if (stopped) return;
      stopped = true;
      untap();
      const now = ctx.currentTime;
      // Fast fade so an interruption does not click, then drop everything queued.
      try {
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(gain.gain.value, now);
        gain.gain.linearRampToValueAtTime(0, now + 0.03);
      } catch { /* context closing */ }
      for (const span of spans) {
        try { span.source.stop(now + 0.035); } catch { /* not started or already stopped */ }
      }
      finish();
    },
  };
}
