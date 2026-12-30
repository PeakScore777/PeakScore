/**
 * A live voice for Nemesis, whoever provides it. The room, the board and her
 * face only know this contract: changing the provider means writing one class,
 * not touching the campaign.
 *
 * Two implementations:
 *  - GeminiLiveDevProvider (lib/nemesis/dev): the laboratory, on a developer's
 *    machine, with an authorised adult. It is never bundled with the campaign.
 *  - FutureProductionVoiceProvider: the place for a provider whose terms allow
 *    students under 18. Until there is one it says so, and the recorded voice
 *    keeps speaking.
 */
import type { Viseme } from "./lipsync";
import type { LiveContext } from "./live-persona";
import type { ActionResult } from "./board-tools";

export type VoiceState = "closed" | "connecting" | "listening" | "thinking" | "speaking" | "reconnecting";
export type VoiceToolCall = { id: string; name: string; args: Record<string, unknown> };
export type VoiceEvents = {
  onState: (s: VoiceState) => void;
  /** What the person said. `done`: the turn is closed. */
  onHeard: (text: string, done: boolean) => void;
  onSaid: (text: string, done: boolean) => void;
  /** The person spoke over her: the mouth is already closed and the audio dropped. */
  onInterrupted?: () => void;
  /** An action for the board. The answer goes back to the model: it knows if it really happened. */
  onTool?: (call: VoiceToolCall) => Promise<ActionResult>;
  /** Milliseconds between the last thing that was heard and her first sound. */
  onLatency?: (ms: number) => void;
  onEnd: (reason: string | null) => void;
};

export interface VoiceProvider {
  readonly id: string;
  readonly state: VoiceState;
  start(context: LiveContext): Promise<void>;
  /** The same conversation, by keyboard. */
  sendText(text: string): void;
  setMuted(on: boolean): void;
  /** Writes the shape of the mouth for what is sounding right now. Called every frame. */
  mouth(out: Partial<Record<Viseme, number>>): void;
  stop(reason?: string | null): void;
}

export class FutureProductionVoiceProvider implements VoiceProvider {
  readonly id = "production";
  readonly state: VoiceState = "closed";
  constructor(private readonly events: VoiceEvents) {}
  async start() {
    this.events.onEnd("Todavía no hay un proveedor de voz en vivo apto para estudiantes. Nemesis sigue con su voz grabada.");
  }
  sendText() {}
  setMuted() {}
  mouth() {}
  stop() {}
}
