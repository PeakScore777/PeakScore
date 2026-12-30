import type { Pose } from "./animator";
import type { Rig } from "./body";
import { clamp } from "./sdf";

/**
 * Lleva la postura al esqueleto. La cabeza es más ancha que los hombros: un
 * brazo muy levantado se abre hacia delante para que la mano siempre se vea.
 */
export function poseArm(upper: Rig["armR"], fore: Rig["foreR"], side: 1 | -1, raise: number, forward: number, bend: number) {
  const over = Math.max(0, raise - 0.95);
  upper.rotation.set(over > 0 ? over * 0.55 : -forward, 0, side * Math.min(raise, 0.95 + over * 0.3));
  // Con el brazo en alto, el codo dobla menos para no meter la mano en la mejilla.
  fore.rotation.set(-forward * 0.35, 0, side * Math.min(bend + over * 0.25, raise > 0.55 ? 0.75 : 1.6));
}

export function applyPose(rig: Rig, p: Pose, options: { lift?: number; airborne?: boolean; carrying?: boolean } = {}) {
  const { lift = 0, airborne = p.y > 0.06 } = options;
  rig.hips.rotation.z = p.hipRoll;
  rig.chest.rotation.set(0, p.chestYaw, -p.hipRoll * 0.7);
  poseArm(rig.armR, rig.foreR, 1, p.armR - (options.carrying ? 0 : lift * 0.22), p.armRFwd, p.foreR);
  poseArm(rig.armL, rig.foreL, -1, p.armL - lift * 0.22, p.armLFwd, p.foreL);
  // Los pies compensan para seguir planos en el suelo.
  const flat = airborne ? 0.35 : 0.8, spread = clamp(p.spread, 0, 0.6) * 0.5;
  rig.legR.rotation.set(-p.legR, 0, spread - p.hipRoll);
  rig.legL.rotation.set(-p.legL, 0, -spread - p.hipRoll);
  rig.footR.rotation.set(p.legR * flat, 0, -spread);
  rig.footL.rotation.set(p.legL * flat, 0, spread);
  // Los dedos se cierran hacia la palma, que mira al frente.
  rig.gripR.rotation.set(0, -p.fistR * 1.15, 0);
  rig.gripL.rotation.set(0, p.fistL * 1.15, 0);
}
