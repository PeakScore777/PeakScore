/**
 * Dibujos de la ropa. Coordenadas locales de la llama: (0, 0) es el centro de
 * la base, Y negativa hacia arriba. Los ojos están en (±47, -124).
 */

import type { GarmentSlot } from "./streak-catalog";

export interface WearState {
  time: number;
  /** Inercia lateral, para que lo que cuelga se balancee. */
  sway: number;
  /** Velocidad vertical, para capa, cordones y jetpack. */
  rise: number;
}

type Ctx = CanvasRenderingContext2D;
type Draw = (ctx: Ctx, s: WearState) => void;

function shape(ctx: Ctx, d: string, fill: string | CanvasGradient, line?: string, width = 5) {
  const path = new Path2D(d);
  ctx.fillStyle = fill;
  ctx.fill(path);
  if (!line) return;
  ctx.strokeStyle = line;
  ctx.lineWidth = width;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.stroke(path);
}

function line(ctx: Ctx, d: string, color: string, width: number) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.stroke(new Path2D(d));
}

function disc(ctx: Ctx, x: number, y: number, r: number, fill: string, stroke?: string, width = 5) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (!stroke) return;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.stroke();
}

function vertical(ctx: Ctx, y0: number, y1: number, a: string, b: string) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, a);
  g.addColorStop(1, b);
  return g;
}

function star(ctx: Ctx, x: number, y: number, r: number, fill: string) {
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const d = i % 2 ? r * 0.48 : r;
    ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

/** Repite un dibujo para el lado izquierdo (espejado) y el derecho. */
function pair(ctx: Ctx, x: number, draw: () => void) {
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side * x, 0);
    ctx.scale(side, 1);
    draw();
    ctx.restore();
  }
}

/* ---------------- Cabeza: origen en el centro del ala ---------------- */

