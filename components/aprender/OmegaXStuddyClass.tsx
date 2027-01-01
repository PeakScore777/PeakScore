"use client";

/**
 * OmegaX live class — Studdy architecture.
 *
 * A text model streams NDJSON actions (say / write / circle / highlight /
 * image / diagram / ask). This engine executes each line as soon as it
 * arrives: speech and drawing happen together, the board grows in columns
 * and the camera pans to the newest column. When a block ends without a
 * question, the next block is requested while the teacher is still talking,
 * so the class never stops on its own. The student can interrupt at any time
 * by voice or text, and the teacher answers immediately and continues.
 */

import { EXPRESSION, feel, type FaceMoment, type Feeling } from "@/lib/ai/omegax-face";
import { TUTORS, handoverNote, savedTutor, saveTutor, tutorIdOf, type TutorId, savedVoice } from "@/lib/ai/omegax-tutors";
import { myVoiceChanged } from "@/lib/ai/omegax-my-voice";
import { deliveryFor } from "@/lib/ai/omegax-delivery";
import { OmegaXTutor, TutorPicker } from "@/components/aprender/OmegaXTutor";
import { sayingLine, tapClip } from "@/components/aprender/omegax-voice-tap";
import { phaseOfLine, type PhaseState } from "@/lib/ai/omegax-phase";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type FormEvent, type ReactNode } from "react";
import { OmegaXArchivePhoto } from "@/components/aprender/OmegaXArchivePhoto";
import { archivePhotoFor, isArchivePhoto, PHOTO_ARCHIVE } from "@/lib/ai/omegax-photo-archive";
import { createPortal } from "react-dom";
import { Keyboard, LogOut, MessageSquareText, Mic, MicOff, MoreHorizontal, Pause, Play, RotateCcw, Send, Volume2, VolumeX, X, Users } from "lucide-react";
import { paintHistory } from "@/lib/ai/omegax-historia";
import { failedPictureText, pictureFailedLine, pointsAtPicture, type PictureFailure } from "@/lib/ai/omegax-image-talk";
import { locatePills, pillsFromSpec, type ImagePill } from "@/lib/ai/omegax-image-spec";
import { createOrbyTeachingIllustration } from "@/components/aprender/orby-illustration-client";
import { resolveIcfesClassSubject } from "@/lib/ai/icfes-subject";
import { answerOmegaXSession, compactOmegaXSession, createOmegaXSessionState, gradeOmegaXSession, reduceOmegaXSession, type OmegaXSessionState } from "@/lib/ai/omegax-session-state";
import { OrbyIllustrationError } from "@/lib/ai/orby-illustration-pipeline";
import { isRepeatedLine, isRepeatedNote, isTeacherEchoHeard } from "@/lib/ai/omegax-line-dedupe";
import { OmegaXScienceDiagram } from "@/components/aprender/OmegaXScienceDiagram";
import { buildScienceScene, scienceReservedHeight, validateScene } from "@/lib/ai/omegax-science-diagrams";
import { ART_META, artKeyFor, artLayerOf, artLayersFor, artMetaFor } from "@/lib/ai/omegax-art";
import { attention, compactOps, type DrawOp } from "@/lib/ai/drawing/free";
import { OmegaXSketch, type OmegaXSketchItem } from "@/components/aprender/OmegaXSketch";
import { OmegaXIncline, OmegaXPlot, OmegaXPlotPanel } from "@/components/aprender/OmegaXPrecise";
import { OmegaXChart, OmegaXMap, OmegaXTimeline } from "@/components/aprender/OmegaXDataVisuals";
import { OmegaXSimulation, simulationHeight } from "@/components/aprender/OmegaXSimulation";
import { cleanValues, describeSim, SIMULATIONS, type SimAction, type SimValues } from "@/lib/ai/omegax-simulations";
import { assembleDirectives, createDirector, direct, directorDirective, latest, type DirectorMemory } from "@/lib/ai/omegax-director";
import { resolveVisualCommand, visualCommandLine, type BoardVisual, type VisualCommand } from "@/lib/ai/omegax-visual-command";
import { nameLine, resolveVoiceCommand, saysOldName } from "@/lib/ai/omegax-voice-command";
import { checkClaims } from "@/lib/ai/omegax-verify";
import { CHECKPOINT_VERSION, dropLocal, fitCheckpoint, lessonBase, loadLocal, MAX_BYTES, mergeMastery, newest, readCheckpoint, resumeCard, resumeMessage, sameGeometry, saveLocal, storableElement, worthResuming, type Checkpoint, type LastHeard } from "@/lib/ai/omegax-checkpoint";
import { supabase } from "@/lib/supabase/client";
import { classDirective, questionDefects } from "@/lib/ai/omegax-class-director";
import { conceptKey, loadMastery, recordEvidence, saveMastery, seedPedagogy, type MasteryBook } from "@/lib/ai/omegax-mastery";
import { OmegaXAnnotatedImage } from "@/components/aprender/OmegaXAnnotatedImage";
import { OmegaXLiveVoice, type OmegaXLiveLine } from "@/components/aprender/omegax-live-voice";
import { createVoiceLineMetrics, fallbackPlaybackRate, logVoiceLine, type VoiceEndReason } from "@/components/aprender/omegax-voice-metrics";
import { pauseOmegaXAudio, playPcmStream, resumeOmegaXAudio, unlockOmegaXAudio } from "@/components/aprender/omegax-pcm-player";
import { classifyOmegaXQuestion, createOmegaXLineParser, gradeOmegaXFormalAnswer, isQuestionToStudent, parseOmegaXOptions, type OmegaXFormalCheck, omegaXImageModeFor, omegaXSketchMisusedFor, omegaXTopicNeedsIllustration, sanitizeOmegaXCaption, type OmegaXAction, type OmegaXClassEvent, type OmegaXColor, type OmegaXImageLabel, type OmegaXMarkColor, type OmegaXWriteStyle } from "@/lib/ai/omegax-stream-protocol";
import type { OrbyIllustrationLabel } from "@/lib/ai/orby-illustration";
import { createImageJobRegistry, type ImageJobRegistry } from "@/lib/ai/omegax-image-jobs";
import { createOmegaXQuestionLedger, type OmegaXQuestionRecord } from "@/lib/ai/omegax-question-ledger";
import { omegaXLabelRanges, omegaXQuestionForBoard, parseOmegaXInk, stripOmegaXInk, type OmegaXInk } from "@/lib/ai/omegax-ink";
import { checkOmegaXLabels, classVocabulary } from "@/lib/ai/omegax-label-check";
import { answerOmegaXTeaching, compactOmegaXTeaching, createOmegaXTeachingMemory, isRedundantExplanation, isRepeatedQuestion, nextOmegaXStage, reduceOmegaXTeaching } from "@/lib/ai/omegax-teaching-memory";
import { lessonIdFor } from "@/lib/ai/omegax-lesson";
import { planResource, resourceDirective } from "@/lib/ai/omegax-resource-plan";
import { actionsForStudentIntent, createPlanEnforcementState, enforceVisualPlan, HISTORY_SCENE, scienceKindFor, interpretStudentVisualRequest, planVisualStrategy, visualCueForNarration, visualPlanDirective, type StrategyPlan } from "@/lib/ai/omegax-modality";
import { charsAt, heardWords, lineReducer, newLine, restOfLine, type LineEvent } from "@/lib/ai/omegax-line-state";
import { cloudAfter, cloudMay, cloudOff, cloudReady, requestFailure, retryDelayMs } from "@/lib/ai/omegax-recovery";
import { createClassEventLog, eventTypeOf } from "@/lib/ai/omegax-class-events";
import type { FormalResult } from "@/lib/ai/omegax-question-feedback";
import { ahead, isWaiting, createClassPath, createGate, eventOf, mayAsk, objectiveOf, readClassPath, stageOf, walk, type ClassPath, type PathEvent } from "@/lib/ai/omegax-class-path";
import { createQuestionLives, givesUp } from "@/lib/ai/omegax-question-life";
import { mechanismFor, pictureFor, topicIntent } from "@/lib/ai/omegax-topic-intent";
import { contagion } from "@/lib/ai/omegax-simulations";
import { checkQuestion, completeQuestion, coveredByClass, MAX_QUESTION_TRIES, questionRedoDirective, type FullQuestion } from "@/lib/ai/omegax-question-contract";
import { karaokeSubtitle, progressSubtitle, pushSubtitle, type SubtitleLine } from "@/lib/ai/omegax-subtitles";
import { omegaXScienceError } from "@/lib/ai/omegax-science-check";
import { classifyOmegaXStudentIntent, omegaXIntentLine } from "@/lib/ai/omegax-student-intent";
import { classifyInterruption, pickAlternative, summarizeAlternatives, type AlternativesRegistry } from "@/lib/ai/omegax-class-session";
import { FORMAL_ANNOUNCEMENT, parseSpokenChoices, readAnswerKey, recoverSpokenQuestion, resolveFormalQuestionId, type AnswerKey, type FormalRoute } from "@/lib/ai/omegax-formal-question";
import { createOmegaXQuestionTimer, formatOmegaXClock, type OmegaXClock, type OmegaXQuestionTimer } from "@/lib/ai/omegax-question-timer";
import OmegaXBoardTable from "@/components/aprender/OmegaXBoardTable";
import { columnAtScroll, lastColumn, newestFrom, roomBelowNewest, regionOf, regionBudget, drawingCapFraction, mainShareOfView, placeInFreshColumn, boardColumns, canAppend, drawingHeight, placeBelow, placeInReadingOrder, placeStack, questionReadingMs, type BoardStack } from "@/lib/ai/omegax-board-layout";
import { advance, createPedagogy, pedagogySupport, explanationQuality, startConcept, type Evidence } from "@/lib/ai/omegax-pedagogy";
import { applyBoardOp, createBoard, type BoardOp, type BoardState } from "@/lib/ai/omegax-board-ops";

const subscribeNever = () => () => {};

/** The title opens the board at the top-left. */
/**
 * The title opens the board at the top-left, and the class's first notes
 * continue right below it (the stack is open). It used to start closed, so
 * the very first note always opened a new stack and landed in the centre
 * zone, away from the title.
 */
const TITLE_STACK: BoardStack = { id: "s-title", zone: 0, span: 1, y: 0, height: 0, reserved: 64 };

/** The loose cloud of colored dots shown while an illustration is painted. */
const LOADING_DOTS = Array.from({ length: 70 }, (_, index) => {
  const angle = index * 2.399963;
  const radius = Math.sqrt(index / 70);
  return { x: 50 + Math.cos(angle) * radius * 34, y: 50 + Math.sin(angle) * radius * 30, delay: (index * 37) % 1_400 };
});

const DRAWING_KINDS = new Set(["image", "sketch", "diagram", "plot", "incline", "map", "chart", "table", "science", "sim"]);
type ImageRequest = Extract<OmegaXAction, { a: "image" }>;
type BoardElement = {
  id: string;
  kind: "title" | "write" | "image" | "diagram" | "sketch" | "plot" | "incline" | "map" | "chart" | "table" | "science" | "sim";
  /** The stack (positioned block of the board) this element lives in. */
  stack: string;
  style?: OmegaXWriteStyle;
  text?: string;
  marks: string[];
  markAll?: boolean;
  circle?: OmegaXColor;
  circleWords?: { words: string; color: OmegaXColor };
  markColors?: Record<string, OmegaXMarkColor>;
  /** Words in colored ink inside the note ("[rojo:Liberales] vs. [azul:Conservadores]"). */
  inks?: OmegaXInk[];
  /** Hand-drawn lines under words ("" = the whole note). */
  underlines?: Array<{ words: string; color: OmegaXColor; at: number }>;
  /** Crossed-out words: a discarded option, a myth ("" = the whole note). */
  strikes?: Array<{ words: string; at: number }>;
  /** Soft colored panel behind the whole note (Studdy's summary block). */
  box?: OmegaXMarkColor;
  /** When each highlight was drawn, so a later re-render never replays it. */
  marksAt?: Record<string, number>;
  /** Elements of one Saber 11 question (they share one stack). */
  group?: string;
  /** The question it belonged to was retired: kept in the data, never painted. */
  archived?: boolean;
  image?: { status: "loading" | "ready" | "failed"; /** Why there is none (never the technical reason). */ failure?: PictureFailure; caption: string; note?: string; /** What the finished picture really shows: the next blocks talk about this, not about what was asked for. */ seen?: string; src?: string; labels?: OrbyIllustrationLabel[]; anchors?: OmegaXImageLabel[]; /** Names in coloured pills over a scene (from the JSON spec; approximate). */ pills?: ImagePill[]; pointed?: string; mode?: "scene" | "specimen"; credit?: string; error?: string; retryable?: boolean };
  /** Precision engine: a function graph or an inclined plane computed in SVG. */
  plot?: Extract<OmegaXAction, { a: "plot" }>;
  incline?: Extract<OmegaXAction, { a: "incline" }>;
  map?: Extract<OmegaXAction, { a: "map" }>;
  chart?: Extract<OmegaXAction, { a: "chart" }>;
  diagram?: Extract<OmegaXAction, { a: "diagram" }>;
  /** Exact-text engines: the browser writes them, no image model involved. */
  table?: Extract<OmegaXAction, { a: "table" }>;
  sketch?: { title: string; parts: OmegaXSketchItem[]; pointed?: string };
  /** Scientific diagram built by code: the request is the state, the scene is derived from it. */
  science?: { request: Omit<Extract<OmegaXAction, { a: "science" }>, "a" | "id"> & { art?: boolean }; pointed?: string; zoom?: string; /** The hand on the drawing: when it last had something new to draw, the length of the sentence that goes with it, and "show me again". */ inkAt?: number; pace?: number; replay?: { from: number; at: number } };
  /** A simulation: what the tutor asked for, where it started, and whether the student moved it. */
  sim?: { action: SimAction; from: SimValues; touched?: boolean };
  /** Short honest note under an element (e.g. why the painted version is missing). */
  notice?: string;
  bornAt: number;
};

// Handwriting pace: a teacher writing on a board, not a printer.
const CHAR_MS = 42;
const TITLE_CHAR_MS = 40;
/** A teacher waits. After this long he is told, once, that there is no hurry… */
const ANSWER_WAIT_MS = 25_000;
/** …and only after this much more silence the class answers a short question for him. A Saber 11 question waits for ever. */
const ANSWER_LAST_CALL_MS = 60_000;
/** A picture is ready before it is explained; past this the class goes on and the picture arrives when it can. */
const PICTURE_WAIT_MS = 12_000;
/** Time to answer a Saber 11 style question (1:15, as requested). */
const ICFES_ANSWER_SECONDS = 75;
const TYPING_GRACE_MS = 4_000;
const START_SPEECH_AFTER_MS = 700;
/** Quiet time after the student's last keystroke/word before the teacher replies. */
const REPLY_AFTER_QUIET_MS = 3_200;
/** Mic: silence after live speech that counts as the end of the student's phrase. */
const MIC_SILENCE_COMMIT_MS = 1_100;
/** Time to copy a finished note before the teacher moves on (asked: 3–3.5 s). */
const COPY_PAUSE_MS = 3_250;
/** An ordinary note: she goes on talking almost at once (the note stays there to be copied). Three seconds of silence after every note felt like the class had died. */
const NOTE_BREATH_MS = 500;
/** The tutor and the subtitles live at the bottom of the board: nothing is written there, so nothing is ever covered. As tall as he is (`.omx-tutor` in the styles), minus the air over his hair. */
const STILL_YOURS = "Te toca: la pregunta sigue en la pizarra. Responde con la letra y por qué";
const tutorRoom = ({ width, height }: { width: number; height: number }) => Math.max(118, Math.round((width < 1100 ? Math.min(176, Math.max(120, height * 0.15)) : Math.min(236, height * 0.225)) / 0.94) - 14);
/** Voice pace: 1 is a calm dictation pace (130 wpm); the class default is 1.15. */
const MIN_VOICE_RATE = 0.7;
// 1.15 ≈ 150 words per minute: a natural teacher. 1.5 asked the Live voice
// for ~195 wpm ("ágil, habla rápido"), and the TTS fallback was additionally
// played at 1.43×, which is what made sentences sound rushed. The student can
// still choose any speed from the menu.
const DEFAULT_VOICE_RATE = 1.15;
const MAX_VOICE_RATE = 3;
/** Mic: once the phrase is in, a short beat in case the student keeps talking. */
const MIC_COMMIT_AFTER_FINAL_MS = 700;
/** Subtitle lines kept on screen: the active one plus two fading above it. */

type ChatEntry = { id: number; who: "student" | "tutor"; text: string };

const RATING_FACES = [
  { value: 1, face: "😞", label: "Muy mala" },
  { value: 2, face: "🙁", label: "Mala" },
  { value: 3, face: "😐", label: "Regular" },
  { value: 4, face: "🙂", label: "Buena" },
  { value: 5, face: "🤩", label: "Excelente" },
] as const;
/** Audio for a line: streamed from Gemini Live, or a complete Gemini TTS file. */
type VoiceSource = { kind: "stream"; line: OmegaXLiveLine } | { kind: "blob"; blob: Blob };

/**
 * Structured timing marks (performance.now, ms since the class mounted). No
 * text of the student or the lesson is logged, only event names and numbers.
 */
let classT0 = 0;
function timing(event: string, data: Record<string, string | number | boolean>) {
  if (!classT0) classT0 = performance.now();
  console.info("[OmegaX Timing]", event, { t: Math.round(performance.now() - classT0), ...data });
}
/** Google closes an idle Live session at ~2 min; never hand out one near that age. */
const LIVE_RESERVE_MAX_AGE_MS = 55_000;

/** How a Colombian teacher says it out loud (TTS spells "ICFES" letter by letter). */
export function toSpokenSpanish(text: string): string {
  return text
    .replace(/\bICFES\b/gi, "Ícfes")
    .replace(/\bSaber\s*11\b/gi, "Saber once")
    .replace(/\bCO2\b/g, "ce o dos")
    .replace(/\bH2O\b/g, "hache dos o")
    .replace(/\bO2\b/g, "oxígeno")
    .replace(/→/g, " da ");
}

function wait(ms: number) {
  return new Promise<void>((resolve) => window.setTimeout(resolve, ms));
}

function writeDuration(text: string, perChar = CHAR_MS) {
  return Math.min(4_200, Math.max(500, text.length * perChar));
}


type RecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
};

function createRecognition(): RecognitionLike | null {
  const ctor = (window as unknown as { SpeechRecognition?: new () => RecognitionLike; webkitSpeechRecognition?: new () => RecognitionLike }).SpeechRecognition
    ?? (window as unknown as { webkitSpeechRecognition?: new () => RecognitionLike }).webkitSpeechRecognition;
  return ctor ? new ctor() : null;
}

function normalizeForEcho(value: string) {
  return value.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9ñ ]/g, " ").replace(/\s+/g, " ").trim();
}

/** Deaths, war, abuse: the face stays sober even if the sentence has an exclamation mark. */
const GRAVE = /guerra|asesin|muert|v[ií]ctima|bogotazo|la violencia|holocausto|genocid|masacre|esclav|desplazad|suicid|abuso|bomba|atentado|dictadura/i;

type ClassProps = { topic: string; title: string; subject: string; /** Stable identity of this class (see lib/ai/omegax-lesson). */ lessonId?: string; onExit: () => void };
/** The class opens with the teacher the student chose; the first time, he chooses. */
export default function OmegaXStuddyClass(props: ClassProps) {
  const [tutor, setTutor] = useState<TutorId | null>(null), [asking, setAsking] = useState(false);
  useEffect(() => {
    let alive = true; const here = savedTutor(), known = (id: TutorId | null) => { if (!alive) return; if (id) { saveTutor(id); setTutor(id); } else setAsking(true); };
    if (here) { queueMicrotask(() => known(here)); return () => { alive = false; }; }
    // Another device: the account remembers. If it does not answer soon, the student is simply asked.
    const wait = window.setTimeout(() => known(null), 1_500);
    void supabase.auth.getSession().then(({ data }) => { window.clearTimeout(wait); known(tutorIdOf(data.session?.user?.user_metadata?.omegax_tutor)); }).catch(() => { window.clearTimeout(wait); known(null); });
    return () => { alive = false; window.clearTimeout(wait); };
  }, []);
  if (tutor) return <OmegaXClass {...props} firstTutor={tutor} />;
  return asking ? createPortal(<div className="omx-class fixed inset-0 z-[2000] grid bg-[#fffdf8]"><TutorPicker onClose={props.onExit} onPick={(id) => { unlockOmegaXAudio(); keepTutor(id); setAsking(false); setTutor(id); }} /></div>, document.body) : null;
}
/** Kept in this browser and in the account (user metadata: no new table). */
function keepTutor(id: TutorId) { saveTutor(id); void supabase.auth.getSession().then(({ data }) => (data.session ? supabase.auth.updateUser({ data: { omegax_tutor: id } }) : null)).catch(() => undefined); }

