import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import * as SkeletonUtils from "three/addons/utils/SkeletonUtils.js";
import { EMOTION_PROFILES, createEmotionState, stepEmotion, type EmotionState, type RGB } from "../emotion";
import type { GestureId, NemesisEmotion } from "../types";
import { NEMESIS_HEIGHT } from "../room-layout";
import { FACE, MICRO, type FacePose } from "./expressions";
import { createHologramMaterial, createHologramUniforms, type HologramPart, type HologramUniforms } from "./hologram-material";
import type { Viseme } from "../lipsync";

const BASE = "/nemesis/character/";
/** Measured on the retargeted clip by scripts/nemesis/pack-character.mjs: at this speed the planted foot does not slide. */
const WALK_CLIP = "walk-formal";
const WALK_SPEED = 0.79;

export type NemesisAssets = { gltf: GLTF; textures: Record<"skin" | "teeth", THREE.Texture> };
const cache: { full: Promise<NemesisAssets> | null; lite: Promise<NemesisAssets> | null } = { full: null, lite: null };

/** One flat grey pixel: if a texture fails the character still renders, the room never goes black. */
function flat(alpha = 255): THREE.Texture {
  const t = new THREE.DataTexture(new Uint8Array([150, 128, 118, alpha]), 1, 1);
  t.needsUpdate = true;
  return t;
}

/** `lite`: the same character with a third of the triangles of the body and half the texture. The face is untouched. */
export function loadNemesis(lite = false): Promise<NemesisAssets> {
  const slot = lite ? "lite" : "full";
  const made = (cache[slot] ??= (async () => {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const tex = async (name: string) => {
      try {
        const t = await new THREE.TextureLoader().loadAsync(`${BASE}${name}.webp`);
        t.flipY = false;
        t.colorSpace = THREE.SRGBColorSpace;
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.anisotropy = 4;
        return t;
      } catch {
        console.warn(`[nemesis] textura ${name} no disponible; se usa un tono plano`);
        return flat();
      }
    };
    const [gltf, skin, teeth] = await Promise.all([loader.loadAsync(`${BASE}${lite ? "nemesis-lite" : "nemesis"}.glb`), tex(lite ? "skin-1k" : "skin"), tex("teeth")]);
    return { gltf, textures: { skin, teeth } };
  })().catch((error) => {
    cache[slot] = null;
    throw error;
  }));
  return made;
}

const FINGERS = ["Index", "Middle", "Ring", "Pinky"] as const;

const damp = (a: number, b: number, rate: number, dt: number) => a + (b - a) * (1 - Math.exp(-rate * dt));
const toColor = (target: THREE.Color, c: RGB) => target.setRGB(c[0], c[1], c[2], THREE.SRGBColorSpace);

/** Gestures of the arms solved on the skeleton: 0..1 each, so any of them blends into any other. */
const REST_POSE = new Set<GestureId>(["none", "relaxed", "tilt", "head-lowered", "turn-away"]);
type Foot = { x: number; z: number; fx: number; fz: number; t: number };

type Overlay = { clip: string; weight: number; speed: number; loop: boolean };
/** What the body says before the voice does. lean: towards the player; still: how much of the idle movement is left; tempo: of the idle. */
const STANCE: Record<NemesisEmotion, { lean: number; still: number; tempo: number; chin: number; roll: number; shoulders: number }> = {
  neutral: { lean: -0.075, still: 0.85, tempo: 0.62, chin: 0, roll: 0, shoulders: 0 },
  angry: { lean: 0.02, still: 1.15, tempo: 0.95, chin: 0.07, roll: 0, shoulders: 0.05 },
  sad: { lean: 0.03, still: 0.5, tempo: 0.42, chin: 0.05, roll: 0.035, shoulders: -0.05 },
  remorse: { lean: -0.02, still: 0.3, tempo: 0.36, chin: 0.04, roll: 0.06, shoulders: -0.04 },
  // the calmest of all, which is what makes it worse
  vengeance: { lean: -0.02, still: 0.12, tempo: 0.3, chin: 0.09, roll: -0.07, shoulders: 0.02 },
};
/** The vowels, built with the jaw and the lips of the face: the packed vowel shapes crease the upper lip. Little mouth: at full weight they look shouted. */
const VOWELS: Record<string, FacePose> = {
  viseme_aa: { jawOpen: 0.3, mouthLowerDownLeft: 0.12, mouthLowerDownRight: 0.12 },
  viseme_E: { jawOpen: 0.15, mouthStretchLeft: 0.24, mouthStretchRight: 0.24, mouthLowerDownLeft: 0.26, mouthLowerDownRight: 0.26 },
  viseme_I: { jawOpen: 0.08, mouthStretchLeft: 0.34, mouthStretchRight: 0.34, mouthLowerDownLeft: 0.2, mouthLowerDownRight: 0.2 },
  viseme_O: { jawOpen: 0.15, mouthFunnel: 0.5 },
  viseme_U: { jawOpen: 0.07, mouthPucker: 0.56 },
};
/** Three standing takes: every few seconds the weight goes from one to another. */
const STANDS = ["idle-subtle", "idle-a"] as const;

/** Upper-body motion capture per gesture; the rest is solved on the skeleton (pointing, hand on the chest, fists). */
const GESTURE_CLIP: Partial<Record<GestureId, Overlay>> = {
  explain: { clip: "idle-talking", weight: 0.85, speed: 0.8, loop: true },
  "arms-crossed": { clip: "idle-foldarms", weight: 1, speed: 0.8, loop: true },
  challenge: { clip: "insult", weight: 0.75, speed: 0.85, loop: false },
  "turn-away": { clip: "reject", weight: 0.7, speed: 0.75, loop: false },
};

const UPPER = /^(Spine|Neck|Head|Left(Shoulder|Arm|ForeArm|Hand)|Right(Shoulder|Arm|ForeArm|Hand))/;

