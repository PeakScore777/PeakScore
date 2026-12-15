/**
 * Íconos en pixel art, rellenos y con contorno (como los de un juego de
 * verdad), dibujados con rectángulos SVG: se ven nítidos a cualquier tamaño.
 */

type Art = { rows: string[]; colors: Record<string, string> };

const OUT = "#1a0d12";

const ART = {
  heart: {
    rows: [
      ".XX...XX.",
      "XRRX.XRRX",
      "XRWRXRRDX",
      "XRRRRRRDX",
      ".XRRRRDX.",
      "..XRRDX..",
      "...XDX...",
      "....X....",
    ],
    colors: { X: OUT, R: "#ef3a55", W: "#ffd6dc", D: "#a81f3a" },
  },
  heartHalf: {
    rows: [
      ".XX...XX.",
      "XRRX.XEEX",
      "XRWRXEEEX",
      "XRRRREEEX",
      ".XRRREEX.",
      "..XRREX..",
      "...XEX...",
      "....X....",
    ],
    colors: { X: OUT, R: "#ef3a55", W: "#ffd6dc", E: "#3b2531" },
  },
  heartEmpty: {
    rows: [
      ".XX...XX.",
      "XEEX.XEEX",
      "XEEEXEEEX",
      "XEEEEEEEX",
      ".XEEEEEX.",
      "..XEEEX..",
      "...XEX...",
      "....X....",
    ],
    colors: { X: OUT, E: "#3b2531" },
  },
  potion: {
    rows: [
      "...XXX...",
      "...XCX...",
      "..XXXXX..",
      "...XGX...",
      "..XWGGX..",
      ".XWRRRRX.",
      "XWRRRRRRX",
      "XRRRRRRDX",
      "XRRRRRRDX",
      ".XRRRRDX.",
      "..XXXXX..",
    ],
    colors: { X: OUT, C: "#b8803e", G: "#cfe8ff", W: "#ffd0ea", R: "#ff4fa3", D: "#b42a72" },
  },
  potionGreen: {
    rows: [
      "...XXX...",
      "...XCX...",
      "..XXXXX..",
      "...XGX...",
      "..XWGGX..",
      ".XWRRRRX.",
      "XWRRRRRRX",
      "XRRRRRRDX",
      "XRRRRRRDX",
      ".XRRRRDX.",
      "..XXXXX..",
    ],
    colors: { X: OUT, C: "#b8803e", G: "#cfe8ff", W: "#d4ffd0", R: "#3fd16a", D: "#1f8a3e" },
  },
  coin: {
    rows: [
      "..XXXXX..",
      ".XYYYYYX.",
      "XYWYYYYOX",
      "XYWYOOYOX",
      "XYWYOYYOX",
      "XYWYOOYOX",
      "XYYYYYYOX",
      ".XOOOOOX.",
      "..XXXXX..",
    ],
    colors: { X: "#4a2a04", Y: "#ffd34a", W: "#fff4b0", O: "#d48a12" },
  },
  peakcoin: {
    rows: [
      "..XXXXX..",
      ".XYYYYYX.",
      "XYWPPPYOX",
      "XYWPYYPOX",
      "XYWPPPYOX",
      "XYWPYYYOX",
      "XYYPYYYOX",
      ".XOOOOOX.",
      "..XXXXX..",
    ],
    colors: { X: "#2a1206", Y: "#ffe27a", W: "#fffbe0", O: "#c88a12", P: "#7a3ad8" },
  },
  feather: {
    rows: [
      "......XXX",
      ".....XWLX",
      "....XWLLX",
      "...XWLLX.",
      "..XWLLX..",
      ".XWLLX...",
      ".XLLX....",
      "X.XX.....",
      "XX.......",
    ],
    colors: { X: "#2a1e5a", W: "#f4efff", L: "#b39cff" },
  },
  star: {
    rows: [
      "....X....",
      "...XYX...",
      "XXXXYXXXX",
      "XWYYYYYOX",
      ".XWYYYOX.",
      "..XYYYX..",
      ".XYYXYOX.",
      ".XYX.XOX.",
      ".XX...XX.",
    ],
    colors: { X: "#4a2a04", Y: "#ffd34a", W: "#fff4b0", O: "#d48a12" },
  },
  bolt: {
    rows: [
      "....XXX",
      "...XYYX",
      "..XYYX.",
      ".XYYXXX",
      "XYYYYYX",
      "XXXYYX.",
      "..XYX..",
      ".XYX...",
      ".XX....",
    ],
    colors: { X: "#3a2a00", Y: "#ffe04a" },
  },
  gem: {
    rows: [
      "..XXXXX..",
      ".XWBBBBX.",
      "XWWBBBBDX",
      ".XWBBBDX.",
      "..XBBDX..",
      "...XDX...",
      "....X....",
    ],
    colors: { X: "#0a1a3a", W: "#d8f2ff", B: "#3aa8ff", D: "#1a5ab8" },
  },
  crown: {
    rows: [
      "X...X...X",
      "XX.XYX.XX",
      "XYXYYYXYX",
      "XYYYRYYYX",
      "XYYYYYYYX",
      "XWWWWWWWX",
      "XXXXXXXXX",
    ],
    colors: { X: "#4a2a04", Y: "#ffd34a", W: "#d48a12", R: "#ef3a55" },
  },
  skull: {
    rows: [
      ".XXXXXX.",
      "XWWWWWWX",
      "XWXXWXXX",
      "XWXXWXXX",
      "XWWWXWWX",
      ".XWWWWX.",
      ".XWXWXX.",
      "..XXXX..",
    ],
    colors: { X: OUT, W: "#efe6d6" },
  },
  amulet: {
    rows: [
      "X.......X",
      ".X.....X.",
      "..X...X..",
      "...XXX...",
      "..XGGGX..",
      ".XGWGGDX.",
      ".XGGGGDX.",
      "..XGGDX..",
      "...XXX...",
    ],
    colors: { X: "#0c2a1e", G: "#3fd19b", W: "#d6fff0", D: "#1a8a5e" },
  },
  map: {
    rows: [
      "XXXXXXXXXX",
      "XPPPPPPPPX",
      "XPGGPPBPPX",
      "XPGPPPBBPX",
      "XPPPRPPBPX",
      "XPPRRRPPPX",
      "XPPPRPPGPX",
      "XPPPPPPPPX",
      "XXXXXXXXXX",
    ],
    colors: { X: "#3a2410", P: "#f1dca8", G: "#5aa845", B: "#3a9cc6", R: "#ef3a55" },
  },
  pause: {
    rows: [
      "XXX.XXX",
      "XWX.XWX",
      "XWX.XWX",
      "XWX.XWX",
      "XWX.XWX",
      "XXX.XXX",
    ],
    colors: { X: OUT, W: "#f1e8d2" },
  },
} satisfies Record<string, Art>;

