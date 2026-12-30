"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import type { NemesisAudio } from "@/lib/nemesis/audio";
import { BOARD_H, BOARD_W, getScene, pointTargetAt, scenesAfterBeat, scenesBeforeBeat, type BoardScene } from "@/lib/nemesis/board-script";
import { BoardConductor } from "@/lib/nemesis/board-tools";
import type { BoardRegion } from "@/lib/nemesis/case-board";
import { allPlayedBeats, type DirectorEffect, type DirectorPhase, type DirectorState, type DirectorTask, type FxId } from "@/lib/nemesis/director";
import { EMOTION_PROFILES } from "@/lib/nemesis/emotion";
import { QUALITY_PROFILES, type QualityTier } from "@/lib/nemesis/quality";
import { ANCHORS, BOARD, DOORS, PLAYER, TABLE, blocked, boardToWorld, planPath } from "@/lib/nemesis/room-layout";
import type { SpeechEngine, VoiceSource } from "@/lib/nemesis/speech";
import { INTRO_FLOOR_BEATS, STORY_CHAPTERS } from "@/lib/nemesis/story";
import { BoardRenderer } from "@/lib/nemesis/three/board-renderer";
import { DirectorRunner } from "@/lib/nemesis/three/bus";
import { EmitterFx } from "@/lib/nemesis/three/emitter";
import { PlayerBody } from "@/lib/nemesis/three/player";
import type { VoiceProvider } from "@/lib/nemesis/voice-provider";
import type { AnchorId, GestureId, LookTarget, NemesisEmotion } from "@/lib/nemesis/types";
import { AdaptiveResolution, openingDpr } from "./AdaptiveResolution";
import { PostFx } from "./PostFx";
import { RackLights, RoomModel, type RoomMood } from "./RoomModel";
import { useNemesisActor } from "./useNemesisActor";

export type InteractId = "door" | "archive";
export type StageHud = { phase: DirectorPhase; line: string; chapter: string; voice: VoiceSource; prompt: InteractId | null; canSkip: boolean };
export type StageInput = { forward: number; strafe: number; run: boolean; jump: boolean; lookX: number; lookY: number };
export type StageSettings = { sensitivity: number; assist: boolean };

/**
 * What a case, a debate or the laboratory can do in the room. They never touch
 * three.js: they put things on the board, give her a line and a gesture, and
 * hear which part of the glass was touched.
 */
/** "half": the left half of the wall, all that a tall screen can show in a readable size. */
export type BoardFrame = "board" | "both" | "half";
export type TaskStage = {
  /** Loads pictures before talking about them. false: at least one did not arrive. */
  load: (srcs: string[]) => Promise<boolean>;
  /** Puts a scene on the board. It is drawn in `seconds`, or as fast as she talks. `frame`: what the camera has to hold. */
  show: (scene: BoardScene | null, o?: { seconds?: number; voice?: boolean; frame?: BoardFrame }) => void;
  /** Parts of the glass that answer to the pointer. */
  regions: (list: BoardRegion[], onPick: ((id: BoardRegion["id"]) => void) | null) => void;
  mark: (id: BoardRegion["id"] | null) => void;
  cue: (c: { emotion?: NemesisEmotion; gesture?: GestureId; look?: LookTarget; listening?: boolean }) => void;
  say: (text: string, emotion: NemesisEmotion, onEnd?: () => void) => void;
  hush: () => void;
  /** The board in the hands of the AI. */
  conductor: BoardConductor;
  /** A live voice moves her mouth instead of the recorded one. */
  voice: (provider: VoiceProvider | null) => void;
};
type TaskState = { scene: BoardScene | null; clock: number; seconds: number; voice: boolean; frame: BoardFrame; regions: BoardRegion[]; onPick: ((id: BoardRegion["id"]) => void) | null; hot: BoardRegion | null; picked: BoardRegion | null; provider: VoiceProvider | null; heard: number };

export type RoomStageProps = {
  tier: QualityTier;
  resume: { introDone: boolean; chapterIndex: number; beatIndex: number; emotion: NemesisEmotion; debates?: boolean };
  /** Which first lines this campaign hears. */
  variant: number;
  paused: boolean;
  settings: StageSettings;
  input: React.RefObject<StageInput>;
  speech: SpeechEngine;
  audio: NemesisAudio;
  onHud: (patch: Partial<StageHud>) => void;
  onReady: () => void;
  onFail: (what: "room" | "actor") => void;
  /** The browser took the graphics context away: the stage has to be built again. */
  onContextLost: () => void;
  onIntroDone: () => void;
  onBeatDone: (id: string) => void;
  onEmotion: (e: NemesisEmotion) => void;
  /** The story waits for a case or for the debates: same room, same Nemesis. */
  onTask: (task: DirectorTask, stage: TaskStage) => void;
  onStoryEnd: () => void;
  /** The stage hands out its remote control: skip a line, interact. */
  control: React.RefObject<StageControl | null>;
};