const hats: Record<string, Draw> = {
  cap(ctx) {
    shape(ctx, "M-116 2 C-122 -76 -66 -110 0 -110 C66 -110 122 -76 116 2 Z", vertical(ctx, -110, 0, "#8f66ff", "#6236e8"), "#43209f");
    line(ctx, "M0 -108 C-34 -76 -40 -36 -38 0 M0 -108 C34 -76 40 -36 38 0", "rgba(67,32,159,.45)", 4);
    shape(ctx, "M-26 -58 L0 -92 L26 -58 L13 -58 L0 -74 L-13 -58 Z", "#fff");
    disc(ctx, 0, -112, 9, "#6236e8", "#43209f", 4);
    shape(ctx, "M-52 -8 C30 -34 156 -26 188 14 C130 28 20 26 -58 12 Z", vertical(ctx, -30, 24, "#5a2fe0", "#43209f"), "#33167f");
  },
  beanie(ctx, s) {
    shape(ctx, "M-118 4 C-126 -92 -60 -124 0 -124 C60 -124 126 -92 118 4 Z", vertical(ctx, -124, 0, "#ff6478", "#e2344e"), "#a81c36");
    line(ctx, "M-60 -16 C-64 -66 -40 -100 -18 -118 M0 -16 L0 -118 M60 -16 C64 -66 40 -100 18 -118", "rgba(168,28,54,.4)", 5);
    disc(ctx, s.sway * -0.1, -138, 29, "#fff4ea", "#d9bfae");
    ctx.beginPath();
    ctx.roundRect(-130, -22, 260, 46, 22);
    ctx.fillStyle = "#fff4ea";
    ctx.fill();
    ctx.strokeStyle = "#d9bfae";
    ctx.lineWidth = 5;
    ctx.stroke();
    line(ctx, "M-84 -8 V10 M-42 -8 V10 M0 -8 V10 M42 -8 V10 M84 -8 V10", "#e6d0c1", 6);
  },
  grad(ctx, s) {
    shape(ctx, "M-94 -4 L-94 -64 L94 -64 L94 -4 Q0 26 -94 -4 Z", "#232c5c", "#131939");
    shape(ctx, "M0 -132 L172 -82 L0 -32 L-172 -82 Z", vertical(ctx, -132, -32, "#4b5cae", "#303c80"), "#131939");
    line(ctx, "M0 -82 L-112 -62", "#ffc531", 7);
    ctx.save();
    ctx.translate(-112, -62);
    ctx.rotate(Math.sin(s.time * 3) * 0.08 - s.sway * 0.006);
    line(ctx, "M0 0 V38", "#ffc531", 7);
    shape(ctx, "M-12 38 H12 L16 78 H-16 Z", "#ffd65c", "#d99400", 4);
    ctx.restore();
    disc(ctx, 0, -82, 8, "#ffc531");
  },
  vueltiao(ctx) {
    ctx.beginPath();
    ctx.ellipse(0, 0, 184, 36, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#f7e8c6";
    ctx.fill();
    ctx.strokeStyle = "#2b211a";
    ctx.lineWidth = 5;
    ctx.stroke();
    for (const k of [0.9, 0.76]) {
      ctx.beginPath();
      ctx.ellipse(0, 0, 184 * k, 36 * k, 0, 0, Math.PI * 2);
      ctx.lineWidth = 6;
      ctx.stroke();
    }
    const crown = "M-88 0 C-96 -82 -62 -116 -22 -106 C-8 -100 8 -100 22 -106 C62 -116 96 -82 88 0 Q0 24 -88 0 Z";
    shape(ctx, crown, "#fbf0d5", "#2b211a");
    ctx.save();
    ctx.clip(new Path2D(crown));
    line(ctx, "M-100 -14 Q0 12 100 -14 M-100 -52 Q0 -28 100 -52 M-100 -90 Q0 -72 100 -90", "#2b211a", 8);
    let zig = "M-100 -26";
    for (let i = 0; i <= 12; i += 1) zig += ` L${-96 + i * 16} ${(i % 2 ? -42 : -24) + 14 * (1 - ((i - 6) / 6) ** 2)}`;
    line(ctx, zig, "#2b211a", 5);
    ctx.restore();
  },
  crown(ctx, s) {
    shape(ctx, "M-100 6 L-122 -84 L-62 -44 L0 -116 L62 -44 L122 -84 L100 6 Q0 30 -100 6 Z", vertical(ctx, -116, 16, "#ffe989", "#ffb81f"), "#c47a00");
    line(ctx, "M-98 -14 Q0 8 98 -14", "#fff3b8", 6);
    disc(ctx, -122, -88, 11, "#ff5470", "#c47a00", 4);
    disc(ctx, 0, -120, 13, "#46c2ff", "#c47a00", 4);
    disc(ctx, 122, -88, 11, "#ff5470", "#c47a00", 4);
    disc(ctx, 0, -20, 13, "#ff5470", "#c47a00", 4);
    disc(ctx, -52, -22, 9, "#46c2ff", "#c47a00", 4);
    disc(ctx, 52, -22, 9, "#46c2ff", "#c47a00", 4);
    const glint = Math.max(0, Math.sin(s.time * 2.2));
    star(ctx, 74, -40, 14 * glint, "#fff");
  },
};

/* ---------------- Cara: origen entre los ojos ---------------- */

const HEART = "M0 34 C-52 2 -46 -36 -20 -36 C-8 -36 0 -28 0 -18 C0 -28 8 -36 20 -36 C46 -36 52 2 0 34 Z";

const faces: Record<string, Draw> = {
  round(ctx) {
    line(ctx, "M-9 -4 Q0 -12 9 -4 M-85 -4 L-122 -14 M85 -4 L122 -14", "#2b3050", 8);
    pair(ctx, 47, () => {
      disc(ctx, 0, 0, 38, "rgba(255,255,255,.22)", "#2b3050", 8);
      line(ctx, "M-20 -12 Q-14 -24 -2 -25", "rgba(255,255,255,.95)", 6);
    });
  },
  shades(ctx) {
    line(ctx, "M-80 -14 L-124 -20 M80 -14 L124 -20", "#15172a", 9);
    shape(ctx, "M-92 -26 H92 L88 -12 C86 26 66 34 48 34 C24 34 12 18 8 -6 H-8 C-12 18 -24 34 -48 34 C-66 34 -86 26 -88 -12 Z", vertical(ctx, -26, 34, "#2c3050", "#10121f"), "#0b0c16");
    line(ctx, "M-72 -10 L-54 14 M-56 -12 L-44 4 M30 -10 L46 12 M46 -12 L56 2", "rgba(255,255,255,.55)", 6);
  },
  hearts(ctx) {
    line(ctx, "M-10 -8 Q0 -15 10 -8 M-88 -14 L-122 -20 M88 -14 L122 -20", "#c21e56", 8);
    pair(ctx, 49, () => {
      ctx.save();
      ctx.scale(1.12, 1.06);
      shape(ctx, HEART, "rgba(255,92,140,.88)", "#c21e56", 7);
      line(ctx, "M-26 -14 Q-25 -24 -16 -25", "rgba(255,255,255,.9)", 6);
      ctx.restore();
    });
  },
  visor(ctx, s) {
    const g = ctx.createLinearGradient(-112, 0, 112, 0);
    g.addColorStop(0, "#19d3ff");
    g.addColorStop(0.55, "#6c5cff");
    g.addColorStop(1, "#ff4fc3");
    const glass = new Path2D();
    glass.roundRect(-114, -36, 228, 68, 32);
    ctx.fillStyle = g;
    ctx.fill(glass);
    ctx.save();
    ctx.clip(glass);
    const x = ((s.time * 130) % 420) - 210;
    line(ctx, `M${x} 50 L${x + 46} -50`, "rgba(255,255,255,.5)", 16);
    // Ojos digitales
    line(ctx, "M-60 -2 L-47 -14 L-34 -2 M34 -2 L47 -14 L60 -2", "#fff", 9);
    ctx.restore();
    ctx.strokeStyle = "#1a1c33";
    ctx.lineWidth = 8;
    ctx.stroke(glass);
  },
};

/* ---------------- Ropa: se dibuja recortada a la silueta ---------------- */

const CLOTH = "M-280 -128 C-150 -118 -104 -50 0 -50 C104 -50 150 -118 280 -128 L280 60 L-280 60 Z";
const COLLAR = "M-280 -128 C-150 -118 -104 -50 0 -50 C104 -50 150 -118 280 -128";

const tops: Record<string, Draw> = {
  tee(ctx) {
    shape(ctx, CLOTH, vertical(ctx, -110, 0, "#4bb2ff", "#1c7fd6"));
    line(ctx, COLLAR, "#fff", 13);
    shape(ctx, "M-34 -8 L0 -40 L34 -8 L18 -8 L0 -24 L-18 -8 Z", "#fff");
  },
  hoodie(ctx, s) {
    shape(ctx, CLOTH, vertical(ctx, -110, 0, "#8d6bff", "#5b35dd"));
    line(ctx, COLLAR, "#4a26c4", 22);
    line(ctx, COLLAR, "#a78dff", 9);
    shape(ctx, "M-62 0 L-46 -26 H46 L62 0 Z", "rgba(58,26,160,.45)");
    const swing = s.sway * -0.06;
    line(ctx, `M-26 -50 L${-28 + swing} -20 M26 -50 L${28 + swing} -20`, "#fff", 6);
  },
  suit(ctx) {
    shape(ctx, CLOTH, vertical(ctx, -110, 0, "#39436b", "#1f2747"));
    shape(ctx, "M-62 -62 Q0 -40 62 -62 L0 14 Z", "#fff");
    shape(ctx, "M-11 -47 H11 L7 -32 L17 0 L0 16 L-17 0 L-7 -32 Z", "#ff4d5e", "#b51f33", 3);
    shape(ctx, "M-122 -96 L-58 -62 L-6 14 L-54 -6 L-72 -28 L-96 -30 Z M122 -96 L58 -62 L6 14 L54 -6 L72 -28 L96 -30 Z", "#4c5888", "#161c36", 4);
  },
  hero(ctx) {
    shape(ctx, CLOTH, vertical(ctx, -110, 0, "#19cfb4", "#08917f"));
    line(ctx, COLLAR, "#ffd23c", 15);
    shape(ctx, "M-200 -4 H200 V40 H-200 Z", "#ffd23c");
    disc(ctx, 0, -22, 27, "#ffd23c", "#b97a00", 4);
    star(ctx, 0, -21, 19, "#fff");
  },
};

/* ---------------- Cuello: origen en el escote ---------------- */

const necks: Record<string, Draw> = {
  scarf(ctx, s) {
    ctx.save();
    ctx.translate(88, 10);
    ctx.rotate(-0.12 - s.sway * 0.004 + Math.sin(s.time * 2.6) * 0.05);
    shape(ctx, "M-22 0 H24 L30 66 H-24 Z", "#e2344e", "#9c1530");
    line(ctx, "M-22 24 H26 M-22 46 H28", "#fff", 8);
    ctx.restore();
    const band = "M-173 -46 C-104 16 104 16 173 -46 L158 -8 C96 46 -96 46 -158 -8 Z";
    shape(ctx, band, vertical(ctx, -50, 50, "#ff5d72", "#df2f4a"), "#9c1530");
    ctx.save();
    ctx.clip(new Path2D(band));
    line(ctx, "M-138 -40 L-124 24 M-88 -24 L-78 44 M-32 -12 L-29 56 M32 -12 L29 56 M88 -24 L78 44 M138 -40 L124 24", "rgba(255,255,255,.9)", 11);
    ctx.restore();
  },
  bow(ctx) {
    pair(ctx, 0, () => shape(ctx, "M6 0 C24 -34 56 -34 62 -26 C70 -8 70 18 62 34 C54 40 24 34 6 8 Z", vertical(ctx, -30, 36, "#ff5f8f", "#d9235f"), "#8f0f3c"));
    ctx.beginPath();
    ctx.roundRect(-14, -14, 28, 34, 10);
    ctx.fillStyle = "#ff86ab";
    ctx.fill();
    ctx.strokeStyle = "#8f0f3c";
    ctx.lineWidth = 5;
    ctx.stroke();
  },
  medal(ctx, s) {
    line(ctx, "M-112 -46 Q-60 0 0 14 Q60 0 112 -46", "#2f7bea", 17);
    line(ctx, "M-112 -46 Q-60 0 0 14 Q60 0 112 -46", "#fff", 5);
    ctx.save();
    ctx.translate(0, 12);
    ctx.rotate(-s.sway * 0.005);
    disc(ctx, 0, 20, 31, "#ffcb36", "#b97a00");
    disc(ctx, 0, 20, 22, "#ffdf7a");
    star(ctx, 0, 21, 17, "#e79a00");
    ctx.restore();
  },
};

/* ---------------- Espalda: se dibuja detrás del cuerpo ---------------- */

const backs: Record<string, Draw> = {
  bag(ctx) {
    ctx.save();
    ctx.translate(142, -128);
    ctx.rotate(0.12);
    ctx.beginPath();
    ctx.roundRect(-70, -84, 156, 178, 44);
    ctx.fillStyle = vertical(ctx, -84, 94, "#26c6a6", "#0f8c78");
    ctx.fill();
    ctx.strokeStyle = "#08584c";
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(34, 4, 58, 72, 18);
    ctx.fillStyle = "#ffc531";
    ctx.fill();
    ctx.stroke();
    line(ctx, "M20 -84 Q34 -118 52 -82", "#08584c", 10);
    ctx.restore();
  },
  cape(ctx, s) {
    const w = Math.sin(s.time * 3.4) * 12;
    const drag = Math.max(-90, Math.min(90, s.sway * 0.9));
    const lift = Math.max(-70, Math.min(30, s.rise * -0.05));
    const d = `M-120 -236 C-190 -190 ${-226 + drag} -80 ${-252 + drag + w} ${4 - lift * 0.3}
      Q${-190 + drag} ${-22 + w} ${-126 + drag} ${4 - lift * 0.3} T${drag} ${2 - lift * 0.3} T${126 + drag} ${4 - lift * 0.3}
      Q${190 + drag} ${26 - w} ${252 + drag - w} ${2 - lift * 0.3} C${226 + drag} -80 190 -190 120 -236 Z`;
    shape(ctx, d, vertical(ctx, -236, 10, "#ff4c62", "#b3122f"), "#7a0a20", 6);
  },
  jetpack(ctx, s) {
    const thrust = 0.55 + Math.max(0, Math.min(1.4, s.rise / 500));
    pair(ctx, 188, () => {
      const f = thrust * (46 + Math.sin(s.time * 40) * 8);
      shape(ctx, `M-22 -34 Q-26 ${-10 + f * 0.4} 0 ${f - 14} Q26 ${-10 + f * 0.4} 22 -34 Z`, "#46c2ff");
      shape(ctx, `M-11 -34 Q-12 ${-20 + f * 0.3} 0 ${f * 0.6 - 18} Q12 ${-20 + f * 0.3} 11 -34 Z`, "#e8fbff");
      ctx.beginPath();
      ctx.roundRect(-36, -198, 72, 152, 34);
      const g = ctx.createLinearGradient(-36, 0, 36, 0);
      g.addColorStop(0, "#c9d3e4");
      g.addColorStop(0.5, "#f7faff");
      g.addColorStop(1, "#8d9ab4");
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = "#465069";
      ctx.lineWidth = 6;
      ctx.stroke();
      shape(ctx, "M-36 -150 H36 V-128 H-36 Z", "#ff5470");
      shape(ctx, "M-22 -48 H22 L28 -30 H-28 Z", "#465069");
    });
  },
};

/* ---------------- Pies: origen en el suelo ---------------- */

function shoes(draw: (ctx: Ctx) => void): Draw {
  return (ctx, s) => {
    const air = Math.max(-0.35, Math.min(0.35, s.rise / 2600));
    pair(ctx, 66, () => {
      ctx.rotate(air);
      ctx.scale(0.8, 0.8);
      draw(ctx);
    });
  };
}

const feet: Record<string, Draw> = {
  sneakers: shoes((ctx) => {
    shape(ctx, "M-40 2 V-34 C-28 -44 0 -44 8 -32 C24 -24 54 -22 56 2 Z", vertical(ctx, -40, 0, "#ff6b6b", "#e23a4d"), "#8c1a2c");
    shape(ctx, "M-44 0 H60 V10 Q58 16 50 16 H-36 Q-44 16 -44 8 Z", "#fff", "#8c1a2c", 4);
    line(ctx, "M4 -26 L18 -14 M-8 -28 L6 -12", "#fff", 6);
  }),
  boots: shoes((ctx) => {
    shape(ctx, "M-42 4 V-56 H16 V-32 C34 -28 56 -22 58 4 Z", vertical(ctx, -56, 0, "#c98544", "#8f5524"), "#55300f");
    shape(ctx, "M-46 -62 H20 V-44 H-46 Z", "#f1d9b4", "#55300f", 4);
    shape(ctx, "M-46 2 H62 V15 H-46 Z", "#55300f");
  }),
  skates: shoes((ctx) => {
    disc(ctx, -24, 12, 13, "#ffc531", "#8a5a00", 4);
    disc(ctx, 34, 12, 13, "#ffc531", "#8a5a00", 4);
    shape(ctx, "M-42 -4 V-54 H14 V-34 C32 -30 54 -26 56 -4 Z", vertical(ctx, -54, 0, "#ffffff", "#dbe7ff"), "#4457a8");
    shape(ctx, "M-46 -8 H60 V2 H-46 Z", "#6c5cff", "#4457a8", 4);
    line(ctx, "M-6 -42 H12 M-2 -28 H18", "#ff5ca8", 6);
  }),
};

export const GARMENTS: Record<GarmentSlot, Record<string, Draw>> = {
  hat: hats,
  face: faces,
  top: tops,
  neck: necks,
  back: backs,
  feet,
};

/** Origen de cada zona en coordenadas de la llama. */
export const ANCHORS: Record<GarmentSlot, readonly [number, number]> = {
  hat: [-14, -214],
  face: [0, -124],
  top: [0, 0],
  neck: [0, -50],
  back: [0, 0],
  feet: [0, -6],
};
