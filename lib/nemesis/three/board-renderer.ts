import * as THREE from "three";
import { BOARD_H, BOARD_W, opProgress, type BoardColor, type BoardOp, type BoardScene } from "../board-script";

/**
 * The wall board, in three layers put together on the GPU:
 *
 *  - the plate (full illustration): its own texture, uploaded once and revealed
 *    by the shader in bands of hatching. Drawing it costs nothing per frame.
 *  - the ink (strokes, captions, bars): a canvas. What is finished stays
 *    painted; only the rectangle under the pen is redrawn and sent to the GPU.
 *  - the pen: a light computed by the shader.
 *
 * The first version sent the whole canvas on every stroke: up to 26 MB each
 * time, which was the main cause of the stutter in the room.
 */
const COLOR: Record<BoardColor, string> = { cyan: "#5fdcf5", amber: "#ffab45", red: "#ff5143", white: "#eef7f9", dim: "#3f7e90" };
/** Strokes advance this many times per second; the reveal of the plate and the pen run at full frame rate. */
const INK_HZ = 15;
const DIM = 0.62;

const hash = (n: number) => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};

type Box = { x0: number; y0: number; x1: number; y1: number };

/** Everything an operation can touch, in board units, with room for its stroke. */
export function opBox(op: BoardOp): Box {
  const pad = (x0: number, y0: number, x1: number, y1: number, m: number): Box => ({ x0: x0 - m, y0: y0 - m, x1: x1 + m, y1: y1 + m });
  switch (op.t) {
    case "path": {
      const xs = op.pts.map((p) => p[0]);
      const ys = op.pts.map((p) => p[1]);
      return pad(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), 14);
    }
    case "arrow":
      return pad(Math.min(op.from[0], op.to[0]), Math.min(op.from[1], op.to[1]), Math.max(op.from[0], op.to[0]), Math.max(op.from[1], op.to[1]), 22);
    case "ellipse":
      return pad(op.cx - op.rx, op.cy - op.ry, op.cx + op.rx, op.cy + op.ry, 14);
    case "label": {
      const size = (op.size ?? 26) * 1.28;
      const w = op.text.length * size * 0.72;
      const x = op.anchor === "middle" ? op.x - w / 2 : op.anchor === "end" ? op.x - w : op.x;
      return pad(x, op.y - size * 1.2, x + w, op.y + size * 0.5, 14);
    }
    case "type": {
      const size = (op.size ?? 30) * 1.12;
      return pad(op.x, op.y - size, op.x + Math.max(...op.lines.map((l) => l.length)) * size * 0.56 + size, op.y + (op.lines.length - 1) * size * 1.5 + size * 0.5, 12);
    }
    case "stamp": {
      const size = (op.size ?? 44) * 1.2 * 1.8;
      const w = op.text.length * size * 0.72 + 60;
      return pad(op.x - w / 2, op.y - size - w * 0.06, op.x + w / 2, op.y + size * 0.6 + w * 0.06, 10);
    }
    default:
      return pad(op.x, op.y, op.x + op.w, op.y + op.h, 14);
  }
}

