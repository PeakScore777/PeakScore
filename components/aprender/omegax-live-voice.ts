"use client";

/**
 * Gemini Live as the class's voice. Each lesson line is read on its own
 * session and exposed as a stream of PCM chunks (OmegaXLiveLine) that the
 * page plays progressively while the rest of the sentence is still arriving.
 */

import { noteWasRead, voiceTurns } from "@/lib/ai/omegax-delivery";
import { myVoiceSample } from "@/lib/ai/omegax-my-voice";
import type { OmegaXAudioStream } from "@/components/aprender/omegax-pcm-player";
import { audioKey, createSegmentLedger, createVoiceTrace, fingerprint, newVoiceId, pcmIsSilent, type VoiceIds } from "@/lib/ai/omegax-voice-trace";

/**
 * One line being read. Audio is exposed chunk by chunk while it arrives, so
 * playback starts long before the provider finishes the sentence.
 */
export class OmegaXLiveLine implements OmegaXAudioStream {
  readonly chunks: Uint8Array[] = [];
  sampleRate = 24_000;
  /** Live's transcript of the audio produced for this line so far. */
  heard = "";
  /** Bytes received when the transcript first covered the whole sentence. */
  completeAtBytes: number | null = null;
  /** Playback stops here: set when the reader started the sentence again. */
  limitBytes: number | null = null;
  done = false;
  /** Resolves true on the first audio chunk, false if the line failed before any. */
  readonly firstChunk: Promise<boolean>;
  /** Resolves when the provider finished (true) or abandoned (false) the line. */
  readonly finished: Promise<boolean>;
  private listeners = new Set<() => void>();
  private resolveFirst!: (value: boolean) => void;
  private resolveFinished!: (value: boolean) => void;
  private firstSettled = false;

  /** Ids of this line in the trace (session, turn, class line number). */
  ids: VoiceIds = { session: "", turn: "", line: 0 };
  /** The class stopped caring about this line (an interruption, a restart). */
  cancelled = false;
  /** Set by the voice: closes the provider session when the line is cancelled. */
  onCancel: (() => void) | null = null;

  /**
   * The student interrupted (or the class restarted) while this line was being
   * read: no more audio is accepted, the provider session is closed and the
   * line resolves as not finished, so nothing keeps streaming into the void.
   */
  cancel() {
    if (this.cancelled) return;
    this.cancelled = true;
    this.end(false);
    this.onCancel?.();
  }

  constructor(readonly text: string, /** How it is said (never read) and the sentence before it. */ readonly how: { note?: string; before?: string } = {}) {
    this.firstChunk = new Promise((resolve) => { this.resolveFirst = resolve; });
    this.finished = new Promise((resolve) => { this.resolveFinished = resolve; });
  }

  subscribe(listener: () => void) {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }

  get bytes() { return this.chunks.reduce((sum, chunk) => sum + chunk.byteLength, 0); }

  /** When the last audio chunk of this line arrived (to measure a stall). */
  lastChunkAt = 0;
  /** Set when the audio stopped arriving in the middle of the sentence. */
  stalled = false;

  push(chunk: Uint8Array) {
    if (this.done) return;
    this.lastChunkAt = Date.now();
    this.chunks.push(chunk);
    if (!this.firstSettled) { this.firstSettled = true; this.resolveFirst(true); }
    for (const listener of this.listeners) listener();
  }

  /** The transcript covers the whole sentence and the audio is long enough to hold it (the transcript can run ahead). */
  get said(): boolean { return this.completeAtBytes !== null && this.bytes >= measuredBytes(this) * 0.7; }

  /** Transcript received after the sentence was fully said. */
  heardAfter = "";
  /**
   * Where, in heardAfter, every word of the sentence had been heard (-1 =
   * not yet). Anything Live says after that point is extra.
   */
  fullAt = -1;
  /**
   * Live said the sentence and then echoed part of it ("…la luna. Luna."),
   * like a song chorus. The echo is the last stretch of audio after a pause:
   * it is cut when the turn ends.
   */
  echo = false;
  /** Words Live said after the full sentence (the echo), to size the cut. */
  echoWords = 0;

