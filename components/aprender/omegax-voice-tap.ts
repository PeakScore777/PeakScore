"use client";

import { SHUT, mouthOf, type Mouth } from "@/lib/ai/omegax-face";

/**
 * What is sounding RIGHT NOW, for the face. The player that owns the line gives a reader of its last instants of audio; when the line
 * ends, is cut or the class is paused there is no reader and the mouth is shut. Nothing here plays or changes the sound.
 */
type Reader = () => { samples: ArrayLike<number>; rate: number } | null;
let reader: Reader | null = null;
/** Registers the audio of a line. The function it returns removes it, and only it: an old line never silences a new one. */
export function tapVoice(next: Reader): () => void { reader = next; return () => { if (reader === next) reader = null; }; }
/** The mouth for this instant, or null when nobody is speaking. */
export function readMouth(): Mouth | null { if (!reader) return null; const now = reader(); return now ? mouthOf(now.samples, now.rate) : null; }

let decoder: OfflineAudioContext | null = null;
/**
 * A clip that plays in an <audio> element. It is decoded apart and read at the clip's own clock, instead of routing the element
 * through Web Audio: if decoding fails, the voice still sounds and only the lips are lost.
 */
export function tapClip(blob: Blob, player: HTMLMediaElement): () => void {
  let off = () => undefined as void, closed = false;
  void (async () => {
    try {
      decoder ??= new OfflineAudioContext(1, 1, 24_000); const audio = await decoder.decodeAudioData(await blob.arrayBuffer()); if (closed) return;
      const data = audio.getChannelData(0), rate = audio.sampleRate, size = Math.round(rate * 0.042);
      off = tapVoice(() => { if (player.paused || player.ended) return null; const at = Math.max(0, Math.round(player.currentTime * rate) - (size >> 1)); return { samples: data.subarray(at, Math.min(data.length, at + size)), rate }; });
    } catch { /* unknown format: no lips for this clip */ }
  })();
  return () => { closed = true; off(); };
}
export { SHUT };