const GLASS = {
  vertexShader: "varying vec2 vB; void main(){ vB = vec2(uv.x, 1.0 - uv.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: /* glsl */ `
    uniform sampler2D tPlate, tInk; uniform float uPlate, uDim, uGain, uTime; uniform vec4 uPen; varying vec2 vB;
    void main(){
      vec2 u = vec2(vB.x * ${BOARD_W}.0, vB.y * ${BOARD_H}.0);
      // the plate appears the way it would be sketched: slanted bands of hatching that grow until they touch
      float slant = ${BOARD_H}.0 * 0.55, n = ceil((${BOARD_W}.0 + slant) / 34.0);
      float k = (u.x + vB.y * slant) / 34.0;
      float local = clamp(uPlate * 1.9 - floor(k) / n * 0.9, 0.0, 1.0);
      float grown = local * 1.05, aa = max(fwidth(k), 0.001);
      float shown = step(0.001, local) * (local >= 1.0 ? 1.0 : smoothstep(grown + aa, grown - aa, fract(k)) * step(vB.y, local * 1.8));
      vec3 plate = texture2D(tPlate, vB).rgb * shown * uDim;
      // four taps: the ink has no mipmaps because it changes all the time
      vec2 dx = dFdx(vB) * 0.25, dy = dFdy(vB) * 0.25;
      vec4 ink = vec4(0.0);
      vec4 t = texture2D(tInk, vB + dx + dy); ink += vec4(t.rgb * t.a, t.a);
      t = texture2D(tInk, vB - dx + dy); ink += vec4(t.rgb * t.a, t.a);
      t = texture2D(tInk, vB + dx - dy); ink += vec4(t.rgb * t.a, t.a);
      t = texture2D(tInk, vB - dx - dy); ink += vec4(t.rgb * t.a, t.a);
      ink *= 0.25;
      vec3 c = plate * (1.0 - ink.a) + ink.rgb;
      float d = distance(u, uPen.xy);
      c += uPen.z * (vec3(1.0) * smoothstep(7.0, 0.0, d) + vec3(0.25, 0.75, 1.0) * 0.7 * exp(-d * d / 260.0));
      c *= 0.94 + 0.06 * sin(u.y * 2.1 - uTime * 3.0);
      gl_FragColor = vec4(c * uGain, 1.0);
    }`,
};

function blackPixel(): THREE.DataTexture {
  const t = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  t.needsUpdate = true;
  return t;
}

export class BoardRenderer {
  /** The ink layer alone. */
  readonly canvas: HTMLCanvasElement;
  readonly material: THREE.ShaderMaterial;
  /** Megabytes sent to the GPU since the board exists, for the profiler. */
  uploaded = 0;
  /** Milliseconds of the last update that painted or uploaded something. */
  prepMs = 0;
  private readonly ink: THREE.DataTexture;
  private readonly none = blackPixel();
  private readonly ctx: CanvasRenderingContext2D;
  /** Finished operations: what stays under the one being drawn. */
  private readonly done: HTMLCanvasElement;
  private readonly doneCtx: CanvasRenderingContext2D;
  private readonly k: number;
  private plates = new Map<string, { image: HTMLImageElement; texture: THREE.Texture | null }>();
  private fresh: THREE.Texture[] = [];
  private scene: BoardScene | null = null;
  private settled = new Set<BoardOp>();
  private dirty: Box | null = null;
  private lastPaint = -1;
  private lastSpeech = -1;
  private plate: { src: string; op: BoardOp | null } | null = null;
  /** Where the pen is, in board units: Nemesis points here and the glass sparks here. */
  readonly pen = { x: BOARD_W / 2, y: BOARD_H / 2, active: false };

  constructor(width: number) {
    this.k = width / BOARD_W;
    const make = () => {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = Math.round(BOARD_H * this.k);
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) throw new Error("canvas 2d no disponible");
      return { canvas, ctx };
    };
    const live = make();
    const done = make();
    this.canvas = live.canvas;
    this.ctx = live.ctx;
    this.done = done.canvas;
    this.doneCtx = done.ctx;
    this.ink = new THREE.DataTexture(new Uint8Array(width * this.canvas.height * 4), width, this.canvas.height);
    this.ink.colorSpace = THREE.SRGBColorSpace;
    this.ink.minFilter = this.ink.magFilter = THREE.LinearFilter;
    this.ink.needsUpdate = true;
    this.material = new THREE.ShaderMaterial({
      ...GLASS,
      uniforms: { tPlate: { value: this.none }, tInk: { value: this.ink }, uPlate: { value: 0 }, uDim: { value: 1 }, uGain: { value: 1 }, uTime: { value: 0 }, uPen: { value: new THREE.Vector4() } },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
  }

  /** The board starts off and completely empty. */
  blank() {
    this.setScene(null, []);
  }

  /** Decodes the illustrations of the scenes that come next, so that none of them is decoded while she talks. */
  preload(scenes: BoardScene[]) {
    for (const s of scenes) for (const op of s.ops) if (op.t === "image" && !this.plates.has(op.src)) {
      const image = new Image();
      const entry = { image, texture: null as THREE.Texture | null };
      this.plates.set(op.src, entry);
      image.src = op.src;
      image.decode().then(() => {
        const texture = new THREE.Texture(image);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.flipY = false;
        texture.anisotropy = 4;
        texture.needsUpdate = true;
        entry.texture = texture;
        this.fresh.push(texture);
      }).catch(() => console.warn(`[nemesis] ilustración no disponible: ${op.src}`));
    }
  }

  /** Frees the plates that are no longer on the wall nor coming next. */
  private forget(keep: BoardScene[]) {
    const wanted = new Set(keep.flatMap((s) => s.ops).flatMap((op) => (op.t === "image" ? [op.src] : [])));
    for (const [src, entry] of this.plates) if (!wanted.has(src)) {
      entry.texture?.dispose();
      this.plates.delete(src);
    }
  }

  /** `under`: what was already on the wall when this scene starts. `next`: the scenes to have ready. */
  setScene(scene: BoardScene | null, under: BoardScene[], next: BoardScene[] = []) {
    this.scene = scene;
    this.settled.clear();
    this.lastSpeech = -1;
    this.lastPaint = -1;
    this.pen.active = false;
    const wall = [...under, ...(scene ? [scene] : [])];
    this.preload([...wall, ...next]);
    this.forget([...wall, ...next]);
    this.plate = null;
    for (const s of wall) for (const op of s.ops) if (op.t === "image") this.plate = { src: op.src, op: s === scene ? op : null };
    const c = this.doneCtx;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, this.done.width, this.done.height);
    c.setTransform(this.k, 0, 0, this.k, 0, 0);
    for (const s of under) for (const op of s.ops) this.op(c, op, 1, DIM);
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.ctx.drawImage(this.done, 0, 0);
    this.dirty = { x0: 0, y0: 0, x1: BOARD_W, y1: BOARD_H };
  }

  private touch(b: Box) {
    this.dirty = this.dirty ? { x0: Math.min(this.dirty.x0, b.x0), y0: Math.min(this.dirty.y0, b.y0), x1: Math.max(this.dirty.x1, b.x1), y1: Math.max(this.dirty.y1, b.y1) } : { ...b };
  }

  setGain(value: number) {
    this.material.uniforms.uGain.value = value;
  }

  /** Paints the state at `speech` (0..1) and sends to the GPU only what changed. */
  update(speech: number, time: number, gl?: THREE.WebGLRenderer) {
    const u = this.material.uniforms;
    u.uTime.value = time;
    const plate = this.plate ? this.plates.get(this.plate.src) : null;
    u.tPlate.value = plate?.texture ?? this.none;
    const shown = this.plate?.op ? opProgress(this.plate.op, speech) : this.plate ? 1 : 0;
    u.uPlate.value = shown;
    u.uDim.value = this.plate?.op ? 1 : DIM;
    const began = performance.now();
    const sent = this.uploaded;
    const moved = speech !== this.lastSpeech;
    if (moved && (speech >= 1 || time - this.lastPaint >= 1 / INK_HZ || time < this.lastPaint)) {
      this.lastSpeech = speech;
      this.lastPaint = time;
      this.paint(speech);
    }
    if (this.plate?.op && shown > 0 && shown < 1) Object.assign(this.pen, { x: BOARD_W * Math.min(1, shown * 1.05), y: BOARD_H * (0.5 + 0.38 * Math.sin(shown * 46)), active: true });
    const pen = u.uPen.value as THREE.Vector4;
    pen.set(this.pen.x, this.pen.y, this.pen.active ? 1 : pen.z * 0.8, 0);
    if (gl) this.flush(gl);
    if (this.uploaded !== sent) this.prepMs = performance.now() - began;
  }

  private paint(speech: number) {
    this.pen.active = false;
    if (!this.scene) return;
    const active: Array<{ op: BoardOp; p: number }> = [];
    let area: Box | null = null;
    const grow = (b: Box) => (area = area ? { x0: Math.min(area.x0, b.x0), y0: Math.min(area.y0, b.y0), x1: Math.max(area.x1, b.x1), y1: Math.max(area.y1, b.y1) } : { ...b });
    const unsettled = this.scene.ops.filter((op) => op.t !== "image" && !this.settled.has(op));
    let blocked = false;
    for (const op of unsettled) {
      const p = opProgress(op, speech);
      if (p <= 0) continue;
      grow(opBox(op));
      // an operation is only finished for good when everything started before it is too: the order of the layers holds
      if (p >= 1 && !blocked) {
        this.doneCtx.setTransform(this.k, 0, 0, this.k, 0, 0);
        this.op(this.doneCtx, op, 1, 1);
        this.settled.add(op);
      } else {
        blocked = true;
        active.push({ op, p });
      }
    }
    if (!area) return;
    const b = area as Box;
    const x = Math.max(0, Math.floor(b.x0 * this.k));
    const y = Math.max(0, Math.floor(b.y0 * this.k));
    const w = Math.min(this.canvas.width, Math.ceil(b.x1 * this.k)) - x;
    const h = Math.min(this.canvas.height, Math.ceil(b.y1 * this.k)) - y;
    if (w <= 0 || h <= 0) return;
    const c = this.ctx;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.save();
    c.beginPath();
    c.rect(x, y, w, h);
    c.clip();
    c.clearRect(x, y, w, h);
    c.drawImage(this.done, x, y, w, h, x, y, w, h);
    c.setTransform(this.k, 0, 0, this.k, 0, 0);
    for (const { op, p } of active) this.op(c, op, p, 1);
    c.restore();
    this.touch(b);
  }

  private flush(gl: THREE.WebGLRenderer) {
    // one plate per frame, while nobody is looking at it yet
    const plate = this.fresh.shift();
    if (plate) gl.initTexture(plate);
    if (!this.dirty) return;
    const x = Math.max(0, Math.floor(this.dirty.x0 * this.k));
    const y = Math.max(0, Math.floor(this.dirty.y0 * this.k));
    const w = Math.min(this.canvas.width, Math.ceil(this.dirty.x1 * this.k)) - x;
    const h = Math.min(this.canvas.height, Math.ceil(this.dirty.y1 * this.k)) - y;
    this.dirty = null;
    if (w <= 0 || h <= 0) return;
    const data = this.ctx.getImageData(x, y, w, h);
    const patch = new THREE.DataTexture(data.data, w, h);
    gl.copyTextureToTexture(patch, this.ink, null, new THREE.Vector2(x, y));
    this.uploaded += (w * h * 4) / 1e6;
  }

  /** Plate and ink together in a 2D canvas, for the bench. */
  snapshot(): HTMLCanvasElement {
    const out = document.createElement("canvas");
    out.width = this.canvas.width;
    out.height = this.canvas.height;
    const c = out.getContext("2d") as CanvasRenderingContext2D;
    c.fillStyle = "#000";
    c.fillRect(0, 0, out.width, out.height);
    const plate = this.plate ? this.plates.get(this.plate.src) : null;
    c.globalAlpha = this.plate?.op ? 1 : DIM;
    if (plate?.texture) c.drawImage(plate.image, 0, 0, out.width, out.height);
    c.globalAlpha = 1;
    c.drawImage(this.canvas, 0, 0);
    return out;
  }

  private stroke(c: CanvasRenderingContext2D, pts: Array<[number, number]>, p: number, closed: boolean, width: number, seed: number) {
    const all = closed ? [...pts, pts[0]] : pts;
    let total = 0;
    for (let i = 1; i < all.length; i += 1) total += Math.hypot(all[i][0] - all[i - 1][0], all[i][1] - all[i - 1][1]);
    let left = total * p;
    // two passes, the second a hair off: a line made by a hand, not by a plotter
    for (let pass = 0; pass < 2; pass += 1) {
      left = total * p;
      c.beginPath();
      c.lineWidth = pass ? width * 0.4 : width;
      const alpha = c.globalAlpha;
      if (pass) c.globalAlpha = alpha * 0.5;
      const o = pass ? 1.7 : 0;
      c.moveTo(all[0][0] + (hash(seed) - 0.5) * o, all[0][1] + (hash(seed + 1) - 0.5) * o);
      for (let i = 1; i < all.length && left > 0; i += 1) {
        const [ax, ay] = all[i - 1];
        const [bx, by] = all[i];
        const len = Math.hypot(bx - ax, by - ay) || 1;
        const f = Math.min(1, left / len);
        const n = Math.max(1, Math.ceil((len * f) / 46));
        for (let s = 1; s <= n; s += 1) {
          const t = (s / n) * f;
          const w = s === n && f === 1 ? 0.5 : 1.1;
          c.lineTo(ax + (bx - ax) * t + (hash(seed + i * 9 + s) - 0.5) * w + o * 0.4, ay + (by - ay) * t + (hash(seed + i * 17 + s * 3) - 0.5) * w - o * 0.3);
        }
        if (p < 1) {
          this.pen.x = ax + (bx - ax) * f;
          this.pen.y = ay + (by - ay) * f;
          this.pen.active = true;
        }
        left -= len;
      }
      c.stroke();
      c.globalAlpha = alpha;
    }
  }

  private op(c: CanvasRenderingContext2D, op: BoardOp, p: number, dimming: number) {
    const color = COLOR[op.color ?? "cyan"];
    c.save();
    c.globalAlpha = dimming;
    c.strokeStyle = color;
    c.fillStyle = color;
    c.lineCap = "round";
    c.lineJoin = "round";
    const font = (size: number, weight = 600) => (c.font = `${weight} ${size}px Nemesis, "Arial Narrow", sans-serif`);
    switch (op.t) {
      case "path":
        if (op.dash) c.setLineDash([13, 9]);
        this.stroke(c, op.pts, p, Boolean(op.closed), op.width ?? 3.2, op.pts[0][0] + op.pts[0][1]);
        break;
      case "rect":
        if (op.fill) {
          c.globalAlpha = dimming * p;
          c.fillStyle = "#04090c";
          c.fillRect(op.x, op.y, op.w, op.h);
          c.globalAlpha = dimming;
        }
        this.stroke(c, [[op.x, op.y], [op.x + op.w, op.y], [op.x + op.w, op.y + op.h], [op.x, op.y + op.h]], p, true, op.width ?? 3, op.x + op.y);
        break;
      case "ellipse": {
        const pts: Array<[number, number]> = [];
        for (let i = 0; i <= 36; i += 1) {
          const a = -Math.PI / 2 + (i / 36) * Math.PI * 2;
          pts.push([op.cx + Math.cos(a) * op.rx, op.cy + Math.sin(a) * op.ry]);
        }
        if (op.fill) {
          c.globalAlpha = dimming * 0.25 * p;
          c.beginPath();
          c.ellipse(op.cx, op.cy, op.rx, op.ry, 0, 0, 7);
          c.fill();
          c.globalAlpha = dimming;
        }
        this.stroke(c, pts, p, false, op.width ?? 3, op.cx);
        break;
      }
      case "label": {
        const size = (op.size ?? 26) * 1.28;
        font(size, op.weight ?? 600);
        c.textAlign = op.anchor === "middle" ? "center" : op.anchor === "end" ? "right" : "left";
        const w = c.measureText(op.text).width;
        const x0 = op.anchor === "middle" ? op.x - w / 2 : op.anchor === "end" ? op.x - w : op.x;
        // a dark bed keeps every caption readable over the drawing
        c.fillStyle = "rgba(0,0,0,.72)";
        c.fillRect(x0 - 8, op.y - size * 0.84, (w + 16) * p, size * 1.08);
        c.fillStyle = color;
        c.beginPath();
        c.rect(x0 - 6, op.y - size * 1.2, (w + 12) * p, size * 1.7);
        c.clip();
        c.fillText(op.text, op.x, op.y);
        if (p < 1) Object.assign(this.pen, { x: x0 + w * p, y: op.y - size * 0.3, active: true });
        break;
      }
      case "arrow": {
        this.stroke(c, [op.from, op.to], p, false, 3.2, op.from[0]);
        if (p > 0.85) {
          const a = Math.atan2(op.to[1] - op.from[1], op.to[0] - op.from[0]);
          c.beginPath();
          for (const d of [-0.5, 0.5]) {
            c.moveTo(op.to[0], op.to[1]);
            c.lineTo(op.to[0] - Math.cos(a + d) * 13, op.to[1] - Math.sin(a + d) * 13);
          }
          c.stroke();
        }
        break;
      }
      case "image":
        break; // the plate is a layer of its own
      case "bars": {
        const n = op.values.length;
        const gap = 18;
        const bw = (op.w - gap * (n - 1)) / n;
        this.stroke(c, [[op.x, op.y], [op.x, op.y + op.h], [op.x + op.w, op.y + op.h]], Math.min(1, p * 3), false, 3, 5);
        op.values.forEach((v, i) => {
          const q = Math.max(0, Math.min(1, p * (n + 1) - i - 0.6));
          if (q <= 0) return;
          const h = op.h * v * (1 - (1 - q) ** 3);
          const x = op.x + 10 + i * (bw + gap) * 0.98;
          c.globalAlpha = dimming * 0.3;
          c.fillRect(x, op.y + op.h - h, bw, h);
          c.globalAlpha = dimming;
          c.lineWidth = 3;
          c.strokeRect(x, op.y + op.h - h, bw, h);
          if (q < 1) Object.assign(this.pen, { x: x + bw / 2, y: op.y + op.h - h, active: true });
        });
        break;
      }
      case "type": {
        const size = (op.size ?? 30) * 1.12;
        c.font = `400 ${size * 0.86}px NemesisMono, monospace`;
        let chars = Math.floor(op.lines.join("").length * p);
        op.lines.forEach((text, i) => {
          const part = text.slice(0, Math.max(0, chars));
          chars -= text.length;
          if (!part) return;
          c.fillStyle = "rgba(0,0,0,.78)";
          c.fillRect(op.x - 10, op.y + i * size * 1.5 - size * 1.0, c.measureText(part).width + 20, size * 1.42);
          c.fillStyle = color;
          c.fillText(part, op.x, op.y + i * size * 1.5);
          if (p < 1 && part.length < text.length) {
            const w = c.measureText(part).width;
            c.fillRect(op.x + w + 5, op.y + i * size * 1.5 - size * 0.7, size * 0.45, size * 0.85);
            Object.assign(this.pen, { x: op.x + w, y: op.y + i * size * 1.5, active: true });
          }
        });
        break;
      }
      case "stamp": {
        const size = (op.size ?? 44) * 1.2;
        const s = 1 + (1 - Math.min(1, p * 1.6)) ** 2 * 0.8;
        c.translate(op.x, op.y);
        c.rotate(op.angle ?? -0.05);
        c.scale(s, s);
        c.globalAlpha = dimming * Math.min(1, p * 2);
        font(size, 700);
        c.textAlign = "center";
        const w = c.measureText(op.text).width;
        c.fillStyle = "rgba(0,0,0,.8)";
        c.fillRect(-w / 2 - 18, -size * 0.86, w + 36, size * 1.2);
        c.fillStyle = color;
        c.lineWidth = 4;
        c.strokeRect(-w / 2 - 18, -size * 0.86, w + 36, size * 1.2);
        c.fillText(op.text, 0, 0);
        break;
      }
    }
    c.restore();
  }

  dispose() {
    for (const p of this.plates.values()) p.texture?.dispose();
    this.ink.dispose();
    this.none.dispose();
    this.material.dispose();
  }
}
