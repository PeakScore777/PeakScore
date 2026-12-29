import { BufferGeometry, LoadingManager, Uint16BufferAttribute, type SkinnedMesh } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";

import { TIERS } from "@/lib/streak/tiers";
import { BONES } from "./body";

/** Piezas de una etapa tal como salen de Blender. */
export interface StageModel {
  skin: BufferGeometry;
  /** Cuerpo sin la punta de llama: lo que cabe bajo un casco o sombrero. */
  covered: BufferGeometry;
  face: BufferGeometry;
}

const VERSION = "v02";
/** Las criaturas esculpidas llevan su versión en el nombre; las etapas usan la común. */
export const modelUrl = (asset: string) => `${assetBase}/${/_v\d+$/.test(asset) ? asset : `${asset}_${VERSION}`}.glb`;
let assetBase = "/creatures";
/** Permite servir los modelos desde otro sitio (CDN, demo sin conexión). */
export const setAssetBase = (base: string) => {
  assetBase = base;
};

export type Progress = (loaded: number, total: number) => void;
const inline = new Map<string, ArrayBuffer>();
export const provideModel = (asset: string, data: ArrayBuffer) => inline.set(asset, data);

/** Descarga con progreso real en bytes. */
async function download(asset: string, onProgress?: Progress): Promise<ArrayBuffer> {
  const ready = inline.get(asset);
  if (ready) return ready;
  const response = await fetch(modelUrl(asset));
  if (!response.ok) throw new Error(`Modelo ${asset}: ${response.status}`);
  const total = Number(response.headers.get("content-length")) || 0;
  if (!response.body || !total || !onProgress) return response.arrayBuffer();
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let loaded = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    loaded += value.length;
    onProgress(Math.min(loaded, total), total);
  }
  const data = new Uint8Array(loaded);
  let at = 0;
  for (const chunk of chunks) {
    data.set(chunk, at);
    at += chunk.length;
  }
  return data.buffer;
}

export async function loadScene(asset: string, onProgress?: Progress) {
  const loader = new GLTFLoader(new LoadingManager());
  loader.setMeshoptDecoder(MeshoptDecoder);
  return loader.parseAsync(await download(asset, onProgress), "");
}

/** Renombra atributos y traduce los huesos del archivo al orden del motor. */
function adopt(mesh: SkinnedMesh, bones: readonly string[]): BufferGeometry {
  const source = mesh.geometry;
  const geometry = new BufferGeometry();
  geometry.setIndex(source.getIndex());
  geometry.setAttribute("position", source.getAttribute("position"));
  geometry.setAttribute("normal", source.getAttribute("normal"));
  geometry.setAttribute("heat", source.getAttribute("uv"));
  if (source.hasAttribute("uv1")) geometry.setAttribute("layer", source.getAttribute("uv1"));
  const joints = source.getAttribute("skinIndex");
  const map = mesh.skeleton.bones.map((bone) => Math.max(0, bones.indexOf(bone.name)));
  const indices = new Uint16Array(joints.count * 4);
  for (let i = 0; i < joints.count; i += 1) for (let c = 0; c < 4; c += 1) indices[i * 4 + c] = map[joints.getComponent(i, c)];
  geometry.setAttribute("skinIndex", new Uint16BufferAttribute(indices, 4));
  geometry.setAttribute("skinWeight", source.getAttribute("skinWeight"));
  geometry.userData.shared = true;
  return geometry;
}

const stages = new Map<number, StageModel>();
const pending = new Map<number, Promise<StageModel>>();

export const stageModel = (index: number) => stages.get(index);

/** Carga una etapa una sola vez aunque la pidan varios a la vez. */
export function loadStage(index: number, onProgress?: Progress): Promise<StageModel> {
  const ready = stages.get(index);
  if (ready) return Promise.resolve(ready);
  const running = pending.get(index);
  if (running) return running;
  const task = loadScene(TIERS[index].asset, onProgress).then((gltf) => {
    const parts: Partial<StageModel> = {};
    gltf.scene.traverse((node) => {
      const mesh = node as SkinnedMesh;
      if (!mesh.isSkinnedMesh) return;
      const geometry = adopt(mesh, BONES);
      if (/covered/.test(mesh.name)) parts.covered = geometry;
      else if (/face/.test(mesh.name)) parts.face = geometry;
      else parts.skin = geometry;
    });
    if (!parts.skin || !parts.covered || !parts.face) throw new Error(`Modelo incompleto: ${TIERS[index].asset}`);
    const model = parts as StageModel;
    stages.set(index, model);
    return model;
  }).finally(() => pending.delete(index));
  pending.set(index, task);
  return task;
}

export function disposeStages() {
  // Solo libera la copia de la tarjeta gráfica: los datos sirven para la próxima visita.
  stages.forEach((model) => Object.values(model).forEach((geometry: BufferGeometry) => geometry.dispose()));
}
