import * as THREE from "three";
import { BOARD_H, BOARD_W, opProgress, type BoardColor, type BoardOp, type BoardScene } from "../board-script";

/**
 * The wall board. The drawing lives INSIDE the scene: a canvas that is the
 * emissive texture of the glass, so it takes perspective, bloom and distance
 * like everything else in the room. Strokes advance with the voice.
 */
const COLOR: Record<BoardColor, string> = { cyan: "#5fdcf5", amber: "#ffab45", red: "#ff5143", white: "#eef7f9", dim: "#3f7e90" };

const hash = (n: number) => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};

export class BoardRenderer {
  readonly canvas: HTMLCanvasElement;
  readonly texture: THREE.CanvasTexture;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly base: HTMLCanvasElement;
  private readonly baseCtx: CanvasRenderingContext2D;
  private readonly k: number;
  private images = new Map<string, HTMLImageElement | null>();
  private scene: BoardScene | null = null;
  private progress = 0;
  private lastKey = "";
  private under: BoardScene[] = [];
  /** Where the pen is, in board units: Nemesis points here and the glass sparks here. */
  readonly pen = { x: BOARD_W / 2, y: BOARD_H / 2, active: false };

  constructor(width: number) {
    this.k = width / BOARD_W;
    this.canvas = document.createElement("canvas");
    this.canvas.width = width;
    this.canvas.height = Math.round(BOARD_H * this.k);
    this.base = document.createElement("canvas");
    this.base.width = this.canvas.width;
    this.base.height = this.canvas.height;
    const ctx = this.canvas.getContext("2d");
    const baseCtx = this.base.getContext("2d");
    if (!ctx || !baseCtx) throw new Error("canvas 2d no disponible");
    this.ctx = ctx;
    this.baseCtx = baseCtx;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 8;
    this.texture.generateMipmaps = true;
    this.texture.minFilter = THREE.LinearMipmapLinearFilter;
    this.blank();
  }

  /** The board starts off and completely empty. */
  blank() {
    this.scene = null;
    this.under = [];
    this.baseCtx.clearRect(0, 0, this.base.width, this.base.height);
    this.ctx.fillStyle = "#000";
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    this.pen.active = false;
    this.lastKey = "";
    this.texture.needsUpdate = true;
  }

  preload(scenes: BoardScene[]) {
    for (const s of scenes) for (const op of s.ops) if (op.t === "image" && !this.images.has(op.src)) {
      this.images.set(op.src, null);
      const img = new Image();
      img.onload = () => {
        this.images.set(op.src, img);
        this.repaintBase();
        this.lastKey = "";
      };
      img.onerror = () => console.warn(`[nemesis] ilustración no disponible: ${op.src}`);
      img.src = op.src;
    }
  }

  /** `under`: what was already on the wall when this scene starts. */
  setScene(scene: BoardScene | null, under: BoardScene[]) {
    this.under = under;
    this.scene = scene;
    this.progress = 0;
    this.lastKey = "";
    this.preload([...under, ...(scene ? [scene] : [])]);
    this.repaintBase();
  }

  private repaintBase() {
    const c = this.baseCtx;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, this.base.width, this.base.height);
    c.setTransform(this.k, 0, 0, this.k, 0, 0);
    for (const s of this.under) for (const op of s.ops) this.op(c, op, 1, 0.62);
  }

  /** Paints the state at `speech` (0..1). Cheap when nothing moved. */
  update(speech: number, time: number) {
    if (!this.scene && !this.under.length) return;
    this.progress = speech;
    const key = `${this.scene?.id ?? ""}|${Math.round(speech * 400)}`;
    if (key === this.lastKey) return;
    this.lastKey = key;
    const c = this.ctx;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = "#000";
    c.fillRect(0, 0, this.canvas.width, this.canvas.height);
    c.drawImage(this.base, 0, 0);
    c.setTransform(this.k, 0, 0, this.k, 0, 0);
    this.pen.active = false;
    if (this.scene) for (const op of this.scene.ops) {
      const p = opProgress(op, this.progress);
      if (p > 0) this.op(c, op, p, 1);
    }
    if (this.pen.active) {
      const g = c.createRadialGradient(this.pen.x, this.pen.y, 0, this.pen.x, this.pen.y, 26);
      g.addColorStop(0, "rgba(255,255,255,1)");
      g.addColorStop(0.25, "rgba(150,235,255,.55)");
      g.addColorStop(1, "rgba(80,200,240,0)");
      c.fillStyle = g;
      c.fillRect(this.pen.x - 26, this.pen.y - 26, 52, 52);
    }
    void time;
    this.texture.needsUpdate = true;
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
      case "image": {
        const img = this.images.get(op.src);
        if (!img) break;
        // revealed the way it would be sketched: diagonal bands of hatching that grow until they touch
        c.globalAlpha = dimming * (op.opacity ?? 1);
        c.beginPath();
        const band = 34;
        const slant = op.h * 0.55;
        const count = Math.ceil((op.w + slant) / band);
        for (let i = 0; i < count; i += 1) {
          const local = Math.max(0, Math.min(1, p * 1.9 - (i / count) * 0.9));
          if (local <= 0) continue;
          const x = op.x - slant + i * band;
          const grow = band * Math.min(1, local * 1.02) + 0.8;
          const len = op.h * Math.min(1, local * 1.8);
          c.moveTo(x + slant, op.y);
          c.lineTo(x + slant + grow, op.y);
          c.lineTo(x + slant + grow - (slant * len) / op.h, op.y + len);
          c.lineTo(x + slant - (slant * len) / op.h, op.y + len);
          c.closePath();
        }
        c.clip();
        c.drawImage(img, op.x, op.y, op.w, op.h);
        if (p < 1) Object.assign(this.pen, { x: op.x + op.w * Math.min(1, p * 1.05), y: op.y + op.h * (0.5 + 0.38 * Math.sin(p * 46)), active: true });
        break;
      }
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
    this.texture.dispose();
  }
}