export class NemesisActor {
  /** Placed by the stage: position on the floor and yaw. */
  readonly root = new THREE.Group();
  readonly uniforms: HologramUniforms = createHologramUniforms();
  readonly emotionState: EmotionState = createEmotionState("neutral");
  emotion: NemesisEmotion = "neutral";
  gesture: GestureId = "none";
  /** World point the eyes and the head follow. null = straight ahead. */
  lookAt: THREE.Vector3 | null = null;
  /** World point the right arm points at. null = arm free. */
  pointAt: THREE.Vector3 | null = null;
  /** Mouth weights this frame, written by the speech engine. */
  readonly visemes: Partial<Record<Viseme, number>> = {};
  speaking = false;
  /** Extra face weights (a scripted expression). */
  facePatch: FacePose = {};

  private readonly model: THREE.Group;
  private readonly mixer: THREE.AnimationMixer;
  private readonly bones: Record<string, THREE.Bone> = {};
  private readonly rest: Record<string, THREE.Quaternion> = {};
  private readonly clean: Record<string, THREE.Quaternion> = {};
  private readonly curlAxis: Record<string, THREE.Vector3> = {};
  private readonly faces: THREE.SkinnedMesh[] = [];
  private readonly face: Record<string, number> = {};
  private readonly vowel: Record<string, number> = {};
  private readonly materials: THREE.ShaderMaterial[] = [];
  private readonly actions: Record<string, THREE.AnimationAction> = {};
  private readonly overlays: Record<string, THREE.AnimationAction> = {};
  private overlay: string | null = null;
  private time = 0;
  private nextBlink = 1.6;
  private blink = 0;
  private saccade = new THREE.Vector2();
  private nextSaccade = 1;
  private head = new THREE.Vector2();
  private eye = new THREE.Vector2();
  private fury: "angry" | "vengeance" = "angry";
  private readonly hot = new THREE.Color("#ff3a30");
  private readonly tmp = new THREE.Color();
  private point = 0;
  private chest = 0;
  private fist = 0;
  private pose = 0;
  private walkBlend = 0;
  private path: Array<{ x: number; z: number }> = [];
  private finalYaw: number | null = null;
  private onArrive: (() => void) | null = null;
  private readonly pointTarget = new THREE.Vector3();
  private readonly stance = { ...STANCE.neutral };
  private readonly stand = [1, 0, 0];
  private standing = 0;
  private nextStand = 7;
  private stepLeft = 0;
  private press = 0;
  private interest = 0;
  private relax = 1;
  private behind = 0;
  private tilt = 0;
  /** Metres the hips are raised over the take, to stand on straight legs. */
  private tall = 0;
  private readonly hipClean = new THREE.Vector3();
  private listening = 0;
  private wantListening = false;
  private readonly feet: Record<"Left" | "Right", Foot | null> = { Left: null, Right: null };
  /** 0..1: how much of the matter under the projection is seen. */
  solid = 0.24;

  constructor(assets: NemesisAssets, lite = false) {
    this.model = SkeletonUtils.clone(assets.gltf.scene) as THREE.Group;
    this.root.add(this.model);
    this.root.name = "nemesis";
    this.model.updateMatrixWorld(true);
    const map: Partial<Record<HologramPart, THREE.Texture>> = { skin: assets.textures.skin, teeth: assets.textures.teeth };
    this.model.traverse((o) => {
      if ((o as THREE.Bone).isBone) {
        this.bones[o.name] = o as THREE.Bone;
        this.rest[o.name] = o.quaternion.clone();
        this.clean[o.name] = o.quaternion.clone();
      }
      const mesh = o as THREE.SkinnedMesh;
      if (!mesh.isMesh) return;
      // GLTFLoader renames a mesh that shares its name with a bone ("Head" -> "Head_1"): the material name is the safe key
      const source = (mesh.material as THREE.Material).name.replace("nemesis_", "") as HologramPart;
      const part: HologramPart = source === ("head" as string) ? "skin" : source;
      const material = createHologramMaterial(part, this.uniforms, map[part] ?? null, part === "suit", lite);
      if (mesh.isSkinnedMesh) {
        // the packed positions are quantized: this matrix brings them back to metres in the rest pose
        const m = new THREE.Matrix4().multiplyMatrices(mesh.skeleton.bones[0].matrixWorld, mesh.skeleton.boneInverses[0]).multiply(mesh.bindMatrix);
        (material.uniforms.uRest.value as THREE.Matrix4).copy(m);
      }
      mesh.material = material;
      mesh.frustumCulled = false;
      mesh.renderOrder = part === "lashes" ? 3 : 2;
      this.materials.push(material);
      if (mesh.morphTargetDictionary) this.faces.push(mesh);
    });
    this.hipClean.copy(this.bones.Hips.position);
    // real height 1.69 m, feet on the floor
    const headTop = 1.775;
    this.model.scale.setScalar(NEMESIS_HEIGHT / headTop);
    this.computeCurlAxes();

    this.mixer = new THREE.AnimationMixer(this.model);
    for (const clip of assets.gltf.animations) {
      this.actions[clip.name] = this.mixer.clipAction(clip);
      const upper = new THREE.AnimationClip(`${clip.name}#upper`, clip.duration, clip.tracks.filter((t) => UPPER.test(t.name.split(".")[0])));
      this.overlays[clip.name] = this.mixer.clipAction(upper);
    }
    for (const name of [...STANDS, WALK_CLIP, "tired-hunched"]) {
      const a = this.actions[name];
      if (!a) continue;
      a.play();
      a.setEffectiveWeight(name === "idle-subtle" ? 1 : 0);
    }
  }

  get height(): number {
    return NEMESIS_HEIGHT;
  }
  /** World position of the eyes (the camera and the board use it). */
  eyePosition(out: THREE.Vector3): THREE.Vector3 {
    const h = this.bones.Head;
    return h ? out.set(0, 0.075, 0.1).applyMatrix4(h.matrixWorld) : out.copy(this.root.position).setY(this.root.position.y + 1.6);
  }
  get walking(): boolean {
    return this.path.length > 0;
  }

  private computeCurlAxes() {
    const wp = (n: string) => this.bones[n].getWorldPosition(new THREE.Vector3());
    for (const S of ["Left", "Right"]) {
      if (!this.bones[`${S}HandIndex1`]) continue;
      const across = wp(`${S}HandPinky1`).sub(wp(`${S}HandIndex1`)).normalize();
      for (const f of FINGERS) for (const i of [1, 2, 3]) {
        const b = this.bones[`${S}Hand${f}${i}`];
        this.curlAxis[b.name] = across.clone().multiplyScalar(S === "Left" ? 1 : -1).applyQuaternion(b.getWorldQuaternion(new THREE.Quaternion()).invert()).normalize();
      }
    }
  }

