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

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { Keyboard, LogOut, Mic, MicOff, Pause, Play, Send, Volume2, VolumeX } from "lucide-react";
import { IllustrationImage } from "@/components/aprender/OrbyBoard";
import { createOrbyTeachingIllustration } from "@/components/aprender/orby-illustration-client";
import { OmegaXLiveVoice } from "@/components/aprender/omegax-live-voice";
import { createOmegaXLineParser, type OmegaXAction, type OmegaXClassEvent, type OmegaXColor, type OmegaXMarkColor, type OmegaXWriteStyle } from "@/lib/ai/omegax-stream-protocol";
import type { OrbyIllustrationLabel } from "@/lib/ai/orby-illustration";

type BoardElement = {
  id: string;
  kind: "title" | "write" | "image" | "diagram";
  col: number;
  style?: OmegaXWriteStyle;
  text?: string;
  marks: string[];
  markAll?: boolean;
  circle?: OmegaXColor;
  circleWords?: { words: string; color: OmegaXColor };
  markColors?: Record<string, OmegaXMarkColor>;
  image?: { status: "loading" | "ready" | "failed"; caption: string; src?: string; labels?: OrbyIllustrationLabel[] };
  diagram?: Extract<OmegaXAction, { a: "diagram" }>;
  bornAt: number;
};

// Handwriting pace: a teacher writing on a board, not a printer.
const CHAR_MS = 42;
const TITLE_CHAR_MS = 40;
const ANSWER_WAIT_MS = 10_000;
const TYPING_GRACE_MS = 4_000;
const START_SPEECH_AFTER_MS = 700;
/** Quiet time after the student's last keystroke/word before the teacher replies. */
const REPLY_AFTER_QUIET_MS = 3_200;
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

/** Best natural Spanish voice available in this browser (Edge "Online (Natural)" voices are excellent). */
function pickSpanishVoice(): SpeechSynthesisVoice | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  const voices = window.speechSynthesis.getVoices().filter((voice) => /^es(-|_|$)/i.test(voice.lang));
  const score = (voice: SpeechSynthesisVoice) =>
    (/natural|online|neural/i.test(voice.name) ? 40 : 0)
    + (/es-CO/i.test(voice.lang) ? 20 : /es-(MX|US|419)/i.test(voice.lang) ? 12 : 0)
    + (/salome|dalia|paloma|elvira|google/i.test(voice.name) ? 8 : 0)
    + (/female|mujer|salome|dalia|paloma|elvira|helena|sabina/i.test(voice.name) ? 3 : 0);
  return voices.sort((a, b) => score(b) - score(a))[0] ?? null;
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

