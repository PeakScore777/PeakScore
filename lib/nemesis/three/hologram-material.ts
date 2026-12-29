import * as THREE from "three";

/**
 * The projection shader. One lighting model for every part of the body (hard
 * light: a sculpted key light, a cold back light and a strong outline) plus
 * what makes it a machine: engraved plates, circuit pulses, data falling along
 * the suit, scanlines, and the front of light that assembles or dissolves it.
 */
export type HologramPart = "skin" | "suit" | "hands" | "eyes" | "brows" | "lashes" | "teeth" | "tongue";

export type HologramUniforms = {
  uTime: { value: number };
  uBody: { value: THREE.Color };
  uRim: { value: THREE.Color };
  uEye: { value: THREE.Color };
  uCalm: { value: THREE.Color };
  uCalmRim: { value: THREE.Color };
  uEnergy: { value: number };
  uEyeIntensity: { value: number };
  uDesat: { value: number };
  uSpread: { value: number };
  uPulse: { value: number };
  uGlitch: { value: number };
  uReveal: { value: number };
  uDissolve: { value: number };
  uVoice: { value: number };
  uOpacity: { value: number };
  uKey: { value: THREE.Vector3 };
  /** 0 = pure projection, 1 = how she would look without it: grey skin, black suit, dark hair. */
  uSolid: { value: number };
  /** Pupil size, 0..1. */
  uPupil: { value: number };
};

export function createHologramUniforms(): HologramUniforms {
  return {
    uTime: { value: 0 },
    uBody: { value: new THREE.Color("#2fb6d8") },
    uRim: { value: new THREE.Color("#7fe6ff") },
    uEye: { value: new THREE.Color("#9cf0ff") },
    uCalm: { value: new THREE.Color("#2fb6d8") },
    uCalmRim: { value: new THREE.Color("#7fe6ff") },
    uEnergy: { value: 1 },
    uEyeIntensity: { value: 1 },
    uDesat: { value: 0 },
    uSpread: { value: 0 },
    uPulse: { value: 0 },
    uGlitch: { value: 0 },
    uReveal: { value: 1 },
    uDissolve: { value: 0 },
    uVoice: { value: 0 },
    uOpacity: { value: 1 },
    uKey: { value: new THREE.Vector3(-0.55, 0.62, 0.56).normalize() },
    uSolid: { value: 0.35 },
    uPupil: { value: 0.5 },
  };
}

const VERTEX = /* glsl */ `
#include <common>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
uniform mat4 uRest;
uniform float uTime, uGlitch, uDissolve, uReveal;
varying vec3 vRest, vN, vView;
varying vec2 vUv2;
varying vec3 vInfo;
float h1(float n){ return fract(sin(n * 91.3458) * 47453.5453); }
void main(){
  vUv2 = uv;
  #ifdef HAS_INFO
    vInfo = color.rgb;
  #else
    vInfo = vec3(0.0);
  #endif
  #include <beginnormal_vertex>
  #include <morphnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <defaultnormal_vertex>
  vN = normalize(transformedNormal);
  #include <begin_vertex>
  vRest = (uRest * vec4(position, 1.0)).xyz;
  #include <morphtarget_vertex>
  #include <skinning_vertex>
  vec4 world = modelMatrix * vec4(transformed, 1.0);
  // digital tearing: thin horizontal slices slip sideways, only when the script asks for it
  float slice = floor(vRest.y * 34.0);
  float beat = floor(uTime * 11.0);
  float slip = step(0.90, h1(slice + beat * 7.13)) * (h1(slice * 1.7 + beat) - 0.5);
  world.x += slip * uGlitch * 0.11;
  // decomposition: blocks lift, spread and shrink away
  if (uDissolve > 0.001) {
    float w = sin(vRest.x * 23.0 + vRest.y * 9.0) * 0.5 + 0.5;
    float k = smoothstep(0.0, 1.0, clamp(uDissolve * 1.5 - w * 0.5, 0.0, 1.0));
    world.xyz += vec3(sin(vRest.y * 17.0 + uTime * 3.0) * 0.05, 0.10 + w * 0.26, cos(vRest.y * 13.0 + uTime * 2.0) * 0.05) * k * k;
  }
  vec4 mv = viewMatrix * world;
  vView = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}`;

