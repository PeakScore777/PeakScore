import { Bone, BufferGeometry, Skeleton, Uint16BufferAttribute, Vector3, type SkinnedMesh } from "three";

import type { SpeciesId } from "@/lib/creature/forms";
import { loadScene, type Progress } from "../library";

export interface PetModel {
  parts: { name: string; geometry: BufferGeometry }[];
  bones: { name: string; parent: number; at: Vector3 }[];
}

const models = new Map<SpeciesId, PetModel>();
const pending = new Map<SpeciesId, Promise<PetModel>>();
export const petModel = (species: SpeciesId) => models.get(species);
/** El cuerpo y las piezas de evolución van en archivos aparte, con el mismo esqueleto. */
export const petAssets = (species: SpeciesId) => [`${species}_v04`, `${species}_joven_v04`, `${species}_adulto_v04`] as const;

/** Descarga una especie una sola vez, aunque la pidan varios a la vez. */
export function loadPet(species: SpeciesId, onProgress?: Progress): Promise<PetModel> {
  const ready = models.get(species);
  if (ready) return Promise.resolve(ready);
  const running = pending.get(species);
  if (running) return running;
  const seen = petAssets(species).map(() => [0, 0]);
  const task = Promise.all(petAssets(species).map((asset, i) => loadScene(asset, onProgress && ((loaded, total) => {
    seen[i] = [loaded, total];
    onProgress(seen.reduce((sum, [part]) => sum + part, 0), seen.reduce((sum, [, whole]) => sum + whole, 0));
  })))).then((files) => {
    const model: PetModel = { parts: [], bones: [] };
    for (const gltf of files) gltf.scene.updateMatrixWorld(true);
    for (const gltf of files) gltf.scene.traverse((node) => {
      const mesh = node as SkinnedMesh;
      if (!mesh.isSkinnedMesh) return;
      const { bones } = mesh.skeleton;
      if (model.bones.length === 0) model.bones = bones.map((bone) => ({ name: bone.name, parent: bones.indexOf(bone.parent as Bone), at: bone.getWorldPosition(new Vector3()) }));
      const order = new Map(model.bones.map((bone, i) => [bone.name, i]));
      const source = mesh.geometry, geometry = new BufferGeometry();
      geometry.setIndex(source.getIndex());
      for (const key of ["position", "normal", "skinWeight"]) geometry.setAttribute(key, source.getAttribute(key));
      for (const [from, to] of [["uv", "zoneA"], ["uv1", "zoneB"], ["uv2", "zoneC"]]) geometry.setAttribute(to, source.getAttribute(from));
      const joints = source.getAttribute("skinIndex"), map = bones.map((bone) => order.get(bone.name) ?? 0), out = new Uint16Array(joints.count * 4);
      for (let i = 0; i < joints.count; i += 1) for (let c = 0; c < 4; c += 1) out[i * 4 + c] = map[joints.getComponent(i, c)];
      geometry.setAttribute("skinIndex", new Uint16BufferAttribute(out, 4));
      geometry.userData.shared = true;
      model.parts.push({ name: mesh.name.slice(species.length + 1), geometry });
    });
    if (model.parts.length === 0) throw new Error(`Modelo incompleto: ${species}`);
    models.set(species, model);
    return model;
  }).finally(() => pending.delete(species));
  pending.set(species, task);
  return task;
}

/** Huesos nuevos por criatura; la geometría se comparte. Todos quedan alineados con los ejes del mundo. */
export function petSkeleton(model: PetModel) {
  const bones = model.bones.map(({ name }) => Object.assign(new Bone(), { name }));
  model.bones.forEach(({ parent, at }, i) => {
    bones[i].position.copy(at);
    if (parent >= 0) {
      bones[i].position.sub(model.bones[parent].at);
      bones[parent].add(bones[i]);
    }
  });
  const root = bones[model.bones.findIndex(({ parent }) => parent < 0)];
  root.updateMatrixWorld(true);
  return { root, skeleton: new Skeleton(bones), bones: Object.fromEntries(bones.map((bone) => [bone.name, bone])) as Record<string, Bone> };
}

/** Libera la copia de la tarjeta gráfica; los datos sirven para la próxima visita. */
export const disposePets = () => models.forEach((model) => model.parts.forEach(({ geometry }) => geometry.dispose()));