  /**
   * How much of the line was actually spoken, from the audio received and,
   * when Live sent its transcript, from how much of the sentence it covers.
   */
  get spokenFraction(): number {
    const byAudio = this.bytes / Math.max(1, measuredBytes(this));
    const byHeard = this.heard ? spokenCoverage(this.text, this.heard) : 0;
    return Math.min(1, Math.max(byAudio, byHeard));
  }

  /**
   * What is still missing when a line stalls, word-aligned, so the class can
   * read ONLY the tail with the fallback voice instead of repeating the whole
   * sentence. Empty when the line finished or barely anything is left.
   */
  remainingText(): string {
    if (!this.stalled) return "";
    const words = this.text.split(/\s+/).filter(Boolean);
    let from = Math.max(0, Math.min(words.length, Math.round(words.length * Math.min(0.95, this.spokenFraction))));
    // Without a transcript the position is an estimate: starting at the next clause sounds like going on, and starting a word too
    // early sounds like a repeat. The clause must be near, or too much would be lost.
    if (!this.heard && from > 0) for (let at = from; at < Math.min(words.length - 3, from + 4); at += 1) if (/[,.;:!?…]$/.test(words[at - 1])) { from = at; break; }
    const tail = words.slice(from);
    return tail.length >= 3 && from > 0 ? tail.join(" ") : tail.length >= 3 ? this.text : "";
  }

  /**
   * Silent stretches (≥ 220 ms below a low level) in the audio received so far,
   * as byte offsets of their middle. A reader pauses between finishing a
   * sentence and starting it again, so that is where a repeat is cut.
   */
  pauses(): number[] {
    const windowSamples = Math.round(this.sampleRate * 0.02);
    const found: number[] = [];
    let silentRun = 0;
    let runStart = 0;
    let sampleIndex = 0;
    let sum = 0;
    let count = 0;
    const flush = () => {
      const rms = Math.sqrt(sum / Math.max(1, count));
      const windowStart = (sampleIndex - count) * 2;
      if (rms < 450) {
        if (!silentRun) runStart = windowStart;
        silentRun += 1;
      } else {
        if (silentRun >= 11) found.push(Math.round((runStart + windowStart) / 4) * 2);
        silentRun = 0;
      }
      sum = 0;
      count = 0;
    };
    for (const chunk of this.chunks) {
      const view = new DataView(chunk.buffer, chunk.byteOffset, chunk.byteLength - (chunk.byteLength % 2));
      for (let offset = 0; offset < view.byteLength; offset += 2) {
        const value = view.getInt16(offset, true);
        sum += value * value;
        count += 1;
        sampleIndex += 1;
        if (count === windowSamples) flush();
      }
    }
    return found;
  }

  /** The last pause before `before` and after `min`; else `before` itself. */
  pauseBefore(before: number, min: number): number {
    const candidates = this.pauses().filter((at) => at >= min && at < before);
    return candidates.length ? candidates[candidates.length - 1] : before;
  }

  /** The pause closest to `target` (and after `min`); else `target`. */
  /**
   * Where to cut an echo EARLY, before the turn ends (the player cancels
   * scheduled audio past the cut, but not audio already heard): the last
   * pause after which only about the echo's length of audio has arrived, and
   * before which the sentence was said at a human pace. A comma pause inside
   * the sentence fails the pace check (too many words for too little audio)
   * and is never chosen. Null until the echo's audio has started arriving.
   */
  echoCutPoint(sentenceWords: number): number | null {
    if (!this.echo || this.echoWords < 1) return null;
    const bytesPerSecond = this.sampleRate * 2;
    const total = this.bytes;
    const candidates = this.pauses();
    for (let index = candidates.length - 1; index >= 0; index -= 1) {
      const at = candidates[index];
      const before = at / bytesPerSecond;
      const after = (total - at) / bytesPerSecond;
      if (before <= 0) continue;
      const pace = sentenceWords / before;
      if (after >= 0.12 && after <= this.echoWords * 0.6 + 0.5 && pace >= 1.4 && pace <= 4.8) return at;
    }
    return null;
  }

  /** The last pause at or after `min` (the start of a trailing echo), or null. */
  lastPauseAfter(min: number): number | null {
    const candidates = this.pauses().filter((at) => at >= min);
    return candidates.length ? candidates[candidates.length - 1] : null;
  }
  pauseNear(target: number, min: number): number {
    const candidates = this.pauses().filter((at) => at >= min);
    if (!candidates.length) return Math.round(target / 2) * 2;
    return candidates.reduce((best, at) => Math.abs(at - target) < Math.abs(best - target) ? at : best);
  }

