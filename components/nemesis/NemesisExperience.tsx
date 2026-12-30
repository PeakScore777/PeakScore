"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { NemesisAudio } from "@/lib/nemesis/audio";
import { completeBeat, createCampaign, markIntroDone, pendingCase, setEmotion } from "@/lib/nemesis/campaign";
import { CampaignStore, type FetchLike, type SaveStatus } from "@/lib/nemesis/persistence";
import { probeGpu } from "@/lib/nemesis/probe";
import { chooseTier, classifyDevice, lowerTier, tierFromProbe, type QualityTier } from "@/lib/nemesis/quality";
import { RecordedVoice } from "@/lib/nemesis/recorded";
import { SpeechEngine } from "@/lib/nemesis/speech";
import type { CampaignState, NemesisEmotion } from "@/lib/nemesis/types";
import Lobby from "./Lobby";
import { RoomHud, type RoomSettings } from "./RoomHud";
import type { DirectorTask } from "@/lib/nemesis/director";
import type { StageControl, StageHud, StageInput, TaskStage } from "./three/RoomStage";
import styles from "./Room.module.css";

const RoomStage = dynamic(() => import("./three/RoomStage"), { ssr: false });
const Debate = dynamic(() => import("./Debate"), { ssr: false });
const CasePanel = dynamic(() => import("./CasePanel"), { ssr: false });

type Screen = "lobby" | "room";
type OpenTask = { stage: TaskStage; kind: "case"; id: string } | { stage: TaskStage; kind: "debates" } | { stage: TaskStage; kind: "lab" };
/** The laboratory (app/dev/nemesis/live-lab) puts its own panel in the same room. The campaign never passes it. */
export type LabPanel = (stage: TaskStage, audio: NemesisAudio) => React.ReactNode;
const SETTINGS_KEY = "peakscore:nemesis:settings:v1";
const DEFAULTS: RoomSettings = { sensitivity: 1, volume: 0.5, voice: true, assist: true, subtitles: true, tier: "auto" };
const HUD: StageHud = { phase: "idle", line: "", chapter: "", voice: "recorded", prompt: null, canSkip: false };
const SAVE: Record<SaveStatus, string> = { idle: "", saving: "Guardando…", saved: "Guardado", "local-only": "Guardado en este dispositivo", offline: "Sin conexión, guardado aquí", error: "No se pudo guardar" };

function detectTier(): QualityTier {
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  let gpu: string | undefined;
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    const info = gl?.getExtension("WEBGL_debug_renderer_info");
    if (gl && info) gpu = String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    // no WebGL info: decide with the rest
  }
  const info = { cores: nav.hardwareConcurrency || 4, memoryGb: nav.deviceMemory ?? 8, coarsePointer: matchMedia("(pointer: coarse)").matches, saveData: Boolean(nav.connection?.saveData), width: innerWidth, height: innerHeight, dpr: devicePixelRatio, gpu };
  const guess = chooseTier(info);
  if (guess === "low" && (info.saveData || /swiftshader|software|llvmpipe/i.test(gpu ?? ""))) return "low";
  let storage: Storage | null = null;
  try {
    storage = window.localStorage;
  } catch {
    // private mode: measured every time
  }
  return tierFromProbe(guess, probeGpu(storage), classifyDevice(info));
}

export type NemesisExperienceProps = { userId: string; start?: Screen; seed?: CampaignState | null; fetchImpl?: FetchLike; tier?: QualityTier; lab?: LabPanel };