function OmegaXClass({
  topic,
  title,
  subject,
  lessonId: lessonIdProp,
  onExit,
  firstTutor,
}: ClassProps & { firstTutor: TutorId }) {
  // ── The teacher: who, what he feels and what he looks at ──
  useEffect(() => { OmegaXLiveVoice.tutor = tutorRef.current; OmegaXLiveVoice.voice = savedVoice(tutorRef.current); }, []);
  const [tutor, setTutor] = useState<TutorId>(firstTutor);
  const tutorRef = useRef<TutorId>(firstTutor);
  const [choosing, setChoosing] = useState(false);
  const handoverRef = useRef("");
  /** The action the board is carrying out. */
  const inFlightRef = useRef<OmegaXAction | null>(null);
  /** The block each action came in, and the block of the sentence that is sounding: a new subtopic does not turn the page under a sentence of the one before. */
  const blockOfRef = useRef(new WeakMap<object, number>());
  const sayingBlockRef = useRef(-1);
  const [feeling, setFeeling] = useState<Feeling>({ emotion: "neutral", level: 1 });
  const feelingRef = useRef<{ value: Feeling; at: number }>({ value: { emotion: "neutral", level: 1 }, at: 0 });
  const streakRef = useRef({ right: 0, tries: 0 });
  /** What happened becomes an expression. A reaction is not wiped by the next sentence: it lasts what it has to last. */
  const react = useCallback((moment: FaceMoment) => {
    const next = feel(moment), now = Date.now(), old = feelingRef.current, holds = EXPRESSION[old.value.emotion].ms;
    if ((moment.kind === "line" || moment.kind === "silence" || moment.kind === "waiting" || moment.kind === "ask" || moment.kind === "drawing") && holds && now - old.at < holds) return;
    if (old.value.emotion === next.emotion && old.value.level === next.level) return;
    feelingRef.current = { value: next, at: now }; setFeeling(next); timing("tutor:feels", { emotion: next.emotion, level: next.level });
  }, []);
  const gazeRef = useRef({ id: "", until: 0 });
  /** The piece of the board that is being drawn or pointed at, while it is; then, back to the student. */
  const lookAt = useCallback(() => {
    const g = gazeRef.current; if (!g.id || Date.now() > g.until) return null; const el = boardRef.current?.querySelector(`[data-omx-el="${CSS.escape(g.id)}"]`); if (!el) return null;
    const ring = el.querySelector(".omx-live-ring"), r = (ring ?? el).getBoundingClientRect(); return r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
  }, []);
  const lessonId = lessonIdProp ?? lessonIdFor({ subject, topic, title });
  const [elements, setElements] = useState<BoardElement[]>(() => [{ id: "title", kind: "title", stack: TITLE_STACK.id, text: title, marks: [], bornAt: Date.now() }]);
  const [subtitles, setSubtitles] = useState<SubtitleLine[]>([]);
  /** The last line had no audio from any Gemini voice (shown, never hidden). */
  const [voiceMissing, setVoiceMissing] = useState(false);
  /** Seconds left to answer a Saber 11 question (null when no clock is running). */
  /** Corner clock: reading countdown, then the answer time (see omegax-question-timer). */
  const [clock, setClock] = useState<OmegaXClock | null>(null);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [micOn, setMicOn] = useState(false);
  const [typing, setTyping] = useState(false);
  /** Side panel with the conversation (student messages and the tutor's replies). */
  const [chatOpen, setChatOpen] = useState(false);
  const [chatLog, setChatLog] = useState<ChatEntry[]>([]);
  /** Top-right options menu and the "end lesson?" confirmation. */
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const [hideSubtitles, setHideSubtitles] = useState(false);
  /** Reading pace of the voice (0.7 slow … 1.5 fast). */
  const [voiceRate, setVoiceRate] = useState(DEFAULT_VOICE_RATE);
  const voiceRateRef = useRef(DEFAULT_VOICE_RATE);
  const [rating, setRating] = useState<number | null>(null);
  const [draft, setDraft] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [viewport, setViewport] = useState({ width: 1200, height: 700 });

  const queueRef = useRef<OmegaXAction[]>([]);
  const wakeRef = useRef<(() => void) | null>(null);
  const requestRef = useRef<AbortController | null>(null);
  const streamOpenRef = useRef(false);
  const stoppedRef = useRef(false);
  const pausedRef = useRef(false);
  const mutedRef = useRef(false);
  const generationRef = useRef(0);
  /** Teaching blocks delivered so far: picks the section of the lesson arc. */
  const blockIndexRef = useRef(0);
  /** Random start of the format rotation, fixed for the whole class. */
  const formatSeedRef = useRef(Math.floor(Math.random() * 1_000));
  const transcriptRef = useRef("");
  /** Resolves when the current line actually starts sounding; board writing waits for it. */
  const speechStartedRef = useRef<Promise<void>>(Promise.resolve());
  const elementsRef = useRef(elements);
  /** Positioned blocks of the board; placed stacks never move. */
  const stacksRef = useRef<BoardStack[]>([TITLE_STACK]);
  const [stacks, setStacks] = useState<BoardStack[]>([TITLE_STACK]);
  /** Stack the next continuing note goes into. */
  const currentStackRef = useRef(TITLE_STACK.id);
  /** The block that is sounding answers the student (it is not the lesson going on). */
  const replyingRef = useRef(false);
  /** Last sentence parsed: the moment an illustration must show. */
  const lastSayRef = useRef("");
  /** Sequence number of spoken lines (voice metrics). */
  const lineIdRef = useRef(0);
  /** The concept on the board now (latest heading) and the ones already taught. */
  const conceptRef = useRef("");
  const graphWideRef = useRef(false);
  /** Approaches already used to re-explain each concept: a repeated "no entiendo" gets a different way in, not a paraphrase. */
  const alternativesRef = useRef<AlternativesRegistry>({});
  /** What the class has learnt so far (compact; see omegax-session-state). */
  const sessionRef = useRef<OmegaXSessionState>(createOmegaXSessionState());
  /** Notes of each Saber 11 question, by its "q", in the order they arrived. */
  /** The one question alive on the board, and the history of all of them. */
  const questionLedgerRef = useRef(createOmegaXQuestionLedger());
  const [activeQuestionIds, setActiveQuestionIds] = useState<string[]>([]);
  const questionNotesRef = useRef(new Map<string, Array<{ text: string; style: OmegaXWriteStyle; q?: string }>>());
  /** The formal question waiting for an answer (validated), and its key. */
  const formalQuestionRef = useRef<FullQuestion | null>(null);
  const taughtRef = useRef<string[]>([]);
  /** The next block must bring one visual that shows what it narrates. */
  const visualDueRef = useRef(false);
  /** The drawing whose explanation is written next (placed right under it). */
  const belowDrawingRef = useRef("");
  /** Hidden element used to measure a note before it is placed. */
  const measureRef = useRef<HTMLDivElement | null>(null);
  /** Last time the student scrolled the board by hand (the camera respects it). */
  const userScrolledAtRef = useRef(0);
  const programmaticScrollRef = useRef(false);
  const awaitingAnswerRef = useRef<string | null>(null);
  /** Phase timer of the Saber 11 question being answered (reading → announcing → answering). */
  const questionTimerRef = useRef<OmegaXQuestionTimer | null>(null);
  const answerTimerRef = useRef<number | null>(null);
  const speakingTextRef = useRef("");
  const speechEndRef = useRef<(() => void) | null>(null);
  const recognitionRef = useRef<RecognitionLike | null>(null);
  const micWantedRef = useRef(false);
  const startedAtRef = useRef(Date.now());
  const boardRef = useRef<HTMLDivElement | null>(null);
  const failuresRef = useRef(0);
  const lastTypedAtRef = useRef(0);
  const circlesInBlockRef = useRef(0);
  /** Last sentences queued (normalized): an exact repeat is dropped before it is voiced. */
  const recentLinesRef = useRef<string[]>([]);
  /** The student is talking right now: the class is held until their phrase is in. */
  const studentHoldRef = useRef(false);
  const lastSpeechEndedAtRef = useRef(0);
  /** Normalized concepts already circled in this class (one circle per concept). */
  const circledConceptsRef = useRef(new Set<string>());
  /** Writing of the latest note; later notes and marks wait for it, speech does not. */
  /** The phase each dividing cell on the board is in, told by the drawing itself. */
  const phaseRef = useRef<Record<string, PhaseState>>({});
  const phaseCarriedRef = useRef(new WeakSet<object>());
  const lastWriteRef = useRef<Promise<void>>(Promise.resolve());
  const firstTheoryLoggedRef = useRef(false);
  /** When the student will have had time to copy the newest note (0 = nothing pending). */
  const copyReadyAtRef = useRef(0);
  /** Set while the board is holding a Saber 11 question, so its parts stay together. */
  const questionGroupRef = useRef<string | null>(null);
  /** Stack that holds the current question, and its full text (for reading time). */
  const questionStackRef = useRef("");
  const questionTextRef = useRef("");
  /** Drawings already on the board, known at once (not after React renders). */
  const sketchIdsRef = useRef(new Set<string>());
  // The board document: EVERY change to the board goes through dispatchBoard → applyBoardOp
  // (ids, idempotence, no implicit clear). React state only paints what the document says.
  const boardOwnerRef = useRef("class-" + lessonId + "-" + Math.random().toString(36).slice(2));
  const boardDocRef = useRef<BoardState>(applyBoardOp(createBoard(boardOwnerRef.current), { op: "ADD", opId: "add:title", element: { id: "title", type: "title", content: title, zone: 0, y: 0, width: 1, height: 0, region: "header", concept: "clase" } }));
  const opSeqRef = useRef(0);
  /** The visual strategy is decided by the planner (lib/ai/omegax-modality) before each block; the student's own words feed it. */
  const studentVisualAskRef = useRef("");
  const planStateRef = useRef(createPlanEnforcementState());
  const currentPlanRef = useRef<StrategyPlan | null>(null);
  /** The painted drawing the class is working on (for narration cues and the student's board requests) and the freehand ids the planner replaced. */
  const lastArtRef = useRef<{ id: string; kind: Extract<OmegaXAction, { a: "science" }>["kind"]; reveal?: "build" | "layers"; parts: string[] } | null>(null);
  const planReplacedRef = useRef(new Set<string>());
  const dispatchBoard = useCallback((op: BoardOp extends infer T ? T extends { opId: string } ? Omit<T, "opId"> & { opId?: string } : never : never): BoardState => {
    const next = applyBoardOp(boardDocRef.current, { ...op, opId: op.opId ?? "op" + ++opSeqRef.current } as BoardOp);
    boardDocRef.current = next;
    return next;
  }, []);
  const [viewColumn, setViewColumn] = useState(0);
  const viewColumnRef = useRef(0);
  useEffect(() => { viewColumnRef.current = viewColumn; }, [viewColumn]);
  /** The student moved the board away from what is being taught. */
  const [away, setAway] = useState(false);
  // The pedagogical state machine: phase, support level and mastery per concept (lib/ai/omegax-pedagogy).
  const pedagogyRef = useRef(createPedagogy());
  /** The central director: depth, technique, tone and when to ask (lib/ai/omegax-director). */
  const directorRef = useRef<DirectorMemory>(createDirector());
  const techniqueRef = useRef("");
  /** What really sounded last, from the player: the class is resumed from here. */
  const heardRef = useRef<LastHeard>({ text: "", full: "", complete: true });
  /** The class is waiting: for the answer to "¿continuamos?" or because the student said "espera". */
  const holdRef = useRef<"" | "resume" | "wait">("");
  /** What was ready when the student interrupted, kept so "continúa" goes on from the exact point. */
  const parkedRef = useRef<OmegaXAction[] | null>(null);
  /** The line the last interruption cut and how much of it had been heard (null = it did not cut any). */
  const cutRef = useRef<{ full: string; chars: number } | null>(null);
  /** Every action of the class in order, once, and never an old version over a new one (omegax-class-events.ts). */
  const eventsRef = useRef<ReturnType<typeof createClassEventLog>>(null as never);
  eventsRef.current ??= createClassEventLog(lessonId);
  /** A Saber 11 question that came incomplete: what to tell the next block, how many times it was asked again, and which ones were held back. */
  const redoRef = useRef({ directive: "", tries: 0, held: new Set<string>() });
  /** The reading text a question leans on when it is not its own (several questions about one text). */
  const sharedTextRef = useRef(new Map<string, string>());
  /** The order of the class: what was heard, what was checked, and so what may be asked (omegax-class-path.ts). */
  const pathRef = useRef<ClassPath>(null as never);
  pathRef.current ??= createClassPath(topicIntent(topic).objectives);
  const step = useCallback((event: PathEvent) => {
    const before = stageOf(pathRef.current);
    pathRef.current = walk(pathRef.current, event);
    const after = stageOf(pathRef.current);
    if (after !== before) timing("class:stage", { from: before, to: after, by: event.type });
  }, []);
  /** Every question goes one way, from draft to resolved; once it is visible nothing but its own end takes it off the board. */
  const livesRef = useRef<ReturnType<typeof createQuestionLives>>(null as never);
  livesRef.current ??= createQuestionLives();
  /** The Saber 11 question that is on the board, with its notes: enough to put it back whole after an interruption or a reconnection. */
  const onBoardQuestionRef = useRef<{ question: FullQuestion; notes: Array<{ id: string; text: string; style: string }>; text: string } | null>(null);
  /** First block after a correction (0 = none): when it begins, what was being corrected is over. */
  const movesOnRef = useRef(0);
  /** Pictures and diagrams already used in this topic, so two ideas never share one. */
  const usedScenesRef = useRef(new Set<string>());
  const mechanismsRef = useRef(new Set<string>());
  /** The grade of an answer whose correction has not arrived yet: a request that failed does not lose it. */
  const gradedRef = useRef<FormalResult | null>(null);
  const lastRequestRef = useRef<{ event: OmegaXClassEvent; message?: string } | null>(null);
  const retryTimerRef = useRef(0);
  const requestBlockRef = useRef<(event: OmegaXClassEvent, message?: string, retry?: boolean) => Promise<void>>(async () => undefined);
  /** Blocks in a row that brought nothing usable. */
  const hollowRef = useRef(0);
  /** The class could not go on by itself: a button to try again now. */
  const [stuck, setStuck] = useState(false);
  /** Whole sentences that really sounded, per concept: only this lets the tutor say "ya vimos". */
  const heardOfRef = useRef<Record<string, number>>({});
  /** The subtopic each sentence was written for: the next heading is often on the board before the sentence ends. */
  const lineTopicRef = useRef(new Map<string, string>());
  const plannedTopicRef = useRef("");
  const nameSlipsRef = useRef(0);
  const changeRateRef = useRef<(value: number) => void>(() => undefined);
  const returnToRef = useRef<string[]>([]);
  /** Statements the class refused because the arithmetic was false: the tutor hears about them once. */
  const refutedRef = useRef<string[]>([]);
  const visualDoneRef = useRef<VisualCommand | null>(null);
  const simReportRef = useRef("");
  const ownerRef = useRef("");
  /** Stacks that were taken out of the page for being far: when they return they are simply there, not drawn again. */
  const leftViewRef = useRef(new Set<string>());
  /** The screen the stacks were placed for (not the one of this instant: a window can be resized after). */
  const placedForRef = useRef<{ zones: number; columnWidth: number; boardHeight: number } | null>(null);
  const [saved, setSaved] = useState<Checkpoint<BoardElement, BoardStack> | null>(null);
  const [keepsClass, setKeepsClass] = useState(false);
  const saveSoonRef = useRef<() => void>(() => undefined);
  // Mastery per concept, kept in this browser between classes (lib/ai/omegax-mastery.ts).
  const masteryRef = useRef<MasteryBook | null>(null);
  const geometryRef = useRef({ zones: 1, boardHeight: 500, gap: 16, columnWidth: 360, columnGap: 52, bleed: 0 });
  const imagesExhaustedRef = useRef(false);
  /** In-flight image generations; aborted when the class ends or restarts. */
  const runIdRef = useRef(0);
  // Natural voice pipeline: each sentence's audio is generated as soon as its
  // line arrives, two at a time, so it is ready when the teacher reaches it.
  const audioCacheRef = useRef(new WeakMap<object, Promise<VoiceSource | null>>());
  const ttsActiveRef = useRef(0);
  const ttsWaitersRef = useRef<Array<() => void>>([]);
  const naturalVoiceRef = useRef<"on" | "off">("on");
  const naturalVoiceCooldownRef = useRef(0);
  const currentAudioRef = useRef<HTMLAudioElement | null>(null);
  const lastSpeechRef = useRef<Promise<void>>(Promise.resolve());
  /** True when the teacher is not speaking (the last line finished). */
  const speechIdleRef = useRef(true);
  /** Sketch ids seen while parsing, and those replaced by a real illustration. */
  const parsedSketchIdsRef = useRef(new Set<string>());
  /** Notes already written in this class (for the cross-block board dedupe). */
  const boardNotesRef = useRef<Array<{ text: string; style: string }>>([]);
  /** Original SVG sketch behind each sketch that is being painted instead (its fallback). */
  const fallbackSketchesRef = useRef(new Map<string, Extract<OmegaXAction, { a: "sketch" }>>());
  /** A requested picture that fails keeps its validated reconstruction (history scenes) instead of an empty slot. */
  /** Freehand drawings already announced by the stream, and the delivery number of each stroke. */
  const drawnIdsRef = useRef(new Set<string>());
  const drawTurnRef = useRef(0);
  /** The sentence being said: how long it takes and when it began, so the hand can finish with it. */
  const lineClockRef = useRef({ at: 0, ms: 0 });
  /** Pictures whose failure the teacher already told (by id; "quota" once per class). */
  const toldFailedRef = useRef(new Set<string>());
  /** Blocks taught since the last illustration (drives the visual guarantee). */
  const blocksWithoutImageRef = useRef(0);
  /** Illustrations the class added by itself (visual guarantee), capped per class. */
  const convertedSketchIdsRef = useRef(new Set<string>());
  // Gemini Live reads the lesson (the voice the student knows from Live).
  /**
   * One fresh Live session per line (pre-connected, one waiting in reserve).
   * A shared session leaked the tail of one line's audio into the next line and
   * built up context that made the reader repeat earlier sentences; an isolated
   * session per line cannot do either.
   */
  const livePoolRef = useRef<Array<{ pending: Promise<OmegaXLiveVoice | null>; createdAt: number }>>([]);
  const liveAllRef = useRef<Set<Promise<OmegaXLiveVoice | null>>>(new Set());
  const liveBusyRef = useRef(false);
  const liveWaitersRef = useRef<Array<() => void>>([]);
  const voiceEngineRef = useRef<"live" | "tts" | "browser" | "">("");
  // True only in the browser (the portal needs document.body); no effect + setState.
  const portalReady = useSyncExternalStore(subscribeNever, () => true, () => false);

  useEffect(() => { elementsRef.current = elements; }, [elements]);

  // ── Layout: columns sized to the screen, camera pans to the newest one ──
  useEffect(() => {
    const measure = () => setViewport({ width: window.innerWidth, height: window.innerHeight });
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);
  // Board surface: up to three work zones on desktop (left, centre, right),
  // one on phones. Zones are areas, not columns filled in order: the spatial
  // organizer (omegax-board-layout) places each block where there is room.
  // Two balanced teaching zones (a third only on very wide screens), centred;
  // see boardColumns in omegax-board-layout.
  const { columnWidth, columnGap, sidePadding, zones: zoneCount } = boardColumns(viewport.width);
  // With the conversation panel open on a wide screen, the board shrinks
  // toward the right so the panel never covers drawings, labels or notes.
  const chatInset = chatOpen && viewport.width >= 1024 ? Math.min(420, viewport.width - 48) + 36 : 0;
  // Text and drawings keep their size: a board that outgrows the screen opens a new PAGE, it never zooms out.
  const boardScale = chatInset ? (viewport.width - chatInset) / viewport.width : 1;
  /** A phone on its side: whatever its width, it is laid out for its height. */
  const lowScreen = viewport.height <= 520 && viewport.width >= 600;
  const topPadding = lowScreen ? 42 : viewport.width < 768 ? 64 : 72;
  const [boardClientHeight, setBoardClientHeight] = useState(600);
  /** Usable height of the board: below the top bar, above the subtitles. */
  // On a phone the teacher (104 px) and two lines of subtitle with the "no voice" notice live under the board: nothing is written behind them. A tablet held upright keeps the teacher's height free too.
  const usableHeight = Math.max(240, boardClientHeight - topPadding - (viewport.width < 768 && !lowScreen ? 172 : boardClientHeight < 560 ? 14 : Math.max(14, tutorRoom(viewport) - Math.max(0, viewport.height - boardClientHeight))));
  geometryRef.current = { zones: zoneCount, boardHeight: usableHeight, gap: 16, columnWidth, columnGap, bleed: viewport.width < 768 ? 28 : 0 };
  // ONE CONTINUOUS BOARD: equal columns that go on to the right, like Studdy's. The class writes in the next free one and the
  // camera slides just enough to show it, stopping on a column edge (nothing is cut in half at the left of the view).
  const columnPitch = columnWidth + columnGap;
  const stackLeft = (stack: BoardStack) => sidePadding + stack.zone * columnPitch;
  const stackTop = (stack: BoardStack) => topPadding + stack.y;
  /** On a low screen (a phone on its side) a long question can be taller than the board: then the board also slides down, or its options could never be reached. */
  const deepest = Math.ceil(stacks.reduce((low, stack) => Math.max(low, topPadding + stack.y + (stack.height || stack.reserved)), 0)), overflows = deepest > boardClientHeight + 4;
  const canvasWidth = sidePadding * 2 + Math.max(zoneCount, lastColumn(stacks) + 1) * columnPitch - columnGap;
  /** Latest board geometry for the camera (a stable callback reads it). */
  const cameraRef = useRef({ zones: zoneCount, sidePadding, columnWidth, columnGap, chatInset, boardScale });
  cameraRef.current = { zones: zoneCount, sidePadding, columnWidth, columnGap, chatInset, boardScale };

  useLayoutEffect(() => {
    const board = boardRef.current;
    if (board) setBoardClientHeight(board.clientHeight);
  }, [viewport]);

  // Real sizes: every rendered stack is measured, so the organizer places
  // the next block against what is actually on the board (no overlaps).
  useLayoutEffect(() => {
    const board = boardRef.current;
    if (!board) return;
    let changed = false;
    const next = stacksRef.current.map((stack) => {
      const node = board.querySelector<HTMLElement>(`[data-omx-stack="${stack.id}"]`);
      if (!node) return stack;
      const height = Math.ceil(node.offsetHeight);
      if (height === stack.height) return stack;
      changed = true;
      return { ...stack, height };
    });
    if (changed) stacksRef.current = next;
  }, [elements, stacks]);

  /**
   * Camera, like a real teacher's board filmed by a cameraman: it ALWAYS
   * follows where she is writing (the student never has to look for it), it
   * slides sideways only as far as needed to show the newest stack whole, and
   * it stops on a column edge, so the column at the left of the view is never
   * cut in half. If the student scrolled back to reread, the next thing she
   * writes brings the camera back to her.
   */
  /** Board x → canvas scroll position (the chat panel shifts and scales the canvas). */
  const cameraTargetFor = (board: HTMLElement, stack: BoardStack): number | null => {
    const camera = cameraRef.current;
    const pitch = camera.columnWidth + camera.columnGap;
    const left = camera.sidePadding + stack.zone * pitch;
    const right = left + camera.columnWidth * stack.span + camera.columnGap * (stack.span - 1);
    // What the student sees, in board units.
    const viewWidth = (board.clientWidth - camera.chatInset) / camera.boardScale;
    const viewLeft = board.scrollLeft / camera.boardScale;
    const margin = Math.min(camera.sidePadding, 32);
    // The stack is already on screen: the camera does NOT move (writing on the right never drags the left away).
    if (left >= viewLeft - 1 && right + margin <= viewLeft + viewWidth) return null;
    // Going back to something earlier, its column is the first one in view.
    if (left < viewLeft) return Math.round(stack.zone * pitch * camera.boardScale);
    // Going on: only as far as needed, so what was just explained stays beside it.
    let edge = Math.max(0, Math.ceil((right + margin - viewWidth) / pitch));
    while (edge > 0 && edge * pitch > left - camera.sidePadding + 1) edge -= 1;
    return Math.round(edge * pitch * camera.boardScale);
  };
  /** The drawing the student asked to look at: notes written elsewhere do not take the camera away while it is explained. */
  const lookingAtRef = useRef("");
  const followStack = useCallback((stack: BoardStack) => {
    const board = boardRef.current;
    if (!board || (lookingAtRef.current && stack.id !== lookingAtRef.current)) return;
    if (stack.y === 0 && board.scrollTop > 0) board.scrollTop = 0;
    const target = cameraTargetFor(board, stack);
    if (target === null || Math.abs(target - board.scrollLeft) < 2) return;
    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    programmaticScrollRef.current = true;
    board.scrollTo({ left: target, behavior: reducedMotion ? "auto" : "smooth" });
    window.setTimeout(() => { programmaticScrollRef.current = false; }, 900);
  }, []);
  /**
   * Where the class is: the question that waits for him, or the last thing written. Everything that moves the camera without writing
   * (turning the screen, opening the chat, coming back, «Volver a la clase») goes here, so none of them leaves the question out of view.
   */
  const classHome = useCallback((): BoardStack | undefined => {
    const asked = questionLedgerRef.current.pending()?.elementIds ?? [];
    const seat = elementsRef.current.find((element) => !element.archived && asked.includes(element.id))?.stack;
    const stacks = stacksRef.current;
    return stacks.find((stack) => stack.id === seat) ?? stacks[stacks.length - 1];
  }, []);
  /** Twice: a scroll that started on the old width can end short; the second one does nothing when the place is already in view. */
  const goHome = useCallback((fallback?: BoardStack) => {
    for (const wait of [200, 1_000]) window.setTimeout(() => {
      const waiting = Boolean(questionLedgerRef.current.pending()), home = waiting || !fallback ? classHome() : fallback;
      if (!home || (wait > 200 && !waiting)) return;
      if (waiting) lookingAtRef.current = "";
      pendingFollowRef.current = null;
      followStack(home);
      setAway(false);
    }, wait);
  }, [classHome, followStack]);

  /** Height a note will take once written, measured before it is placed. */
  const measureNote = useCallback((text: string, style: OmegaXWriteStyle | undefined, width: number): number => {
    const node = measureRef.current;
    text = stripOmegaXInk(text);
    if (!node) return Math.ceil(text.length / 38) * 30 + 12;
    node.style.width = width + "px";
    node.className = "omx-item relative omx-style-" + (style ?? "text");
    const paragraph = node.firstElementChild as HTMLElement | null;
    if (paragraph) paragraph.textContent = text;
    return Math.ceil(node.offsetHeight);
  }, []);

  const pendingFollowRef = useRef<BoardStack | null>(null);
  /** The next note starts a new subtopic: it opens the next column (Studdy's flow). */
  const freshColumnRef = useRef(false);
  /**
   * Pedagogical memory: route, stage of the method, ideas, analogies,
   * questions and drawings. `teachingRef` holds what was really EXECUTED;
   * `plannedTeachingRef` also holds the lines accepted from the block being
   * streamed (they are parsed seconds before they are said), so a paraphrase
   * inside the same block is caught too. It restarts from the executed
   * memory at every block (an interrupted line never counts as said).
   */
  const teachingRef = useRef(createOmegaXTeachingMemory());
  const plannedTeachingRef = useRef(createOmegaXTeachingMemory());
  /** Places a new stack with the organizer and returns its id. */
  const wideOnlyRef = useRef(false);
  /** Zones the next wide piece takes (three for a historical map or a long timeline when the screen has them). */
  const wideSpanRef = useRef<2 | 3>(2);
  /** The next piece carries its own explanation and may use its slot to the last pixel. */
  const wholeSlotRef = useRef(false);
  const openStack = useCallback((asked: { height: number; wideHeight?: number; preferWide?: boolean; closed?: boolean; question?: string; below?: BoardStack; readingOrder?: boolean; freshColumn?: boolean; /** This heading announces a drawing: it needs two zones free under it. */ announces?: boolean }) => {
    const geometry = geometryRef.current;
    // A computed graph asks for two zones like a science drawing does (set where the element is placed).
    const request = { ...asked, preferWide: Boolean(asked.preferWide || graphWideRef.current), wideSpan: wideSpanRef.current };
    // Reading order first. The opening drawing never leaves its column
    // (smaller slot under the theory, or the next column); notes under a
    // drawing go under it when they fit, else the general organizer.
    const fresh = request.freshColumn ? placeInFreshColumn(stacksRef.current, request.height, geometry) : null;
    const place = fresh
      ?? (request.below && request.readingOrder
      ? placeInReadingOrder(stacksRef.current, request.below, request.height, geometry, undefined,
        request.wideHeight ? { height: request.wideHeight, preferred: Boolean(request.preferWide), span: request.wideSpan } : undefined)
      : null)
      ?? (request.below ? placeBelow(stacksRef.current, request.below, request.height, geometry) : null)
      ?? placeStack(stacksRef.current, { height: request.height, wideHeight: request.wideHeight, preferWide: request.preferWide, wideOnly: request.preferWide && wideOnlyRef.current, wideSpan: request.wideSpan }, geometry);
    const stack: BoardStack = {
      id: "s" + (stacksRef.current.length + 1) + "-" + Date.now().toString(36),
      zone: place.zone,
      span: place.span,
      y: place.y,
      height: 0,
      reserved: place.height,
      ...(request.closed ? { closed: true } : {}),
      ...(request.question ? { question: request.question } : {}),
      ...(wholeSlotRef.current ? { whole: true } : {}),
    };
    stacksRef.current = [...stacksRef.current, stack];
    placedForRef.current ??= { zones: geometry.zones, columnWidth: geometry.columnWidth, boardHeight: geometry.boardHeight };
    setStacks(stacksRef.current);
    // The camera follows after React rendered the new column (the board is
    // wide enough to scroll there), see the effect below.
    // Every new stack is followed (a new column on the same screen too).
    pendingFollowRef.current = stack;
    wideOnlyRef.current = false;
    wideSpanRef.current = 2;
    wholeSlotRef.current = false;
    return stack;
  }, []);
  useEffect(() => {
    const stack = pendingFollowRef.current;
    if (stack === null) return;
    pendingFollowRef.current = null;
    followStack(stack);
  }, [stacks, followStack]);
  // Opening or closing the chat panel shifts and scales the canvas, and a
  // resize changes the columns: keep the newest stack in view.
  useEffect(() => {
    const home = classHome();
    if (home && home.id !== TITLE_STACK.id) followStack(home);
  }, [chatOpen, viewport, followStack, classHome]);

  // ── Speech ──

  /** Gemini TTS for one line (complete audio). Null when unavailable or on cooldown. */
  const fetchTts = useCallback(async (text: string, note = ""): Promise<Blob | null> => {
    if (naturalVoiceRef.current === "off" || Date.now() < naturalVoiceCooldownRef.current) return null;
    if (ttsActiveRef.current >= 2) await new Promise<void>((resolve) => ttsWaitersRef.current.push(resolve));
    ttsActiveRef.current += 1;
    try {
      const response = await fetch("/api/orby/voice-speech", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: toSpokenSpanish(text), persona: "omegax-class", tutor: tutorRef.current, voice: OmegaXLiveVoice.voice, ...(note ? { note } : {}) }),
        signal: AbortSignal.timeout(9_000),
      });
      if (!response.ok) {
        const payload = await response.clone().json().catch(() => ({})) as { code?: unknown };
        console.warn("[OmegaX Voice] Gemini TTS unavailable.", { status: response.status, code: payload.code });
        if (response.status === 503 && payload.code === "AUTH_UNREACHABLE") naturalVoiceCooldownRef.current = Date.now() + 5_000;
        else if (response.status === 403 || response.status === 503) naturalVoiceRef.current = "off";
        else if (response.status === 429) {
          // Quota errors are never retried: daily quota → off for this class, per-minute → short pause.
          if (payload.code === "FREE_TIER_TTS_QUOTA_EXCEEDED") naturalVoiceRef.current = "off";
          else naturalVoiceCooldownRef.current = Date.now() + 20_000;
        }
        return null;
      }
      const blob = await response.blob();
      return blob.size > 1_000 ? blob : null;
    } catch {
      return null;
    } finally {
      ttsActiveRef.current -= 1;
      ttsWaitersRef.current.shift()?.();
    }
  }, []);

  /**
   * Voice for one line. Gemini Live streams it (playback starts on the first
   * chunk); if Live sends nothing within its 4 s window, one more Live session
   * and Gemini TTS race in parallel and the first to produce audio wins, so a
   * failure costs one window, never a chain of sequential retries.
   * Lines are generated strictly in order, one at a time, while earlier lines play.
   */
  const fetchVoice = useCallback(async (text: string, how: { note?: string; before?: string } = {}): Promise<VoiceSource | null> => {
    const requested = performance.now();
    const openLive = () => {
      const pending = OmegaXLiveVoice.connect();
      liveAllRef.current.add(pending);
      return { pending, createdAt: Date.now() };
    };
    // Google closes an idle Live session at ~2 min, so an old reserve is dropped.
    const takeLive = () => {
      const pool = livePoolRef.current;
      let entry = pool.shift();
      while (entry && Date.now() - entry.createdAt > LIVE_RESERVE_MAX_AGE_MS) {
        const stale = entry.pending;
        liveAllRef.current.delete(stale);
        void stale.then((voice) => voice?.close());
        entry = pool.shift();
      }
      const next = entry ?? openLive();
      if (!pool.length) pool.push(openLive());
      return next.pending;
    };
    const tryLive = async (): Promise<VoiceSource | null> => {
      const pending = takeLive();
      const live = await pending;
      liveAllRef.current.delete(pending);
      if (!live?.alive) { live?.close(); return null; }
      const line = live.stream(toSpokenSpanish(text), { note: how.note, ...(how.before ? { before: toSpokenSpanish(how.before) } : {}) });
      void line.finished.then(() => live.close());
      if (!(await line.firstChunk)) return null;
      return { kind: "stream", line };
    };

    const requestedIn = generationRef.current;
    if (liveBusyRef.current) await new Promise<void>((resolve) => liveWaitersRef.current.push(resolve));
    liveBusyRef.current = true;
    let release = () => {
      release = () => undefined;
      liveBusyRef.current = false;
      const waiter = liveWaitersRef.current.shift();
      if (waiter) liveBusyRef.current = true;
      waiter?.();
    };
    // A streamed line keeps the lock until its audio has fully arrived.
    let holdLock = false;
    try {
      // The student interrupted after this line was requested: it will never be
      // played, so do not spend a voice session (and delay the answer) on it.
      if (requestedIn !== generationRef.current || stoppedRef.current) return null;
      let source = await tryLive();
      if (!source && !stoppedRef.current) {
        // Second chance: another Live session and Gemini TTS at the same time.
        const tts = fetchTts(text, how.note).then((blob): VoiceSource | null => blob ? { kind: "blob", blob } : null);
        const live = tryLive();
        source = await Promise.race([
          live.then((value) => value ?? tts),
          tts.then((value) => value ?? live),
        ]);
        // The loser of the race is never played: a Live line that arrives
        // after the TTS won is cancelled so it stops streaming and its
        // session closes (it used to keep generating a sentence nobody heard).
        const winner = source;
        void live.then((value) => { if (value && value !== winner && value.kind === "stream") value.line.cancel(); });
      }
      if (source) {
        voiceEngineRef.current = source.kind === "stream" ? "live" : "tts";
        timing("voice:first-audio", { engine: voiceEngineRef.current, waitMs: Math.round(performance.now() - requested) });
        // The next line starts generating once this one has finished arriving,
        // which happens well before it finishes playing.
        if (source.kind === "stream") {
          holdLock = true;
          // Interrupted while this line streams: stop waiting for it.
          const interrupted = new Promise<void>((resolve) => {
            const check = () => (requestedIn !== generationRef.current || stoppedRef.current ? resolve() : window.setTimeout(check, 200));
            check();
          });
          void Promise.race([source.line.finished, interrupted]).then(() => release());
          return source;
        }
      } else {
        console.warn("[OmegaX Voice] No audio for this line from Gemini Live or Gemini TTS.");
      }
      return source;
    } finally {
      if (!holdLock) release();
    }
  }, [fetchTts]);

  /** The sentence prepared before this one: its tone goes on. An interruption or another teacher starts a new thread. */
  const threadRef = useRef({ generation: -1, before: "", index: 0 });
  const prefetchVoice = useCallback((action: object, text: string) => {
    if (audioCacheRef.current.has(action)) return;
    const thread = threadRef.current.generation === generationRef.current ? threadRef.current : { generation: generationRef.current, before: "", index: threadRef.current.index };
    threadRef.current = { ...thread, before: text, index: thread.index + 1 };
    audioCacheRef.current.set(action, fetchVoice(text, { note: deliveryFor({ text, grave: GRAVE.test(topic + " " + title + " " + text), index: thread.index }), before: thread.before }));
  }, [fetchVoice, title, topic]);

  /**
   * The voice of a line that is about to be said. A line that came in the stream has it ready; one that the class adds by itself (what
   * was left of a cut sentence, "the picture did not come out", "again, slower") had none, and was shown with no sound at all.
   */
  const voiceFor = useCallback((action: object, text: string) => { prefetchVoice(action, text); return audioCacheRef.current.get(action); }, [prefetchVoice]);

  // ── Conversation log for the chat panel: consecutive tutor lines join one bubble. ──
  const chatIdRef = useRef(0);
  const chatLogRef = useRef<ChatEntry[]>([]);
  useEffect(() => { chatLogRef.current = chatLog; }, [chatLog]);
  const appendChat = useCallback((who: ChatEntry["who"], text: string) => {
    setChatLog((current) => {
      const last = current[current.length - 1];
      if (who === "tutor" && last?.who === "tutor") return [...current.slice(0, -1), { ...last, text: last.text + " " + text }];
      chatIdRef.current += 1;
      return [...current, { id: chatIdRef.current, who, text }].slice(-200);
    });
  }, []);

  // ── Subtitles: the active line grows with the audio; the previous ones stay
  // above it, fading, so a pause or an error never leaves the area empty. ──
  const subtitleIdRef = useRef(0);
  const subtitlesRef = useRef<SubtitleLine[]>([]);
  const [phaseNow, setPhaseNow] = useState<PhaseState | null>(null);
  const [subtitlePhase, setSubtitlePhase] = useState<{ line: number; phase: string } | null>(null);
  const phaseNowRef = useRef<PhaseState | null>(null);
  /** Drawings of the board: whether the hand has finished each one, and since when. */
  const drawnRef = useRef<Record<string, { done: boolean; at: number }>>({});
  const heardDrawn = useCallback((id: string, done: boolean) => { if (drawnRef.current[id]?.done !== done) drawnRef.current[id] = { done, at: Date.now() }; }, []);
  const heardPhase = useCallback((id: string, state: PhaseState) => { phaseRef.current[id] = state; phaseNowRef.current = state; setPhaseNow(state);
    // A sentence that was already sounding when the cell appeared is about the phase it appeared in.
    const line = subtitlesRef.current[subtitlesRef.current.length - 1]; if (line) setSubtitlePhase((old) => (old?.line === line.id ? old : { line: line.id, phase: state.phase })); }, []);
  const showSubtitleLine = useCallback((text: string, silent = false) => {
    const { state, id } = pushSubtitle(subtitlesRef.current, text, subtitleIdRef.current + 1, silent);
    subtitleIdRef.current = Math.max(subtitleIdRef.current, id);
    subtitlesRef.current = state;
    setSubtitles(state);
    // The line belongs to the phase the cell is in when it begins to sound.
    const cell = phaseNowRef.current; if (cell) setSubtitlePhase({ line: id, phase: cell.phase });
    return id;
  }, []);
  /** From here on this line has no voice: its words are shown to be read, none lit. */
  const silentSubtitle = useCallback((id: number) => {
    subtitlesRef.current = subtitlesRef.current.map((line) => line.id === id ? { ...line, silent: true } : line);
    setSubtitles(subtitlesRef.current);
  }, []);
  const setSubtitleProgress = useCallback((id: number, spoken: number) => {
    subtitlesRef.current = progressSubtitle(subtitlesRef.current, id, spoken);
    const saying = subtitlesRef.current.find((line) => line.id === id); if (saying) sayingLine(saying.text, spoken); // the lips read the same clock
    setSubtitles(subtitlesRef.current);
  }, []);

  /**
   * Speaks one line. States are kept apart: audio requested → audio available →
   * first sample audible (board may write) → line finished; or audio
   * unavailable (explicit subtitle-only line) or cancelled by an interruption.
   */
  /**
   * Speaks one line. States are kept apart: requested → audio available →
   * first sample audible (only then may the board write) → finished; or no
   * audio (explicit subtitle-only line), or cancelled by an interruption.
   * Every line is measured (omegax-voice-metrics) and ends with ONE reason.
   */
  const speak = useCallback((text: string, audio?: Promise<VoiceSource | null>, record = true) => new Promise<void>((resolve) => {
    speakingTextRef.current = text;
    let markStarted: () => void = () => undefined;
    speechStartedRef.current = new Promise<void>((done) => { markStarted = done; });
    if (record) transcriptRef.current = (transcriptRef.current + "\nProfe: " + text).slice(-6_000);
    const words = text.split(/\s+/).filter(Boolean).length;
    lineIdRef.current += 1;
    const metrics = createVoiceLineMetrics({ id: lineIdRef.current, words, pace: voiceRateRef.current });
    let settled = false;
    let subtitleId = 0;
    // The state of this line; `heard` is moved only by the player's clock.
    let line = newLine(text);
    const step = (event: LineEvent) => { line = lineReducer(line, event); return line; };
    const hear = (chars: number) => { if (subtitleId && !settled) { step({ type: "progress", chars }); setSubtitleProgress(subtitleId, line.heard); } };
    const begin = (how: string) => {
      if (!subtitleId) {
        react({ kind: "line", text, grave: GRAVE.test(topic + " " + title + " " + conceptRef.current + " " + text), answering: replyingRef.current });
        subtitleId = showSubtitleLine(text, how === "subtitles-only");
        if (record) appendChat("tutor", text);
      }
      step({ type: "audible" });
      if (how !== "subtitles-only") metrics.audible();
      markStarted();
      timing("line:start", { how });
    };
    const finish = (reason: VoiceEndReason = "completed", truncated = "") => {
      if (settled) return;
      step(reason === "interrupted" ? { type: "interrupt" } : reason === "completed" ? { type: "ended", truncated } : { type: "fail", reason });
      settled = true;
      lastSpeechEndedAtRef.current = Date.now();
      // The tutor must know what was HEARD, not what was written for the voice.
      const heard = heardWords(text, line.heard);
      if (reason === "interrupted") {
        cutRef.current = { full: text, chars: line.heard };
        if (heard) heardRef.current = { text: heard, full: text, complete: heard === text };
        const at = record ? transcriptRef.current.lastIndexOf("\nProfe: " + text) : -1;
        if (at >= 0 && heard !== text) transcriptRef.current = transcriptRef.current.slice(0, at) + (heard ? "\nProfe: " + heard + "… [interrumpida aquí]" : "") + transcriptRef.current.slice(at + 8 + text.length);
        // The words stay lit exactly where the voice stopped.
      } else {
        heardRef.current = { text: heard || text, full: text, complete: heard === text || line.state === "completed" };
        const about = lineTopicRef.current.get(text) ?? conceptRef.current;
        lineTopicRef.current.delete(text);
        if (record && about) heardOfRef.current = latest(heardOfRef.current, about, (heardOfRef.current[about] ?? 0) + 1, 60);
        if (subtitleId && line.heard >= text.length) setSubtitleProgress(subtitleId, text.length);
      }
      saveSoonRef.current();
      // Released here too so an interrupted line never blocks the board's queue.
      markStarted();
      speechEndRef.current = null;
      if (reason !== "interrupted") react({ kind: "silence" });
      logVoiceLine(metrics.end(reason, { state: line.state, heardPercent: Math.round(100 * line.heard / Math.max(1, text.length)), truncated: line.truncated }));
      timing("line:end", { reason, state: line.state });
      resolve();
    };
    // Any stop requested from outside (an interruption, a restart) is a
    // cancellation, never a voice failure.
    const interrupted = () => finish("interrupted");
    // Degradation path, explicit: what has no voice (the whole line, or the rest of it) is shown to be read, marked as having no
    // voice and with no word lit: there is no audio to follow. The class's pause holds it too. Never a generic browser voice.
    const subtitlesOnly = (reason: VoiceEndReason) => {
      const from = line.heard;
      if (!subtitleId) metrics.engine("subtitles");
      begin("subtitles-only");
      silentSubtitle(subtitleId);
      if (reason !== "muted") setVoiceMissing(true);
      const total = Math.max(1_500, ((text.length - from) * 62) / voiceRateRef.current);
      let read = 0, last = Date.now();
      const tick = window.setInterval(() => {
        const now = Date.now();
        if (!pausedRef.current) read += now - last;
        last = now;
        hear(from + (text.length - from) * Math.min(1, read / total));
        if (read >= total) { window.clearInterval(tick); finish(reason); }
      }, 120);
      speechEndRef.current = () => { window.clearInterval(tick); interrupted(); };
    };
    /**
     * Plays a TTS clip (a whole line, or the missing tail of a Live line) at
     * the class's speed: the clip's own speed is measured from its real
     * duration and corrected gently (fallbackPlaybackRate), instead of the
     * old fixed 0.95 × pace that made fallback lines much faster.
     */
    const playClip = (blob: Blob, clipWords: number, from: number, onDone: (ok: boolean) => void) => {
      const url = URL.createObjectURL(blob);
      const player = new Audio(url);
      currentAudioRef.current = player;
      const untap = tapClip(blob, player);
      let closed = false;
      /** null = the student cut it: it neither ended nor failed. */
      const close = (ok: boolean | null) => {
        if (closed) return;
        closed = true;
        untap();
        URL.revokeObjectURL(url);
        if (currentAudioRef.current === player) currentAudioRef.current = null;
        if (player.duration > 0) metrics.played(player.duration / player.playbackRate, player.currentTime / player.playbackRate);
        if (ok !== null) onDone(ok);
      };
      player.onloadedmetadata = () => {
        const rate = fallbackPlaybackRate(clipWords, player.duration, voiceRateRef.current);
        player.playbackRate = rate;
        metrics.rate(rate);
      };
      player.ontimeupdate = () => {
        if (player.duration > 0) hear(from + (text.length - from) * Math.min(1, player.currentTime / player.duration));
      };
      player.onplaying = () => begin("tts-blob");
      player.onended = () => { hear(text.length); close(true); };
      player.onerror = () => {
        console.warn("[OmegaX Voice] TTS audio could not be decoded.", { code: player.error?.code });
        close(false);
      };
      speechEndRef.current = () => { player.pause(); if (!closed && player.duration > 0) hear(from + (text.length - from) * Math.min(1, player.currentTime / player.duration)); close(null); interrupted(); };
      void player.play().catch(() => {
        // Autoplay restriction: one short retry, then give up on this clip.
        window.setTimeout(() => { void player.play().catch(() => close(false)); }, 300);
      });
    };
    /** Nothing of the line was heard: the whole line through TTS, once. */
    const wholeLineByTts = (cause: VoiceEndReason) => {
      let cancelled = false;
      speechEndRef.current = () => { cancelled = true; interrupted(); };
      void fetchTts(text).then((blob) => {
        if (cancelled || settled) return;
        if (!blob) { metrics.fallback("unavailable"); subtitlesOnly(cause); return; }
        metrics.engine("tts");
        metrics.fallback("used");
        playClip(blob, words, 0, (ok) => { if (ok) finish("completed"); else { metrics.fallback("failed"); subtitlesOnly("fallback-failed"); } });
      });
    };
    if (mutedRef.current) { subtitlesOnly("muted"); setVoiceMissing(false); return; }
    speechEndRef.current = interrupted;
    // Only a provider that never answers at all hits this cap.
    const timeout = new Promise<null>((done) => window.setTimeout(() => done(null), 15_000));
    void Promise.race([audio ?? Promise.resolve(null), timeout]).then((source) => {
      if (settled) return;
      if (!source) { subtitlesOnly("no-audio"); return; }
      setVoiceMissing(false);
      if (source.kind === "stream") {
        metrics.engine("live");
        const live = source.line;
        // Every chunk as it arrives: gaps between chunks are the generation
        // side; what is heard is the playback side.
        let seen = 0;
        const drain = () => { while (seen < live.chunks.length) { metrics.chunk(live.chunks[seen].byteLength); step({ type: "chunk", bytes: live.chunks[seen].byteLength }); seen += 1; } };
        drain();
        const unsubscribe = live.subscribe(drain);
        // How much of the sentence the audio covers: all of it, unless it stopped arriving before the end.
        const covers = () => { const tail = live.done ? live.remainingText() : ""; return tail ? 1 - tail.length / Math.max(1, live.text.length) : 1; };
        // stop() ends the player synchronously (onEnd runs inside it): an
        // interruption must not be read as "nothing heard" and start a TTS.
        let stoppedHere = false;
        const handle = playPcmStream(live, {
          estimateSeconds: words / ((130 * voiceRateRef.current) / 60),
          onStart: () => begin("live-stream"),
          onProgress: (fraction) => hear(charsAt(text, fraction * covers())),
          onEnd: (heard, played) => {
            unsubscribe();
            drain();
            if (played) metrics.played(played.scheduledSeconds, played.playedSeconds);
            if (stoppedHere || settled) return;
            // Nothing audible: the whole line once through TTS (nothing was
            // heard, so nothing is repeated). The old path went silent.
            if (!heard) { wholeLineByTts(live.chunks.length ? "player-failed" : "no-audio"); return; }
            // The Live session stopped sending audio mid-sentence (stalled, or
            // closed): read ONLY what was missing, continuing the same subtitle.
            const tail = live.remainingText();
            if (!tail) { finish("completed", live.stalled && !live.said ? "faltaban menos de tres palabras" : ""); return; }
            metrics.recovered();
            timing("voice:stall-resume", { words: tail.split(/\s+/).length });
            const from = charsAt(text, covers());
            let cancelled = false;
            speechEndRef.current = () => { cancelled = true; interrupted(); };
            void fetchTts(tail).then((blob) => {
              if (cancelled || settled) return;
              // No voice for the rest: it is shown to be read, never lost.
              if (!blob) { metrics.fallback("unavailable"); subtitlesOnly("stalled"); return; }
              metrics.fallback("used");
              playClip(blob, tail.split(/\s+/).length, from, (ok) => { if (ok) finish("completed"); else { metrics.fallback("failed"); subtitlesOnly("stalled"); } });
            });
          },
        });
        if (!handle) { unsubscribe(); wholeLineByTts("player-failed"); return; }
        speechEndRef.current = () => { stoppedHere = true; handle.stop(); unsubscribe(); if (!live.done) live.cancel(); interrupted(); };
        return;
      }
      metrics.engine("tts");
      playClip(source.blob, words, 0, (ok) => { if (ok) finish("completed"); else subtitlesOnly("player-failed"); });
    });
  }), [appendChat, fetchTts, react, setSubtitleProgress, showSubtitleLine, silentSubtitle, title, topic]);

  const stopSpeech = useCallback(() => {
    currentAudioRef.current?.pause();
    speechEndRef.current?.();
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  }, []);

  // ── Board operations ──
  /**
   * Takes elements off the board and gives their place back: what comes next is written there and no hole stays in the middle. They
   * remain in the data and in the history.
   */
  const retireElements = useCallback((ids: ReadonlySet<string>) => {
    for (const id of ids) dispatchBoard({ op: "ARCHIVE", id, opId: "arch:" + id });
    const retire = (list: BoardElement[]) => list.map((element) => ids.has(element.id) ? { ...element, archived: true } : element);
    elementsRef.current = retire(elementsRef.current);
    setElements(retire);
    const touched = new Set(elementsRef.current.filter((element) => ids.has(element.id)).map((element) => element.stack));
    const alive = new Set(elementsRef.current.filter((element) => !element.archived).map((element) => element.stack));
    stacksRef.current = stacksRef.current.filter((stack) => !touched.has(stack.id) || alive.has(stack.id)).map((stack) => (touched.has(stack.id) ? { ...stack, reserved: 0 } : stack));
    if (!stacksRef.current.some((stack) => stack.id === currentStackRef.current)) currentStackRef.current = "";
    if (!stacksRef.current.some((stack) => stack.id === belowDrawingRef.current)) belowDrawingRef.current = "";
    setStacks(stacksRef.current);
  }, [dispatchBoard]);
  /**
   * Applies what the question ledger decided to the board: the elements of a
   * retired question stop being painted (they stay in the data and the
   * history), a formal question that was replaced loses its clock, and the one
   * question that is alive is marked. Called after every ledger change.
   */
  const syncQuestionBoard = useCallback((retired: OmegaXQuestionRecord[]) => {
    // Whatever asked for it, a question that was seen and is not finished keeps its place.
    const live = onBoardQuestionRef.current && livesRef.current.locked(onBoardQuestionRef.current.question.id) ? new Set(onBoardQuestionRef.current.notes.map((note) => note.id)) : null;
    const hidden = new Set(retired.flatMap((record) => record.elementIds).filter((id) => !live?.has(id)));
    if (hidden.size) {
      retireElements(hidden);
      timing("question:archived", { count: retired.length, reason: retired[0]?.archivedReason ?? "" });
    }
    // A pending formal question that another question replaced is over: its clock stops.
    if (retired.some((record) => record.kind === "formal" && record.archivedReason === "replaced") && formalQuestionRef.current) {
      questionTimerRef.current?.stop();
      questionTimerRef.current = null;
      formalQuestionRef.current = null;
    }
    const alive = questionLedgerRef.current.active();
    // A formal question already has its own framed column; the marker is for single notes.
    setActiveQuestionIds(alive && alive.kind !== "formal" ? alive.elementIds : []);
  }, [retireElements]);

  /**
   * Adds (or develops) an element. Placement is decided here, once, by the
   * spatial organizer; an element never moves after the student saw it.
   * - Same id again: the element develops in place.
   * - A note continues the current stack when it fits below it; a heading or
   *   a note that does not fit opens a new stack where there is room.
   * - A drawing opens its own closed stack, two zones wide only when a pair
   *   of zones really has room.
   * - `stack` forces a stack (the parts of one Saber 11 question).
   */
  /** Whether what comes next under this heading is one of the board's own drawings or a map. */
  const announcesDrawing = () => { const next = queueRef.current.find((item) => item.a !== "say" && item.a !== "plan"); return Boolean(next && (next.a === "map" || next.a === "image" || (next.a === "science" && artKeyFor(next)))); };
  const addElement = useCallback((element: Omit<BoardElement, "stack" | "marks" | "bornAt"> & { marks?: string[]; stack?: string; bornAt?: number }) => {
    // An event repeated with the same id AND content (a duplicate in the stream) changes nothing.
    const contentKey = [element.kind, element.text ?? "", element.science ? JSON.stringify(element.science.request) : "", element.sketch ? element.sketch.parts.length : "", element.image?.caption ?? "", element.plot ? JSON.stringify(element.plot.functions ?? "") : "", element.table ? JSON.stringify(element.table.rows ?? "") : "", element.sim?.action.kind ?? ""].join("|");
    const addOpId = "add:" + element.id + ":" + contentKey.length + ":" + contentKey.slice(0, 160);
    if (boardDocRef.current.applied.has(addOpId)) return;
    const existing = elementsRef.current.find((item) => item.id === element.id);
    // A question of the tutor written on the board replaces the one that was alive.
    if (element.kind === "write" && element.style === "question" && !element.group && !existing && !element.bornAt && !livesRef.current.waiting()) {
      const questionText = element.text ?? "";
      const opened = questionLedgerRef.current.open({ kind: classifyOmegaXQuestion(questionText), text: questionText, elementIds: [element.id] });
      syncQuestionBoard(opened.archived);
    }
    let stackId = existing?.stack ?? element.stack;
    if (!stackId) {
      const geometry = geometryRef.current;
      const single = geometry.columnWidth;
      const wide = geometry.columnWidth * 2 + geometry.columnGap;
      if (element.kind === "write") {
        const height = measureNote(element.text ?? "", element.style, single);
        const current = stacksRef.current.find((stack) => stack.id === currentStackRef.current);
        // The first piece under the title always joins it (even a heading),
        // so the opening reads as one composition.
        const underTitle = current?.id === TITLE_STACK.id && !elementsRef.current.some((item) => item.stack === TITLE_STACK.id && item.kind !== "title");
        // Notes that explain a drawing go right under it (title → drawing →
        // theory); a new section heading is free to start elsewhere.
        const drawing = stacksRef.current.find((stack) => stack.id === belowDrawingRef.current);
        belowDrawingRef.current = "";
        if (current && (element.style !== "heading" || underTitle) && canAppend(stacksRef.current, current, height, geometry)) {
          stackId = current.id;
          // The stack now promises this extra room (measured later).
          const extra = height + geometry.gap;
          stacksRef.current = stacksRef.current.map((stack) => stack.id === current.id ? { ...stack, reserved: Math.max(stack.reserved, stack.height) + extra } : stack);
        } else {
          // A new subtopic (a heading, or the note after "newcol") gets its own
          // column to the right, whether or not the model sent "newcol".
          const opensTopic = !underTitle && (element.style === "heading" || freshColumnRef.current);
          // A teacher finishes the column before moving on: with room for the whole subtopic below, it is written there.
          const showsNext = element.style === "heading" && announcesDrawing();
          // On a wide board the drawing takes two columns: its heading opens them, it does not stay behind at the foot of another one.
          const under = opensTopic && !(showsNext && geometry.zones >= 3) ? roomBelowNewest(stacksRef.current, showsNext ? Math.min(0.85, Math.max(0.56, (geometry.columnWidth * 0.75 + 110) / geometry.boardHeight)) : 0.34, geometry) : null;
          const freshColumn = opensTopic && !under;
          stackId = under ? openStack({ height, below: { ...under, reserved: Math.max(under.reserved, under.height) + 22 } }).id : openStack({ height, below: element.style !== "heading" && !freshColumn ? drawing : undefined, freshColumn, announces: showsNext }).id;
          if (freshColumn) timing("board:fresh-column", { by: element.style === "heading" ? "heading" : "newcol" });
        }
        freshColumnRef.current = false;
        currentStackRef.current = stackId;
      } else {
        // Drawings: a 4:3 picture (taller for a labelled painting), capped.
        // The visual budget is enforced here: a page whose drawings take less than
        // 40 % of it gives the next drawing a taller slot (never a smaller one).
        const drawingStacks = new Set(elementsRef.current.filter((item) => DRAWING_KINDS.has(item.kind)).map((item) => item.stack));
        const cap = Math.round(geometry.boardHeight * drawingCapFraction(mainShareOfView(stacksRef.current, drawingStacks, geometry)));
        const aspect = element.kind === "image" ? (element.image?.anchors?.length ? 0.56 : element.image?.pills?.length ? 0.92 : 0.8) : element.kind === "diagram" ? 0.62 : element.kind === "science" ? 0.52 : 0.72;
        // A table is sized by its rows, not by a picture aspect.
        const timelineHeight = element.science?.request.kind === "timeline" ? ((element.science.request.items?.length ?? 0) > 5 ? Math.min(760, Math.round(geometry.boardHeight * 0.97)) : 300) : 0;
        const fixedHeight = timelineHeight || element.table ? timelineHeight || 56 + ((element.table?.rows.length ?? 0) + 1) * 42 + (element.table?.title ? 34 : 0) : 0;
        // A code-built science diagram reserves exactly the height its own
        // composition needs at this column width (never a guessed aspect).
        const scienceHeight = (width: number) => element.kind === "science" && element.science ? Math.min(cap, scienceReservedHeight(element.science.request.kind, { width: width - 8 + (element.science.request.art && geometry.bleed ? geometry.bleed + 8 : 0), maxHeight: cap }, element.science.request.items, element.science.request.art, element.science.request) + 8) : 0;
        const plan = element.diagram ? layoutDiagram(element.diagram, single) : null, planned = plan ? Math.min(Math.round(geometry.boardHeight * 0.96), Math.round((single * plan.height) / plan.canvas) + 10) : 0;
        let height = planned || fixedHeight || scienceHeight(single) || Math.min(cap, Math.round(single * aspect) + 36);
        // A painted science piece that opens under the title and the first note takes the room that is left on that page (never
        // less than 40 % of it), so it sits full width right there instead of dropping to a half-width cell.
        const openingAnchor = !elementsRef.current.some((item) => DRAWING_KINDS.has(item.kind)) ? stacksRef.current.find((stack) => stack.id === currentStackRef.current && !stack.closed) : undefined;
        const freeUnder = openingAnchor ? Math.floor(geometry.boardHeight - openingAnchor.y - Math.max(openingAnchor.height, openingAnchor.reserved) - geometry.gap - 2) : cap;
        // The REAL room: promising more than there is made the wide slot fail and the opening drawing fell to half a column.
        // With two columns on the screen a drawing takes ONE: its notes go in the other and both stay in view. Two-column drawings pushed
        // the text off the screen and the camera went back and forth between them.
        const spreads = geometry.zones >= 3 || geometry.columnWidth < 520;
        const wideVisual = geometry.zones >= 2 && spreads && (element.kind === "science" || element.kind === "map" || element.kind === "plot" || element.kind === "incline");
        const opensNewPage = Boolean(openingAnchor) && wideVisual && freeUnder < (element.kind === "map" ? Math.min(620, geometry.boardHeight * 0.85) : element.science?.request.art ? geometry.boardHeight * 0.72 : Math.min(400, geometry.boardHeight * 0.65));
        const roomUnder = opensNewPage ? Math.round(geometry.boardHeight * 0.99) : freeUnder;
        const wideCap = element.kind === "science" ? Math.min(Math.round(geometry.boardHeight * 0.94), openingAnchor ? roomUnder : cap) : cap;
        // A graph is as tall as it is wide (4:3): a wide slot of about half the page gives a 700 px graph with room for its formula beside it.
        const graphHeight = element.kind === "map" ? Math.min(Math.round(geometry.boardHeight * 0.99), openingAnchor ? roomUnder : geometry.boardHeight) : element.kind === "chart" ? Math.min(480, Math.round(geometry.boardHeight * 0.7)) : (element.kind === "plot" || element.kind === "incline") && geometry.boardHeight * 0.7 >= 460 ? Math.min(Math.round(geometry.boardHeight * 0.7), openingAnchor ? roomUnder : geometry.boardHeight) : 0;
        let wideHeight = graphHeight || fixedHeight || (element.kind === "science" && element.science ? Math.min(wideCap, scienceReservedHeight(element.science.request.kind, { width: wide - 8, maxHeight: wideCap }, element.science.request.items, element.science.request.art, element.science.request) + 8) : 0) || Math.min(cap, wideVisual && openingAnchor ? roomUnder : cap, Math.round(wide * aspect) + 36);
        // A long timeline or an archive photograph goes right under the heading that announces it (the heading never stays alone on a page).
        const isLongTimeline = timelineHeight > 300, isPhoto = element.kind === "image" && Boolean(element.image?.credit);
        const isArt = Boolean(element.science?.request.art);
        const isHeadedMap = element.kind === "map" && geometry.zones >= 2 && spreads;
        const announced = isLongTimeline || isPhoto || isArt || isHeadedMap || element.kind === "image" ? stacksRef.current.find((stack) => stack.id === currentStackRef.current && !stack.closed && elementsRef.current.filter((item) => item.stack === stack.id).every((item) => item.style === "heading" || item.kind === "title")) : undefined;
        // The heading gives back the room it reserved and did not use: it goes to the drawing.
        if (announced && (isArt || isHeadedMap) && announced.height > 0 && announced.reserved > announced.height) { announced.reserved = announced.height; }
        const underHeading = announced ? Math.floor(geometry.boardHeight - announced.y - Math.max(announced.height, announced.reserved) - geometry.gap - 2) : 0;
        const headed = announced && underHeading >= geometry.boardHeight * (spreads ? 0.75 : 0.55) ? announced : undefined;
        const fullHeight = isLongTimeline || isPhoto ? (headed ? underHeading : Math.round(geometry.boardHeight * 0.99)) : 0;
        // The opening drawing follows the reading order of the chosen
        // sequence: under the title (title → drawing → theory) or under the
        // first explanation (title → theory → drawing) — never in whichever
        // zone is emptiest. The slot (and its loading state) is reserved here,
        // before the picture is generated, and never moves afterwards.
        const opening = !elementsRef.current.some((item) => DRAWING_KINDS.has(item.kind));
        let anchor = opening && !opensNewPage ? stacksRef.current.find((stack) => stack.id === currentStackRef.current && !stack.closed) : undefined;
        // One column, like Studdy: a two-column slot left half-empty columns
        // and pushed the next drawing to a new screen.
        // A science diagram on any screen with two or more zones takes two of
        // them (laptops included: a 360 px cell is not a teaching drawing): its detail (kinetochores, microtubules,
        // membranes) needs the room, and the labels go beside it.
        // A computed graph or force diagram is read by its numbers (ticks, points, vectors): it also takes two zones when there are two.
        const scienceWide = element.kind === "science" && spreads;
        const simKind = element.sim?.action.kind;
        if (simKind) { height = Math.min(Math.round(geometry.boardHeight * 0.99), simulationHeight(simKind, single, geometry.boardHeight)); wideHeight = Math.min(Math.round(geometry.boardHeight * 0.99), simulationHeight(simKind, wide, geometry.boardHeight)); }
        graphWideRef.current = spreads && (isPhoto || element.kind === "sim" || element.kind === "plot" || element.kind === "incline" || element.kind === "map");
        // A painted piece never settles for a half-width cell: it waits for a page with room for the wide slot.
        wideOnlyRef.current = spreads && (scienceWide || isPhoto || element.kind === "map" || element.kind === "sim");
        // A historical map with its panel, or a long timeline, uses the whole width of a very wide board.
        if (geometry.zones === 3 && ((element.kind === "map" && element.map?.period !== undefined) || (timelineHeight && (element.science?.request.items?.length ?? 0) > 5))) wideSpanRef.current = 3;
        // One zone (phone): a map takes the room left on the page, or a whole new page when little is left.
        const phoneMap = geometry.zones === 1 && element.kind === "map" ? (openingAnchor && freeUnder >= geometry.boardHeight * 0.7 ? freeUnder : Math.round(geometry.boardHeight * 0.99)) : 0;
        wholeSlotRef.current = isPhoto || element.kind === "map" || element.kind === "sim" || element.science?.request.kind === "timeline" || Boolean(element.science?.request.art);
        if (isLongTimeline && geometry.zones === 1) height = fullHeight; else if (phoneMap) height = phoneMap;
        if (geometry.zones >= 2 && fullHeight) wideHeight = fullHeight;
        if (headed) { anchor = headed; if (element.kind === "image" && !isPhoto) height = Math.min(height, underHeading); }
        if (headed && isHeadedMap) wideHeight = underHeading;
        // The board's own drawing goes right under the heading that announces it, as large as the page allows.
        if (headed && isArt && element.science) { const own = (width: number) => Math.min(underHeading, scienceReservedHeight(element.science!.request.kind, { width: width - 8 + (geometry.bleed ? geometry.bleed + 8 : 0), maxHeight: underHeading }, element.science!.request.items, true, element.science!.request) + 8); height = own(single); wideHeight = own(wide); }
        // On a phone the drawing takes the room that is left on the page, or a whole new page: never a fraction of half a page.
        else if (geometry.zones === 1 && isArt && element.science) { const room = openingAnchor && freeUnder >= geometry.boardHeight * 0.72 ? freeUnder : Math.round(geometry.boardHeight * 0.98); height = Math.min(room, scienceReservedHeight(element.science.request.kind, { width: single - 8 + (geometry.bleed ? geometry.bleed + 8 : 0), maxHeight: room }, element.science.request.items, true, element.science.request) + 8); }
        // A PICTURE IS SEEN, NOT GUESSED: when what is left under the title or the heading would shrink it, it takes the next column
        // whole and the theory goes on beside it, in the column where it was.
        const home = ((element.kind === "image" && !isPhoto) || element.kind === "sim") && geometry.zones >= 2 ? stacksRef.current.find((item) => item.id === currentStackRef.current && !item.closed) : undefined;
        const full = Math.min(Math.round(geometry.boardHeight * 0.98), Math.round(single * (element.image?.pills?.length ? 0.9 : 0.75)) + 44);
        const room = home ? geometry.boardHeight - home.y - Math.max(home.height, home.reserved) - geometry.gap : 0;
        const beside = home && element.kind === "image" && room < full * 0.92 ? home : undefined;
        const stack = beside ? openStack({ height: full, closed: true, freshColumn: true }) : openStack({ height, wideHeight, preferWide: scienceWide, closed: true, below: anchor, readingOrder: true });
        graphWideRef.current = false;
        stackId = stack.id;
        // Notes about the drawing continue right below it when they fit.
        // The theory (and the question about it) goes on in its own column while there is room for it, beside the drawing.
        // When the illustration had to move to a new column, do not jump back to the old text column on the next sentence.
        // Keep the explanation attached to the new visual and let following notes continue beneath it.
        currentStackRef.current = beside ? "" : (home && stack.zone !== home.zone && room > geometry.boardHeight * 0.2 ? home.id : "");
        belowDrawingRef.current = currentStackRef.current ? "" : stack.id;
      }
    }
    const placedStack = stackId;
    const followed = stacksRef.current.find((stack) => stack.id === placedStack);
    {
      const type = element.kind === "write" ? (element.group || element.style === "question" ? "question" : "write") : element.kind === "incline" || element.kind === "map" || element.kind === "chart" || element.kind === "sim" ? "plot" : element.kind;
      const region = regionOf({ kind: element.kind, style: element.style, group: element.group }, followed ? followed.zone + followed.span <= newestFrom(stacksRef.current, geometryRef.current.zones) : false);
      const before = boardDocRef.current.elements.get(element.id);
      dispatchBoard({ op: "ADD", opId: addOpId, element: { id: element.id, type: type as never, content: contentKey, zone: followed?.zone ?? 0, y: followed?.y ?? 0, width: followed?.span === 2 ? 2 : 1, height: followed?.reserved ?? 0, region, concept: conceptRef.current || "clase" } });
      if (!before) dispatchBoard({ op: "MOVE", id: element.id, zone: followed?.zone ?? 0, y: followed?.y ?? 0, opId: "move:" + element.id });
    }
    if (followed && (!lookingAtRef.current || lookingAtRef.current === followed.id)) window.requestAnimationFrame(() => followStack(followed));
    setElements((current) => {
      const found = current.find((item) => item.id === element.id);
      if (found) return current.map((item) => item.id === element.id ? { ...found, ...element, marks: found.marks, stack: found.stack } : item);
      return [...current, { marks: [], ...element, stack: placedStack, bornAt: element.bornAt ?? Date.now() }];
    });
    return placedStack;
  }, [measureNote, openStack, followStack, syncQuestionBoard, dispatchBoard]);

  /**
   * Paints one class illustration. The pipeline already retries a transient
   * failure once (never a spent free quota). Ending or restarting the class
   * aborts it, and a result for a board that moved on is dropped. A failure
   * stays visible on the board with its reason and a retry button.
   */
  const imageRequestsRef = useRef(new Map<string, ImageRequest>());
  /**
   * The class's ICFES area: an explicit area wins; a generic label such as
   * "Preparación Saber 11" is not an area, so the topic decides (Bogotazo,
   * 9 de abril → Sociales y Ciudadanas). Null = unknown: no drawing request
   * is sent that the image route would have to reject.
   */
  // The area of the class (or the exam itself for a general Saber 11 class);
  // never guessed, and it does not change during the class.
  const classSubject = useMemo(() => resolveIcfesClassSubject(subject, topic + " " + title), [subject, title, topic]);
  // Images in three moments (request → background generation → presentation
  // after the verbal intro): see lib/ai/omegax-image-jobs.ts.
  const imageJobsRef = useRef<ImageJobRegistry<ImageRequest, { imagePath: string; labels: OrbyIllustrationLabel[]; note?: string; people?: Array<{ name: string; x: number; top: number }>; seen?: string }> | null>(null);
  if (!imageJobsRef.current) {
    imageJobsRef.current = createImageJobRegistry<ImageRequest, { imagePath: string; labels: OrbyIllustrationLabel[]; note?: string; people?: Array<{ name: string; x: number; top: number }>; seen?: string }>({
      keyOf: (request) => normalizeForEcho(request.scene || request.prompt || request.caption),
      release: ({ imagePath }) => { if (imagePath.startsWith("blob:")) URL.revokeObjectURL(imagePath); },
      timing: (event, data) => timing(event, data),
      now: () => performance.now(),
    });
  }

  // Leaving the class releases every picture it showed (object URLs).
  useEffect(() => {
    const board = elementsRef;
    return () => {
      for (const element of board.current) if (element.image?.src?.startsWith("blob:")) URL.revokeObjectURL(element.image.src);
    };
  }, []);

  /**
   * Saber 11 keys. A question rebuilt from a spoken line (or asked without its
   * key) gets ONE controlled request to the same free provider for its answer
   * key, started as soon as the question is known so it is ready by the time
   * the student has read it. A key is never invented: no key, no clock.
   */
  const recoveredQuestionsRef = useRef(new Set<string>());
  /** A second, independent key for each formal question: a wrong key must never mark a right student wrong. */
  const secondKeysRef = useRef(new Map<string, AnswerKey>());
  const answerKeysRef = useRef(new Map<string, Promise<AnswerKey | null>>());
  const startAnswerKey = useCallback((q: string, question: { context: string; stem: string; options: readonly string[] | Record<string, string> }) => {
    const existing = answerKeysRef.current.get(q);
    if (existing) return existing;
    const options = Array.isArray(question.options)
      ? question.options.map((option, index) => "ABCD"[index] + ". " + option).join("\n")
      : Object.entries(question.options).map(([letter, option]) => letter + ". " + option).join("\n");
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 15_000);
    const job = (async (): Promise<AnswerKey | null> => {
      try {
        const response = await fetch("/api/orby/studdy-stream", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({ lessonId, topic, title, subject, event: "answer-key", question: { context: question.context, stem: question.stem, options } }),
        });
        if (!response.ok || !response.body) return null;
        const actions: OmegaXAction[] = [];
        const parser = createOmegaXLineParser((action) => { actions.push(action); });
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          parser.push(decoder.decode(value, { stream: true }));
        }
        parser.end();
        const key = readAnswerKey(actions);
        timing("question:key", { q, found: Boolean(key) });
        return key;
      } catch {
        timing("question:key", { q, found: false });
        return null;
      } finally {
        window.clearTimeout(timeout);
      }
    })();
    answerKeysRef.current.set(q, job);
    // A failure is not an answer: the next time it is asked again.
    void job.then((key) => { if (!key) answerKeysRef.current.delete(q); });
    return job;
  }, [lessonId, subject, title, topic]);

  /** Moment 1: the generation starts as soon as the action is parsed. */
  const prefetchClassImage = useCallback((request: ImageRequest) => {
    // An archive photograph already exists: nothing to generate.
    if (request.photo) return null;
    const jobs = imageJobsRef.current!;
    if (jobs.get(request.id)) return jobs.get(request.id)!;
    if (!classSubject || imagesExhaustedRef.current) return null;
    const narration = lastSayRef.current;
    return jobs.prefetch(request, (current, signal) => createOrbyTeachingIllustration({
      assistantName: "OmegaX",
      subject: classSubject,
      topic,
      prompt: current.prompt,
      // What the teacher just said: when the class sends no scene, the
      // server's brief draws THIS moment, not a generic one for the topic.
      context: (current.caption + (narration ? ". Lo que se está explicando: " + narration : "")).slice(0, 600),
      signal,
      scene: current.scene,
      spec: current.spec,
      labels: current.labels,
      mode: current.mode,
      fast: true,
      persist: false,
      boardColor: [255, 253, 248],
      onTiming: (stage, data) => timing("image:" + stage, { id: current.id, ...data }),
    }));
  }, [classSubject, topic]);
  const isDuplicateImage = useCallback((request: ImageRequest) => imageJobsRef.current!.isDuplicate(request), []);
  const cancelUnshownImages = useCallback(() => { imageJobsRef.current!.cancelUnshown(); }, []);

  /**
   * Labels over an illustration are checked word by word before they are
   * drawn (validated academic vocabulary + the words this class already used);
   * a label that cannot be validated is left out, never shown misspelled.
   */
  const checkLabels = useCallback(<T extends { text: string }>(labels: readonly T[], source: "class" | "route", caption = ""): T[] => {
    const words = classVocabulary([topic, title, caption, transcriptRef.current, ...elementsRef.current.map((element) => element.text)]);
    const { kept, dropped } = checkOmegaXLabels(labels, words);
    if (dropped.length) {
      timing("image:labels-dropped", { source, count: dropped.length });
      console.warn("[OmegaX Image] Labels left out (not a validated term):", { source, dropped });
    }
    return kept;
  }, [title, topic]);

  /** The teacher says it once, right after the sentence that is sounding: the student is not left looking for a picture. */
  const tellPictureFailed = useCallback((id: string, quota: boolean) => {
    const told = toldFailedRef.current;
    if (told.has(id) || (quota && told.has("quota"))) return;
    told.add(id);
    if (quota) told.add("quota");
    queueRef.current.unshift({ a: "say", text: pictureFailedLine(quota) });
    const resolve = wakeRef.current; wakeRef.current = null; resolve?.();
  }, []);

  /** Moment 3: the slot is on the board (after the intro); show it when ready. */
  const startClassImage = useCallback((elementId: string, request: ImageRequest) => {
    imageRequestsRef.current.set(elementId, request);
    const patchElement = (id: string, patch: (element: BoardElement) => BoardElement) =>
      setElements((current) => current.map((element) => element.id === id ? patch(element) : element));
    if (!classSubject) {
      patchElement(elementId, (element) => ({ ...element, image: { ...element.image, status: "failed", caption: element.image?.caption ?? "", failure: "subject", retryable: false } }));
      return;
    }
    if (!prefetchClassImage(request)) {
      patchElement(elementId, (element) => ({ ...element, image: { ...element.image, status: "failed", caption: element.image?.caption ?? "", failure: "quota", retryable: false } }));
      return;
    }
    // The version of this slot: what comes back for an older request (a retry was asked meanwhile, or the class restarted) is refused.
    const log = eventsRef.current, revision = log.bump(elementId);
    const isCurrent = () => { const ok = log === eventsRef.current && log.current(elementId, revision); if (!ok) timing("event:stale", { type: "update_visual", id: elementId }); return ok; };
    imageJobsRef.current!.present(elementId, {
      onReady: ({ imagePath, labels, note, people, seen }) => {
        if (!isCurrent()) return;
        const checked = checkLabels(labels, "route", request.caption);
        patchElement(elementId, (element) => ({
          ...element,
          image: { ...element.image, status: "ready", caption: element.image?.caption ?? "", src: imagePath, labels: checked, note, seen, ...(element.image?.pills ? { pills: locatePills(element.image.pills, people ?? []) } : {}), error: undefined },
        }));
      },
      onError: (failure) => {
        if (!isCurrent()) return;
        const typed = failure instanceof OrbyIllustrationError ? failure : null;
        if (typed?.quota) imagesExhaustedRef.current = true;
        console.warn("[OmegaX Image] Could not generate the drawing.", { stage: typed?.stage, category: typed?.category, transient: typed?.transient, quota: typed?.quota, correlationId: typed?.correlationId });
        // A picture that fails is told as it is: no other drawing takes its place.
        const historical = HISTORY_SCENE.test(request.prompt + " " + request.caption + " " + (request.scene ?? ""));
        const why: PictureFailure = typed?.quota ? "quota" : typed?.retryable ? "connection" : "other";
        // Another resource only when it shows the same thing: a photograph of the archive with verified rights.
        const archived = archivePhotoFor(request.prompt + " " + request.caption + " " + (request.scene ?? ""));
        if (archived && !elementsRef.current.some((element) => element.image?.src === PHOTO_ARCHIVE[archived].src)) {
          const photo = PHOTO_ARCHIVE[archived];
          patchElement(elementId, (element) => ({ ...element, image: { status: "ready", src: photo.src, caption: photo.caption, credit: photo.credit, anchors: [...photo.labels], mode: "scene" } }));
          timing("image:alternative", { id: elementId, kind: "archive" });
          return;
        }
        // The mechanism of this same idea, drawn by the board, is worth more than a card saying that there is no picture.
        const idea = objectiveOf(pathRef.current)?.name ?? "", mechanism = mechanismsRef.current.has(idea) ? null : mechanismFor(topic, idea, true);
        if (mechanism) {
          mechanismsRef.current.add(idea);
          patchElement(elementId, (element) => ({ ...element, kind: "sim", image: undefined, sim: { action: { a: "sim", id: elementId, kind: "contagio", values: mechanism.values, goal: "" }, from: mechanism.values } }));
          timing("image:alternative", { id: elementId, kind: "contagio" });
          return;
        }
        // The diagram of this idea is already on the board (or on its way): the empty slot leaves its place to it.
        if (mechanismsRef.current.has(idea) && !typed?.retryable) { window.setTimeout(() => retireElements(new Set([elementId])), 80); return; }
        tellPictureFailed(elementId, Boolean(typed?.quota));
        if (historical) fallbackSketchesRef.current.delete(elementId);
        const fallback = fallbackSketchesRef.current.get(elementId);
        if (fallback) {
          // The teacher had drawn an SVG sketch here: keep it instead of losing the drawing.
          patchElement(elementId, (element) => ({ ...element, kind: "sketch", image: undefined, sketch: { title: fallback.title, parts: fallback.parts }, notice: "Esquema en lugar de la ilustración." }));
          sketchIdsRef.current.add(elementId);
          return;
        }
        // No SVG to fall back to: a compact line (not a card that takes the
        // drawing's space) with the real reason; the class keeps teaching and
        // the next block is told to summarise the scene with a diagram.
        patchElement(elementId, (element) => ({
          ...element,
          image: { ...element.image, status: "failed", caption: element.image?.caption ?? "", failure: why, retryable: Boolean(typed?.retryable) },
        }));
        const stackId = elementsRef.current.find((element) => element.id === elementId)?.stack;
        if (stackId) stacksRef.current = stacksRef.current.map((stack) => stack.id === stackId ? { ...stack, reserved: 0 } : stack);
      },
    });
  }, [checkLabels, classSubject, prefetchClassImage, retireElements, tellPictureFailed, topic]);
  const retryClassImage = useCallback((elementId: string) => {
    const request = imageRequestsRef.current.get(elementId);
    if (!request || imagesExhaustedRef.current) return;
    imageJobsRef.current!.forget(elementId);
    setElements((current) => current.map((element) => element.id !== elementId ? element : { ...element, image: { ...element.image, status: "loading", caption: element.image?.caption ?? "", failure: undefined } }));
    startClassImage(elementId, request);
  }, [startClassImage]);

  const updateElement = useCallback((id: string, patch: (element: BoardElement) => BoardElement) => {
    dispatchBoard({ op: "UPDATE", id, patch: { layer: 0 } });
    setElements((current) => current.map((element) => element.id === id ? patch(element) : element));
  }, [dispatchBoard]);

  const boardSummary = useCallback(() => elementsRef.current
    .slice(-40)
    .map((element) => element.image?.status === "failed"
      ? element.id + " (ILUSTRACIÓN NO DISPONIBLE «" + element.image.caption + "» — no la pidas otra vez; resume esa escena con un diagram: línea de tiempo, causas → hecho → consecuencias o secuencia)"
      : element.science
      ? element.id + " (diagrama científico " + element.science.request.kind + (element.science.request.title ? " «" + element.science.request.title + "»" : "") + (element.science.request.stage ? ", etapa " + element.science.request.stage : "") + (element.science.request.kind === "circuit" ? ", interruptor " + (element.science.request.items?.includes("abierto") ? "abierto" : "cerrado") : "") + ", capa " + (element.science.request.step ?? "completa") + "; partes con id: " + sciencePartIds(element.science.request) + ")"
      : element.sim
      ? element.id + " (" + describeSim(element.sim.action, Boolean(element.sim.touched)) + ")"
      : element.sketch
      ? element.id + " (dibujo «" + element.sketch.title + "»; partes ya dibujadas: " + element.sketch.parts.map((part) => part.id + "=" + (part.label ?? part.shape)).join(", ") + ")"
      : element.image?.anchors?.length
        ? element.id + " (ilustración «" + element.image.caption + "»; etiquetas: " + element.image.anchors.map((label) => label.id + "=" + label.text).join(", ") + ")"
        : element.plot
          ? element.id + " (gráfica: " + element.plot.functions.map((fn) => fn.label).join(", ") + ")"
          : element.map
            ? element.id + " (mapa «" + element.map.title + "»: " + [...element.map.groups.map((group) => group.label), ...element.map.places].join(", ") + ")"
          : element.chart
            ? element.id + " (gráfica de datos «" + element.chart.title + "»)"
          : element.incline
            ? element.id + " (plano inclinado " + element.incline.angle + "°: " + element.incline.forces.join(", ") + ")"
            : element.image?.seen
              ? element.id + " (ilustración «" + element.image.caption + "»; LO QUE SE VE DE VERDAD: " + element.image.seen + " — habla solo de eso)"
            : element.image?.status === "ready" && !element.image.credit
              ? element.id + " (ilustración «" + element.image.caption + "»; nadie ha comprobado sus detalles: explica el hecho y no digas dónde está ni cómo se ve cada objeto)"
            : element.id + ": " + (element.text ?? element.image?.caption ?? element.diagram?.title ?? "").replace(/\s+/g, " ").slice(0, 90))
    .join("\n"), []);

  // ── Streaming blocks ──
  const wake = useCallback(() => {
    const resolve = wakeRef.current;
    wakeRef.current = null;
    resolve?.();
  }, []);

  const requestBlock = useCallback(async (event: OmegaXClassEvent, message?: string, retry = false) => {
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    streamOpenRef.current = true;
    const generation = generationRef.current;
    circlesInBlockRef.current = 0;
    const requestStarted = performance.now();
    replyingRef.current = event === "student" || event === "no-answer";
    // The answer to a formal Saber 11 question is graded HERE, against the
    // stored key, before the model sees it: the correction starts from a fact,
    // not from the model re-reading the board. The question is then closed.
    const pendingFormal = formalQuestionRef.current;
    let formalResult: FormalResult | null = retry ? gradedRef.current : null;
    // A drawing order, a doubt or a new question is NOT the answer: the formal
    // question stays open and keeps its clock instead of being graded "unknown".
    // An order about the drawing was already carried out by the class: it is never graded as an answer.
    const spokenIntent = event === "student" && message ? visualDoneRef.current ? "zoom" as const : simReportRef.current ? "question" as const : classifyOmegaXStudentIntent(message, { options: Boolean(pendingFormal), waiting: Boolean(questionLedgerRef.current.pending()) }) : null;
    const answersTheQuestion = spokenIntent === null || spokenIntent === "answer";
    // The planner decides the visual strategy BEFORE the block is requested; what the student asks for ("por partes", "completa") feeds it.
    if (event === "student" && message && interpretStudentVisualRequest(message)) studentVisualAskRef.current = message;
    currentPlanRef.current = planVisualStrategy({ topic: topic + " " + title, request: studentVisualAskRef.current });
    if (pendingFormal && ((event === "student" && answersTheQuestion) || event === "no-answer")) {
      const grade = event === "student" && message ? gradeOmegaXFormalAnswer(message, pendingFormal.answer) : { chosen: null, result: "unknown" as const };
      const second = secondKeysRef.current.get(pendingFormal.id);
      const disputed = second && second.answer !== pendingFormal.answer;
      if (disputed) refutedRef.current = [...refutedRef.current, `la clave de la pregunta ${pendingFormal.id} está EN DUDA (tú dijiste ${pendingFormal.answer}; al resolverla aparte sale ${second.answer}). El estudiante respondió «${(message ?? "nada").slice(0, 60)}». Resuélvela paso a paso con él ANTES de calificar; no digas que acertó ni que falló hasta comprobarlo, y si tu clave estaba mal, reconócelo`];
      if (disputed) timing("question:key-disputed", { q: pendingFormal.id });
      else {
        const { skill, why, stem, concept, difficulty, options } = pendingFormal;
        formalResult = { id: pendingFormal.id, chosen: grade.chosen, answer: pendingFormal.answer, stem, concept, difficulty, answerText: options[pendingFormal.answer], ...(grade.chosen ? { chosenText: options[grade.chosen] } : {}), ...(skill ? { skill } : {}), ...(why ? { why } : {}) };
      }
      gradedRef.current = formalResult;
      if (!disputed) sessionRef.current = gradeOmegaXSession(sessionRef.current, pendingFormal.skill ?? "", grade.result);
      if (!disputed && grade.chosen) { const right = grade.chosen === pendingFormal.answer; streakRef.current = right ? { right: streakRef.current.right + 1, tries: streakRef.current.tries + 1 } : { right: 0, tries: streakRef.current.tries + 1 }; react({ kind: "graded", correct: right, streak: streakRef.current.right, attempts: streakRef.current.tries }); if (right) streakRef.current.tries = 0; }
      timing("question:graded", { q: pendingFormal.id, result: grade.result });
      if (!livesRef.current.move(pendingFormal.id, "answered")) { livesRef.current.move(pendingFormal.id, "awaiting_answer"); livesRef.current.move(pendingFormal.id, "answered"); }
      formalQuestionRef.current = null;
    }
    // The question ledger follows the class: an answer closes the pending question
    // (it stays visible during the feedback), a doubt or a drawing order does not,
    // and a block that is not a reply moves the class on.
    if (event === "student" && message && answersTheQuestion) {
      const closed = questionLedgerRef.current.answer(message);
      if (closed) syncQuestionBoard([]);
      if (!retry) step(closed ? { type: "answered", formal: closed.kind === "formal", how: "text" } : { type: "student" });
    } else if (event === "no-answer") {
      const closed = questionLedgerRef.current.answer("");
      if (closed) syncQuestionBoard([]);
      if (!retry) step({ type: "answered", formal: closed?.kind === "formal", how: "none" });
    } else if (event === "student" || event === "resume") {
      if (!retry) step({ type: "student" });
    } else if (event === "continue" || event === "start") {
      // This block is asked for while the correction is still being said: the question leaves, and the correction counts as given,
      // when the first thing of this block happens (closeCorrection), not now.
      movesOnRef.current = blockIndexRef.current + 1;
    }
    if (event === "no-answer") react({ kind: "no-answer" }); else if (event === "student" && message && !formalResult) react({ kind: "student", intent: spokenIntent, text: message });
    if (event === "student") sessionRef.current = answerOmegaXSession(sessionRef.current);
    let directive = "";
    let depth = 2;
    let serious = false;
    const visualDone = event === "student" ? visualDoneRef.current : null;
    visualDoneRef.current = null;
    const simReport = event === "student" ? simReportRef.current : "";
    simReportRef.current = "";
    // What was cut by an interruption travels with the reply, and once more with the block that follows it.
    const cutLines = event === "student" ? (parkedRef.current ?? []).flatMap((item) => item.a === "say" ? [item.text] : []).slice(0, 3) : [];
    if (event === "student" && !retry) { parkedRef.current = null; returnToRef.current = spokenIntent && ["advance", "topic-change", "harder", "easier", "alone", "tired"].includes(spokenIntent) ? [] : cutLines; }
    const returnTo = event === "continue" ? returnToRef.current.splice(0) : [];
    const refuted = refutedRef.current.splice(0);
    const redo = event === "continue" ? redoRef.current.directive : ""; if (redo) redoRef.current.directive = "";
    // THE STAGE RULES: everything that is ready to be said counts as heard, because the next block starts after it.
    const soon = ahead(speechEndRef.current && !awaitingAnswerRef.current ? walk(pathRef.current, { type: "said" }) : pathRef.current, queueRef.current), planned = event === "continue" && soon.owes ? walk(soon, { type: "replied" }) : soon, classStage = stageOf(planned), gate = createGate(planned);
    const teachOnly = !(classStage === "basic_check" || classStage === "consolidation" || classStage === "icfes_assessment" || classStage === "closing");
    const stagePhase = classStage === "basic_check" ? "recuperacion" as const : classStage === "icfes_assessment" ? "icfes" as const : classStage === "feedback" || classStage === "final_feedback" ? "retroalimentacion" as const : classStage === "consolidation" ? "repaso" as const : "explicacion" as const;
    timing("block:class-stage", { stage: classStage, objective: objectiveOf(planned)?.name ?? "", ready: mayAsk(planned, "formal") });
    // The method: the stage of THIS block is decided here, from what happened.
    {
      const answered = event === "student" || event === "no-answer" ? answerOmegaXTeaching(teachingRef.current, event === "student") : teachingRef.current;
      const stage = nextOmegaXStage(answered, {
        visualDue: visualDueRef.current,
        studentAnswered: event === "student",
        studentWrong: Boolean(formalResult && formalResult.chosen !== null && formalResult.chosen !== formalResult.answer),
        noAnswer: event === "no-answer",
      });
      teachingRef.current = { ...answered, stage };
      plannedTeachingRef.current = teachingRef.current;
      // The pedagogical machine decides the PHASE of this block from what the student really did.
      const graded = formalResult ? (formalResult.chosen === null ? null : formalResult.chosen === formalResult.answer) : null;
      const evidence: Evidence = retry ? { kind: "none" } : graded !== null ? { kind: "answer", correct: graded }
        : event === "no-answer" || (formalResult && formalResult.chosen === null) ? { kind: "noAnswer" }
        : spokenIntent === "confusion" || spokenIntent === "why" ? { kind: "confusion" }
        : spokenIntent === "confirm" ? { kind: "confirm" }
        // "Ya lo sé" is what he says of himself: it speeds the class up, it never counts as proof.
        : spokenIntent === "advance" ? { kind: "prior", level: 0.4 }
        // An order, a joke or a new question explains nothing: it is not a self-explanation of poor quality.
        : event === "student" && message && (spokenIntent === "answer" || (spokenIntent === "question" && !message.includes("?"))) ? { kind: "selfExplain", quality: explanationQuality(message) }
        : { kind: "none" };
      const area = classSubject ?? "";
      const learned = conceptRef.current || topic;
      // The phase the student answered IN decides what the answer proves (before the machine moves on).
      const before = masteryRef.current ?? loadMastery(ownerRef.current);
      masteryRef.current = recordEvidence(before, { subject: area, concept: learned, phase: formalResult ? "icfes" : pedagogyRef.current.phase, evidence, skill: formalResult?.skill, justified: Boolean(message) && explanationQuality(message ?? "") >= 0.4, now: Date.now() });
      if (masteryRef.current !== before) saveMastery(masteryRef.current, ownerRef.current);
      pedagogyRef.current = advance(startConcept(seedPedagogy(pedagogyRef.current, masteryRef.current, area, conceptRef.current), conceptRef.current), evidence);
      const decision = direct({ memory: directorRef.current, pedagogy: { ...pedagogyRef.current, phase: stagePhase }, mode: teachOnly ? "teach" : "ask", ladder: masteryRef.current[conceptKey(area, learned)]?.level ?? 0, intent: spokenIntent, topic: topic + " " + title, concept: conceptRef.current, correct: graded });
      directorRef.current = decision.memory;
      techniqueRef.current = decision.technique;
      serious = decision.register === "sobrio";
      directive = directorDirective(decision, event === "start");
      depth = decision.depth;
      timing("block:director", { depth: decision.depth, technique: decision.technique, tone: decision.register, ask: decision.ask });
      timing("block:pedagogy", { phase: pedagogyRef.current.phase, support: pedagogyRef.current.support });
      timing("block:stage", { stage, subtopic: teachingRef.current.current });
    }
    let failure: ReturnType<typeof requestFailure> = "transient";
    try {
      if (handoverRef.current) { directive = handoverRef.current + "\n" + directive; handoverRef.current = ""; }
      const response = await fetch("/api/orby/studdy-stream", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          lessonId,
          tutor: tutorRef.current,
          topic,
          title,
          // The area the student chose travels with every block: without it
          // the model only saw the topic and a maths class could drift into
          // reading comprehension.
          subject: classSubject ?? subject,
          objective: title || topic,
          concept: conceptRef.current,
          taught: taughtRef.current.slice(-12),
          session: compactOmegaXSession(sessionRef.current),
          depth,
          // One place assembles the directives, by priority and inside the server's bound: when there is no room the last
          // optional ones leave WHOLE, and the phase, the director and the visual plan always arrive.
          teaching: assembleDirectives([
            { text: directive, required: true },
            { text: refuted.length ? "CORRECCIÓN DEL SISTEMA: esto no se dijo o no se dio por bueno (cuenta, fecha, unidad, ecuación o clave que no cuadra): " + refuted.join("; ") + ". Si hacía falta, dilo bien." : "", required: true },
            { text: redo, required: true },
            { text: returnTo.length ? "RETOMA EL HILO: antes de que el estudiante interrumpiera ibas a decir: " + returnTo.map((line) => "«" + line.slice(0, 160) + "»").join(" ") + " Si no quedó cubierto con tu respuesta, sigue por ahí; no empieces otro asunto.": "", required: true },
            { text: visualPlanDirective(currentPlanRef.current ?? planVisualStrategy({ topic: topic + " " + title })), required: true },
            { text: pedagogySupport(pedagogyRef.current), required: true },
            { text: classDirective({ topic: topic + " " + title, subject: classSubject, concept: conceptRef.current || topic, phase: stagePhase, block: pedagogyRef.current.block, book: masteryRef.current ?? {}, now: Date.now() }) },
            { text: compactOmegaXTeaching(teachingRef.current, true) },
            { text: resourceDirective(planResource({ topic: topic + " " + title, subject: classSubject ?? undefined, request: studentVisualAskRef.current })) },
          ], 5_000),
          ...(event === "student" && message ? { intent: (saysOldName(message) ? nameLine(nameSlipsRef.current += 1, directorRef.current.last !== null && serious, TUTORS[tutorRef.current].name) : "") + (simReport ? simReport + " " : "") + (visualDone ? visualCommandLine(visualDone) + " " : "") + (cutLines.length ? "TE INTERRUMPIÓ: ibas a decir " + cutLines.map((line) => "«" + line.slice(0, 140) + "»").join(" ") + " Atiende PRIMERO lo que dijo; después podrás retomarlo. " : "") + (() => {
            const base = visualDone || simReport ? "" : omegaXIntentLine(spokenIntent ?? "question", Boolean(pendingFormal || awaitingAnswerRef.current));
            const heard = classifyInterruption(message, { options: Boolean(pendingFormal) });
            if (heard !== "simpler" && heard !== "repeat") return (base + " " + summarizeAlternatives(alternativesRef.current)).trim();
            const picked = pickAlternative(alternativesRef.current, conceptRef.current || "clase", heard === "simpler" ? "definicion-minima" : undefined);
            if (!picked) return base + " Ya probaste los cinco enfoques con este concepto: pregúntale qué parte exacta no entiende en vez de explicar otra vez.";
            alternativesRef.current = picked.registry;
            return base + " " + summarizeAlternatives(picked.registry) + " ENFOQUE NUEVO PARA ESTA RESPUESTA: " + picked.approach.label + ".";
          })() } : {}),
          ...(formalResult ? { formalResult } : {}),
          event,
          message,
          path: planned,
          transcript: transcriptRef.current,
          board: boardSummary(),
          // The next block is requested while this one is still being taught;
          // without these lines the model did not know they were coming and
          // generated the same sentence or question again.
          // Everything already prepared but not shown yet, drawings included,
          // so the next block never draws or explains the same thing again.
          queued: queueRef.current
            .map((item) => item.a === "say" || item.a === "ask" ? "Profe: " + item.text
              : item.a === "write" ? "Pizarra: " + item.text
              : item.a === "image" ? "Ilustración en preparación: " + item.caption
              : item.a === "sketch" ? "Dibujo en preparación: " + item.title
              : item.a === "diagram" ? "Diagrama en preparación: " + item.title
              : item.a === "science" ? "Diagrama científico en preparación: " + item.kind + (item.stage ? " " + item.stage : "")
              : item.a === "table" ? "Tabla en preparación: " + item.title
              : item.a === "plot" ? "Gráfica en preparación: " + (item.title || item.functions.map((fn) => fn.label).join(", "))
              : item.a === "map" ? "Mapa en preparación: " + item.title
              : item.a === "chart" ? "Gráfica de datos en preparación: " + item.title
              : item.a === "incline" ? "Plano inclinado en preparación: " + item.title
              : item.a === "sim" ? "Simulación en preparación: " + item.kind
              : "")
            .filter(Boolean)
            .join("\n")
            .slice(0, 1_500),
          lastQuestion: awaitingAnswerRef.current ?? undefined,
          blockIndex: blockIndexRef.current,
          formatSeed: formatSeedRef.current,
          imagesAvailable: !imagesExhaustedRef.current,
          visualDue: visualDueRef.current,
        }),
      });
      if (!response.ok || !response.body) {
        const payload = await response.json().catch(() => ({})) as { error?: unknown };
        failure = requestFailure(response.status);
        throw new Error(typeof payload.error === "string" ? payload.error : "No pude continuar la clase.");
      }
      if (event === "start" || event === "continue" || event === "resume") blockIndexRef.current += 1;
      let providerError = "";
      let firstAction = true;
      let firstSay = true;
      // A model sometimes emits the same mark or note twice in a row; the board
      // applies each distinct action once.
      const seen = new Set<string>();
      let delivered = 0;
      let visualDelivered = false;
      const droppedNoteIds = new Set<string>();
      timing("block:response", { event, blockIndex: blockIndexRef.current, ms: Math.round(performance.now() - requestStarted) });
      // A real question ("ask") ends the teacher's turn: whatever the model
      // wrote after it in the same block would be said over the student's
      // answer, so it is dropped (the next block reacts to the answer).
      let askedInBlock = false;
      const pointedInBlock = new Set<string>();
      const blockActions: OmegaXAction[] = [];
      /**
       * A Saber 11 question the model SPOKE (a "say", or an "ask" with the
       * options inside its text) instead of writing it: it becomes real board
       * notes (stem + "Opciones:" with A–D, one "q") and a formal ask, and
       * its key is requested now if the model did not give one. A question
       * with 2–3 options is a normal pedagogical question and is left alone.
       */
      const expandSpokenQuestion = (action: OmegaXAction): OmegaXAction[] => {
        if (action.a !== "say" && action.a !== "ask") return [action];
        const choices = parseSpokenChoices(action.text);
        if (!choices || choices.kind !== "formal") return [action];
        // The model already wrote this question as notes and only reads it aloud.
        const written = blockActions.find((item) => item.a === "write" && item.q && item.style === "list" && /(^|\n)\s*D[.):]/.test(item.text));
        if (written && written.a === "write") {
          if (action.a === "ask" && action.kind !== "icfes") return [{ ...action, kind: "icfes", q: written.q }];
          return [action];
        }
        const route: FormalRoute = action.a === "say" ? "A:spoken-as-say" : action.text.length > 220 ? "B:too-long-for-the-normal-writer" : "C:missing-notes";
        const q = "q" + Date.now().toString(36);
        recoveredQuestionsRef.current.add(q);
        const expanded = recoverSpokenQuestion(action, choices, q);
        const ask = expanded[expanded.length - 1];
        if (ask.a === "ask" && !ask.answer) startAnswerKey(q, { context: expanded.find((item) => item.a === "write" && item.id === q + "c")?.a === "write" ? choices.preamble : "", stem: choices.stem, options: choices.options });
        timing("question:formal-route", { route, q });
        console.info("[OmegaX Question] A spoken A–D question was rebuilt as board notes.", { route, q, chars: action.text.length });
        return expanded;
      };
      const known = topicIntent(topic).real.length > 0, target = objectiveOf(planned)?.name ?? "";
      let opened = false, simmed = false, received = 0;
      /** He failed it: asking the very same thing after explaining it in another way is not a repetition. */
      const again = objectiveOf(planned)?.result === "wrong";
      const parser = createOmegaXLineParser((incoming) => {
        if (generation !== generationRef.current) return;
        received += 1;
        // Out of order: it is not said, not written and not asked, whoever sent it.
        if (!gate.pass(incoming)) { timing("event:out-of-order", { kind: incoming.a, stage: classStage }); console.info("[OmegaX Path] Out of order, dropped.", { kind: incoming.a, stage: classStage }); return; }
        for (const item of expandSpokenQuestion(incoming)) handleLine(item);
      });
      const handleLine = (action: OmegaXAction) => {
        if (generation !== generationRef.current) return;
        if (askedInBlock) { timing("line:after-ask-dropped", { kind: action.a }); return; }
        // A topic with its own objectives keeps them: a heading that belongs to none ("Crisis sistémica") becomes the one that is due.
        if (known && action.a === "write" && action.style === "heading" && !action.q && (classStage === "introduction" || classStage === "explanation" || classStage === "continuation")) {
          const names = pathRef.current.objectives.map((o) => o.name), onTopic = eventOf(action), probe = onTopic ? walk({ ...pathRef.current, current: -1, objectives: pathRef.current.objectives.map((o) => ({ ...o, needs: 1, heard: 0 })) }, onTopic) : null;
          const own = probe && probe.current >= 0 && normalizeForEcho(names[probe.current]).split(" ").some((word) => word.length > 4 && normalizeForEcho(action.a === "write" ? action.text : "").includes(word.slice(0, 6)));
          if (!own) { if (opened || !target) return; timing("heading:back-to-topic", {}); action = { ...action, text: target }; }
          opened = true;
        }
        if (action.a === "image" && known) {
          const picture = pictureFor(topic, action, target || plannedTopicRef.current, usedScenesRef.current);
          if (!picture) { timing("image:off-topic-dropped", { id: action.id }); return; }
          usedScenesRef.current.add(picture.caption);
          if (picture.own) { timing("image:own-scene", { id: action.id }); action = { a: "image", id: action.id, mode: "scene", caption: picture.caption, prompt: picture.caption, scene: picture.scene }; }
        }
        if (action.a === "sim") { simmed = true; mechanismsRef.current.add(target); }
        if (action.a === "plan") timing("block:plan", { approach: action.approach, visual: action.visual, question: action.question });
        if (action.a !== "say" && action.a !== "ask") {
          const key = JSON.stringify(action);
          if (seen.has(key)) return;
          seen.add(key);
        }
        if (firstAction) { firstAction = false; timing("block:first-action", { event, kind: action.a, ms: Math.round(performance.now() - requestStarted) }); }
        if ((action.a === "say" || action.a === "ask") && firstSay) { firstSay = false; timing("block:first-say", { event, ms: Math.round(performance.now() - requestStarted) }); }
        if (action.a === "say" || action.a === "ask") {
          // The same sentence twice in one block (or right after the previous
          // one) is never spoken twice.
          const spoken = normalizeForEcho(action.text);
          // Exact repeats, and the same sentence reworded a little (most of its
          // meaningful words already said in one recent line), are dropped.
          if (!(action.a === "ask" && (action.kind === "icfes" || again)) && isRepeatedLine(recentLinesRef.current, spoken)) {
            timing("line:duplicate-dropped", { kind: action.a });
            return;
          }
          // Case B of repetition: the same idea explained again with another
          // object of the same role ("central eléctrica" → "la planta que da
          // energía" → "esta fábrica de energía") and nothing new; or a question
          // the student already answered. Never while correcting a mistake.
          const correcting = event === "student" || event === "no-answer";
          // A claim that is false for sure (interfase as a phase of mitosis…) is
          // never taught: better one missing sentence than a wrong fact.
          if (omegaXScienceError(action.text)) {
            timing("line:science-dropped", { why: omegaXScienceError(action.text) ?? "" });
            console.warn("[OmegaX Science] Dropped a line that states a known falsehood:", action.text.slice(0, 90));
            return;
          }
          // Its arithmetic is recomputed: a false equality is never said (unless it is shown as the mistake to find).
          const wrong = techniqueRef.current === "error-a-corregir" || /error|incorrect|equivoc|fals[oa]|mal\b|no es igual|trampa|¿/i.test(action.text) ? [] : checkClaims(action.text);
          if (action.a === "say" && wrong.length) {
            refutedRef.current = [...refutedRef.current, ...wrong.map((item) => item.claim + " (da " + item.expected + ")")].slice(-3);
            timing("line:arithmetic-dropped", { claim: wrong[0].claim });
            return;
          }
          if (action.a === "say" && isRedundantExplanation(plannedTeachingRef.current, action.text, correcting)) {
            timing("line:paraphrase-dropped", {});
            console.info("[OmegaX Memory] Paraphrase of an idea already explained, not said:", action.text.slice(0, 90));
            return;
          }
          if (action.a === "ask" && action.kind !== "icfes" && !again && isRepeatedQuestion(plannedTeachingRef.current, action.text)) {
            timing("line:answered-question-dropped", {});
            return;
          }
          plannedTeachingRef.current = reduceOmegaXTeaching(plannedTeachingRef.current, action);
          recentLinesRef.current = [...recentLinesRef.current, spoken].slice(-40);
        }
        // THE PLANNER IS THE AUTHORITY: the model asks, the plan decides. A sketch or generated image of something that has a
        // validated recipe becomes that recipe; reveal/variant/steps follow the strategy (lib/ai/omegax-modality enforceVisualPlan).
        // A new freehand drawing of something the board can already draw well becomes that drawing (over an existing one it is an annotation).
        if (action.a === "draw") {
          const stroke = action;
          if (planReplacedRef.current.has(stroke.id)) return;
          if (!drawnIdsRef.current.has(stroke.id) && !elementsRef.current.some((element) => element.id === stroke.id)) {
            const own = scienceKindFor(stroke.title);
            if (own && own !== "drawing" && own !== "timeline" && own !== "argument" && artKeyFor({ kind: own })) { planReplacedRef.current.add(stroke.id); timing("plan:adapted", { from: "draw", how: "draw→science:" + own }); action = { a: "science", id: stroke.id, kind: own }; } else drawnIdsRef.current.add(stroke.id);
          }
        }
        if ((action.a === "sketch" || action.a === "image") && planReplacedRef.current.has(action.id)) return;
        {
          planStateRef.current.paint = paintHistory;
          const enforced = enforceVisualPlan(currentPlanRef.current ?? planVisualStrategy({ topic: topic + " " + title }), action, planStateRef.current);
          if (enforced.adapted) {
            timing("plan:adapted", { from: action.a, how: enforced.adapted });
            if (action.a === "sketch" || action.a === "image") planReplacedRef.current.add(action.id);
            action = enforced.action;
          }
        }
        if (action.a === "science") {
          const key = artKeyFor(action);
          if (key) {
            const metas = action.variant === "compare" ? [ART_META["animal-cell"], ART_META["plant-cell"]] : [artMetaFor(key, action)];
            lastArtRef.current = { id: action.id, kind: action.kind, reveal: action.reveal, parts: [...new Set(metas.flatMap((meta) => meta.labels.map((label) => label.part)))] };
          }
        }
        if (action.a === "point") pointedInBlock.add(action.target + ":" + action.part);
        // Narration ↔ drawing: the part a sentence names lights up in the same segment, unless the tutor already pointed at it.
        if (action.a === "say" && lastArtRef.current) {
          const cue = visualCueForNarration(action.text, lastArtRef.current.id, lastArtRef.current.parts);
          if (cue && cue.a === "point" && !pointedInBlock.has(cue.target + ":" + cue.part)) { timing("plan:narration-cue", { part: cue.part }); handleLine(cue); }
        }
        // Figures pretending to be a real thing (a city, a pot, an organ made
        // of boxes and circles) never reach the board: the same moment gets a
        // generated illustration instead. Schematics (arrows, atoms, circuits,
        // division stages) stay as SVG.
        if (action.a === "sketch") {
          // Later batches of a sketch that is being painted instead are kept
          // as its SVG fallback (never thrown away).
          if (convertedSketchIdsRef.current.has(action.id)) {
            const batch = action;
            const kept = fallbackSketchesRef.current.get(batch.id);
            if (kept) fallbackSketchesRef.current.set(batch.id, { ...kept, parts: [...kept.parts.filter((part) => !batch.parts.some((next) => next.id === part.id)), ...batch.parts] });
            return;
          }
          const isNewSketch = !parsedSketchIdsRef.current.has(action.id);
          parsedSketchIdsRef.current.add(action.id);
          // Only when an illustration can really be requested (images left,
          // area known); otherwise the sketch itself is drawn.
          // Primitives cannot draw a crowd or a booklet: a real object (exam
          // material included) goes to the drawing engine instead.
          const misused = isNewSketch ? omegaXSketchMisusedFor(action.title, action.parts) : null;
          if (isNewSketch && misused === "image" && !imagesExhaustedRef.current && classSubject) {
            convertedSketchIdsRef.current.add(action.id);
            fallbackSketchesRef.current.set(action.id, action);
            timing("sketch:replaced-by-image", { id: action.id });
            const names = action.parts.map((part) => part.label).filter(Boolean).join(", ");
            action = {
              a: "image",
              id: action.id,
              caption: action.title,
              prompt: (action.title + (names ? " (" + names + ")" : "") + ". Tema: " + topic).slice(0, 400),
              mode: omegaXImageModeFor(action.title + " " + names + " " + topic),
            };
          }
        }
        if ((action.a === "point" || action.a === "connect" || action.a === "erase") && convertedSketchIdsRef.current.has(action.target)) return;
        // Images: an equivalent illustration already on the board (or on its
        // way) is not generated again; a new one starts generating NOW, while
        // the teacher is still talking (it is shown later, in order).
        if (action.a === "image") {
          if (isDuplicateImage(action)) { timing("image:duplicate-dropped", { id: action.id }); return; }
          timing("image:received", { id: action.id, sinceBlockMs: Math.round(performance.now() - requestStarted) });
          prefetchClassImage(action);
        }
        // Board dedupe across blocks: the same note under another id, the same
        // warning or tip reworded, or a question already complete on the
        // board is not written twice (see isRepeatedNote for what is allowed).
        if (action.a === "write") {
          if (omegaXScienceError(action.text)) {
            timing("line:science-dropped", { why: omegaXScienceError(action.text) ?? "" });
            return;
          }
          const wrong = action.q || action.style === "warn" || techniqueRef.current === "error-a-corregir" || /error|incorrect|equivoc|fals[oa]|✗|≠|¿/i.test(action.text) ? [] : checkClaims(stripOmegaXInk(action.text));
          if (wrong.length) {
            refutedRef.current = [...refutedRef.current, ...wrong.map((item) => item.claim + " (da " + item.expected + ")")].slice(-3);
            timing("line:arithmetic-dropped", { claim: wrong[0].claim });
            droppedNoteIds.add(action.id);
            return;
          }
          const note = { text: stripOmegaXInk(action.text), style: action.style, concept: action.c, question: Boolean(action.q), correcting: event === "student" || event === "no-answer" };
          if (isRepeatedNote(boardNotesRef.current, note)) {
            timing("note:duplicate-dropped", { style: action.style });
            droppedNoteIds.add(action.id);
            return;
          }
          boardNotesRef.current = [...boardNotesRef.current, { text: note.text, style: action.style, concept: action.c }].slice(-80);
        }
        if ((action.a === "circle" || action.a === "highlight" || action.a === "underline" || action.a === "strike" || action.a === "box") && droppedNoteIds.has(action.target)) return;
        // Any real visual counts (a schematic sketch or a diagram too): the
        // visual guarantee never asks for a redundant illustration.
        if (action.a === "map" || action.a === "sim" || action.a === "chart" || action.a === "image" || action.a === "plot" || action.a === "incline" || action.a === "sketch" || action.a === "diagram" || action.a === "table" || action.a === "science" || action.a === "draw") visualDelivered = true;
        if (action.a === "write" && action.style === "heading" && !action.q) plannedTopicRef.current = stripOmegaXInk(action.text);
        if ((action.a === "say" || action.a === "ask") && plannedTopicRef.current) { if (lineTopicRef.current.size > 120) lineTopicRef.current.clear(); lineTopicRef.current.set(action.text, plannedTopicRef.current); }
        delivered += 1;
        if (action.a === "say" || action.a === "ask") prefetchVoice(action, action.text);
        if (action.a === "ask") { askedInBlock = true; }
        lastSayRef.current = action.a === "say" ? action.text : lastSayRef.current;
        // Headings move the focus of the planned memory too (who "esta" refers to).
        if (action.a !== "say" && action.a !== "ask") plannedTeachingRef.current = reduceOmegaXTeaching(plannedTeachingRef.current, action);
        blockActions.push(action);
        blockOfRef.current.set(action, blockIndexRef.current);
        eventsRef.current.envelope(action, { type: eventTypeOf(action, (id) => elementsRef.current.some((element) => element.id === id)), conceptId: plannedTopicRef.current || conceptRef.current });
        queueRef.current.push(action);
        wake();
      };
      // What the student asks of the board (full drawing, by parts, next stage, zoom, overview, again) is applied at once and
      // deterministically on the SAME drawing; the tutor explains on top of it.
      if (event === "student" && message && lastArtRef.current && !visualDone) {
        const intent = interpretStudentVisualRequest(message);
        const art = lastArtRef.current;
        if (intent) {
          timing("student:visual-intent", { intent: intent.intent, part: intent.part ?? "" });
          if (intent.intent === "build-by-parts") planStateRef.current.lastStep.set(art.id, 0);
          for (const action of actionsForStudentIntent(intent, { id: art.id, kind: art.kind, reveal: art.reveal, step: planStateRef.current.lastStep.get(art.id) ?? 1 })) handleLine(action);
        }
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        if (chunk.includes("\"error\"")) {
          const line = chunk.split("\n").find((item) => item.includes("\"error\""));
          try {
            const parsed = JSON.parse(line ?? "{}") as { error?: unknown };
            if (typeof parsed.error === "string") providerError = parsed.error;
          } catch { providerError = "provider"; }
        }
        parser.push(chunk);
      }
      parser.end();
      // The model wrote a complete A–D question on the board (notes with a
      // "q") but never asked it formally: the class asks it, with the clock,
      // instead of moving on as if nothing had been asked (root cause A).
      if (!askedInBlock && generation === generationRef.current) {
        const written = [...blockActions].reverse().find((item) => item.a === "write" && item.q && item.style === "list" && /(^|\n)\s*D[.):]/.test(item.text));
        if (written && written.a === "write" && written.q) {
          timing("question:formal-route", { route: "A:spoken-as-say", q: written.q });
          console.info("[OmegaX Question] The written question had no formal ask; asking it with the clock.", { q: written.q });
          handleLine({ a: "ask", kind: "icfes", q: written.q, text: FORMAL_ANNOUNCEMENT });
        }
      }
      // The mechanism of the idea is shown even if the model forgot it, with the numbers the diagram really gives.
      if (known && !simmed && generation === generationRef.current && (classStage === "explanation" || classStage === "continuation") && target && !mechanismsRef.current.has(target) && blockActions.some((item) => item.a === "say")) {
        const mechanism = mechanismFor(topic, target, again);
        if (mechanism) {
          const now = contagion(mechanism.values), { r, evita } = mechanism.values;
          mechanismsRef.current.add(target);
          handleLine({ a: "sim", id: "ctg" + mechanismsRef.current.size, kind: "contagio", values: mechanism.values, goal: "" });
          handleLine({ a: "say", text: evita ? `En el diagrama, si se evita el ${evita} por ciento de los contactos, cada enfermo contagia a menos de una persona y el brote se apaga: van ${now.total} contagiados de ${now.people}.` : `Miren el diagrama: cada enfermo contagia a ${r === 2 ? "dos" : r === 3 ? "tres" : String(r)}, y cada hilo rojo une a quien contagió con quien se enfermó. Ya van ${now.total} contagiados de ${now.people}.` });
        }
      }
      // A block that had to ask and did not: it is tried once more, and then the class goes on.
      if (generation === generationRef.current && received > 0 && ["basic_check", "consolidation", "icfes_assessment"].includes(stageOf(pathRef.current)) && event === "continue" && !askedInBlock) step({ type: "no-question" });
      // A block that ends with a question TO the student in a plain "say"
      // ("¿Por qué crees que…?") is a real question: it becomes an "ask", so
      // the class waits for the answer instead of moving on as if it had one.
      if (!askedInBlock && generation === generationRef.current) {
        const last = blockActions[blockActions.length - 1];
        if (last?.a === "say" && isQuestionToStudent(last.text)) {
          const index = queueRef.current.lastIndexOf(last);
          if (index >= 0 && !mayAsk(pathRef.current, "check", last.text)) { queueRef.current.splice(index, 1); timing("event:out-of-order", { kind: "say", stage: stageOf(pathRef.current) }); } else if (index >= 0) {
            const asked: OmegaXAction = { a: "ask", text: last.text };
            const audio = audioCacheRef.current.get(last);
            if (audio) audioCacheRef.current.set(asked, audio);
            blockOfRef.current.set(asked, blockOfRef.current.get(last) ?? -1);
            queueRef.current[index] = asked;
            timing("line:question-became-ask", {});
          }
        }
      }
      // The student asked to SEE it and the reply drew nothing: the class
      // generates the illustration itself, right after the reply's first line.
      if (event === "student" && message && spokenIntent === "draw" && !visualDone && !visualDelivered && !imagesExhaustedRef.current && generation === generationRef.current) {
        const request: OmegaXAction = {
          a: "image",
          id: "req" + Date.now().toString(36),
          caption: sanitizeOmegaXCaption(topic.slice(0, 70)),
          prompt: (message + ". Tema: " + topic).slice(0, 400),
          mode: omegaXImageModeFor(message + " " + topic),
        };
        const firstSay = queueRef.current.findIndex((item) => item.a === "say");
        if (request.a === "image") prefetchClassImage(request);
        queueRef.current.splice(firstSay >= 0 ? firstSay + 1 : 0, 0, request);
        timing("block:draw-request-fallback", {});
        wake();
      }
      // Visual support, without inventing images. The class used to insert
      // its own "image" here, built from the latest heading ("Ilustración
      // realista de: <heading>") and slotted after the block's first line.
      // For an abstract heading the image model drew a grey icon card (the
      // "Silencio" card), and for a history heading a generic street that did
      // not match what was being said. Now the NEXT block is asked for one
      // visual that shows exactly what it narrates (image or diagram), so the
      // scene, caption and voice come from the same place.
      if ((event === "start" || event === "continue") && delivered > 0 && generation === generationRef.current) {
        if (visualDelivered) {
          blocksWithoutImageRef.current = 0;
          visualDueRef.current = false;
        } else {
          blocksWithoutImageRef.current += 1;
          const classHasVisual = elementsRef.current.some((element) => DRAWING_KINDS.has(element.kind) && element.image?.status !== "failed");
          // Studdy's cadence: a visual on (almost) every subtopic. A topic that
          // can be drawn (history, biology, places) gets one in the very next
          // block; an abstract one (logic, grammar) after two blocks of notes.
          visualDueRef.current = omegaXTopicNeedsIllustration(topic + " " + title) ? (!classHasVisual || blocksWithoutImageRef.current >= 1) : blocksWithoutImageRef.current >= 2;
          if (visualDueRef.current) timing("block:visual-due", { event });
        }
      } else if (visualDelivered) {
        blocksWithoutImageRef.current = 0;
        visualDueRef.current = false;
      }
      // An empty block is a failure (backoff and retry), never a silent loop
      // of empty requests.
      if (!providerError && delivered === 0 && received === 0 && generation === generationRef.current) providerError = "empty";
      // It did answer, and everything was repeated or out of order: that is not a lost connection. The next block is asked for, and
      // only after three of these in a row it counts as a failure.
      if (!providerError && delivered === 0 && received > 0 && generation === generationRef.current) { hollowRef.current += 1; timing("block:hollow", { received, times: hollowRef.current }); if (hollowRef.current >= 3) { hollowRef.current = 0; providerError = "empty"; } } else if (delivered) hollowRef.current = 0;
      // Actions already reached the board: asking again would teach the same
      // part twice (and answer the student twice). Only an empty block retries.
      if (providerError && delivered > 0) providerError = "";
      if (providerError) {
        console.warn("[OmegaX Class] The block did not arrive.", { reason: providerError, event });
        throw new Error(providerError === "quota" ? "Hay mucha gente estudiando ahora mismo. Reintentando…" : "Conectando con el profe…");
      }
      failuresRef.current = 0;
      gradedRef.current = null;
      setStuck(false);
      setError("");
    } catch (caught) {
      if (controller.signal.aborted) return;
      // Nothing that was going to be told is lost because one request failed.
      refutedRef.current = [...refuted, ...refutedRef.current];
      if (returnTo.length && !returnToRef.current.length) returnToRef.current = returnTo;
      if (redo && !redoRef.current.directive) redoRef.current.directive = redo;
      failuresRef.current += 1;
      const attempt = failuresRef.current, retryGeneration = generationRef.current;
      // "Failed to fetch" is the browser's text, not the class's.
      setError(caught instanceof Error && !(caught instanceof TypeError) ? caught.message : "Se cortó la conexión. Reintentando…");
      console.warn("[OmegaX Class] Request failed.", { kind: failure, attempt, event });
      const again = () => {
        if (stoppedRef.current || retryGeneration !== generationRef.current || streamOpenRef.current) return;
        void requestBlockRef.current(event === "student" || event === "resume" || event === "no-answer" ? event : event === "start" && !transcriptRef.current ? "start" : "continue", message, true);
      };
      lastRequestRef.current = { event, message };
      window.clearTimeout(retryTimerRef.current);
      if (failure === "signed-out" && attempt === 1) {
        // The access token may simply have expired: it is renewed once. Only if that fails is he asked to sign in.
        const renewed = await supabase.auth.refreshSession().then(({ data }) => Boolean(data.session), () => false);
        if (renewed) { retryTimerRef.current = window.setTimeout(again, 50); return; }
      }
      if (failure === "signed-out") { setStuck(true); setError("Tu sesión se cerró. Vuelve a iniciar sesión: la clase queda guardada donde vas."); return; }
      // The same request would get the same answer: it is not repeated by itself.
      if (failure === "refused") { setStuck(true); return; }
      // The class starts and continues on its own: retry with backoff, never
      // wait for the student to type just because the model hiccuped.
      if (attempt > 6) { setStuck(true); setError("Sigo sin conexión. La clase está guardada y vuelve sola en cuanto haya señal."); }
      if (!stoppedRef.current) retryTimerRef.current = window.setTimeout(again, retryDelayMs(attempt));
    } finally {
      if (requestRef.current === controller) {
        requestRef.current = null;
        streamOpenRef.current = false;
        wake();
      }
    }
  }, [boardSummary, classSubject, isDuplicateImage, lessonId, subject, prefetchClassImage, prefetchVoice, react, startAnswerKey, step, syncQuestionBoard, title, topic, wake]);
  useEffect(() => { requestBlockRef.current = requestBlock; }, [requestBlock]);
  /** Asks again right now for what could not arrive (the button, or the browser saying the network is back). */
  const tryAgain = useCallback(() => {
    const last = lastRequestRef.current;
    if (!last || !failuresRef.current || streamOpenRef.current || stoppedRef.current) return;
    window.clearTimeout(retryTimerRef.current);
    failuresRef.current = 0;
    setStuck(false); setError("");
    void requestBlockRef.current(last.event, last.message, true);
  }, []);
  useEffect(() => { window.addEventListener("online", tryAgain); return () => { window.removeEventListener("online", tryAgain); window.clearTimeout(retryTimerRef.current); }; }, [tryAgain]);

  const clearAnswerTimer = useCallback(() => {
    if (answerTimerRef.current !== null) {
      // The same id space serves the short timeout and the Saber 11 clock.
      window.clearTimeout(answerTimerRef.current);
      window.clearInterval(answerTimerRef.current);
    }
    answerTimerRef.current = null;
    // A stopped phase timer can no longer fire its timeout or paint a clock:
    // answering during the reading phase never leaves a stale countdown.
    questionTimerRef.current?.stop();
    questionTimerRef.current = null;
    setClock(null);
  }, []);

  /**
   * The student spoke or typed: the teacher stops at once, then takes ~3 s to
   * take in the WHOLE message (more typing or speech extends it) before replying.
   */
  const pendingMessageRef = useRef("");
  const replyTimerRef = useRef<number | null>(null);
  /**
   * Lines and notes enter the dedupe memory when they are PARSED, before they
   * are said or written. When the student interrupts, the queue is dropped:
   * those lines were never heard, so they leave the memory too — otherwise
   * the reply could not say them and the explanation would come out with holes.
   */
  const forgetUnsaid = useCallback(() => {
    const unsaid = new Set(queueRef.current.filter((item) => item.a === "say" || item.a === "ask").map((item) => normalizeForEcho((item as { text: string }).text)));
    const unwritten = new Set(queueRef.current.filter((item) => item.a === "write").map((item) => (item as { text: string }).text));
    if (unsaid.size) recentLinesRef.current = recentLinesRef.current.filter((line) => !unsaid.has(line));
    if (unwritten.size) boardNotesRef.current = boardNotesRef.current.filter((note) => !unwritten.has(note.text));
  }, []);
  /** Keeps what was left when the voice stopped (the sentence that was cut goes first), once per interruption. */
  const park = useCallback((left: OmegaXAction[], speaking: boolean) => {
    if (parkedRef.current) return;
    // Only what was NOT heard, from the clause where the voice stopped: the student does not hear again what he already heard.
    const rest = speaking && cutRef.current ? restOfLine(cutRef.current.full, cutRef.current.chars) : "";
    cutRef.current = null;
    const cut: OmegaXAction[] = rest ? [{ a: "say", text: rest }] : [];
    if (cut.length || left.length) parkedRef.current = [...cut, ...left];
  }, []);
  /** Lights up (or brings close) a part of a drawing that is already on the board; the camera goes to it. */
  const pointAt = useCallback((action: { target: string; part: string; zoom?: boolean }) => {
    // Pointing means "look here": if the drawing is on another page, the camera goes back to it before the part lights up.
    {
      const target = elementsRef.current.find((element) => element.id === action.target);
      const home = target ? stacksRef.current.find((stack) => stack.id === target.stack) : undefined;
      if (home) followStack(home);
    }
    updateElement(action.target, (element) => {
      // A part of a scientific diagram: it pulses in the attention
      // colour and the rest dims; on the overview, a stage name zooms in.
      if (element.science) {
        const overview = element.science.request.kind === "mitosis-overview";
        // An illustrated piece: "vista-general" goes back to the whole picture; "zoom" brings the pointed structure close.
        if (element.science.request.art) {
          // "Show me again how it is formed": the same drawing is built again, from the layer of the part he named.
          if (action.part === "otra-vez" || action.part.startsWith("otra-vez:")) {
            const key = artKeyFor(element.science.request), part = action.part.slice("otra-vez:".length);
            return { ...element, science: { ...element.science, pointed: undefined, zoom: undefined, replay: { from: key && part ? artLayerOf(key, part, element.science.request) : 0, at: Date.now() } } };
          }
          if (action.part === "vista-general") return { ...element, science: { ...element.science, pointed: undefined, zoom: undefined } };
          return { ...element, science: { ...element.science, pointed: action.part, zoom: action.zoom ? action.part : undefined } };
        }
        if (action.part === "vista-general") return { ...element, science: { ...element.science, pointed: undefined, zoom: undefined } };
        return { ...element, science: { ...element.science, pointed: action.part, zoom: (overview && /^(interfase|profase|metafase|anafase|telofase|citocinesis)$/.test(action.part)) || action.zoom ? action.part : undefined } };
      }
      if (element.sketch?.parts.some((part) => part.id === action.part)) return { ...element, sketch: { ...element.sketch, pointed: action.part } };
      // Hybrid image: point at a labelled part of the painting.
      if (element.image?.anchors?.some((label) => label.id === action.part)) return { ...element, image: { ...element.image, pointed: action.part } };
      // A row of a table ("row2").
      if (element.table && /^row\d+$/.test(action.part)) {
        const row = Number(action.part.slice(3));
        return row < element.table.rows.length ? { ...element, table: { ...element.table, highlight: row } } : element;
      }
      return element;
    });
  }, [followStack, updateElement]);
  /** The student opens or closes the switch of the circuit with his finger: current, light and the title follow the real state. */
  const touchDrawing = useCallback((id: string, part: string) => {
    if (!part.split(" ").includes("interruptor")) return;
    updateElement(id, (element) => element.science?.request.kind === "circuit" ? { ...element, science: { ...element.science, pointed: undefined, zoom: undefined, request: { ...element.science.request, items: element.science.request.items?.includes("abierto") ? undefined : ["abierto"] } } } : element);
    timing("student:switch", { id });
  }, [updateElement]);
  /** The drawings on the board and their parts, for what the student says about them. */
  const boardVisuals = useCallback((): BoardVisual[] => elementsRef.current.filter((element) => !element.archived).flatMap((element): BoardVisual[] => {
    if (element.science && element.science.request.kind !== "timeline") {
      const request = element.science.request;
      const key = artKeyFor(request);
      const parts = request.art && key
        ? (request.variant === "compare" ? [ART_META["animal-cell"], ART_META["plant-cell"]] : [artMetaFor(key, request)]).flatMap((meta) => meta.labels.map((label) => ({ id: label.part, label: label.text })))
        : buildScienceScene(request, { width: geometryRef.current.columnWidth }).labels.map((label) => ({ id: label.part, label: label.text }));
      return [{ id: element.id, title: request.title ?? request.kind, zoomable: true, builds: Boolean(request.art && key), parts }];
    }
    if (element.sketch) return [{ id: element.id, title: element.sketch.title, zoomable: false, parts: element.sketch.parts.flatMap((part) => part.label ? [{ id: part.id, label: part.label }] : []) }];
    if (element.image?.anchors?.length) return [{ id: element.id, title: element.image.caption, zoomable: false, parts: element.image.anchors.map((label) => ({ id: label.id, label: label.text })) }];
    if (element.table) return [{ id: element.id, title: element.table.title, zoomable: false, parts: element.table.rows.map((row, index) => ({ id: "row" + index, label: row[0] })) }];
    return [];
  }), []);

  const interrupt = useCallback((message: string, quietMs = REPLY_AFTER_QUIET_MS) => {
    const clean = message.trim().slice(0, 600);
    if (!clean) return;
    const left = queueRef.current, speaking = speechEndRef.current !== null;
    if (speaking) react({ kind: "interrupted" });
    generationRef.current += 1; eventsRef.current.interrupt(); window.clearTimeout(retryTimerRef.current);
    requestRef.current?.abort();
    forgetUnsaid();
    queueRef.current = [];
    clearAnswerTimer();
    stopSpeech();
    cancelUnshownImages();
    park(left, speaking);
    pendingMessageRef.current = (pendingMessageRef.current ? pendingMessageRef.current + " " : "") + clean;
    setStatus("Te escuché: «" + pendingMessageRef.current.slice(-80) + "»");
    if (pausedRef.current) { pausedRef.current = false; setPaused(false); }
    lastTypedAtRef.current = Date.now();
    const reply = () => {
      // Still typing or talking: keep listening.
      if (Date.now() - lastTypedAtRef.current < quietMs) {
        replyTimerRef.current = window.setTimeout(reply, 400);
        return;
      }
      replyTimerRef.current = null;
      studentHoldRef.current = false;
      const full = pendingMessageRef.current.slice(0, 600);
      pendingMessageRef.current = "";
      appendChat("student", full);
      transcriptRef.current = (transcriptRef.current + "\nEstudiante: " + full).slice(-6_000);
      const intent = simReportRef.current ? null : classifyOmegaXStudentIntent(full, { options: Boolean(formalQuestionRef.current), waiting: Boolean(questionLedgerRef.current.pending()) });
      const order = simReportRef.current ? null : resolveVoiceCommand(full);
      // The old name, said as a greeting: an eyebrow, one line, and the class goes on from the very sentence it was in.
      if (/^(?:hola|oye|hey|ey|buenas|epa)?[\s,]*orb[iy][\s!¡.?¿]*$/i.test(full) && !awaitingAnswerRef.current) {
        react({ kind: "student", intent: "call", text: full }); const again = nameSlipsRef.current > 0; nameSlipsRef.current += 1;
        queueRef.current = [{ a: "say" as const, text: again ? "Orby otra vez… Bueno, te lo acepto como apodo. Sigamos." : `¿Orby? ¡Ese era mi nombre anterior! Esto ahora es OmegaX, y yo soy ${TUTORS[tutorRef.current].name}. No me cambies la identidad a mitad de clase.` }, ...(parkedRef.current ?? []).map((item) => ({ ...item }))];
        parkedRef.current = null; holdRef.current = ""; setStatus(""); wake(); return;
      }
      if (order === "listen") {
        holdRef.current = "wait"; react({ kind: "listening" });
        setStatus("Dime, te escucho.");
        return;
      }
      if (order) {
        if (order !== "repeat") changeRateRef.current(voiceRateRef.current + (order === "slower" ? -0.2 : 0.2));
        // The sentence that was cut (or the last one, or the open question) again, then everything that was ready. The actions
        // are copied so their audio is made at the new pace.
        const left = parkedRef.current ?? [];
        const again = awaitingAnswerRef.current ?? heardRef.current.full;
        const starts = left[0]?.a === "say" && again.endsWith(left[0].text);
        queueRef.current = [...(again ? [{ a: "say" as const, text: again }] : []), ...(starts && again ? left.slice(1) : left)].map((item) => ({ ...item }));
        parkedRef.current = null;
        holdRef.current = "";
        setStatus(order === "slower" ? "Voy más despacio." : order === "faster" ? "Voy más rápido." : "");
        timing("student:voice-order", { order, rate: voiceRateRef.current });
        wake();
        return;
      }
      // "Espera": silence is the right answer, and it costs nothing. The class waits as long as he needs.
      if (intent === "interrupt" && full.split(/\s+/).length <= 3) {
        holdRef.current = "wait"; react({ kind: "listening" });
        setStatus("Te espero. Cuando quieras, di o escribe «continúa».");
        timing("student:wait", {});
        return;
      }
      // "Continúa": the sentence that was cut and everything that was ready, without asking the model again.
      if (intent === "confirm" && !awaitingAnswerRef.current && parkedRef.current?.length) {
        eventsRef.current.adopt(parkedRef.current);
        queueRef.current = parkedRef.current;
        parkedRef.current = null;
        holdRef.current = "";
        setStatus("");
        timing("class:continues-exactly", { actions: queueRef.current.length });
        wake();
        return;
      }
      holdRef.current = "";
      lookingAtRef.current = simReportRef.current ? elementsRef.current.find((element) => element.sim?.touched)?.stack ?? "" : "";
      // Something he asks of a drawing that is already there happens now; the tutor explains it when his words arrive.
      const pointed = [...elementsRef.current].reverse().find((element) => element.science?.pointed || element.sketch?.pointed || element.image?.pointed);
      const command = simReportRef.current ? null : resolveVisualCommand(full, boardVisuals(), pointed ? { target: pointed.id, part: (pointed.science?.pointed ?? pointed.sketch?.pointed ?? pointed.image?.pointed)! } : undefined);
      if (command) { visualDoneRef.current = command; lookingAtRef.current = elementsRef.current.find((element) => element.id === command.target)?.stack ?? ""; pointAt(command); timing("student:visual-command", { part: command.part, zoom: command.zoom }); }
      awaitingAnswerRef.current = null;
      void requestBlock(questionLedgerRef.current.pending() && givesUp(full) ? "no-answer" : "student", full);
      wake();
    };
    if (replyTimerRef.current !== null) window.clearTimeout(replyTimerRef.current);
    replyTimerRef.current = window.setTimeout(reply, quietMs);
    wake();
  }, [appendChat, boardVisuals, cancelUnshownImages, clearAnswerTimer, forgetUnsaid, park, pointAt, react, requestBlock, stopSpeech, wake]);

  /**
   * The student started talking (live, before the recognizer finalizes the
   * phrase): the teacher stops right away and the queued lines are dropped, so
   * she does not keep explaining over the student. The words are committed a
   * moment later by interrupt().
   */
  const holdForStudent = useCallback(() => {
    if (studentHoldRef.current) return;
    const left = queueRef.current, speaking = speechEndRef.current !== null;
    studentHoldRef.current = true;
    copyReadyAtRef.current = 0;
    generationRef.current += 1; eventsRef.current.interrupt(); window.clearTimeout(retryTimerRef.current);
    requestRef.current?.abort();
    forgetUnsaid();
    queueRef.current = [];
    clearAnswerTimer();
    stopSpeech();
    park(left, speaking);
    setStatus("Te escucho…");
    react({ kind: "listening" });
    timing("student:speaking", {});
    cancelUnshownImages();
    wake();
  }, [cancelUnshownImages, clearAnswerTimer, forgetUnsaid, park, react, stopSpeech, wake]);

  /** Another teacher takes the class where it is: same board, same memory, same sentence. */
  const changeTutor = useCallback((id: TutorId) => {
    setChoosing(false); const from = tutorRef.current; if (id === from && savedVoice(id) === OmegaXLiveVoice.voice && !myVoiceChanged()) return; const same = id === from;
    // A copy is a new object (its old audio is forgotten) that still belongs to its block.
    const again = <T extends OmegaXAction>(item: T, block = blockOfRef.current.get(item) ?? -1): T => { const copy = { ...item }; blockOfRef.current.set(copy, block); return copy; };
    /** The lines that were ready had the other voice: they are asked for again. */
    const revoice = () => { for (const item of queueRef.current) if (item.a === "say" || item.a === "ask") prefetchVoice(item, item.text); };
    tutorRef.current = id; OmegaXLiveVoice.tutor = id; OmegaXLiveVoice.voice = savedVoice(id); setTutor(id); keepTutor(id); if (!same) handoverRef.current = handoverNote(from, id); timing("tutor:changed", { from, to: id });
    // The sessions kept in reserve and the audio already made have the other voice.
    for (const entry of livePoolRef.current.splice(0)) { liveAllRef.current.delete(entry.pending); void entry.pending.then((voice) => voice?.close()); }
    feelingRef.current = { value: { emotion: "feliz", level: 0.8 }, at: Date.now() }; setFeeling({ emotion: "feliz", level: 0.8 });
    if (awaitingAnswerRef.current || holdRef.current || pausedRef.current) { queueRef.current = queueRef.current.map((item) => again(item)); revoice(); return; }
    // What the board was about to do when the class changed hands is not lost: the same id again develops in place.
    const doing = inFlightRef.current, left = queueRef.current, cut = speechEndRef.current ? speakingTextRef.current : "";
    generationRef.current += 1; eventsRef.current.interrupt(); window.clearTimeout(retryTimerRef.current); requestRef.current?.abort(); streamOpenRef.current = false; stopSpeech();
    const rest = cut && cutRef.current ? restOfLine(cutRef.current.full, cutRef.current.chars) : cut; cutRef.current = null;
    queueRef.current = [{ a: "say" as const, text: same ? "Listo, ahora sueno así. Sigamos." : id === "simon" ? `¡Listo! Soy ${TUTORS[id].name} y sigo yo. Íbamos justo aquí.` : `Hola, soy ${TUTORS[id].name} y sigo contigo. Estábamos aquí.` }, ...(rest ? [again({ a: "say" as const, text: rest }, sayingBlockRef.current)] : []), ...(doing && doing.a !== "say" && doing.a !== "ask" ? [again(doing)] : []), ...left.map((item) => again(item))]; revoice(); wake();
  }, [prefetchVoice, stopSpeech, wake]);

  // ── The class is kept: what was seen, what is known and the last sentence heard ──
  const cloudRef = useRef({ state: cloudReady(), at: 0 });
  /** One failure does not switch the account copy off for the whole class: only a reason that will not change does. */
  const noteCloud = useCallback(async (response: Response | null) => {
    const payload = response && !response.ok ? await response.clone().json().catch(() => ({})) as { error?: unknown } : {};
    const before = cloudRef.current.state;
    cloudRef.current.state = cloudAfter(before, { status: response?.status ?? 0, error: typeof payload.error === "string" ? payload.error : undefined }, Date.now());
    const { off, failures } = cloudRef.current.state;
    if (off !== before.off || failures !== before.failures) timing("class:cloud", { off: off || "no", failures });
  }, []);
  const buildCheckpoint = useCallback((): Checkpoint<BoardElement, BoardStack> => {
    const geometry = placedForRef.current ?? geometryRef.current;
    const formal = formalQuestionRef.current;
    return {
      v: CHECKPOINT_VERSION, lesson: lessonBase(lessonId), owner: ownerRef.current, savedAt: Date.now(), topic, title, subject,
      geometry: { zones: geometry.zones, columnWidth: geometry.columnWidth, boardHeight: geometry.boardHeight },
      elements: elementsRef.current.map((element) => {
        // The name of the part he was looking at travels with the piece, so the next class can say it.
        const part = element.science?.pointed ?? element.sketch?.pointed ?? element.image?.pointed;
        const label = part ? boardVisuals().find((item) => item.id === element.id)?.parts.find((item) => item.id === part)?.label : undefined;
        return { ...storableElement(element), pointedLabel: label };
      }), stacks: stacksRef.current, currentStack: currentStackRef.current, belowDrawing: belowDrawingRef.current,
      concept: conceptRef.current, taught: taughtRef.current, transcript: transcriptRef.current, blockIndex: blockIndexRef.current,
      heard: heardRef.current,
      unsaid: [...(parkedRef.current ?? []), ...queueRef.current].flatMap((item) => item.a === "say" ? [item.text] : []).slice(0, 6),
      pendingQuestion: awaitingAnswerRef.current ? (formal ? [formal.context, formal.stem, ...Object.entries(formal.options).map(([letter, text]) => letter + ". " + text)].join(" ") : awaitingAnswerRef.current).slice(0, 900) : "",
      brain: {
        session: sessionRef.current, teaching: teachingRef.current, pedagogy: pedagogyRef.current, director: directorRef.current, alternatives: alternativesRef.current,
        planSteps: [...planStateRef.current.lastStep], boardNotes: boardNotesRef.current, recentLines: recentLinesRef.current, questions: questionLedgerRef.current.history(),
        circled: [...circledConceptsRef.current], art: lastArtRef.current, images: [...imageRequestsRef.current], blocksWithoutImage: blocksWithoutImageRef.current, heardOf: heardOfRef.current, nameSlips: nameSlipsRef.current, voiceRate: voiceRateRef.current, returnTo: returnToRef.current, column: viewColumnRef.current, events: eventsRef.current.snapshot(), path: pathRef.current, lives: livesRef.current.snapshot(), exam: onBoardQuestionRef.current, scenes: [...usedScenesRef.current], mechanisms: [...mechanismsRef.current],
      },
      chat: chatLogRef.current.slice(-60).map(({ who, text }) => ({ who, text })),
    };
  }, [boardVisuals, lessonId, subject, title, topic]);

  const saveNow = useCallback((leaving = false) => {
    // Nothing to keep yet, nobody to keep it for, or the student has not decided about the class he already had.
    if (!ownerRef.current || holdRef.current === "resume") return;
    const checkpoint = buildCheckpoint();
    if (!worthResuming(checkpoint as unknown as Checkpoint)) return;
    let kept = false;
    try { kept = saveLocal(window.localStorage, checkpoint as unknown as Checkpoint); } catch { /* storage blocked */ }
    if (kept) setKeepsClass(true);
    if (!cloudMay(cloudRef.current.state, Date.now()) || ownerRef.current === "local" || (!leaving && Date.now() - cloudRef.current.at < 25_000)) return;
    cloudRef.current.at = Date.now();
    const send = (kind: "class" | "mastery", key: string, data: unknown) => {
      const body = JSON.stringify({ kind, key, seq: checkpoint.savedAt, data });
      if (body.length > MAX_BYTES) return;
      // A page that is closing may only send 64 KB; the browser copy already has everything.
      void fetch("/api/orby/class-state", { method: "PUT", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body, keepalive: leaving && body.length < 60_000 })
        .then(async (response) => { await noteCloud(response); if (response.ok && kind === "class") setKeepsClass(true); }).catch(() => noteCloud(null));
    };
    const fits = fitCheckpoint(checkpoint as unknown as Checkpoint, MAX_BYTES - 400);
    if (fits) send("class", checkpoint.lesson, fits);
    if (masteryRef.current && Object.keys(masteryRef.current).length) send("mastery", "book", masteryRef.current);
  }, [buildCheckpoint, noteCloud]);

  useEffect(() => {
    let timer = 0;
    saveSoonRef.current = () => { if (!timer) timer = window.setTimeout(() => { timer = 0; saveNow(); }, 900); };
    const leave = () => { if (document.visibilityState === "hidden") saveNow(true); };
    const close = () => saveNow(true);
    document.addEventListener("visibilitychange", leave);
    window.addEventListener("pagehide", close);
    return () => { window.clearTimeout(timer); document.removeEventListener("visibilitychange", leave); window.removeEventListener("pagehide", close); };
  }, [saveNow]);
  useEffect(() => { saveSoonRef.current(); }, [elements]);

  /**
   * Places every piece again, in the same order and with the same organizer, for the screen there is now: a phone that turns,
   * a window that shrinks, or a class resumed on another device. One synchronous step, so no action of the class falls in between.
   */
  const placeAgain = useCallback((pieces: BoardElement[]) => {
    lookingAtRef.current = "";
    const head = pieces.find((element) => element.kind === "title") ?? elementsRef.current[0];
    dispatchBoard({ op: "RESET", owner: boardOwnerRef.current, opId: "place:" + Date.now() });
    dispatchBoard({ op: "ADD", opId: "add:title:" + Date.now(), element: { id: "title", type: "title", content: title, zone: 0, y: 0, width: 1, height: 0, region: "header", concept: "clase" } });
    const reserved = Math.ceil(boardRef.current?.querySelector<HTMLElement>('[data-omx-el="title"]')?.offsetHeight ?? TITLE_STACK.reserved ?? 64);
    stacksRef.current = [{ ...TITLE_STACK, reserved }];
    setStacks(stacksRef.current);
    placedForRef.current = null;
    currentStackRef.current = TITLE_STACK.id;
    belowDrawingRef.current = "";
    freshColumnRef.current = false;
    const first = { ...head, stack: TITLE_STACK.id };
    // What left the board stays in the data, never painted.
    const gone = pieces.filter((element) => element.archived).map((element) => ({ ...element, stack: TITLE_STACK.id }));
    elementsRef.current = [first, ...gone];
    setElements(elementsRef.current);
    const groups = new Map<string, string>();
    const visible = pieces.filter((element) => element.kind !== "title" && !element.archived);
    for (const element of visible) {
      let stack: string | undefined;
      if (element.group) {
        stack = groups.get(element.group);
        if (!stack) {
          const geometry = geometryRef.current, parts = visible.filter((item) => item.group === element.group);
          const sum = (width: number) => parts.reduce((total, part) => total + measureNote(part.text ?? "", part.style, width) + geometry.gap, 0);
          const height = sum(geometry.columnWidth);
          wideOnlyRef.current = geometry.zones >= 2 && height > geometry.boardHeight;
          stack = openStack({ height, wideHeight: geometry.zones >= 2 ? sum(geometry.columnWidth * 2 + geometry.columnGap) : undefined, preferWide: height > geometry.boardHeight * 0.55, question: element.group }).id;
          groups.set(element.group, stack);
        }
      }
      const placed = addElement({ ...element, stack });
      if (placed) elementsRef.current = [...elementsRef.current, { ...element, stack: placed }];
    }
    // What he was being asked is what he must see after turning the screen.
    goHome();
    timing("board:placed-again", { pieces: visible.length, zones: geometryRef.current.zones });
  }, [addElement, dispatchBoard, goHome, measureNote, openStack, title]);
  // The number of columns changed under a class that already has pieces: they are placed for the new screen.
  useEffect(() => {
    const placed = placedForRef.current;
    if (!placed || holdRef.current === "resume" || (placed.zones === zoneCount && Math.abs(placed.columnWidth - columnWidth) < 90
      // Same columns, another height: a tablet or a phone that turned. (The keyboard of a phone changes the height alone: nothing moves.)
      && (placed.columnWidth === columnWidth || Math.abs(placed.boardHeight - usableHeight) < usableHeight * 0.4))) return;
    const timer = window.setTimeout(() => {
      const records = questionLedgerRef.current.history(), question = questionStackRef.current;
      const parts = elementsRef.current.filter((element) => element.stack === question).map((element) => element.id);
      placeAgain(elementsRef.current);
      questionLedgerRef.current.restore(records, true);
      if (question) questionStackRef.current = elementsRef.current.find((element) => parts.includes(element.id))?.stack ?? "";
    }, 350);
    return () => window.clearTimeout(timer);
  }, [zoneCount, columnWidth, usableHeight, placeAgain]);

  /** Puts the class back as it was. On another screen size the pieces are placed again, in the same order, by the same organizer. */
  const restoreClass = useCallback((from: Checkpoint<BoardElement, BoardStack>) => {
    const brain = from.brain as { session: OmegaXSessionState; teaching: ReturnType<typeof createOmegaXTeachingMemory>; pedagogy: ReturnType<typeof createPedagogy>; director?: DirectorMemory; alternatives: AlternativesRegistry; planSteps?: Array<[string, number]>; boardNotes?: typeof boardNotesRef.current; recentLines?: string[]; questions?: OmegaXQuestionRecord[]; circled?: string[]; art?: typeof lastArtRef.current; images?: Array<[string, ImageRequest]>; blocksWithoutImage?: number; heardOf?: Record<string, number>; nameSlips?: number; voiceRate?: number; returnTo?: string[]; column?: number };
    sessionRef.current = brain.session;
    teachingRef.current = brain.teaching;
    plannedTeachingRef.current = brain.teaching;
    pedagogyRef.current = brain.pedagogy;
    directorRef.current = brain.director ?? createDirector();
    alternativesRef.current = brain.alternatives;
    planStateRef.current.lastStep = new Map(brain.planSteps ?? []);
    boardNotesRef.current = brain.boardNotes ?? [];
    recentLinesRef.current = brain.recentLines ?? [];
    circledConceptsRef.current = new Set(brain.circled ?? []);
    lastArtRef.current = brain.art ?? null;
    imageRequestsRef.current = new Map(brain.images ?? []);
    blocksWithoutImageRef.current = brain.blocksWithoutImage ?? 0;
    returnToRef.current = [];
    {
      const kept = from.brain as { path?: unknown; lives?: unknown; exam?: typeof onBoardQuestionRef.current; scenes?: string[]; mechanisms?: string[] };
      pathRef.current = readClassPath(kept.path) ?? pathRef.current;
      livesRef.current.restore(kept.lives);
      onBoardQuestionRef.current = kept.exam ?? null;
      usedScenesRef.current = new Set(kept.scenes ?? []); mechanismsRef.current = new Set(kept.mechanisms ?? []);
    }
    eventsRef.current.restore((from.brain as { events?: Parameters<ReturnType<typeof createClassEventLog>["restore"]>[0] }).events);
    heardOfRef.current = brain.heardOf ?? {};
    nameSlipsRef.current = brain.nameSlips ?? 0;
    if (brain.voiceRate) changeRateRef.current(brain.voiceRate);
    conceptRef.current = from.concept;
    plannedTopicRef.current = from.concept;
    taughtRef.current = from.taught;
    transcriptRef.current = from.transcript;
    blockIndexRef.current = from.blockIndex;
    heardRef.current = from.heard;
    for (const element of from.elements) if (element.sketch) { sketchIdsRef.current.add(element.id); parsedSketchIdsRef.current.add(element.id); }
    for (const entry of from.chat) appendChat(entry.who, entry.text);
    if (sameGeometry(from.geometry, geometryRef.current)) {
      stacksRef.current = from.stacks;
      placedForRef.current = from.geometry;
      setStacks(from.stacks);
      currentStackRef.current = from.currentStack;
      belowDrawingRef.current = from.belowDrawing;
      elementsRef.current = from.elements;
      setElements(from.elements);
      for (const element of from.elements) {
        const stack = from.stacks.find((item) => item.id === element.stack);
        if (element.kind !== "title") dispatchBoard({ op: "ADD", opId: "restore:" + element.id, element: { id: element.id, type: (element.kind === "write" ? (element.group || element.style === "question" ? "question" : "write") : ["incline", "map", "chart", "sim"].includes(element.kind) ? "plot" : element.kind) as never, content: element.text ?? element.id, zone: stack?.zone ?? 0, y: stack?.y ?? 0, width: stack?.span === 2 ? 2 : 1, height: stack?.reserved ?? 0, region: regionOf({ kind: element.kind, style: element.style, group: element.group }, stack ? stack.zone + stack.span <= newestFrom(from.stacks, from.geometry.zones) : false), concept: from.concept || "clase" } });
      }
    } else {
      placeAgain(from.elements);
    }
    // A question that was waiting is still waiting: it stays on the board and it is not asked again.
    questionLedgerRef.current.restore(brain.questions ?? [], true);
    syncQuestionBoard([]);
    if (onBoardQuestionRef.current) questionStackRef.current = from.elements.find((element) => element.id === onBoardQuestionRef.current?.notes[0]?.id)?.stack ?? "";
    // He comes back to what he was looking at: the page that was on his screen (or, on another screen, the drawing that was
    // pointed), not to the last thing written.
    const same = sameGeometry(from.geometry, geometryRef.current);
    const looked = [...elementsRef.current].reverse().find((element) => !element.archived && (element.science?.pointed || element.sketch?.pointed || element.image?.pointed));
    const home = (same ? stacksRef.current.find((stack) => stack.zone >= (brain.column ?? 0)) : undefined) ?? stacksRef.current.find((stack) => stack.id === looked?.stack) ?? stacksRef.current[stacksRef.current.length - 1];
    goHome(home);
  }, [appendChat, dispatchBoard, goHome, placeAgain, syncQuestionBoard]);

  /** Opens the class: the one he left, when there is one, and only if he wants it. */
  const openClass = async (alive: () => boolean) => {
    holdRef.current = "resume";
    const within = <T,>(work: Promise<T>, ms: number, otherwise: T) => Promise.race([work.catch(() => otherwise), wait(ms).then(() => otherwise)]);
    // Without knowing whose class it is nothing is read or kept: two students may share this computer.
    const owner = await within(supabase.auth.getSession().then(({ data }) => data.session?.user.id ?? "local"), 1_500, "");
    if (!alive()) return;
    ownerRef.current = owner;
    const lesson = lessonBase(lessonId), now = Date.now();
    let found: Checkpoint | null = null;
    if (owner) {
      try { found = loadLocal(window.localStorage, owner, lesson, now); } catch { /* storage blocked */ }
      masteryRef.current = loadMastery(owner);
      if (owner === "local") cloudRef.current.state = cloudOff("local");
      else {
        const ask = async (kind: string, key: string): Promise<{ data?: unknown } | null> => {
          const response = await fetch("/api/orby/class-state?kind=" + kind + "&key=" + encodeURIComponent(key), { credentials: "same-origin" });
          await noteCloud(response);
          if (!response.ok) return null;
          return ((await response.json()) as { item?: { data?: unknown } | null }).item ?? null;
        };
        void ask("mastery", "book").then((item) => {
          if (!item?.data || !alive() || typeof item.data !== "object") return;
          masteryRef.current = mergeMastery(masteryRef.current ?? {}, item.data as MasteryBook);
          saveMastery(masteryRef.current, owner);
        }).catch(() => undefined);
        const remote = await within(ask("class", lesson), 900, null);
        if (!alive()) return;
        const other = readCheckpoint(remote?.data, now);
        if (other && other.owner === owner && other.lesson === lesson) found = newest(found, other);
      }
    }
    if (found && worthResuming(found)) {
      timing("class:resume-offered", { blocks: found.blockIndex });
      setSaved(found as unknown as Checkpoint<BoardElement, BoardStack>);
      return;
    }
    holdRef.current = "";
    void requestBlock("start");
  };
  function continueClass() {
    if (!saved) return;
    unlockOmegaXAudio();
    const from = saved;
    setSaved(null);
    try {
      restoreClass(from);
    } catch (problem) {
      // A copy that cannot be put back never blocks the student: the class starts again.
      console.warn("[OmegaX Class] The saved class could not be restored.", problem);
      holdRef.current = "";
      restartClass();
      return;
    }
    holdRef.current = "";
    timing("class:resumed", { elements: from.elements.length, sameScreen: sameGeometry(from.geometry, geometryRef.current) });
    void requestBlock("resume", resumeMessage(from as unknown as Checkpoint, Date.now()));
    wake();
  }
  function forgetClass() {
    try { dropLocal(window.localStorage, ownerRef.current, lessonBase(lessonId)); } catch { /* nothing kept */ }
    if (!cloudRef.current.state.off && ownerRef.current) void fetch("/api/orby/class-state?key=" + encodeURIComponent(lessonBase(lessonId)), { method: "DELETE", credentials: "same-origin" }).catch(() => undefined);
  }
  function startOver() {
    unlockOmegaXAudio();
    setSaved(null);
    forgetClass();
    holdRef.current = "";
    void requestBlock("start");
    wake();
  }

  /** The student moved a variable: the board keeps it and the tutor will see where he left it. */
  const moveSimulation = useCallback((id: string, values: SimValues) => {
    lastTypedAtRef.current = Date.now();
    updateElement(id, (element) => element.sim ? { ...element, sim: { ...element.sim, touched: true, action: { ...element.sim.action, values: cleanValues(element.sim.action.kind, values) } } } : element);
  }, [updateElement]);
  const reportSimulation = useCallback((id: string) => {
    const sim = elementsRef.current.find((element) => element.id === id)?.sim;
    if (!sim) return;
    simReportRef.current = "EL ESTUDIANTE EXPERIMENTÓ CON LA SIMULACIÓN: " + describeSim(sim.action, true) + ". Empezó en " + SIMULATIONS[sim.action.kind].params.map((p) => p.label + "=" + (p.options ? p.options[sim.from[p.key]] : sim.from[p.key])).join(", ") + ". Parte de ESOS valores: pídele que explique qué cambió y por qué (o completa su idea si ya la dijo); no le recites el resultado que ya está viendo.";
    interrupt("Ya moví la simulación. Mira cómo la dejé.", 0);
  }, [interrupt]);

  // ── Sequencer: executes actions in order, speech and drawing together ──
  useEffect(() => {
    stoppedRef.current = false;
    startedAtRef.current = Date.now();
    classT0 = performance.now();
    timing("class:mount", {});
    unlockOmegaXAudio();
    // Dev StrictMode mounts effects twice: only the newest run loop may act.
    const runId = ++runIdRef.current;
    const alive = () => !stoppedRef.current && runIdRef.current === runId;
    void openClass(alive);
    lastSpeechRef.current = Promise.resolve();
    speechIdleRef.current = true;
    // Warm the first voice session while the title is being written.
    {
      const first = OmegaXLiveVoice.connect();
      liveAllRef.current.add(first);
      livePoolRef.current.push({ pending: first, createdAt: Date.now() });
    }
    // Board animations stop waiting the moment the student interrupts.
    const waitForBoard = (ms: number, generation: number) => new Promise<void>((resolve) => {
      const started = Date.now();
      const tick = () => (generation !== generationRef.current || Date.now() - started >= ms ? resolve() : window.setTimeout(tick, 60));
      tick();
    });

    /**
     * The rest of a question's notes, read ahead from the queue: everything
     * up to its "ask" (same q, or the next icfes ask for a model without q).
     * Waits up to 6 s for the stream to deliver the end of the question.
     */
    /** Waits for the answer to a short question: a word of calm first, and only much later the class answers it. */
    const armAnswerTimer = (text: string, last = false) => {
      clearAnswerTimer();
      const later = (delay: number) => {
        answerTimerRef.current = window.setTimeout(() => {
          answerTimerRef.current = null;
          if (awaitingAnswerRef.current !== text) return;
          // Paused, or still writing: his time does not run.
          if (pausedRef.current || Date.now() - lastTypedAtRef.current < TYPING_GRACE_MS) { later(TYPING_GRACE_MS); return; }
          if (!last) { queueRef.current.unshift({ a: "say", text: "Tómate tu tiempo. Si no te acuerdas, dime «no sé» y lo vemos juntos." }); wake(); armAnswerTimer(text, true); return; }
          setStatus("");
          // The request body captures lastQuestion synchronously before this reset.
          void requestBlock("no-answer");
          awaitingAnswerRef.current = null;
        }, delay);
      };
      later(last ? ANSWER_LAST_CALL_MS : ANSWER_WAIT_MS);
    };
    /** After a doubt, a reconnection or a cut: the question that was on the board is whole again and it is his turn. */
    const waitAgain = () => {
      const pending = questionLedgerRef.current.pending();
      if (!pending) return;
      if (pathRef.current.owes) step({ type: "replied" });
      awaitingAnswerRef.current = pending.text;
      if (pending.kind !== "formal" && !isWaiting(pathRef.current)) step({ type: "asked", formal: false, text: pending.text });
      const kept = onBoardQuestionRef.current;
      if (pending.kind === "formal" && kept) {
        formalQuestionRef.current = kept.question;
        for (const note of kept.notes) if (!elementsRef.current.some((element) => element.id === note.id && !element.archived)) addElement({ id: note.id, kind: "write", style: note.style as OmegaXWriteStyle, text: note.text, group: kept.question.id, stack: questionStackRef.current || undefined });
        livesRef.current.move(kept.question.id, "awaiting_answer");
        if (pathRef.current.formal !== "waiting") step({ type: "asked", formal: true });
        setStatus(STILL_YOURS);
      } else { setStatus("Te toca: responde con el micrófono o escribiendo"); armAnswerTimer(pending.text); }
      const seat = elementsRef.current.find((element) => pending.elementIds.includes(element.id))?.stack, stack = stacksRef.current.find((item) => item.id === seat);
      lookingAtRef.current = "";
      if (stack) followStack(stack);
      timing("question:waits-again", { kind: pending.kind });
    };
    /** An incomplete question never reaches the board: it leaves the queue whole and the next block is asked to write it again. */
    const holdQuestion = (q: string, parts: ReadonlyArray<{ text: string }>, ask: OmegaXAction | undefined, missing: Parameters<typeof questionRedoDirective>[0]) => {
      const texts = new Set(parts.map((part) => part.text)), out = new Set<OmegaXAction>([...queueRef.current.filter((item) => item.a === "write" && texts.has(item.text)), ...(ask ? [ask] : [])]);
      queueRef.current = queueRef.current.filter((item) => !out.has(item));
      // It was never seen: writing it again is not a repetition.
      boardNotesRef.current = boardNotesRef.current.filter((note) => !texts.has(note.text));
      if (ask?.a === "ask") recentLinesRef.current = recentLinesRef.current.filter((line) => line !== normalizeForEcho(ask.text));
      const shown = new Set(elementsRef.current.filter((element) => element.group === q).map((element) => element.id));
      if (shown.size) {
        for (const id of shown) dispatchBoard({ op: "ARCHIVE", id, opId: "arch:" + id });
        const hide = (list: BoardElement[]) => list.map((element) => shown.has(element.id) ? { ...element, archived: true } : element);
        elementsRef.current = hide(elementsRef.current); setElements(hide);
      }
      questionGroupRef.current = null; questionNotesRef.current.delete(q); awaitingAnswerRef.current = null; copyReadyAtRef.current = 0; setStatus("");
      livesRef.current.drop(q);
      step({ type: "no-question" });
      const redo = redoRef.current, first = !redo.held.has(q);
      redo.held.add(q);
      if (first) redo.tries += 1;
      if (first) redo.directive = redo.tries <= MAX_QUESTION_TRIES ? questionRedoDirective(missing) : "La pregunta tipo Saber 11 no quedó completa: no la intentes más por ahora. Sigue con un ejemplo resuelto del mismo concepto.";
      timing("question:held", { q, missing: missing.join(","), tries: redo.tries });
      console.warn("[OmegaX Question] Incomplete question held back; it never reached the board.", { q, missing, tries: redo.tries });
    };
    const gatherQuestion = async (first: Extract<OmegaXAction, { a: "write" }>, questionId: string, generation: number) => {
      const collect = () => {
        const parts: Array<Extract<OmegaXAction, { a: "write" }>> = [];
        for (const item of queueRef.current) {
          if (item.a === "ask") return { parts, complete: true };
          if (item.a === "write") {
            if (item.q && item.q !== questionId) return { parts, complete: true };
            if (!item.q && !first.q && item.style === "heading" && parts.length) return { parts, complete: true };
            parts.push(item);
          }
        }
        return { parts, complete: false };
      };
      let found = collect();
      for (let waited = 0; !found.complete && streamOpenRef.current && waited < 12_000; waited += 200) {
        await waitForBoard(200, generation);
        found = collect();
      }
      return found.parts;
    };
    /**
     * A drawing is made while its sentence sounds. If she is silent and the next thing she will say is ready (or about to
     * arrive), that sentence goes first; `action` returns to the queue right behind it. True = the caller must stop here.
     */
    /** Waits until the cell on the board has settled in a phase (the drawing says so). It gives up if the class moved on. */
    const waitForPhase = async (id: string, stage: string, generation: number) => {
      const started = Date.now(); let held = 0;
      while (generation === generationRef.current) { const at = phaseRef.current[id]; if (at && at.phase === stage && !at.towards && at.ready) { timing("phase:settled", { id, stage, ms: Date.now() - started }); return; } if (Date.now() - started - held > 16_000) { timing("phase:timeout", { id, stage }); return; } const before = Date.now(); await waitForBoard(50, generation); if (pausedRef.current || studentHoldRef.current) held += Date.now() - before; }
    };
    /** A picture is seen finished, with its names, before the class turns the page or changes it. It gives up if the student speaks or it takes too long. */
    const waitForArt = async (generation: number) => {
      const started = Date.now(); let held = 0, idleSince = 0;
      while (generation === generationRef.current) {
        const making = elementsRef.current.filter((item) => !item.archived && item.science?.request.art && drawnRef.current[item.id]).map((item) => drawnRef.current[item.id]);
        if (making.every((item) => item.done && Date.now() - item.at > 1_600)) return;
        // The drawing goes on by itself: once her voice has stopped, the class waits for it one breath and not twenty seconds.
        if (speechIdleRef.current) idleSince ||= Date.now(); else idleSince = 0;
        if ((idleSince && Date.now() - idleSince > 1_800) || Date.now() - started - held > 12_000) { timing("art:goes-on", {}); return; }
        if (speechIdleRef.current && !pausedRef.current && making.some((item) => !item.done)) react({ kind: "drawing" });
        const before = Date.now(); await waitForBoard(80, generation); if (pausedRef.current || studentHoldRef.current) held += Date.now() - before;
      }
    };
    const lineBeforeDrawing = async (action: OmegaXAction, generation: number) => {
      if (!speechIdleRef.current) return false;
      const next = () => { const index = queueRef.current.findIndex((item) => item.a === "say" || item.a === "ask"); return index >= 0 && queueRef.current[index].a === "say" ? index : -1; };
      let at = next();
      for (let waited = 0; at < 0 && streamOpenRef.current && waited < 1_200; waited += 150) { await waitForBoard(150, generation); at = next(); }
      if (generation !== generationRef.current) return true;
      if (at < 0) return false;
      const [line] = queueRef.current.splice(at, 1);
      queueRef.current.unshift(line, action);
      timing("board:draw-waits-for-voice", {});
      return true;
    };
    /** How long the hand has: what is left of the sentence that is sounding (undefined = the drawing's own pace). */
    const handPace = (least: number) => { const left = lineClockRef.current.at + lineClockRef.current.ms - Date.now(); return least && !speechIdleRef.current && left > least ? Math.min(9_000, Math.round(left)) : undefined; };
    const trackSpeech = (speech: Promise<void>) => {
      lastSpeechRef.current = speech;
      speechIdleRef.current = false;
      void speech.then(() => { if (lastSpeechRef.current === speech) speechIdleRef.current = true; });
    };
    const run = async () => {
      // The title writes itself while the first block and the voice are already
      // being prepared, so the class starts speaking right after it lands.
      await wait(Array.from(title).length * TITLE_CHAR_MS + START_SPEECH_AFTER_MS);
      timing("title:done", {});
      while (alive()) {
        if (pausedRef.current) {
          await new Promise<void>((resolve) => { wakeRef.current = resolve; });
          continue;
        }
        const action = queueRef.current.shift(); inFlightRef.current = action ?? null;
        if (action && (action.a === "science" || action.a === "draw" || action.a === "point" || action.a === "write" || action.a === "plot" || action.a === "map" || action.a === "sketch")) gazeRef.current = { id: action.a === "point" ? action.target : action.id, until: Date.now() + (action.a === "write" ? 1_300 : 2_600) };
        if (action?.a === "ask") react({ kind: "ask" });
        if (!action) {
          if (streamOpenRef.current && speechIdleRef.current && !awaitingAnswerRef.current) react({ kind: "waiting" });
          await lastSpeechRef.current;
          if (!alive()) break;
          if (queueRef.current.length) continue;
          if (!streamOpenRef.current && replyTimerRef.current === null) lookingAtRef.current = "";
          if (!streamOpenRef.current && !awaitingAnswerRef.current && failuresRef.current === 0 && !holdRef.current && replyTimerRef.current === null && !studentHoldRef.current) {
            // A question that is still waiting comes before anything new: the class goes back to waiting for its answer.
            if (questionLedgerRef.current.pending()) { waitAgain(); }
            else { setStatus(""); void requestBlock("continue"); }
          }
          await new Promise<void>((resolve) => { wakeRef.current = resolve; });
          continue;
        }
        const generation = generationRef.current;
        // The contract: once, in this turn of the class, and never an old version over a newer one.
        const event = eventsRef.current.envelope(action, { type: eventTypeOf(action, (id) => elementsRef.current.some((element) => element.id === id)), conceptId: conceptRef.current });
        const verdict = eventsRef.current.judge(event);
        if (verdict !== "apply") { timing("event:" + verdict, { type: event.type, sequence: event.sequence }); continue; }
        if (movesOnRef.current && (blockOfRef.current.get(action) ?? -1) >= movesOnRef.current) {
          await lastSpeechRef.current;
          if (generation !== generationRef.current) continue;
          movesOnRef.current = 0;
          if (pathRef.current.owes) step({ type: "replied" });
          const q = onBoardQuestionRef.current?.question.id;
          if (q && livesRef.current.of(q) === "answered") { livesRef.current.move(q, "feedback"); livesRef.current.move(q, "resolved"); }
          syncQuestionBoard(questionLedgerRef.current.advance());
        }
        // Only what is actually executed enters the learning state (an
        // interrupted block that was never said does not count as taught).
        sessionRef.current = reduceOmegaXSession(sessionRef.current, action);
        teachingRef.current = reduceOmegaXTeaching(teachingRef.current, action);
        // Pen marks are ANNOTATE operations and pointing is an ANIMATE operation on the element they name.
        if (("target" in action) && typeof action.target === "string") {
          if (["circle", "highlight", "underline", "strike", "box"].includes(action.a)) dispatchBoard({ op: "ANNOTATE", id: action.target, annotation: { id: action.a + ":" + String((action as { words?: string }).words ?? "") , text: action.a } });
          else if (action.a === "point") dispatchBoard({ op: "ANIMATE", id: action.target, animation: "point:" + String((action as { part?: string }).part ?? "") });
        }
        switch (action.a) {
          case "plan":
          case "assess":
            // Internal decisions of the teacher: never said, written or drawn.
            break;
          case "say": {
            await lastSpeechRef.current;
            if (generation !== generationRef.current) break;
            sayingBlockRef.current = blockOfRef.current.get(action) ?? -1;
            // A sentence that opens with another phase does not sound over the wrong drawing: the cell goes there first.
            const named = phaseOfLine(action.text), cell = named && !phaseCarriedRef.current.has(action) ? [...elementsRef.current].reverse().find((item) => item.science?.request.kind === "mitosis" && item.science.request.art) : undefined;
            if (named && cell?.science && (cell.science.request.stage ?? "interfase") !== named) {
              phaseCarriedRef.current.add(action);
              const waiting = queueRef.current.findIndex((item) => item.a === "science" && item.id === cell.id && item.stage === named);
              const change: OmegaXAction = waiting >= 0 ? queueRef.current.splice(waiting, 1)[0] : { a: "science", id: cell.id, kind: "mitosis", stage: named, ...(cell.science.request.variant ? { variant: cell.science.request.variant } : {}) } as OmegaXAction;
              queueRef.current.unshift(change, action);
              timing("phase:line-waits", { stage: named });
              break;
            }
            // A sentence that points at a picture waits for it (5 s at most) and is left out if the picture failed: she never says
            // "look at this" over an empty board.
            if (pointsAtPicture(action.text)) {
              const near = queueRef.current.slice(0, 3).find((item): item is Extract<OmegaXAction, { a: "image" }> => item.a === "image" && !item.photo);
              const last = [...elementsRef.current].reverse().find((item) => item.image && !item.image.credit);
              const id = near?.id ?? (last?.image?.status !== "ready" ? last?.id : undefined);
              const job = id ? imageJobsRef.current?.get(id) : undefined;
              let quota = imagesExhaustedRef.current;
              const failed = near && quota ? true
                : job ? await Promise.race([job.promise.then(() => false, (error: unknown) => { quota ||= error instanceof OrbyIllustrationError && error.quota; return true; }), wait(5_000).then(() => false)])
                : Boolean(last && last.id === id && last.image?.status === "failed");
              if (generation !== generationRef.current) break;
              if (failed) { timing("line:picture-missing", {}); tellPictureFailed(id ?? action.text, quota); break; }
            }
            // Copy time counts from when the note finished being written, and
            // the teacher usually keeps talking while it is written: only the
            // time still missing is waited here, so there is no dead silence.
            // Copy/reading time applies inside a Saber 11 question too: the
            // student must be able to read each part before the next one.
            if (copyReadyAtRef.current) {
              const missing = copyReadyAtRef.current - Date.now();
              copyReadyAtRef.current = 0;
              if (missing > 150) {
                timing("board:copy-pause", { ms: Math.round(missing) });
                await waitForBoard(Math.min(COPY_PAUSE_MS, missing), generation);
                if (generation !== generationRef.current) break;
              }
            }
            setStatus((now) => (/^Te escuché/.test(now) ? "" : now));
            lineClockRef.current = { at: Date.now(), ms: Math.max(1_500, (action.text.length * 62) / voiceRateRef.current) };
            trackSpeech(speak(action.text, voiceFor(action, action.text)));
            // A sentence counts as said when it ended in this turn, not when it began.
            void lastSpeechRef.current.then(() => { if (generation === generationRef.current) { eventsRef.current.done(event); step({ type: "said", text: action.text }); } });
            // Ask for the next block early so there is no silence between blocks.
            const remainingSpeech = queueRef.current.filter((item) => item.a === "say" || item.a === "ask").length;
            if (remainingSpeech <= 1 && !streamOpenRef.current && !awaitingAnswerRef.current && !questionLedgerRef.current.pending() && !queueRef.current.some((item) => item.a === "ask")) {
              void requestBlock("continue");
            }
            break;
          }
          case "ask": {
            await lastSpeechRef.current;
            await lastWriteRef.current;
            if (generation !== generationRef.current) break;
            // THE LAST DOOR, with what he has really heard: planned is not taught.
            {
              const waiting = questionLedgerRef.current.pending(), formalNow = action.kind === "icfes";
              const mine = formalNow && livesRef.current.of(resolveFormalQuestionId(action, [...questionNotesRef.current.keys()])) === "visible";
              const taken = waiting && (waiting.kind === "formal" ? !mine : isWaiting(pathRef.current));
              if (taken || !mayAsk(pathRef.current, formalNow ? "formal" : "check", action.text)) { timing("question:out-of-order", { kind: formalNow ? "formal" : "check", stage: stageOf(pathRef.current), waiting: Boolean(waiting) }); console.info("[OmegaX Path] Question out of order, not asked.", { kind: formalNow ? "formal" : "check", stage: stageOf(pathRef.current) }); break; }
            }
            awaitingAnswerRef.current = action.text;
            clearAnswerTimer();
            // Only a COMPLETE Saber 11 question may start the exam clock: its
            // context, stem and four options must be on the board under the
            // same "q", and the ask must carry the answer key. A conversational
            // or comprehension question, or an incomplete one, is asked as a
            // normal question — no clock, whatever the sentence says.
            let formal: FullQuestion | null = null;
            if (action.kind === "icfes") {
              // Root cause C: a formal ask that lost its "q" belongs to the
              // question last written on the board; one without its key gets
              // the controlled key request. Neither is downgraded in silence.
              const q = resolveFormalQuestionId(action, [...questionNotesRef.current.keys()]);
              if (!action.q) {
                timing("question:formal-route", { route: "C:missing-id", q });
                console.info("[OmegaX Question] Formal ask without its id; tied to the question on the board.", { q });
              }
              const recovered = recoveredQuestionsRef.current.has(q);
              let check: OmegaXFormalCheck | ReturnType<typeof checkQuestion> = checkQuestion({ q, notes: questionNotesRef.current.get(q) ?? [], answer: action.answer, skill: action.skill, why: action.why, shared: sharedTextRef.current.get(q), stemOnly: recovered });
              if (!check.ok && check.partial) {
                if (!recovered) timing("question:formal-route", { route: "C:missing-key", q });
                setStatus("Preparando la pregunta…");
                const partial = check.partial;
                const key = await Promise.race([startAnswerKey(q, partial), wait(12_000).then(() => null)]);
                if (generation !== generationRef.current) break;
                setStatus("");
                if (key) check = { ok: true, question: { ...partial, answer: key.answer, ...(key.skill ? { skill: key.skill } : {}), ...(key.why ? { why: key.why } : {}) } };
              }
              const defects = check.ok ? questionDefects(check.question) : [];
              if (defects.length) timing("question:design", { q, defects: defects.join(", ") });
              if (!check.ok) { holdQuestion(q, [], action, check.missing); break; }
              step({ type: "asked", formal: true });
              if (action.q && action.answer && !recovered) timing("question:formal-route", { route: "complete", q });
              redoRef.current.tries = 0;
              formal = completeQuestion(check.question, conceptRef.current || topic);
            }
            if (!formal) step({ type: "asked", formal: false, text: action.text });
            formalQuestionRef.current = formal;
            if (!formal) {
              timing("question:asked", { kind: classifyOmegaXQuestion(action.text) });
              // A slightly longer breath before a question than between sentences.
              await waitForBoard(450, generation);
              if (generation !== generationRef.current) break;
            }
            if (formal) {
              // One question alive: the formal one replaces whatever was asked before.
              const formalParts = questionStackRef.current ? elementsRef.current.filter((element) => element.stack === questionStackRef.current).map((element) => element.id) : [];
              // Already opened when its notes were gathered: the ask completes that
              // record instead of opening (and archiving) a second one.
              const current = questionLedgerRef.current.active();
              if (current && current.status === "pending" && current.kind === "formal" && current.elementIds.some((id) => formalParts.includes(id))) {
                questionLedgerRef.current.attach(current.id, formalParts);
                syncQuestionBoard([]);
              } else {
                syncQuestionBoard(questionLedgerRef.current.open({ kind: "formal", text: action.text, elementIds: formalParts }).archived);
              }
              // The question is complete on the board (every note written, the
              // teacher finished asking). Its stack is closed: nothing else is
              // added to it, and later content goes elsewhere.
              const questionStack = questionStackRef.current;
              if (questionStack) {
                stacksRef.current = stacksRef.current.map((stack) => stack.id === questionStack ? { ...stack, closed: true } : stack);
                setStacks(stacksRef.current);
              }
              // THREE PHASES, so the announced time is always the time on
              // screen. (1) READING: the question is complete on the board and
              // its own countdown runs in the corner — the answer seconds are
              // not being spent. (2) ANNOUNCEMENT: 1:15 appears the moment the
              // teacher starts saying it, still frozen. (3) ANSWERING: the
              // seconds run out. Answering during any phase is allowed and
              // stops the clock; pausing the class holds it.
              const answerKey = action.text;
              livesRef.current.move(formal.id, "awaiting_answer");
              questionGroupRef.current = null;
              copyReadyAtRef.current = 0;
              const timer = createOmegaXQuestionTimer({
                questionId: formal.id,
                readingMs: questionReadingMs(questionTextRef.current || action.text),
                answerSeconds: ICFES_ANSWER_SECONDS,
                onClock: setClock,
                onReadingDone: () => setStatus("Te toca: responde con la letra y por qué (micrófono o escribiendo)"),
                // The clock is a practice of the exam, not a guillotine: the question stays until he answers it or gives it up.
                onTimeout: () => {
                  clearAnswerTimer();
                  setStatus(STILL_YOURS);
                  queueRef.current.unshift({ a: "say", text: "Se cumplió el minuto y quince. La pregunta sigue ahí: respóndela cuando estés listo, o dime «resuélvela» y la vemos juntos." });
                  wake();
                },
                isPaused: () => pausedRef.current,
                sinceLastTyped: () => Date.now() - lastTypedAtRef.current,
                typingGraceMs: TYPING_GRACE_MS,
              });
              questionTimerRef.current = timer;
              const live = () => generation === generationRef.current && awaitingAnswerRef.current === answerKey && questionTimerRef.current === timer;
              setStatus("Lee la pregunta con calma… el tiempo para responder empieza después");
              timer.start();
              timing("question:reading", { seconds: timer.seconds });
              answerTimerRef.current = window.setInterval(() => {
                if (!live()) { clearAnswerTimer(); return; }
                timer.tick();
              }, 1_000);
              while (timer.phase === "reading" && live()) await waitForBoard(200, generation);
              if (!live() || timer.phase !== "announcing") break;
              // The clock already shows 1:15 here: the sentence and the number
              // appear together, with no hidden wait after it.
              timing("question:announcing", { seconds: timer.seconds });
              trackSpeech(speak(action.text, voiceFor(action, action.text)));
              await lastSpeechRef.current;
              if (!live() || timer.phase !== "announcing") break;
              timer.announcementDone();
              timing("question:answering", { seconds: timer.seconds });
              break;
            }
            // Studdy writes the question to the student on the board while it is
            // asked ("¿Qué crees que pasa…?", with its options A/B on their own
            // lines), so it stays visible while the student thinks.
            // A formal question is already on the board as its own notes; its
            // announcement ("Tienes un minuto…") is not written again.
            const boardQuestion = action.kind === "icfes" ? "" : omegaXQuestionForBoard(action.text);
            const questionKey = normalizeForEcho(boardQuestion).slice(0, 60);
            if (boardQuestion && !elementsRef.current.some((element) => element.kind === "write" && !element.archived && normalizeForEcho(element.text ?? "").includes(questionKey))) {
              addElement({ id: "ask" + Date.now().toString(36), kind: "write", style: "question", text: boardQuestion });
              boardNotesRef.current = [...boardNotesRef.current, { text: boardQuestion, style: "question" }].slice(-80);
              lastWriteRef.current = waitForBoard(writeDuration(boardQuestion) + 120, generation);
              timing("question:written", { chars: boardQuestion.length });
            } else {
              // Asked out loud without a new note (too long to write, or already on the board):
              // it is still the tutor's new question, and the previous one retires.
              const onBoard = boardQuestion ? elementsRef.current.find((element) => element.kind === "write" && !element.archived && normalizeForEcho(element.text ?? "").includes(questionKey)) : undefined;
              const alive = questionLedgerRef.current.pending();
              if (!(alive && onBoard && alive.elementIds.includes(onBoard.id))) {
                syncQuestionBoard(questionLedgerRef.current.open({ kind: classifyOmegaXQuestion(action.text), text: action.text, elementIds: onBoard ? [onBoard.id] : [] }).archived);
              }
            }
            trackSpeech(speak(action.text, voiceFor(action, action.text)));
            await lastSpeechRef.current;
            if (generation !== generationRef.current) break;
            setStatus("Te toca: responde con el micrófono o escribiendo");
            armAnswerTimer(action.text);
            break;
          }
          case "write": {
            // Theory appears once the teacher is audibly speaking (or the line
            // is explicitly shown without voice) and is written WHILE she keeps
            // talking: writing never holds back the next sentence. Notes are
            // still written one after another, in order.
            await speechStartedRef.current;
            await lastWriteRef.current;
            if (action.style === "heading") await waitForArt(generation);
            if (action.style === "heading" && !speechIdleRef.current && (blockOfRef.current.get(action) ?? -1) !== sayingBlockRef.current) await lastSpeechRef.current;
            if (generation !== generationRef.current) break;
            // NEVER WRITING IN SILENCE: a note is written while the teacher
            // talks. If her voice already stopped and another line is coming,
            // that line starts first and the note is written during it (a
            // Saber 11 question's text and options are the only exception).
            const inQuestion = Boolean(questionGroupRef.current) || /pregunta|texto\s+(para|de)\s+(leer|lectura)|lee\s+el\s+texto/i.test(action.text);
            if (speechIdleRef.current && !inQuestion) {
              // The next spoken line (a question ends the turn: never pulled ahead).
              const findNextSay = () => {
                const index = queueRef.current.findIndex((item) => item.a === "say" || item.a === "ask");
                return index >= 0 && queueRef.current[index].a === "say" ? index : -1;
              };
              let nextSay = findNextSay();
              for (let waited = 0; nextSay < 0 && streamOpenRef.current && waited < 1_500; waited += 150) {
                await waitForBoard(150, generation);
                nextSay = findNextSay();
              }
              if (generation !== generationRef.current) break;
              if (nextSay >= 0) {
                const [line] = queueRef.current.splice(nextSay, 1);
                queueRef.current.unshift(line, action);
                timing("board:write-waits-for-voice", {});
                break;
              }
            }
            if (!firstTheoryLoggedRef.current) { firstTheoryLoggedRef.current = true; timing("board:first-theory", {}); }
            // Colored words are markup in the stream and plain text on the board.
            const ink = parseOmegaXInk(action.text);
            // A SABER 11 QUESTION IS ONE UNIT. Its notes share a real id ("q"),
            // with the old wording heuristic only as a fallback for a model that
            // forgot it. When the first note of a question arrives, the whole
            // question (context text, stem, options) is gathered from the
            // stream, measured, and placed at once in one stack where it fits
            // entirely and stays visible; nothing of it moves afterwards.
            const looksLikeQuestion = action.style === "heading" && /pregunta|texto\s+(para|de)\s+(leer|lectura)|lee\s+el\s+texto/i.test(action.text);
            const questionId = action.q ?? (looksLikeQuestion ? "q" + action.id : null);
            if (questionId && questionGroupRef.current !== questionId) {
              questionGroupRef.current = questionId;
              const parts = [action, ...await gatherQuestion(action, questionId, generation)];
              if (generation !== generationRef.current) break;
              // WHOLE OR NOT AT ALL: a Saber 11 question is checked here, before its first word reaches the board.
              const next = queueRef.current.find((item) => item.a === "ask");
              const ask = next?.a === "ask" && (!next.q || next.q === questionId || questionId === "q" + action.id) ? next : undefined;
              const isExam = ask?.kind === "icfes" || /tipo\s+saber/i.test(action.text) || parts.some((part) => part.style === "list" && parseOmegaXOptions(part.text));
              let shared: BoardElement | undefined;
              if (isExam) {
                if (!mayAsk(pathRef.current, "formal") || questionLedgerRef.current.pending()) {
                  // Too early, or another one is waiting: it is dropped whole, without asking for it again.
                  const texts = new Set(parts.map((part) => part.text));
                  queueRef.current = queueRef.current.filter((item) => item !== ask && !(item.a === "write" && texts.has(item.text)));
                  boardNotesRef.current = boardNotesRef.current.filter((note) => !texts.has(note.text));
                  questionGroupRef.current = null;
                  timing("question:out-of-order", { kind: "formal", stage: stageOf(pathRef.current) });
                  break;
                }
                livesRef.current.start(questionId); livesRef.current.move(questionId, "validating");
                shared = [...elementsRef.current].reverse().find((element) => element.kind === "write" && element.group && (element.style === "quote" || element.style === "text") && (element.text ?? "").split(/\s+/).length >= 30);
                const input = { q: questionId, notes: parts.map((part) => ({ text: stripOmegaXInk(part.text), style: part.style })), shared: shared?.text, stemOnly: recoveredQuestionsRef.current.has(questionId), ...(ask?.kind === "icfes" ? { answer: ask.answer, skill: ask.skill, why: ask.why } : {}) };
                let check = checkQuestion(input);
                if (ask && !check.ok && check.partial) {
                  setStatus("Preparando la pregunta…");
                  const key = await Promise.race([startAnswerKey(questionId, check.partial), wait(12_000).then(() => null)]);
                  if (generation !== generationRef.current) break;
                  setStatus("");
                  if (key) { Object.assign(ask, { kind: "icfes", q: questionId, answer: key.answer, ...(key.skill ? { skill: key.skill } : {}), ...(key.why ? { why: key.why } : {}) }); check = checkQuestion({ ...input, ...key }); }
                }
                if (!ask || !check.ok) { holdQuestion(questionId, parts, ask, check.ok ? ["answer"] : check.missing); break; }
                // THE KEY IS CHECKED BEFORE HE SEES IT: the question is solved apart, without the answer in sight, and both must agree.
                if (!coveredByClass(check.question, transcriptRef.current + " " + boardNotesRef.current.map((note) => note.text).join(" ") + " " + pathRef.current.objectives.map((o) => o.name).join(" "))) { holdQuestion(questionId, parts, ask, ["not-taught"]); break; }
                setStatus("Preparando la pregunta…");
                const sound = check.question;
                const solved = secondKeysRef.current.get(questionId) ?? await Promise.race([startAnswerKey(questionId, check.question).then((key) => key ?? startAnswerKey(questionId, sound)), wait(20_000).then(() => null)]);
                if (generation !== generationRef.current) break;
                setStatus("");
                if (!solved || solved.answer !== check.question.answer) { timing("question:key", { q: questionId, agreed: false, solved: Boolean(solved) }); holdQuestion(questionId, parts, ask, ["disputed-key"]); break; }
                secondKeysRef.current.set(questionId, solved);
                if (!check.question.why && !solved.why) { holdQuestion(questionId, parts, ask, ["why"]); break; }
                const whole = completeQuestion({ ...check.question, why: check.question.why ?? solved.why, skill: check.question.skill ?? solved.skill }, conceptRef.current || topic);
                Object.assign(ask, { kind: "icfes", q: questionId, answer: whole.answer, why: whole.why, ...(whole.skill ? { skill: whole.skill } : {}) });
                livesRef.current.move(questionId, "ready");
                onBoardQuestionRef.current = { question: whole, notes: parts.map((part) => ({ id: part.id, text: stripOmegaXInk(part.text), style: part.style })), text: "" };
                livesRef.current.move(questionId, "visible");

                const own = check.question.context === shared?.text;
                if (own && shared?.text) sharedTextRef.current.set(questionId, shared.text); else shared = undefined;
              }
              const geometry = geometryRef.current;
              const wide = geometry.columnWidth * 2 + geometry.columnGap;
              const sum = (width: number) => parts.reduce((total, part) => total + measureNote(part.text, part.style, width) + geometry.gap, 0);
              const height = sum(geometry.columnWidth);
              const wideHeight = geometry.zones >= 2 ? sum(wide) : undefined;
              // Long questions go across two zones when a pair has room, so the
              // text is not squeezed (the type size never shrinks to fit).
              // When one column cannot hold it, it never settles for one: its options would fall under the teacher.
              wideOnlyRef.current = Boolean(wideHeight) && height > geometry.boardHeight;
              const stack = openStack({ height, wideHeight, preferWide: height > geometry.boardHeight * 0.55, question: questionId });
              questionStackRef.current = stack.id;
              questionTextRef.current = parts.map((part) => stripOmegaXInk(part.text)).join(" ");
              // The moment a Saber 11 question starts to appear it IS the one
              // active question: whatever was asked before leaves the board now,
              // not when the "ask" arrives seconds later.
              syncQuestionBoard(questionLedgerRef.current.open({ kind: "formal", text: questionTextRef.current, elementIds: parts.map((part) => part.id) }).archived.map((record) => shared ? { ...record, elementIds: record.elementIds.filter((id) => id !== shared?.id) } : record));
            } else if (!questionId && action.style === "heading") {
              questionGroupRef.current = null;
            }
            if (action.style === "heading" && !action.q) {
              // Real class context for the next block: what is being explained
              // now and what has already been taught (never invented).
              conceptRef.current = ink.text;
              if (!taughtRef.current.includes(ink.text)) taughtRef.current = [...taughtRef.current, ink.text].slice(-20);
            }
            // The first heading often repeats the title right above it: said twice, it only takes room from the drawing.
            const boardTitle = elementsRef.current.find((element) => element.kind === "title")?.text ?? "";
            if (action.style === "heading" && !action.q && normalizeForEcho(boardTitle) === normalizeForEcho(ink.text) && elementsRef.current.every((element) => element.kind === "title")) break;
            const inQuestionStack = questionGroupRef.current && (action.q === questionGroupRef.current || !action.q) ? questionStackRef.current : "";
            addElement({ id: action.id, kind: "write", style: action.style, text: ink.text, ...(ink.inks.length ? { inks: ink.inks } : {}), group: inQuestionStack ? questionGroupRef.current ?? undefined : undefined, ...(inQuestionStack ? { stack: inQuestionStack } : {}) });
            // The notes a formal question is validated against are the ones
            // really written on the board, here. They used to be recorded when
            // the line was parsed, before the board dedupe could drop it, so a
            // question could "pass" with a note nobody saw.
            if (action.q) {
              const notes = questionNotesRef.current.get(action.q) ?? [];
              questionNotesRef.current.set(action.q, [...notes, { text: ink.text, style: action.style, q: action.q }]);
            }
            lastWriteRef.current = waitForBoard(writeDuration(ink.text) + 120, generation);
            copyReadyAtRef.current = Date.now() + (action.q ? writeDuration(ink.text) + COPY_PAUSE_MS : NOTE_BREATH_MS);
            break;
          }
          case "circle": {
            // Marks go on finished text, never on a note still being written.
            await lastWriteRef.current;
            if (generation !== generationRef.current) break;
            const target = elementsRef.current.find((element) => element.id === action.target);
            if (!target || target.kind !== "write" || circlesInBlockRef.current >= 2) break;
            // One circle per element, and one per concept in the whole class:
            // a repeated or overlapping circle action is dropped.
            if (target.circle || target.circleWords) break;
            const conceptKey = normalizeForEcho(action.words || target.text || "");
            if (conceptKey && circledConceptsRef.current.has(conceptKey)) break;
            // Studdy circles the key WORDS inside the written theory, not the whole note.
            const words = action.words && (target.text ?? "").toLocaleLowerCase("es").includes(action.words.toLocaleLowerCase("es")) ? action.words : "";
            if (words) {
              circlesInBlockRef.current += 1;
              circledConceptsRef.current.add(conceptKey);
              updateElement(action.target, (element) => ({ ...element, circleWords: { words, color: circleColorFor(action.color, element.style) } }));
              await waitForBoard(650, generation);
              break;
            }
            const circleable = (target.text ?? "").length <= 32;
            if (!circleable) {
              updateElement(action.target, (element) => ({ ...element, markAll: element.markAll || (element.text ?? "").length <= 60 }));
              break;
            }
            circlesInBlockRef.current += 1;
            circledConceptsRef.current.add(conceptKey);
            updateElement(action.target, (element) => ({ ...element, circle: circleColorFor(action.color, element.style) }));
            await waitForBoard(650, generation);
            break;
          }
          case "highlight": {
            await lastWriteRef.current;
            if (generation !== generationRef.current) break;
            const words = action.words;
            const target = elementsRef.current.find((element) => element.id === action.target);
            if (!target) break;
            // The same words are never marked twice, nor marked inside a circle.
            if (words && (target.marks.some((mark) => normalizeForEcho(mark) === normalizeForEcho(words))
              || (target.circleWords && normalizeForEcho(target.circleWords.words) === normalizeForEcho(words)))) break;
            updateElement(action.target, (element) => words
              ? { ...element, marks: [...element.marks, words], markColors: { ...element.markColors, [words]: markerColorFor(element, action.color) }, marksAt: { ...element.marksAt, [words]: Date.now() } }
              : { ...element, markAll: true });
            await waitForBoard(600, generation);
            break;
          }
          case "underline":
          case "strike": {
            // Studdy's other pen marks: a line under the words that matter, or
            // a line through what was ruled out (a discarded option stays
            // readable under the line). Only on finished text.
            await lastWriteRef.current;
            if (generation !== generationRef.current) break;
            const target = elementsRef.current.find((element) => element.id === action.target);
            if (!target || target.kind !== "write") break;
            const text = (target.text ?? "").toLocaleLowerCase("es");
            const words = action.words && text.includes(action.words.toLocaleLowerCase("es")) ? action.words : "";
            const same = (item: { words: string }) => normalizeForEcho(item.words) === normalizeForEcho(words);
            if (action.a === "underline") {
              if (target.underlines?.some(same)) break;
              updateElement(action.target, (element) => ({ ...element, underlines: [...(element.underlines ?? []), { words, color: action.color ?? (element.style === "warn" ? "red" : "blue"), at: Date.now() }] }));
            } else {
              if (target.strikes?.some(same)) break;
              updateElement(action.target, (element) => ({ ...element, strikes: [...(element.strikes ?? []), { words, at: Date.now() }] }));
            }
            await waitForBoard(550, generation);
            break;
          }
          case "box": {
            await lastWriteRef.current;
            if (generation !== generationRef.current) break;
            const target = elementsRef.current.find((element) => element.id === action.target);
            // Lists already sit on their own mint card.
            if (!target || target.kind !== "write" || target.box || target.style === "list") break;
            updateElement(action.target, (element) => ({ ...element, box: action.color ?? "green" }));
            await waitForBoard(500, generation);
            break;
          }
          case "image": {
            // Daily image quota gone: the teacher says so once and goes on with notes and diagrams.
            if (imagesExhaustedRef.current && !action.photo) { imageJobsRef.current?.forget(action.id); tellPictureFailed(action.id, true); break; }
            // The drawing appears once the teacher has introduced it, not before she speaks.
            await speechStartedRef.current;
            await lastWriteRef.current;
            if (generation !== generationRef.current) break;
            // Hybrid engine: the painted illustration gets a wide slot (two
            // columns) and its labels are SVG callouts anchored to the parts.
            const anchors = checkLabels(action.labels?.map((label) => ({ ...label })) ?? [], "class", action.caption);
            const photo = isArchivePhoto(action.photo) ? PHOTO_ARCHIVE[action.photo] : null;
            if (photo) { addElement({ id: action.id, kind: "image", image: { status: "ready", src: photo.src, caption: photo.caption, credit: photo.credit, anchors: [...photo.labels], mode: "scene" } }); await waitForBoard(400, generation); break; }
            addElement({ id: action.id, kind: "image", image: { status: "loading", caption: action.caption, anchors, mode: action.mode, ...(action.spec ? { pills: pillsFromSpec(action.spec) } : {}) } });
            timing("image:slot", { id: action.id, generated: Boolean(imageJobsRef.current?.get(action.id)?.generatedAt) });
            startClassImage(action.id, action);
            // SHOWN, THEN EXPLAINED: the sentence about this picture does not start until the picture is there.
            {
              const job = imageJobsRef.current?.get(action.id), from = Date.now();
              if (job) { react({ kind: "waiting" }); await Promise.race([Promise.resolve(job.promise).catch(() => undefined), wait(PICTURE_WAIT_MS)]); timing("image:waited", { id: action.id, ms: Date.now() - from }); }
              if (generation !== generationRef.current) break;
            }
            await waitForBoard(400, generation);
            break;
          }
          case "map":
          case "chart": {
            await speechStartedRef.current;
            await lastWriteRef.current;
            if (generation !== generationRef.current) break;
            // The same map with another period changes in place: the class walks through time on one drawing.
            if (action.a === "map" && elementsRef.current.some((element) => element.id === action.id && element.kind === "map")) { updateElement(action.id, (element) => ({ ...element, map: action })); lastWriteRef.current = waitForBoard(1_200, generation); break; }
            addElement(action.a === "map" ? { id: action.id, kind: "map", map: action } : { id: action.id, kind: "chart", chart: action });
            lastWriteRef.current = waitForBoard(1_800, generation);
            break;
          }
          case "sim": {
            await speechStartedRef.current;
            await lastWriteRef.current;
            if (generation !== generationRef.current) break;
            // One simulation per relation: asked again, the same one moves to the new values instead of a second copy.
            const same = elementsRef.current.find((element) => element.sim?.action.kind === action.kind && (action.kind !== "contagio" || element.id === action.id));
            if (same) {
              updateElement(same.id, (element) => element.sim ? { ...element, sim: { ...element.sim, action: { ...action, id: same.id, goal: action.goal || element.sim.action.goal }, touched: false } } : element);
              const home = stacksRef.current.find((stack) => stack.id === same.stack);
              if (home) followStack(home);
            } else {
              addElement({ id: action.id, kind: "sim", sim: { action, from: action.values } });
            }
            lastWriteRef.current = waitForBoard(900, generation);
            break;
          }
          case "plot":
          case "incline": {
            // Precision engine: geometry computed from the formula or the angle.
            await speechStartedRef.current;
            await lastWriteRef.current;
            if (generation !== generationRef.current) break;
            addElement(action.a === "plot"
              ? { id: action.id, kind: "plot", plot: action }
              : { id: action.id, kind: "incline", incline: action });
            lastWriteRef.current = waitForBoard(action.a === "plot" ? 1_800 + action.points.length * 350 : 1_600 + action.forces.length * 450, generation);
            break;
          }
          case "diagram":
            await speechStartedRef.current;
            await lastWriteRef.current;
            if (generation !== generationRef.current) break;
            addElement({ id: action.id, kind: "diagram", diagram: action });
            await waitForBoard(900 + action.nodes.length * 180, generation);
            break;
          case "science": {
            // A diagram built by code. The same id moves to a later step or
            // stage in place (nothing is redrawn from scratch), and a scene
            // that fails validation is never drawn.
            await speechStartedRef.current;
            await lastWriteRef.current;
            if (generation !== generationRef.current) break;
            // A CHANGE OF PHASE IS ONE TRANSACTION: the sentence about the old phase ends, the cell changes, and only when the drawing
            // is in the new phase does the class go on and speak of it.
            const dividing = elementsRef.current.find((item) => item.id === action.id)?.science?.request;
            if (action.kind === "mitosis" && action.stage && dividing?.kind === "mitosis" && dividing.art && (dividing.stage ?? "interfase") !== action.stage && !validateScene(buildScienceScene({ kind: "mitosis", stage: action.stage, variant: action.variant ?? dividing.variant, art: true }, { width: geometryRef.current.columnWidth - 8 })).length) {
              await lastSpeechRef.current;
              if (generation !== generationRef.current) break;
              const stage = action.stage;
              // The phase that is being left was really seen: drawn to the end and with its names out for a moment.
              if (!phaseRef.current[action.id]?.ready) { await waitForPhase(action.id, dividing.stage ?? "interfase", generation); await waitForBoard(1_400, generation); }
              else await waitForBoard(350, generation);
              if (generation !== generationRef.current) { eventsRef.current.adopt([action]); queueRef.current.unshift(action); break; }
              updateElement(action.id, (element) => ({ ...element, science: { inkAt: Date.now(), request: { ...element.science?.request, kind: "mitosis" as const, stage, variant: action.variant ?? dividing.variant, step: action.step }, pointed: undefined, zoom: undefined } }));
              lastWriteRef.current = waitForPhase(action.id, stage, generation);
              await lastWriteRef.current;
              break;
            }
            if (action.kind === "scene" || !elementsRef.current.some((item) => item.id === action.id)) await waitForArt(generation);
            if (generation !== generationRef.current) break;
            // NEVER DRAWING IN SILENCE: the sentence that explains this drawing starts first and the hand draws while it sounds.
            if (await lineBeforeDrawing(action, generation)) break;
            // A new drawing uses the illustrated piece when there is one; a drawing that is already on the board keeps its style (a mitosis told stage by stage stays in one hand).
            const alreadyDrawn = elementsRef.current.find((item) => item.id === action.id)?.science?.request;
            // Another scene sent with the id of one that is on the board is a new drawing: it never wipes the first.
            if (action.kind === "scene" && alreadyDrawn?.items?.[0] && alreadyDrawn.items[0] !== action.items?.[0]) { queueRef.current.unshift({ ...action, id: action.id + "-" + action.items?.[0] }); break; }
            const art = alreadyDrawn ? alreadyDrawn.art : artKeyFor(action) ? true : undefined;
            const request = { kind: action.kind, stage: action.stage, variant: action.variant, step: action.step, ...(action.reveal ? { reveal: action.reveal } : {}), ...(action.items?.length ? { items: action.items } : action.kind === "circuit" ? { items: undefined } : {}), ...(art ? { art } : {}) };
            const problems = validateScene(buildScienceScene(request, { width: geometryRef.current.columnWidth - 8 }));
            if (problems.length) {
              timing("science:rejected", { id: action.id, problems: problems.length });
              console.warn("[OmegaX Science] Scene rejected:", problems.slice(0, 3));
              break;
            }
            const pace = handPace(art ? 1_600 : 0);
            const ink = { inkAt: Date.now(), ...(pace ? { pace } : {}) };
            const existing = elementsRef.current.find((item) => item.id === action.id);
            if (existing?.science) {
              updateElement(action.id, (element) => ({ ...element, science: { ...ink, request: { ...element.science?.request, ...request, step: request.step === undefined ? undefined : element.science?.request.stage === request.stage ? Math.max(request.step, element.science?.request.step ?? 0) : request.step }, pointed: undefined, zoom: undefined } }));
            } else {
              addElement({ id: action.id, kind: "science", science: { request, ...ink } });
            }
            // The hand works while she talks: the voice goes on at once, and the next stroke or gesture waits for this one.
            if (art) { lastWriteRef.current = waitForBoard(Math.min(5_200, pace ?? 2_600) * 0.85, generation); await waitForBoard(260, generation); }
            else await waitForBoard(1_000 + (request.step ?? 6) * 140, generation);
            break;
          }
          case "draw": {
            // Her own hand: validated operations over an empty board or over a drawing that is already there.
            await speechStartedRef.current;
            await lastWriteRef.current;
            if (generation !== generationRef.current) break;
            const target = elementsRef.current.find((item) => item.id === action.id && !item.archived);
            if (target && !target.science?.request.art) break;
            if (await lineBeforeDrawing(action, generation)) break;
            const looks = new Set(["REVEAL_LAYER", "POINT_TO", "ZOOM_TO", "ZOOM_OUT", "PAN_TO"]);
            const turn = (drawTurnRef.current += 1), step = target?.science?.request.reveal ? target.science.request.step : undefined;
            const strokes: DrawOp[] = action.ops.filter((op) => !looks.has(op.op)).map((op) => ({ ...op, turn, ...(step && target?.science?.request.kind !== "drawing" ? { layer: step } : {}) })), look = attention(action.ops);
            if (strokes.length) {
              const before = target?.science?.request;
              const request = { ...(before ?? { kind: "drawing" as const, title: action.title }), art: true, ops: compactOps([...(before?.ops ?? []), ...strokes]), ...(before && !before.reveal ? { step: undefined } : {}) };
              const problems = validateScene(buildScienceScene(request, { width: geometryRef.current.columnWidth - 8 }));
              const pace = handPace(1_200), ink = { inkAt: Date.now(), ...(pace ? { pace } : {}) };
              if (problems.length) { timing("draw:rejected", { id: action.id, problems: problems.length }); console.warn("[OmegaX Draw] Drawing rejected:", problems.slice(0, 3)); break; }
              if (target) updateElement(action.id, (element) => element.science ? { ...element, science: { ...element.science, ...ink, request } } : element);
              else addElement({ id: action.id, kind: "science", science: { request, ...ink } });
              lastWriteRef.current = waitForBoard(Math.min(5_200, pace ?? 2_400) * 0.85, generation);
            }
            if (look?.layer && target?.science?.request.reveal) updateElement(action.id, (element) => element.science ? { ...element, science: { ...element.science, inkAt: Date.now(), request: { ...element.science.request, step: Math.max(element.science.request.step ?? 1, look.layer!) } } } : element);
            if (look && !look.layer) { await lastWriteRef.current; if (generation !== generationRef.current) break; pointAt({ target: action.id, part: look.zoom ?? look.pointed ?? "vista-general", ...(look.zoom ? { zoom: true } : {}) }); }
            await waitForBoard(260, generation);
            break;
          }
          case "table":
            // Exact text, written by the browser: a truth table, a data table,
            // an English conjugation. Nothing goes through the image model.
            await speechStartedRef.current;
            await lastWriteRef.current;
            if (generation !== generationRef.current) break;
            addElement({ id: action.id, kind: "table", table: action });
            await waitForBoard(700 + action.rows.length * 220, generation);
            break;
          case "sketch": {
            // Drawn part by part: re-sending the same id adds parts (only the
            // new ones animate). Each part is drawn while the teacher speaks.
            await speechStartedRef.current;
            await lastWriteRef.current;
            if (generation !== generationRef.current) break;
            // Merged inside the state update, never from elementsRef: that ref
            // only catches up after React renders, so a second batch of parts
            // arriving quickly used to REPLACE the first one — the cell lost
            // its nucleus and organelles and "disappeared" during the class.
            const isNew = !sketchIdsRef.current.has(action.id);
            sketchIdsRef.current.add(action.id);
            const merge = (previous: OmegaXSketchItem[] = []) => {
              const known = new Map(previous.map((part) => [part.id, part]));
              for (const part of action.parts) known.set(part.id, part);
              return [...known.values()].slice(0, 32);
            };
            const added = action.parts.length;
            if (!isNew) {
              updateElement(action.id, (element) => element.sketch
                ? { ...element, sketch: { title: action.title || element.sketch.title, parts: merge(element.sketch.parts), pointed: element.sketch.pointed } }
                : element);
            } else {
              // A new drawing gets room: it starts at the top of a fresh column
              // and spans that column and the next one on the same page, so the
              // structure is drawn large and its labels fit. The notes about it
              // continue below it; the next free column after the pair follows.
              addElement({ id: action.id, kind: "sketch", sketch: { title: action.title, parts: merge() } });
            }
            lastWriteRef.current = waitForBoard(700 + added * 650, generation);
            break;
          }
          case "connect": {
            // An arrow between two parts of a drawing (gametes → zygote, force → body).
            await lastWriteRef.current;
            if (generation !== generationRef.current) break;
            updateElement(action.target, (element) => {
              if (!element.sketch) return element;
              const ids = new Set(element.sketch.parts.map((part) => part.id));
              if (!ids.has(action.from) || !ids.has(action.to)) return element;
              const connectorId = ("c-" + action.from + "-" + action.to).slice(0, 32);
              if (ids.has(connectorId)) return element;
              const connector: OmegaXSketchItem = { id: connectorId, shape: "arrow", x: 0, y: 0, w: 1, h: 1, color: action.color ?? "gray", fill: false, from: action.from, to: action.to, ...(action.label ? { label: action.label, side: "top" as const } : {}) };
              return { ...element, sketch: { ...element.sketch, parts: [...element.sketch.parts, connector] } };
            });
            await waitForBoard(700, generation);
            break;
          }
          case "erase": {
            // Removes one part of a drawing (and connectors that used it), or a
            // whole board element. Used to correct or replace, never to duplicate.
            if (generation !== generationRef.current) break;
            if (action.part) {
              const part = action.part;
              updateElement(action.target, (element) => element.sketch
                ? { ...element, sketch: { ...element.sketch, parts: element.sketch.parts.filter((item) => item.id !== part && item.from !== part && item.to !== part), pointed: element.sketch.pointed === part ? undefined : element.sketch.pointed } }
                : element);
            } else {
              // A whole drawing is never erased by the model: drawings stay on the
              // board for the rest of the class (only their parts can be corrected).
              // Only a loose note the model wrote itself can be retired, and it is ARCHIVED (kept in
              // the data), never deleted: drawings, questions, tables and the title are untouchable.
              // REMOVE goes through the board document, which refuses titles, drawings, tables and questions.
              dispatchBoard({ op: "REMOVE", id: action.target, opId: "rm:" + action.target });
              const gone = boardDocRef.current.elements.get(action.target)?.state === "removed";
              setElements((current) => current.map((element) => gone && element.id === action.target ? { ...element, archived: true } : element));
            }
            break;
          }
          case "point": {
            // The teacher points at a part of a drawing while talking about it.
            await lastWriteRef.current;
            if (generation !== generationRef.current) break;
            pointAt(action);
            break;
          }
          case "newcol":
            // A new subtopic: the next note opens the next column to the right.
            currentStackRef.current = "";
            freshColumnRef.current = true;
            break;
        }
        // Done in this turn and not sent back to the queue: it will not be applied again. (A sentence is done when it ends.)
        if (action.a !== "say" && generation === generationRef.current && !queueRef.current.includes(action)) {
          eventsRef.current.done(event);
          const taught = action.a === "ask" ? null : eventOf(action); if (taught) step(taught);
        }
      }
    };
    const liveAll = liveAllRef.current;
    const imageJobs = imageJobsRef.current;
    void run();
    return () => {
      saveNow(true);
      if (replyTimerRef.current !== null) window.clearTimeout(replyTimerRef.current);
      for (const pending of liveAll) void pending.then((voice) => voice?.close());
      liveAll.clear();
      livePoolRef.current = [];
      stoppedRef.current = true;
      requestRef.current?.abort();
      // Pending illustrations of this run are cancelled; none may appear later.
      imageJobs?.cancelAll();
      wake();
      stopSpeech();
      recognitionRef.current?.abort();
      clearAnswerTimer();
    };
    // The class engine mounts once per class.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Controls ──
  function togglePause() {
    const next = !pausedRef.current;
    pausedRef.current = next;
    setPaused(next);
    react(next ? { kind: "paused" } : { kind: "silence" });
    if (next) {
      pauseOmegaXAudio();
      currentAudioRef.current?.pause();
      if ("speechSynthesis" in window) window.speechSynthesis.pause();
    } else {
      resumeOmegaXAudio();
      void currentAudioRef.current?.play().catch(() => undefined);
      if ("speechSynthesis" in window) window.speechSynthesis.resume();
      // Pressing play also ends a wait asked with "espera": the class goes on from the sentence that was cut.
      if (holdRef.current === "wait") { holdRef.current = ""; setStatus(""); eventsRef.current.adopt(parkedRef.current ?? []); queueRef.current = [...(parkedRef.current ?? []), ...queueRef.current]; parkedRef.current = null; }
      wake();
    }
  }

  function toggleMute() {
    const next = !mutedRef.current;
    mutedRef.current = next;
    setMuted(next);
    if (next) {
      currentAudioRef.current?.pause();
      speechEndRef.current?.();
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    }
  }

  /** True when what the mic heard is mostly words from what the teacher is saying or just said. */
  function isTeacherEcho(heard: string) {
    // Only while she is audible (plus a short tail): when she is quiet, words
    // that happen to match the lesson are the student's own answer.
    const speaking = speechEndRef.current !== null || Date.now() - lastSpeechEndedAtRef.current < 800;
    return isTeacherEchoHeard(heard, [speakingTextRef.current, ...recentLinesRef.current.slice(-3)], speaking, normalizeForEcho);
  }

  function startMic() {
    const recognition = createRecognition();
    if (!recognition) {
      setError("Este navegador no reconoce voz. Usa Chrome o Edge, o escribe tu pregunta.");
      return;
    }
    recognition.lang = "es-CO";
    recognition.continuous = true;
    recognition.interimResults = true;
    let pendingFinal = "";
    let latestHeard = "";
    let silenceTimer = 0;
    // Chrome may keep a phrase "interim" for many seconds when the teacher's
    // voice is coming out of the speakers. The class no longer waits for it to
    // be finalized: it reacts to live speech and commits after a short silence.
    const commit = (text: string, quietMs: number) => {
      window.clearTimeout(silenceTimer);
      pendingFinal = "";
      latestHeard = "";
      const clean = text.trim();
      if (clean) interrupt(clean, quietMs);
      else {
        // It was noise, not words: the class goes on from the sentence it had cut.
        studentHoldRef.current = false;
        eventsRef.current.adopt(parkedRef.current ?? []);
        queueRef.current = [...(parkedRef.current ?? []), ...queueRef.current];
        parkedRef.current = null;
        setStatus("");
        wake();
      }
    };
    recognition.onresult = (event) => {
      let interim = "";
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index];
        if (result.isFinal) pendingFinal += " " + result[0].transcript;
        else interim += result[0].transcript;
      }
      const raw = (pendingFinal + " " + interim).trim();
      if (!raw || isTeacherEcho(raw)) {
        // The microphone heard the teacher herself: ignore it.
        if (pendingFinal.trim()) pendingFinal = "";
        return;
      }
      lastTypedAtRef.current = Date.now();
      latestHeard = raw;
      const words = normalizeForEcho(raw).split(" ").filter(Boolean);
      // One clear word ("profe", "espera", a name) or two short ones is enough to stop her.
      if (words.length >= 2 || (words[0]?.length ?? 0) >= 4) holdForStudent();
      if (pendingFinal.trim()) {
        commit(pendingFinal, MIC_COMMIT_AFTER_FINAL_MS);
        return;
      }
      window.clearTimeout(silenceTimer);
      silenceTimer = window.setTimeout(() => commit(latestHeard, MIC_COMMIT_AFTER_FINAL_MS), MIC_SILENCE_COMMIT_MS);
    };
    recognition.onerror = (event) => {
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        micWantedRef.current = false;
        setMicOn(false);
        setError("No tengo permiso para usar el micrófono. Actívalo en el navegador o escribe tu pregunta.");
      }
    };
    recognition.onend = () => {
      // Chrome stops continuous recognition after silence; keep listening while on.
      if (micWantedRef.current && !stoppedRef.current) {
        try { recognition.start(); } catch { /* already started */ }
      }
    };
    recognitionRef.current = recognition;
    micWantedRef.current = true;
    try {
      recognition.start();
      setMicOn(true);
    } catch {
      setError("No se pudo abrir el micrófono.");
    }
  }

  function toggleMic() {
    if (micOn) {
      micWantedRef.current = false;
      recognitionRef.current?.stop();
      recognitionRef.current = null;
      setMicOn(false);
      return;
    }
    startMic();
  }

  function submitDraft(event: FormEvent) {
    unlockOmegaXAudio();
    event.preventDefault();
    const message = draft.trim();
    if (!message) return;
    setDraft("");
    // Enter means the message is complete: the answer is asked for at once.
    interrupt(message, 0);
  }

  /** Voice pace from the menu. The reserve session was opened with the old pace, so it is dropped. */
  function changeVoiceRate(value: number) {
    const rate = Math.min(MAX_VOICE_RATE, Math.max(MIN_VOICE_RATE, Math.round(value * 10) / 10));
    setVoiceRate(rate);
    voiceRateRef.current = rate;
    OmegaXLiveVoice.pace = rate;
    for (const entry of livePoolRef.current.splice(0)) {
      liveAllRef.current.delete(entry.pending);
      void entry.pending.then((voice) => voice?.close());
    }
  }

  useEffect(() => { changeRateRef.current = changeVoiceRate; });

  /** Starts the same lesson again from the title: clean board, memory and chat. */
  function restartClass() {
    setMenuOpen(false);
    generationRef.current += 1; eventsRef.current.interrupt(); window.clearTimeout(retryTimerRef.current);
    // A new class run: pending images of the old one are cancelled and every
    // picture it showed is released.
    imageJobsRef.current?.cancelAll();
    for (const element of elementsRef.current) if (element.image?.src?.startsWith("blob:")) URL.revokeObjectURL(element.image.src);
    requestRef.current?.abort();
    queueRef.current = [];
    clearAnswerTimer();
    stopSpeech();
    awaitingAnswerRef.current = null;
    forgetClass();
    holdRef.current = "";
    parkedRef.current = null;
    returnToRef.current = [];
    refutedRef.current = [];
    eventsRef.current = createClassEventLog(lessonId);
    redoRef.current = { directive: "", tries: 0, held: new Set() };
    sharedTextRef.current.clear();
    gradedRef.current = null;
    pathRef.current = createClassPath(topicIntent(topic).objectives);
    livesRef.current = createQuestionLives();
    onBoardQuestionRef.current = null;
    usedScenesRef.current.clear(); mechanismsRef.current.clear();
    cutRef.current = null;
    setStuck(false);
    visualDoneRef.current = null;
    simReportRef.current = "";
    lastArtRef.current = null;
    directorRef.current = createDirector();
    alternativesRef.current = {};
    planStateRef.current = createPlanEnforcementState();
    heardRef.current = { text: "", full: "", complete: true };
    heardOfRef.current = {};
    lineTopicRef.current.clear();
    plannedTopicRef.current = "";
    pendingMessageRef.current = "";
    if (replyTimerRef.current !== null) window.clearTimeout(replyTimerRef.current);
    replyTimerRef.current = null;
    studentHoldRef.current = false;
    transcriptRef.current = "";
    recentLinesRef.current = [];
    circledConceptsRef.current.clear();
    questionGroupRef.current = null;
    copyReadyAtRef.current = 0;
    speechIdleRef.current = true;
    parsedSketchIdsRef.current.clear();
    convertedSketchIdsRef.current.clear();
    fallbackSketchesRef.current.clear();
    toldFailedRef.current.clear();
    boardNotesRef.current = [];
    conceptRef.current = "";
    taughtRef.current = [];
    blocksWithoutImageRef.current = 0;
    visualDueRef.current = false;
    blockIndexRef.current = 0;
    sessionRef.current = createOmegaXSessionState();
    teachingRef.current = createOmegaXTeachingMemory();
    pedagogyRef.current = createPedagogy();
    plannedTeachingRef.current = teachingRef.current;
    questionNotesRef.current = new Map();
    formalQuestionRef.current = null;
    questionLedgerRef.current.reset();
    setActiveQuestionIds([]);
    failuresRef.current = 0;
    lastWriteRef.current = Promise.resolve();
    lastSpeechRef.current = Promise.resolve();
    stacksRef.current = [TITLE_STACK];
    placedForRef.current = null;
    setStacks(stacksRef.current);
    currentStackRef.current = TITLE_STACK.id;
    belowDrawingRef.current = "";
    freshColumnRef.current = false;
    sketchIdsRef.current.clear();
    const fresh: BoardElement[] = [{ id: "title", kind: "title", stack: TITLE_STACK.id, text: title, marks: [], bornAt: Date.now() }];
    elementsRef.current = fresh;
    // The one global erase: a new class, requested by the class that owns the board.
    dispatchBoard({ op: "RESET", owner: boardOwnerRef.current, opId: "reset:" + Date.now() });
    dispatchBoard({ op: "ADD", opId: "add:title", element: { id: "title", type: "title", content: title, zone: 0, y: 0, width: 1, height: 0, region: "header", concept: "clase" } });
    setViewColumn(0);
    setAway(false);
    setElements(fresh);
    subtitlesRef.current = [];
    setSubtitles([]);
    setChatLog([]);
    setStatus("");
    setError("");
    setRating(null);
    if (pausedRef.current) { pausedRef.current = false; setPaused(false); resumeOmegaXAudio(); }
    boardRef.current?.scrollTo({ left: 0, behavior: "smooth" });
    timing("class:restart", {});
    void requestBlock("start");
    wake();
  }

  /** Lesson rating (1–5 faces). Kept on this device until a ratings table exists. */
  function rateLesson(value: number) {
    setRating(value);
    try {
      const key = "omegax-lesson-ratings";
      const stored = JSON.parse(window.localStorage.getItem(key) ?? "[]") as unknown[];
      const list = Array.isArray(stored) ? stored : [];
      window.localStorage.setItem(key, JSON.stringify([...list, { topic, title, rating: value, at: new Date().toISOString() }].slice(-50)));
    } catch {
      // Storage unavailable: the rating still shows for this session.
    }
    timing("class:rated", { rating: value });
  }

  function exitClass() {
    saveNow(true);
    ownerRef.current = "";
    stoppedRef.current = true;
    micWantedRef.current = false;
    recognitionRef.current?.abort();
    requestRef.current?.abort();
    stopSpeech();
    onExit();
  }

  const stackElements = useMemo(() => {
    const grouped = new Map<string, BoardElement[]>();
    // The elements of a retired question stay in the data but are not painted.
    for (const element of elements) if (!element.archived && (boardDocRef.current.elements.get(element.id)?.state ?? "visible") === "visible") grouped.set(element.stack, [...(grouped.get(element.stack) ?? []), element]);
    return grouped;
  }, [elements]);

  /** Semantic region of every stack (header, kept, main, explain, notes, question): decided by the layout engine. */
  const stackRegions = useMemo(() => {
    const from = newestFrom(stacks, zoneCount);
    const regions = new Map<string, ReturnType<typeof regionOf>>();
    for (const stack of stacks) {
      const members = elements.filter((element) => element.stack === stack.id && !element.archived);
      const first = members.find((element) => element.kind !== "write") ?? members[0];
      regions.set(stack.id, first ? regionOf({ kind: first.kind, style: first.style, group: first.group }, stack.zone + stack.span <= from) : "explain");
    }
    return regions;
  }, [stacks, elements, zoneCount]);

  // Full screen above the site navbar (z 1000), like Studdy. Portaled to <body>
  // so no parent stacking context can put the board under the header.
  if (!portalReady) return null;
  return createPortal(
    <div className="omx-class fixed inset-0 z-[2000] flex flex-col bg-[#fffdf8]" data-lesson-id={lessonId} role="dialog" aria-label={"Clase: " + title}>
      {away ? (
        <button type="button" className="omx-back-to-class" data-omx-back onClick={() => {
          setAway(false);
          lookingAtRef.current = "";
          const home = classHome();
          if (home) followStack(home);
        }}>Volver a la clase →</button>
      ) : null}
      <div ref={boardRef} data-frozen={paused || micOn || (typing && draft.trim().length > 0) ? "true" : undefined} data-omx-budget={JSON.stringify(Object.fromEntries(Object.entries(regionBudget(stacks, (stack) => stackRegions.get(stack.id) ?? "explain", { zones: zoneCount, boardHeight: usableHeight, columnWidth, columnGap }, viewColumn)).map(([key, value]) => [key, Math.round(value * 100)])))} className={"omx-board relative min-h-0 flex-1 overflow-x-auto " + (overflows ? "overflow-y-auto" : "overflow-y-hidden")}
        onPointerDown={(event) => {
          // The empty board is dragged with the mouse, like any whiteboard (a finger already scrolls it). Notes stay selectable.
          const board = boardRef.current, target = event.target as HTMLElement;
          if (!board || event.pointerType !== "mouse" || event.button !== 0 || (target !== board && !target.classList.contains("omx-canvas") && !target.classList.contains("omx-column"))) return;
          event.preventDefault();
          const from = { x: event.clientX, left: board.scrollLeft };
          programmaticScrollRef.current = false;
          const move = (now: PointerEvent) => { board.scrollLeft = from.left - (now.clientX - from.x); };
          const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up); board.removeAttribute("data-dragging"); };
          board.setAttribute("data-dragging", "true");
          window.addEventListener("pointermove", move); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up);
        }}
        onWheel={(event) => {
          // A mouse wheel moves the canvas sideways; on a board taller than the screen it goes down first.
          const board = boardRef.current;
          const down = board && overflows && (event.deltaY > 0 ? board.scrollTop + board.clientHeight < board.scrollHeight - 2 : board.scrollTop > 0);
          if (board && !down && Math.abs(event.deltaY) > Math.abs(event.deltaX)) board.scrollLeft += event.deltaY;
        }}
        onScroll={() => {
          const node = boardRef.current;
          if (!node) return;
          setViewColumn(columnAtScroll(node.scrollLeft / boardScale, columnPitch));
          const newest = stacksRef.current[stacksRef.current.length - 1];
          // While a question waits, being in front of it IS being where the class is.
          const asked = questionLedgerRef.current.pending()?.elementIds, seat = asked ? elementsRef.current.find((element) => asked.includes(element.id))?.stack : undefined;
          const place = stacksRef.current.find((stack) => stack.id === seat) ?? newest;
          setAway(!programmaticScrollRef.current && Boolean(place) && cameraTargetFor(node, place) !== null);
          if (programmaticScrollRef.current) return;
          userScrolledAtRef.current = Date.now();
        }}>
        <div className="omx-canvas relative" style={{ height: overflows ? deepest + 12 : boardClientHeight, width: canvasWidth, transform: boardScale < 1 ? `translateX(${chatInset}px) scale(${boardScale})` : undefined, transformOrigin: "top left", transition: "transform 280ms ease" }}>
          {stacks.map((stack) => {
            const items = stackElements.get(stack.id);
            if (!items?.length) return null;
            // Only the columns near the view are drawn (plus the newest, being written): hours of class must not weigh on the
            // browser. The place and the measured height stay, so nothing moves when they come back.
            if (stack.height > 0 && Math.abs(stack.zone - viewColumn) > zoneCount * 3 && stack.zone < lastColumn(stacks) - zoneCount * 2) { leftViewRef.current.add(stack.id); return null; }
            const width = columnWidth * stack.span + columnGap * (stack.span - 1);
            return (
              <div
                key={stack.id}
                data-omx-stack={stack.id}
                data-omx-question={stack.question}
                data-omx-region={stackRegions.get(stack.id) ?? "explain"}
                data-omx-column={stack.zone}
                className={"omx-column absolute flex flex-col gap-4" + (leftViewRef.current.has(stack.id) ? " omx-revisit" : "")}
                style={{ width, left: stackLeft(stack), top: stackTop(stack) }}
              >
                {items.map((element) => (
                  <BoardItem key={element.id} element={element} activeQuestion={activeQuestionIds.includes(element.id)} onRetryImage={retryClassImage} onMoveSim={moveSimulation} onReportSim={reportSimulation} onTouchDrawing={touchDrawing} onPhase={heardPhase} onDrawn={heardDrawn} columnWidth={columnWidth} pageRoom={usableHeight} wideWidth={stack.span >= 2 && element.kind !== "write" ? width : undefined}
                    maxDrawingHeight={drawingHeight(stack, usableHeight)} frozen={paused || micOn || (typing && draft.trim().length > 0)} />
                ))}
              </div>
            );
          })}
          {/* Hidden twin of a note: measures its final height before it is placed. */}
          <div ref={measureRef} aria-hidden="true" className="omx-item relative" style={{ position: "absolute", visibility: "hidden", pointerEvents: "none", left: -10_000, top: 0 }}><p className="omx-write" /></div>
        </div>
      </div>

      <div className="omx-subtitle pointer-events-none" aria-live="polite">
        <div className={"omx-subtitle-lines" + (hideSubtitles ? " is-hidden" : "")}>
          {subtitles.slice(-1).map((line) => {
            // A line about the phase the cell has left goes away with it: the subtitle changes in the same frame as the tab and the text.
            const left = phaseNow && subtitlePhase?.line === line.id && (phaseNow.towards || phaseNow.phase !== subtitlePhase.phase);
            const shown = left ? null : karaokeSubtitle(line);
            return shown ? (
              <p key={line.id} className="omx-subtitle-line omx-subtitle-age-0" data-subtitle-id={line.id} data-subtitle-phase={subtitlePhase?.line === line.id ? subtitlePhase.phase : undefined}>
                {shown.map((word, index) => <span key={index}>{index ? " " : ""}<span className={"omx-kw is-" + word.state}>{word.text}</span></span>)}
              </p>
            ) : null;
          })}
        </div>
        {/* Notices hang above the subtitle, out of its flow: they come and go without moving it. */}
        <div className="omx-notices">
          {voiceMissing ? <p className="omx-voice-missing">Sin voz en esta frase: sigue el texto.</p> : null}
          {status ? <p className={"omx-status" + (/^Te toca/.test(status) ? " is-turn" : "")}>{status}</p> : null}
          {error ? <p className="omx-error">{error}{stuck ? <button type="button" className="omx-again" onClick={tryAgain}>Reintentar</button> : null}</p> : null}
        </div>
      </div>

      {/* Top-right corner: answer clock, exit, options. */}
      <div className="omx-topbar">
        {clock !== null ? (() => {
          // Reading has its own label, so the student always knows why the
          // answer clock is not running yet. No entrance animation: the number
          // must be readable the instant the phase changes.
          const face = formatOmegaXClock(clock);
          return (
            <p className={"omx-countdown" + (face.low ? " is-low" : "") + (clock.phase === "reading" ? " is-reading" : "") + (clock.paused ? " is-paused" : "")}
              role="timer" aria-live="off" aria-label={face.aria} data-question={clock.questionId}>
              {face.prefix ? <span className="omx-countdown-phase">{face.prefix}</span> : null}
              {face.label}
            </p>
          );
        })() : null}
        <div className="omx-topbar-pill">
          <button type="button" onClick={() => { setMenuOpen(false); setConfirmExit(true); }} aria-label="Terminar la lección" className="omx-icon-btn"><LogOut size={19} /></button>
          <button type="button" onClick={() => setMenuOpen((current) => !current)} aria-label="Opciones de la clase" aria-expanded={menuOpen} className="omx-icon-btn"><MoreHorizontal size={20} /></button>
        </div>
        {menuOpen ? (
          <div className="omx-menu" role="menu">
            <div className="omx-menu-row omx-menu-speed">
              <SpeedIcon />
              <div className="flex-1">
                <div className="flex items-center justify-between"><span>Velocidad de la voz</span><span className="omx-menu-value">{voiceRate.toFixed(1)}</span></div>
                <input type="range" min={MIN_VOICE_RATE} max={MAX_VOICE_RATE} step={0.1} value={voiceRate} onChange={(event) => changeVoiceRate(Number(event.target.value))} aria-label="Velocidad de la voz" />
                <div className="omx-menu-scale"><span>Más lento</span><span>Más rápido</span></div>
              </div>
            </div>
            <button type="button" role="menuitem" className="omx-menu-row" onClick={() => { setMenuOpen(false); setChoosing(true); }}>
              <Users size={20} /> <span>Cambiar de profe</span><span className="omx-menu-value" style={{ marginLeft: "auto" }}>{TUTORS[tutor].name}</span>
            </button>
            <button type="button" role="menuitem" className="omx-menu-row" onClick={() => setHideSubtitles((current) => !current)}>
              <CaptionsIcon off={!hideSubtitles} /> <span>{hideSubtitles ? "Mostrar subtítulos" : "Ocultar subtítulos"}</span>
            </button>
            <button type="button" role="menuitem" className="omx-menu-row" onClick={restartClass}>
              <RotateCcw size={20} /> <span>Reiniciar lección</span>
            </button>
            <button type="button" role="menuitem" className="omx-menu-row" onClick={() => { setMenuOpen(false); setConfirmExit(true); }}>
              <LogOut size={20} /> <span>Fin de la lección</span>
            </button>
            <div className="omx-menu-divider" />
            <div className="omx-menu-rate">
              <span>{rating ? "¡Gracias por calificar!" : "Califica esta lección"}</span>
              <div className="omx-faces" role="radiogroup" aria-label="Calificar lección">
                {RATING_FACES.map((item) => (
                  <button key={item.value} type="button" role="radio" aria-checked={rating === item.value} aria-label={item.label} title={item.label}
                    className={"omx-face" + (rating === item.value ? " is-picked" : "")} onClick={() => rateLesson(item.value)}>
                    {item.face}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : null}
      </div>

      {/* Conversation panel: what the student sent and what the tutor answered. */}
      {chatOpen ? (
        <aside className="omx-chat" aria-label="Conversación con el tutor">
          <button type="button" onClick={() => setChatOpen(false)} aria-label="Cerrar conversación" className="omx-chat-close"><X size={20} /></button>
          <div className="omx-chat-list">
            {chatLog.length ? chatLog.map((entry) => (
              <div key={entry.id} className={"omx-chat-entry is-" + entry.who}>
                <p className="omx-chat-who">{entry.who === "student" ? "TÚ" : "TUTOR"}</p>
                <p className="omx-chat-text">{entry.text}</p>
              </div>
            )) : <p className="omx-chat-empty">Aquí aparecerá lo que le digas al tutor y lo que te responda.</p>}
          </div>
        </aside>
      ) : null}

      <button type="button" className={"omx-tutor is-" + tutor} onClick={() => setChoosing(true)} aria-label={TUTORS[tutor].name + ", tu profe. Cambiar de profe"} data-feeling={feeling.emotion}>
        <OmegaXTutor tutor={tutor} feeling={feeling} look={lookAt} frozen={paused} />
      </button>
      {choosing ? <div className="omx-picker-over"><TutorPicker current={tutor} onClose={() => setChoosing(false)} onPick={changeTutor} /></div> : null}

      <div className="omx-controls">
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setChatOpen((current) => !current)} aria-label="Ver la conversación" aria-pressed={chatOpen} className={"omx-btn" + (chatOpen ? " is-active" : "")}><MessageSquareText size={18} /></button>
          <button type="button" onClick={togglePause} aria-label={paused ? "Continuar la clase" : "Pausar la clase"} className="omx-btn">{paused ? <Play size={18} /> : <Pause size={18} />}</button>
          <button type="button" onClick={toggleMute} aria-label={muted ? "Activar voz" : "Silenciar voz"} className="omx-btn">{muted ? <VolumeX size={18} /> : <Volume2 size={18} />}</button>
        </div>
        <div className="flex items-center gap-2">
          {typing ? (
            <form onSubmit={submitDraft} className="omx-input">
              <input autoFocus value={draft} onChange={(event) => { lastTypedAtRef.current = Date.now(); setDraft(event.target.value); }} placeholder="Pregúntale algo al profe…" maxLength={600} />
              <button type="submit" aria-label="Enviar"><Send size={16} /></button>
              <button type="button" className="omx-input-close" onClick={() => setTyping(false)} aria-label="Cerrar el cuadro de escribir"><X size={16} /></button>
            </form>
          ) : null}
          <button type="button" onClick={() => setTyping((current) => !current)} aria-label="Escribir al profe" className="omx-btn"><Keyboard size={18} /></button>
          <button type="button" onClick={toggleMic} aria-label={micOn ? "Apagar micrófono" : "Hablar con el profe"} className={"omx-mic" + (micOn ? " is-on" : "")}>{micOn ? <Mic size={22} /> : <MicOff size={22} />}</button>
        </div>
      </div>

      {saved ? (() => {
        const card = resumeCard(saved as unknown as Checkpoint, Date.now());
        return (
          <div className="omx-modal-backdrop" role="presentation">
            <div className="omx-modal omx-resume" role="dialog" aria-modal="true" aria-labelledby="omx-resume-title">
              <button type="button" onClick={exitClass} aria-label="Salir de la clase" className="omx-modal-close"><X size={20} /></button>
              <h2 id="omx-resume-title">¿Continuamos desde ahí?</h2>
              <p>{card.when} estábamos estudiando <strong>{card.studying}</strong>.</p>
              {card.story.length ? <p className="omx-resume-story">{card.story.join(" ")}</p> : null}
              {card.last ? <p className="omx-resume-last">{card.last}</p> : null}
              <div className="omx-modal-actions">
                <button type="button" className="omx-modal-again" onClick={startOver}>Empezar de nuevo</button>
                <button type="button" className="omx-modal-continue" autoFocus onClick={continueClass}>Continuar</button>
              </div>
            </div>
          </div>
        );
      })() : null}

      {confirmExit ? (
        <div className="omx-modal-backdrop" role="presentation" onClick={() => setConfirmExit(false)}>
          <div className="omx-modal" role="alertdialog" aria-modal="true" aria-labelledby="omx-exit-title" aria-describedby="omx-exit-text" onClick={(event) => event.stopPropagation()}>
            <button type="button" onClick={() => setConfirmExit(false)} aria-label="Cerrar" className="omx-modal-close"><X size={20} /></button>
            <h2 id="omx-exit-title">¿De verdad quieres terminar la lección?</h2>
            <p id="omx-exit-text">{keepsClass ? "Tu clase queda guardada en este punto: al volver a este tema podrás continuarla desde la última frase." : "Esto finalizará la lección. No podrás continuarla después de esto."}</p>
            <div className="omx-modal-actions">
              <button type="button" className="omx-modal-end" onClick={exitClass}>Fin de la lección</button>
              <button type="button" className="omx-modal-continue" autoFocus onClick={() => setConfirmExit(false)}>Continuar</button>
            </div>
          </div>
        </div>
      ) : null}
    </div>,
    document.body,
  );
}

function SpeedIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="13" r="8" /><path d="M12 13l4-4" /><path d="M8 3h8" />
    </svg>
  );
}