export type StageControl = {
  skip: () => void;
  finishTask: () => void;
  /** Pointer over the room, in screen pixels. Returns the part of the board it touches. */
  pointer: (x: number, y: number, click: boolean) => BoardRegion["id"] | null;
  debug: () => unknown;
};

const FX_SECONDS: Record<FxId, number> = { activation: 5.2, "materialize-table": 3.8, "dematerialize-table": 2.4, "materialize-floor": 2.8, handoff: 1.8 };
/** Where a still player ends up: beside the table, with her standing on the left and the whole board opening to the right. */
const VIEW_SPOT = { x: -2.78, z: -0.35 };
/** To read a case the wall is seen straight on, over the table. A tall screen needs to be closer. */
const READ_SPOT = { x: -0.35, z: 0.64 };
const NEAR_SPOT = { x: -1.6, z: -2.55 };
const corners = (w: number) => [[0, 0], [w, 0], [0, 626], [w, 626]].map(([x, y]) => boardToWorld(x, y));
const CORNERS = corners(1600);
const HALF = corners(804);
/** Vertical field of view that holds the four corners of the wall, seen from a place and with a direction. */
function holdBoard(x: number, z: number, eye: number, yaw: number, pitch: number, aspect: number, points = CORNERS): number {
  let t = 0;
  for (const c of points) {
    const [dx, dy, dz] = [c.x - x, c.y - eye, z - c.z];
    const ahead = dx * Math.sin(yaw) + dz * Math.cos(yaw);
    const depth = Math.max(0.5, ahead * Math.cos(pitch) + dy * Math.sin(pitch));
    t = Math.max(t, Math.abs(dy * Math.cos(pitch) - ahead * Math.sin(pitch)) / depth, Math.abs(dx * Math.cos(yaw) - dz * Math.sin(yaw)) / depth / aspect);
  }
  return THREE.MathUtils.radToDeg(2 * Math.atan(t * 1.045));
}
const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/**
 * Compiles every shader and uploads every texture before the curtain goes up,
 * in the same kind of target the film chain uses. Without it each material was
 * compiled the first time it came into view, in the middle of a scene.
 */
async function warmUp(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
  // the board writes with these faces: without them the first captions came out in Arial
  await Promise.race([Promise.all(["600 30px Nemesis", "700 30px Nemesis", "400 30px NemesisMono"].map((f) => document.fonts.load(f))), new Promise((done) => window.setTimeout(done, 3000))]).catch(() => undefined);
  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
  const before = gl.getRenderTarget();
  gl.setRenderTarget(target);
  const compiled = gl.compileAsync(scene, camera);
  gl.setRenderTarget(before);
  await Promise.race([compiled, new Promise((done) => window.setTimeout(done, 9000))]).catch(() => undefined);
  const seen = new Set<THREE.Texture>();
  scene.traverse((o) => {
    const material = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
    for (const m of Array.isArray(material) ? material : material ? [material] : []) for (const value of Object.values(m)) {
      const t = value as THREE.Texture | null;
      if (t?.isTexture && !(t as unknown as { isRenderTargetTexture?: boolean }).isRenderTargetTexture && t.image) seen.add(t);
    }
  });
  for (const t of seen) gl.initTexture(t);
  target.dispose();
}

/** When the browser drops the context (memory, driver, too many tabs) the image goes black for good unless someone reacts. */
function ContextGuard({ onLost }: { onLost: () => void }) {
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    const canvas = gl.domElement;
    const lost = (e: Event) => {
      e.preventDefault();
      console.warn("[nemesis] contexto WebGL perdido: se reconstruye la sala");
      onLost();
    };
    canvas.addEventListener("webglcontextlost", lost);
    return () => canvas.removeEventListener("webglcontextlost", lost);
  }, [gl, onLost]);
  return null;
}