  /** Stops playback at a byte offset (cancels audio scheduled past it) and ends the line. */
  cut(bytes: number) {
    if (this.limitBytes === null) this.limitBytes = Math.max(0, bytes);
    this.end(true);
  }

  end(ok: boolean) {
    if (this.done) return;
    this.done = true;
    if (!this.firstSettled) { this.firstSettled = true; this.resolveFirst(false); }
    this.resolveFinished(ok && this.chunks.length > 0);
    for (const listener of this.listeners) listener();
  }
}

function base64ToBytes(data: string): Uint8Array {
  const binary = atob(data);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}


function wordCount(value: string): number {
  return words(value).length;
}

function words(value: string): string[] {
  return value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9ñ ]/g, " ").split(/\s+/).filter(Boolean);
}

/**
 * Fraction of the line already said, from Live's own transcript of its audio:
 * the line's words are matched in order (a word matches when the first four
 * letters agree, which absorbs small transcription differences).
 */
export function spokenCoverage(target: string, heard: string): number {
  const goal = words(target);
  const said = words(heard);
  if (!goal.length) return 1;
  let matched = 0;
  let cursor = 0;
  for (const word of goal) {
    const key = word.slice(0, 4);
    const found = said.findIndex((item, index) => index >= cursor && item.slice(0, 4) === key);
    if (found === -1) continue;
    matched += 1;
    cursor = found + 1;
  }
  return matched / goal.length;
}

/** A line this many times longer than its expected reading (plus 3 s) is a loop. */
const RUNAWAY_FACTOR = 2.2;

/** The sentence's opening (first three meaningful words, in order) appears in `after`. */
/**
 * The words Live said AFTER the whole sentence, whatever the chunking of its
 * transcript: the sentence is aligned word by word (4-letter keys, in order)
 * against everything heard, and what follows its last word is extra. Empty
 * while the sentence is not fully heard. This is what the echo check reads:
 * it used to read only transcript chunks that arrived after a "complete"
 * flag, so an echo inside the SAME chunk as the end of the sentence
 * ("…miraba la luna. Luna.") was never seen.
 */
export function extraAfterSentence(sentence: string, heard: string): string {
  const goal = words(sentence);
  const said = words(heard);
  if (!goal.length || !said.length) return "";
  let matched = 0;
  let cursor = 0;
  let last = -1;
  for (const word of goal) {
    const key = word.slice(0, 4);
    const found = said.findIndex((item, index) => index >= cursor && item.slice(0, 4) === key);
    if (found === -1) continue;
    matched += 1;
    cursor = found + 1;
    last = found;
  }
  // Only once (nearly) every word of the sentence was said, and its LAST word
  // among them: before that, extra words may just be the sentence's own end.
  if (matched / goal.length < 0.9 || last < 0) return "";
  const lastKey = goal[goal.length - 1].slice(0, 4);
  if (said[last].slice(0, 4) !== lastKey) return "";
  return said.slice(last + 1).join(" ");
}

/**
 * Whether words said AFTER the whole sentence repeat part of it (the echo of
 * its last words, a key word said twice). One meaningful word is enough, as
 * long as most of what was said again belongs to the sentence.
 */
export function echoesSentence(sentence: string, extra: string): boolean {
  const keys = new Set(words(sentence).filter((word) => word.length > 2).map((word) => word.slice(0, 4)));
  const said = words(extra).filter((word) => word.length > 2).map((word) => word.slice(0, 4));
  if (!said.length || !keys.size) return false;
  const repeated = said.filter((key) => keys.has(key)).length;
  return repeated >= 1 && repeated / said.length >= 0.6;
}

function startsAgain(sentence: string, after: string): boolean {
  const opening = words(sentence).filter((word) => word.length > 2).slice(0, 3).map((word) => word.slice(0, 4));
  if (opening.length < 2) return false;
  const said = words(after).map((word) => word.slice(0, 4));
  let cursor = 0;
  for (const key of opening) {
    const found = said.indexOf(key, cursor);
    if (found === -1) return false;
    cursor = found + 1;
  }
  return true;
}

