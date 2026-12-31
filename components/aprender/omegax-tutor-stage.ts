import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import type { FacePose, Gesture } from "@/lib/ai/omegax-face";
import { HANDS, armJoints, bodyJoints, eyeTurn, handState, muscles, reach, type Bone, type HandState, type Joints, type Muscle } from "@/lib/ai/omegax-tutor-rig";
import type { TutorId } from "@/lib/ai/omegax-tutors";

/**
 * The teachers in three dimensions. The models are ours: scripts/arte3d/tutores builds them (editable .blend files
 * in its `fuente` folder) and they travel as GLB in public/omegax/profes, with a lighter one for phones. One
 * single WebGL context serves every teacher that is on the page (a browser only gives a few); each one copies its picture to its own canvas.
 */
type Joint = { bone: THREE.Bone; /** Turn of the bone at rest, and the inverse of its parent's: the rig speaks in the axes of the world. */ rest: THREE.Quaternion; up: THREE.Quaternion };
type Model = { root: THREE.Group; joints: Map<string, Joint>; bones: Bone[]; faces: THREE.Mesh[]; pen: THREE.Object3D };
export type StageState = { pose: FacePose; gesture: Gesture; now: number };
export type Shot = "bust" | "waist";
/** What each framing sees: centre and height, in heads. */
const SHOTS: Record<Shot, { y: number; h: number; ratio: number }> = { bust: { y: -0.60, h: 2.90, ratio: 0.94 }, waist: { y: -0.60, h: 2.94, ratio: 0.88 } };
export const shotRatio = (shot: Shot) => SHOTS[shot].ratio;

let shared: { renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera } | null = null, broken = false;
const models = new Map<TutorId, Promise<Model>>();
function studio() {
  if (shared || broken) return shared;
  try {
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" }); renderer.setPixelRatio(1); renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 0.98; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.setClearColor(0, 0);
    renderer.domElement.addEventListener("webglcontextlost", () => { broken = true; shared = null; models.clear(); });
    const scene = new THREE.Scene(), room = new RoomEnvironment(), pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(room, 0.035).texture; scene.environmentIntensity = 0.36; pm.dispose(); room.dispose();
    const key = new THREE.DirectionalLight("#ffefd9", 2.75); key.position.set(-2.6, 3.0, 4.2); key.target.position.set(0, -0.6, 0); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -1.7, right: 1.7, top: 1.8, bottom: -1.9, near: 1, far: 9 }); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.014; key.shadow.radius = 4;
    const fill = new THREE.DirectionalLight("#cfe0ff", 0.55); fill.position.set(3.5, 0.6, 2.5); const rim = new THREE.DirectionalLight("#fff4e2", 1.5); rim.position.set(2.4, 2.4, -3.2); const rim2 = new THREE.DirectionalLight("#cfe4ff", 0.7); rim2.position.set(-2.8, 1.4, -2.8);
    scene.add(key, key.target, fill, rim, rim2, new THREE.HemisphereLight("#eef4ff", "#c79c78", 0.55)); shared = { renderer, scene, camera: new THREE.PerspectiveCamera(17, 1, 1, 40) };
  } catch { broken = true; }
  return shared;
}
export const stageAvailable = () => typeof window !== "undefined" && !broken && Boolean(studio());

