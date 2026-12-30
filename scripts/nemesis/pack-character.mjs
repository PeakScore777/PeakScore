/**
 * char.glb (from build-character.py) + Mesh2Motion clips (CC0) -> public/nemesis/character/nemesis.glb
 * node pack-character.mjs <char.glb> <clips dir> <mpfb.glb> <out dir>
 * Needs (outside the app's dependencies): @gltf-transform/{core,functions,extensions} meshoptimizer sharp three
 */
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, meshopt, prune, resample, simplifyPrimitive, weldPrimitive } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";
import * as THREE from "three";
import sharp from "sharp";
import { mkdirSync, writeFileSync } from "node:fs";

const [charPath, clipDir, mpfbPath, outDir, mode] = process.argv.slice(2);
const LITE = mode === "lite"; // the light copy: same skeleton, clips and face
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });
mkdirSync(outDir, { recursive: true });

// ---- textures: separate files (no blob: URLs from embedded images) --------------------
const mp = await io.read(mpfbPath);
const T = { young_lightskinned: ["skin", 2048], teeth: ["teeth", 256] }; // eyes and hair are drawn by the shader
for (const t of mp.getRoot().listTextures()) for (const [k, [n, size]] of Object.entries(T)) if (t.getName().startsWith(k)) {
  const image = sharp(Buffer.from(t.getImage())).resize(size, size, { fit: "inside" });
  if (n !== "skin") await image.webp({ quality: 84 }).toFile(`${outDir}/${n}.webp`);
  else {
    // only the head and the inside of the mouth are ever seen: the rest of the body is left out of the published file
    const keep = Buffer.from(`<svg width="${size}" height="${size}"><path fill="#fff" d="M${size * 0.63} ${size * 0.17}h${size}v${size * 0.69}h-${size}z"/><path fill="#fff" d="M0 ${size * 0.35}h${size * 0.16}v${size * 0.12}h-${size * 0.16}z"/></svg>`);
    const flat = await sharp({ create: { width: size, height: size, channels: 3, background: "#c49a80" } }).png().toBuffer();
    const head = await image.ensureAlpha().composite([{ input: keep, blend: "dest-in" }]).png().toBuffer();
    await sharp(flat).composite([{ input: head }]).webp({ quality: 88 }).toFile(`${outDir}/skin.webp`);
    await sharp(`${outDir}/skin.webp`).resize(1024).webp({ quality: 86 }).toFile(`${outDir}/skin-1k.webp`);
  }
}

const doc = await io.read(charPath);
const root = doc.getRoot();
const buffer = root.listBuffers()[0];

// ---- geometry budget ------------------------------------------------------------------
const RATIO = LITE ? { Lashes: 0.1, Suit: 0.2, Teeth: 0.2, Hands: 0.55, Eyes: 0.6 } : { Lashes: 0.25, Suit: 0.7, Teeth: 0.35 };
for (const node of root.listNodes()) {
  if (node.getName() === "Brows") { node.dispose(); continue; } // painted by the skin shader, hair by hair
  const r = RATIO[node.getName()];
  if (!node.getMesh()) continue;
  for (const p of node.getMesh().listPrimitives()) {
    if (r) { weldPrimitive(p); simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio: r, error: node.getName() === "Suit" ? (LITE ? 0.004 : 0.0004) : 0.02 }); }
    console.log(node.getName(), "tris", p.getIndices().getCount() / 3, "morphs", p.listTargets().length);
  }
}

