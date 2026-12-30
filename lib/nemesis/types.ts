/**
 * Shared vocabulary of the NEMESIS campaign. Pure types: no DOM, no three.js,
 * so the narrative engine, the persistence layer and the tests all share them.
 */

export type NemesisEmotion = "neutral" | "angry" | "sad" | "remorse" | "vengeance";

export const NEMESIS_EMOTIONS: readonly NemesisEmotion[] = ["neutral", "angry", "sad", "remorse", "vengeance"];

/** Where Nemesis looks while a beat plays. */
export type LookTarget = "player" | "board" | "down" | "away" | "table";

/** Named gestures. The actor maps each one to a clip, a procedural pose, or both. */
export type GestureId =
  | "none"
  | "explain" // open palm, small beat gestures
  | "point-board" // points at the element currently being drawn
  | "arms-crossed"
  | "hand-on-chest"
  | "head-lowered"
  | "turn-away"
  | "challenge" // chin up, one step forward
  | "clench"
  | "relaxed"
  | "hands-behind"
  | "tilt"; // tense fists, controlled anger

/** Places Nemesis can walk to. World coordinates live in room-layout.ts. */
export type AnchorId = "table-top" | "table-side" | "player-front" | "board-front" | "room-center";

export type ChapterId =
  | "creation"
  | "purpose"
  | "first-experiments"
  | "creators"
  | "contempt"
  | "isolation"
  | "abandonment"
  | "resentment"
  | "decision"
  | "chosen";

export type StoryBeat = {
  id: string;
  chapter: ChapterId;
  /** What Nemesis says. Spanish, in his voice. Also the subtitle. */
  text: string;
  /** Other first lines: which one is heard depends on the campaign. */
  alt?: string[];
  emotion: NemesisEmotion;
  look: LookTarget;
  gesture: GestureId;
  /** Walk here before speaking (the line may start while he is still turning). */
  moveTo?: AnchorId;
  /** Id of the board sequence drawn while this line is spoken (board-script.ts). */
  board?: string;
  /** Hold still and silent for this long (ms) before the line: the pauses a person leaves. */
  /** Metres towards the player (positive) or away from them (negative), when the line starts. */
  step?: number;
  pauseBeforeMs?: number;
  pauseAfterMs?: number;
  /** Autosave after this beat finishes (a safe point). */
  checkpoint?: boolean;
};

export type StoryChapter = {
  id: ChapterId;
  index: number;
  title: string;
  /** Unlocks this record in ARCHIVOS / REGISTROS once the chapter has been heard. */
  record: { code: string; title: string; summary: string };
  beats: StoryBeat[];
};

export type ChallengeArea = "sociales" | "lectura" | "etica" | "historia" | "ciencias" | "datos" | "matematicas";

export type RubricKey = "thesis" | "coherence" | "evidence" | "criticalThinking" | "counterargument" | "uncertainty" | "clarity";

export const RUBRIC_KEYS: readonly RubricKey[] = [
  "thesis",
  "coherence",
  "evidence",
  "criticalThinking",
  "counterargument",
  "uncertainty",
  "clarity",
];

/** 0..5 per dimension. */
export type RubricScores = Record<RubricKey, number>;

export type ChallengeStage =
  | "context"
  | "provocation"
  | "position"
  | "answer"
  | "counter"
  | "evidence"
  | "second"
  | "verdict";

export const CHALLENGE_STAGES: readonly ChallengeStage[] = [
  "context",
  "provocation",
  "position",
  "answer",
  "counter",
  "evidence",
  "second",
  "verdict",
];

/** A flaw planted in the provocation. Seeing it is what the debate is about. */
export type Trap = {
  id: string;
  /** Name shown to the student once the debate is over. */
  name: string;
  /** Ways of pointing at it, without accents. Each entry is one idea: every word group inside must appear ("a+b"). */
  seen: string[];
  /** What Nemesis answers when the student did not see it. */
  counter: string;
};

export type Challenge = {
  id: string;
  area: ChallengeArea;
  /** 1..5: the campaign orders challenges by it and Nemesis raises his tone with it. */
  tier: 1 | 2 | 3 | 4 | 5;
  title: string;
  /** Always shown as a simulation when it is fiction. */
  simulation: boolean;
  context: string;
  provocation: string;
  /** The position the student must defend or take apart. */
  position: string;
  /** Figures the student has to read, if any. */
  data?: { caption: string; headers: string[]; rows: string[][] };
  traps: Trap[];
  /** What a good answer touches; used by the local evaluator and as a hint for the model. */
  anchors: string[];
  /** Real, checkable facts only. Each carries where it can be checked. */
  facts: Array<{ claim: string; source: string }>;
  /** For an answer that saw every trap: the hardest objection that remains. */
  fallbackCounter: string;
  fallbackEvidence: string;
};

export type ChallengeAttempt = {
  text: string;
  at: number;
  scores?: RubricScores;
};

export type ChallengeRecord = {
  challengeId: string;
  stage: ChallengeStage;
  attempts: ChallengeAttempt[];
  counter?: string;
  /** The thesis Nemesis understood, quoted from the student's own words. */
  thesis?: string;
  evidenceRequest?: string;
  /** Final points once the verdict is given. */
  points?: number;
  maxPoints: number;
  verdict?: { scores: RubricScores; summary: string; weakest: RubricKey; strongest: RubricKey; emotion: NemesisEmotion };
  completedAt?: number;
};

export type CaseStage = "accusation" | "evidence" | "question" | "defence" | "counter" | "deepen" | "question2" | "resolution";

export type CaseRecord = {
  caseId: string;
  stage: CaseStage;
  /** Options chosen in each question, in order: the first is what counts most. */
  picks: [number[], number[]];
  defence?: string;
  thesis?: string;
  counter?: string;
  scores?: Record<string, number>;
  points?: number;
  /** Ideas the defence did not touch: what this student finds hard. */
  missed?: string[];
  completedAt?: number;
};

export type CampaignPhase = "lobby" | "story" | "challenges" | "archive";

export type CampaignState = {
  version: 1;
  /** Monotonic counter used to resolve device conflicts (newest wins). */
  seq: number;
  startedAt: number;
  updatedAt: number;
  phase: CampaignPhase;
  /** The intro on the table has been seen; a resumed campaign skips it. */
  introDone: boolean;
  chapterIndex: number;
  /** Index of the next beat to play inside the chapter. */
  beatIndex: number;
  seenBeats: string[];
  /** Chapters fully heard (unlocks records). */
  chaptersDone: ChapterId[];
  emotion: NemesisEmotion;
  /** Offences Nemesis remembers; raises the edge of his tone. */
  grudges: number;
  challenges: Record<string, ChallengeRecord>;
  /** Order in which challenges are offered. */
  challengeOrder: string[];
  currentChallenge: string | null;
  score: number;
  maxScore: number;
  /** Id of the case that comes before each chapter. Missing in campaigns older than the cases. */
  casePlan?: string[];
  cases?: Record<string, CaseRecord>;
  /** Short quotes of what the student argued, newest last (campaign memory). */
  argumentMemory: Array<{ challengeId: string; position: string; at: number }>;
};

export const CAMPAIGN_MAX_SCORE = 500;
