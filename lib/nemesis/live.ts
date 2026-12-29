/**
 * A spoken conversation with Nemesis over Gemini Live. The browser only holds
 * a one-use token; the persona and the context are locked in it by the server.
 *
 * The playback queue lives here so that an interruption is immediate: when the
 * student starts to speak, whatever was scheduled is dropped, the mouth closes
 * and the transcript of the cut sentence is not used.
 */
import type { FetchLike } from "./persistence";
import type { Viseme } from "./lipsync";
import type { LiveContext } from "./live-persona";
import { sampleSpectrum } from "./recorded";

export type LiveState = "connecting" | "listening" | "speaking" | "closed";
type Session = { sendRealtimeInput: (p: Record<string, unknown>) => void; sendClientContent: (p: Record<string, unknown>) => void; close: () => void };
type ServerContent = { interrupted?: boolean; turnComplete?: boolean; modelTurn?: { parts?: Array<{ inlineData?: { data?: string; mimeType?: string } }> }; inputTranscription?: { text?: string }; outputTranscription?: { text?: string } };

export type LiveEvents = {
  onState: (s: LiveState) => void;
  /** What the student said, as it is understood. `done`: the turn is closed. */
  onHeard: (text: string, done: boolean) => void;
  onSaid: (text: string) => void;
  onEnd: (reason: string | null) => void;
};

/** Audio scheduled back to back. Separate from the network so that it can be tested. */
export class LiveQueue {
  private at = 0;
  private readonly live = new Set<AudioBufferSourceNode>();
  constructor(private readonly ctx: AudioContext, private readonly out: AudioNode) {}
  push(pcm: Int16Array, rate: number) {
    if (!pcm.length) return;
    const buffer = this.ctx.createBuffer(1, pcm.length, rate);
    const d = buffer.getChannelData(0);
    for (let i = 0; i < pcm.length; i += 1) d[i] = pcm[i] / 32768;
    const s = this.ctx.createBufferSource();
    s.buffer = buffer;
    s.connect(this.out);
    this.at = Math.max(this.at, this.ctx.currentTime + 0.04);
    s.start(this.at);
    this.at += buffer.duration;
    this.live.add(s);
    s.onended = () => this.live.delete(s);
  }
  /** Drops everything that was still to be heard. */
  flush() {
    for (const s of this.live) {
      s.onended = null;
      try {
        s.stop();
      } catch {
        // not started
      }
    }
    this.live.clear();
    this.at = 0;
  }
  get busy(): boolean {
    return this.live.size > 0;
  }
}

const decode = (b64: string): Int16Array => {
  const raw = atob(b64);
  const bytes = new Uint8Array(raw.length - (raw.length % 2));
  for (let i = 0; i < bytes.length; i += 1) bytes[i] = raw.charCodeAt(i);
  return new Int16Array(bytes.buffer);
};
const encode = (buffer: ArrayBuffer): string => {
  const bytes = new Uint8Array(buffer);
  let s = "";
  for (let i = 0; i < bytes.length; i += 1) s += String.fromCharCode(bytes[i]);
  return btoa(s);
};

export async function liveAvailable(request: FetchLike): Promise<boolean> {
  try {
    const r = await request("/api/nemesis/live", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ probe: true }) });
    return r.ok && ((await r.json()) as { available?: boolean }).available === true;
  } catch {
    return false;
  }
}

export class NemesisLive {
  state: LiveState = "connecting";
  private session: Session | null = null;
  private stream: MediaStream | null = null;
  private mic: AudioNode[] = [];
  private queue: LiveQueue | null = null;
  private analyser: AnalyserNode | null = null;
  private bins: Uint8Array<ArrayBuffer> | null = null;
  private said = "";
  private heard = "";

  constructor(private readonly output: () => { ctx: AudioContext; node: AudioNode } | null, private readonly events: LiveEvents) {}

  private set(s: LiveState) {
    if (this.state === s || this.state === "closed") return;
    this.state = s;
    this.events.onState(s);
  }

