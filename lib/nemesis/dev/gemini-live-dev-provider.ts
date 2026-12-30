/**
 * Gemini Live in the laboratory: a real two-way conversation, for a developer
 * and an authorised adult on their own machine. See live-gate.ts for who gets a
 * token and docs/NEMESIS_LIVE_LAB.md for why students never do.
 *
 * The browser only holds a one-use token; the persona, the voice and the board
 * tools are locked in it by the server. Audio goes both ways all the time: the
 * microphone never stops while she speaks, so she can be interrupted. When that
 * happens, whatever was scheduled is dropped, the mouth closes and the drawings
 * that were waiting are cancelled.
 *
 * Gemini does not send visemes: the mouth is read from the sound being heard.
 */
import type { FetchLike } from "../persistence";
import type { Viseme } from "../lipsync";
import type { LiveContext } from "../live-persona";
import { sampleSpectrum } from "../recorded";
import type { VoiceEvents, VoiceProvider, VoiceState } from "../voice-provider";

type FunctionCall = { id?: string; name?: string; args?: Record<string, unknown> };
type Session = { sendRealtimeInput: (p: Record<string, unknown>) => void; sendToolResponse: (p: { functionResponses: Array<{ id?: string; name?: string; response: Record<string, unknown> }> }) => void; close: () => void };
type ServerContent = { interrupted?: boolean; turnComplete?: boolean; modelTurn?: { parts?: Array<{ inlineData?: { data?: string; mimeType?: string } }> }; inputTranscription?: { text?: string }; outputTranscription?: { text?: string } };
export type ServerMessage = { serverContent?: ServerContent; toolCall?: { functionCalls?: FunctionCall[] }; toolCallCancellation?: { ids?: string[] }; sessionResumptionUpdate?: { newHandle?: string; resumable?: boolean }; goAway?: { timeLeft?: string } };
export type LabOptions = { model: string; tester: string; endpoint?: string };

const CONNECT_MS = 12_000;
/** The lab closes by itself: nobody leaves a microphone open over lunch. */
const IDLE_MS = 4 * 60_000;
const MAX_RECONNECTS = 3;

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

export class GeminiLiveDevProvider implements VoiceProvider {
  readonly id = "gemini-live-dev";
  state: VoiceState = "closed";
  private open = false;
  private session: Session | null = null;
  private stream: MediaStream | null = null;
  private mic: AudioNode[] = [];
  private queue: LiveQueue | null = null;
  private analyser: AnalyserNode | null = null;
  private bins: Uint8Array<ArrayBuffer> | null = null;
  private said = "";
  private heard = "";
  private muted = false;
  private handle: string | null = null;
  private retries = 0;
  private context: LiveContext | null = null;
  private lastHeard = 0;
  private lastActivity = 0;
  private answered = true;
  private watch: ReturnType<typeof setInterval> | null = null;
  private readonly cancelled = new Set<string>();

  constructor(private readonly output: () => { ctx: AudioContext; node: AudioNode } | null, private readonly request: FetchLike, private readonly options: LabOptions, private readonly events: VoiceEvents) {}

  private set(s: VoiceState) {
    if (this.state === s) return;
    this.state = s;
    this.events.onState(s);
  }

