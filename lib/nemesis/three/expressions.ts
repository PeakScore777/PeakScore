import type { NemesisEmotion } from "../types";

/** ARKit face weights per emotion. Real morph targets of the face, no texture tricks. */
export type FacePose = Record<string, number>;
const both = (name: string, v: number): FacePose => ({ [`${name}Left`]: v, [`${name}Right`]: v });

export const FACE: Record<NemesisEmotion, FacePose> = {
  neutral: { ...both("browDown", 0.1), ...both("eyeSquint", 0.34), ...both("eyeBlink", 0.07), ...both("mouthPress", 0.1), browOuterUpRight: 0.12, mouthSmileRight: 0.05 },
  angry: { ...both("browDown", 1), ...both("noseSneer", 0.65), ...both("eyeSquint", 0.7), ...both("mouthFrown", 0.14), ...both("mouthPress", 0.65), ...both("mouthStretch", 0.08), ...both("cheekSquint", 0.45), jawForward: 0.12, mouthRollUpper: 0.1 },
  sad: { browInnerUp: 1, ...both("mouthFrown", 0.2), ...both("eyeSquint", 0.18), ...both("eyeBlink", 0.14), mouthShrugLower: 0.08, ...both("mouthPress", 0.15) },
  remorse: { browInnerUp: 0.72, ...both("browDown", 0.18), ...both("eyeBlink", 0.3), ...both("mouthPress", 0.45), ...both("mouthFrown", 0.4), mouthRollLower: 0.25 },
  vengeance: { ...both("browDown", 1), ...both("eyeSquint", 0.3), noseSneerLeft: 0.2, noseSneerRight: 0.35, mouthSmileLeft: 0.24, mouthDimpleLeft: 0.3, cheekSquintLeft: 0.25, ...both("mouthPress", 0.3), jawForward: 0.3 },
};

/** Tiny involuntary movements layered over the pose so the face is never a mask. */
export const MICRO: Array<{ morph: string; amount: number; period: number }> = [
  { morph: "browOuterUpLeft", amount: 0.12, period: 5.3 },
  { morph: "browOuterUpRight", amount: 0.16, period: 7.1 },
  { morph: "mouthDimpleRight", amount: 0.12, period: 6.4 },
  { morph: "noseSneerLeft", amount: 0.07, period: 8.7 },
  { morph: "eyeSquintLeft", amount: 0.1, period: 4.6 },
  { morph: "eyeSquintRight", amount: 0.1, period: 4.9 },
];
