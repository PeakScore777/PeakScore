/**
 * Every fixed line of Nemesis: what the recorded voice has to cover.
 * scripts/nemesis/voice/render.py reads this list, and a test checks that each
 * line has its recording and that the recording says the current text.
 */
import { CHALLENGES } from "./challenges";
import { VERDICT_LINES } from "./evaluation";
import { ALL_STORY_BEATS, INTRO_FLOOR_BEATS, INTRO_TABLE_BEATS, closingLine } from "./story";
import type { NemesisEmotion } from "./types";
import { voiceKey } from "./voice-key";

export type VoiceLine = { key: string; text: string; emotion: NemesisEmotion };

export function allVoiceLines(): VoiceLine[] {
  const lines: Array<[string, NemesisEmotion]> = [];
  for (const b of [...INTRO_TABLE_BEATS, ...INTRO_FLOOR_BEATS, ...ALL_STORY_BEATS]) lines.push([b.text, b.emotion]);
  for (const c of CHALLENGES) {
    lines.push([c.provocation, "neutral"], [c.fallbackCounter, "neutral"], [c.fallbackEvidence, "neutral"]);
    for (const t of c.traps) lines.push([t.counter, "angry"]);
  }
  lines.push([VERDICT_LINES.strong, "remorse"], [VERDICT_LINES.good, "neutral"], [VERDICT_LINES.weakSad, "sad"], [VERDICT_LINES.weak, "neutral"], [VERDICT_LINES.evasive, "vengeance"]);
  for (const score of [500, 300, 0]) lines.push([closingLine(score), "remorse"]);
  const seen = new Map<string, VoiceLine>();
  for (const [text, emotion] of lines) {
    const key = voiceKey(text);
    if (!seen.has(key)) seen.set(key, { key, text, emotion });
  }
  return [...seen.values()];
}