function Director(props: RoomStageProps & { moodRef: React.RefObject<RoomMood>; roomReady: boolean }) {
  const { roomReady, moodRef, tier } = props;
  const { size, gl, scene, camera } = useThree();
  const { actor, failed } = useNemesisActor(QUALITY_PROFILES[tier].lite);
  const p = useRef(props);
  useEffect(() => {
    p.current = props;
  });
  useEffect(() => {
    if (failed) p.current.onFail("actor");
  }, [failed]);

  const [{ boardTexture: boardWidth, particles }] = useState(QUALITY_PROFILES[tier]);
  const board = useMemo(() => new BoardRenderer(boardWidth), [boardWidth]);
  const emitter = useMemo(() => new EmitterFx(particles), [particles]);
  useEffect(() => () => board.dispose(), [board]);
  useEffect(() => () => emitter.dispose(), [emitter]);
  const glass = useRef<THREE.Mesh>(null);
  const taskRef = useRef<TaskState>({ scene: null, clock: 0, seconds: 2, voice: false, frame: "both", regions: [], onPick: null, hot: null, picked: null, provider: null, heard: 0 });
  const conductor = useMemo(() => new BoardConductor({ add: (ops, sec) => board.add(ops, sec), remove: (ops) => board.remove(ops), load: (src) => board.load(src) }), [board]);
  const s = useRef({
    body: new PlayerBody(),
    runner: null as DirectorRunner | null,
    time: 0,
    fx: null as { id: FxId; t: number } | null,
    pause: null as { token: number; left: number } | null,
    look: "player" as DirectorState["look"],
    scene: null as BoardScene | null,
    visible: false,
    lit: 0,
    gather: 0,
    fov: 62,
    route: null as Array<{ x: number; z: number }> | null,
    goal: null as { x: number; z: number } | null,
    prompt: null as InteractId | null,
    lastPen: 0,
    walkStep: 0,
    started: false,
  });
  const v = useRef({ eye: new THREE.Vector3(), player: new THREE.Vector3(), look: new THREE.Vector3(), point: new THREE.Vector3(), focus: new THREE.Vector3(0, 1.5, TABLE.centerZ), color: new THREE.Color() });

  const stage = useCallback(
    (e: DirectorEffect, state: DirectorState) => {
      const a = actor;
      const st = s.current;
      const { audio, speech, onHud } = p.current;
      if (!a) return;
      const task = taskRef.current;
      switch (e.k) {
        case "phase":
          onHud({ phase: e.phase });
          if (e.phase === "done") p.current.onStoryEnd();
          break;
        case "fx":
          st.fx = { id: e.id, t: 0 };
          if (e.id === "activation") {
            audio.startRoom();
            audio.relay();
          } else if (e.id.startsWith("materialize")) audio.materialize(FX_SECONDS[e.id]);
          else audio.dematerialize(FX_SECONDS[e.id]);
          break;
        case "actor":
          st.visible = e.mode !== "hidden";
          a.setReveal(0);
          a.setDissolve(0);
          break;
        case "place": {
          const t = ANCHORS[e.at];
          const yaw = Math.atan2(st.body.x - t.x, st.body.z - t.z);
          a.place(t.x, e.at === "table-top" ? TABLE.topY + 0.009 : 0, t.z, yaw);
          break;
        }
        case "move": {
          const to = e.to;
          const here = { x: a.root.position.x, z: a.root.position.z };
          let dest: { x: number; z: number } = ANCHORS[to];
          if (to === "player-front") {
            // she comes to you, wherever you are standing, and stops at a conversational distance
            const dx = here.x - st.body.x;
            const dz = here.z - st.body.z;
            const d = Math.hypot(dx, dz) || 1;
            dest = here;
            for (let q = 1.35; q < d; q += 0.12) {
              const c = { x: st.body.x + (dx / d) * q, z: st.body.z + (dz / d) * q };
              if (!blocked(c.x, c.z, 0.34)) {
                dest = c;
                break;
              }
            }
          }
          const path = planPath(here, dest, 0.3);
          const end = path[path.length - 1] ?? here;
          const yaw = Math.atan2(st.body.x - end.x, st.body.z - end.z);
          a.walk(path, yaw, () => st.runner?.send({ type: "ARRIVED", anchor: to as AnchorId }));
          break;
        }
        case "step": {
          // never closer than a conversation, never into the furniture
          const at = a.root.position;
          const d = Math.hypot(st.body.x - at.x, st.body.z - at.z);
          const metres = Math.min(e.metres, Math.max(0, d - 1.15));
          const yaw = a.root.rotation.y;
          if (!blocked(at.x + Math.sin(yaw) * metres, at.z + Math.cos(yaw) * metres, 0.3)) a.step(metres);
          break;
        }
        case "look":
          st.look = e.target;
          break;
        case "gesture":
          a.setGesture(e.id);
          break;
        case "emotion":
          if ((e.value === "angry" || e.value === "vengeance") && a.emotion !== e.value) audio.anger();
          a.setEmotion(e.value);
          p.current.onEmotion(e.value);
          break;
        case "beat-start": {
          const beat = (e.list === "story" ? STORY_CHAPTERS[state.chapterIndex]?.beats : e.list === "intro-floor" ? INTRO_FLOOR_BEATS : [])?.find((b) => b.id === e.beatId);
          if (e.list === "intro-table") break;
          const next = getScene(beat?.board) ?? null;
          if (e.list === "intro-floor" && !next) {
            // the prologue leaves on the wall what it has found
            break;
          }
          st.scene = next;
          board.setScene(next, next && next.clear !== false ? [] : scenesBeforeBeat(e.beatId), scenesAfterBeat(e.beatId, 2));
          onHud({ chapter: e.list === "intro-floor" ? "" : `${state.chapterIndex + 1}. ${STORY_CHAPTERS[state.chapterIndex]?.title ?? ""}` });
          break;
        }
        case "speak": {
          const token = e.token;
          a.setSpeaking(true);
          onHud({ line: e.beat.text, canSkip: true });
          const all = allPlayedBeats();
          const here = all.findIndex((b) => b.id === e.beat.id);
          speech.prepare(all.slice(here + 1, here + 3).map((b) => b.text));
          speech.speak(e.beat.text, {
            ...EMOTION_PROFILES[e.beat.emotion].voice,
            emotion: e.beat.emotion,
            onProgress: (progress) => st.runner?.send({ type: "SPEECH_PROGRESS", token, progress }),
            onEnd: () => {
              onHud({ voice: speech.source });
              a.setSpeaking(false);
              st.runner?.send({ type: "SPEECH_END", token });
            },
          });
          break;
        }
        case "cancel-speech":
          a.setSpeaking(false);
          speech.cancel();
          break;
        case "pause":
          st.pause = { token: e.token, left: e.ms / 1000 };
          break;
        case "beat-done":
          onHud({ line: "", canSkip: false });
          p.current.onBeatDone(e.beatId);
          break;
        case "intro-done":
          p.current.onIntroDone();
          break;
        case "task": {
          st.scene = null;
          onHud({ line: "", canSkip: false, chapter: "" });
          const api: TaskStage = {
            load: async (srcs) => (await Promise.all(srcs.map((src) => board.load(src)))).every(Boolean),
            show: (scene, o = {}) => {
              Object.assign(task, { scene, clock: 0, seconds: o.seconds ?? 2.2, voice: o.voice ?? false, frame: o.frame ?? "both", regions: [], onPick: null, hot: null, picked: null });
              board.setScene(scene, []);
            },
            regions: (list, onPick) => Object.assign(task, { regions: list, onPick, hot: null, picked: null }),
            mark: (id) => {
              task.picked = task.regions.find((r) => r.id === id) ?? null;
              board.light(task.hot, task.picked);
            },
            cue: (c) => {
              if (c.emotion) {
                if ((c.emotion === "angry" || c.emotion === "vengeance") && a.emotion !== c.emotion) audio.anger();
                a.setEmotion(c.emotion);
                p.current.onEmotion(c.emotion);
              }
              if (c.gesture) a.setGesture(c.gesture);
              if (c.look) st.look = c.look;
              if (c.listening !== undefined) a.setListening(c.listening);
            },
            say: (text, emotion, onEnd) => {
              a.setListening(false);
              a.setSpeaking(true);
              task.heard = 0;
              onHud({ line: text });
              speech.speak(text, {
                ...EMOTION_PROFILES[emotion].voice,
                emotion,
                onProgress: (progress) => (task.heard = Math.max(task.heard, progress)),
                onEnd: () => {
                  task.heard = 1;
                  a.setSpeaking(false);
                  onHud({ voice: speech.source, line: "" });
                  onEnd?.();
                },
              });
            },
            hush: () => {
              speech.cancel();
              a.setSpeaking(false);
              onHud({ line: "" });
            },
            conductor,
            voice: (provider) => {
              task.provider = provider;
              if (!provider) a.setSpeaking(false);
            },
          };
          p.current.onTask(e.task, api);
          break;
        }
        case "hold":
          speech.pause(e.on);
          audio.suspend(e.on);
          break;
        case "checkpoint":
          break;
      }
    },
    [actor, board, conductor],
  );

  // Curtain up: once the room and the character are both there.
  useEffect(() => {
    const st = s.current;
    if (!actor || !roomReady || st.started) return;
    st.started = true;
    actor.setKeyLight(-0.45, 0.72, 0.52);
    actor.setLookTarget(v.current.look);
    let alive = true;
    const ray = new THREE.Raycaster();
    void warmUp(gl, scene, camera).then(() => {
      if (!alive) return;
      st.runner = new DirectorRunner(stage);
    const { resume, control, onReady } = p.current;
    if (resume.introDone) {
      st.body.x = VIEW_SPOT.x;
      st.body.z = VIEW_SPOT.z;
      st.lit = 1;
    }
    control.current = {
      skip: () => st.runner?.send({ type: "SKIP" }),
      finishTask: () => {
        const t = taskRef.current;
        t.provider = null;
        t.regions = [];
        t.onPick = null;
        board.light(null, null);
        actor.setListening(false);
        st.runner?.send({ type: "TASK_DONE" });
      },
      pointer: (x, y, click) => {
        const t = taskRef.current;
        if (!t.regions.length || !glass.current) return null;
        const box = gl.domElement.getBoundingClientRect();
        ray.setFromCamera(new THREE.Vector2(((x - box.left) / box.width) * 2 - 1, 1 - ((y - box.top) / box.height) * 2), camera);
        const uv = ray.intersectObject(glass.current, false)[0]?.uv;
        const [bx, by] = uv ? [uv.x * BOARD_W, (1 - uv.y) * BOARD_H] : [-1, -1];
        const hit = t.regions.find((r) => bx >= r.x && bx <= r.x + r.w && by >= r.y && by <= r.y + r.h) ?? null;
        if (hit !== t.hot) {
          t.hot = hit;
          board.light(hit, t.picked);
        }
        if (hit && click) t.onPick?.(hit.id);
        return hit?.id ?? null;
      },
      debug: () => ({ state: st.runner?.state, actor, player: st.body, board, stage: st, info: gl.info.render, gl, scene }),
    };
      onReady();
      st.runner.send({ type: "START", resume, variant: p.current.variant });
    });
    return () => {
      alive = false;
    };
  }, [actor, roomReady, stage, board, gl, scene, camera]);

  useEffect(() => {
    s.current.runner?.send({ type: "HOLD", on: props.paused });
  }, [props.paused]);

  useFrame((frame, raw) => {
    const st = s.current;
    const k = v.current;
    const { input, settings, paused, onHud, speech, audio } = p.current;
    const held = paused || !st.runner;
    const dt = Math.min(raw, 0.1);
    const run = held ? 0 : dt;
    st.time += run;
    const state = st.runner?.state;

    // ---- player ----
    const body = st.body;
    if (!held) {
      const i = input.current;
      if (i.lookX || i.lookY) body.look(i.lookX, i.lookY, settings.sensitivity);
      i.lookX = i.lookY = 0;
      body.update(dt, i);
      i.jump = false;
      if (body.stepped) audio.step();
    }
    const cinematic = state && state.phase !== "idle";
    const portrait = size.width / size.height < 0.95;
    const task = taskRef.current;
    const working = state?.phase === "task";
    const shown = working ? (task.voice ? task.heard : clamp01(task.clock / task.seconds)) : (state?.speech ?? 0);
    if (working && !held) task.clock += dt;
    const idle = settings.assist && body.idle > (working ? 0.9 : 0) && body.idle > (state?.phase === "activation" ? 0.2 : 2.2);

    // ---- what the scene is about right now ----
    let wantFov = portrait ? 72 : 62;
    let strength = 1.5;
    if (actor && state && cinematic) {
      actor.eyePosition(k.eye);
      const drawing = (((state.phase === "story" || state.phase === "greet") && Boolean(st.scene?.ops.length)) || (working && (task.scene !== null || conductor.focus !== null))) && state.status !== "moving";
      if (state.phase === "activation" || !st.visible) k.focus.lerp(k.point.set(0, 1.75, TABLE.centerZ), 1 - Math.exp(-dt * 2.5));
      else if (drawing) {
        const at = actor.root.position;
        const angle = (x: number, z: number) => Math.atan2(x - body.x, body.z - z);
        const right = angle(BOARD.centerX + BOARD.width / 2, BOARD.z);
        const left = Math.min(angle(BOARD.centerX - BOARD.width / 2, BOARD.z), actor.walking || (working && task.frame === "board") ? 9 : angle(at.x, at.z) - 0.10);
        const aspect = size.width / size.height;
        if (portrait) {
          if (working && task.frame === "half") {
            // first her face, while she starts to talk; then what she put on the wall
            if (actor.speaking && task.clock < 2.6) {
              k.focus.lerp(k.point.copy(k.eye).setY(k.eye.y - 0.1), 1 - Math.exp(-dt * 3));
              wantFov = 40;
            } else {
              const c = boardToWorld(402, 535); // low, so that the wall stays over the panel
              k.focus.lerp(k.point.set(c.x, c.y, c.z), 1 - Math.exp(-dt * 2.6));
              const [dx, dz] = [k.point.x - body.x, body.z - k.point.z];
              wantFov = Math.min(96, holdBoard(body.x, body.z, PLAYER.eyeHeight, Math.atan2(dx, dz), Math.atan2(k.point.y - PLAYER.eyeHeight, Math.hypot(dx, dz)), aspect, HALF));
            }
          } else {
          // a tall screen cannot hold the wall: it follows the pen, and she stays at the edge of the frame
          const part = working ? (task.picked ?? task.hot) : null;
          const pen = part ? boardToWorld(part.x + part.w / 2, part.y + part.h / 2) : boardToWorld(board.pen.x, board.pen.y);
          k.focus.lerp(k.point.set(THREE.MathUtils.lerp(at.x - 0.1, pen.x, board.pen.active ? 0.36 : 0.24), 2.0, BOARD.z), 1 - Math.exp(-dt * 1.2));
          wantFov = 76;
          }
        } else {
          const mid = (left + right) / 2;
          k.focus.lerp(k.point.set(body.x + Math.sin(mid) * 6, 1.98, body.z - Math.cos(mid) * 6), 1 - Math.exp(-dt * 2));
          const wide = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(Math.min(1.3, (right - left) * 0.53)) / aspect));
          wantFov = THREE.MathUtils.clamp(working ? Math.max(wide, holdBoard(body.x, body.z, PLAYER.eyeHeight, mid, Math.atan2(1.98 - PLAYER.eyeHeight, 6), aspect)) : wide, 34, 72);
        }
      } else if (st.fx && st.fx.id !== "handoff") {
        // the whole body has to be in the frame while it is built or undone
        k.focus.lerp(k.point.copy(actor.root.position).setY(actor.root.position.y + 0.78), 1 - Math.exp(-dt * 3));
        const d = Math.hypot(actor.root.position.x - body.x, actor.root.position.z - body.z);
        wantFov = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(2 * Math.atan(1.35 / Math.max(0.8, d))), 24, portrait ? 66 : 58);
      } else {
        k.focus.lerp(k.point.copy(k.eye).setY(k.eye.y - (actor.walking ? 0.45 : state.phase === "contact" ? 0.3 : state.emotion === "neutral" ? 0.12 : 0.06)), 1 - Math.exp(-dt * 3.5));
        const d = Math.hypot(k.eye.x - body.x, k.eye.z - body.z);
        // the lens closes on her when she speaks to you
        const span = actor.walking ? 2.5 : state.phase === "contact" ? 1.5 : state.emotion === "neutral" ? 1.05 : 0.78; // what hurts is told from closer
        wantFov = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(2 * Math.atan(span / 2 / Math.max(0.8, d))), portrait ? 24 : 16, portrait ? 66 : 58);
      }
      if (idle && !held) {
        body.assist(k.focus.x, k.focus.y, k.focus.z, dt, strength);
        // a player who lets go is walked to the place with the best view
        const spot = !working || (!portrait && task.frame === "both") ? VIEW_SPOT : portrait ? NEAR_SPOT : READ_SPOT;
        if ((state.phase === "story" || (state.phase === "greet" && st.scene !== null) || working) && body.idle > (working ? 0.9 : 3)) {
          const far = Math.hypot(spot.x - body.x, spot.z - body.z);
          if (far > 0.25) {
            if (st.goal !== spot) st.route = null;
            st.goal = spot;
            st.route ??= planPath(body, spot, PLAYER.radius + 0.04);
            const t = st.route[0];
            if (t) {
              const dx = t.x - body.x;
              const dz = t.z - body.z;
              const d = Math.hypot(dx, dz);
              const step = Math.min(d, 1.15 * dt * Math.min(1, 0.3 + far));
              if (d < 0.08) st.route.shift();
              else if (!blocked(body.x + (dx / d) * step, body.z + (dz / d) * step, PLAYER.radius)) {
                body.x += (dx / d) * step;
                body.z += (dz / d) * step;
              } else st.route = null;
            }
          }
        }
      } else {
        st.route = null;
        wantFov = portrait ? 72 : 62;
      }
    } else strength = 0;
    st.fov += (wantFov - st.fov) * (1 - Math.exp(-dt * 1.6));
    const cam = frame.camera as THREE.PerspectiveCamera;
    cam.position.set(body.x, body.eyeY, body.z);
    cam.rotation.set(body.pitch, body.yaw, 0, "YXZ");
    if (Math.abs(cam.fov - st.fov) > 0.01) {
      cam.fov = st.fov;
      cam.updateProjectionMatrix();
    }
    k.player.copy(cam.position);

    // ---- scripted effects ----
    let gatherGoal = 0;
    if (st.fx && !held) {
      st.fx.t += dt;
      const { id, t } = st.fx;
      const u = clamp01(t / FX_SECONDS[id]);
      if (id === "activation") {
        // relays close one after another: the room wakes up in steps, then the emitter takes the light
        const steps = [0.9, 1.7, 2.3, 2.7];
        const before = steps.filter((x) => t - dt >= x).length;
        const now = steps.filter((x) => t >= x).length;
        if (now > before) audio.relay();
        const flick = now > 0 && t - steps[now - 1] < 0.22 ? 0.55 + 0.45 * Math.sin(t * 90) : 1;
        st.lit = (now / steps.length) * 0.62 * flick;
        gatherGoal = smooth(clamp01((t - 2.6) / 2.2));
      } else if (id.startsWith("materialize") && actor) {
        actor.setReveal(0.04 + 0.96 * smooth(u));
        gatherGoal = 1 - smooth(clamp01((u - 0.55) / 0.45));
        st.lit += (0.62 + 0.38 * u - st.lit) * (1 - Math.exp(-dt * 2));
      } else if ((id === "dematerialize-table" || id === "handoff") && actor) {
        actor.setDissolve(u);
        gatherGoal = 1 - Math.abs(u - 0.5) * 2;
        if (id === "handoff") st.lit = 1 - 0.8 * smooth(u);
      }
      if (u >= 1) {
        st.fx = null;
        if (actor && id.startsWith("materialize")) actor.setReveal(1);
        st.runner?.send({ type: "FX_DONE", id });
      }
    } else if (state?.phase === "story" || working) st.lit += (0.86 - st.lit) * (1 - Math.exp(-dt * 0.8));
    st.gather += (gatherGoal - st.gather) * (1 - Math.exp(-dt * 4));
    if (st.pause && !held) {
      st.pause.left -= dt;
      if (st.pause.left <= 0) {
        const token = st.pause.token;
        st.pause = null;
        st.runner?.send({ type: "PAUSE_DONE", token });
      }
    }

    // ---- Nemesis ----
    if (actor) {
      const provider = working ? task.provider : null;
      if (provider) {
        provider.mouth(actor.visemes);
        actor.setSpeaking(provider.state === "speaking");
        actor.setListening(provider.state === "listening");
      } else speech.update(run, actor.visemes);
      let voice = 0;
      for (const w of Object.values(actor.visemes)) voice = Math.max(voice, w ?? 0);
      actor.setVoiceLevel(actor.uniforms.uVoice.value + (voice - actor.uniforms.uVoice.value) * (1 - Math.exp(-dt * 14)));
      const near = conductor.focus && working && !task.scene ? { anchor: [conductor.focus.x, conductor.focus.y] as [number, number] } : null;
      const target = near ?? (working ? pointTargetAt(task.scene ?? undefined, shown) : state ? pointTargetAt(st.scene ?? undefined, state.speech) : null);
      const speaking = working ? actor.speaking : state?.status === "speaking";
      if (target && speaking && actor.gesture === "point-board" && !actor.walking) {
        const w = boardToWorld(target.anchor[0], target.anchor[1]);
        actor.setPointTarget(k.point.set(w.x, w.y, w.z));
      } else actor.setPointTarget(null);
      // she looks at what she draws, and comes back to your eyes to see if you followed
      const glance = Math.sin(st.time * 0.9) > 0.15;
      if (actor.walking) k.look.lerp(k.point.set(k.player.x, k.player.y, k.player.z), 0.08);
      else if ((actor.pointAt && glance) || (st.look === "board" && glance)) {
        const w = boardToWorld(board.pen.active ? board.pen.x : 800, board.pen.active ? board.pen.y : 313);
        k.look.lerp(new THREE.Vector3(w.x, w.y, w.z), 1 - Math.exp(-dt * 6));
      } else if (st.look === "down") k.look.lerp(new THREE.Vector3(actor.root.position.x + Math.sin(actor.root.rotation.y) * 1.2, 0.5, actor.root.position.z + Math.cos(actor.root.rotation.y) * 1.2), 1 - Math.exp(-dt * 4));
      else if (st.look === "away") k.look.lerp(new THREE.Vector3(5.5, 1.5, 1.2), 1 - Math.exp(-dt * 3));
      else if (st.look === "table") k.look.lerp(new THREE.Vector3(0, 1.45, TABLE.centerZ), 1 - Math.exp(-dt * 5));
      else k.look.lerp(k.player, 1 - Math.exp(-dt * 9));
      // she bends a little over what she has just drawn when it matters to her
      actor.setInterest(st.look === "table" ? 0.9 : actor.pointAt && state?.emotion !== "neutral" ? 0.45 : 0);
      actor.setVisible(st.visible);
      if (!held) {
        // a turned body follows the player when they walk around her
        if (!actor.walking && st.visible && state?.phase !== "story" && !working && st.scene === null) {
          const want = Math.atan2(body.x - actor.root.position.x, body.z - actor.root.position.z);
          const d = Math.atan2(Math.sin(want - actor.root.rotation.y), Math.cos(want - actor.root.rotation.y));
          if (Math.abs(d) > 0.5) actor.setYaw(actor.root.rotation.y + d * (1 - Math.exp(-dt * 1.4)));
        }
        actor.update(dt);
        if (actor.walking) {
          st.walkStep += dt;
          if (st.walkStep > 0.68) {
            st.walkStep = 0;
            audio.step();
          }
        }
      }
      const e = actor.emotionState;
      k.color.setRGB(e.emitter[0], e.emitter[1], e.emitter[2], THREE.SRGBColorSpace);
      const presence = st.visible ? clamp01(actor.uniforms.uReveal.value * 1.2) * (1 - actor.uniforms.uDissolve.value) : 0;
      const on = Math.max(presence, st.gather);
      const at = actor.root.position;
      if (st.visible) emitter.place(at.x, at.y, at.z, actor.root.rotation.y);
      else emitter.place(0, TABLE.topY + 0.009, TABLE.centerZ, 0);
      emitter.update(st.time, k.color, on, st.gather, 0.35 + e.roomLight * (1 + actor.uniforms.uPulse.value), frame.viewport.dpr);
      moodRef.current.hot += (e.redSpread * 0.9 - moodRef.current.hot) * (1 - Math.exp(-dt * 1.2));
      moodRef.current.tint.copy(k.color).multiplyScalar(1.6);
    }
    moodRef.current.power = st.lit;

    // ---- board ----
    if (state) {
      board.update(shown, st.time, gl);
      if (board.pen.active && !held && st.time - st.lastPen > 0.19) {
        st.lastPen = st.time;
        audio.draw();
      }
      const flick = 0.97 + 0.03 * Math.sin(st.time * 47);
      board.setGain(1.12 * flick * Math.max(0.3, st.lit));
    }

    // ---- interaction prompt ----
    let prompt: InteractId | null = null;
    const facing = (x: number, z: number, reach: number) => {
      const dx = x - body.x;
      const dz = z - body.z;
      const d = Math.hypot(dx, dz);
      return d < reach && (-Math.sin(body.yaw) * dx - Math.cos(body.yaw) * dz) / (d || 1) > 0.72;
    };
    if (facing(DOORS.main.x, DOORS.main.z, 1.9)) prompt = "door";
    else if (facing(6.9, 0.9, 1.7)) prompt = "archive";
    if (prompt !== st.prompt) {
      st.prompt = prompt;
      onHud({ prompt });
    }
  });

  const boardGeo = useMemo(() => new THREE.PlaneGeometry(BOARD.width, BOARD.height), []);
  useEffect(() => () => boardGeo.dispose(), [boardGeo]);
  return (
    <>
      <primitive object={emitter.group} />
      {actor ? <primitive object={actor.root} /> : null}
      <mesh ref={glass} position={[BOARD.centerX, BOARD.centerY, BOARD.z + 0.004]} geometry={boardGeo} material={board.material} renderOrder={1} />
    </>
  );
}