const FRAGMENT = /* glsl */ `
uniform vec3 uBody, uRim, uEye, uCalm, uCalmRim, uKey;
uniform float uTime, uEnergy, uEyeIntensity, uDesat, uSpread, uPulse, uGlitch, uReveal, uDissolve, uVoice, uOpacity, uSolid, uPupil;
uniform sampler2D uMap;
varying vec3 vRest, vN, vView;
varying vec2 vUv2;
varying vec3 vInfo;
float h1(float n){ return fract(sin(n * 91.3458) * 47453.5453); }
float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float h3(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float vnoise(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
float lineAt(float d, float w){ float a = fwidth(d) * 1.2; return (1.0 - smoothstep(w, w + a, abs(d))) * min(1.0, w * 2.5 / max(a, 1e-6) + 0.35); }
/** Printed circuit: parallel tracks that jog at 45 degrees between rows and end in a pad. x: track, y: the charge that travels along it. */
vec2 circuit(vec2 p, float seed){
  float lane = floor(p.x), row = floor(p.y), fy = fract(p.y), fx = fract(p.x) - 0.5;
  float o0 = floor(h2(vec2(lane, row) + seed) * 3.0 - 1.0) * 0.26, o1 = floor(h2(vec2(lane, row + 1.0) + seed) * 3.0 - 1.0) * 0.26;
  float off = mix(o0, o1, clamp((fy - 0.32) / 0.30, 0.0, 1.0));
  float alive = step(h2(vec2(lane * 1.7, floor(p.y / 4.0)) + seed * 2.0), 0.62);
  float a = max(fwidth(p.x), fwidth(p.y));
  float w = 0.035;
  float d = abs(fx - off) * (abs(o1 - o0) > 0.01 && fy > 0.32 && fy < 0.62 ? 0.75 : 1.0);
  float l = 1.0 - smoothstep(w, w + a * 1.2, d);
  // a pad where a run is born or dies
  float top = fract(p.y / 4.0) * 4.0;
  float pad = length(vec2(fx - off, min(top, 4.0 - top) - 0.16));
  l = max(l * step(0.16, min(top, 4.0 - top)), 1.0 - smoothstep(0.03, 0.03 + a, abs(pad - 0.12)));
  l *= alive * smoothstep(0.60, 0.15, a);
  float pulse = smoothstep(0.93, 1.0, sin(p.y * 0.8 + h1(lane + seed) * 40.0 - uTime * (0.8 + h1(lane) * 1.6)));
  return vec2(l, l * pulse);
}
/** What is under the glass: points of light at two depths that slide when the view moves. Costs two hashes per layer. */
float cosmos(vec3 p, vec3 v, float dens){
  float s = 0.0;
  for (int i = 0; i < DEPTHS; i++) {
    vec3 q = (p - v * (0.006 + 0.013 * float(i))) * (i == 0 ? 150.0 : 88.0);
    vec3 c = floor(q); float r = h3(c + float(i) * 17.0);
    float d = length(fract(q) - 0.5 - (vec3(h3(c + 3.0), h3(c + 5.0), h3(c + 9.0)) - 0.5) * 0.5);
    s += step(1.0 - dens, r) * smoothstep(0.30, 0.02, d) * (0.45 + 0.55 * sin(uTime * (0.7 + r * 3.0) + r * 50.0)) * (i == 0 ? 1.0 : 1.6);
  }
  return s;
}
void main(){
  // ---- presence: assembling front and decomposition ----
  float edge = 0.0;
  if (uReveal < 0.999) {
    float front = uReveal * 2.05 - 0.12;
    float n = h3(floor(vRest * vec3(70.0, 46.0, 70.0))) * 0.16 + vnoise(vRest * 16.0) * 0.10;
    float d = front - (vRest.y + n);
    if (d < 0.0) discard;
    edge = exp(-d * 13.0);
  }
  if (uDissolve > 0.001) {
    float r = h3(floor(vRest * 60.0)) * 0.75 + vnoise(vRest * 30.0) * 0.25;
    if (r < uDissolve * 1.12 - 0.06) discard;
    edge = max(edge, smoothstep(0.16, 0.0, r - uDissolve * 1.12 + 0.06));
  }

  vec3 N = normalize(vN);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(vView);
  #ifdef PART_SKIN
    // the painted skin has pores, folds and lashes in it: its slope becomes relief
    vec3 tx = texture2D(uMap, vUv2).rgb;
    // the painted map brings a shaved scalp: over the brow and behind the temples the skin is synthetic and even
    float shell = clamp(smoothstep(1.674, 1.712, vRest.y) + smoothstep(0.085, 0.040, vRest.z) * smoothstep(1.575, 1.615, vRest.y) + smoothstep(1.56, 1.52, vRest.y), 0.0, 1.0);
    tx = mix(tx, vec3(0.52, 0.36, 0.28), shell);
    float lum = dot(tx, vec3(0.32, 0.46, 0.22));
    float near = smoothstep(2.6, 0.7, length(vView));
    if (near > 0.0) {
      vec3 sx = dFdx(vView), sy_ = dFdy(vView);
      float hgt = lum * 0.0011 + vnoise(vRest * 1100.0) * 0.000035;
      vec3 r1 = cross(sy_, N), r2 = cross(N, sx); float det = dot(sx, r1);
      vec3 grad = sign(det) * (dFdx(hgt) * r1 + dFdy(hgt) * r2);
      N = normalize(mix(N, normalize(abs(det) * N + grad), near * 0.7));
    }
  #endif
  float ndv = clamp(dot(N, V), 0.0, 1.0);
  float fres = pow(1.0 - ndv, 3.2);

  // ---- colour: anger is seen to spread from the chest and the eyes outward ----
  float fromCore = min(length((vRest - vec3(0.0, 1.27, 0.06)) * vec3(1.0, 0.8, 1.0)), length(vRest - vec3(0.0, 1.62, 0.10)) + 0.05);
  float wave = uSpread * 1.55 - fromCore - (vnoise(vRest * 9.0) - 0.5) * 0.24;
  float turned = uSpread > 0.985 ? 1.0 : smoothstep(0.0, 0.16, wave) * step(0.004, uSpread);
  float burn = (1.0 - smoothstep(0.0, 0.055, abs(wave - 0.04))) * step(0.02, uSpread) * step(uSpread, 0.985);
  vec3 body = uSpread > 0.004 ? mix(uCalm, uBody, turned) : uBody;
  vec3 rim = uSpread > 0.004 ? mix(uCalmRim, uRim, turned) : uRim;
  float g = dot(body, vec3(0.3, 0.55, 0.15));
  body = mix(body, vec3(g), uDesat * 0.5);
  // the angrier she is, the less light and the more matter: the red lives in the filaments, not on the skin
  float solid = clamp(uSolid + turned * 0.68, 0.0, 1.0);

  // ---- light: a sculpted key, a soft sky, a hard light from behind ----
  vec3 L = uKey;
  vec3 L2 = normalize(vec3(0.85, 0.15, -0.42));
  float ndl = dot(N, L);
  float key = smoothstep(-0.25, 1.0, ndl);
  float back = pow(max(dot(N, L2), 0.0), 1.6);
  float sky = 0.5 + 0.5 * N.y;
  vec3 H = normalize(L + V);
  float ndh = max(dot(N, H), 0.0);
  float spec = pow(ndh, 46.0);
  // a studio softbox and a strip light, mirrored by whatever is glossy
  vec3 R = reflect(-V, N);
  float softbox = 0.8 * pow(smoothstep(0.35, 1.0, dot(R, normalize(vec3(-0.5, 0.75, 0.45)))), 2.0);
  float box = softbox + 0.7 * smoothstep(0.10, 0.0, abs(R.x - 0.72)) * smoothstep(-0.5, 0.3, R.y);
  float tone = key, gloss = 0.25, glow = 0.0, alpha = 1.0, rimK = 1.0;
  vec3 real = vec3(0.05);   // the colour of the matter, lit
  vec3 extra = vec3(0.0);

  #ifdef PART_SKIN
    float axm = abs(vRest.x);
    float lips = smoothstep(0.05, 0.16, tx.r - tx.g * 1.12 - 0.02);
    // sockets, sides of the nose, under the lip and the jaw: where the light does not reach
    float socket = exp(-dot((vec2(axm, vRest.y) - vec2(0.0325, 1.655)) * vec2(38.0, 62.0), (vec2(axm, vRest.y) - vec2(0.0325, 1.655)) * vec2(38.0, 62.0)));
    // eyeliner: a dark band that hugs the lids and lengthens the corner
    vec2 le = (vec2(axm, vRest.y) - vec2(0.0338, 1.6520)); float lid0 = length(le * vec2(1.0, 1.95 - le.x * 12.0));
    float liner = smoothstep(0.0235, 0.0180, lid0) * step(0.05, vRest.z);
    float cavity = 1.0 - 0.42 * socket * step(0.05, vRest.z);
    cavity *= 1.0 - 0.55 * smoothstep(1.560, 1.520, vRest.y) * smoothstep(0.10, 0.04, vRest.z);
    // brows: hair by hair, thin towards the temple
    float bu = clamp((axm - 0.0145) / 0.041, 0.0, 1.0);
    float bm = 1.6672 + 0.0052 * sin(bu * 2.5) - 0.0035 * bu * bu;
    float bw = mix(0.0023, 0.0007, bu * bu);
    float strandB = vnoise(vec3((axm * 1.0 + (vRest.y - bm) * (0.7 - bu * 1.6)) * 1500.0, vRest.y * 120.0, 3.0));
    float brow = smoothstep(bw + 0.0010, bw - 0.0008, abs(vRest.y - bm)) * smoothstep(0.0, 0.22, bu + (strandB - 0.5) * 0.16) * smoothstep(1.0, 0.80, bu) * step(0.05, vRest.z) * (0.55 + 0.45 * strandB);
    float albedo = smoothstep(0.10, 0.85, lum);
    // wrap light, darker and softer in the shadow side
    float lit = smoothstep(-0.38, 1.0, ndl); lit = lit * lit * (3.0 - 2.0 * lit) * 0.92 + 0.10 * sky;
    tone = lit * cavity * mix(0.30, 0.98, albedo);
    tone *= 1.0 - lips * 0.42;
    tone *= (1.0 - liner * 0.62) * (1.0 - brow * 0.93);
    
    gloss = 0.16 + lips * 0.55;
    vec3 grey = mix(vec3(lum), tx, 0.16) * mix(vec3(0.62, 0.90, 1.0), vec3(0.30, 0.33, 0.36), turned) * (1.0 - liner * 0.62) * (1.0 - brow * 0.93);
    grey = mix(grey, grey * vec3(0.80, 0.52, 0.55), lips);
    real = grey * (lit * 0.95 * cavity + 0.035);
    real += vec3(0.75, 0.85, 1.0) * (pow(ndh, 14.0) * 0.07 + pow(ndh, 90.0) * lips * 0.55);
    // porcelain: the skull mirrors the softbox, the face only a little
    float coat = mix(0.10, 0.42, shell) * (1.0 - liner);
    tone += softbox * coat * 0.55; real += vec3(0.70, 0.82, 0.95) * softbox * coat * 0.42;
    // the open side of the head: a window flush with the surface, from the temple over the ear and down the neck
    vec2 sp = vec2(vRest.z - 0.018, vRest.y - 1.650);
    float an0 = atan(sp.y, sp.x); an0 = an0 < -0.95 ? an0 + 6.2832 : an0;
    float open0 = smoothstep(0.42, 1.25, an0) * smoothstep(4.75, 4.1, an0);
    float win = abs(length(sp * vec2(1.0, 0.92)) - 0.052) - 0.0135 * open0 + (1.0 - open0) * 0.02;
    float strip = abs(vRest.z + 0.006 - (vRest.y - 1.50) * 0.10) - 0.024 * smoothstep(1.600, 1.545, vRest.y);
    strip = max(strip, vRest.y - 1.590);
    float hh = clamp(0.5 + 0.5 * (strip - win) / 0.014, 0.0, 1.0);
    float sdw = mix(strip, win, hh) - 0.014 * hh * (1.0 - hh);
    sdw = max(sdw, 0.036 - axm);
    // the throat opens in thin slats
    float throat = max(abs(fract(axm * 62.0) - 0.5) / 62.0 - 0.0052, max(vRest.y - 1.520 - axm * 0.35, axm - 0.033));
    sdw = min(sdw, throat);
    float aw = fwidth(sdw) + 0.0002;
    float inside = smoothstep(aw, -aw, sdw);
    float lip = 1.0 - smoothstep(0.0, 0.0007 + aw, abs(sdw));
    float stars = inside > 0.01 ? cosmos(vRest, V, 0.22) : 0.0;
    vec2 wires = inside > 0.01 ? circuit(vec2(vRest.z * 105.0 + vRest.x * 40.0, vRest.y * 88.0), 9.0) : vec2(0.0);
    tone = mix(tone, 0.02 + box * 0.45, inside); real = mix(real, vec3(0.006, 0.008, 0.011) + vec3(0.6, 0.75, 0.9) * box * 0.22, inside);
    gloss = mix(gloss, 0.9, inside);
    glow += inside * (stars * 0.85 + wires.x * 0.10 + wires.y * 1.1) + lip * (0.10 + 0.30 * smoothstep(0.6, 1.0, sin(an0 * 2.0 - uTime * 0.9)));
    // hairline joints of the shell: from the ear to the chin and across the crown
    float jaw = lineAt(vRest.y - 1.5985 + (vRest.z - 0.040) * 0.40 - 0.004 * sin(vRest.z * 60.0), 0.00025) * smoothstep(0.030, 0.045, axm) * smoothstep(0.128, 0.100, vRest.z) * step(0.040, vRest.z);
    float crownLine = lineAt(axm - 0.020 - max(0.0, vRest.z - 0.02) * 0.16, 0.00022) * smoothstep(1.728, 1.742, vRest.y);
    float joint = max(jaw, crownLine) * (1.0 - inside);
    tone *= 1.0 - joint * 0.45; real *= 1.0 - joint * 0.5;
    glow += joint * smoothstep(0.86, 1.0, sin(vRest.z * 45.0 + vRest.y * 30.0 - uTime * 1.7)) * 0.9;
    // energy under the surface of the temples, seen through it
    vec2 tp = circuit(vec2(vRest.z * 120.0, vRest.y * 105.0) - V.xy * 0.25, 11.0) * smoothstep(0.052, 0.064, axm) * smoothstep(1.640, 1.665, vRest.y) * smoothstep(0.055, 0.085, vRest.z) * (1.0 - inside);
    glow += tp.x * 0.07 + tp.y * 0.75;
  #endif

  #ifdef PART_HANDS
    // the same shell as the body, with its joints
    tone = key * 0.27 + box * 0.15; gloss = 0.5;
    float joints = lineAt(fract(vRest.y * 58.0 + abs(vRest.x) * 40.0) - 0.5, 0.020);
    tone *= 1.0 - joints * 0.4; glow += joints * 0.10;
    real = vec3(0.085, 0.10, 0.115) * (0.10 + key * 0.9) + vec3(0.7, 0.82, 1.0) * box * 0.16;
  #endif

  #ifdef PART_SUIT
    float sd = (vInfo.r - 0.5) * 0.16;
    float as = fwidth(sd) + 0.0002;
    float plate = smoothstep(-as, as, sd);           // 1 = shell, 0 = core
    float id = floor(vInfo.g * 8.0 + 0.5);
    float ang = atan(vRest.x, vRest.z);
    // SHELL: translucent. It keeps the light of the anatomy, thins towards the openings and lets the circuits show through
    float thin = exp(-max(sd, 0.0) * 55.0);
    float lit = smoothstep(-0.38, 1.0, ndl); lit = lit * lit * (3.0 - 2.0 * lit) * 0.9 + 0.08 * sky;
    float shellTone = lit * mix(0.36, 0.16, thin) + box * 0.11;
    // CORE: black glass with depth
    float coreStars = plate < 0.99 ? cosmos(vRest, V, 0.17) : 0.0;
    tone = mix(0.012 + box * 0.32, shellTone, plate);
    gloss = mix(0.85, 0.55, plate);
    vec3 shellReal = mix(vec3(0.085, 0.10, 0.115), vec3(0.03, 0.04, 0.05), thin) * (0.05 + lit);
    real = mix(vec3(0.006, 0.008, 0.011), shellReal, plate) + vec3(0.72, 0.84, 1.0) * (box * mix(0.20, 0.17, plate) + spec * 0.16);
    // light that escapes at the edge of the shell, never all of it at once
    float seam = lineAt(sd, 0.00042);
    float travel = pow(0.5 + 0.5 * sin(vRest.y * 11.0 - uTime * 1.7 + abs(vRest.x) * 14.0), 6.0);
    glow += seam * (0.16 + travel * 1.15);
    // circuits: clear in the core, a shadow of light under the shell
    vec2 c1 = circuit(id > 1.5 && id < 2.5 ? vec2(vRest.x * 95.0 + step(vRest.z, 0.0) * 7.0, vRest.y * 58.0) : vec2(ang * 13.0 + vRest.x * 30.0, vRest.y * 58.0), 5.0);
    vec2 c2 = plate > 0.01 ? circuit(vec2((vRest.x + vRest.z * 0.5) * 78.0, vRest.y * 70.0) - V.xy * 0.35, 23.0) : vec2(0.0);
    glow += (1.0 - plate) * (coreStars * 0.75 + c1.x * 0.20 + c1.y * 1.3) + plate * (c2.x * 0.060 + c2.y * 0.16) * (0.6 + thin);
    // the channel of the chest carries the voice
    float chan = smoothstep(0.0085, 0.001, abs(vRest.x)) * smoothstep(1.10, 1.17, vRest.y) * smoothstep(1.40, 1.32, vRest.y) * smoothstep(0.0, 0.04, vRest.z) * (1.0 - plate);
    float cells = smoothstep(0.25, 0.5, abs(fract(vRest.y * 74.0 - uTime * 0.5) - 0.5) * 2.0);
    glow += chan * cells * (0.22 + uVoice * 1.9);
    alpha = 1.0;
  #endif

  #if defined(PART_BROWS) || defined(PART_LASHES)
    tone = 0.006; rimK = 0.0; gloss = 0.0; alpha = 0.97; real = vec3(0.006);
  #endif
  #if defined(PART_TEETH) || defined(PART_TONGUE)
    tone = key * 0.20; rimK = 0.0; gloss = 0.10; real = vec3(0.30, 0.31, 0.32) * key * 0.5;
  #endif

  // ---- compose: the projection, and the matter under it ----
  vec3 deep = body * vec3(0.040, 0.052, 0.085) + vec3(0.0, 0.0015, 0.004);
  float hot = clamp((rim.r - rim.b) * 1.3, 0.0, 1.0);
  vec3 hi = mix(rim, vec3(1.0), mix(0.30, 0.06, hot));
  vec3 holo = mix(deep, body * 0.62, smoothstep(0.02, 0.50, tone));
  holo = mix(holo, mix(body, hi, 0.75) * 0.80, smoothstep(0.34, 0.95, tone));
  holo += hi * spec * gloss * 0.42;
  vec3 col = mix(holo, real, solid);
  col += rim * (fres * mix(0.55, 0.30, solid) + back * mix(0.20, 0.10, solid)) * rimK;
  col += extra * mix(1.0, 0.5, solid);
  col += mix(rim, vec3(1.0), 0.18) * glow * mix(1.15, 1.6, hot);

  #ifdef PART_EYES
    // an iris drawn as an instrument: pupil, fibres, two rings of data and a dark limbus. The map gives where each eye is.
    vec2 cA = vUv2 - vec2(0.2915, 0.7090), cB = vUv2 - vec2(0.7045, 0.2980);
    vec2 q = dot(cA, cA) < dot(cB, cB) ? cA : cB;
    float rr = length(q) / 0.1180, an = atan(q.y, q.x), aa = fwidth(rr) + 0.008;
    if (length(q) > 0.40) discard;
    float pr = mix(0.27, 0.46, uPupil);
    float fib = vnoise(vec3(an * 11.0, rr * 2.2, 1.0)) * 0.6 + vnoise(vec3(an * 34.0, rr * 4.0, 7.0)) * 0.4;
    float inIris = smoothstep(1.0 + aa, 1.0 - aa, rr) * smoothstep(pr - aa, pr + aa, rr);
    float shade = smoothstep(-0.35, 0.75, dot(N, L)) * 0.75 + 0.25;
    float lid = 1.0 - 0.75 * smoothstep(1.6525, 1.6600, vRest.y);  // the upper lid throws its shadow on the ball
    vec3 white = mix(body * 0.13, vec3(0.20, 0.24, 0.28), 0.40 + solid * 0.45) * shade * lid * (1.0 - 0.45 * smoothstep(1.2, 2.3, rr));
    vec3 ic = mix(mix(body * 1.5, rim, 0.38), vec3(1.0, 0.10, 0.045), hot) * 0.95;
    float ring1 = smoothstep(0.045 + aa, 0.018, abs(rr - 0.66)) * step(0.22, fract(an * 3.819 + uTime * 0.05));
    float ring2 = smoothstep(0.030 + aa, 0.010, abs(rr - 0.86)) * step(0.40, fract(an * 9.549 - uTime * 0.03));
    float core = smoothstep(pr + 0.16, pr, rr);
    vec3 iris = ic * (0.10 + 0.55 * fib * smoothstep(1.02, 0.45, rr) + 0.50 * core) + ic * (ring1 * 0.85 + ring2 * 0.45);
    iris *= mix(0.65, 1.0, lid) * (0.45 + 0.55 * min(uEyeIntensity, 1.1)) * mix(1.0, 0.75, hot);
    col = mix(white, iris, inIris);
    col *= 1.0 - 0.90 * smoothstep(pr + aa, pr - aa, rr);                         // pupil
    col *= 1.0 - 0.72 * smoothstep(0.13, 0.0, abs(rr - 1.01));                    // limbus
    col += ic * smoothstep(0.10, 0.0, rr) * 0.35 * uEyeIntensity;                 // the light behind the pupil
    // the cornea: a window and its small echo. They stay with the light while the eye moves
    float win = smoothstep(0.978, 0.992, dot(reflect(-V, N), normalize(vec3(-0.42, 0.62, 0.66))));
    col += vec3(0.85, 0.95, 1.0) * (win * 0.85 + pow(ndh, 400.0) * 1.2) * lid;
    alpha = 1.0;
  #endif

  // ---- signal ----
  float sy = vRest.y * 330.0 - uTime * 3.0;
  float fine = mix(0.5 + 0.5 * sin(sy * 6.2831), 0.5, smoothstep(0.25, 0.7, fwidth(sy)));
  float signal = 1.0 - solid * 0.6;
  col *= 1.0 + (0.13 * fine - 0.08) * signal;
  float sweep = exp(-pow((fract(vRest.y * 0.42 - uTime * 0.11) - 0.5) * 26.0, 2.0));
  col += rim * sweep * 0.10 * signal;
  // each region has its own supply: now and then one of them drops for an instant
  float zone = floor(vRest.y * 5.0) + step(0.0, vRest.x) * 17.0;
  col *= 1.0 - 0.22 * signal * step(0.985, h2(vec2(zone, floor(uTime * 9.0))));
  col *= uEnergy * (1.0 + uPulse);
  // projection fragments: small cells that arrive late
  float cell = h3(floor(vRest * 210.0) + floor(uTime * 3.0));
  #ifndef PART_SKIN
    col += rim * step(0.9978, cell) * 0.40 * signal;
  #endif
  col += mix(rim, vec3(1.0), 0.45) * edge * 1.9;
  col += uRim * burn * 0.75;
  if (uGlitch > 0.01) col *= 1.0 - uGlitch * 0.45 * step(0.94, h2(vec2(floor(vRest.y * 40.0), floor(uTime * 13.0))));
  gl_FragColor = vec4(col, clamp(alpha + fres * 0.1, 0.0, 1.0) * uOpacity);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function createHologramMaterial(part: HologramPart, shared: HologramUniforms, map: THREE.Texture | null, hasInfo: boolean, lite = false): THREE.ShaderMaterial {
  const defines: Record<string, string> = { [`PART_${part.toUpperCase()}`]: "", DEPTHS: lite ? "1" : "2" };
  if (hasInfo) defines.HAS_INFO = "";
  return new THREE.ShaderMaterial({
    name: `nemesis-${part}`,
    defines,
    uniforms: { ...shared, uMap: { value: map }, uRest: { value: new THREE.Matrix4() } },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    vertexColors: hasInfo,
    // opaque on purpose: what is seen "through" her is drawn in the shader, so there is no overdraw
    transparent: false,
    depthWrite: true,
    side: part === "skin" || part === "eyes" || part === "hands" ? THREE.FrontSide : THREE.DoubleSide,
  });
}