  setEmotion(emotion: NemesisEmotion, instant = false) {
    this.emotion = emotion;
    if (instant) for (let i = 0; i < 60; i += 1) stepEmotion(this.emotionState, emotion, 0.5);
  }

  setLookTarget(point: THREE.Vector3 | null) {
    this.lookAt = point;
  }
  setPointTarget(point: THREE.Vector3 | null) {
    this.pointAt = point;
  }
  setKeyLight(x: number, y: number, z: number) {
    this.uniforms.uKey.value.set(x, y, z).normalize();
  }
  /** 0 = nothing there, 1 = whole. */
  setReveal(v: number) {
    this.uniforms.uReveal.value = v;
  }
  setDissolve(v: number) {
    this.uniforms.uDissolve.value = v;
  }
  setVoiceLevel(v: number) {
    this.uniforms.uVoice.value = v;
  }
  setYaw(yaw: number) {
    this.root.rotation.y = yaw;
  }
  setVisible(on: boolean) {
    this.root.visible = on;
  }
  setSpeaking(on: boolean) {
    this.speaking = on;
  }

  setGesture(gesture: GestureId) {
    if (gesture === this.gesture) return;
    this.gesture = gesture;
    const next = GESTURE_CLIP[gesture];
    if (this.overlay && this.overlay !== next?.clip) this.overlays[this.overlay]?.fadeOut(0.7);
    this.overlay = next?.clip ?? null;
    if (next) {
      const a = this.overlays[next.clip];
      if (!a) return;
      a.reset();
      a.setLoop(next.loop ? THREE.LoopRepeat : THREE.LoopOnce, next.loop ? Infinity : 1);
      a.clampWhenFinished = false;
      a.timeScale = next.speed;
      a.setEffectiveWeight(next.weight * 6); // relative weight against the idle under it
      a.fadeIn(0.6).play();
    }
  }

  /** Walks a planned path. Real locomotion: turn first, then walk at the measured speed of the clip. */
  walk(path: Array<{ x: number; z: number }>, finalYaw: number | null, done?: () => void) {
    this.path = path.map((p) => ({ ...p }));
    this.finalYaw = finalYaw;
    this.onArrive = done ?? null;
    if (!this.path.length && finalYaw === null) this.finish();
  }
  private finish() {
    const cb = this.onArrive;
    this.onArrive = null;
    this.finalYaw = null;
    cb?.();
  }
  /** One or two steps towards the player or away from them, always facing them. Metres; negative = back. */
  step(metres: number) {
    if (!this.path.length) this.stepLeft = metres;
  }
  /** The other one has the word: she keeps still, looks and lets the face follow. */
  setListening(on: boolean) {
    this.wantListening = on;
  }
  /** 0..1: she leans in to look at something closely. */
  setInterest(v: number) {
    this.interest = v;
  }
  stop() {
    this.stepLeft = 0;
    this.path = [];
    this.onArrive = null;
    this.finalYaw = null;
  }
  place(x: number, y: number, z: number, yaw: number) {
    this.stop();
    this.root.position.set(x, y, z);
    this.root.rotation.y = yaw;
    this.feet.Left = this.feet.Right = null;
    this.walkBlend = 0;
  }

  update(dt: number) {
    dt = Math.min(dt, 0.1);
    this.time += dt;
    this.stepLocomotion(dt);
    stepEmotion(this.emotionState, this.emotion, dt);
    this.stepUniforms();
    const tired = this.emotion === "sad" || this.emotion === "remorse" ? 0.1 : 0;
    this.pose = damp(this.pose, tired, 1.6, dt);
    const want = STANCE[this.emotion];
    for (const k of Object.keys(want) as Array<keyof typeof want>) this.stance[k] = damp(this.stance[k], want[k], 1.5, dt);
    this.nextStand -= dt * (0.4 + this.stance.still);
    if (this.nextStand <= 0) {
      this.standing = (this.standing + 1 + Math.floor(Math.random() * 2)) % STANDS.length;
      this.nextStand = 5 + Math.random() * 8;
    }
    STANDS.forEach((name, i) => {
      this.stand[i] = damp(this.stand[i], i === this.standing ? 1 : 0, 1.1, dt);
      const a = this.actions[name];
      if (!a) return;
      a.timeScale = this.stance.tempo;
      a.setEffectiveWeight(Math.max(0.001, 1 - this.walkBlend) * (1 - this.pose) * this.stand[i]);
    });
    this.actions["tired-hunched"]?.setEffectiveWeight((1 - this.walkBlend) * this.pose);
    this.actions[WALK_CLIP]?.setEffectiveWeight(this.walkBlend);
    // three only rewrites a bone when its clip value changes: give it back the clean pose, or the corrections pile up
    for (const n in this.bones) this.bones[n].quaternion.copy(this.clean[n]);
    this.bones.Hips.position.copy(this.hipClean);
    this.mixer.update(dt);
    for (const n in this.bones) this.clean[n].copy(this.bones[n].quaternion);
    this.hipClean.copy(this.bones.Hips.position);
    this.root.updateMatrixWorld(true);
    this.listening = damp(this.listening, this.wantListening && !this.speaking ? 1 : 0, 3, dt);
    this.solveBody(dt);
    this.solveFeet(dt);
    this.solveLook(dt);
    this.solveArms(dt);
    this.stepFace(dt);
  }

