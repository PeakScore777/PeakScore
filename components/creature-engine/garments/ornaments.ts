import { ConeGeometry, IcosahedronGeometry, SphereGeometry } from "three";

import type { Anchors } from "../body";
import { gem, gold } from "../materials";
import { group, mesh, type Hides, type Wear } from "../wear";

/** Leyenda nace con una diadema: cinco rayos de oro sobre la frente, apoyados en el cráneo. Cede el sitio a cualquier sombrero. */
export function tierOrnaments(a: Anchors, hidden: ReadonlySet<Hides>, worn: ReadonlyMap<string, string>): Wear | null {
  if (a.index !== 4 || worn.has("hat") || hidden.has("ornament")) return null;
  const crown = group();
  // En unidades de la masa (radio 1): la corona se escala con el cráneo.
  for (let i = -4; i <= 4; i += 1) {
    const angle = i * 0.2, tall = Math.abs(i) % 2 === 0 ? 0.36 - Math.abs(i) * 0.03 : 0.17;
    const y = 0.4 + Math.abs(i) * 0.012, ring = Math.sqrt(1 - y * y) * 1.02;
    const at: [number, number, number] = [Math.sin(angle) * ring, y, Math.cos(angle) * ring];
    crown.add(mesh(new SphereGeometry(0.1, 14, 10), gold(), at, [0, angle, 0], [1.3, 0.5, 0.5]));
    const ray = mesh(new ConeGeometry(0.075, tall, 4, 1), gold(), [at[0] * 0.965, at[1] + tall * 0.5, at[2] * 0.965], undefined, [1, 1, 0.55]);
    ray.rotation.set(-0.34, angle, 0, "YXZ");
    crown.add(ray);
  }
  crown.add(mesh(new IcosahedronGeometry(0.095, 0), gem("#ff3d2e"), [0, 0.45, 0.95], undefined, [0.85, 1.15, 0.6]));
  return { crown };
}