export type IconName = keyof typeof ART;

export function PixelIcon({ name, size = 18, className, title }: { name: IconName; size?: number; className?: string; title?: string }) {
  const art: Art = ART[name];
  const h = art.rows.length;
  const w = Math.max(...art.rows.map((r) => r.length));
  const rects: React.ReactNode[] = [];
  art.rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      if (ch === "." || !art.colors[ch]) { x++; continue; }
      let run = 1;
      while (x + run < row.length && row[x + run] === ch) run++;
      rects.push(<rect key={`${x}-${y}`} x={x} y={y} width={run} height={1} fill={art.colors[ch]} />);
      x += run;
    }
  });
  const scale = size / h;
  return (
    <svg
      className={className}
      width={Math.round(w * scale)}
      height={size}
      viewBox={`0 0 ${w} ${h}`}
      shapeRendering="crispEdges"
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      style={{ imageRendering: "pixelated", flex: "none" }}
    >
      {rects}
    </svg>
  );
}

/** Fila de corazones: cada corazón son 20 de vida. */
export function Hearts({ hp, max, size = 18 }: { hp: number; max: number; size?: number }) {
  const count = Math.min(10, Math.ceil(max / 20));
  const per = max / count;
  return (
    <span style={{ display: "inline-flex", gap: 2, flexWrap: "wrap" }} aria-hidden="true">
      {Array.from({ length: count }, (_, i) => {
        const fill = (hp - i * per) / per;
        const name: IconName = fill >= 0.75 ? "heart" : fill >= 0.25 ? "heartHalf" : "heartEmpty";
        return <PixelIcon key={i} name={name} size={size} />;
      })}
    </span>
  );
}
