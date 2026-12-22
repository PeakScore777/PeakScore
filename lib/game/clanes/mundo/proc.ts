/**
 * Sprites dibujados por código (palmas, cactus, columnas, tiendas…). Se dibujan
 * una vez a tamaño nativo (1 px = 0,14 m) con contorno oscuro, igual que el arte
 * de los paquetes, y luego se escalan como cualquier otro sprite.
 */

type Dibujo = (g: CanvasRenderingContext2D, w: number, h: number, v: number) => void;
const OUT = "#1f2a24";

function elipse(g: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, fill: string, line = OUT) {
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  g.fillStyle = fill;
  g.fill();
  g.lineWidth = 1.5;
  g.strokeStyle = line;
  g.stroke();
}
function poli(g: CanvasRenderingContext2D, pts: [number, number][], fill: string, line = OUT) {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fillStyle = fill;
  g.fill();
  g.lineWidth = 1.5;
  g.strokeStyle = line;
  g.lineJoin = "round";
  g.stroke();
}
function rect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill: string, line = OUT) {
  g.fillStyle = fill;
  g.fillRect(x, y, w, h);
  g.lineWidth = 1.5;
  g.strokeStyle = line;
  g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
}

export const PROC: Record<string, { w: number; h: number; draw: Dibujo }> = {
  "p:palma": {
    w: 96, h: 112,
    draw: (g, w, h, v) => {
      g.lineCap = "round";
      g.strokeStyle = OUT; g.lineWidth = 9;
      g.beginPath(); g.moveTo(46, h - 4); g.quadraticCurveTo(56, 70, 54 + v * 6, 40); g.stroke();
      g.strokeStyle = "#a8743c"; g.lineWidth = 6;
      g.beginPath(); g.moveTo(46, h - 4); g.quadraticCurveTo(56, 70, 54 + v * 6, 40); g.stroke();
      g.strokeStyle = "#7c5226"; g.lineWidth = 1.5;
      for (let i = 0; i < 9; i++) { const y = h - 12 - i * 8; g.beginPath(); g.moveTo(44 + i * 1.1, y); g.lineTo(51 + i * 1.1, y - 1); g.stroke(); }
      const cx = 54 + v * 6, cy = 40;
      const hojas: [number, number][] = [[-44, 6], [-36, -16], [-14, -28], [14, -28], [36, -16], [44, 6], [-26, 22], [26, 22]];
      for (const [dx, dy] of hojas) {
        g.beginPath(); g.moveTo(cx, cy);
        g.quadraticCurveTo(cx + dx * 0.5, cy + dy - 14, cx + dx, cy + dy + 8);
        g.quadraticCurveTo(cx + dx * 0.5, cy + dy - 2, cx, cy + 3);
        g.fillStyle = "#35a653"; g.fill(); g.lineWidth = 1.5; g.strokeStyle = OUT; g.stroke();
        g.beginPath(); g.moveTo(cx, cy + 1); g.quadraticCurveTo(cx + dx * 0.5, cy + dy - 8, cx + dx * 0.92, cy + dy + 5); g.strokeStyle = "#7fd37a"; g.lineWidth = 1; g.stroke();
      }
      elipse(g, cx - 3, cy + 5, 4, 4, "#6b4423"); elipse(g, cx + 4, cy + 6, 4, 4, "#6b4423");
    },
  },
  "p:acacia": {
    w: 120, h: 92,
    draw: (g, w, h) => {
      g.lineCap = "round";
      g.strokeStyle = OUT; g.lineWidth = 9;
      g.beginPath(); g.moveTo(60, h - 3); g.quadraticCurveTo(58, 56, 40, 40); g.moveTo(59, 62); g.quadraticCurveTo(66, 48, 84, 38); g.stroke();
      g.strokeStyle = "#8a6034"; g.lineWidth = 5.5;
      g.beginPath(); g.moveTo(60, h - 3); g.quadraticCurveTo(58, 56, 40, 40); g.moveTo(59, 62); g.quadraticCurveTo(66, 48, 84, 38); g.stroke();
      elipse(g, 60, 30, 56, 17, "#6f8f2c"); elipse(g, 44, 30, 32, 14, "#86a838", "#6f8f2c"); elipse(g, 78, 27, 30, 12, "#9bbd44", "#6f8f2c");
      g.strokeStyle = OUT; g.lineWidth = 1.5; g.beginPath(); g.ellipse(60, 30, 56, 17, 0, 0, Math.PI * 2); g.stroke();
    },
  },
  "p:cactus": {
    w: 44, h: 68,
    draw: (g, w, h, v) => {
      const verde = "#3f9a45";
      rect(g, 17, 10, 11, h - 14, verde);
      rect(g, 17 - (v > 0.5 ? 0 : 0), 10, 11, 4, "#56b45a");
      rect(g, 4, 30, 8, 5, verde); rect(g, 4, 18, 6, 17, verde);
      rect(g, 33, 38, 8, 5, verde); rect(g, 35, 24, 6, 19, verde);
      g.strokeStyle = "#2a6a31"; g.lineWidth = 1; for (const x of [20, 24]) { g.beginPath(); g.moveTo(x, 14); g.lineTo(x, h - 8); g.stroke(); }
      elipse(g, 22, 8, 3.5, 3.5, "#f08fb0");
    },
  },
  "p:frailejon": {
    w: 40, h: 62,
    draw: (g, w, h) => {
      rect(g, 15, 22, 10, h - 26, "#9c8450");
      g.strokeStyle = "#6e5c34"; g.lineWidth = 1; for (let y = 26; y < h - 6; y += 5) { g.beginPath(); g.moveTo(15, y); g.lineTo(25, y + 2); g.stroke(); }
      for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.beginPath(); g.moveTo(20, 20); g.lineTo(20 + Math.cos(a) * 17, 20 + Math.sin(a) * 9 - 3); g.lineWidth = 3.5; g.strokeStyle = i % 2 ? "#cfdcc0" : "#a9c0a0"; g.stroke(); }
      elipse(g, 20, 19, 5, 4, "#e6efd8", "#9fb59a");
    },
  },
  "p:muerto": {
    w: 72, h: 104,
    draw: (g, w, h, v) => {
      g.lineCap = "round";
      const ramas: [number, number, number, number, number][] = [[36, h - 4, 36 + v * 4, 44, 9], [36 + v * 4, 56, 12, 22, 5], [36 + v * 4, 48, 62, 18, 5], [36 + v * 4, 66, 58, 50, 4], [20, 36, 8, 30, 3], [50, 32, 66, 40, 3]];
      for (const [x1, y1, x2, y2, t] of ramas) { g.strokeStyle = OUT; g.lineWidth = t + 3; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }
      for (const [x1, y1, x2, y2, t] of ramas) { g.strokeStyle = "#6d6256"; g.lineWidth = t; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }
    },
  },
  "p:lapida": {
    w: 28, h: 34,
    draw: (g, w, h) => { g.beginPath(); g.moveTo(5, h - 3); g.lineTo(5, 14); g.quadraticCurveTo(14, 0, 23, 14); g.lineTo(23, h - 3); g.closePath(); g.fillStyle = "#a7acb0"; g.fill(); g.lineWidth = 1.5; g.strokeStyle = OUT; g.stroke(); g.fillStyle = "#6c7176"; g.fillRect(13, 12, 2, 10); g.fillRect(9, 15, 10, 2); },
  },
  "p:cruz": {
    w: 28, h: 40,
    draw: (g, w, h) => { rect(g, 12, 4, 5, h - 8, "#b2aa9c"); rect(g, 5, 12, 19, 5, "#b2aa9c"); g.fillStyle = "#7c7567aa"; g.fillRect(14, 18, 2, h - 24); },
  },
  "p:columna": {
    w: 30, h: 72,
    draw: (g, w, h) => { rect(g, 3, h - 10, 24, 8, "#cfc7ae"); rect(g, 7, 10, 16, h - 20, "#ddd5bc"); rect(g, 2, 3, 26, 9, "#cfc7ae"); g.fillStyle = "#b6ad92"; g.fillRect(11, 12, 3, h - 24); g.fillRect(17, 12, 3, h - 24); },
  },
  "p:columna_rota": {
    w: 30, h: 44,
    draw: (g, w, h) => { rect(g, 3, h - 10, 24, 8, "#cfc7ae"); poli(g, [[7, h - 10], [7, 18], [12, 14], [16, 20], [23, 12], [23, h - 10]], "#ddd5bc"); g.fillStyle = "#b6ad92"; g.fillRect(12, 22, 3, h - 34); rect(g, 22, h - 14, 8, 6, "#cfc7ae"); },
  },
  "p:muro": {
    w: 72, h: 48,
    draw: (g, w, h) => { poli(g, [[2, h - 3], [2, 24], [14, 18], [24, 22], [40, 12], [56, 20], [70, 16], [70, h - 3]], "#cdc4a8"); g.strokeStyle = "#a79e84"; g.lineWidth = 1; for (let y = 24; y < h - 3; y += 8) { g.beginPath(); g.moveTo(3, y); g.lineTo(69, y); g.stroke(); for (let x = 8 + ((y / 8) % 2) * 8; x < 70; x += 16) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 8); g.stroke(); } } },
  },
  "p:arco": {
    w: 120, h: 112,
    draw: (g, w, h) => { rect(g, 8, 20, 26, h - 24, "#d6cdb2"); rect(g, w - 34, 20, 26, h - 24, "#d6cdb2"); g.beginPath(); g.moveTo(8, 36); g.quadraticCurveTo(w / 2, -22, w - 8, 36); g.lineTo(w - 8, 22); g.quadraticCurveTo(w / 2, -36, 8, 22); g.closePath(); g.fillStyle = "#d6cdb2"; g.fill(); g.lineWidth = 1.5; g.strokeStyle = OUT; g.stroke(); rect(g, 2, h - 12, 38, 10, "#bfb596"); rect(g, w - 40, h - 12, 38, 10, "#bfb596"); g.fillStyle = "#6f8f4c"; g.fillRect(10, h - 22, 10, 5); g.fillRect(w - 28, 30, 12, 5); },
  },
  "p:piramide": {
    w: 200, h: 150,
    draw: (g, w, h) => {
      const niveles = 5;
      for (let i = 0; i < niveles; i++) {
        const inset = i * 17;
        const y = h - 8 - (i + 1) * 22;
        poli(g, [[6 + inset, y + 22], [w - 6 - inset, y + 22], [w - 6 - inset - 4, y], [10 + inset + 4, y]], i % 2 ? "#b9b196" : "#c9c1a5");
        g.fillStyle = "#8f876e66"; g.fillRect(6 + inset, y + 14, w - 12 - inset * 2, 8);
      }
      poli(g, [[w / 2 - 16, h - 8], [w / 2 + 16, h - 8], [w / 2 + 8, 12], [w / 2 - 8, 12]], "#d8d0b4");
      g.strokeStyle = "#8f876e"; g.lineWidth = 1; for (let y = 20; y < h - 10; y += 8) { g.beginPath(); g.moveTo(w / 2 - 15 + (y / h) * 7, y); g.lineTo(w / 2 + 15 - (y / h) * 7, y); g.stroke(); }
      rect(g, w / 2 - 12, 4, 24, 14, "#d8d0b4"); g.fillStyle = "#3b4a3c"; g.fillRect(w / 2 - 4, 8, 8, 10);
      g.fillStyle = "#5c9a4a"; for (const [x, y] of [[20, h - 40], [w - 40, h - 62], [30, h - 84], [w - 56, h - 100]]) g.fillRect(x, y, 14, 6);
    },
  },
  "p:torre": {
    w: 80, h: 150,
    draw: (g, w, h) => {
      rect(g, 18, 56, 44, h - 60, "#bdb9ad"); g.fillStyle = "#9a968a"; g.fillRect(48, 58, 12, h - 66);
      g.strokeStyle = "#8d897d"; g.lineWidth = 1; for (let y = 66; y < h - 6; y += 10) { g.beginPath(); g.moveTo(19, y); g.lineTo(61, y); g.stroke(); }
      poli(g, [[10, 58], [70, 58], [40, 6]], "#4d6f9a"); g.fillStyle = "#6f93c0"; g.fillRect(30, 20, 5, 34);
      rect(g, 33, 74, 14, 20, "#2d3b52"); g.fillStyle = "#f5d36b"; g.fillRect(36, 78, 8, 12);
      rect(g, 30, h - 30, 20, 26, "#6b4a2b");
      g.fillStyle = "#f5d36b"; g.beginPath(); g.arc(40, 6, 3, 0, 6.3); g.fill();
    },
  },
  "p:cueva": {
    w: 170, h: 112,
    draw: (g, w, h) => {
      poli(g, [[4, h - 4], [14, 50], [44, 18], [86, 6], [128, 20], [158, 52], [166, h - 4]], "#8b8f86");
      poli(g, [[40, h - 4], [46, 62], [84, 44], [124, 62], [130, h - 4]], "#2a2d32");
      g.fillStyle = "#a9ada3"; g.fillRect(30, 22, 30, 8); g.fillRect(100, 26, 26, 8);
      g.fillStyle = "#5e8a4a"; g.fillRect(10, 54, 18, 6); g.fillRect(138, 56, 16, 6);
      g.fillStyle = "#e9e5d6"; for (const [x, y] of [[62, h - 12], [80, h - 8], [100, h - 14]]) { g.beginPath(); g.ellipse(x, y, 5, 3, 0.3, 0, 6.3); g.fill(); }
    },
  },
  "p:bocamina": {
    w: 150, h: 112,
    draw: (g, w, h) => {
      poli(g, [[4, h - 4], [10, 40], [40, 14], [90, 8], [128, 24], [146, 56], [146, h - 4]], "#83857f");
      rect(g, 44, 46, 62, h - 50, "#241f1c");
      rect(g, 40, 40, 8, h - 40, "#8a5a2b"); rect(g, 102, 40, 8, h - 40, "#8a5a2b"); rect(g, 36, 34, 78, 9, "#9b6a35");
      g.strokeStyle = "#6a625a"; g.lineWidth = 2; g.beginPath(); g.moveTo(52, h - 6); g.lineTo(98, h - 6); g.moveTo(52, h - 12); g.lineTo(98, h - 12); g.stroke();
      g.fillStyle = "#2fd08a"; for (const [x, y] of [[20, 70], [128, 66], [66, 20], [110, 36]]) { poli(g, [[x, y], [x + 5, y - 7], [x + 10, y], [x + 5, y + 5]], "#2fd08a"); }
    },
  },
  "p:tienda": {
    w: 72, h: 62,
    draw: (g, w, h, v) => {
      const cols = ["#b3262e", "#d49a1a", "#2e6db3", "#3a8f6d", "#7d4cb3"];
      const c = cols[Math.floor(v * cols.length) % cols.length];
      poli(g, [[4, h - 3], [36, 6], [68, h - 3]], c);
      poli(g, [[36, 6], [68, h - 3], [44, h - 3]], "#00000030", "#00000000");
      poli(g, [[28, h - 3], [36, 28], [44, h - 3]], "#2a211c");
      g.strokeStyle = "#f4e9c8"; g.lineWidth = 2; g.beginPath(); g.moveTo(14, h - 14); g.lineTo(58, h - 14); g.stroke();
      g.strokeStyle = OUT; g.lineWidth = 2; g.beginPath(); g.moveTo(36, 6); g.lineTo(36, 0); g.stroke(); poli(g, [[36, 0], [46, 3], [36, 6]], "#e8c55a");
    },
  },
  "p:cofre": {
    w: 44, h: 36,
    draw: (g, w, h) => { rect(g, 4, 14, 36, 18, "#8a5a2b"); g.beginPath(); g.moveTo(4, 14); g.quadraticCurveTo(22, -6, 40, 14); g.closePath(); g.fillStyle = "#9b6a35"; g.fill(); g.lineWidth = 1.5; g.strokeStyle = OUT; g.stroke(); g.fillStyle = "#f2c94c"; g.fillRect(4, 18, 36, 4); g.fillRect(19, 14, 6, 10); g.fillStyle = "#fff3a3"; g.fillRect(8, 3, 4, 3); },
  },
  "p:bote": {
    w: 72, h: 34,
    draw: (g, w, h, v) => { poli(g, [[3, 12], [69, 12], [58, 29], [14, 29]], v > 0.5 ? "#a8743c" : "#3d6fa8"); g.fillStyle = "#f4e9c8"; g.fillRect(8, 12, 56, 3); g.fillStyle = "#6b4423"; g.fillRect(34, 2, 4, 12); },
  },
  "p:cascada": {
    w: 170, h: 190,
    draw: (g, w, h) => {
      poli(g, [[2, h - 6], [6, 60], [30, 30], [70, 18], [120, 24], [150, 46], [166, h - 6]], "#7e8a82");
      g.fillStyle = "#9aa69c"; g.fillRect(20, 40, 28, 8); g.fillRect(116, 38, 26, 8);
      for (const [x, ww] of [[58, 22], [86, 18], [108, 14]]) { const gr = g.createLinearGradient(0, 24, 0, h - 40); gr.addColorStop(0, "#e9f7ff"); gr.addColorStop(1, "#7ac8e8"); g.fillStyle = gr; g.fillRect(x, 22, ww, h - 62); g.fillStyle = "#ffffffaa"; g.fillRect(x + 3, 24, 3, h - 70); }
      elipse(g, 90, h - 34, 66, 20, "#5cc0dd"); elipse(g, 90, h - 36, 46, 12, "#bfeaf6", "#8fd4ea");
      g.fillStyle = "#ffffffcc"; for (const [x, y] of [[50, h - 40], [70, h - 32], [112, h - 38], [130, h - 34]]) { g.beginPath(); g.arc(x, y, 6, 0, 6.3); g.fill(); }
    },
  },
};

/** Dibuja un sprite por código a su tamaño nativo (3 variantes por nombre). */
export function dibujarProc(nombre: string, v: number): HTMLCanvasElement | null {
  const p = PROC[nombre];
  if (!p || typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = p.w;
  c.height = p.h;
  const g = c.getContext("2d")!;
  g.imageSmoothingEnabled = false;
  p.draw(g, p.w, p.h, v);
  return c;
}