export default function NemesisExperience({ userId, start = "lobby", seed, fetchImpl, tier: forced, lab }: NemesisExperienceProps) {
  const router = useRouter();
  const [screen, setScreen] = useState<Screen>(start);
  const [campaign, setCampaign] = useState<CampaignState | null>(seed ?? null);
  const [loading, setLoading] = useState(seed === undefined);
  const [status, setStatus] = useState<SaveStatus>("idle");
  const [settings, setSettings] = useState<RoomSettings>(DEFAULTS);
  const [auto, setAuto] = useState<QualityTier | null>(forced ?? null);
  const [touch, setTouch] = useState(false);
  const [kit, setKit] = useState<{ audio: NemesisAudio; speech: SpeechEngine; store: CampaignStore; fetch: FetchLike } | null>(null);
  const [voiceAvailable, setVoiceAvailable] = useState(false);
  const [openArchive, setOpenArchive] = useState(false);
  const live = useRef<CampaignState | null>(seed ?? null);

  // devices, voice, sound and saves live as long as the experience
  useEffect(() => {
    const request: FetchLike = fetchImpl ?? ((url, init) => window.fetch(url, init));
    let storage: Storage | null = null;
    try {
      storage = window.localStorage;
    } catch {
      storage = null;
    }
    const audio = new NemesisAudio();
    const next = { audio, speech: new SpeechEngine("voice", window.speechSynthesis ?? null, new RecordedVoice(audio.voiceOutput)), store: new CampaignStore(userId, storage, request), fetch: request };
    let alive = true;
    let saved: Partial<RoomSettings> = {};
    try {
      saved = JSON.parse(storage?.getItem(SETTINGS_KEY) ?? "{}") as Partial<RoomSettings>;
    } catch {
      saved = {};
    }
    const off = next.store.subscribe((s) => alive && setStatus(s));
    const boot = window.setTimeout(() => {
      setKit(next);
      setSettings({ ...DEFAULTS, ...saved });
      setAuto((t) => t ?? detectTier());
      setTouch(matchMedia("(pointer: coarse)").matches);
    }, 0);
    if (seed === undefined)
      void next.store.load().then((c) => {
        if (!alive) return;
        live.current = c;
        setCampaign(c);
        setLoading(false);
      });
    const voices = window.setInterval(() => setVoiceAvailable(next.speech.available), 1200);
    const online = () => next.store.retryNow();
    const hide = () => void next.store.flush();
    // browsers only allow sound after a gesture: any of them will do, on any screen
    const unlock = () => next.audio.unlock();
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    window.addEventListener("online", online);
    window.addEventListener("pagehide", hide);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      alive = false;
      off();
      window.clearTimeout(boot);
      window.clearInterval(voices);
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      window.removeEventListener("online", online);
      window.removeEventListener("pagehide", hide);
      document.body.style.overflow = overflow;
      void next.store.flush();
      next.store.dispose();
      next.speech.dispose();
      next.audio.dispose();
    };
  }, [userId, fetchImpl, seed]);

  useEffect(() => {
    if (!kit) return;
    kit.audio.setVolume(settings.volume);
    kit.speech.setMode(settings.voice ? "voice" : "text");
    try {
      window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // private mode: the settings last for this visit
    }
  }, [settings, kit]);

  const update = useCallback(
    (next: CampaignState) => {
      live.current = next;
      setCampaign(next);
      kit?.store.save(next);
    },
    [kit],
  );
  const change = useCallback((f: (c: CampaignState) => CampaignState) => {
    if (live.current) update(f(live.current));
  }, [update]);

  const begin = useCallback(() => {
    const c = createCampaign();
    update(c);
    setScreen("room");
  }, [update]);
  const resume = useCallback(() => {
    if (live.current) setScreen("room");
  }, []);
  const lobby = useCallback((archive = false) => {
    setOpenArchive(archive);
    kit?.speech.cancel();
    kit?.audio.stopRoom();
    void kit?.store.flush();
    setScreen("lobby");
  }, [kit]);

  const tier: QualityTier = settings.tier === "auto" ? (auto ?? "medium") : settings.tier;
  if (!kit || !auto) return <main className={styles.screen}><p className={styles.loading}>Cargando…</p></main>;
  if (screen === "room" && campaign)
    return (
      <Room
        campaign={campaign}
        kit={kit}
        tier={tier}
        touch={touch}
        settings={settings}
        voiceAvailable={voiceAvailable}
        saveText={SAVE[status]}
        onTier={(t) => settings.tier === "auto" && setAuto(t)}
        onSettings={(patch) => setSettings((s) => ({ ...s, ...patch }))}
        change={change}
        update={update}
        lab={lab}
        onExit={() => lobby()}
        onArchive={() => lobby(true)}
      />
    );
  return <Lobby campaign={campaign} loading={loading} saveStatus={status} tier={tier} openArchive={openArchive} audio={kit.audio} onContinue={resume} onNew={begin} onExit={() => router.push("/aprender")} />;
}