  async open(request: FetchLike, context: LiveContext): Promise<void> {
    const out = this.output();
    if (!out) return this.close("Toca la pantalla para activar el sonido y vuelve a intentarlo.");
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    } catch {
      return this.close("No hay permiso para usar el micrófono. Puedes responder por escrito.");
    }
    try {
      const res = await request("/api/nemesis/live", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(context) });
      const granted = (await res.json()) as { available?: boolean; token?: string; model?: string };
      if (!granted.available || !granted.token || !granted.model) return this.close("Gemini Live no está disponible en esta cuenta.");
      const { GoogleGenAI, Modality } = await import("@google/genai");
      const ai = new GoogleGenAI({ apiKey: granted.token, httpOptions: { apiVersion: "v1alpha" } });
      const { ctx, node } = out;
      this.analyser = ctx.createAnalyser();
      this.analyser.fftSize = 1024;
      this.analyser.smoothingTimeConstant = 0.45;
      this.bins = new Uint8Array(this.analyser.frequencyBinCount);
      this.analyser.connect(node);
      this.queue = new LiveQueue(ctx, this.analyser);
      const session = await ai.live.connect({
        model: granted.model,
        config: { responseModalities: [Modality.AUDIO], inputAudioTranscription: {}, outputAudioTranscription: {} },
        callbacks: {
          onmessage: (m) => this.receive((m as { serverContent?: ServerContent }).serverContent),
          onerror: () => this.close("Se cortó la conexión con Gemini Live."),
          onclose: () => this.close(null),
        },
      });
      if (this.state === "closed") return session.close();
      this.session = session as unknown as Session;
      await ctx.audioWorklet.addModule("/audio/orby-audio-capture.worklet.js");
      const source = ctx.createMediaStreamSource(this.stream);
      const capture = new AudioWorkletNode(ctx, "orby-audio-capture");
      capture.port.onmessage = (e: MessageEvent<ArrayBuffer>) => this.session?.sendRealtimeInput({ audio: { data: encode(e.data), mimeType: "audio/pcm;rate=16000" } });
      source.connect(capture);
      this.mic = [source, capture];
      this.set("listening");
    } catch (error) {
      console.warn("[nemesis live]", error instanceof Error ? error.message : error);
      this.close("No se pudo abrir Gemini Live. Puedes seguir por escrito.");
    }
  }

  /** Public for the tests: one message of the server. */
  receive(content: ServerContent | undefined) {
    if (!content || this.state === "closed") return;
    if (content.interrupted) {
      this.queue?.flush();
      this.said = "";
      this.events.onSaid("");
      this.set("listening");
    }
    if (content.inputTranscription?.text) {
      this.heard += content.inputTranscription.text;
      this.events.onHeard(this.heard.trim(), false);
    }
    if (content.outputTranscription?.text) {
      if (this.heard) {
        this.events.onHeard(this.heard.trim(), true);
        this.heard = "";
      }
      this.said += content.outputTranscription.text;
      this.events.onSaid(this.said.trim());
    }
    for (const part of content.modelTurn?.parts ?? []) if (part.inlineData?.data) {
      const rate = Number(/rate=(\d+)/.exec(part.inlineData.mimeType ?? "")?.[1] ?? 24000);
      this.queue?.push(decode(part.inlineData.data), rate);
      this.set("speaking");
    }
    if (content.turnComplete) this.said = "";
  }

  /** Every frame: the mouth, from what is being heard at this moment. */
  mouth(out: Partial<Record<Viseme, number>>) {
    if (this.state === "speaking" && this.queue && !this.queue.busy) this.set("listening");
    if (this.analyser && this.bins) {
      this.analyser.getByteFrequencyData(this.bins);
      sampleSpectrum(this.bins, this.analyser.context.sampleRate / this.analyser.fftSize, out);
    }
  }

  close(reason: string | null = null) {
    if (this.state === "closed") return;
    if (this.heard) this.events.onHeard(this.heard.trim(), true);
    this.state = "closed";
    this.queue?.flush();
    this.mic.forEach((n) => n.disconnect());
    this.stream?.getTracks().forEach((t) => t.stop());
    this.analyser?.disconnect();
    try {
      this.session?.close();
    } catch {
      // already closed by the server
    }
    this.session = null;
    this.events.onState("closed");
    this.events.onEnd(reason);
  }
}
