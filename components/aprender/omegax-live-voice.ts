"use client";

/**
 * Gemini Live as the class's voice: one Live session reads each lesson line
 * aloud, in order. Lines are sent as soon as the previous one finished
 * generating (generation is faster than playback), so audio is ready ahead.
 * Each line resolves to a WAV blob the engine plays like any other audio.
 */

type Pending = { text: string; resolve: (blob: Blob | null) => void };

function pcmToWav(chunks: Uint8Array[], sampleRate: number): Blob {
  const length = chunks.reduce((sum, chunk) => sum + chunk.byteLength, 0);
  const buffer = new ArrayBuffer(44 + length);
  const view = new DataView(buffer);
  const write = (offset: number, value: string) => { for (let i = 0; i < value.length; i += 1) view.setUint8(offset + i, value.charCodeAt(i)); };
  write(0, "RIFF"); view.setUint32(4, 36 + length, true); write(8, "WAVE");
  write(12, "fmt "); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true); view.setUint32(28, sampleRate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  write(36, "data"); view.setUint32(40, length, true);
  let offset = 44;
  for (const chunk of chunks) { new Uint8Array(buffer, offset, chunk.byteLength).set(chunk); offset += chunk.byteLength; }
  return new Blob([buffer], { type: "audio/wav" });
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
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return 12 + words * 1.6;
}

function trimPcm(chunks: Uint8Array[], maxBytes: number): Uint8Array[] {
  const kept: Uint8Array[] = [];
  let total = 0;
  for (const chunk of chunks) {
    if (total >= maxBytes) break;
    const room = maxBytes - total;
    const slice = chunk.byteLength > room ? chunk.subarray(0, room - (room % 2)) : chunk;
    kept.push(slice);
    total += slice.byteLength;
  }
  return kept;
}

export class OmegaXLiveVoice {
  private session: { sendClientContent: (payload: unknown) => void; sendRealtimeInput?: (payload: unknown) => void; close: () => void } | null = null;
  private queue: Pending[] = [];
  private current: (Pending & { chunks: Uint8Array[]; rate: number; timer: number }) | null = null;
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

  static async connect(): Promise<OmegaXLiveVoice | null> {
    try {
      const response = await fetch("/api/orby/class-voice", { method: "POST", credentials: "same-origin", signal: AbortSignal.timeout(8_000) });
      const payload = await response.json().catch(() => ({})) as { available?: unknown; token?: unknown; model?: unknown };
      if (!response.ok || payload.available !== true || typeof payload.token !== "string" || typeof payload.model !== "string") return null;
      const { GoogleGenAI, Modality } = await import("@google/genai");
      const voice = new OmegaXLiveVoice();
      const ai = new GoogleGenAI({ apiKey: payload.token, httpOptions: { apiVersion: "v1alpha" } });
      const opened = new Promise<void>((resolve, reject) => {
        const timer = window.setTimeout(() => reject(new Error("timeout")), 8_000);
        void ai.live.connect({
          model: payload.model as string,
          config: { responseModalities: [Modality.AUDIO] },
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
  /** Lines tried on this session; alternates the send mode until one works. */
  private attempts = 0;

  /** Audio for one line, generated in order. Resolves null if Live could not read it. */
  read(text: string): Promise<Blob | null> {
    if (!this.alive || this.draining) return Promise.resolve(null);
    return new Promise((resolve) => {
      this.attempts += 1;
      this.queue.push({ text, resolve });
      this.pump();
    });
  }

  close() {
    this.die();
    try { this.session?.close(); } catch { /* already closed */ }
  }

  private pump() {
    if (this.current || !this.alive || !this.session || !this.ready) return;
    const next = this.queue.shift();
    if (!next) return;
    const attempt = this.attempts;
    this.current = { ...next, chunks: [], rate: 24_000, timer: 0 };
    // The class cannot stand waiting: a line that has sent nothing back in
    // 6 s is treated as lost and read again elsewhere.
    this.armTimer(6_000);
    try {
      const text = "«" + next.text + "»";
      const mode = OmegaXLiveVoice.sendMode ?? (attempt % 2 === 0 ? "content" : "realtime");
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
    window.clearTimeout(current.timer);
    current.timer = window.setTimeout(() => {
      if (this.current !== current) return;
      if (current.chunks.length) {
        // Audio stopped mid-sentence: playing it would cut the teacher off, so
        // the line fails here and is read again on a fresh session.
        console.warn("[OmegaX Voice] GEMINI_LIVE audio stopped mid-line; retrying on a new session.", { sessionAgeMs: Date.now() - this.connectedAt });
        this.draining = true;
        this.finish(true);
        return;
      }
      console.warn("[OmegaX Voice] GEMINI_LIVE line timeout; session invalidated.", { sessionAgeMs: Date.now() - this.connectedAt });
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
      for (const pending of this.queue.splice(0)) pending.resolve(null);
      if (!this.current) this.close();
    }
    const content = message.serverContent as { modelTurn?: { parts?: Array<{ inlineData?: { data?: string; mimeType?: string } }> }; turnComplete?: boolean; interrupted?: boolean } | undefined;
    if (!content || !this.current) return;
    for (const part of content.modelTurn?.parts ?? []) {
      const data = part.inlineData?.data;
      if (!data) continue;
      const rate = Number(part.inlineData?.mimeType?.match(/rate=(\d+)/)?.[1]);
      if (rate) this.current.rate = rate;
      this.current.chunks.push(base64ToBytes(data));
      this.armTimer(8_000);
      // A reader that loops (re-reading the same sentence) never sends
      // turnComplete. Cap the audio at what this line can take to say, keep
      // just that, and start a clean session so the loop cannot continue.
      const bytes = this.current.chunks.reduce((sum, chunk) => sum + chunk.byteLength, 0);
      if (bytes > maxLineSeconds(this.current.text) * this.current.rate * 2) {
        console.warn("[OmegaX Voice] GEMINI_LIVE runaway audio (repeating); trimmed and session renewed.", { sessionAgeMs: Date.now() - this.connectedAt });
        this.current.chunks = trimPcm(this.current.chunks, Math.round(maxLineSeconds(this.current.text) * this.current.rate * 2));
        this.draining = true;
        this.finish();
        return;
      }
    }
    if (content.turnComplete || (content.interrupted && this.current?.chunks.length)) this.finish();
  }

  private finish(truncated = false) {
    const current = this.current;
    if (!current) return;
    this.current = null;
    window.clearTimeout(current.timer);
    if (!truncated && current.chunks.length && !OmegaXLiveVoice.sendMode) {
      OmegaXLiveVoice.sendMode = this.usedMode;
      console.info("[OmegaX Voice] GEMINI_LIVE send mode:", this.usedMode);
    }
    current.resolve(!truncated && current.chunks.length ? pcmToWav(current.chunks, current.rate) : null);
    if (this.draining) { this.close(); return; }
    this.pump();
  }

  private die() {
    this.alive = false;
    this.ready = false;
    for (const waiter of this.readyWaiters.splice(0)) waiter();
    if (this.current) { window.clearTimeout(this.current.timer); this.current.resolve(null); this.current = null; }
    for (const pending of this.queue.splice(0)) pending.resolve(null);
  }
}