function Room(props: {
  campaign: CampaignState;
  kit: { audio: NemesisAudio; speech: SpeechEngine; fetch: FetchLike };
  tier: QualityTier;
  touch: boolean;
  settings: RoomSettings;
  voiceAvailable: boolean;
  saveText: string;
  onTier: (t: QualityTier) => void;
  onSettings: (patch: Partial<RoomSettings>) => void;
  change: (f: (c: CampaignState) => CampaignState) => void;
  onExit: () => void;
  onArchive: () => void;
  update: (c: CampaignState) => void;
  lab?: LabPanel;
}) {
  const { campaign, kit, tier, touch, settings, change, update, lab, onExit, onArchive } = props;
  // the stage starts from the save once; afterwards the director owns the position
  const place = (c: CampaignState) => ({ introDone: c.introDone, chapterIndex: c.chapterIndex, beatIndex: c.beatIndex, emotion: c.emotion, debates: c.phase === "challenges" });
  // take: a new number builds the stage again from the last scene that was saved
  const [stage, setStage] = useState(() => ({ take: 0, resume: place(campaign) }));
  const [recovering, setRecovering] = useState(false);
  const [hud, setHud] = useState<StageHud>(HUD);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState<"room" | "actor" | null>(null);
  const [paused, setPaused] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const input = useRef<StageInput>({ forward: 0, strafe: 0, run: false, jump: false, lookX: 0, lookY: 0 });
  const control = useRef<StageControl | null>(null);
  const [task, setTask] = useState<OpenTask | null>(null);
  const [over, setOver] = useState(false);
  const taskRef = useRef(false);
  const host = useRef<HTMLDivElement>(null);
  const hudRef = useRef(hud);
  useEffect(() => {
    hudRef.current = hud;
  }, [hud]);

  const leave = useCallback((then: () => void) => {
    setLeaving(true);
    document.exitPointerLock?.();
    window.setTimeout(then, 900);
  }, []);
  const interact = useCallback(() => {
    const what = hudRef.current.prompt;
    if (what) leave(what === "archive" ? onArchive : onExit);
  }, [leave, onExit, onArchive]);

  useEffect(() => {
    kit.audio.unlock();
    if (process.env.NODE_ENV !== "production") Object.assign(window, { __room: control });
  }, [kit]);

  // keyboard, mouse look with pointer lock, and drag to look when the browser refuses the lock
  useEffect(() => {
    if (paused) return;
    const keys = new Set<string>();
    const apply = () => {
      const on = (...k: string[]) => k.some((x) => keys.has(x));
      const i = input.current;
      i.forward = (on("KeyW", "ArrowUp") ? 1 : 0) - (on("KeyS", "ArrowDown") ? 1 : 0);
      i.strafe = (on("KeyD", "ArrowRight") ? 1 : 0) - (on("KeyA", "ArrowLeft") ? 1 : 0);
      i.run = on("ShiftLeft", "ShiftRight");
    };
    const down = (e: KeyboardEvent) => {
      if (e.code === "Escape" || e.code === "KeyP") {
        setPaused(true);
        return;
      }
      if (e.repeat || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement) return;
      if (e.code === "Space") {
        if (e.target instanceof HTMLButtonElement) return;
        e.preventDefault();
        input.current.jump = true;
      } else if (e.code === "KeyE") interact();
      else if (e.code === "Enter" && !taskRef.current && !(e.target instanceof HTMLButtonElement)) control.current?.skip();
      if (e.code.startsWith("Arrow")) e.preventDefault();
      keys.add(e.code);
      apply();
    };
    const up = (e: KeyboardEvent) => {
      keys.delete(e.code);
      apply();
    };
    const clear = () => {
      keys.clear();
      apply();
    };
    let dragging = false;
    const el = host.current;
    const press = (e: PointerEvent) => {
      kit.audio.unlock();
      if (e.pointerType !== "mouse") return;
      if (control.current?.pointer(e.clientX, e.clientY, true)) return;
      dragging = true;
      if (taskRef.current) return; // during a case the pointer belongs to the board; dragging still looks around
      try {
        const lock = el?.requestPointerLock?.() as unknown as Promise<void> | undefined;
        lock?.catch?.(() => undefined);
      } catch {
        // dragging still works
      }
    };
    const release = () => (dragging = false);
    const move = (e: MouseEvent) => {
      if (document.pointerLockElement === el || dragging) {
        input.current.lookX += e.movementX;
        input.current.lookY += e.movementY;
      } else if (taskRef.current) setOver(Boolean(control.current?.pointer(e.clientX, e.clientY, false)));
    };
    let locked = false;
    const lockChange = () => {
      const now = document.pointerLockElement === el;
      if (locked && !now && !taskRef.current) setPaused(true); // Esc releases the mouse: that is the pause key
      locked = now;
    };
    const blur = () => document.hidden && setPaused(true);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", clear);
    window.addEventListener("mousemove", move);
    window.addEventListener("pointerup", release);
    el?.addEventListener("pointerdown", press);
    document.addEventListener("pointerlockchange", lockChange);
    document.addEventListener("visibilitychange", blur);
    return () => {
      clear();
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", clear);
      window.removeEventListener("mousemove", move);
      window.removeEventListener("pointerup", release);
      el?.removeEventListener("pointerdown", press);
      document.removeEventListener("pointerlockchange", lockChange);
      document.removeEventListener("visibilitychange", blur);
    };
  }, [paused, kit, interact]);

  const patch = useCallback((p: Partial<StageHud>) => setHud((h) => ({ ...h, ...p })), []);
  const onReady = useCallback(() => {
    setReady(true);
    setRecovering(false);
  }, []);
  const latest = useRef(campaign);
  useEffect(() => {
    latest.current = campaign;
  }, [campaign]);
  const { onTier } = props;
  const onContextLost = useCallback(() => {
    kit.speech.cancel();
    kit.audio.stopRoom();
    setRecovering(true);
    setHud(HUD);
    setTask(null);
    taskRef.current = false;
    onTier(lowerTier(tier));
    window.setTimeout(() => setStage((s) => ({ take: s.take + 1, resume: place(latest.current) })), 700);
  }, [kit, onTier, tier]);
  const onIntroDone = useCallback(() => change(markIntroDone), [change]);
  const onBeatDone = useCallback((id: string) => change((c) => completeBeat(c, id)), [change]);
  const onEmotion = useCallback((e: NemesisEmotion) => change((c) => (c.emotion === e ? c : setEmotion(c, e))), [change]);
  const onStoryEnd = useCallback(() => leave(onExit), [leave, onExit]);
  const onTask = useCallback(
    (what: DirectorTask, room: TaskStage) => {
      if (lab) {
        taskRef.current = true;
        setTask({ stage: room, kind: "lab" });
        return;
      }
      const id = what.kind === "case" ? pendingCase(latest.current, what.before) : null;
      if (what.kind === "case" && !id) {
        window.setTimeout(() => control.current?.finishTask(), 0);
        return;
      }
      document.exitPointerLock?.();
      taskRef.current = true;
      setTask(id ? { stage: room, kind: "case", id } : { stage: room, kind: "debates" });
    },
    [lab],
  );
  const endTask = useCallback(() => {
    taskRef.current = false;
    setOver(false);
    setTask(null);
    control.current?.finishTask();
  }, []);
  const stageSettings = useMemo(() => ({ sensitivity: settings.sensitivity, assist: settings.assist }), [settings.sensitivity, settings.assist]);

  return (
    <main className={styles.screen} data-ready={ready && !recovering} data-leaving={leaving} data-task={task ? task.kind : undefined} data-touching={over}>
      <div className={styles.canvas} ref={host}>
        {failed ? null : (
          <RoomStage
            key={stage.take}
            tier={tier}
            resume={stage.resume}
            variant={campaign.startedAt % 3}
            paused={paused}
            settings={stageSettings}
            input={input}
            speech={kit.speech}
            audio={kit.audio}
            onHud={patch}
            onReady={onReady}
            onFail={setFailed}
            onContextLost={onContextLost}
            onIntroDone={onIntroDone}
            onBeatDone={onBeatDone}
            onEmotion={onEmotion}
            onTask={onTask}
            onStoryEnd={onStoryEnd}
            control={control}
          />
        )}
      </div>
      <p className={styles.loading} aria-live="polite" data-recovering={recovering}>{recovering ? "Recuperando la imagen. Tu progreso está a salvo." : "Abriendo el laboratorio…"}</p>
      {failed ? (
        <div className={styles.error} role="alert">
          <p>No se pudo cargar {failed === "room" ? "la sala" : "a Nemesis"}. Revisa tu conexión. Tu progreso está guardado.</p>
          <button type="button" onClick={onExit}>Volver al menú</button>
        </div>
      ) : (
        <RoomHud
          hud={hud}
          touch={touch}
          started={ready}
          paused={paused}
          settings={settings}
          activeTier={tier}
          voiceAvailable={props.voiceAvailable}
          saveText={props.saveText}
          input={input}
          onSettings={props.onSettings}
          onPause={setPaused}
          onSkip={() => control.current?.skip()}
          onInteract={interact}
          onTap={(x, y) => control.current?.pointer(x, y, true)}
          onExit={() => leave(onExit)}
        />
      )}
      {task && !recovering && !leaving ? (
        <div className={styles.task} data-paused={paused}>
          {task.kind === "case" ? <CasePanel key={task.id} caseId={task.id} campaign={campaign} stage={task.stage} paused={paused} fetchImpl={kit.fetch} change={change} onDone={endTask} /> : null}
          {task.kind === "debates" ? <Debate campaign={campaign} stage={task.stage} speech={kit.speech} fetchImpl={kit.fetch} onChange={update} onExit={() => leave(onExit)} /> : null}
          {task.kind === "lab" && lab ? lab(task.stage, kit.audio) : null}
        </div>
      ) : null}
      <div className={styles.curtain} aria-hidden="true" />
    </main>
  );
}
