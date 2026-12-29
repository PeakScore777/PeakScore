import * as THREE from "three";

/**
 * The projection shader. One lighting model for every part of the body (hard
 * light: a sculpted key light, a cold back light and a strong outline) plus
 * what makes it a machine: engraved plates, circuit pulses, data falling along
 * the suit, scanlines, and the front of light that assembles or dissolves it.
 */
export type HologramPart = "skin" | "suit" | "hands" | "eyes" | "brows" | "lashes" | "hair" | "teeth" | "tongue";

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
uniform float uTime, uEnergy, uEyeIntensity, uDesat, uSpread, uPulse, uGlitch, uReveal, uDissolve, uVoice, uOpacity;
uniform sampler2D uMap;
varying vec3 vRest, vN, vView;
varying vec2 vUv2;
varying vec3 vInfo;
float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float h3(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float vnoise(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
float lineAt(float d, float w){ float a = fwidth(d) * 1.2; return 1.0 - smoothstep(w, w + a, abs(d)); }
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
  float ndv = clamp(dot(N, V), 0.0, 1.0);
  float fres = pow(1.0 - ndv, 2.7);

  // ---- colour: anger is seen to spread from the chest and the eyes outward ----
  float fromCore = min(length((vRest - vec3(0.0, 1.27, 0.06)) * vec3(1.0, 0.8, 1.0)), length(vRest - vec3(0.0, 1.62, 0.10)) + 0.05);
  float wave = uSpread * 1.55 - fromCore - (vnoise(vRest * 9.0) - 0.5) * 0.24;
  float turned = uSpread > 0.985 ? 1.0 : smoothstep(0.0, 0.16, wave) * step(0.004, uSpread);
  float burn = (1.0 - smoothstep(0.0, 0.055, abs(wave - 0.04))) * step(0.02, uSpread) * step(uSpread, 0.985);
  vec3 body = uSpread > 0.004 ? mix(uCalm, uBody, turned) : uBody;
  vec3 rim = uSpread > 0.004 ? mix(uCalmRim, uRim, turned) : uRim;
  float g = dot(body, vec3(0.3, 0.55, 0.15));
  body = mix(body, vec3(g), uDesat * 0.5);

  // ---- light ----
  vec3 L = uKey;
  vec3 L2 = normalize(vec3(0.85, 0.15, -0.42));
  float key = smoothstep(-0.25, 1.0, dot(N, L));
  float back = pow(max(dot(N, L2), 0.0), 1.6);
  vec3 H = normalize(L + V);
  float spec = pow(max(dot(N, H), 0.0), 46.0);
  float tone = key, gloss = 0.25, glow = 0.0, alpha = 0.90, rimK = 1.0;
  vec3 extra = vec3(0.0);

  #if defined(PART_SKIN) || defined(PART_HANDS)
    #ifdef PART_SKIN
      vec3 tx = texture2D(uMap, vUv2).rgb;
      float lum = dot(tx, vec3(0.32, 0.46, 0.22));
      float lips = smoothstep(0.05, 0.16, tx.r - tx.g * 1.12 - 0.02);
      tone *= mix(0.34, 1.12, smoothstep(0.18, 0.80, lum));
      tone *= 1.0 - lips * 0.34;
      tone = pow(max(tone, 0.0), 1.45) * 1.06;
      gloss = 0.34 + lips * 0.5;
      tone *= mix(1.0, 0.10, smoothstep(1.700, 1.728, vRest.y - abs(vRest.x) * 0.10 + (0.10 - vRest.z) * 0.32)); // the scalp fades into the hair
      // the mark of N-07: a fine line of light from each eye down to the jaw, and one on the brow
      vec3 p = vRest; float axm = abs(p.x);
      float onFace = smoothstep(0.075, 0.095, p.z);
      float run = 0.0315 + max(0.0, 1.600 - p.y) * 0.16;
      float tear = lineAt(axm - run, 0.00055) * step(p.y, 1.628) * smoothstep(1.545, 1.58, p.y) * onFace;
      float temple = lineAt(p.y - 1.672 - (axm - 0.05) * 0.55, 0.0006) * smoothstep(0.047, 0.052, axm) * step(axm, 0.066);
      float flow = 0.45 + 0.55 * smoothstep(0.75, 1.0, sin(p.y * 95.0 + uTime * 2.6));
      glow += tear * (0.25 + flow) * 1.05 + temple * 0.6;
      // neck conduits
      float cond = lineAt(fract(axm * 74.0) - 0.5, 0.045) * smoothstep(1.535, 1.49, p.y) * step(p.y, 1.55);
      glow += cond * 0.35 * (0.5 + 0.5 * sin(p.y * 60.0 - uTime * 3.0));
    #else
      tone *= 0.42; gloss = 0.5;
      float joints = lineAt(fract(vRest.y * 58.0 + abs(vRest.x) * 40.0) - 0.5, 0.035);
      glow += joints * 0.10;
    #endif
  #endif

  #ifdef PART_SUIT
    float sd = (vInfo.r - 0.5) * 0.16;
    float plate = smoothstep(-0.0006, 0.0010, sd);
    float id = floor(vInfo.g * 8.0 + 0.5);
    // plates: bright, brushed, with engraved inner contours; undersuit: near black mesh
    float brushed = 0.92 + 0.08 * h2(vec2(floor(vRest.y * 900.0), id));
    float engraved = step(2.5, abs(id - 2.0) * 9.0) * lineAt(sd - 0.0105, 0.0005) * 0.55 + lineAt(sd - 0.0240, 0.0004) * 0.25;
    vec2 hx = vec2(vRest.x + vRest.z, vRest.y) * 210.0; hx.x += mod(floor(hx.y), 2.0) * 0.5;
    vec2 hc = fract(hx) - 0.5; float weave = smoothstep(0.42, 0.18, length(hc));
    float px = max(fwidth(hx.x), fwidth(hx.y)); weave = mix(weave, 0.45, smoothstep(0.35, 1.0, px));
    float under = key * (0.10 + 0.13 * weave);
    float armour = key * (0.50 + 0.13 * mod(id, 3.0)) * brushed;
    tone = mix(under, armour, plate);
    gloss = mix(0.35, 1.0, plate);
    // outline of every plate, with a pulse that travels up the body
    float seam = lineAt(sd, 0.0008);
    float travel = pow(0.5 + 0.5 * sin(vRest.y * 15.0 - uTime * 2.1 + abs(vRest.x) * 9.0), 6.0);
    glow += seam * (0.42 + travel * 0.95) + engraved * plate * (0.25 + travel * 0.5);
    // the core: the channel between the breastplates carries the voice
    float chan = smoothstep(0.0115, 0.002, abs(vRest.x)) * smoothstep(1.12, 1.19, vRest.y) * smoothstep(1.40, 1.34, vRest.y) * smoothstep(0.0, 0.04, vRest.z) * (1.0 - plate);
    float cells = smoothstep(0.2, 0.5, abs(fract(vRest.y * 62.0 - uTime * 0.6) - 0.5) * 2.0);
    glow += chan * cells * (0.75 + uVoice * 1.7);
    // data falling along the undersuit
    vec2 dc = vec2((atan(vRest.x, vRest.z) * 9.0), vRest.y * 46.0 + uTime * (2.0 + 3.0 * h2(vec2(floor(atan(vRest.x, vRest.z) * 9.0), 3.0))));
    float bit = step(0.80, h2(floor(dc))) * step(0.22, fract(dc.x)) * step(fract(dc.x), 0.46) * step(0.25, fract(dc.y));
    glow += bit * (1.0 - plate) * 0.30;
    alpha = mix(0.80, 0.94, plate);
  #endif

  #ifdef PART_HAIR
    vec4 tx = texture2D(uMap, vUv2);
    if (tx.a < 0.42) discard;
    float strand = dot(tx.rgb, vec3(0.33));
    vec3 T = normalize(cross(N, vec3(0.2, 0.1, 1.0)));
    float an = pow(max(sqrt(max(0.0, 1.0 - pow(dot(T, H), 2.0))), 0.0), 60.0);
    tone = key * (0.02 + strand * 0.42);
    gloss = 0.0;
    extra += rim * an * strand * 0.85;
    glow += smoothstep(0.985, 1.0, h2(floor(vUv2 * vec2(420.0, 1.0)))) * smoothstep(0.6, 1.0, fract(vUv2.y * 2.0 + uTime * 0.25)) * 0.5;
    rimK = 0.42; alpha = 0.95;
  #endif

  #if defined(PART_BROWS) || defined(PART_LASHES)
    tone = 0.02; rimK = 0.0; gloss = 0.0; alpha = 0.96;
  #endif
  #if defined(PART_TEETH) || defined(PART_TONGUE)
    tone = key * 0.16; rimK = 0.0; gloss = 0.10;
  #endif

  // ---- compose ----
  vec3 deep = body * vec3(0.040, 0.052, 0.085) + vec3(0.0, 0.0015, 0.004);
  float hot = clamp((rim.r - rim.b) * 1.3, 0.0, 1.0);
  vec3 hi = mix(rim, vec3(1.0), mix(0.40, 0.06, hot));
  vec3 col = mix(deep, body * 0.62, smoothstep(0.02, 0.55, tone));
  col = mix(col, hi * 0.95, smoothstep(0.42, 1.12, tone));
  col += rim * (fres * 0.80 + back * 0.26) * rimK;
  col += hi * spec * gloss * 0.75;
  col += extra;
  col += mix(rim, vec3(1.0), 0.25) * glow * 1.25;

  #ifdef PART_EYES
    vec4 ex = texture2D(uMap, vUv2);
    if (ex.a < 0.3) discard;
    float mx = max(ex.r, max(ex.g, ex.b)), mn = min(ex.r, min(ex.g, ex.b));
    float sat = (mx - mn) / max(mx, 0.02);
    float lumE = dot(ex.rgb, vec3(0.33));
    float white = smoothstep(0.42, 0.72, lumE) * (1.0 - smoothstep(0.25, 0.5, sat));
    float pupil = 1.0 - smoothstep(0.004, 0.022, lumE);
    float iris = (1.0 - white) * (1.0 - pupil);
    float shade = 0.35 + 0.65 * smoothstep(-0.1, 0.8, N.z);
    col = body * 0.10 + body * white * 0.17 * shade;
    col += mix(uEye, uRim, 0.55) * iris * (0.45 + smoothstep(0.02, 0.14, lumE) * 1.35) * uEyeIntensity;
    col += vec3(1.0) * pow(max(dot(N, H), 0.0), 180.0) * 1.3;
    alpha = 1.0;
  #endif

  // ---- signal ----
  float sy = vRest.y * 330.0 - uTime * 3.0;
  float fine = mix(0.5 + 0.5 * sin(sy * 6.2831), 0.5, smoothstep(0.25, 0.7, fwidth(sy)));
  col *= 0.93 + 0.11 * fine;
  float sweep = exp(-pow((fract(vRest.y * 0.42 - uTime * 0.11) - 0.5) * 26.0, 2.0));
  col += rim * sweep * 0.13;
  col *= uEnergy * (1.0 + uPulse);
  col += mix(rim, vec3(1.0), 0.45) * edge * 1.9;
  col += uRim * burn * 0.75;
  if (uGlitch > 0.01) col *= 1.0 - uGlitch * 0.45 * step(0.94, h2(vec2(floor(vRest.y * 40.0), floor(uTime * 13.0))));
  gl_FragColor = vec4(col, clamp(alpha + fres * 0.1, 0.0, 1.0) * uOpacity);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function createHologramMaterial(part: HologramPart, shared: HologramUniforms, map: THREE.Texture | null, hasInfo: boolean): THREE.ShaderMaterial {
  const defines: Record<string, string> = { [`PART_${part.toUpperCase()}`]: "" };
  if (hasInfo) defines.HAS_INFO = "";
  return new THREE.ShaderMaterial({
    name: `nemesis-${part}`,
    defines,
    uniforms: { ...shared, uMap: { value: map }, uRest: { value: new THREE.Matrix4() } },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    vertexColors: hasInfo,
    transparent: true,
    depthWrite: true,
    side: part === "skin" || part === "eyes" || part === "hands" ? THREE.FrontSide : THREE.DoubleSide,
  });
}
