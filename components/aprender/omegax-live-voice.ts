"use client";

/**
 * Gemini Live as the class's voice. Each lesson line is read on its own
 * session and exposed as a stream of PCM chunks (OmegaXLiveLine) that the
 * page plays progressively while the rest of the sentence is still arriving.
 */

import type { OmegaXAudioStream } from "@/components/aprender/omegax-pcm-player";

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

  constructor(readonly text: string) {
    this.firstChunk = new Promise((resolve) => { this.resolveFirst = resolve; });
    this.finished = new Promise((resolve) => { this.resolveFinished = resolve; });
  }

  subscribe(listener: () => void) {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }

  get bytes() { return this.chunks.reduce((sum, chunk) => sum + chunk.byteLength, 0); }

  push(chunk: Uint8Array) {
    if (this.done) return;
    this.chunks.push(chunk);
    if (!this.firstSettled) { this.firstSettled = true; this.resolveFirst(true); }
    for (const listener of this.listeners) listener();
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

/**
 * Only a reader stuck in a loop is cut off. The bound is deliberately far above
 * any real reading pace (slow, very expressive speech is ~1 word/s), because
 * trimming a line that was still being read would cut a sentence mid-word.
 */
function maxLineSeconds(text: string): number {
  // About 1.6× a calm reading pace (~2.2 words/s) plus a margin: a sentence
  // read twice does not fit, a slow and expressive single reading does.
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return 2.5 + words * 0.7;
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

/** Tail of the last word kept after the transcript shows the sentence was said. */
const TAIL_SECONDS = 0.45;
/** Audio past the end of the sentence that is tolerated before cutting. */
const AFTER_COMPLETE_SECONDS = 1.2;

/** No audio at all for this long after sending a line: the session is not answering. */
const FIRST_CHUNK_TIMEOUT_MS = 4_000;
/** Audio started but then stopped arriving for this long. */
const STALL_TIMEOUT_MS = 5_000;

export class OmegaXLiveVoice {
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
  static pace = 1.5;

  static async connect(): Promise<OmegaXLiveVoice | null> {
    try {
      const response = await fetch("/api/orby/class-voice", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pace: OmegaXLiveVoice.pace }),
        signal: AbortSignal.timeout(8_000),
      });
      const payload = await response.json().catch(() => ({})) as { available?: unknown; token?: unknown; model?: unknown };
      if (!response.ok || payload.available !== true || typeof payload.token !== "string" || typeof payload.model !== "string") return null;
      const { GoogleGenAI, Modality } = await import("@google/genai");
      const voice = new OmegaXLiveVoice();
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
              if (voice.alive) console.warn("[OmegaX Voice] GEMINI_LIVE closed.", { code: closeEvent?.code, reason: String(closeEvent?.reason ?? "").slice(0, 160), sessionAgeMs: Date.now() - voice.connectedAt });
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
  stream(text: string): OmegaXLiveLine {
    const line = new OmegaXLiveLine(text);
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
      const text = "«" + next.text + "»";
      // Sessions are per line, so the alternation is counted across the class.
      const mode = OmegaXLiveVoice.sendMode ?? (OmegaXLiveVoice.modeTrials++ % 2 === 0 ? "content" : "realtime");
      this.usedMode = mode;
      if (mode === "realtime" && typeof this.session.sendRealtimeInput === "function") {
        this.session.sendRealtimeInput({ text });
      } else {
        this.usedMode = "content";
        this.session.sendClientContent({ turns: [{ role: "user", parts: [{ text }] }], turnComplete: true });
      }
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
        // Audio stalled mid-line. Whatever already played stays (a line that
        // started is never read twice); the line ends and the session closes.
        console.warn("[OmegaX Voice] GEMINI_LIVE audio stalled mid-line; ending the line.", { sessionAgeMs: Date.now() - this.connectedAt });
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
      console.info("[OmegaX Voice] GEMINI_LIVE GoAway received; reconnecting after this line.", { sessionAgeMs: Date.now() - this.connectedAt });
      this.draining = true;
      for (const line of this.queue.splice(0)) line.end(false);
      if (!this.current) this.close();
    }
    const content = message.serverContent as { modelTurn?: { parts?: Array<{ inlineData?: { data?: string; mimeType?: string } }> }; turnComplete?: boolean; interrupted?: boolean } | undefined;
    if (!content || !this.current) return;
    const line = this.current;
    // Live's transcript of what it just said. Once the whole sentence is in
    // it, only a short tail of audio is accepted: a reader that starts the
    // sentence again (the "stuck" repeat) is cut right there.
    // Live's own transcript of the audio it is producing. It tells us when the
    // sentence has been fully said; if words keep coming after that, the reader
    // has started the sentence again and playback is cut at that exact point —
    // the repeat is still only scheduled, so none of it is ever heard.
    const transcript = (content as { outputTranscription?: { text?: string } }).outputTranscription?.text;
    if (transcript) {
      line.heard += transcript;
      if (line.completeAtBytes === null) {
        if (spokenCoverage(line.text, line.heard) >= 0.95 && wordCount(line.heard) >= wordCount(line.text) * 0.8) {
          line.completeAtBytes = line.bytes;
        }
      } else if (/[a-zñáéíóúü]/i.test(transcript)) {
        console.info("[OmegaX Voice] GEMINI_LIVE started repeating; playback cut at the end of the sentence.");
        line.cut(line.completeAtBytes + TAIL_SECONDS * line.sampleRate * 2);
        this.draining = true;
        this.finish();
        return;
      }
    }
    for (const part of content.modelTurn?.parts ?? []) {
      const data = part.inlineData?.data;
      if (!data) continue;
      const rate = Number(part.inlineData?.mimeType?.match(/rate=(\d+)/)?.[1]);
      if (rate && !line.chunks.length) line.sampleRate = rate;
      line.push(base64ToBytes(data));
      this.armTimer(STALL_TIMEOUT_MS);
      // Audio well past the end of the sentence without the turn closing: the
      // reader is repeating without the transcript saying so.
      if (line.completeAtBytes !== null && line.bytes > line.completeAtBytes + AFTER_COMPLETE_SECONDS * line.sampleRate * 2) {
        console.info("[OmegaX Voice] GEMINI_LIVE kept talking after the sentence was complete; playback cut.");
        line.cut(line.completeAtBytes + TAIL_SECONDS * line.sampleRate * 2);
        this.draining = true;
        this.finish();
        return;
      }
      // A reader stuck in a loop never sends turnComplete: stop at a bound far
      // above any real reading pace and renew the session.
      if (line.bytes > maxLineSeconds(line.text) * line.sampleRate * 2) {
        console.warn("[OmegaX Voice] GEMINI_LIVE runaway audio (repeating); line ended and session renewed.", { sessionAgeMs: Date.now() - this.connectedAt });
        this.draining = true;
        this.finish();
        return;
      }
    }
    if (content.turnComplete || (content.interrupted && line.chunks.length)) this.finish();
  }

  private finish(stalled = false) {
    const line = this.current;
    if (!line) return;
    this.current = null;
    window.clearTimeout(this.timer);
    if (line.chunks.length && !OmegaXLiveVoice.sendMode) {
      OmegaXLiveVoice.sendMode = this.usedMode;
      console.info("[OmegaX Voice] GEMINI_LIVE send mode:", this.usedMode);
    }
    line.end(!stalled);
    if (this.draining) { this.close(); return; }
    this.pump();
  }

  private die() {
    this.alive = false;
    this.ready = false;
    for (const waiter of this.readyWaiters.splice(0)) waiter();
    window.clearTimeout(this.timer);
    if (this.current) { this.current.end(false); this.current = null; }
    for (const line of this.queue.splice(0)) line.end(false);
  }
}
