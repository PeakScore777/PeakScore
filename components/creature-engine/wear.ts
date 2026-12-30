import { Group, Mesh, type BufferGeometry, type Material, type Object3D } from "three";

import type { Anchors, BoneName } from "./body";
import type { Vec } from "./sdf";

/** Lo que una prenda sabe del movimiento del cuerpo para moverse con él. */
export interface Motion {
  time: number;
  dt: number;
  /** Muelle que persigue al cuerpo: inclinación lateral, frontal y rebote. */
  swayX: number;
  swayZ: number;
  lift: number;
  /** Energía del gesto actual, 0–1. */
  power: number;
  /** 1 = visera levantada. */
  visor: number;
}

/** `layers` quita solo las lenguas exteriores: la punta sigue saliendo por una corona. */
export type Hides = "flame" | "layers" | "ornament" | "wings";

export interface Wear {
  /** Piezas que se doblan con el esqueleto. */
  skinned?: { geometry: BufferGeometry; material: Material }[];
  /** Piezas rígidas, colocadas respecto a un hueso. */
  attached?: { bone: BoneName; object: Object3D; at?: Vec }[];
  /** Pieza de cabeza en espacio unitario: la etapa pone la escala. */
  crown?: Object3D;
  hides?: readonly Hides[];
  tick?: (motion: Motion) => void;
}

export type GarmentBuilder = (a: Anchors) => Wear;

export type Part = [geometry: BufferGeometry, material: Material, position?: Vec, rotation?: Vec, scale?: Vec | number];

export function mesh(...[geometry, material, position, rotation, scale]: Part): Mesh {
  const result = new Mesh(geometry, material);
  if (position) result.position.set(...position);
  if (rotation) result.rotation.set(...rotation);
  if (typeof scale === "number") result.scale.setScalar(scale);
  else if (scale) result.scale.set(...scale);
  result.castShadow = !material.transparent;
  result.receiveShadow = true;
  // Los cristales van después de la cara para teñir los ojos que hay detrás.
  if (material.transparent) result.renderOrder = 2;
  return result;
}

export function group(...children: (Part | Object3D)[]): Group {
  const result = new Group();
  for (const child of children) result.add(Array.isArray(child) ? mesh(...child) : child);
  return result;
}
