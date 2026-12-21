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
  goldbar: {
    rows: [
      "...XXXXX...",
      "..XWYYYOX..",
      ".XXXXXXXXX.",
      "XWYYYXWYYOX",
      "XYYYOXYYYOX",
      "XXXXXXXXXXX",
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
  // ------------------------------------------------ Materiales y equipo (cofres y crafteo)
  bone: {
    rows: ["XX.....", "XWX....", ".XWX...", "..XWX..", "...XWX.", "....XWX", ".....XX"],
    colors: { X: OUT, W: "#efe6cf" },
  },
  fang: {
    rows: ["XXXXXX.", "XWWWWWX", ".XWWWDX", "..XWWX.", "...XWX.", "....XX.", "....X.."],
    colors: { X: OUT, W: "#fbf5e4", D: "#c9bfa2" },
  },
  hide: {
    rows: [".X...X.", "XBXXXBX", "XBBBBBX", "XBLBBBX", "XBBBBBX", "XBXXXBX", ".X...X."],
    colors: { X: OUT, B: "#8a5a36", L: "#b9824f" },
  },
  ingot: {
    rows: [".......", "..XXXX.", ".XLLLX.", "XLLGGDX", "XGGGGDX", "XXXXXXX", "......."],
    colors: { X: OUT, L: "#d5dbe3", G: "#9aa4b1", D: "#626b78" },
  },
  essence: {
    rows: ["...X...", "..XPX..", ".XPPPX.", "XPWPPPX", "XPPPPDX", ".XPPDX.", "..XXX.."],
    colors: { X: OUT, P: "#7c5cff", W: "#d9ceff", D: "#4b35b5" },
  },
  obsidian: {
    rows: ["..XXX..", ".XOOOX.", "XOWOOOX", "XOOOODX", "XOOODDX", ".XODDX.", "..XXX.."],
    colors: { X: "#000", O: "#2b1b3d", W: "#8f6cc9", D: "#160d22" },
  },
  ember: {
    rows: ["...X...", "..XRX..", ".XRYRX.", "XRYWYRX", "XRYYYRX", ".XRRRX.", "..XXX.."],
    colors: { X: OUT, R: "#e5482b", Y: "#ffb02e", W: "#fff2b3" },
  },
  crystal: {
    rows: ["...X...", "..XCX..", ".XCWCX.", ".XCCDX.", ".XCCDX.", "..XDX..", "...X..."],
    colors: { X: OUT, C: "#58d6ff", W: "#e3f8ff", D: "#1f8ab8" },
  },
  abyss: {
    rows: [".XX.XX.", "XRRXRRX", "XRBRRRX", "XRRRRDX", ".XRRDX.", "..XDX..", "...X..."],
    colors: { X: "#000", R: "#7a0f2e", B: "#ff5a7a", D: "#3d0617" },
  },
  dust: {
    rows: ["X..X..X", ".......", "..XWX..", ".XWGWX.", "..XWX..", ".......", "X..X..X"],
    colors: { X: "#a9b7c9", W: "#eef4fb", G: "#c9d6e6" },
  },
  sword: {
    rows: ["......XX", ".....XWX", "....XWX.", "...XWX..", "X.XWX...", ".XGX....", ".BXX....", "B..X...."],
    colors: { X: OUT, W: "#dfe7f1", G: "#f2c14e", B: "#6b4226" },
  },
  axe: {
    rows: ["..XXX...", ".XWWWX..", "XWWXBX..", "XWX.XBX.", ".X...XBX", "......XB", ".......X", "........"],
    colors: { X: OUT, W: "#c9d2dc", B: "#6b4226" },
  },
  spear: {
    rows: [".......X", "......XW", ".....XWX", "....XBX.", "...XBX..", "..XBX...", ".XBX....", "XBX....."],
    colors: { X: OUT, W: "#f1f1f1", B: "#8a5a36" },
  },
  armor: {
    rows: ["XX...XX", "XGXXXGX", "XGGGGGX", ".XGWGX.", ".XGGGX.", ".XGGDX.", "..XXX.."],
    colors: { X: OUT, G: "#9aa4b1", W: "#e5eaf0", D: "#626b78" },
  },
  ring: {
    rows: ["..XGX..", ".XGWGX.", "..XXX..", ".XYYYX.", "XY...YX", "XY...YX", ".XYYYX."],
    colors: { X: OUT, G: "#58d6ff", W: "#e3f8ff", Y: "#f2c14e" },
  },
  craftBook: {
    rows: ["XXXXXXX", "XGGGGLX", "XGWWGLX", "XGGGGLX", "XGWWGLX", "XGGGGLX", "XXXXXXX"],
    colors: { X: OUT, G: "#3d8b3d", W: "#a8e6a1", L: "#efe6cf" },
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
  book: {
    rows: [
      "XXXXX.XXXXX",
      "XWWWXXXWWWX",
      "XWLLWXWLLWX",
      "XWWWWXWWWWX",
      "XWLLWXWLLWX",
      "XWWWWXWWWWX",
      "XRRRRXRRRRX",
      "XXXXXXXXXXX",
    ],
    colors: { X: OUT, W: "#fff4d8", L: "#b8a070", R: "#9a2a3a" },
  },
  quill: {
    rows: [
      "........XX",
      ".......XWX",
      "......XWLX",
      ".....XWLX.",
      "....XWLX..",
      "...XWLX...",
      "..XKKX....",
      ".XKX......",
      "XKX.......",
    ],
    colors: { X: OUT, W: "#ffffff", L: "#9ad7ff", K: "#3a2410" },
  },
  flag: {
    rows: [
      "XXXXXXX.",
      "XRRRRRRX",
      "XRWRRRX.",
      "XRRRRRRX",
      "XXXXXXX.",
      "X.......",
      "X.......",
      "X.......",
      "XX......",
    ],
    colors: { X: OUT, R: "#ffd34a", W: "#fff4b0" },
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

/**
 * Insignia de nivel: escudo hexagonal con bisel dorado, alas, gema y cinta.
 * Vector con bordes nítidos (crispEdges) para que case con el pixel art.
 */
export function LevelEmblem({ level, size = 64, label = "NIVEL" }: { level: number; size?: number; label?: string }) {
  const id = `lv${size}`;
  const wing = (flip: boolean) => {
    const pts: [number, number][] = [[30, 24], [6, 14], [2, 20], [12, 24], [0, 28], [4, 34], [14, 34], [4, 40], [10, 46], [20, 42], [16, 50], [24, 52], [30, 46]];
    return pts.map(([x, y]) => `${flip ? 100 - x : x},${y}`).join(" ");
  };
  return (
    <span style={{ position: "relative", display: "inline-grid", placeItems: "center", width: size * 1.35, height: size * 1.25, flex: "none" }} aria-label={`Nivel ${level}`} role="img">
      <svg viewBox="0 0 100 92" width="100%" height="100%" shapeRendering="crispEdges" aria-hidden="true" style={{ position: "absolute", inset: 0, overflow: "visible" }}>
        <defs>
          <linearGradient id={`${id}g`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff3b0" />
            <stop offset="0.35" stopColor="#f2c14e" />
            <stop offset="0.7" stopColor="#c8861a" />
            <stop offset="1" stopColor="#7a4a08" />
          </linearGradient>
          <linearGradient id={`${id}n`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#3a2a78" />
            <stop offset="1" stopColor="#120c2e" />
          </linearGradient>
          <linearGradient id={`${id}w`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="0.5" stopColor="#c9d4e6" />
            <stop offset="1" stopColor="#6a7896" />
          </linearGradient>
          <linearGradient id={`${id}r`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ff4a5e" />
            <stop offset="1" stopColor="#9a1428" />
          </linearGradient>
          <pattern id={`${id}p`} width="4" height="4" patternUnits="userSpaceOnUse">
            <rect width="4" height="4" fill="transparent" />
            <rect width="1" height="1" fill="#ffffff10" />
          </pattern>
        </defs>
        {/* Alas */}
        <polygon points={wing(false)} fill={`url(#${id}w)`} stroke="#120a10" strokeWidth="2.5" strokeLinejoin="miter" />
        <polygon points={wing(true)} fill={`url(#${id}w)`} stroke="#120a10" strokeWidth="2.5" strokeLinejoin="miter" />
        {/* Escudo: contorno, bisel dorado, interior azul noche */}
        <polygon points="50,4 82,20 82,60 50,82 18,60 18,20" fill="#120a10" />
        <polygon points="50,8 78,22 78,58 50,77 22,58 22,22" fill={`url(#${id}g)`} />
        <polygon points="50,15 71,26 71,54 50,69 29,54 29,26" fill="#120a10" />
        <polygon points="50,17 69,27 69,53 50,67 31,53 31,27" fill={`url(#${id}n)`} />
        <polygon points="50,17 69,27 69,53 50,67 31,53 31,27" fill={`url(#${id}p)`} />
        <polyline points="31,27 50,17 69,27" fill="none" stroke="#7a6ae0" strokeWidth="1.5" />
        {/* Gema */}
        <polygon points="50,0 58,8 50,16 42,8" fill="#120a10" />
        <polygon points="50,2.5 55.5,8 50,13.5 44.5,8" fill={`url(#${id}r)`} />
        <rect x="47" y="5" width="3" height="3" fill="#ffd0d8" />
        {/* Cinta */}
        <polygon points="14,70 30,66 30,82 14,84 20,77" fill="#120a10" />
        <polygon points="86,70 70,66 70,82 86,84 80,77" fill="#120a10" />
        <polygon points="24,68 76,68 76,84 24,84" fill="#120a10" />
        <polygon points="26,70 74,70 74,82 26,82" fill={`url(#${id}r)`} />
        <rect x="26" y="70" width="48" height="2" fill="#ff8a9a" />
      </svg>
      <span style={{
        position: "relative", marginTop: `-${size * 0.18}px`,
        fontFamily: "var(--font-silkscreen), monospace", fontSize: size * (level >= 10 ? 0.42 : 0.52), lineHeight: 1,
        background: "linear-gradient(180deg,#fffbe0 0%,#ffe27a 45%,#e8a020 55%,#fff0a0 100%)", WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent",
        filter: "drop-shadow(0 2px 0 #120a10) drop-shadow(0 -1px 0 #120a10)",
      }}>{level}</span>
      <span style={{ position: "absolute", bottom: size * 0.095, left: 0, right: 0, textAlign: "center", fontFamily: "var(--font-silkscreen), monospace", fontSize: Math.max(7, size * 0.13), color: "#fff4f6", letterSpacing: "0.06em", textShadow: "0 1px 0 #120a10" }}>{label}</span>
    </span>
  );
}

