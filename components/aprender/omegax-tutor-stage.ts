import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { FacePose, Gesture } from "@/lib/ai/omegax-face";
import { HANDS, armJoints, bodyJoints, handState, muscles, reach, type Bone, type HandState, type Joints, type Muscle } from "@/lib/ai/omegax-tutor-rig";
import type { TutorId } from "@/lib/ai/omegax-tutors";

/**
 * The teachers in three dimensions. The models are ours: they are sculpted by scripts/arte3d and live in public/omegax/profes. One
 * single WebGL context serves every teacher that is on the page (a browser only gives a few); each one copies its picture to its own canvas.
 */
type Slot = [offset: number, length: number];
type Piece = { n: string; mat: string; org: number[]; esc: number; pos: Slot; nor: Slot; col: Slot; idx: Slot; idx32: boolean; hue?: Slot; centro?: number[]; uv?: Slot; tex?: string; mus?: Array<{ n: Muscle; e: number; i: Slot; d: Slot; m: Slot }> };
type Info = { huesos: Bone[]; piezas: Piece[] };
type Model = { root: THREE.Group; bones: THREE.Bone[]; index: Map<string, THREE.Bone>; faces: THREE.Mesh[]; eyes: THREE.Object3D[]; info: Info; pen: THREE.Object3D; hands: [HandState, HandState]; last: number };
export type StageState = { pose: FacePose; gesture: Gesture; now: number };
export type Shot = "bust" | "waist";
/** What each framing sees: centre and height, in heads. */
const SHOTS: Record<Shot, { y: number; h: number; ratio: number }> = { bust: { y: -0.43, h: 2.86, ratio: 0.92 }, waist: { y: -0.58, h: 3.2, ratio: 0.84 } };
export const shotRatio = (shot: Shot) => SHOTS[shot].ratio;