/** No audio at all for this long after sending a line: the session is not answering. */
const FIRST_CHUNK_TIMEOUT_MS = 4_000;
/** Audio started but then stopped arriving for this long. */
const STALL_TIMEOUT_MS = 5_000;
/** The whole sentence is already in the transcript and in the audio: this much silence means it ended. */
const SAID_TIMEOUT_MS = 1_200;
/** After "generation complete", the last transcript pieces may still be on their way. */
const LAST_PIECES_MS = 180;

/** Bytes a calm single reading of the line takes at the chosen pace (130 wpm × pace). */
function expectedBytes(line: OmegaXLiveLine): number {
  const seconds = 0.6 + wordCount(line.text) / ((130 * OmegaXLiveVoice.pace) / 60);
  return Math.round(seconds * line.sampleRate) * 2;
}

/** The same, corrected with how fast this voice has really read the finished lines of the class. */
function measuredBytes(line: OmegaXLiveLine): number {
  return expectedBytes(line) * OmegaXLiveVoice.readingFactor;
}

/** After a line ends, anything still arriving for it is late; the next line waits this long. */
const SETTLE_MS = 120;

export class OmegaXLiveVoice {
  /** One trace for the whole class (ids and counters only, never text). */
  static readonly trace = createVoiceTrace();
  private static lineCounter = 0;
  readonly sessionId = newVoiceId("s");
  private readonly ledger = createSegmentLedger();
  private lastIds: VoiceIds | null = null;
  private seqOf = new Map<string, number>();
  private session: { sendClientContent: (payload: unknown) => void; sendRealtimeInput?: (payload: unknown) => void; close: () => void } | null = null;
  private queue: OmegaXLiveLine[] = [];
  private current: OmegaXLiveLine | null = null;
  private timer = 0;
  alive = false;
  /** The server's setup ack. Sending a line before it arrives is discarded. */
  private ready = false;
  private readyWaiters: Array<() => void> = [];
  /**
   * Which way of sending a line this build found to work. Live models differ:
   * one takes a text turn through client content, another through realtime
   * input. The first session that gets audio fixes the choice for the class.
   */
  private static sendMode: "content" | "realtime" | null = null;
  /** Google sent GoAway (the ~10 min WebSocket limit): finish this line, then reconnect. */
  draining = false;
  readonly connectedAt = Date.now();

  /** Reading pace chosen in the class menu; applies to every session opened after the change. */
  static pace = 1.15;

  /** Real length of the finished lines over the expected one (1 = as expected). Measured, so a cut line resumes where it stopped. */
  static readingFactor = 1;

  /** Who is teaching: the voice of the sessions opened from now on. */
  static tutor = "abril";
  /** The voice chosen for that teacher ("" = his own). */
  static voice = "";
  /** Acting notes travel with each line; off for the rest of the class the first time one is read aloud. */
  static acting = true;