/** The gloss stops where the surface is occluded (under the nose, inside the hair) and never sparks at the edge of a silhouette; `warm`: skin lets light in, so the edge of its shadow is warm and soft instead of grey. */
function finish(m: THREE.MeshPhysicalMaterial, warm: boolean, top: number) {
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace("#include <aomap_fragment>", `#include <aomap_fragment>\n float gloss = vColor.a * vColor.a; reflectedLight.directSpecular = min( reflectedLight.directSpecular, vec3( ${top.toFixed(2)} ) ) * gloss; reflectedLight.indirectSpecular = min( reflectedLight.indirectSpecular, vec3( ${top.toFixed(2)} ) ) * gloss;`);
    if (warm) s.fragmentShader = s.fragmentShader.replace("#include <lights_physical_pars_fragment>", THREE.ShaderChunk.lights_physical_pars_fragment.replace("vec3 irradiance = dotNL * directLight.color;", "float rawNL = dot( geometryNormal, directLight.direction ); vec3 irradiance = ( dotNL + vec3( 0.26, 0.085, 0.045 ) * smoothstep( -0.42, 0.18, rawNL ) * ( 1.0 - dotNL ) ) * directLight.color;"));
  }; m.customProgramCacheKey = () => "omx" + warm + top; return m;
}
/** The materials of the file keep their name and their texture; the finish (soft skin, matt cloth) belongs to this light. */
function paint(name: string, map: THREE.Texture | null): THREE.Material {
  const std = (o: THREE.MeshPhysicalMaterialParameters) => new THREE.MeshPhysicalMaterial({ vertexColors: true, map, ...o }), kind = name.split("-").pop()!;
  if (kind === "piel" || kind === "cabeza") return finish(std({ roughness: 0.52, specularIntensity: 0.55, envMapIntensity: 0.8 }), true, 0.2);
  if (kind === "pelo") return finish(std({ roughness: 0.44, specularIntensity: 0.55, envMapIntensity: 0.95 }), false, 0.3);
  if (kind === "ojo") return std({ roughness: 0.1, envMapIntensity: 0.55 }); if (kind === "diente") return std({ roughness: 0.25 }); if (kind === "metal") return std({ roughness: 0.27, metalness: 0.8, envMapIntensity: 1.9 }); if (kind === "objeto") return std({ roughness: 0.4 });
  if (kind === "brillo") return new THREE.MeshBasicMaterial({ color: "#ffffff", toneMapped: false });
  return finish(std({ roughness: 0.94, specularIntensity: 0.25, envMapIntensity: 0.75 }), false, 0.08);
}
/** Phones and modest computers get the light file: same bones, same muscles, less than half the triangles. */
export function wantsLight(nav: { deviceMemory?: number; hardwareConcurrency?: number; connection?: { saveData?: boolean } } = navigator, coarse = typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches): boolean {
  return coarse || Boolean(nav.connection?.saveData) || (nav.deviceMemory ?? 8) <= 3 || (nav.hardwareConcurrency ?? 8) <= 3;
}
async function load(id: TutorId): Promise<Model> {
  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder); const { scene: root } = await loader.loadAsync(`/omegax/profes/${id}${wantsLight() ? "-ligero" : ""}.glb`); root.updateMatrixWorld(true);
  const joints = new Map<string, Joint>(), bones: Bone[] = [], faces: THREE.Mesh[] = [], made = new Map<string, THREE.Material>(), order: THREE.Bone[] = [];
  root.traverse((o) => { if ((o as THREE.Bone).isBone) order.push(o as THREE.Bone); });
  for (const bone of order) { const c = bone.getWorldPosition(new THREE.Vector3()); joints.set(bone.name, { bone, rest: bone.getWorldQuaternion(new THREE.Quaternion()), up: bone.parent!.getWorldQuaternion(new THREE.Quaternion()).invert() }); bones.push({ n: bone.name, p: order.indexOf(bone.parent as THREE.Bone), c: [c.x, c.y, c.z] }); }
  root.traverse((o) => {
    const mesh = o as THREE.Mesh; if (!mesh.isMesh) return; const old = mesh.material as THREE.MeshStandardMaterial;
    let m = made.get(old.name); if (!m) { if (old.map) old.map.anisotropy = 4; m = paint(old.name, old.map); m.name = old.name; made.set(old.name, m); } mesh.material = m; old.dispose();
    const part = old.name.split("-").pop()!; mesh.frustumCulled = false; mesh.castShadow = !["ojo", "brillo", "diente"].includes(part) && !/pestanas|lengua/.test(mesh.name + (mesh.parent?.name ?? "")); mesh.receiveShadow = part !== "brillo"; if (mesh.morphTargetDictionary) faces.push(mesh);
  });
  // The marker he draws with, held by the hand on the right of the screen.
  const pen = new THREE.Group(), tube = (r: number, h: number, y: number, c: string, r2 = r) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r2, r, h, 14), new THREE.MeshStandardMaterial({ color: c, roughness: 0.35 })); o.position.y = y; o.castShadow = true; pen.add(o); }; tube(0.024, 0.34, 0, "#d8402f"); tube(0.0215, 0.05, 0.19, "#f3f1ec", 0.018); tube(0.013, 0.035, 0.23, "#1d1b22", 0.007);
  const hand = joints.get("manoD")!, wrist = hand.bone.getWorldPosition(new THREE.Vector3()), dir = new THREE.Vector3(0.62, -0.785, 0).normalize(), nor = new THREE.Vector3(0.785, 0.62, 0).normalize(), at = wrist.clone().addScaledVector(dir, 0.27).addScaledVector(nor, -0.115).add(new THREE.Vector3(0, 0, 0.075)), turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().multiplyScalar(0.82).addScaledVector(nor, -0.25).add(new THREE.Vector3(0, 0, 0.45)).normalize());
  hand.bone.add(pen); pen.position.copy(hand.bone.worldToLocal(at)); pen.quaternion.copy(hand.rest).invert().multiply(turn); pen.scale.setScalar(1 / hand.bone.getWorldScale(new THREE.Vector3()).x); pen.visible = false;
  return { root, joints, bones, faces, pen };
}
export const loadTutor = (id: TutorId): Promise<Model> => { let m = models.get(id); if (!m) { m = load(id); m.catch(() => models.delete(id)); models.set(id, m); } return m; };