// ---- retarget -------------------------------------------------------------------------
const MAP = { pelvis: "Hips", spine_01: "Spine", spine_02: "Spine1", spine_03: "Spine2", neck_01: "Neck", head: "Head" };
for (const [s, S] of [["l", "Left"], ["r", "Right"]]) {
  Object.assign(MAP, { [`clavicle_${s}`]: `${S}Shoulder`, [`upperarm_${s}`]: `${S}Arm`, [`lowerarm_${s}`]: `${S}ForeArm`, [`hand_${s}`]: `${S}Hand`, [`thigh_${s}`]: `${S}UpLeg`, [`calf_${s}`]: `${S}Leg`, [`foot_${s}`]: `${S}Foot`, [`ball_${s}`]: `${S}ToeBase` });
  for (const f of ["index", "middle", "pinky", "ring", "thumb"]) for (const i of [1, 2, 3]) MAP[`${f}_0${i}_${s}`] = `${S}Hand${f[0].toUpperCase()}${f.slice(1)}${i}`;
}
const INV = Object.fromEntries(Object.entries(MAP).map(([a, b]) => [b, a]));
const V = (a) => new THREE.Vector3(...a), Q = (a) => new THREE.Quaternion(...a);
function toObjects(d) {
  const by = {}; const conv = (n) => { const o = new THREE.Object3D(); o.name = n.getName(); o.position.copy(V(n.getTranslation())); o.quaternion.copy(Q(n.getRotation())); o.scale.copy(V(n.getScale())); o.userData.n = n; by[o.name] = o; n.listChildren().forEach((c) => o.add(conv(c))); return o; };
  const top = new THREE.Group(); d.getRoot().listScenes()[0].listChildren().forEach((c) => top.add(conv(c))); top.updateMatrixWorld(true); return { top, by };
}
const tgt = toObjects(doc);
const wq = (o) => o.getWorldQuaternion(new THREE.Quaternion()), wp = (o) => o.getWorldPosition(new THREE.Vector3());
const tRestQ = {}, tRestP = {}, tLocal = {};
tgt.top.traverse((o) => { tRestQ[o.name] = wq(o); tRestP[o.name] = wp(o); tLocal[o.name] = o.quaternion.clone(); });
const CHILD = {}; // main child for direction
for (const S of ["Left", "Right"]) {
  Object.assign(CHILD, { [`${S}Shoulder`]: `${S}Arm`, [`${S}Arm`]: `${S}ForeArm`, [`${S}ForeArm`]: `${S}Hand`, [`${S}Hand`]: `${S}HandMiddle1`, [`${S}UpLeg`]: `${S}Leg`, [`${S}Leg`]: `${S}Foot`, [`${S}Foot`]: `${S}ToeBase` });
  for (const f of ["Index", "Middle", "Pinky", "Ring", "Thumb"]) for (const i of [1, 2]) CHILD[`${S}Hand${f}${i}`] = `${S}Hand${f}${i + 1}`;
}
const CLIPS = ["idle-subtle", "idle-a", "idle-foldarms", "idle-listening", "idle-talking", "walk-female", "walk-formal", "turn-left-90", "turn-right-90", "turn-left-180", "turn-right-180", "angry", "reject", "insult", "confused", "tired-hunched", "head-nod", "chest-open", "levitate-idle", "interact", "power-up"];
const meta = {};
const srcRest = toObjects(await io.read(`${clipDir}/rest-pose.glb`));
console.log("source left hand x", wp(srcRest.by.hand_l).x.toFixed(2), "| target", tRestP.LeftHand.x.toFixed(2), "| toe z src", (wp(srcRest.by.ball_l).z - wp(srcRest.by.foot_l).z).toFixed(2), "tgt", (tRestP.LeftToeBase.z - tRestP.LeftFoot.z).toFixed(2));
const sRestQ = {}, sRestP = {}; srcRest.top.traverse((o) => { sRestQ[o.name] = wq(o); sRestP[o.name] = wp(o); });
const A = {}; const order = []; tgt.top.traverse((o) => order.push(o));
for (const o of order) {
  const n = o.name; if (!INV[n]) continue;
  let pa = o.parent; while (pa && !A[pa.name]) pa = pa.parent;
  let q = pa ? A[pa.name].clone() : new THREE.Quaternion();
  if (/^(Hips|Spine|Neck|Head)/.test(n)) q = new THREE.Quaternion();
  const c = CHILD[n];
  if (c) {
    const dT = tRestP[c].clone().sub(tRestP[n]).normalize(), dS = sRestP[INV[c]].clone().sub(sRestP[INV[n]]).normalize();
    if (/Shoulder$/.test(n)) q = new THREE.Quaternion();
    else if (/Foot$/.test(n)) { dT.y = 0; dS.y = 0; q = new THREE.Quaternion().setFromUnitVectors(dT.normalize(), dS.normalize()); }
    else if (/Hand$/.test(n)) {
      const S = n.replace("Hand", "");
      const basis = (d, side) => { const y = d.clone().normalize(), z = new THREE.Vector3().crossVectors(side, y).normalize(), x = new THREE.Vector3().crossVectors(y, z); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); };
      const sT = tRestP[`${S}HandIndex1`].clone().sub(tRestP[`${S}HandPinky1`]), s_ = S === "Left" ? "l" : "r", sS = sRestP[`index_01_${s_}`].clone().sub(sRestP[`pinky_01_${s_}`]);
      q = basis(dS, sS).multiply(basis(dT, sT).invert());
    } else { const cur = dT.clone().applyQuaternion(q); q = new THREE.Quaternion().setFromUnitVectors(cur, dS).multiply(q); }
  } else if (/ToeBase$/.test(n)) q = A[n.replace("ToeBase", "Foot")].clone();
  A[n] = q;
}
const legT = tRestP.LeftUpLeg.y - tRestP.LeftFoot.y, legS = sRestP.thigh_l.y - sRestP.foot_l.y, k = legT / legS;
console.log("leg scale", k.toFixed(3));
const FPS = 30;
for (const name of CLIPS) {
  const d = await io.read(`${clipDir}/${name}.glb`); const src = toObjects(d); const an = d.getRoot().listAnimations()[0];
  const tracks = an.listChannels().map((ch) => { const s = ch.getSampler(); const times = s.getInput().getArray(), acc = s.getOutput(); const vals = []; const e = []; for (let i = 0; i < acc.getCount(); i++) vals.push(...acc.getElement(i, e)); const path = ch.getTargetPath(), nm = ch.getTargetNode().getName();
    const T_ = path === "rotation" ? THREE.QuaternionKeyframeTrack : THREE.VectorKeyframeTrack; return new T_(`${nm}.${{ rotation: "quaternion", translation: "position", scale: "scale" }[path]}`, Array.from(times), vals); });
  const clip = new THREE.AnimationClip(name, -1, tracks); const mixer = new THREE.AnimationMixer(src.top); const act = mixer.clipAction(clip); act.setLoop(THREE.LoopOnce); act.clampWhenFinished = true; act.play();
  const N = Math.round(clip.duration * FPS) + 1; const times = new Float32Array(N); const rot = {}; const hip = new Float32Array(N * 3); const feet = [];
  for (let f = 0; f < N; f++) {
    const t = Math.min(clip.duration, f / FPS); times[f] = t; mixer.setTime(Math.min(t, clip.duration - 1e-4)); src.top.updateMatrixWorld(true);
    for (const o of order) {
      const s = INV[o.name]; if (!s) { o.quaternion.copy(tLocal[o.name] ?? o.quaternion); o.updateMatrixWorld(); continue; }
      const want = wq(src.by[s]).multiply(sRestQ[s].clone().invert()).multiply(A[o.name]).multiply(tRestQ[o.name]);
      o.quaternion.copy(wq(o.parent).invert().multiply(want)).normalize();
      if (o.name === "Hips") {
        const p = wp(src.by.pelvis).sub(sRestP.pelvis).multiplyScalar(k).add(tRestP.Hips); o.parent.worldToLocal(p); o.position.copy(p); o.position.toArray(hip, f * 3);
      }
      o.updateMatrixWorld();
      const arr = (rot[o.name] ??= new Float32Array(N * 4)); if (f) { const pq = new THREE.Quaternion().fromArray(arr, (f - 1) * 4); if (pq.dot(o.quaternion) < 0) o.quaternion.set(-o.quaternion.x, -o.quaternion.y, -o.quaternion.z, -o.quaternion.w); }
      o.quaternion.toArray(arr, f * 4);
    }
    feet.push([wp(tgt.by.LeftToeBase), wp(tgt.by.RightToeBase), wp(tgt.by.LeftFoot), wp(tgt.by.RightFoot)]);
  }
  // measured: lowest toe vs rest, and the ground speed of the planted foot
  const low = Math.min(...feet.flat().slice(0).map((p, i) => p.y - (i % 4 < 2 ? tRestP.LeftToeBase.y : tRestP.LeftFoot.y)));
  const sp = []; for (let f = 1; f < N; f++) for (const i of [0, 1]) if (feet[f][i].y - tRestP.LeftToeBase.y < low + .02 && feet[f][i].z < feet[f - 1][i].z) sp.push((feet[f - 1][i].z - feet[f][i].z) * FPS);
  sp.sort((a, b) => a - b);
  meta[name] = { duration: +clip.duration.toFixed(3), lowestFoot: +low.toFixed(3), strideSpeed: name.startsWith("walk") ? +sp[sp.length >> 1].toFixed(3) : undefined };
  // ground it: cancel a constant float / sink
  for (let f = 0; f < N; f++) if (!name.startsWith("levitate")) hip[f * 3 + 1] -= 0; 
  const input = doc.createAccessor().setType("SCALAR").setArray(times).setBuffer(buffer); const out = doc.createAnimation(name);
  const add = (node, path, type, arr) => { const s = doc.createAnimationSampler().setInput(input).setOutput(doc.createAccessor().setType(type).setArray(arr).setBuffer(buffer)); out.addSampler(s).addChannel(doc.createAnimationChannel().setTargetNode(node).setTargetPath(path).setSampler(s)); };
  add(tgt.by.Hips.userData.n, "translation", "VEC3", hip);
  for (const [n, arr] of Object.entries(rot)) add(tgt.by[n].userData.n, "rotation", "VEC4", arr);
}
console.log(meta);
writeFileSync(`${outDir}/clips.json`, JSON.stringify(meta, null, 1));
root.getAsset().copyright = "CC0 1.0. Head/skeleton: MPFB-MakeHuman (via met4citizen/TalkingHead). Motion: Mesh2Motion. Suit: PeakScore original.";
await doc.transform(resample({ ready: Promise.resolve() }), dedup({ propertyTypes: ["Accessor", "Texture"] }), prune({ keepAttributes: true, keepLeaves: true }), meshopt({ encoder: MeshoptEncoder, level: "medium", quantizePosition: 14, quantizeNormal: 10, quantizeColor: 10 }));
await io.write(`${outDir}/nemesis${LITE ? "-lite" : ""}.glb`, doc);
