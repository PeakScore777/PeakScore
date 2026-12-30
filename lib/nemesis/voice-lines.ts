/**
 * Every fixed line of Nemesis: what the recorded voice has to cover.
 * scripts/nemesis/voice/render.py reads this list, and a test checks that each
 * line has its recording and that the recording says the current text.
 */
import { TEMPLATE_IDS, buildCase } from "./case-bank";
import { CASE_LINES } from "./case-lines";
import { AUTHORED_CASES } from "./cases";
import { CHALLENGES } from "./challenges";
import { VERDICT_LINES } from "./evaluation";
import { ALL_STORY_BEATS, INTRO_FLOOR_BEATS, INTRO_TABLE_BEATS, closingLine } from "./story";
import type { NemesisEmotion } from "./types";
import { voiceKey } from "./voice-key";

export type VoiceLine = { key: string; text: string; emotion: NemesisEmotion; lang?: "en" };

export function allVoiceLines(): VoiceLine[] {
  const lines: Array<[string, NemesisEmotion, "en"?]> = [];
  for (const b of [...INTRO_TABLE_BEATS, ...INTRO_FLOOR_BEATS, ...ALL_STORY_BEATS]) for (const text of [b.text, ...(b.alt ?? [])]) lines.push([text, b.emotion]);
  // the generated cases never say a figure out loud: any seed gives the same lines
  for (const c of [...AUTHORED_CASES, ...TEMPLATE_IDS.map((t) => buildCase(t, 1))]) {
    lines.push([c.accusation, "angry", c.lang], [c.ask, "neutral", c.lang], [c.hardest, "neutral", c.lang], [c.deepen.line, "neutral", c.lang]);
    for (const i of c.ideas) lines.push([i.counter, "neutral", c.lang]);
  }
  for (const l of Object.values(CASE_LINES.es).flat()) lines.push([l.text, l.emotion]);
  for (const l of Object.values(CASE_LINES.en).flat()) lines.push([l.text, l.emotion, "en"]);
  for (const c of CHALLENGES) {
    lines.push([c.provocation, "neutral"], [c.fallbackCounter, "neutral"], [c.fallbackEvidence, "neutral"]);
    for (const t of c.traps) lines.push([t.counter, "angry"]);
  }
  lines.push([VERDICT_LINES.strong, "remorse"], [VERDICT_LINES.good, "neutral"], [VERDICT_LINES.weakSad, "sad"], [VERDICT_LINES.weak, "neutral"], [VERDICT_LINES.evasive, "vengeance"]);
  for (const score of [500, 300, 0]) lines.push([closingLine(score), "remorse"]);
  const seen = new Map<string, VoiceLine>();
  for (const [text, emotion, lang] of lines) {
    const key = voiceKey(text);
    if (!seen.has(key)) seen.set(key, { key, text, emotion, ...(lang ? { lang } : {}) });
  }
  return [...seen.values()];
}