export default function OmegaXStuddyClass({
  topic,
  title,
  subject,
  onExit,
}: {
  topic: string;
  title: string;
  subject: string;
  onExit: () => void;
}) {
  const [elements, setElements] = useState<BoardElement[]>(() => [{ id: "title", kind: "title", col: 0, text: title, marks: [], bornAt: Date.now() }]);
  const [subtitle, setSubtitle] = useState({ text: "", spoken: 0 });
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [micOn, setMicOn] = useState(false);
  const [typing, setTyping] = useState(false);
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
  const transcriptRef = useRef("");
  /** Resolves when the current line actually starts sounding; board writing waits for it. */
  const speechStartedRef = useRef<Promise<void>>(Promise.resolve());
  const elementsRef = useRef(elements);
  const currentColRef = useRef(0);
  const awaitingAnswerRef = useRef<string | null>(null);
  const answerTimerRef = useRef<number | null>(null);
  const speakingTextRef = useRef("");
  const speechEndRef = useRef<(() => void) | null>(null);
  const recognitionRef = useRef<RecognitionLike | null>(null);
  const micWantedRef = useRef(false);
  const voiceRef = useRef<SpeechSynthesisVoice | null>(null);
  const startedAtRef = useRef(Date.now());
  const boardRef = useRef<HTMLDivElement | null>(null);
  const failuresRef = useRef(0);
  const lastTypedAtRef = useRef(0);
  const circlesInBlockRef = useRef(0);
  const imagesExhaustedRef = useRef(false);
  const runIdRef = useRef(0);
  // Natural voice pipeline: each sentence's audio is generated as soon as its
  // line arrives, two at a time, so it is ready when the teacher reaches it.
  const audioCacheRef = useRef(new WeakMap<object, Promise<Blob | null>>());
  const ttsActiveRef = useRef(0);
  const ttsWaitersRef = useRef<Array<() => void>>([]);
  const naturalVoiceRef = useRef<"on" | "off">("on");
  const naturalVoiceCooldownRef = useRef(0);
  const currentAudioRef = useRef<HTMLAudioElement | null>(null);
  const lastSpeechRef = useRef<Promise<void>>(Promise.resolve());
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
  const [portalReady, setPortalReady] = useState(false);
  useEffect(() => { setPortalReady(true); }, []);

  useEffect(() => { elementsRef.current = elements; }, [elements]);

  // ── Layout: columns sized to the screen, camera pans to the newest one ──
  useEffect(() => {
    const measure = () => setViewport({ width: window.innerWidth, height: window.innerHeight });
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);
  // Studdy page flow: columns fill top-to-bottom; when the screen's columns
  // are full, a new "page" starts below at the left and the camera scrolls
  // down to it (left ↓, right ↓, right ↓, then left again further down…).
  const columnWidth = Math.round(Math.min(540, Math.max(300, viewport.width * (viewport.width < 768 ? 0.86 : 0.3))));
  const columnGap = viewport.width < 768 ? 28 : 52;
  const sidePadding = viewport.width < 768 ? 18 : 48;
  const topPadding = viewport.width < 768 ? 64 : 72;
  const columnsPerPage = Math.max(1, Math.floor((viewport.width - sidePadding * 2 + columnGap) / (columnWidth + columnGap)));
  const [pageHeight, setPageHeight] = useState(600);
  const columnCount = Math.max(1, ...elements.map((element) => element.col + 1));
  const pageCount = Math.ceil(columnCount / columnsPerPage);
  const columnLeft = (col: number) => sidePadding + (col % columnsPerPage) * (columnWidth + columnGap);
  const columnTop = (col: number) => Math.floor(col / columnsPerPage) * pageHeight + topPadding;

  useLayoutEffect(() => {
    const board = boardRef.current;
    if (board) setPageHeight(board.clientHeight);
  }, [viewport]);

  // When the newest element overflows its column, move it to the next column.
  useLayoutEffect(() => {
    const board = boardRef.current;
    if (!board) return;
    const column = board.querySelector<HTMLElement>(`[data-omx-col="${currentColRef.current}"]`);
    if (!column) return;
    const available = pageHeight - topPadding - 28;
    const items = Array.from(column.querySelectorAll<HTMLElement>("[data-omx-el]"));
    if (items.length < 2) return;
    const last = items[items.length - 1];
    if (last.offsetTop + last.offsetHeight > available) {
      const movedId = last.dataset.omxEl;
      currentColRef.current += 1;
      const nextCol = currentColRef.current;
      setElements((current) => current.map((element) => element.id === movedId ? { ...element, col: nextCol } : element));
    }
  }, [elements, pageHeight, topPadding]);

  // Camera: when writing starts on a new page, scroll down to it.
  const activePage = Math.floor((columnCount - 1) / columnsPerPage);
  useEffect(() => {
    const board = boardRef.current;
    if (!board) return;
    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    board.scrollTo({ top: activePage * pageHeight, behavior: reducedMotion ? "auto" : "smooth" });
  }, [activePage, pageHeight]);

  // ── Speech ──
  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    const choose = () => { voiceRef.current = pickSpanishVoice(); };
    choose();
    window.speechSynthesis.addEventListener("voiceschanged", choose);
    return () => window.speechSynthesis.removeEventListener("voiceschanged", choose);
  }, []);

  const fetchVoice = useCallback(async (text: string): Promise<Blob | null> => {
    // 1) Gemini Live voice. A dead, stuck or GoAway'd session is replaced and the
    //    line is read again on the fresh session (up to two attempts).
    const started = performance.now();
    const openLive = () => {
      const pending = OmegaXLiveVoice.connect();
      liveAllRef.current.add(pending);
      return { pending, createdAt: Date.now() };
    };
    /**
     * A session kept open with nothing to read is closed by Google after about
     * two minutes ("client inactivity"), which happens whenever the class waits
     * for the student. Anything near that age is dropped for a fresh session.
     */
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
    // Lines are read strictly one at a time, in the order they were requested.
    const requestedIn = generationRef.current;
    if (liveBusyRef.current) await new Promise<void>((resolve) => liveWaitersRef.current.push(resolve));
    liveBusyRef.current = true;
    try {
      // The student interrupted after this line was requested: it will never be
      // played, so do not spend a voice session (and delay the answer) on it.
      if (requestedIn !== generationRef.current) return null;
      for (let attempt = 0; attempt < 2 && !stoppedRef.current; attempt += 1) {
        const pending = takeLive();
        const live = await pending;
        liveAllRef.current.delete(pending);
        if (!live?.alive) { live?.close(); continue; }
        const blob = await live.read(toSpokenSpanish(text));
        live.close();
        if (blob) {
          console.info("[OmegaX Voice] GEMINI_LIVE line ready.", { generationMs: Math.round(performance.now() - started), attempt });
          voiceEngineRef.current = "live";
          return blob;
        }
      }
    } finally {
      liveBusyRef.current = false;
      const waiter = liveWaitersRef.current.shift();
      if (waiter) liveBusyRef.current = true;
      waiter?.();
    }
    // Live never connected in this class: Gemini TTS, then the browser.
    if (voiceEngineRef.current === "live") {
      console.warn("[OmegaX Voice] GEMINI_LIVE could not read this line after reconnecting.");
    }
    // 2) Gemini TTS, 3) browser voice (in speak()).
    if (naturalVoiceRef.current === "off" || Date.now() < naturalVoiceCooldownRef.current) return null;
    if (ttsActiveRef.current >= 2) await new Promise<void>((resolve) => ttsWaitersRef.current.push(resolve));
    ttsActiveRef.current += 1;
    try {
      const response = await fetch("/api/orby/voice-speech", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: toSpokenSpanish(text), persona: "omegax-class" }),
        signal: AbortSignal.timeout(9_000),
      });
      if (!response.ok) {
        const payload = await response.clone().json().catch(() => ({})) as { code?: unknown; error?: unknown };
        console.warn("[OmegaX Voice] Natural voice unavailable:", response.status, payload.code, payload.error);
        if (response.status === 403 || response.status === 503) naturalVoiceRef.current = "off";
        else if (response.status === 429) {
          // Daily free quota gone: stop trying for this class; per-minute limit: short pause.
          if (payload.code === "FREE_TIER_TTS_QUOTA_EXCEEDED") naturalVoiceRef.current = "off";
          else naturalVoiceCooldownRef.current = Date.now() + 20_000;
        }
        return null;
      }
      const blob = await response.blob();
      if (blob.size > 1_000) return blob;
    } catch {
      // Falls through to the last Live attempt below.
    } finally {
      ttsActiveRef.current -= 1;
      ttsWaitersRef.current.shift()?.();
    }
    // Both voices failed for this line. Rather than leaving the class mute with
    // subtitles running, give Live one last try on a brand-new session.
    const lastChance = await OmegaXLiveVoice.connect();
    if (lastChance) {
      const blob = await lastChance.read(toSpokenSpanish(text));
      lastChance.close();
      if (blob) { voiceEngineRef.current = "live"; return blob; }
    }
    console.warn("[OmegaX Voice] No audio for this line from any voice.");
    return null;
  }, []);

  const prefetchVoice = useCallback((action: object, text: string) => {
    if (!audioCacheRef.current.has(action)) audioCacheRef.current.set(action, fetchVoice(text));
  }, [fetchVoice]);

  const speakWithBrowser = useCallback((text: string, resolve: () => void) => {
    if (!("speechSynthesis" in window)) {
      const timer = window.setTimeout(resolve, Math.max(1_200, text.length * 55));
      speechEndRef.current = () => { window.clearTimeout(timer); resolve(); };
      return;
    }
    const utterance = new SpeechSynthesisUtterance(toSpokenSpanish(text));
    utterance.lang = voiceRef.current?.lang ?? "es-CO";
    if (voiceRef.current) utterance.voice = voiceRef.current;
    utterance.rate = 1.08;
    utterance.pitch = 1.05;
    let settled = false;
    // Some browsers occasionally never fire onend; never let that freeze the class.
    const safety = window.setTimeout(() => done(), Math.max(8_000, text.length * 140));
    const done = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(safety);
      resolve();
    };
    utterance.onboundary = (event) => setSubtitle((current) => current.text === text ? { text, spoken: Math.min(text.length, event.charIndex + (event.charLength || 0)) } : current);
    utterance.onend = done;
    utterance.onerror = done;
    speechEndRef.current = () => { window.speechSynthesis.cancel(); done(); };
    window.speechSynthesis.speak(utterance);
  }, []);

  /** Speaks one line: natural voice when its audio is ready, browser voice otherwise. */
  const speak = useCallback((text: string, audio?: Promise<Blob | null>, record = true, naturalOnly = false) => new Promise<void>((resolve) => {
    speakingTextRef.current = text;
    let markStarted: () => void = () => undefined;
    speechStartedRef.current = new Promise<void>((done) => { markStarted = done; });
    window.setTimeout(() => markStarted(), 30_000);
    setSubtitle({ text, spoken: 0 });
    if (record) transcriptRef.current = (transcriptRef.current + "\nProfe: " + text).slice(-6_000);
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      markStarted();
      speechEndRef.current = null;
      currentAudioRef.current = null;
      setSubtitle((current) => current.text === text ? { text, spoken: text.length } : current);
      resolve();
    };
    if (mutedRef.current) {
      // Muted: keep the class moving at reading speed.
      markStarted();
      const timer = window.setTimeout(finish, Math.max(1_200, text.length * 55));
      speechEndRef.current = () => { window.clearTimeout(timer); finish(); };
      return;
    }
    speechEndRef.current = finish;
    // Live resolves each line by itself (audio, or null after its own short
    // timeout and one retry), so the player waits for it rather than racing a
    // timer; the cap only covers a provider that never answers at all.
    const timeout = new Promise<null>((done) => window.setTimeout(() => done(null), 15_000));
    void Promise.race([audio ?? Promise.resolve(null), naturalOnly ? new Promise<null>((done) => window.setTimeout(() => done(null), 150)) : timeout]).then((blob) => {
      if (settled) return;
      if (!blob) {
        // A quick reaction is only worth it in the natural voice; skip it otherwise.
        if (naturalOnly) { setSubtitle({ text: "", spoken: 0 }); finish(); return; }
        // Never switch to the generic browser voice mid-class: show the line
        // as subtitles at speaking pace; Live reconnects for the next line.
        console.warn("[OmegaX Voice] No Gemini audio for this line; subtitles only (browser voice disabled).");
        markStarted();
        const started = Date.now();
        const total = Math.max(1_500, text.length * 62);
        const tick = window.setInterval(() => setSubtitle((current) => current.text === text ? { text, spoken: Math.min(text.length, Math.round(text.length * (Date.now() - started) / total)) } : current), 120);
        const timer = window.setTimeout(() => { window.clearInterval(tick); finish(); }, total);
        speechEndRef.current = () => { window.clearInterval(tick); window.clearTimeout(timer); finish(); };
        return;
      }
      const url = URL.createObjectURL(blob);
      const player = new Audio(url);
      currentAudioRef.current = player;
      player.playbackRate = 1.05;
      const cleanup = () => { URL.revokeObjectURL(url); finish(); };
      player.ontimeupdate = () => {
        if (player.duration > 0) setSubtitle((current) => current.text === text ? { text, spoken: Math.round(text.length * Math.min(1, player.currentTime / player.duration)) } : current);
      };
      player.onplaying = () => markStarted();
      player.onended = cleanup;
      player.onerror = () => {
        console.error("[OmegaX Voice] Audio decode/playback error.", { code: player.error?.code, size: blob.size, type: blob.type });
        URL.revokeObjectURL(url);
        finish();
      };
      speechEndRef.current = () => { player.pause(); cleanup(); };
      void player.play().catch((reason) => {
        console.error("[OmegaX Voice] play() rejected.", { name: reason instanceof Error ? reason.name : String(reason) });
        // Autoplay restriction: retry once shortly instead of switching voices.
        window.setTimeout(() => { void player.play().catch(() => { URL.revokeObjectURL(url); finish(); }); }, 300);
      });
    });
  }), [speakWithBrowser]);

  const stopSpeech = useCallback(() => {
    currentAudioRef.current?.pause();
    speechEndRef.current?.();
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  }, []);

  // ── Board operations ──
  const addElement = useCallback((element: Omit<BoardElement, "col" | "marks" | "bornAt"> & { marks?: string[] }) => {
    setElements((current) => {
      const existing = current.find((item) => item.id === element.id);
      // Same id again = the teacher keeps developing that drawing in place
      // (new diagram nodes animate in; earlier ones stay).
      if (existing) return current.map((item) => item.id === element.id ? { ...existing, ...element, marks: existing.marks, col: existing.col } : item);
      return [...current, { marks: [], ...element, col: currentColRef.current, bornAt: Date.now() }];
    });
  }, []);

  const updateElement = useCallback((id: string, patch: (element: BoardElement) => BoardElement) => {
    setElements((current) => current.map((element) => element.id === id ? patch(element) : element));
  }, []);

  const boardSummary = useCallback(() => elementsRef.current
    .slice(-40)
    .map((element) => element.id + ": " + (element.text ?? element.image?.caption ?? element.diagram?.title ?? "").replace(/\s+/g, " ").slice(0, 90))
    .join("\n"), []);

  // ── Streaming blocks ──
  const wake = useCallback(() => {
    const resolve = wakeRef.current;
    wakeRef.current = null;
    resolve?.();
  }, []);

  const requestBlock = useCallback(async (event: OmegaXClassEvent, message?: string) => {
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    streamOpenRef.current = true;
    const generation = generationRef.current;
    circlesInBlockRef.current = 0;
    try {
      const response = await fetch("/api/orby/studdy-stream", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          topic,
          title,
          event,
          message,
          transcript: transcriptRef.current,
          board: boardSummary(),
          lastQuestion: awaitingAnswerRef.current ?? undefined,
          blockIndex: blockIndexRef.current,
        }),
      });
      if (!response.ok || !response.body) {
        const payload = await response.json().catch(() => ({})) as { error?: unknown };
        throw new Error(typeof payload.error === "string" ? payload.error : "No pude continuar la clase.");
      }
      if (event === "start" || event === "continue") blockIndexRef.current += 1;
      let providerError = "";
      const parser = createOmegaXLineParser((action) => {
        if (generation !== generationRef.current) return;
        if (action.a === "say" || action.a === "ask") prefetchVoice(action, action.text);
        queueRef.current.push(action);
        wake();
      });
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        if (chunk.includes("\"error\"")) {
          const line = chunk.split("\n").find((item) => item.includes("\"error\""));
          try {
            const parsed = JSON.parse(line ?? "{}") as { error?: unknown; detail?: unknown };
            if (typeof parsed.error === "string") providerError = parsed.error;
            if (typeof parsed.detail === "string") console.warn("[OmegaX Class] Model error (retrying):", parsed.detail);
          } catch { providerError = "provider"; }
        }
        parser.push(chunk);
      }
      parser.end();
      if (providerError) throw new Error(providerError === "quota"
        ? "Se agotó la cuota gratuita del modelo. Reintentando…"
        : "Conectando con el profe…");
      failuresRef.current = 0;
      setError("");
    } catch (caught) {
      if (controller.signal.aborted) return;
      failuresRef.current += 1;
      const attempt = failuresRef.current;
      setError(caught instanceof Error ? caught.message : "Conectando con el profe…");
      // The class starts and continues on its own: retry with backoff, never
      // wait for the student to type just because the model hiccuped.
      if (attempt <= 6 && !stoppedRef.current) {
        const retryGeneration = generationRef.current;
        window.setTimeout(() => {
          if (stoppedRef.current || retryGeneration !== generationRef.current || streamOpenRef.current) return;
          void requestBlock(event === "student" ? "student" : event === "start" && !transcriptRef.current ? "start" : "continue", message);
        }, Math.min(15_000, 1_500 * 2 ** (attempt - 1)));
      } else if (attempt > 6) {
        setError("No pude conectar con el modelo. Revisa la terminal (npm run dev) para ver el motivo.");
      }
    } finally {
      if (requestRef.current === controller) {
        requestRef.current = null;
        streamOpenRef.current = false;
        wake();
      }
    }
  }, [boardSummary, prefetchVoice, title, topic, wake]);

  const clearAnswerTimer = useCallback(() => {
    if (answerTimerRef.current !== null) window.clearTimeout(answerTimerRef.current);
    answerTimerRef.current = null;
  }, []);

  /**
   * The student spoke or typed: the teacher stops at once, then takes ~3 s to
   * take in the WHOLE message (more typing or speech extends it) before replying.
   */
  const pendingMessageRef = useRef("");
  const replyTimerRef = useRef<number | null>(null);
  const interrupt = useCallback((message: string, quietMs = REPLY_AFTER_QUIET_MS) => {
    const clean = message.trim().slice(0, 600);
    if (!clean) return;
    generationRef.current += 1;
    requestRef.current?.abort();
    queueRef.current = [];
    clearAnswerTimer();
    stopSpeech();
    setSubtitle({ text: "", spoken: 0 });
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
      const full = pendingMessageRef.current.slice(0, 600);
      pendingMessageRef.current = "";
      transcriptRef.current = (transcriptRef.current + "\nEstudiante: " + full).slice(-6_000);
      awaitingAnswerRef.current = null;
      void requestBlock("student", full);
      wake();
    };
    if (replyTimerRef.current !== null) window.clearTimeout(replyTimerRef.current);
    replyTimerRef.current = window.setTimeout(reply, quietMs);
    wake();
  }, [clearAnswerTimer, requestBlock, stopSpeech, wake]);

  // ── Sequencer: executes actions in order, speech and drawing together ──
  useEffect(() => {
    stoppedRef.current = false;
    startedAtRef.current = Date.now();
    // Dev StrictMode mounts effects twice: only the newest run loop may act.
    const runId = ++runIdRef.current;
    const alive = () => !stoppedRef.current && runIdRef.current === runId;
    void requestBlock("start");
    lastSpeechRef.current = Promise.resolve();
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

    const run = async () => {
      // The title writes itself while the first block and the voice are already
      // being prepared, so the class starts speaking right after it lands.
      await wait(Array.from(title).length * TITLE_CHAR_MS + START_SPEECH_AFTER_MS);
      while (alive()) {
        if (pausedRef.current) {
          await new Promise<void>((resolve) => { wakeRef.current = resolve; });
          continue;
        }
        const action = queueRef.current.shift();
        if (!action) {
          await lastSpeechRef.current;
          if (!alive()) break;
          if (queueRef.current.length) continue;
          if (!streamOpenRef.current && !awaitingAnswerRef.current && failuresRef.current === 0) {
            setStatus("");
            void requestBlock("continue");
          }
          await new Promise<void>((resolve) => { wakeRef.current = resolve; });
          continue;
        }
        const generation = generationRef.current;
        switch (action.a) {
          case "say": {
            await lastSpeechRef.current;
            if (generation !== generationRef.current) break;
            lastSpeechRef.current = speak(action.text, audioCacheRef.current.get(action));
            // Ask for the next block early so there is no silence between blocks.
            const remainingSpeech = queueRef.current.filter((item) => item.a === "say" || item.a === "ask").length;
            if (remainingSpeech <= 1 && !streamOpenRef.current && !awaitingAnswerRef.current && !queueRef.current.some((item) => item.a === "ask")) {
              void requestBlock("continue");
            }
            break;
          }
          case "ask": {
            await lastSpeechRef.current;
            if (generation !== generationRef.current) break;
            awaitingAnswerRef.current = action.text;
            lastSpeechRef.current = speak(action.text, audioCacheRef.current.get(action));
            await lastSpeechRef.current;
            if (generation !== generationRef.current) break;
            setStatus("Te toca: responde con el micrófono o escribiendo");
            clearAnswerTimer();
            const armAnswerTimer = (delay: number) => {
            answerTimerRef.current = window.setTimeout(() => {
              answerTimerRef.current = null;
              if (awaitingAnswerRef.current !== action.text || pausedRef.current) return;
              // Still typing (or just typed): give a few more seconds.
              if (Date.now() - lastTypedAtRef.current < TYPING_GRACE_MS) { armAnswerTimer(TYPING_GRACE_MS); return; }
              setStatus("");
              // The request body captures lastQuestion synchronously before this reset.
              void requestBlock("no-answer");
              awaitingAnswerRef.current = null;
            }, delay);
            };
            armAnswerTimer(ANSWER_WAIT_MS);
            break;
          }
          case "write":
            await speechStartedRef.current;
            if (generation !== generationRef.current) break;
            addElement({ id: action.id, kind: "write", style: action.style, text: action.text });
            await waitForBoard(writeDuration(action.text) + 120, generation);
            break;
          case "circle": {
            const target = elementsRef.current.find((element) => element.id === action.target);
            if (!target || target.kind !== "write" || circlesInBlockRef.current >= 2) break;
            // Studdy circles the key WORDS inside the written theory, not the whole note.
            const words = action.words && (target.text ?? "").toLocaleLowerCase("es").includes(action.words.toLocaleLowerCase("es")) ? action.words : "";
            if (words) {
              circlesInBlockRef.current += 1;
              updateElement(action.target, (element) => ({ ...element, circleWords: { words, color: action.color } }));
              await waitForBoard(650, generation);
              break;
            }
            const circleable = (target.text ?? "").length <= 32;
            if (!circleable) {
              updateElement(action.target, (element) => ({ ...element, markAll: element.markAll || (element.text ?? "").length <= 60 }));
              break;
            }
            circlesInBlockRef.current += 1;
            updateElement(action.target, (element) => ({ ...element, circle: action.color }));
            await waitForBoard(650, generation);
            break;
          }
          case "highlight":
            updateElement(action.target, (element) => action.words
              ? { ...element, marks: [...element.marks, action.words], markColors: { ...element.markColors, [action.words]: action.color ?? "yellow" } }
              : { ...element, markAll: true });
            await waitForBoard(600, generation);
            break;
          case "image": {
            // Daily free image quota gone: keep teaching with notes and diagrams.
            if (imagesExhaustedRef.current) break;
            // The drawing appears once the teacher has introduced it, not before she speaks.
            await speechStartedRef.current;
            await waitForBoard(1_500, generation);
            if (generation !== generationRef.current) break;
            addElement({ id: action.id, kind: "image", image: { status: "loading", caption: action.caption } });
            const elementId = action.id;
            const generateImage = () => createOrbyTeachingIllustration({
              assistantName: "OmegaX",
              subject,
              topic,
              prompt: action.prompt,
              context: action.caption,
              signal: new AbortController().signal,
              scene: action.scene,
              labels: action.labels,
              fast: true,
              persist: false,
              boardColor: [255, 253, 248],
            });
            // One retry: transient provider errors should not leave a caption with no drawing.
            void generateImage()
              .catch((first) => {
                const message = first instanceof Error ? first.message : String(first);
                if (/cuota|quota/i.test(message)) throw first;
                console.warn("[OmegaX Image] First attempt failed, retrying:", message);
                return new Promise((resolve) => window.setTimeout(resolve, 1_200)).then(generateImage);
              })
              .then(({ imagePath, labels }) => updateElement(elementId, (element) => ({
                ...element,
                image: { status: "ready", caption: element.image?.caption ?? "", src: imagePath, labels },
              })))
              .catch((failure) => {
                const message = failure instanceof Error ? failure.message : String(failure);
                if (/cuota|quota/i.test(message)) imagesExhaustedRef.current = true;
                console.warn("[OmegaX Image] Could not generate the drawing:", message);
                updateElement(elementId, (element) => ({ ...element, image: { status: "failed", caption: element.image?.caption ?? "" } }));
              });
            await waitForBoard(400, generation);
            break;
          }
          case "diagram":
            await speechStartedRef.current;
            if (generation !== generationRef.current) break;
            addElement({ id: action.id, kind: "diagram", diagram: action });
            await waitForBoard(900 + action.nodes.length * 180, generation);
            break;
          case "newcol":
            if (elementsRef.current.some((element) => element.col === currentColRef.current)) currentColRef.current += 1;
            break;
        }
      }
    };
    void run();
    return () => {
      if (replyTimerRef.current !== null) window.clearTimeout(replyTimerRef.current);
      for (const pending of liveAllRef.current) void pending.then((voice) => voice?.close());
      liveAllRef.current.clear();
      livePoolRef.current = [];
      stoppedRef.current = true;
      requestRef.current?.abort();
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
    if (next) {
      currentAudioRef.current?.pause();
      if ("speechSynthesis" in window) window.speechSynthesis.pause();
    } else {
      void currentAudioRef.current?.play().catch(() => undefined);
      if ("speechSynthesis" in window) window.speechSynthesis.resume();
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
    recognition.onresult = (event) => {
      let interim = "";
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index];
        if (result.isFinal) pendingFinal += " " + result[0].transcript;
        else interim += result[0].transcript;
      }
      const heard = normalizeForEcho(pendingFinal + " " + interim);
      const teacher = normalizeForEcho(speakingTextRef.current);
      // Ignore the microphone hearing the teacher's own voice.
      const isEcho = heard.length > 0 && teacher.includes(heard.slice(0, Math.min(40, heard.length)));
      if (!isEcho && heard.trim()) lastTypedAtRef.current = Date.now();
      if (!isEcho && heard.split(" ").length >= 2 && speechEndRef.current) stopSpeech();
      const finalText = pendingFinal.trim();
      if (finalText && !normalizeForEcho(speakingTextRef.current).includes(normalizeForEcho(finalText))) {
        pendingFinal = "";
        interrupt(finalText);
      } else if (finalText) {
        pendingFinal = "";
      }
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
    event.preventDefault();
    const message = draft.trim();
    if (!message) return;
    setDraft("");
    // Enter means the message is complete: a short beat, then the answer.
    interrupt(message, 1_200);
  }

  function exitClass() {
    stoppedRef.current = true;
    micWantedRef.current = false;
    recognitionRef.current?.abort();
    requestRef.current?.abort();
    stopSpeech();
    onExit();
  }

  const columns = useMemo(() => {
    const grouped: BoardElement[][] = Array.from({ length: columnCount }, () => []);
    for (const element of elements) grouped[Math.min(element.col, columnCount - 1)].push(element);
    return grouped;
  }, [elements, columnCount]);

  const spokenPart = subtitle.text.slice(0, subtitle.spoken);

  // Full screen above the site navbar (z 1000), like Studdy. Portaled to <body>
  // so no parent stacking context can put the board under the header.
  if (!portalReady) return null;
  return createPortal(
    <div className="omx-class fixed inset-0 z-[2000] flex flex-col bg-[#fffdf8]" role="dialog" aria-label={"Clase: " + title}>
      <div ref={boardRef} className="omx-board relative min-h-0 flex-1 overflow-y-auto overflow-x-hidden">
        <div className="omx-pages relative" style={{ height: pageCount * pageHeight }}>
          {columns.map((column, columnIndex) => (
            <div
              key={columnIndex}
              data-omx-col={columnIndex}
              className="omx-column absolute flex flex-col gap-5"
              style={{ width: columnWidth, left: columnLeft(columnIndex), top: columnTop(columnIndex) }}
            >
              {column.map((element) => <BoardItem key={element.id} element={element} />)}
            </div>
          ))}
        </div>
      </div>

      <div className="omx-subtitle pointer-events-none" aria-live="polite">
        {spokenPart ? <p><span className="omx-spoken">{spokenPart}</span></p> : null}
        {status ? <p className="omx-status">{status}</p> : null}
        {error ? <p className="omx-error">{error}</p> : null}
      </div>

      <div className="omx-controls">
        <div className="flex items-center gap-2">
          <button type="button" onClick={exitClass} aria-label="Salir de la clase" className="omx-btn"><LogOut size={18} /></button>
          <button type="button" onClick={togglePause} aria-label={paused ? "Continuar la clase" : "Pausar la clase"} className="omx-btn">{paused ? <Play size={18} /> : <Pause size={18} />}</button>
          <button type="button" onClick={toggleMute} aria-label={muted ? "Activar voz" : "Silenciar voz"} className="omx-btn">{muted ? <VolumeX size={18} /> : <Volume2 size={18} />}</button>
        </div>
        <div className="flex items-center gap-2">
          {typing ? (
            <form onSubmit={submitDraft} className="omx-input">
              <input autoFocus value={draft} onChange={(event) => { lastTypedAtRef.current = Date.now(); setDraft(event.target.value); }} placeholder="Pregúntale algo al profe…" maxLength={600} />
              <button type="submit" aria-label="Enviar"><Send size={16} /></button>
            </form>
          ) : null}
          <button type="button" onClick={() => setTyping((current) => !current)} aria-label="Escribir al profe" className="omx-btn"><Keyboard size={18} /></button>
          <button type="button" onClick={toggleMic} aria-label={micOn ? "Apagar micrófono" : "Hablar con el profe"} className={"omx-mic" + (micOn ? " is-on" : "")}>{micOn ? <Mic size={22} /> : <MicOff size={22} />}</button>
        </div>
      </div>
    </div>,
    document.body,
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

function renderMarked(text: string, marks: string[], perChar: number, startDelay: number, circled?: { words: string; color: OmegaXColor }, bornAt = Date.now(), markColors?: Record<string, OmegaXMarkColor>) {
  // Re-renders (a circle or highlight added later) must not re-type shown text.
  const elapsed = Date.now() - bornAt;
  // Split into marked / unmarked segments, then reveal character by character.
  const lowered = text.toLocaleLowerCase("es");
  const ranges: Array<[number, number]> = [];
  const rangeKinds = new Map<number, "mark" | "circle">();
  for (const mark of marks) {
    const index = lowered.indexOf(mark.toLocaleLowerCase("es"));
    if (index >= 0) { ranges.push([index, index + mark.length]); rangeKinds.set(index, "mark"); }
  }
  if (circled) {
    const index = lowered.indexOf(circled.words.toLocaleLowerCase("es"));
    if (index >= 0) { ranges.push([index, index + circled.words.length]); rangeKinds.set(index, "circle"); }
  }
  ranges.sort((a, b) => a[0] - b[0]);
  const segments: Array<{ text: string; marked: boolean; circle?: boolean; start: number }> = [];
  let cursor = 0;
  for (const [start, end] of ranges) {
    if (start < cursor) continue;
    if (start > cursor) segments.push({ text: text.slice(cursor, start), marked: false, start: cursor });
    const kind = rangeKinds.get(start);
    segments.push({ text: text.slice(start, end), marked: kind === "mark", circle: kind === "circle", start });
    cursor = end;
  }
  if (cursor < text.length) segments.push({ text: text.slice(cursor), marked: false, start: cursor });
  return segments.map((segment, segmentIndex) => {
    const chars = Array.from(segment.text).map((char, index) => (
      char === "\n"
        ? <br key={index} />
        : startDelay + (segment.start + index) * perChar <= elapsed
          ? <span key={index}>{char}</span>
          : <span key={index} className="omx-char" style={{ animationDelay: `${startDelay + (segment.start + index) * perChar - elapsed}ms` }}>{char}</span>
    ));
    if (segment.circle && circled) return <span key={segmentIndex} className="omx-circle-word">{chars}<CircleMark color={circled.color} tight /></span>;
    const markColor = segment.marked ? markColors?.[segment.text] : undefined;
    return segment.marked
      ? <mark key={segmentIndex} className={"omx-mark" + (markColor && markColor !== "yellow" ? " omx-mark-" + markColor : "")}>{chars}</mark>
      : <span key={segmentIndex}>{chars}</span>;
  });
}

function BoardItem({ element }: { element: BoardElement }) {
  const circle = element.circle ? <CircleMark color={element.circle} /> : null;

  if (element.kind === "title") {
    const duration = writeDuration(element.text ?? "", TITLE_CHAR_MS);
    return (
      <div data-omx-el={element.id} className="omx-item relative">
        <h1 className="omx-title" style={{ ["--omx-marker-delay"]: `${duration + 80}ms` } as CSSProperties}>
          {renderMarked(element.text ?? "", [], TITLE_CHAR_MS, 0, undefined, element.bornAt)}
        </h1>
      </div>
    );
  }

  if (element.kind === "write") {
    return (
      <div data-omx-el={element.id} className={"omx-item relative omx-style-" + (element.style ?? "text") + (element.markAll ? " omx-mark-all" : "") + (element.circle || element.circleWords ? " omx-circled" : "")}>
        <p className="omx-write">{renderMarked(element.text ?? "", element.marks, CHAR_MS, 0, element.circleWords, element.bornAt, element.markColors)}</p>
        {circle}
      </div>
    );
  }

  if (element.kind === "image") {
    const image = element.image;
    if (!image || image.status === "failed") {
      return image?.caption ? (
        <div data-omx-el={element.id} className="omx-item relative omx-style-text"><p className="omx-write">{image.caption}</p>{circle}</div>
      ) : <div data-omx-el={element.id} className="hidden" />;
    }
    return (
      <div data-omx-el={element.id} className="omx-item relative omx-image">
        {image.status === "loading" ? (
          <div className="omx-image-loading" aria-label={"Dibujando: " + image.caption}>
            {Array.from({ length: 42 }, (_, index) => <span key={index} style={{ animationDelay: `${(index % 7) * 90 + Math.floor(index / 7) * 60}ms` }} />)}
          </div>
        ) : (
          // A definite box: the illustration renderer fills its parent's height.
          <div className="orby-board omx-image-ready" style={{ aspectRatio: image.labels?.length ? "100 / 52" : "4 / 3" }}>
            <IllustrationImage visual={{ type: "image", title: image.caption, src: image.src ?? "", alt: image.caption || "Ilustración de la clase", ...(image.labels?.length ? { labels: image.labels } : {}) }} />
          </div>
        )}
        {circle}
      </div>
    );
  }

  if (element.kind === "diagram" && element.diagram) {
    return (
      <div data-omx-el={element.id} className="omx-item omx-diagram-item relative">
        <Diagram diagram={element.diagram} />
        {circle}
      </div>
    );
  }
  return null;
}

const DIAGRAM_COLORS = ["#4b9fd8", "#5f8fd0", "#e2a03f", "#3db6a6", "#9b7fd6", "#e07a8b"];

/** Studdy-style hand-drawn flow: layered top-down boxes with arrows. */
function Diagram({ diagram }: { diagram: Extract<OmegaXAction, { a: "diagram" }> }) {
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
  const FONT = 4.4;
  const CHAR = FONT * 0.52;
  const label = (id: string) => diagram.nodes.find((node) => node.id === id)?.label ?? "";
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
    return lines.slice(0, 2);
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
  const canvas = Math.max(104, ...rowWidths.values()) + 4;
  const titleOffset = diagram.title ? 11 : 2;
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
  const markerId = "omx-arrow-" + diagram.id;
  return (
    <svg viewBox={`0 0 ${canvas} ${height}`} className="omx-diagram w-full" role="img" aria-label={diagram.title || "Diagrama"}>
      <defs>
        <marker id={markerId} markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto"><path d="M0,0 L5,2.5 L0,5 z" fill="#555" /></marker>
      </defs>
      {diagram.title ? <text x="2" y="6" fontSize="5" fontWeight="700" className="omx-diagram-title">{diagram.title}</text> : null}
      {diagram.edges.map((edge, index) => {
        const from = positions.get(edge.from);
        const to = positions.get(edge.to);
        if (!from || !to) return null;
        return <path key={index} className="omx-draw" style={{ animationDelay: `${400 + index * 180}ms` }} pathLength={1} d={`M ${from.x} ${from.y + from.h} L ${to.x} ${to.y - 0.8}`} stroke="#555" strokeWidth="0.5" fill="none" markerEnd={`url(#${markerId})`} />;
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
              <text key={lineIndex} x={position.x} y={first + lineIndex * (FONT + 1)} textAnchor="middle" fontSize={FONT} fill="#333">{line}</text>
            ))}
          </g>
        );
      })}
    </svg>
  );
}