let shared: { renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera } | null = null, broken = false;
const models = new Map<TutorId, Promise<Model>>();
function studio() {
  if (shared || broken) return shared;
  try {
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" }); renderer.setPixelRatio(1); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.06; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.setClearColor(0, 0);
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
function paints(): Record<string, THREE.Material> {
  const std = (o: THREE.MeshPhysicalMaterialParameters) => new THREE.MeshPhysicalMaterial({ vertexColors: true, ...o });
  return { piel: finish(std({ roughness: 0.5, specularIntensity: 0.6, envMapIntensity: 0.8 }), true, 0.22), tela: finish(std({ roughness: 0.95, specularIntensity: 0.25, envMapIntensity: 0.75 }), false, 0.08), pelo: finish(std({ roughness: 0.42, specularIntensity: 0.5, envMapIntensity: 0.9 }), false, 0.3), ojo: std({ roughness: 0.12, envMapIntensity: 0.7 }), diente: std({ roughness: 0.25 }), metal: std({ roughness: 0.28, metalness: 0.75, envMapIntensity: 1.8 }), objeto: std({ roughness: 0.4 }) };
}
async function load(id: TutorId): Promise<Model> {
  const response = await fetch(`/omegax/profes/${id}.bin`); if (!response.ok || !response.body) throw new Error("model " + response.status);
  const raw = await new Response(response.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer(), size = new DataView(raw).getUint32(0, true), info = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, size))) as Info, base = 4 + size;
  const u8 = (s: Slot) => new Uint8Array(raw, base + s[0], s[1]), i8 = (s: Slot) => new Int8Array(raw, base + s[0], s[1]), u16 = (s: Slot) => new Uint16Array(raw, base + s[0], s[1]), i16 = (s: Slot) => new Int16Array(raw, base + s[0], s[1]), u32 = (s: Slot) => new Uint32Array(raw, base + s[0], s[1]);
  const root = new THREE.Group(), bones = info.huesos.map((b) => { const o = new THREE.Bone(); o.name = b.n; return o; }), index = new Map(bones.map((b) => [b.name, b]));
  info.huesos.forEach((b, i) => { const up = b.p < 0 ? [0, 0, 0] : info.huesos[b.p].c; bones[i].position.set(b.c[0] - up[0], b.c[1] - up[1], b.c[2] - up[2]); (b.p < 0 ? root : bones[b.p]).add(bones[i]); });
  root.updateMatrixWorld(true); const skeleton = new THREE.Skeleton(bones), mats = paints(), faces: THREE.Mesh[] = [], eyes: THREE.Object3D[] = [], head = index.get("cabeza")!, hc = info.huesos.find((b) => b.n === "cabeza")!.c;
  for (const p of info.piezas) {
    const n = p.pos[1] / 3, g = new THREE.BufferGeometry(), P = new Float32Array(n * 3), q = u16(p.pos); for (let i = 0; i < n * 3; i += 1) P[i] = q[i] * p.esc + p.org[i % 3]; const c = u8(p.col), C = new Float32Array(n * 4); for (let i = 0; i < n * 4; i += 1) C[i] = i % 4 === 3 ? c[i] / 255 : (c[i] / 255) ** 2;
    if (p.centro) for (let i = 0; i < n * 3; i += 1) P[i] -= p.centro[i % 3];
    g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.BufferAttribute(i8(p.nor), 3, true)); g.setAttribute("color", new THREE.BufferAttribute(C, 4)); g.setIndex(new THREE.BufferAttribute(p.idx32 ? u32(p.idx) : u16(p.idx), 1)); if (p.uv) g.setAttribute("uv", new THREE.BufferAttribute(u16(p.uv), 2, true));
    let material = mats[p.mat]; if (p.tex) { const t = await new THREE.TextureLoader().loadAsync("/omegax/profes/" + p.tex); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const own = (material as THREE.MeshPhysicalMaterial).clone(); own.onBeforeCompile = material.onBeforeCompile; own.customProgramCacheKey = material.customProgramCacheKey; own.map = t; material = own; }
    if (p.mus) { g.morphTargetsRelative = true; g.morphAttributes.position = []; g.morphAttributes.normal = []; for (const m of p.mus) { const at = p.idx32 ? u32(m.i) : u16(m.i), d = i16(m.d), e = i8(m.m), D = new Float32Array(n * 3), N = new Float32Array(n * 3); for (let k = 0; k < at.length; k += 1) for (let a = 0; a < 3; a += 1) { D[at[k] * 3 + a] = d[k * 3 + a] * m.e; N[at[k] * 3 + a] = e[k * 3 + a] / 63; } const A = new THREE.BufferAttribute(D, 3); A.name = m.n; g.morphAttributes.position.push(A); g.morphAttributes.normal.push(new THREE.BufferAttribute(N, 3)); } }
    let mesh: THREE.Mesh;
    if (p.hue) { const h = u8(p.hue), I = new Uint8Array(n * 4), W = new Float32Array(n * 4); for (let i = 0; i < n; i += 1) { I[i * 4] = h[i * 3]; I[i * 4 + 1] = h[i * 3 + 1]; W[i * 4 + 1] = h[i * 3 + 2] / 255; W[i * 4] = 1 - W[i * 4 + 1]; } g.setAttribute("skinIndex", new THREE.BufferAttribute(I, 4)); g.setAttribute("skinWeight", new THREE.BufferAttribute(W, 4)); const s = new THREE.SkinnedMesh(g, material); s.bind(skeleton, new THREE.Matrix4()); mesh = s; root.add(s); }
    else { mesh = new THREE.Mesh(g, material); mesh.position.set(p.centro![0] - hc[0], p.centro![1] - hc[1], p.centro![2] - hc[2]); head.add(mesh); eyes.push(mesh);
      // The spark in the eye belongs to the light of the room: it does not turn with the eye.
      const spark = new THREE.MeshBasicMaterial({ color: "#ffffff", toneMapped: false, transparent: true, opacity: 0.94 }); for (const [x, y, r] of [[-0.036, 0.040, 0.0155], [0.030, -0.030, 0.0065]]) { const o = new THREE.Mesh(new THREE.CircleGeometry(r, 18), spark), z = Math.sqrt(0.1225 ** 2 - x * x - y * y) + 0.003; o.position.copy(mesh.position).add(new THREE.Vector3(x, y, z)); o.lookAt(o.position.clone().add(new THREE.Vector3(x, y, z * 2))); head.add(o); } }
    mesh.name = p.n; mesh.frustumCulled = false; mesh.castShadow = !["pestanas", "dientes", "lengua"].includes(p.n) && !p.centro; mesh.receiveShadow = true; if (p.mus) { mesh.updateMorphTargets(); faces.push(mesh); }
  }
  // The marker he draws with.
  const pen = new THREE.Group(), tube = (r: number, h: number, y: number, c: string, r2 = r) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r2, r, h, 14), new THREE.MeshStandardMaterial({ color: c, roughness: 0.35 })); o.position.y = y; o.castShadow = true; pen.add(o); }; tube(0.024, 0.34, 0, "#d8402f"); tube(0.0215, 0.05, 0.19, "#f3f1ec", 0.018); tube(0.013, 0.035, 0.23, "#1d1b22", 0.007);
  const hand = index.get("manoD")!, wrist = new THREE.Vector3(...(info.huesos.find((b) => b.n === "manoD")!.c as [number, number, number])), dir = new THREE.Vector3(0.62, -0.785, 0), nor = new THREE.Vector3(0.785, 0.62, 0), at = wrist.clone().addScaledVector(dir, 0.27).addScaledVector(nor, -0.115).add(new THREE.Vector3(0, 0, 0.075)); pen.position.copy(at.sub(wrist)); pen.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().multiplyScalar(0.82).addScaledVector(nor, -0.25).add(new THREE.Vector3(0, 0, 0.45)).normalize()); pen.visible = false; hand.add(pen);
  return { root, bones, index, faces, eyes, info, pen, hands: [handState(HANDS.rest.right), handState(HANDS.rest.right)], last: 0 };
}
export const loadTutor = (id: TutorId): Promise<Model> => { let m = models.get(id); if (!m) { m = load(id); m.catch(() => models.delete(id)); models.set(id, m); } return m; };