  private stepLocomotion(dt: number) {
    const r = this.root;
    let speed = 0;
    const turnTo = (yaw: number, rate: number) => {
      const d = Math.atan2(Math.sin(yaw - r.rotation.y), Math.cos(yaw - r.rotation.y));
      const step = Math.sign(d) * Math.min(Math.abs(d), rate * dt * Math.min(1, 0.25 + Math.abs(d)));
      r.rotation.y += step;
      return Math.abs(d - step);
    };
    if (this.path.length) {
      const p = this.path[0];
      const dx = p.x - r.position.x;
      const dz = p.z - r.position.z;
      const dist = Math.hypot(dx, dz);
      const left = turnTo(Math.atan2(dx, dz), 2.6);
      const last = this.path.length === 1;
      if (dist < (last ? 0.02 : 0.16)) {
        this.path.shift();
      } else if (left < 0.9) {
        speed = WALK_SPEED * this.walkBlend * (last ? Math.min(1, 0.35 + dist * 1.6) : 1);
        const step = Math.min(dist, speed * dt);
        r.position.x += (dx / dist) * step;
        r.position.z += (dz / dist) * step;
      }
      this.walkBlend = damp(this.walkBlend, last && dist < 0.22 ? 0.45 : 1, 5, dt);
    } else if (Math.abs(this.stepLeft) > 0.01) {
      const dir = Math.sign(this.stepLeft);
      this.walkBlend = damp(this.walkBlend, Math.abs(this.stepLeft) < 0.12 ? 0.35 : 0.8, 6, dt);
      speed = dir * WALK_SPEED * 0.7 * this.walkBlend;
      const go = dir * Math.min(Math.abs(this.stepLeft), Math.abs(speed) * dt);
      r.position.x += Math.sin(r.rotation.y) * go;
      r.position.z += Math.cos(r.rotation.y) * go;
      this.stepLeft -= go;
    } else {
      this.walkBlend = damp(this.walkBlend, 0, 5.5, dt);
      if (this.finalYaw !== null) {
        if (turnTo(this.finalYaw, 2.2) < 0.02) this.finish();
      } else if (this.onArrive) this.finish();
    }
    const walk = this.actions[WALK_CLIP];
    if (walk) walk.timeScale = (speed < 0 ? Math.min(-0.45, speed / (WALK_SPEED * Math.max(this.walkBlend, 0.3))) : Math.max(0.55, speed / (WALK_SPEED * Math.max(this.walkBlend, 0.3)))) * (NEMESIS_HEIGHT / 1.775) ** -1;
  }

  private stepUniforms() {
    const e = this.emotionState;
    const u = this.uniforms;
    u.uTime.value = this.time;
    toColor(u.uRim.value, e.rim);
    toColor(u.uEye.value, e.eye);
    toColor(u.uCalm.value, EMOTION_PROFILES.neutral.body);
    toColor(u.uCalmRim.value, EMOTION_PROFILES.neutral.rim);
    // while the red front travels, the front carries the pure target colour
    if (this.emotion === "angry" || this.emotion === "vengeance") this.fury = this.emotion;
    if (e.redSpread > 0.02) {
      const hot = EMOTION_PROFILES[this.fury];
      this.hot.lerp(toColor(this.tmp, hot.body), 0.06);
      u.uBody.value.copy(this.hot);
      toColor(u.uRim.value, hot.rim);
      const calm = this.emotion === this.fury ? EMOTION_PROFILES.neutral : EMOTION_PROFILES[this.emotion];
      toColor(u.uCalm.value, calm.body);
      toColor(u.uCalmRim.value, calm.rim);
    } else {
      toColor(u.uBody.value, e.body);
      toColor(this.hot, EMOTION_PROFILES[this.fury].body);
    }
    u.uSpread.value = e.redSpread;
    u.uSolid.value = this.solid;
    // the pupil closes with anger and opens with what hurts; and it is never quite still
    const pupil = this.emotion === "angry" || this.emotion === "vengeance" ? 0.12 : this.emotion === "neutral" ? 0.45 : 0.8;
    u.uPupil.value += (pupil + Math.sin(this.time * 1.9) * 0.04 + Math.sin(this.time * 5.3) * 0.02 - u.uPupil.value) * 0.05;
    u.uEnergy.value = e.energy;
    u.uEyeIntensity.value = e.eyeIntensity;
    u.uDesat.value = e.desaturation;
    u.uPulse.value = Math.pow(0.5 + 0.5 * Math.sin(this.time * Math.PI * 2 * e.pulseHz), 3) * e.pulseDepth * 2;
    u.uGlitch.value = e.glitch * Math.pow(Math.max(0, Math.sin(this.time * 0.9) * Math.sin(this.time * 2.3 + 1)), 6);
  }

  /** Adds a rotation expressed in the actor's frame (x right, y up, z forward) to a bone. */
  private readonly q1 = new THREE.Quaternion();
  private readonly q2 = new THREE.Quaternion();
  private readonly q3 = new THREE.Quaternion();
  private readonly eul = new THREE.Euler();
  private twist(name: string, pitch: number, yaw: number, roll: number) {
    const b = this.bones[name];
    if (!b?.parent) return;
    this.eul.set(pitch, yaw, roll, "YXZ");
    this.root.getWorldQuaternion(this.q2);
    this.q1.setFromEuler(this.eul).premultiply(this.q2).multiply(this.q2.invert()); // world rotation
    b.parent.getWorldQuaternion(this.q3);
    b.quaternion.premultiply(this.q3).premultiply(this.q1).premultiply(this.q3.invert());
    b.updateMatrixWorld(true);
  }

  private solveBody(dt: number) {
    const e = this.emotionState;
    const breath = Math.sin(this.time * (1.15 + e.tension * 0.9));
    const amp = (0.012 + e.tension * 0.01) * (0.55 + 0.45 * this.stance.still);
    const st = this.stance;
    // speaking moves the trunk: she presses on the words instead of nodding at random
    let voice = 0;
    for (const w of Object.values(this.visemes)) voice = Math.max(voice, w ?? 0);
    this.press = damp(this.press, this.speaking ? voice : 0, 3.2, dt);
    const lean = (st.lean + this.interest * 0.14 + this.press * 0.022 * (0.4 + st.still)) * (1 - this.walkBlend);
    this.twist("Spine", lean * 0.6, 0, st.roll * 0.25);
    this.twist("Spine1", -breath * amp + e.headDrop * 0.28 + lean * 0.4, Math.sin(this.time * 0.31) * 0.022 * st.still, Math.sin(this.time * 0.23) * 0.014 * st.still);
    this.twist("Spine2", -breath * amp * 0.8 - e.tension * 0.035 + e.headDrop * 0.25, 0, 0);
    const lift = breath * 0.012 + e.tension * 0.07 + st.shoulders;
    this.twist("LeftShoulder", 0, 0, lift);
    this.twist("RightShoulder", 0, 0, -lift);
    this.fist = damp(this.fist, this.gesture === "clench" ? 1 : Math.max(0, e.tension - 0.55) * 1.4, 4, dt);
    for (const S of ["Left", "Right"]) for (const f of FINGERS) for (const i of [1, 2, 3]) {
      const b = this.bones[`${S}Hand${f}${i}`];
      if (!b || this.fist < 0.01) continue;
      this.q1.setFromAxisAngle(this.curlAxis[b.name], this.fist * (i === 1 ? 0.75 : 1.0) * (S === "Left" ? 1 : -1));
      this.q2.copy(this.rest[b.name]).multiply(this.q1);
      b.quaternion.slerp(this.q2, this.fist);
    }
  }