function CaptionsIcon({ off }: { off: boolean }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="5" width="18" height="14" rx="2" /><path d="M7 15h4M15 15h2M7 11h2M13 11h4" />
      {off ? <path d="M3 3l18 18" /> : null}
    </svg>
  );
}

/**
 * Hand-drawn closed loop around the element, computed in real pixels so the
 * stroke keeps an even width and the loop fully closes (with a small
 * overshoot, like a teacher's marker).
 */
function CircleMark({ color, tight = false }: { color: OmegaXColor; tight?: boolean }) {
  const ref = useRef<SVGSVGElement | null>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  useLayoutEffect(() => {
    const parent = ref.current?.parentElement;
    if (!parent) return;
    const measure = () => setSize({ w: parent.offsetWidth, h: parent.offsetHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(parent);
    return () => observer.disconnect();
  }, []);
  // An ellipse that encloses a rectangle needs radii larger than half its sides,
  // otherwise the corners of the text poke through the loop.
  // Words inside a line get a snug loop so it does not cross the lines above/below.
  const rx = (size?.w ?? 0) / 2 * (tight ? 1.06 : 1.13) + (tight ? 9 : 16);
  const ry = (size?.h ?? 0) / 2 * (tight ? 1.12 : 1.45) + (tight ? 4 : 10);
  const w = rx * 2 + 6;
  const h = ry * 2 + 6;
  const padX = (w - (size?.w ?? 0)) / 2;
  const padY = (h - (size?.h ?? 0)) / 2;
  const cx = w / 2;
  const cy = h / 2;
  // Start at the top a bit right of centre, go around, overshoot past the start.
  const k = 0.5523;
  const d = size ? [
    `M ${cx + rx * 0.15} ${cy - ry}`,
    `C ${cx + rx * 0.7} ${cy - ry}, ${cx + rx} ${cy - ry * k}, ${cx + rx} ${cy}`,
    `C ${cx + rx} ${cy + ry * k}, ${cx + rx * k} ${cy + ry}, ${cx} ${cy + ry * 0.98}`,
    `C ${cx - rx * k} ${cy + ry * 0.96}, ${cx - rx * 1.01} ${cy + ry * k}, ${cx - rx * 1.01} ${cy + 1}`,
    `C ${cx - rx} ${cy - ry * k}, ${cx - rx * k} ${cy - ry * 1.03}, ${cx - rx * 0.02} ${cy - ry * 1.02}`,
    `C ${cx + rx * 0.2} ${cy - ry * 1.01}, ${cx + rx * 0.45} ${cy - ry * 0.95}, ${cx + rx * 0.62} ${cy - ry * 0.8}`,
  ].join(" ") : "";
  return (
    <svg ref={ref} className={"omx-circle omx-circle-" + color} width={w} height={h} style={{ left: -padX, top: -padY }} aria-hidden="true">
      {d ? <path d={d} pathLength={1} /> : null}
    </svg>
  );
}

/** Pen marks a note can carry, besides the text itself. */
type NoteMarks = {
  marks?: string[];
  markColors?: Record<string, OmegaXMarkColor>;
  marksAt?: Record<string, number>;
  circled?: { words: string; color: OmegaXColor };
  inks?: OmegaXInk[];
  underlines?: Array<{ words: string; color: OmegaXColor; at: number }>;
  strikes?: Array<{ words: string; at: number }>;
  /** Bold "Etiqueta:" at the start of each line. */
  labels?: boolean;
};

/**
 * A mark drawn earlier must not be drawn again when the note re-renders (a
 * later mark splits the text into new segments and remounts them): its
 * animation starts in the past, so it shows finished.
 */
/** The highlighter waits for the last word of the note (and is already there when the note is an old one). */
function markerDelay(text: string, bornAt: number | undefined): CSSProperties {
  return { ["--omx-marker-delay"]: `${writeDuration(text) + 120 - (bornAt ? Math.min(60_000, Date.now() - bornAt) : 0)}ms` } as CSSProperties;
}
function drawnAt(at: number | undefined): CSSProperties | undefined {
  if (!at) return undefined;
  const age = Date.now() - at;
  return age > 40 ? { animationDelay: `-${Math.min(age, 9_000)}ms` } : undefined;
}

function renderMarked(text: string, perChar: number, startDelay: number, bornAt = Date.now(), pen: NoteMarks = {}) {
  // Re-renders (a circle or highlight added later) must not re-type shown text.
  const elapsed = Date.now() - bornAt;
  const lowered = text.toLocaleLowerCase("es");
  const find = (words: string): [number, number] | null => {
    if (!words) return [0, text.length];
    const index = lowered.indexOf(words.toLocaleLowerCase("es"));
    return index >= 0 ? [index, index + words.length] : null;
  };
  // Every mark is a range; the text is cut at every range edge and each piece
  // carries the marks that cover it (they may overlap: a struck option can be
  // circled, a red word can be highlighted).
  type Layer =
    | { kind: "mark"; color: OmegaXMarkColor; at?: number }
    | { kind: "circle" }
    | { kind: "ink"; color: string }
    | { kind: "underline"; color: OmegaXColor; at: number }
    | { kind: "strike"; at: number }
    | { kind: "label" };
  const ranges: Array<{ start: number; end: number; layer: Layer }> = [];
  for (const mark of pen.marks ?? []) {
    const range = find(mark);
    if (range && mark) ranges.push({ start: range[0], end: range[1], layer: { kind: "mark", color: pen.markColors?.[mark] ?? "yellow", at: pen.marksAt?.[mark] } });
  }
  if (pen.circled) {
    const range = find(pen.circled.words);
    if (range && pen.circled.words) ranges.push({ start: range[0], end: range[1], layer: { kind: "circle" } });
  }
  for (const ink of pen.inks ?? []) if (ink.end <= text.length) ranges.push({ start: ink.start, end: ink.end, layer: { kind: "ink", color: ink.color } });
  for (const line of pen.underlines ?? []) {
    const range = find(line.words);
    if (range) ranges.push({ start: range[0], end: range[1], layer: { kind: "underline", color: line.color, at: line.at } });
  }
  for (const line of pen.strikes ?? []) {
    const range = find(line.words);
    if (range) ranges.push({ start: range[0], end: range[1], layer: { kind: "strike", at: line.at } });
  }
  if (pen.labels) for (const [start, end] of omegaXLabelRanges(text)) ranges.push({ start, end, layer: { kind: "label" } });

  const edges = new Set([0, text.length]);
  for (const range of ranges) { edges.add(range.start); edges.add(range.end); }
  const cuts = [...edges].filter((edge) => edge >= 0 && edge <= text.length).sort((a, b) => a - b);
  type Piece = { start: number; end: number; layers: Layer[]; circle: boolean };
  const pieces: Piece[] = [];
  for (let index = 0; index + 1 < cuts.length; index += 1) {
    const start = cuts[index];
    const end = cuts[index + 1];
    if (end <= start) continue;
    const layers = ranges.filter((range) => range.start <= start && range.end >= end).map((range) => range.layer);
    pieces.push({ start, end, layers, circle: layers.some((layer) => layer.kind === "circle") });
  }

  const renderPiece = (piece: Piece, key: number) => {
    let node: ReactNode = Array.from(text.slice(piece.start, piece.end)).map((char, index) => (
      char === "\n"
        ? <br key={index} />
        : startDelay + (piece.start + index) * perChar <= elapsed
          ? <span key={index}>{char}</span>
          : <span key={index} className="omx-char" style={{ animationDelay: `${startDelay + (piece.start + index) * perChar - elapsed}ms` }}>{char}</span>
    ));
    // Inner to outer: ink color, bold label, strike, underline, marker.
    for (const layer of piece.layers) if (layer.kind === "ink") node = <span className={"omx-ink omx-ink-" + layer.color}>{node}</span>;
    if (piece.layers.some((layer) => layer.kind === "label")) node = <strong className="omx-label">{node}</strong>;
    for (const layer of piece.layers) {
      if (layer.kind === "strike") node = <span className="omx-strike" style={drawnAt(layer.at)}>{node}</span>;
    }
    for (const layer of piece.layers) {
      if (layer.kind === "underline") node = <span className={"omx-underline omx-underline-" + layer.color} style={drawnAt(layer.at)}>{node}</span>;
    }
    const mark = piece.layers.find((layer): layer is Extract<Layer, { kind: "mark" }> => layer.kind === "mark");
    if (mark) node = <mark className={"omx-mark" + (mark.color !== "yellow" ? " omx-mark-" + mark.color : "")} style={drawnAt(mark.at)}>{node}</mark>;
    return <span key={key}>{node}</span>;
  };

  // The circled words stay in ONE wrapper (the loop measures it), even when
  // other marks cut them into several pieces.
  const out: ReactNode[] = [];
  for (let index = 0; index < pieces.length; index += 1) {
    if (!pieces[index].circle || !pen.circled) { out.push(renderPiece(pieces[index], index)); continue; }
    const group: ReactNode[] = [];
    const first = index;
    while (index < pieces.length && pieces[index].circle) { group.push(renderPiece(pieces[index], index)); index += 1; }
    index -= 1;
    out.push(<span key={"c" + first} className="omx-circle-word">{group}<CircleMark color={pen.circled.color} tight /></span>);
  }
  return out;
}

/** Styles whose lines may open with a bold label ("Dato clave: …"). */
const LABEL_STYLES = new Set<OmegaXWriteStyle>(["text", "blue", "green", "list", "question", "warn", "trick"]);

/** Ids the tutor can point at in a drawing, read from the drawing itself. */
function sciencePartIds(request: NonNullable<BoardElement["science"]>["request"]): string {
  const key = request.art ? artKeyFor(request) : undefined;
  if (key) return [...new Set((request.variant === "compare" ? [ART_META["animal-cell"], ART_META["plant-cell"]] : [artMetaFor(key, request)]).flatMap((meta) => meta.labels.map((label) => label.part)))].join(", ") + (request.reveal ? " (capas: " + artLayersFor(key, request).length + ")" : "");
  return [...new Set(buildScienceScene(request, { width: 640 }).labels.map((label) => label.part))].join(", ");
}

function BoardItem({ element, activeQuestion, wideWidth, maxDrawingHeight, frozen, onRetryImage, onMoveSim, onReportSim, onTouchDrawing, onPhase, onDrawn, columnWidth, pageRoom }: { onDrawn?: (id: string, done: boolean) => void; onPhase?: (id: string, state: PhaseState) => void; onTouchDrawing?: (id: string, part: string) => void; columnWidth?: number; pageRoom?: number; element: BoardElement; activeQuestion?: boolean; wideWidth?: number; maxDrawingHeight?: number; frozen?: boolean; onRetryImage?: (id: string) => void; onMoveSim?: (id: string, values: SimValues) => void; onReportSim?: (id: string) => void }) {
  const circle = element.circle ? <CircleMark color={element.circle} /> : null;

  if (element.kind === "title") {
    const duration = writeDuration(element.text ?? "", TITLE_CHAR_MS);
    return (
      <div data-omx-el={element.id} className="omx-item relative">
        <h1 className="omx-title" style={{ ["--omx-marker-delay"]: `${duration + 80}ms` } as CSSProperties}>
          {renderMarked(element.text ?? "", TITLE_CHAR_MS, 0, element.bornAt)}
        </h1>
      </div>
    );
  }

  if (element.kind === "write") {
    return (
      <div data-omx-el={element.id} data-omx-question-active={activeQuestion ? "true" : undefined} className={"omx-item relative omx-style-" + (element.style ?? "text") + (activeQuestion ? " omx-question-active" : "") + (element.markAll ? " omx-mark-all" : "") + (element.circleWords ? " omx-circled" : element.circle ? " omx-circled omx-circled-whole" : "") + (element.box ? " omx-boxed omx-box-" + element.box : "")}>
        <p className="omx-write" style={markerDelay(element.text ?? "", element.bornAt)}>{renderMarked(element.text ?? "", CHAR_MS, 0, element.bornAt, {
          marks: element.marks, markColors: element.markColors, marksAt: element.marksAt, circled: element.circleWords,
          inks: element.inks, underlines: element.underlines, strikes: element.strikes, labels: LABEL_STYLES.has(element.style ?? "text"),
        })}</p>
        {circle}
      </div>
    );
  }

  if (element.kind === "image") {
    const image = element.image;
    if (!image) return <div data-omx-el={element.id} className="hidden" />;
    if (image.status === "failed") {
      // Never shown as if it had been drawn, and never a big card in the
      // drawing's place: one compact line with the real reason. A retry is
      // offered only for recoverable failures (connection, capacity).
      return (
        <div data-omx-el={element.id} role="note" className="omx-item relative omx-image-failed">
          {/* Short and in the student's words: the reason and the internal
              description stay in the console, never on the board. */}
          <span className="omx-image-failed-title">Sin ilustración</span>
          <span className="omx-image-failed-reason"> — {failedPictureText(image.failure)}</span>
          {image.retryable && onRetryImage ? <button type="button" className="omx-image-failed-retry" onClick={() => onRetryImage(element.id)}>Reintentar</button> : null}
        </div>
      );
    }
    return (
      // Never taller than the drawing cap: the width follows the picture's
      // aspect (4:3 scene, 2:1 with label gutters), centred in its stack.
      <div data-omx-el={element.id} className={"omx-item relative omx-image" + (wideWidth ? " is-wide" : "")}
        style={{ width: "100%", ...(wideWidth ? { width: wideWidth } : {}), maxWidth: maxDrawingHeight ? Math.round((maxDrawingHeight - (image.credit ? 62 : 0)) * ((image.anchors?.length || image.labels?.length) ? 2 : image.pills?.length ? 100 / 86 : 4 / 3)) : wideWidth, marginInline: "auto" }}>
        {image.status === "loading" ? (
          // The reserved slot while the drawing is generated: the colored
          // dots of PeakScore, centred, and NOT a word — the caption and the
          // internal description never belong in a loading state. Same size
          // and aspect as the final picture, which replaces it in place.
          <div className="omx-image-loading" role="status" aria-label="Dibujo en proceso"
            style={{ aspectRatio: image.anchors?.length ? "2 / 1" : "4 / 3" }}>
            {LOADING_DOTS.map((dot, index) => <span key={index} style={{ left: dot.x + "%", top: dot.y + "%", animationDelay: dot.delay + "ms" }} />)}
          </div>
        ) : (
          // Hybrid: painting + SVG callouts in one container (they move together).
          image.credit ? <OmegaXArchivePhoto id={element.id} src={image.src ?? ""} caption={image.caption} credit={image.credit} labels={image.anchors ?? []} pointed={image.pointed} /> :
          <OmegaXAnnotatedImage id={element.id} src={image.src ?? ""} caption={image.caption} credit={image.note} pointed={image.pointed} mode={image.mode} pills={image.pills}
            labels={image.anchors?.length ? image.anchors : (image.labels ?? []).map((label, index) => ({ id: "l" + (index + 1), text: label.text, region: label.region, part: "" }))} />
        )}
        {circle}
      </div>
    );
  }

  if (element.kind === "science" && element.science) {
    return (
      <div data-omx-el={element.id} data-art={element.science.request.art ? "true" : undefined} className={"omx-item omx-sketch-item omx-science-item relative" + (wideWidth ? " is-wide" : "")} style={wideWidth ? { width: wideWidth, maxWidth: wideWidth } : undefined}>
        {element.science.request.kind === "timeline" ? <OmegaXTimeline items={element.science.request.items ?? []} step={element.science.request.step} pointed={element.science.pointed} maxHeight={maxDrawingHeight} /> :
        <OmegaXScienceDiagram id={element.id} request={element.science.request} pointed={element.science.pointed} zoom={element.science.zoom} maxHeight={maxDrawingHeight} paused={frozen} pace={element.science.pace} inkAt={element.science.inkAt} replay={element.science.replay} onTouch={element.science.request.kind === "circuit" ? (part) => onTouchDrawing?.(element.id, part) : undefined} onPhase={element.science.request.kind === "mitosis" ? (state) => onPhase?.(element.id, state) : undefined} onDrawn={(done) => onDrawn?.(element.id, done)} />}
      </div>
    );
  }

  if (element.kind === "sketch" && element.sketch) {
    return (
      <div data-omx-el={element.id} className={"omx-item omx-sketch-item relative" + (wideWidth ? " is-wide" : "")} style={wideWidth ? { width: wideWidth, maxWidth: wideWidth } : undefined}>
        <OmegaXSketch id={element.id} title={element.sketch.title} parts={element.sketch.parts} pointed={element.sketch.pointed} maxHeight={maxDrawingHeight} />
        {element.notice ? <p className="omx-element-notice">{element.notice}</p> : null}
      </div>
    );
  }

  if (element.kind === "plot" && element.plot) {
    const plot = element.plot;
    return (
      <div data-omx-el={element.id} className={"omx-item omx-sketch-item omx-precise-item relative" + (wideWidth ? " is-wide" : "")} style={wideWidth ? { width: wideWidth, maxWidth: wideWidth } : undefined}>
        <div className={"omx-plot-layout" + (wideWidth ? " is-wide" : "")}>
          <div className="omx-plot-graph"><OmegaXPlot id={element.id} title={plot.title} functions={plot.functions} x={plot.x} y={plot.y} points={plot.points} maxHeight={maxDrawingHeight} /></div>
          <OmegaXPlotPanel functions={plot.functions} x={plot.x} y={plot.y} points={plot.points} />
        </div>
        {circle}
      </div>
    );
  }

  if (element.kind === "sim" && element.sim) {
    return (
      <div data-omx-el={element.id} className={"omx-item omx-sketch-item relative" + (wideWidth ? " is-wide" : "")} style={wideWidth ? { width: wideWidth, maxWidth: wideWidth } : undefined}>
        <OmegaXSimulation sim={element.sim.action} from={element.sim.from} touched={element.sim.touched} wide={Boolean(wideWidth)} width={wideWidth ?? columnWidth ?? 360} page={pageRoom ?? 600} onChange={(values) => onMoveSim?.(element.id, values)} onReport={() => onReportSim?.(element.id)} />
      </div>
    );
  }

  if ((element.kind === "map" && element.map) || (element.kind === "chart" && element.chart)) {
    return (
      <div data-omx-el={element.id} className={"omx-item omx-sketch-item omx-precise-item relative" + (wideWidth ? " is-wide" : "")} style={wideWidth ? { width: wideWidth, maxWidth: wideWidth } : undefined}>
        {element.map ? <OmegaXMap map={element.map} maxHeight={maxDrawingHeight} /> : element.chart ? <OmegaXChart chart={element.chart} maxHeight={maxDrawingHeight} /> : null}
        {circle}
      </div>
    );
  }

  if (element.kind === "incline" && element.incline) {
    const incline = element.incline;
    return (
      <div data-omx-el={element.id} className={"omx-item omx-sketch-item omx-precise-item relative" + (wideWidth ? " is-wide" : "")} style={wideWidth ? { width: wideWidth, maxWidth: wideWidth } : undefined}>
        <OmegaXIncline id={element.id} title={incline.title} angle={incline.angle} forces={incline.forces} motion={incline.motion} maxHeight={maxDrawingHeight} />
        {circle}
      </div>
    );
  }

  if (element.kind === "table" && element.table) {
    return (
      <div data-omx-el={element.id} className="omx-item omx-table-item relative">
        <OmegaXBoardTable table={element.table} />
        {circle}
      </div>
    );
  }

  if (element.kind === "diagram" && element.diagram) {
    return (
      <div data-omx-el={element.id} className="omx-item omx-diagram-item relative">
        <Diagram diagram={element.diagram} columnWidth={columnWidth ?? 360} maxHeight={Math.round((pageRoom ?? 600) * 0.94)} />
        {circle}
      </div>
    );
  }
  return null;
}

/**
 * Marker colors that read well on each surface. Yellow is the title's marker
 * and is never used on mint list cards (it turns muddy on #c9f0e9); green is
 * not used on green text. With no requested color, the element's id picks one
 * deterministically, so marks vary across the board without random flicker.
 */
/**
 * The board is a notebook, not a rainbow: the marker is yellow everywhere
 * except on the mint list cards, where yellow turns muddy and pink is used.
 * Only drawings use the full palette.
 */
function markerColorFor(element: BoardElement, requested?: OmegaXMarkColor): OmegaXMarkColor {
  // Studdy alternates yellow, mint and sky-blue markers; yellow turns muddy on a mint panel.
  const onPanel = element.box === "green" || element.box === "yellow";
  if (requested && !(requested === "yellow" && onPanel)) return requested;
  return onPanel ? "pink" : "yellow";
}

/** Circles are blue for concepts and red for mistakes and traps; nothing else. */
function circleColorFor(requested: OmegaXColor, style?: OmegaXWriteStyle): OmegaXColor {
  return requested === "red" || style === "warn" ? "red" : "blue";
}

/** A loose oval cloud of dots shown while an illustration is being painted. */

const DIAGRAM_COLORS = ["#4b9fd8", "#5f8fd0", "#e2a03f", "#3db6a6", "#9b7fd6", "#e07a8b"];

const DIAGRAM_FONT = 4.4;
/**
 * Where everything of a diagram goes. A plain chain (one thing after another) reads from left to right when the column is wide enough:
 * stacked, four boxes were taller than the board and ran behind the teacher. The slot is reserved with this same layout.
 */
function layoutDiagram(diagram: Extract<OmegaXAction, { a: "diagram" }>, columnWidth: number) {
  const levels = new Map<string, number>();
  const incoming = new Map(diagram.nodes.map((node) => [node.id, 0]));
  for (const edge of diagram.edges) incoming.set(edge.to, (incoming.get(edge.to) ?? 0) + 1);
  const roots = diagram.nodes.filter((node) => !incoming.get(node.id)).map((node) => node.id);
  const queue = (roots.length ? roots : [diagram.nodes[0].id]).map((id) => ({ id, level: 0 }));
  for (let guard = 0; queue.length && guard < 200; guard += 1) {
    const { id, level } = queue.shift()!;
    if ((levels.get(id) ?? -1) >= level) continue;
    levels.set(id, level);
    for (const edge of diagram.edges) if (edge.from === id && level < 8) queue.push({ id: edge.to, level: level + 1 });
  }
  for (const node of diagram.nodes) if (!levels.has(node.id)) levels.set(node.id, Math.max(0, ...levels.values()) + 1);
  const rows = new Map<number, string[]>();
  for (const node of diagram.nodes) {
    const level = levels.get(node.id) ?? 0;
    rows.set(level, [...(rows.get(level) ?? []), node.id]);
  }

  // Boxes are sized from their own label and the canvas grows to fit, so a
  // long label is never squeezed into an unreadable box.
  const FONT = DIAGRAM_FONT;
  const CHAR = FONT * 0.52;
  const wrap = (text: string): string[] => {
    if (text.length <= 16) return [text];
    const words = text.split(" ");
    const lines: string[] = [];
    let line = "";
    for (const word of words) {
      if ((line + " " + word).trim().length > Math.ceil(text.length / 2) && line) { lines.push(line); line = word; }
      else line = (line ? line + " " : "") + word;
    }
    if (line) lines.push(line);
    // Two lines at most, and never a lost word: what is left over stays on the second one (the box grows with it).
    return lines.length > 2 ? [lines[0], lines.slice(1).join(" ")] : lines;
  };
  const boxes = new Map(diagram.nodes.map((node) => {
    const lines = wrap(node.label);
    const width = Math.max(26, Math.max(...lines.map((line) => line.length)) * CHAR + 9);
    return [node.id, { lines, width, height: lines.length > 1 ? 17 : 12.5 }];
  }));

  const GAP = 6;
  const rowHeights = new Map<number, number>();
  const rowWidths = new Map<number, number>();
  for (const [level, ids] of rows) {
    rowHeights.set(level, Math.max(...ids.map((id) => boxes.get(id)!.height)));
    rowWidths.set(level, ids.reduce((sum, id) => sum + boxes.get(id)!.width, 0) + GAP * (ids.length - 1));
  }
  const titleOffset = diagram.title ? 11 : 2;
  const chain = [...rows.keys()].sort((first, second) => first - second).map((level) => rows.get(level)!);
  const ARROW = 11, across = chain.reduce((sum, ids) => sum + boxes.get(ids[0])!.width, 0) + ARROW * (chain.length - 1) + 4;
  // Only while its letters stay readable (4.4 units of type at 14 px or more).
  if (chain.length >= 3 && chain.every((ids) => ids.length === 1) && (4.4 * columnWidth) / across >= 14) {
    const positions = new Map<string, { x: number; y: number; w: number; h: number; lines: string[] }>(), tall = Math.max(...[...boxes.values()].map((box) => box.height));
    let x = 2;
    for (const [id] of chain) { const box = boxes.get(id)!; positions.set(id, { x: x + box.width / 2, y: titleOffset + (tall - box.height) / 2, w: box.width, h: box.height, lines: box.lines }); x += box.width + ARROW; }
    return { positions, canvas: across, height: titleOffset + tall + 3, across: true };
  }
  const canvas = Math.max(104, ...rowWidths.values()) + 4;
  const positions = new Map<string, { x: number; y: number; w: number; h: number; lines: string[] }>();
  let y = titleOffset;
  for (const level of [...rows.keys()].sort((first, second) => first - second)) {
    const ids = rows.get(level)!;
    let x = (canvas - rowWidths.get(level)!) / 2;
    for (const id of ids) {
      const box = boxes.get(id)!;
      positions.set(id, { x: x + box.width / 2, y, w: box.width, h: box.height, lines: box.lines });
      x += box.width + GAP;
    }
    y += rowHeights.get(level)! + 15;
  }
  const height = y - 15 + 3;
  return { positions, canvas, height, across: false };
}

/** Studdy-style hand-drawn flow: boxes with arrows. */
function Diagram({ diagram, columnWidth, maxHeight }: { diagram: Extract<OmegaXAction, { a: "diagram" }>; columnWidth: number; maxHeight: number }) {
  const { positions, canvas, height, across } = layoutDiagram(diagram, columnWidth);
  const markerId = "omx-arrow-" + diagram.id;
  return (
    <svg viewBox={`0 0 ${canvas} ${height}`} className="omx-diagram w-full" style={{ maxHeight }} role="img" aria-label={diagram.title || "Diagrama"}>
      <defs>
        <marker id={markerId} markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto"><path d="M0,0 L5,2.5 L0,5 z" fill="#555" /></marker>
      </defs>
      {diagram.title ? <text x="2" y="6" fontSize="5" fontWeight="700" className="omx-diagram-title">{diagram.title}</text> : null}
      {diagram.edges.map((edge, index) => {
        const from = positions.get(edge.from);
        const to = positions.get(edge.to);
        if (!from || !to) return null;
        return <path key={index} className="omx-draw" style={{ animationDelay: `${400 + index * 180}ms` }} pathLength={1} d={across ? `M ${from.x + from.w / 2} ${from.y + from.h / 2} L ${to.x - to.w / 2 - 0.8} ${to.y + to.h / 2}` : `M ${from.x} ${from.y + from.h} L ${to.x} ${to.y - 0.8}`} stroke="#555" strokeWidth="0.5" fill="none" markerEnd={`url(#${markerId})`} />;
      })}
      {diagram.nodes.map((node, index) => {
        const position = positions.get(node.id);
        if (!position) return null;
        const color = DIAGRAM_COLORS[index % DIAGRAM_COLORS.length];
        const first = position.y + (position.lines.length > 1 ? 7 : position.h / 2 + 1.7);
        return (
          <g key={node.id} className="omx-diagram-node" style={{ animationDelay: `${index * 180}ms` }}>
            <rect x={position.x - position.w / 2} y={position.y} width={position.w} height={position.h} rx="1.8" fill="#fff" stroke={color} strokeWidth="0.6" />
            {position.lines.map((line, lineIndex) => (
              <text key={lineIndex} x={position.x} y={first + lineIndex * (DIAGRAM_FONT + 1)} textAnchor="middle" fontSize={DIAGRAM_FONT} fill="#333">{line}</text>
            ))}
          </g>
        );
      })}
    </svg>
  );
}