  static async connect(): Promise<OmegaXLiveVoice | null> {
    try {
      const response = await fetch("/api/orby/class-voice", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pace: OmegaXLiveVoice.pace, tutor: OmegaXLiveVoice.tutor, voice: OmegaXLiveVoice.voice, ...(myVoiceSample() ? { sample: myVoiceSample() } : {}) }),
        signal: AbortSignal.timeout(8_000),
      });
      const payload = await response.json().catch(() => ({})) as { available?: unknown; token?: unknown; model?: unknown; acting?: unknown };
      if (!response.ok || payload.available !== true || typeof payload.token !== "string" || typeof payload.model !== "string") return null;
      if (payload.acting === false) OmegaXLiveVoice.acting = false;
      const { GoogleGenAI, Modality } = await import("@google/genai");
      const voice = new OmegaXLiveVoice();
      // The SDK prints "Ephemeral token support is experimental and may change
      // in future versions" when connecting with a short-lived token. It is an
      // informational notice of the v1alpha API, not an error and not a cause
      // of cut audio: the class uses ephemeral tokens on purpose, so the
      // browser never holds the API key.
      const ai = new GoogleGenAI({ apiKey: payload.token, httpOptions: { apiVersion: "v1alpha" } });
      const opened = new Promise<void>((resolve, reject) => {
        const timer = window.setTimeout(() => reject(new Error("timeout")), 8_000);
        void ai.live.connect({
          model: payload.model as string,
          config: { responseModalities: [Modality.AUDIO], outputAudioTranscription: {} },
          callbacks: {
            onopen: () => { window.clearTimeout(timer); resolve(); },
            onmessage: (message) => voice.onMessage(message as unknown as Record<string, unknown>),
            onerror: () => { console.warn("[OmegaX Voice] GEMINI_LIVE socket error."); voice.die(); },
            onclose: (event) => {
              const closeEvent = event as unknown as { code?: number; reason?: string } | undefined;
              // A session that closes with a line in flight is reported with
              // how much of it was spoken: that is what cuts a sentence short.
              if (voice.alive) console.warn("[OmegaX Voice] GEMINI_LIVE closed.", { code: closeEvent?.code, reason: String(closeEvent?.reason ?? "").slice(0, 160), lineInFlight: Boolean(voice.lineSpokenPercent), spokenPercent: voice.lineSpokenPercent, sessionAgeMs: Date.now() - voice.connectedAt });
              voice.die();
            },
          },
        }).then((session) => { voice.session = session as unknown as OmegaXLiveVoice["session"]; }).catch(reject);
      });
      await opened;
      // connect() resolves right after onopen; wait for the session object.
      for (let i = 0; i < 40 && !voice.session; i += 1) await new Promise((resolve) => window.setTimeout(resolve, 25));
      if (!voice.session) return null;
      voice.alive = true;
      // Lines sent before the server's setup ack are silently dropped, which
      // showed up as a line that never produced audio.
      await voice.waitUntilReady(4_000);
      return voice;
    } catch (error) {
      console.warn("[OmegaX Live voice] Could not connect:", error instanceof Error ? error.message : error);
      return null;
    }
  }

  /** How the current line was sent, so a success can fix the mode for the class. */
  private usedMode: "content" | "realtime" = "content";
  /** Lines tried before a send mode was confirmed; alternates the mode. */
  private static modeTrials = 0;

  /**
   * Starts reading a line and returns it immediately; its audio streams in.
   * A dead session returns a line that is already ended with no audio.
   */
  stream(text: string, how: { note?: string; before?: string } = {}): OmegaXLiveLine {
    const line = new OmegaXLiveLine(text, OmegaXLiveVoice.acting ? how : {});
    OmegaXLiveVoice.lineCounter += 1;
    line.ids = { session: this.sessionId, turn: newVoiceId("t"), line: OmegaXLiveVoice.lineCounter };
    line.onCancel = () => {
      OmegaXLiveVoice.trace.record("cancel", line.ids, { spoken: Math.round(line.spokenFraction * 100), bytes: line.bytes });
      const queued = this.queue.indexOf(line);
      if (queued >= 0) this.queue.splice(queued, 1);
      if (this.current === line) { this.finish(true); this.close(); }
    };
    if (!this.alive || this.draining) { line.end(false); return line; }
    this.queue.push(line);
    this.pump();
    return line;
  }

  close() {
    this.die();
    try { this.session?.close(); } catch { /* already closed */ }
  }

  private pump() {
    if (this.current || !this.alive || !this.session || !this.ready) return;
    const next = this.queue.shift();
    if (!next) return;
    this.current = next;
    // The class cannot stand waiting: a line that has sent nothing back in
    // 4 s is treated as lost and read elsewhere.
    this.armTimer(FIRST_CHUNK_TIMEOUT_MS);
    try {
      // ONE send path: a complete client turn (sendClientContent) is one
      // request → one answer. Realtime text goes through voice-activity
      // detection and made the model say the start of the line and then the
      // whole line again, so it is no longer used at all. A session that does
      // not answer a client turn times out and the line is read by the TTS
      // fallback instead — never sent a second time to Live.
      this.usedMode = "content";
      OmegaXLiveVoice.trace.record("send", next.ids, { words: wordCount(next.text), fp: fingerprint(next.text) });
      this.session.sendClientContent({ turns: voiceTurns(next.text, next.how), turnComplete: true });
    } catch {
      this.die();
    }
  }

  /** Resolves once the server acknowledged setup, so the first line is not lost. */
  async waitUntilReady(timeoutMs = 4_000): Promise<boolean> {
    if (this.ready) return true;
    await Promise.race([
      new Promise<void>((resolve) => this.readyWaiters.push(resolve)),
      new Promise<void>((resolve) => window.setTimeout(resolve, timeoutMs)),
    ]);
    return this.ready;
  }

  private armTimer(ms: number) {
    const current = this.current;
    if (!current) return;
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => {
      if (this.current !== current) return;
      if (current.chunks.length) {
        // Audio stalled mid-line. What already played stays (the sentence is
        // never read again from the start); the class reads only the missing
        // tail with the fallback voice, and this session is closed.
        current.stalled = true;
        // Everything was said and only the end mark is missing: that is a finished line, not a broken session.
        if (current.said) { OmegaXLiveVoice.trace.record("turn-complete", current.ids, { bytes: current.bytes, spoken: 100, by: "silence" }); this.endLine(current); return; }
        const remaining = current.remainingText();
        console.warn("[OmegaX Voice] GEMINI_LIVE audio stalled mid-line.", {
          sinceLastChunkMs: current.lastChunkAt ? Date.now() - current.lastChunkAt : null,
          spokenPercent: Math.round(current.spokenFraction * 100),
          transcript: current.heard ? "yes" : "no",
          words: current.text.split(/\s+/).length,
          resuming: remaining ? "tail" : "nothing",
          sessionAgeMs: Date.now() - this.connectedAt,
        });
        this.draining = true;
        this.finish(true);
        return;
      }
      console.warn("[OmegaX Voice] GEMINI_LIVE no audio in time; session invalidated.", { sessionAgeMs: Date.now() - this.connectedAt });
      this.close();
    }, ms);
  }

  private onMessage(message: Record<string, unknown>) {
    if (message.setupComplete) {
      this.ready = true;
      for (const waiter of this.readyWaiters.splice(0)) waiter();
      this.pump();
    }
    if (message.goAway) {
      if (this.current) OmegaXLiveVoice.trace.record("go-away", this.current.ids, { queued: this.queue.length });
      console.info("[OmegaX Voice] GEMINI_LIVE GoAway received; reconnecting after this line.", { sessionAgeMs: Date.now() - this.connectedAt });
      this.draining = true;
      for (const line of this.queue.splice(0)) line.end(false);
      if (!this.current) this.close();
    }
    const content = message.serverContent as { modelTurn?: { parts?: Array<{ inlineData?: { data?: string; mimeType?: string } }> }; turnComplete?: boolean; generationComplete?: boolean; interrupted?: boolean } | undefined;
    if (!content) return;
    if (!this.current) {
      // A turn that already ended (or was cancelled): its late transcript or
      // audio is never handed to whatever line comes next.
      if (this.lastIds) OmegaXLiveVoice.trace.record("late", this.lastIds, { sealed: true });
      return;
    }
    const line = this.current;
    const sequence = (this.seqOf.get(line.ids.turn) ?? 0) + 1;
    this.seqOf.set(line.ids.turn, sequence);
    // Live's transcript of what it just said. Once the whole sentence is in
    // it, only a short tail of audio is accepted: a reader that starts the
    // sentence again (the "stuck" repeat) is cut right there.
    // Live's own transcript of what it is saying. It is NOT aligned in time
    // with the audio (it can run ahead), so it is never used to drop audio on
    // its own: it only detects a real restart — the sentence's opening words
    // heard AGAIN after the whole sentence was said. The cut then lands in the
    // pause between the sentence and its repeat, found in the audio itself.
    const transcript = (content as { outputTranscription?: { text?: string } }).outputTranscription?.text;
    const transcriptVerdict = transcript ? this.ledger.accept(line.ids.turn, "transcript", fingerprint(transcript), transcript.length) : "accept";
    if (transcriptVerdict === "duplicate") OmegaXLiveVoice.trace.record("duplicate", line.ids, { what: "transcript", chars: transcript?.length ?? 0 });
    else if (transcript) OmegaXLiveVoice.trace.record("transcript", line.ids, { chars: transcript.length });
    if (transcript && transcriptVerdict === "accept") {
      if (line.completeAtBytes === null) {
        line.heard += transcript;
        if (OmegaXLiveVoice.acting && [line.how.note, line.how.before].some((extra) => extra && noteWasRead(extra, line.text, line.heard))) { OmegaXLiveVoice.acting = false; OmegaXLiveVoice.trace.record("note-read", line.ids, {}); console.warn("[OmegaX Voice] GEMINI_LIVE read aloud an acting note or the sentence before; both are off for this class."); }
        if (spokenCoverage(line.text, line.heard) >= 0.9) { line.completeAtBytes = line.bytes; if (line.chunks.length) this.armTimer(line.said ? SAID_TIMEOUT_MS : STALL_TIMEOUT_MS); }
      } else {
        line.heardAfter += transcript;
      }
      // Everything heard so far, as one text: the echo is found whether it
      // came in the same chunk as the end of the sentence or in a later one.
      const extra = extraAfterSentence(line.text, line.heard + " " + line.heardAfter);
      if (extra && line.fullAt < 0) line.fullAt = 0;
      if (extra && line.echo) line.echoWords = words(extra).length;
      if (extra && !line.echo && echoesSentence(line.text, extra)) {
        line.echo = true;
        line.echoWords = words(extra).length;
        OmegaXLiveVoice.trace.record("echo", line.ids, { echoWords: line.echoWords, case: "within-line" });
        console.info("[OmegaX Voice] GEMINI_LIVE echoed the end of the sentence; cutting it.", { echoWords: line.echoWords });
      }
      if (line.completeAtBytes !== null) {
        if (startsAgain(line.text, line.heardAfter)) {
          const cutAt = line.pauseBefore(line.bytes, expectedBytes(line) * 0.6);
          console.info("[OmegaX Voice] GEMINI_LIVE restarted the sentence; cut at the pause before the repeat.", { cutMs: Math.round((cutAt / (line.sampleRate * 2)) * 1000) });
          line.cut(cutAt);
          this.draining = true;
          this.finish();
          return;
        }
      }
    }
    for (const part of content.modelTurn?.parts ?? []) {
      const data = part.inlineData?.data;
      if (!data) continue;
      const rate = Number(part.inlineData?.mimeType?.match(/rate=(\d+)/)?.[1]);
      if (rate && !line.chunks.length) line.sampleRate = rate;
      const bytes = base64ToBytes(data);
      // A chunk identical to the previous one of this turn (a replayed
      // delivery) is dropped; the same sentence in another turn never is.
      if (!pcmIsSilent(bytes) && this.ledger.accept(line.ids.turn, "audio", audioKey(bytes), bytes.byteLength) === "duplicate") {
        OmegaXLiveVoice.trace.record("duplicate", line.ids, { what: "audio", bytes: bytes.byteLength });
        continue;
      }
      line.push(bytes);
      OmegaXLiveVoice.trace.record("audio", line.ids, { bytes: bytes.byteLength });
      this.armTimer(line.said ? SAID_TIMEOUT_MS : STALL_TIMEOUT_MS);
      // The echo is cut as soon as its audio starts arriving, not when the
      // turn ends: by then the student may already have heard it.
      if (line.echo) {
        const echoAt = line.echoCutPoint(words(line.text).length);
        if (echoAt !== null) {
          console.info("[OmegaX Voice] GEMINI_LIVE echo cut early.", { cutMs: Math.round((echoAt / (line.sampleRate * 2)) * 1000) });
          line.cut(echoAt);
          this.draining = true;
          this.finish();
          return;
        }
      }
      // Far beyond any reading of this sentence at the chosen pace, with no
      // turn end: a loop the transcript did not reveal. Cut at the pause
      // closest to where the sentence should have ended.
      if (line.bytes > expectedBytes(line) * RUNAWAY_FACTOR + 3 * line.sampleRate * 2) {
        const cutAt = line.pauseNear(expectedBytes(line), expectedBytes(line) * 0.6);
        console.warn("[OmegaX Voice] GEMINI_LIVE runaway audio; cut at the pause after the sentence.", { cutMs: Math.round((cutAt / (line.sampleRate * 2)) * 1000) });
        line.cut(cutAt);
        this.draining = true;
        this.finish();
        return;
      }
    }
    // The provider says it was interrupted before any audio: nothing to wait
    // for, and the session is not reused.
    if (content.interrupted && !line.chunks.length && !this.turnEndOwed) {
      OmegaXLiveVoice.trace.record("interrupted", line.ids, { chunks: 0 });
      this.draining = true;
      this.finish(true);
      return;
    }
    // "Generation complete" is the end of the audio. "Turn complete" comes later: Live assumes the audio is being listened to in real
    // time and waits for that long, so waiting for it left the class silent for seconds after every sentence.
    if (content.generationComplete && !content.turnComplete && line.chunks.length) {
      OmegaXLiveVoice.trace.record("turn-complete", line.ids, { bytes: line.bytes, spoken: Math.round(line.spokenFraction * 100), by: "generation" });
      window.clearTimeout(this.timer);
      this.timer = window.setTimeout(() => { if (this.current === line) { this.turnEndOwed = true; this.endLine(line); } }, LAST_PIECES_MS);
      return;
    }
    // The end mark of the PREVIOUS line, arriving once the next one was already sent: it ends nothing.
    if (this.turnEndOwed && !line.chunks.length && (content.turnComplete || content.interrupted)) { this.turnEndOwed = false; return; }
    if (content.turnComplete || (content.interrupted && line.chunks.length)) {
      OmegaXLiveVoice.trace.record(content.interrupted ? "interrupted" : "turn-complete", line.ids, { bytes: line.bytes, spoken: Math.round(line.spokenFraction * 100) });
      this.endLine(line);
    }
  }

  /** "Turn complete" still to come for a line that already ended. */
  private turnEndOwed = false;

  /** The line was read to its end: an echo is dropped and its real pace is learned. */
  private endLine(line: OmegaXLiveLine) {
    // The echo is the last stretch of audio, after a pause: drop it.
    if (line.echo) {
      const echoAt = line.lastPauseAfter(expectedBytes(line) * 0.6);
      if (echoAt !== null) {
        console.info("[OmegaX Voice] GEMINI_LIVE echo cut.", { cutMs: Math.round((echoAt / (line.sampleRate * 2)) * 1000) });
        line.cut(echoAt);
      }
    } else if (line.heard && !line.said && line.limitBytes === null && line.spokenFraction < 0.85) {
      // "Turn complete" with part of the sentence missing, in the audio and in the transcript: the turn ended, the sentence did not.
      line.stalled = true;
      OmegaXLiveVoice.trace.record("short", line.ids, { spoken: Math.round(line.spokenFraction * 100) });
    } else if (line.said && wordCount(line.text) >= 6) {
      const real = Math.max(0.5, Math.min(1.6, line.bytes / Math.max(1, expectedBytes(line))));
      OmegaXLiveVoice.readingFactor = OmegaXLiveVoice.readingFactor * 0.7 + real * 0.3;
    }
    this.finish();
  }

  private finish(stalled = false) {
    const line = this.current;
    if (!line) return;
    this.current = null;
    this.ledger.seal(line.ids.turn);
    this.lastIds = line.ids;
    this.seqOf.delete(line.ids.turn);
    window.clearTimeout(this.timer);
    if (line.chunks.length && !OmegaXLiveVoice.sendMode) {
      OmegaXLiveVoice.sendMode = this.usedMode;
      console.info("[OmegaX Voice] GEMINI_LIVE send mode:", this.usedMode);
    }
    line.end(!stalled);
    if (this.draining) { this.close(); return; }
    // The next line waits a moment: whatever the provider still sends for the
    // line that just ended arrives while nothing is current, and is dropped.
    if (this.queue.length) window.setTimeout(() => this.pump(), SETTLE_MS);
  }

  /** Percentage spoken of the line in flight, for close/abort logs. */
  get lineSpokenPercent(): number | null {
    return this.current ? Math.round(this.current.spokenFraction * 100) : null;
  }

  private die() {
    this.alive = false;
    this.ready = false;
    for (const waiter of this.readyWaiters.splice(0)) waiter();
    window.clearTimeout(this.timer);
    if (this.current) {
      // The transport closed in the middle of a sentence: it is a cut, and the class must know which words are missing.
      if (this.current.chunks.length && !this.current.said && !this.current.cancelled) this.current.stalled = true;
      this.current.end(false); this.current = null;
    }
    for (const line of this.queue.splice(0)) line.end(false);
  }
}