  private readonly v1 = new THREE.Vector3();
  private readonly v2 = new THREE.Vector3();
  private readonly v3 = new THREE.Vector3();
  private solveLook(dt: number) {
    const e = this.emotionState;
    let yaw = 0;
    let pitch = 0;
    const eye = this.eyePosition(this.v1);
    if (this.lookAt) {
      const d = this.v2.copy(this.lookAt).sub(eye);
      yaw = Math.atan2(d.x, d.z) - this.root.rotation.y;
      yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw));
      pitch = -Math.atan2(d.y, Math.hypot(d.x, d.z));
      if (Math.abs(yaw) > 2.2) yaw = 0; // behind: does not break the neck
    }
    // where the animated head already points
    const q = this.bones.Head.getWorldQuaternion(this.q1);
    const f = this.v3.set(0, 0, 1).applyQuaternion(q);
    let haveYaw = Math.atan2(f.x, f.z) - this.root.rotation.y;
    haveYaw = Math.atan2(Math.sin(haveYaw), Math.cos(haveYaw));
    const havePitch = -Math.asin(THREE.MathUtils.clamp(f.y, -1, 1));
    const hy = THREE.MathUtils.clamp(yaw * 0.86, -1.05, 1.05) - haveYaw;
    const hp = THREE.MathUtils.clamp(pitch * 0.8, -0.5, 0.5) - havePitch + e.headDrop + this.stance.chin;
    const rate = 3.4 + e.tension * 2.5;
    this.head.x = damp(this.head.x, hy + Math.sin(this.time * 0.47) * 0.025, rate, dt);
    this.head.y = damp(this.head.y, hp + Math.sin(this.time * 0.61 + 1) * 0.014 + (this.speaking ? Math.sin(this.time * 3.1) * 0.018 + Math.sin(this.time * 1.7) * 0.02 : 0), rate, dt);
    this.tilt = damp(this.tilt, this.gesture === "tilt" ? 0.17 : this.wantListening ? 0.09 : 0, 2.2, dt);
    const roll = Math.sin(this.time * 0.29) * 0.02 * this.stance.still + this.stance.roll + this.tilt;
    this.twist("Spine2", 0, this.head.x * 0.14, 0);
    this.twist("Neck", this.head.y * 0.35, this.head.x * 0.32, roll * 0.4);
    this.twist("Head", this.head.y * 0.65, this.head.x * 0.54, roll);

    // the eyes finish the job (and get there first)
    this.nextSaccade -= dt;
    if (this.nextSaccade <= 0) {
      // micro-adjustments: small and frequent when she studies you, wide and rare when she is somewhere else
      const wide = this.lookAt ? 0.05 * (0.35 + this.stance.still) : 0.12;
      this.saccade.set((Math.random() - 0.5) * wide, (Math.random() - 0.5) * wide * 0.6);
      this.nextSaccade = (0.35 + Math.random() * 1.7) / (0.35 + this.stance.still);
    }
    const f2 = this.v3.set(0, 0, 1).applyQuaternion(this.bones.Head.getWorldQuaternion(this.q1));
    let ry = this.root.rotation.y + yaw - Math.atan2(f2.x, f2.z);
    ry = Math.atan2(Math.sin(ry), Math.cos(ry));
    const rp = pitch + Math.asin(THREE.MathUtils.clamp(f2.y, -1, 1));
    const avoid = this.emotion === "remorse" ? 0.16 : 0;
    this.eye.x = damp(this.eye.x, THREE.MathUtils.clamp(ry, -0.55, 0.55) + this.saccade.x, 16, dt);
    this.eye.y = damp(this.eye.y, THREE.MathUtils.clamp(rp + avoid, -0.35, 0.4) + this.saccade.y, 16, dt);
  }

  private aim(name: string, childName: string, dir: THREE.Vector3, w: number) {
    const b = this.bones[name];
    const c = this.bones[childName];
    if (!b?.parent || !c) return;
    const cur = c.getWorldPosition(new THREE.Vector3()).sub(b.getWorldPosition(new THREE.Vector3())).normalize();
    this.q1.setFromUnitVectors(cur, dir);
    b.parent.getWorldQuaternion(this.q3);
    this.q2.copy(this.q3).invert().multiply(this.q1).multiply(this.q3).multiply(b.quaternion);
    b.quaternion.slerp(this.q2, w);
    b.updateMatrixWorld(true);
  }

  private solveArms(dt: number) {
    const ease = (t: number) => t * t * (3 - 2 * t);
    if (this.pointAt) {
      if (this.point < 0.02) this.pointTarget.copy(this.pointAt);
      else this.pointTarget.lerp(this.pointAt, 1 - Math.exp(-4 * dt));
    }
    const canPoint = this.pointAt && !this.walking;
    this.point = THREE.MathUtils.clamp(this.point + (canPoint ? dt / 0.8 : -dt / 0.7), 0, 1);
    this.chest = THREE.MathUtils.clamp(this.chest + (this.gesture === "hand-on-chest" && !canPoint ? dt / 1.1 : -dt / 0.8), 0, 1);
    const right = this.v1.set(1, 0, 0).applyQuaternion(this.root.getWorldQuaternion(new THREE.Quaternion()));
    const root = this.root.getWorldQuaternion(new THREE.Quaternion());
    const ahead = new THREE.Vector3(0, 0, 1).applyQuaternion(root);
    const still = !this.walking && this.walkBlend < 0.5;
    this.relax = damp(this.relax, still && REST_POSE.has(this.gesture) ? 1 : 0, 2.6, dt);
    this.behind = THREE.MathUtils.clamp(this.behind + (still && this.gesture === "hands-behind" && !canPoint ? dt / 1.3 : -dt / 0.9), 0, 1);
    const sway = Math.sin(this.time * 0.8) * 0.02 * this.stance.still;
    if (this.relax > 0.01) for (const [S, s] of [["Left", 1], ["Right", -1]] as const) {
      // hanging from the shoulder, elbow a little open, and the hand asleep. With anger the arms stiffen away from the body
      const tense = this.emotionState.tension;
      const w = this.relax * 0.86 * (1 - this.behind);
      this.aim(`${S}Arm`, `${S}ForeArm`, new THREE.Vector3(0, -1, 0).addScaledVector(right, s * (0.15 + tense * 0.13 + sway)).addScaledVector(ahead, -0.05 - tense * 0.05).normalize(), w);
      this.aim(`${S}ForeArm`, `${S}Hand`, new THREE.Vector3(0, -1, 0).addScaledVector(right, s * 0.04).addScaledVector(ahead, 0.16 + tense * 0.12 + sway * s).normalize(), w);
    }
    if (this.behind > 0) for (const [S, s] of [["Left", 1], ["Right", -1]] as const) {
      const w = ease(this.behind);
      // the hands meet at the small of the back: first the elbow goes back, then the forearm closes
      this.aim(`${S}Arm`, `${S}ForeArm`, new THREE.Vector3(0, -1, 0).addScaledVector(right, s * 0.34).addScaledVector(ahead, -0.42).normalize(), Math.min(1, w * 1.5));
      const meet = new THREE.Vector3(s * 0.015, 0.03 + s * 0.012, -0.175).applyQuaternion(root).add(this.bones.Hips.getWorldPosition(new THREE.Vector3()));
      const elbow = this.bones[`${S}ForeArm`].getWorldPosition(new THREE.Vector3());
      this.aim(`${S}ForeArm`, `${S}Hand`, meet.sub(elbow).normalize(), w);
      this.aim(`${S}Hand`, `${S}HandMiddle1`, new THREE.Vector3(0, -0.5, 0).addScaledVector(right, -s).addScaledVector(ahead, -0.1).normalize(), w * 0.8);
    }
    if (this.point > 0) {
      const w = ease(this.point);
      // the arm on the target's side points
      const side = this.v2.copy(this.pointTarget).sub(this.root.position).dot(right) > 0 ? "Left" : "Right";
      const sh = this.bones[`${side}Arm`].getWorldPosition(new THREE.Vector3());
      const dir = this.pointTarget.clone().sub(sh).normalize();
      const upper = dir.clone().add(new THREE.Vector3(0, -0.24, 0)).addScaledVector(right, side === "Left" ? 0.14 : -0.14).normalize();
      this.aim(`${side}Arm`, `${side}ForeArm`, upper, w);
      this.aim(`${side}ForeArm`, `${side}Hand`, dir, w);
      this.aim(`${side}Hand`, `${side}HandMiddle1`, dir, w * 0.9);
      for (const f of FINGERS) for (const i of [1, 2, 3]) {
        const b = this.bones[`${side}Hand${f}${i}`];
        this.q2.copy(this.rest[b.name]);
        if (f !== "Index") this.q2.multiply(this.q1.setFromAxisAngle(this.curlAxis[b.name], (i === 1 ? 0.7 : 1.05) * (side === "Left" ? 1 : -1)));
        b.quaternion.slerp(this.q2, w);
      }
    }
    if (this.chest > 0) {
      const w = ease(this.chest);
      const chest = new THREE.Vector3(0.0, 0.0, 0.15).applyMatrix4(this.bones.Spine2.matrixWorld);
      const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(this.root.getWorldQuaternion(new THREE.Quaternion()));
      const sh = this.bones.RightArm.getWorldPosition(new THREE.Vector3());
      const elbowDir = new THREE.Vector3(0, -1, 0).addScaledVector(right, -0.42).addScaledVector(fwd, 0.28).normalize();
      this.aim("RightArm", "RightForeArm", elbowDir, w);
      const el = this.bones.RightForeArm.getWorldPosition(sh);
      this.aim("RightForeArm", "RightHand", chest.addScaledVector(fwd, 0.085).sub(el).normalize(), w);
      this.aim("RightHand", "RightHandMiddle1", new THREE.Vector3().addScaledVector(right, 1).addScaledVector(fwd, -0.12).setY(0.3).normalize(), w * 0.85);
    }
  }

  /**
   * The feet stay where they are. The idle takes, their blends and a turn of the
   * body would drag them: each foot holds its place, and when it is too far from
   * where the body wants it, it takes a short step. One foot at a time.
   */
  private readonly hipP = new THREE.Vector3();
  private readonly kneeP = new THREE.Vector3();
  private readonly ankP = new THREE.Vector3();
  private readonly goalP = new THREE.Vector3();
  private readonly poleP = new THREE.Vector3();
  private readonly footQ = new THREE.Quaternion();
  private solveFeet(dt: number) {
    if (this.walkBlend > 0.06) {
      this.feet.Left = this.feet.Right = null;
      this.solveWalk(dt);
      return;
    }
    const hold = 1 - this.walkBlend / 0.06;
    // the takes stand with bent knees and feet apart, like someone about to run: she stands tall
    const hips = this.bones.Hips;
    const centre = hips.getWorldPosition(this.hipP).clone();
    let room = 0.11;
    const wide = 0.5;
    const deep = 0.3;
    const front = new THREE.Vector3(0, 0, 1).applyQuaternion(this.root.getWorldQuaternion(new THREE.Quaternion()));
    /** The foot of the take, brought under the hips: across and along the body. */
    const under = (a: THREE.Vector3, y: number) => {
      const dx = a.x - centre.x;
      const dz = a.z - centre.z;
      const along = dx * front.x + dz * front.z;
      return a.set(centre.x + (dx - along * front.x) * wide + along * front.x * deep, y, centre.z + (dz - along * front.z) * wide + along * front.z * deep);
    };
    for (const S of ["Left", "Right"] as const) {
      const h = this.bones[`${S}UpLeg`].getWorldPosition(this.hipP);
      const k = this.bones[`${S}Leg`].getWorldPosition(this.kneeP);
      const a = this.bones[`${S}Foot`].getWorldPosition(this.ankP);
      const reach = (h.distanceTo(k) + k.distanceTo(a)) * (this.pose > 0.05 ? 0.975 : 0.988);
      const sunk = Math.max(0, this.root.position.y + 0.012 - (this.bones[`${S}ToeBase`]?.getWorldPosition(this.poleP).y ?? 1));
      const drop = h.y - a.y - sunk;
      under(a, a.y);
      const flat = Math.hypot(a.x - h.x, a.z - h.z);
      room = Math.min(room, Math.sqrt(Math.max(0, reach * reach - flat * flat)) - drop);
    }
    this.tall = damp(this.tall, Math.max(0, room) * hold, 4, dt);
    if (hips.parent && this.tall > 0.0005) {
      hips.position.copy(hips.parent.worldToLocal(centre.clone().setY(centre.y + this.tall)));
      hips.updateMatrixWorld(true);
    }
    for (const S of ["Left", "Right"] as const) {
      const up = this.bones[`${S}UpLeg`];
      const low = this.bones[`${S}Leg`];
      const foot = this.bones[`${S}Foot`];
      if (!up || !low || !foot?.parent) return;
      const a = foot.getWorldPosition(this.ankP);
      const shin = low.getWorldPosition(this.kneeP).distanceTo(a);
      under(a, a.y - this.tall);
      const f = (this.feet[S] ??= { x: a.x, z: a.z, fx: a.x, fz: a.z, t: 1 });
      const other = this.feet[S === "Left" ? "Right" : "Left"];
      if (f.t >= 1 && Math.hypot(a.x - f.x, a.z - f.z) > 0.075 && (!other || other.t >= 1)) {
        f.fx = f.x;
        f.fz = f.z;
        f.t = 0;
      }
      // some takes sink the toes: the ground is the ground
      const toe = (this.bones[`${S}ToeBase`]?.getWorldPosition(this.poleP).y ?? 0) - this.tall;
      let lift = Math.max(0, this.root.position.y + 0.012 - toe);
      if (f.t < 1) {
        f.t = Math.min(1, f.t + dt / 0.42);
        const k = f.t * f.t * (3 - 2 * f.t);
        f.x = f.fx + (a.x - f.fx) * k;
        f.z = f.fz + (a.z - f.fz) * k;
        lift += Math.sin(Math.PI * f.t) * 0.035;
      }
      const goal = this.goalP.set(a.x + (f.x - a.x) * hold, a.y + lift, a.z + (f.z - a.z) * hold);
      const h = up.getWorldPosition(this.hipP);
      const k = low.getWorldPosition(this.kneeP);
      const la = h.distanceTo(k);
      const lb = shin;
      const dir = goal.clone().sub(h);
      const d = Math.min(dir.length(), (la + lb) * 0.999);
      dir.normalize();
      // the knee keeps pointing where the take had it
      const pole = this.poleP.copy(k).sub(h);
      pole.addScaledVector(dir, -pole.dot(dir));
      pole.normalize().addScaledVector(front, 1.6); // mostly forward: knees never bow out
      pole.addScaledVector(dir, -pole.dot(dir));
      if (pole.lengthSq() < 1e-6) pole.set(0, 0, 1).applyQuaternion(this.root.getWorldQuaternion(this.q2));
      pole.normalize();
      const along = (la * la - lb * lb + d * d) / (2 * d);
      const out = Math.sqrt(Math.max(0, la * la - along * along));
      const knee = h.clone().addScaledVector(dir, along).addScaledVector(pole, out);
      foot.getWorldQuaternion(this.footQ);
      this.aim(`${S}UpLeg`, `${S}Leg`, knee.sub(h).normalize(), 1);
      this.aim(`${S}Leg`, `${S}Foot`, goal.clone().sub(low.getWorldPosition(this.kneeP)).normalize(), 1);
      foot.quaternion.copy(foot.parent.getWorldQuaternion(this.q2).invert().multiply(this.footQ));
      foot.updateMatrixWorld(true);
    }
  }

  /**
   * The take of the walk marches: bent legs and high knees. She walks tall. The
   * hips rise until the leg that carries her is almost straight, and the other
   * foot passes low. Where the feet land is not touched, so they do not slide.
   */
  private solveWalk(dt: number) {
    const hips = this.bones.Hips;
    const floor = this.root.position.y;
    const w = Math.min(1, this.walkBlend / 0.35);
    let room = 0.12;
    for (const S of ["Left", "Right"] as const) {
      const h = this.bones[`${S}UpLeg`].getWorldPosition(this.hipP);
      const k = this.bones[`${S}Leg`].getWorldPosition(this.kneeP);
      const a = this.bones[`${S}Foot`].getWorldPosition(this.ankP);
      if (a.y - floor > 0.16) continue; // in the air
      const reach = (h.distanceTo(k) + k.distanceTo(a)) * 0.985;
      const flat = Math.hypot(a.x - h.x, a.z - h.z);
      room = Math.min(room, Math.sqrt(Math.max(0, reach * reach - flat * flat)) - (h.y - a.y));
    }
    this.tall = damp(this.tall, Math.max(0, room), 9, dt);
    if (hips.parent && this.tall > 0.0005) {
      const centre = hips.getWorldPosition(this.hipP);
      hips.position.copy(hips.parent.worldToLocal(centre.setY(centre.y + this.tall)));
      hips.updateMatrixWorld(true);
    }
    const front = new THREE.Vector3(0, 0, 1).applyQuaternion(this.root.getWorldQuaternion(new THREE.Quaternion()));
    for (const S of ["Left", "Right"] as const) {
      const up = this.bones[`${S}UpLeg`];
      const low = this.bones[`${S}Leg`];
      const foot = this.bones[`${S}Foot`];
      if (!foot?.parent) return;
      const a = foot.getWorldPosition(this.ankP);
      const shin = low.getWorldPosition(this.kneeP).distanceTo(a);
      const toe = (this.bones[`${S}ToeBase`]?.getWorldPosition(this.poleP).y ?? 0) - this.tall;
      const y = a.y - this.tall + Math.max(0, floor + 0.012 - toe);
      const over = Math.max(0, y - floor - 0.13);
      const goal = this.goalP.set(a.x, y - over * 0.5 * w, a.z);
      const h = up.getWorldPosition(this.hipP);
      const k = low.getWorldPosition(this.kneeP);
      const la = h.distanceTo(k);
      const dir = goal.clone().sub(h);
      const d = Math.min(dir.length(), (la + shin) * 0.998);
      dir.normalize();
      const pole = this.poleP.copy(k).sub(h);
      pole.addScaledVector(dir, -pole.dot(dir)).normalize().addScaledVector(front, 1.2);
      pole.addScaledVector(dir, -pole.dot(dir)).normalize();
      const along = (la * la - shin * shin + d * d) / (2 * d);
      const knee = h.clone().addScaledVector(dir, along).addScaledVector(pole, Math.sqrt(Math.max(0, la * la - along * along)));
      foot.getWorldQuaternion(this.footQ);
      this.aim(`${S}UpLeg`, `${S}Leg`, knee.sub(h).normalize(), 1);
      this.aim(`${S}Leg`, `${S}Foot`, goal.clone().sub(low.getWorldPosition(this.kneeP)).normalize(), 1);
      foot.quaternion.copy(foot.parent.getWorldQuaternion(this.q2).invert().multiply(this.footQ));
      foot.updateMatrixWorld(true);
    }
  }

  private stepFace(dt: number) {
    const goal: Record<string, number> = { ...FACE[this.emotion] };
    for (const m of MICRO) {
      const n = Math.sin((this.time * 6.283) / m.period) * Math.sin(this.time * 1.31 + m.period);
      goal[m.morph] = (goal[m.morph] ?? 0) + Math.max(0, n) * m.amount;
    }
    // tension is never still: the jaw works and the lower lid trembles
    const tense = Math.max(0, this.emotionState.tension - 0.35);
    if (tense > 0) {
      const jaw = Math.max(0, Math.sin(this.time * 2.1) * Math.sin(this.time * 0.73 + 1));
      goal.mouthPressLeft = (goal.mouthPressLeft ?? 0) + jaw * tense * 0.5;
      goal.mouthPressRight = (goal.mouthPressRight ?? 0) + jaw * tense * 0.5;
      goal.jawForward = (goal.jawForward ?? 0) + jaw * tense * 0.25;
      goal.eyeSquintLeft = (goal.eyeSquintLeft ?? 0) + Math.sin(this.time * 31) * Math.sin(this.time * 7.3) * tense * 0.06;
    }
    // listening: the brows rise a little and the mouth lets go
    if (this.listening > 0.01) {
      goal.browInnerUp = Math.max(goal.browInnerUp ?? 0, 0.22 * this.listening);
      goal.browOuterUpLeft = Math.max(goal.browOuterUpLeft ?? 0, 0.25 * this.listening);
      goal.mouthPressLeft = (goal.mouthPressLeft ?? 0) * (1 - 0.6 * this.listening);
      goal.mouthPressRight = (goal.mouthPressRight ?? 0) * (1 - 0.6 * this.listening);
    }
    for (const [k, v] of Object.entries(this.facePatch)) goal[k] = v;
    // speech relaxes the pose of the lips so both can be read
    let open = 0;
    for (const v of Object.values(this.visemes)) open = Math.max(open, v ?? 0);
    for (const k of Object.keys(goal)) if (k.startsWith("mouth") || k.startsWith("jaw")) goal[k] *= 1 - open * 0.55;
    const keys = new Set([...Object.keys(this.face), ...Object.keys(goal)]);
    for (const k of keys) if (!k.startsWith("viseme") && !k.startsWith("eyeLook")) this.face[k] = damp(this.face[k] ?? 0, goal[k] ?? 0, 4.5, dt);
    const force = this.emotion === "angry" ? 1.12 : this.emotion === "neutral" ? 1 : 0.86;
    const vowels: Record<string, number> = {};
    for (const [k, v] of Object.entries(this.visemes)) {
      const shape = VOWELS[k];
      if (shape) for (const m in shape) vowels[m] = Math.min(1, (vowels[m] ?? 0) + shape[m] * (v ?? 0) * force);
      else this.face[k] = damp(this.face[k] ?? 0, (v ?? 0) * 0.8 * force, 26, dt);
    }
    for (const k of new Set([...Object.keys(this.vowel), ...Object.keys(vowels)])) this.vowel[k] = damp(this.vowel[k] ?? 0, vowels[k] ?? 0, 26, dt);
    // blink
    this.nextBlink -= dt;
    if (this.nextBlink <= 0) {
      this.blink = 1;
      this.nextBlink = Math.random() < 0.16 ? 0.28 : (this.emotion === "vengeance" ? 6 : this.emotion === "sad" ? 1.6 : 2.2) + Math.random() * 3.8;
    }
    this.blink = Math.max(0, this.blink - dt / 0.19);
    const lid = Math.sin(Math.min(1, this.blink) * Math.PI);
    const look = this.eye;
    const set = (n: string, v: number) => (this.face[n] = v);
    set("eyeLookOutLeft", Math.max(0, look.x) * 1.7);
    set("eyeLookInRight", Math.max(0, look.x) * 1.7);
    set("eyeLookInLeft", Math.max(0, -look.x) * 1.7);
    set("eyeLookOutRight", Math.max(0, -look.x) * 1.7);
    set("eyeLookDownLeft", Math.max(0, look.y) * 1.9);
    set("eyeLookDownRight", Math.max(0, look.y) * 1.9);
    set("eyeLookUpLeft", Math.max(0, -look.y) * 1.9);
    set("eyeLookUpRight", Math.max(0, -look.y) * 1.9);
    for (const mesh of this.faces) {
      const dict = mesh.morphTargetDictionary;
      const inf = mesh.morphTargetInfluences;
      if (!dict || !inf) continue;
      for (const k in dict) {
        let v = (this.face[k] ?? 0) + (this.vowel[k] ?? 0);
        if (k === "eyeBlinkLeft" || k === "eyeBlinkRight") v = Math.max(v, lid);
        inf[dict[k]] = THREE.MathUtils.clamp(v, 0, 1);
      }
    }
  }

  dispose() {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.model);
    this.materials.forEach((m) => m.dispose());
    this.root.removeFromParent();
  }
}
