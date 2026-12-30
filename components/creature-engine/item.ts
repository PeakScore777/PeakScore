import { Box3, Group, Mesh, Vector3, type Object3D } from "three";

import type { GarmentSlot, WardrobeItem } from "@/lib/streak/catalog";
import { anchorsFor, restPositions } from "./body";
import { Character } from "./character";
import { GARMENTS } from "./garments";
import { prepare } from "./materials";
import type { Motion } from "./wear";

export interface ItemModel {
  /** Centrado en el origen y normalizado a una caja de lado 1. */
  root: Group;
  tick: (motion: Motion) => void;
  dispose: () => void;
}

/** Lo que envuelve el cuerpo solo se entiende puesto; el resto se muestra suelto. */
export const shownOnBody = ({ slot, id }: WardrobeItem) => slot === "color" || slot === "top" || slot === "neck" || (slot === "hands" && /gloves|mittens|captain/.test(id));

/** La prenda real, sin la mascota: el mismo constructor que se equipa. */
export function itemModel(entry: WardrobeItem, tier = 1): ItemModel {
  const inner = new Group();
  let tick: ItemModel["tick"] = () => undefined;
  let release = () => undefined as void;
  const worn = shownOnBody(entry);
  if (worn) {
    const character = new Character();
    character.setTier(tier);
    character.setLook({ [entry.slot]: entry.id });
    character.face.set("happy");
    character.face.snap();
    inner.add(character.root);
    tick = (motion) => character.update(motion);
    release = () => character.dispose();
  } else {
    const a = anchorsFor(tier), rest = restPositions(a);
    const wear = GARMENTS[entry.slot as GarmentSlot][entry.id](a);
    for (const part of wear.skinned ?? []) {
      const piece = new Mesh(part.geometry, part.material);
      piece.castShadow = piece.receiveShadow = true;
      inner.add(piece);
    }
    for (const { bone, object, at } of wear.attached ?? []) {
      const [x, y, z] = rest[bone];
      object.position.set(x + (at?.[0] ?? 0), y + (at?.[1] ?? 0), z + (at?.[2] ?? 0));
      inner.add(object);
    }
    if (wear.crown) {
      wear.crown.scale.set(...a.mass);
      inner.add(wear.crown);
    }
    if (wear.tick) tick = wear.tick;
    release = () => disposeOwn(inner);
  }
  tick({ time: 1.3, dt: 0, swayX: 0, swayZ: 0, lift: 0, power: 0, visor: 0 });
  inner.updateMatrixWorld(true);
  const bounds = new Box3().setFromObject(worn ? (inner.children[0].children[0] as Object3D) : inner, true);
  const size = bounds.getSize(new Vector3()), center = bounds.getCenter(new Vector3());
  // El halo de la llama no cuenta para el encuadre.
  const reach = worn ? 1.75 : Math.max(size.x, size.y, size.z * 0.8);
  if (worn) center.set(0, 0.78, 0);
  inner.position.copy(center).multiplyScalar(-1 / reach);
  inner.scale.setScalar(1 / reach);
  const root = new Group().add(inner);
  const letGo = prepare(inner);
  return { root, tick, dispose: () => { letGo(); release(); } };
}

function disposeOwn(object: Object3D) {
  object.traverse((node) => {
    if (node instanceof Mesh && !node.geometry.userData.shared) node.geometry.dispose();
  });
}
