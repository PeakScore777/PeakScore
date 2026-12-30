import type { BufferGeometry } from "three";

const geometries = new Map<string, BufferGeometry>();

/** Geometría cara de calcular: se hace una vez por etapa y se comparte. */
export function cached(key: string, build: () => BufferGeometry): BufferGeometry {
  let geometry = geometries.get(key);
  if (!geometry) {
    geometry = build();
    geometry.userData.shared = true;
    geometries.set(key, geometry);
  }
  return geometry;
}

export function disposeGeometries() {
  geometries.forEach((geometry) => geometry.dispose());
  geometries.clear();
}