const joints: Joints = new Map();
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
    joints.clear(); armJoints(m.info.huesos, 1, hands[0], joints); armJoints(m.info.huesos, -1, hands[1], joints); bodyJoints(pose, joints);
    for (const [name, q] of joints) m.index.get(name)?.quaternion.copy(q);
    for (const e of m.eyes) e.rotation.set(pose.gazeY * 0.30, pose.gazeX * 0.40, 0, "YXZ"); m.pen.visible = gesture === "draw" && hands[0].at.y > -1.35;
    m.root.position.set(pose.turn * 0.02, pose.lift * 0.05 + pose.breath * 0.006, pose.lean * 0.16);
    const { renderer, scene, camera } = shared, S = SHOTS[shot], size = renderer.getSize(new THREE.Vector2()); if (size.x < w || size.y < h) renderer.setSize(Math.max(w, size.x), Math.max(h, size.y), false);
    const full = renderer.getSize(size); camera.aspect = w / h; const dist = S.h / 2 / Math.tan((camera.fov * Math.PI) / 360) * Math.max(1, S.ratio / (w / h)); camera.position.set(0, S.y + 0.12, dist); camera.lookAt(0, S.y, 0); camera.updateProjectionMatrix();
    scene.add(m.root); renderer.setViewport(0, 0, w, h); renderer.setScissor(0, 0, w, h); renderer.setScissorTest(true); renderer.render(scene, camera); scene.remove(m.root);
    ctx.clearRect(0, 0, w, h); ctx.drawImage(renderer.domElement, 0, full.y - h, w, h, 0, 0, w, h);
  };
  return { draw, dispose: () => { ctx.clearRect(0, 0, canvas.width, canvas.height); } };
}