/** Air: dust that only shows where there is light. */
function Dust({ count, moodRef }: { count: number; moodRef: React.RefObject<RoomMood> }) {
  const points = useMemo(() => {
    const pos = new Float32Array(count * 3);
    let s = 3;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < count; i += 1) pos.set([(r() - 0.5) * 13, r() * 4.6, (r() - 0.5) * 12], i * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uPower: { value: 0 }, uPx: { value: 1 } },
      vertexShader: `uniform float uTime, uPx; varying float vA; void main(){ vec3 p = position; float k = position.x * 7.0 + position.z * 3.0;
        p += vec3(sin(uTime * 0.11 + k) * 0.5, sin(uTime * 0.07 + k * 1.7) * 0.35, cos(uTime * 0.09 + k * 0.6) * 0.5);
        vec4 mv = viewMatrix * vec4(p, 1.0); vA = (0.35 + 0.65 * abs(sin(uTime * 0.4 + k))) * smoothstep(0.4, 1.2, -mv.z); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(uPx * 7.0 / -mv.z, 1.0, 5.0); }`,
      fragmentShader: "uniform float uPower; varying float vA; void main(){ vec2 d = gl_PointCoord - 0.5; float a = smoothstep(0.5, 0.0, length(d)); gl_FragColor = vec4(vec3(0.55, 0.72, 0.8) * a * vA * 0.30 * uPower, 1.0); }",
    });
    return new THREE.Points(g, m);
  }, [count]);
  useEffect(() => () => {
    points.geometry.dispose();
    (points.material as THREE.Material).dispose();
  }, [points]);
  const ref = useRef<THREE.Points>(null);
  useFrame((st) => {
    const u = (ref.current?.material as THREE.ShaderMaterial | undefined)?.uniforms;
    if (!u) return;
    u.uTime.value = st.clock.elapsedTime;
    u.uPower.value = moodRef.current.power;
    u.uPx.value = st.viewport.dpr;
  });
  return <primitive ref={ref} object={points} frustumCulled={false} />;
}

