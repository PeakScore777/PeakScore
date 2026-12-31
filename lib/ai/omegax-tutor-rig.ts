import { Matrix4, Quaternion, Vector3 } from "three";
import type { FacePose, Gesture } from "./omegax-face";

/**
 * From "what he feels" to muscles and joints. The class only knows poses and gestures (omegax-face.ts); here they become the weight
 * of each muscle of the face and the turn of each bone. The hands are asked for a PLACE and an orientation, and shoulder and elbow
 * find their way there, as in a real arm. Pure: it can be tested without a browser.
 */
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const MUSCLES = ["abre", "sonrisaI", "sonrisaD", "mejillas", "muerde", "lengua", "triste", "redonda", "ancha", "cierra", "dientes", "parpadoI", "parpadoD", "asombroI", "asombroD", "guinoI", "guinoD", "cejaI", "cejaD", "penaI", "penaD", "cenoI", "cenoD"] as const;
export type Muscle = (typeof MUSCLES)[number];
export function muscles(p: FacePose): Record<Muscle, number> {
  const open = clamp(p.open), round = clamp(-p.wide) * (0.45 + open * 0.55), wide = clamp(p.wide), down = clamp(p.gazeY) * 0.28, eye = (lid: number) => clamp(1 - lid + down * (lid > 0.5 ? 1 : 0) + 0.05);
  // A real smile parts the lips and shows the teeth; a small one only lifts the corners.
  const grin = clamp((p.smile - 0.5) / 0.35) * (1 - round);
  const smile = (side: number) => clamp(p.smile * 1.05 + (p.smile > 0 ? 0.12 : 0) + side * 0.3 * clamp(0.4 + p.smile), 0, 1.12) * (1 - round * 0.6);
  return {
    abre: clamp(open * 0.92 + grin * 0.13 * (1 - open)), cierra: clamp(Math.max(1 - open * 4.5 - p.hiss * 1.4 - grin * 1.3 - p.bite, p.press * 1.15), 0, 1.15), dientes: clamp(p.hiss * 0.85 + grin * 0.5 + (1 - round) * Math.max(0, p.smile) * clamp(open * 3) * 0.45), redonda: round, ancha: wide * 0.6 * (0.5 + open * 0.5),
    sonrisaI: smile(-p.smirk), sonrisaD: smile(p.smirk), mejillas: clamp((p.smile - 0.25) * 1.1 + p.squint * 0.3) * (1 - round * 0.5), muerde: clamp(p.bite), lengua: clamp(p.tongue), triste: clamp(-p.smile * 1.6),
    parpadoI: eye(p.lidL), parpadoD: eye(p.lidR), asombroI: clamp((p.lidL - 1) * 3), asombroD: clamp((p.lidR - 1) * 3), guinoI: clamp(p.squint), guinoD: clamp(p.squint),
    cejaI: clamp(p.browL, -0.45, 1.1), cejaD: clamp(p.browR, -0.45, 1.1), penaI: clamp(p.angleL * 1.3), penaD: clamp(p.angleR * 1.3), cenoI: clamp(-p.angleL * 1.6 - Math.min(0, p.browL) * 0.6), cenoD: clamp(-p.angleR * 1.6 - Math.min(0, p.browR) * 0.6),
  };
}