const turns: Joints = new Map(), local = new THREE.Quaternion();
export type Stage = { draw: (s: StageState) => void; dispose: () => void };
/** One teacher on one canvas. The hands keep their own state, so two canvases of the same teacher do not fight over them. */
export async function openStage(canvas: HTMLCanvasElement, id: TutorId, shot: Shot): Promise<Stage> {
  const s = studio(); if (!s) throw new Error("no webgl"); const m = await loadTutor(id), ctx = canvas.getContext("2d")!, hands: [HandState, HandState] = [handState(HANDS.rest.right), handState(HANDS.rest.right)]; let last = 0;
  const draw = ({ pose, gesture, now }: StageState) => {
    if (!shared) throw new Error("context lost"); const dpr = Math.min(2, window.devicePixelRatio || 1), w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr); if (w < 8 || h < 8) return; if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const dt = last ? Math.min(80, now - last) : 1_000; last = now;
    // Muscles.
    const M = muscles(pose); for (const f of m.faces) for (const [name, i] of Object.entries(f.morphTargetDictionary!)) f.morphTargetInfluences![i] = M[name as Muscle] ?? 0;
    // Arms: the hand of the gesture, and the other one resting (or its pair).
    const g = HANDS[gesture]; [g.right, g.left ?? HANDS.rest.right].forEach((goal, i) => { const up = goal === HANDS.rest.right ? 0 : 1, a = goal.at; reach(hands[i], { ...goal, at: [a[0] + pose.armX * 0.05 * up, a[1] + pose.armY * 0.045 * up + pose.lift * 0.05 + pose.breath * 0.008, a[2]], fingers: [goal.fingers[0] + pose.wag * (gesture === "wave" ? 0.42 : 0.12) * up, goal.fingers[1], goal.fingers[2]] }, dt); });
    turns.clear(); armJoints(m.bones, 1, hands[0], turns); armJoints(m.bones, -1, hands[1], turns); bodyJoints(pose, turns); const eyes = eyeTurn(pose); turns.set("ojoI", eyes); turns.set("ojoD", eyes);
    // The rig speaks in the axes of the world; each bone of the file has its own: from one to the other.
    for (const [name, q] of turns) { const j = m.joints.get(name); if (j) j.bone.quaternion.copy(local.copy(j.up).multiply(q).multiply(j.rest)); }
    m.pen.visible = gesture === "draw" && hands[0].at.y > -1.35;
    m.root.position.set(pose.turn * 0.02, pose.lift * 0.05 + pose.breath * 0.006, pose.lean * 0.16);
    const { renderer, scene, camera } = shared, S = SHOTS[shot], size = renderer.getSize(new THREE.Vector2()); if (size.x < w || size.y < h) renderer.setSize(Math.max(w, size.x), Math.max(h, size.y), false);
    const full = renderer.getSize(size); camera.aspect = w / h; const dist = S.h / 2 / Math.tan((camera.fov * Math.PI) / 360) * Math.max(1, S.ratio / (w / h)); camera.position.set(0, S.y + 0.12, dist); camera.lookAt(0, S.y, 0); camera.updateProjectionMatrix();
    scene.add(m.root); renderer.setViewport(0, 0, w, h); renderer.setScissor(0, 0, w, h); renderer.setScissorTest(true); renderer.render(scene, camera); scene.remove(m.root);
    ctx.clearRect(0, 0, w, h); ctx.drawImage(renderer.domElement, 0, full.y - h, w, h, 0, 0, w, h);
  };
  return { draw, dispose: () => { ctx.clearRect(0, 0, canvas.width, canvas.height); } };
}