export default function RoomStage(props: RoomStageProps) {
  const [q] = useState(QUALITY_PROFILES[props.tier]);
  const moodRef = useRef<RoomMood>({ power: 0, hot: 0, tint: new THREE.Color("#3fd0ee") });
  // the resolution lives in React state: the canvas re-applies its dpr prop whenever its parent renders
  const [dpr, setDpr] = useState(() => openingDpr(props.tier));
  const economyRef = useRef(false);
  const [roomReady, setRoomReady] = useState(false);
  const { onFail } = props;
  const ready = useCallback(() => setRoomReady(true), []);
  const fail = useCallback(() => onFail("room"), [onFail]);
  return (
    <Canvas
      dpr={dpr}
      frameloop={props.paused ? "demand" : "always"}
      camera={{ position: [PLAYER.start.x, PLAYER.eyeHeight, PLAYER.start.z], fov: 62, near: 0.06, far: 40 }}
      gl={{ antialias: false, powerPreference: "high-performance", stencil: false }}
      onCreated={({ gl, scene }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.05;
        scene.background = new THREE.Color("#020304");
      }}
    >
      <RoomModel moodRef={moodRef} quality={q} onReady={ready} onFail={fail} />
      <RackLights moodRef={moodRef} />
      <Dust count={q.dust} moodRef={moodRef} />
      <Director {...props} moodRef={moodRef} roomReady={roomReady} />
      <AdaptiveResolution onDpr={setDpr} tier={props.tier} economyRef={economyRef} />
      <PostFx economyRef={economyRef} samples={q.antialias ? 4 : 0} strength={0.34} radius={0.5} threshold={0.8} vignette={0.5} />
      <ContextGuard onLost={props.onContextLost} />
    </Canvas>
  );
}
