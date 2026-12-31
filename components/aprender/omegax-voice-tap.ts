"use client";

import { SHUT, mouthOf, type Mouth } from "@/lib/ai/omegax-face";
import { shapeAt, soundsOf, speak, type Sound } from "@/lib/ai/omegax-visemes";

/**
 * What is sounding RIGHT NOW, for the face. The player that owns the line gives a reader of its last instants of audio; when the line
 * ends, is cut or the class is paused there is no reader and the mouth is shut. Nothing here plays or changes the sound.
 */
type Reader = () => { samples: ArrayLike<number>; rate: number } | null;
let reader: Reader | null = null;
/** Registers the audio of a line. The function it returns removes it, and only it: an old line never silences a new one. */
export function tapVoice(next: Reader): () => void { reader = next; return () => { if (reader === next) reader = null; }; }
/**
 * The words that go with that sound: the line and how many letters of it have been said (the clock of the subtitles). Between two
 * readings of that clock the place is carried on at the pace the voice has, never more than a third of a second ahead.
 */
let words: { text: string; sounds: Sound[]; at: number; when: number; pace: number } | null = null;
export function sayingLine(text: string, spoken: number, now = performance.now()): void {
  if (!words || words.text !== text || spoken < words.at) { words = { text, sounds: soundsOf(text), at: spoken, when: now, pace: 13 }; return; }
  const dt = now - words.when; if (spoken > words.at && dt > 40) { words.pace = Math.min(26, Math.max(6, words.pace * 0.7 + ((spoken - words.at) * 1000 / dt) * 0.3)); words.at = spoken; words.when = now; }
}
/** The mouth for this instant, or null when nobody is speaking. The sound commands; the letters say which vowel, and which lips close. */
export function readMouth(now = performance.now()): Mouth | null {
  if (!reader) return null; const heard = reader(); if (!heard) return null; const mouth = mouthOf(heard.samples, heard.rate), late = words ? now - words.when : Infinity;
  return speak(mouth, words && late < 700 && words.at < words.text.length ? shapeAt(words.sounds, words.at + (words.pace * Math.min(late, 330)) / 1000) : null);
}

let decoder: OfflineAudioContext | null = null;
/**
 * A clip that plays in an <audio> element. It is decoded apart and read at the clip's own clock, instead of routing the element
 * through Web Audio: if decoding fails, the voice still sounds and only the lips are lost.
 */
export function tapClip(blob: Blob, player: HTMLMediaElement, text?: string): () => void {
  let off = () => undefined as void, closed = false;
  void (async () => {
    try {
      decoder ??= new OfflineAudioContext(1, 1, 24_000); const audio = await decoder.decodeAudioData(await blob.arrayBuffer()); if (closed) return;
      const data = audio.getChannelData(0), rate = audio.sampleRate, size = Math.round(rate * 0.042);
      off = tapVoice(() => { if (player.paused || player.ended) return null; const at = Math.max(0, Math.round(player.currentTime * rate) - (size >> 1)); if (text && player.duration > 0) sayingLine(text, Math.round((player.currentTime / player.duration) * text.length)); return { samples: data.subarray(at, Math.min(data.length, at + size)), rate }; });
    } catch { /* unknown format: no lips for this clip */ }
  })();
  return () => { closed = true; off(); };
}
export { SHUT };
