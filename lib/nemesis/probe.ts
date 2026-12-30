/**
 * A render test of a few milliseconds, once per device: how long a shader of
 * the weight of hers takes. It runs on its own small context, which is released
 * at once, and the result is kept for a week.
 */
import type { ProbeResult } from "./quality";

const KEY = "peakscore:nemesis:probe:v1";
const WEEK = 7 * 24 * 3600 * 1000;
const SIZE = 256;

const VS = "#version 300 es\nin vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }";
const FS = `#version 300 es
precision highp float; uniform float t; out vec4 o;
float h(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float n(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
void main(){ vec3 p = vec3(gl_FragCoord.xy * 0.02, t); float a = 0.0; for (int i = 0; i < 6; i++) a += n(p * (1.0 + float(i))); o = vec4(vec3(a * 0.16), 1.0); }`;

export function probeGpu(storage: Pick<Storage, "getItem" | "setItem"> | null): ProbeResult | null {
  try {
    const kept = JSON.parse(storage?.getItem(KEY) ?? "null") as (ProbeResult & { at: number }) | null;
    if (kept && Date.now() - kept.at < WEEK && kept.msPerMp > 0) return kept;
  } catch {
    // measured again
  }
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const gl = canvas.getContext("webgl2", { antialias: false, depth: false, powerPreference: "high-performance" });
  if (!gl) return null;
  try {
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]] as const) {
      const s = gl.createShader(type);
      if (!s) return null;
      gl.shaderSource(s, source);
      gl.compileShader(s);
      gl.attachShader(program, s);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const p = gl.getAttribLocation(program, "p");
    gl.enableVertexAttribArray(p);
    gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    const t = gl.getUniformLocation(program, "t");
    const pixel = new Uint8Array(4);
    // readPixels is what forces the GPU to finish: finish() alone is ignored by some browsers
    const draw = (times: number) => {
      const start = performance.now();
      for (let i = 0; i < times; i += 1) {
        gl.uniform1f(t, i * 0.37);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      return performance.now() - start;
    };
    draw(1); // compiles and wakes the GPU up
    let times = 4;
    let ms = draw(times);
    // a fast GPU needs more work to be measured; a slow one is not made to suffer
    while (ms < 6 && times < 512) {
      times *= 4;
      ms = draw(times);
    }
    const result = { msPerMp: ms / ((times * SIZE * SIZE) / 1e6) };
    storage?.setItem(KEY, JSON.stringify({ ...result, at: Date.now() }));
    return result;
  } catch {
    return null;
  } finally {
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
}