// ── arms ───────────────────────────────────────────────────────────────
type V3 = readonly [number, number, number];
/** Where a wrist goes (as seen: x outwards), where the fingers point, where the back of the hand looks, and how bent each finger is (thumb first). */
export type HandPose = { at: V3; fingers: V3; back: V3; curl: readonly [number, number, number, number, number]; spread: number };
const REST: HandPose = { at: [0.80, -1.98, 0.16], fingers: [0.03, -1, 0.12], back: [0.85, 0.05, 0.4], curl: [0.25, 0.30, 0.34, 0.38, 0.42], spread: 0.1 };
export const HANDS: Record<Gesture, { right: HandPose; left?: HandPose }> = {
  rest: { right: REST },
  open: { right: { at: [0.98, -1.12, 0.62], fingers: [0.62, 0.52, 0.42], back: [0.35, -0.80, -0.36], curl: [0.05, 0.16, 0.20, 0.26, 0.32], spread: 0.55 } },
  both: { right: { at: [0.90, -1.18, 0.66], fingers: [0.60, 0.45, 0.55], back: [0.30, -0.84, -0.30], curl: [0.05, 0.18, 0.22, 0.28, 0.34], spread: 0.6 }, left: { at: [0.90, -1.24, 0.62], fingers: [0.62, 0.40, 0.55], back: [0.28, -0.85, -0.32], curl: [0.05, 0.20, 0.24, 0.30, 0.36], spread: 0.6 } },
  point: { right: { at: [0.93, -0.92, 0.55], fingers: [0.20, 0.96, 0.14], back: [0.62, 0.0, -0.75], curl: [0.62, 0.03, 0.90, 0.95, 0.98], spread: 0 } },
  thumb: { right: { at: [0.88, -1.02, 0.66], fingers: [-0.74, 0.10, 0.62], back: [0.62, 0.05, 0.76], curl: [-0.25, 0.92, 0.95, 0.97, 1], spread: 0 } },
  chin: { right: { at: [0.22, -0.76, 0.52], fingers: [-0.42, 0.90, -0.12], back: [0.50, 0.30, 0.80], curl: [0.1, 0.42, 0.72, 0.80, 0.84], spread: 0.1 } },
  chest: { right: { at: [0.50, -1.24, 0.52], fingers: [-0.90, 0.36, 0.02], back: [0.10, 0.18, 0.97], curl: [0.05, 0.10, 0.10, 0.13, 0.18], spread: 0.35 } },
  wave: { right: { at: [1.00, -0.80, 0.46], fingers: [0.14, 0.98, 0.10], back: [0.10, 0.10, -0.98], curl: [0.0, 0.06, 0.05, 0.08, 0.12], spread: 0.8 } },
  fist: { right: { at: [0.94, -0.86, 0.52], fingers: [0.05, 0.99, 0.10], back: [0.78, 0.04, -0.62], curl: [0.75, 1, 1, 1, 1], spread: 0 } },
  draw: { right: { at: [0.86, -0.98, 0.66], fingers: [-0.05, 0.86, 0.48], back: [0.80, 0.25, -0.40], curl: [0.42, 0.46, 0.58, 0.80, 0.86], spread: 0 } },
};
export const FINGERS = ["pulgar", "indice", "medio", "anular", "menique"] as const;
export type Bone = { n: string; p: number; c: readonly number[] };
export type HandState = { at: Vector3; fingers: Vector3; back: Vector3; curl: number[]; spread: number };
export const handState = (h: HandPose): HandState => ({ at: new Vector3(...h.at), fingers: new Vector3(...h.fingers).normalize(), back: new Vector3(...h.back).normalize(), curl: [...h.curl], spread: h.spread });
/** The hand travels: it never jumps from one gesture to another, and the wrist opens on the way (an arc, not a straight line). */
export function reach(s: HandState, to: HandPose, dt: number, pace = 6.4): void {
  const f = 1 - Math.exp(-dt * pace / 1000), g = 1 - Math.exp(-dt * pace * 1.3 / 1000), t = new Vector3(...to.at), far = s.at.distanceTo(t);
  t.x += Math.min(0.24, far * 0.22) * (far > 0.12 ? 1 : 0); t.z += Math.min(0.2, far * 0.2) * (far > 0.12 ? 1 : 0);
  s.at.lerp(t, f); s.fingers.lerp(new Vector3(...to.fingers).normalize(), f).normalize(); s.back.lerp(new Vector3(...to.back).normalize(), f).normalize(); s.curl.forEach((c, i) => { s.curl[i] = c + (to.curl[i] - c) * g; }); s.spread += (to.spread - s.spread) * g;
}
const Z = new Vector3(0, 0, 1);
/** Rotation that takes one pair of directions (main, and roughly the other) to another pair. */
function turnTo(a0: Vector3, b0: Vector3, a1: Vector3, b1: Vector3): Quaternion {
  const basis = (a: Vector3, b: Vector3) => { const x = a.clone().normalize(), z = x.clone().cross(b).normalize(), y = z.clone().cross(x); return new Matrix4().makeBasis(x, y, z); };
  return new Quaternion().setFromRotationMatrix(basis(a1, b1).multiply(basis(a0, b0).transpose()));
}
export type Joints = Map<string, Quaternion>;
/** Shoulder, elbow, wrist and fifteen finger joints of one side, each as the turn of the bone in the axes of its parent. `side`: 1 the right of the screen, −1 the left. */
export function armJoints(bones: readonly Bone[], side: 1 | -1, h: HandState, out: Joints): void {
  const L = side === 1 ? "D" : "I", at = (n: string) => { const c = bones.find((b) => b.n === n)!.c; return new Vector3(c[0] * side, c[1], c[2]); };
  const S = at("brazo" + L), E = at("codo" + L), W = at("mano" + L), d = E.clone().sub(S).normalize(), back = new Vector3(0.785, 0.62, 0).normalize(), a = S.distanceTo(E), b = E.distanceTo(W);
  const to = h.at.clone().sub(S), D = clamp(to.length(), Math.abs(a - b) + 0.02, (a + b) * 0.995), dir = to.clone().normalize(), cos = clamp((a * a + D * D - b * b) / (2 * a * D), -1, 1);
  // The elbow falls down, out and a little back, as a relaxed one does.
  const pole = new Vector3(0.55, -1, -0.55); pole.addScaledVector(dir, -pole.dot(dir)).normalize();
  const elbow = S.clone().addScaledVector(dir, a * cos).addScaledVector(pole, a * Math.sqrt(1 - cos * cos)), wrist = S.clone().addScaledVector(dir, D), up = elbow.clone().sub(S).normalize(), low = wrist.clone().sub(elbow).normalize();
  // The hinge of the elbow: the fold always closes on the inner side of the arm.
  const bend = up.clone().addScaledVector(low, -up.dot(low)); const inner = bend.lengthSq() > 1e-4 ? bend.normalize() : pole.clone();
  const qUp = turnTo(d, back, up, inner.clone().addScaledVector(up, -inner.dot(up)).normalize());
  const n = h.back.clone().addScaledVector(h.fingers, -h.back.dot(h.fingers)).normalize(), qHand = turnTo(d, back, h.fingers, n);
  // The forearm takes half of the turn of the hand: radius and ulna, not a hinge at the wrist.
  const qLow = turnTo(d, back, low, inner.clone().multiplyScalar(-1).addScaledVector(low, inner.dot(low)).normalize()), swing = new Quaternion().setFromUnitVectors(h.fingers, low).multiply(qHand), qArm = turnTo(d, back, low, up.clone().multiplyScalar(-1).addScaledVector(low, up.dot(low)).lengthSq() > 1e-4 ? inner : pole).slerp(swing, 0.55); void qLow;
  const put = (name: string, q: Quaternion) => { out.set(name, side === 1 ? q : new Quaternion(q.x, -q.y, -q.z, q.w)); };
  put("brazo" + L, qUp); put("codo" + L, qUp.clone().invert().multiply(qArm)); put("mano" + L, qArm.clone().invert().multiply(qHand));
  FINGERS.forEach((f, i) => { const c = h.curl[i], fan = (i - 2) * -0.11 * h.spread; for (let j = 0; j < 3; j += 1) {
    if (i === 0) { const q = new Quaternion().setFromAxisAngle(d, c * [0.75, 0.25, 0.1][j]).multiply(new Quaternion().setFromAxisAngle(back, (j ? 0.75 : 0.22) * c)); if (j === 0) q.multiply(new Quaternion().setFromAxisAngle(back, -0.35 * h.spread)); put(f + j + L, q); continue; }
    const q = new Quaternion().setFromAxisAngle(Z, -c * [1.35, 1.62, 1.1][j]); if (j === 0 && fan) q.multiply(new Quaternion().setFromAxisAngle(back, fan)); put(f + j + L, q);
  } });
}
/** Both eyes turn together; the lids go along (see `muscles`). */
export const eyeTurn = (p: FacePose): Quaternion => new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), p.gazeX * 0.34).multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), p.gazeY * 0.26));
/** Neck and trunk. */
export function bodyJoints(p: FacePose, out: Joints): void {
  const q = (x: number, y: number, z: number) => { const a = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), y); a.multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), x)); return a.multiply(new Quaternion().setFromAxisAngle(Z, z)); };
  out.set("cabeza", q(p.nod * 0.42 - p.lean * 0.05, p.turn * 0.62, (-p.tilt * Math.PI) / 180)); out.set("base", q(p.lean * 0.07 + p.breath * 0.006, p.turn * 0.12, (p.tilt * Math.PI) / 180 * 0.10));
}
