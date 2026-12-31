/**
 * Traceability and idempotence for the class voice.
 *
 * Every event of the voice pipeline carries ids: session (one Gemini Live
 * connection), turn (one line sent to it), line (the class's line counter),
 * and a per-turn sequence number for each transcript segment, audio chunk and
 * playback event. The trace NEVER stores text or audio: only counts, byte
 * lengths, a short fingerprint (to correlate, not to read) and short enums.
 *
 * The ledger makes the pipeline idempotent: a message delivered twice (a
 * replay after a reconnect, an SDK callback fired again) is dropped, an
 * event for a turn that already ended is "late" and dropped, while the same
 * sentence said in ANOTHER turn is never mistaken for a duplicate.
 */

export type VoiceEventKind =
  | "send" | "transcript" | "audio" | "turn-complete" | "interrupted" | "cut" | "echo" | "note-read"
  | "late" | "duplicate" | "cancel" | "go-away" | "stall" | "short" | "close" | "play-start" | "play-end" | "subtitle";

export type VoiceIds = { session: string; turn: string; line: number };
type Detail = Record<string, number | boolean | string>;
export type VoiceEvent = VoiceIds & { n: number; at: number; seq: number; kind: VoiceEventKind; detail: Detail };

let idCounter = 0;
/** Short, unique within the page: s-… for sessions, t-… for turns. */
export function newVoiceId(prefix: "s" | "t"): string {
  idCounter += 1;
  return prefix + "-" + idCounter.toString(36) + Math.floor(Math.random() * 1296).toString(36);
}

/** FNV-1a: enough to tell two lines apart in a log; it cannot be reversed into text. */
export function fingerprint(value: string): string {
  let hash = 0x811c9dc5;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

/** Only short machine-like strings survive: free text can never enter a log. */
function safeDetail(detail: Detail): Detail {
  const clean: Detail = {};
  for (const [key, value] of Object.entries(detail)) {
    if (typeof value === "string") { if (/^[a-z0-9:_-]{1,24}$/i.test(value)) clean[key] = value; }
    else clean[key] = value;
  }
  return clean;
}

export type VoiceTrace = ReturnType<typeof createVoiceTrace>;

export function createVoiceTrace(capacity = 400, clock: () => number = () => Date.now()) {
  const events: VoiceEvent[] = [];
  const seqByTurn = new Map<string, number>();
  let total = 0;
  return {
    record(kind: VoiceEventKind, ids: VoiceIds, detail: Detail = {}): VoiceEvent {
      total += 1;
      const seq = (seqByTurn.get(ids.turn) ?? 0) + 1;
      seqByTurn.set(ids.turn, seq);
      const event: VoiceEvent = { ...ids, n: total, at: clock(), seq, kind, detail: safeDetail(detail) };
      events.push(event);
      if (events.length > capacity) events.shift();
      return event;
    },
    events: () => events.slice(),
    forTurn: (turn: string) => events.filter((event) => event.turn === turn),
    count: (kind: VoiceEventKind, turn?: string) => events.filter((event) => event.kind === kind && (!turn || event.turn === turn)).length,
    /** One line per turn for a console: ids and counters, never text. */
    summary(): Array<{ turn: string; line: number; counts: Record<string, number> }> {
      const byTurn = new Map<string, { turn: string; line: number; counts: Record<string, number> }>();
      for (const event of events) {
        const entry = byTurn.get(event.turn) ?? { turn: event.turn, line: event.line, counts: {} };
        entry.counts[event.kind] = (entry.counts[event.kind] ?? 0) + 1;
        byTurn.set(event.turn, entry);
      }
      return [...byTurn.values()];
    },
  };
}

export type SegmentVerdict = "accept" | "duplicate" | "late";

/**
 * Idempotent acceptance of the segments of a turn. Keys are per turn, so
 * identical content in two different turns is accepted both times.
 */
export function createSegmentLedger() {
  const sealed = new Set<string>();
  const last = new Map<string, { transcript: string; audio: string }>();
  return {
    /** The turn ended: anything that arrives for it afterwards is late. */
    seal(turn: string) { sealed.add(turn); },
    isSealed: (turn: string) => sealed.has(turn),
    /**
     * `key` is a fingerprint of the segment's content. A long enough segment
     * identical to the previous one of the SAME turn is a replay (natural
     * speech never produces the same 16-character transcript chunk or the same
     * non-silent audio chunk twice in a row).
     */
    accept(turn: string, kind: "transcript" | "audio", key: string, size: number): SegmentVerdict {
      if (sealed.has(turn)) return "late";
      const memory = last.get(turn) ?? { transcript: "", audio: "" };
      const minimum = kind === "transcript" ? 16 : 480;
      if (size >= minimum && memory[kind] === key) return "duplicate";
      memory[kind] = key;
      last.set(turn, memory);
      return "accept";
    },
    forget(turn: string) { last.delete(turn); },
  };
}

/** Peak-to-peak of 16-bit little-endian PCM, to tell silence from sound. */
export function pcmIsSilent(chunk: Uint8Array): boolean {
  const view = new DataView(chunk.buffer, chunk.byteOffset, chunk.byteLength - (chunk.byteLength % 2));
  for (let offset = 0; offset < view.byteLength; offset += 2) if (Math.abs(view.getInt16(offset, true)) > 200) return false;
  return true;
}

/** Fingerprint of an audio chunk from its length and a sparse sample of its bytes. */
export function audioKey(chunk: Uint8Array): string {
  let hash = chunk.byteLength;
  const step = Math.max(1, Math.floor(chunk.byteLength / 64));
  for (let index = 0; index < chunk.byteLength; index += step) hash = (Math.imul(hash, 31) + chunk[index]) >>> 0;
  return hash.toString(16) + ":" + chunk.byteLength;
}