  async start(context: LiveContext): Promise<void> {
    this.open = true;
    this.context = context;
    this.set("connecting");
    const out = this.output();
    if (!out) return this.stop("Toca la pantalla para activar el sonido y vuelve a intentarlo.");
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    } catch {
      return this.stop("No hay permiso para usar el micrófono.");
    }
    if (!this.open) return this.release();
    const { ctx, node } = out;
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 1024;
    this.analyser.smoothingTimeConstant = 0.45;
    this.bins = new Uint8Array(this.analyser.frequencyBinCount);
    this.analyser.connect(node);
    this.queue = new LiveQueue(ctx, this.analyser);
    try {
      await this.connect();
      // the microphone is read in its own thread (AudioWorklet), never on the one that draws
      await ctx.audioWorklet.addModule("/audio/orby-audio-capture.worklet.js");
      if (!this.open || !this.stream) return this.release();
      const source = ctx.createMediaStreamSource(this.stream);
      const capture = new AudioWorkletNode(ctx, "orby-audio-capture");
      capture.port.onmessage = (e: MessageEvent<ArrayBuffer>) => {
        if (!this.muted) this.session?.sendRealtimeInput({ audio: { data: encode(e.data), mimeType: "audio/pcm;rate=16000" } });
      };
      source.connect(capture);
      this.mic = [source, capture];
      this.lastActivity = performance.now();
      this.watch = setInterval(() => performance.now() - this.lastActivity > IDLE_MS && this.stop("Sesión cerrada por inactividad."), 5000);
    } catch (error) {
      this.stop(error instanceof Error ? error.message : "No se pudo abrir Gemini Live.");
    }
  }

  private async connect() {
    const response = await this.request(this.options.endpoint ?? "/api/dev/nemesis-live", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ context: this.context, model: this.options.model, tester: this.options.tester, resume: this.handle }) });
    const granted = (await response.json().catch(() => ({}))) as { token?: string; model?: string; error?: string };
    if (!response.ok || !granted.token || !granted.model) throw new Error(granted.error ?? "El laboratorio no concedió acceso.");
    const { GoogleGenAI, Modality } = await import("@google/genai");
    const ai = new GoogleGenAI({ apiKey: granted.token, httpOptions: { apiVersion: "v1alpha" } });
    let late = false;
    const opening = ai.live.connect({
      model: granted.model,
      config: { responseModalities: [Modality.AUDIO], inputAudioTranscription: {}, outputAudioTranscription: {} },
      callbacks: { onmessage: (m) => this.receive(m as unknown as ServerMessage), onerror: () => this.dropped(), onclose: () => this.dropped() },
    });
    const timer = new Promise<never>((_, fail) => setTimeout(() => { late = true; fail(new Error("Gemini Live no respondió a tiempo.")); }, CONNECT_MS));
    void opening.then((s) => late && s.close()).catch(() => undefined);
    const session = await Promise.race([opening, timer]);
    if (!this.open) return session.close();
    this.session = session as unknown as Session;
    this.set("listening");
  }

  /** The connection fell. With a handle the conversation goes on where it was. */
  private dropped() {
    if (!this.open || this.state === "reconnecting" || this.state === "connecting") return;
    this.session = null;
    this.queue?.flush();
    if (!this.handle || this.retries >= MAX_RECONNECTS) return this.stop("Se cortó la conexión con Gemini Live.");
    this.retries += 1;
    this.set("reconnecting");
    setTimeout(() => {
      if (this.open) this.connect().catch(() => this.stop("Se cortó la conexión con Gemini Live."));
    }, 400 * 2 ** this.retries);
  }

  /** Public for the tests: one message of the server. */
  receive(message: ServerMessage) {
    if (!this.open) return;
    this.lastActivity = performance.now();
    const update = message.sessionResumptionUpdate;
    if (update?.resumable && update.newHandle) this.handle = update.newHandle;
    for (const id of message.toolCallCancellation?.ids ?? []) this.cancelled.add(id);
    for (const call of message.toolCall?.functionCalls ?? []) void this.answer(call);
    const content = message.serverContent;
    if (!content) return;
    if (content.interrupted) {
      this.queue?.flush();
      this.said = "";
      this.events.onSaid("", true);
      this.events.onInterrupted?.();
      this.set("listening");
    }
    if (content.inputTranscription?.text) {
      this.heard += content.inputTranscription.text;
      this.lastHeard = performance.now();
      this.answered = false;
      this.events.onHeard(this.heard.trim(), false);
    }
    if (content.outputTranscription?.text) {
      this.closeHeard();
      this.said += content.outputTranscription.text;
      this.events.onSaid(this.said.trim(), false);
    }
    for (const part of content.modelTurn?.parts ?? []) if (part.inlineData?.data) {
      const rate = Number(/rate=(\d+)/.exec(part.inlineData.mimeType ?? "")?.[1] ?? 24000);
      if (!this.answered && this.lastHeard) this.events.onLatency?.(Math.round(performance.now() - this.lastHeard));
      this.answered = true;
      this.queue?.push(decode(part.inlineData.data), rate);
      this.set("speaking");
    }
    if (content.turnComplete) {
      this.retries = 0;
      if (this.said) this.events.onSaid(this.said.trim(), true);
      this.said = "";
    }
  }

  private closeHeard() {
    if (!this.heard) return;
    this.events.onHeard(this.heard.trim(), true);
    this.heard = "";
  }

  /** Carries out an action and tells the model how it ended, with the same id. */
  private async answer(call: FunctionCall) {
    const id = call.id ?? "";
    const result = this.events.onTool ? await this.events.onTool({ id, name: call.name ?? "", args: call.args ?? {} }) : { id, status: "failed" as const, reason: "sin pizarra" };
    if (this.cancelled.delete(id)) return;
    this.session?.sendToolResponse({ functionResponses: [{ id: call.id, name: call.name, response: { status: result.status, ...(result.reason ? { message: result.reason } : {}), ...(result.element ? { element: result.element } : {}) } }] });
  }

  sendText(text: string) {
    const clean = text.trim().slice(0, 1500);
    if (!clean || !this.session) return;
    this.queue?.flush();
    this.lastHeard = performance.now();
    this.answered = false;
    this.lastActivity = performance.now();
    this.events.onHeard(clean, true);
    this.session.sendRealtimeInput({ text: clean });
    this.set("thinking");
  }

  setMuted(on: boolean) {
    this.muted = on;
    this.stream?.getAudioTracks().forEach((t) => (t.enabled = !on));
    if (on) this.session?.sendRealtimeInput({ audioStreamEnd: true });
  }

  mouth(out: Partial<Record<Viseme, number>>) {
    if (this.state === "speaking" && this.queue && !this.queue.busy) this.set("listening");
    if (this.state === "speaking" && this.analyser && this.bins) {
      this.analyser.getByteFrequencyData(this.bins);
      sampleSpectrum(this.bins, this.analyser.context.sampleRate / this.analyser.fftSize, out);
    } else for (const k in out) out[k as Viseme] = 0;
  }

  private release() {
    if (this.watch) clearInterval(this.watch);
    this.watch = null;
    this.queue?.flush();
    this.mic.forEach((n) => {
      n.disconnect();
      if (typeof AudioWorkletNode !== "undefined" && n instanceof AudioWorkletNode) n.port.onmessage = null;
    });
    this.mic = [];
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.analyser?.disconnect();
    this.analyser = null;
    try {
      this.session?.close();
    } catch {
      // already closed by the server
    }
    this.session = null;
  }

  stop(reason: string | null = null) {
    if (!this.open) return;
    this.closeHeard();
    this.open = false;
    this.handle = null;
    this.release();
    this.set("closed");
    this.events.onEnd(reason);
  }
}
