/**
 * How a case is laid out on the physical board. Pure: a view of the case in,
 * drawing operations and touchable regions out, in board units (1600 x 626).
 * The same regions answer to the pointer, to a finger and to the keyboard.
 */
import { BOARD_H, BOARD_W, type BoardColor, type BoardOp, type BoardScene } from "./board-script";
import { CASE_AREA_LABEL, type CaseFile, type CaseQuestion, type Evidence } from "./cases";
import { CASE_CRITERIA, CRITERION_LABEL, type CaseScores } from "./case-evaluation";

export type CaseView = "accusation" | "evidence" | "question" | "defence" | "deepen" | "question2" | "resolution";
export type BoardRegion = { id: "A" | "B" | "C" | "D"; x: number; y: number; w: number; h: number };
export type CaseViewState = { picked?: number | null; tried?: number[]; thesis?: string; counter?: string; scores?: CaseScores; points?: number; answers?: [number | null, number | null] };
/** Right edge of what a tall screen can hold: half of the wall. */
const HALF = 780;
type Box = { x: number; y: number; w: number; h: number };

const LETTERS = ["A", "B", "C", "D"] as const;
export const OPTION_REGIONS: BoardRegion[] = LETTERS.map((id, i) => ({ id, x: 36 + (i % 2) * 772, y: 236 + Math.floor(i / 2) * 188, w: 756, h: 174 }));

const para = (text: string, b: Box, at: number, o: { size?: number; color?: BoardColor; weight?: number; mono?: boolean; mid?: boolean; dur?: number } = {}): BoardOp => ({ t: "para", text, ...b, at, dur: o.dur ?? 0.22, color: o.color ?? "white", size: o.size ?? 26, ...(o.weight ? { weight: o.weight } : {}), ...(o.mono ? { mono: true } : {}), ...(o.mid ? { mid: true } : {}) });
const panel = (b: Box, at: number, color: BoardColor = "cyan"): BoardOp => ({ t: "rect", ...b, at, dur: 0.12, color, fill: true, width: 2 });
const label = (text: string, x: number, y: number, at: number, size = 24, color: BoardColor = "white", anchor: "start" | "middle" | "end" = "start"): BoardOp => ({ t: "label", text, x, y, at, dur: 0.08, size, color, anchor });

/** The accusation always opens on the strongest piece: a photograph takes the whole wall. */
function hero(e: Evidence): BoardOp[] {
  if (e.k !== "photo") return evidenceOps([e], { x: 300, y: 84, w: 1000, h: 500 }, 0.1);
  return [
    { t: "image", src: e.src, x: 0, y: 0, w: BOARD_W, h: BOARD_H, at: 0, dur: 0.4 },
    label(e.title, 40, 52, 0.3, 26),
    label(e.src.includes("/scenes/") ? "Datos hipotéticos" : "Imagen simulada", 1560, 598, 0.32, 17, "cyan", "end"),
    ...e.marks.flatMap((m, i): BoardOp[] => [
      { ...(label(m.text, m.at[0], m.at[1], 0.42 + i * 0.13, 27, m.color ?? "white") as BoardOp), point: true, id: `mark-${i}` },
      ...(m.to ? [{ t: "arrow" as const, from: [m.at[0] + 60, m.at[1] + (m.to[1] > m.at[1] ? 14 : -34)] as [number, number], to: m.to, at: 0.47 + i * 0.13, dur: 0.06, color: m.color ?? "white" }] : []),
    ]),
  ];
}

/** The names on a picture, moved to where a smaller, cropped copy shows the same places. */
function marksOn(e: Extract<Evidence, { k: "photo" }>, b: Box, at: number): BoardOp[] {
  const k = Math.max(b.w / BOARD_W, b.h / BOARD_H);
  const spot = ([x, y]: readonly [number, number]): [number, number] => [b.x + b.w / 2 + (x - BOARD_W / 2) * k, b.y + b.h / 2 + (y - BOARD_H / 2) * k];
  return e.marks.flatMap((m, i): BoardOp[] => {
    const [x, y] = spot(m.at);
    return x < b.x || x > b.x + b.w * 0.75 || y < b.y + 40 || y > b.y + b.h - 40 ? [] : [label(m.text, x, y, at + i * 0.1, 27, m.color ?? "white")];
  });
}

/** `stacked`: one piece over the other, for a screen that only holds half of the wall. */
export function evidenceOps(list: Evidence[], box: Box, from = 0, stacked = false): BoardOp[] {
  const weight = (e: Evidence) => (e.k === "web" ? 1.9 : e.k === "document" ? 1.3 : e.k === "photo" ? 0.9 : 1);
  const total = list.reduce((a, e) => a + weight(e), 0);
  const gap = 24;
  let x = box.x;
  let y0 = box.y;
  const tall = (e: Evidence) => (e.k === "table" ? 0.8 : e.k === "document" ? 1.5 : e.k === "photo" ? 0.8 : 1);
  const tallest = list.reduce((a, e) => a + tall(e), 0);
  return list.flatMap((e, i): BoardOp[] => {
    const w = stacked ? box.w : ((box.w - gap * (list.length - 1)) * weight(e)) / total;
    const h = stacked ? ((box.h - gap * (list.length - 1)) * tall(e)) / tallest : box.h;
    const b = { x, y: y0, w, h };
    if (stacked) y0 += h + gap;
    else x += w + gap;
    const at = from + i * 0.24;
    switch (e.k) {
      case "photo":
        return [{ t: "photo", src: e.src, ...b, at, dur: 0.2 }, label(e.title, b.x + 14, b.y + b.h - 18, at + 0.12, 18), ...(list.length === 1 ? marksOn(e, b, at + 0.2) : [])];
      case "chart":
        return [{ t: "chart", kind: e.type, title: e.title, unit: e.unit, labels: e.labels, values: e.values, ...(e.mark ? { mark: e.mark } : {}), ...b, at, dur: 0.5, point: true }];
      case "table":
        return [{ t: "table", title: e.title, headers: e.headers, rows: e.rows, ...b, h: Math.min(b.h, 62 + (e.rows.length + 1) * 84), at, dur: 0.4, point: true }];
      case "document": {
        const each = (b.h - 124) / e.body.length;
        return [
          panel(b, at, "white"),
          { t: "path", pts: [[b.x + 26, b.y + 70], [b.x + b.w - 26, b.y + 70]], at: at + 0.06, dur: 0.05, color: "cyan", width: 2 },
          para(e.heading, { x: b.x + 26, y: b.y + 20, w: b.w - 52, h: 46 }, at + 0.03, { size: 32, weight: 600, color: "cyan", dur: 0.08 }),
          ...e.body.map((t, j) => ({ ...para(t, { x: b.x + 26, y: b.y + 86 + j * each, w: b.w - 52, h: each - 8 }, at + 0.1 + j * 0.25, { size: 40, dur: 0.28 }), ...(j === 0 ? { point: true } : {}) })),
          ...(e.foot ? [para(e.foot, { x: b.x + 26, y: b.y + b.h - 34, w: b.w - 52, h: 28 }, at + 0.5, { size: 18, color: "dim", dur: 0.06 })] : []),
        ];
      }
      case "voices": {
        const each = b.h / e.people.length;
        return e.people.flatMap((p, j): BoardOp[] => {
          const y = b.y + j * each;
          return [
            panel({ x: b.x, y, w: b.w, h: each - 14 }, at + j * 0.18, j % 2 ? "amber" : "cyan"),
            para(p.who, { x: b.x + 22, y: y + 14, w: b.w - 44, h: 34 }, at + 0.05 + j * 0.18, { size: 27, weight: 600, color: j % 2 ? "amber" : "cyan", dur: 0.06 }),
            { ...para(`«${p.says}»`, { x: b.x + 22, y: y + 50, w: b.w - 44, h: each - 78 }, at + 0.1 + j * 0.18, { size: 38, mid: true }), ...(j === 0 ? { point: true } : {}) },
          ];
        });
      }
      case "web": {
        const n = e.nodes.length;
        const arrow = 54;
        const nw = (b.w - arrow * (n - 1) - 24) / n;
        const nh = Math.min(b.h - 100, nw * 0.68);
        const y = b.y + 48 + (b.h - 100 - nh) / 2;
        return [
          panel(b, at),
          label(e.title, b.x + 18, b.y + 36, at + 0.03, 21, "cyan"),
          ...e.nodes.flatMap((node, j): BoardOp[] => {
            const nx = b.x + 12 + j * (nw + arrow);
            return [
              ...(node.src ? [{ t: "photo" as const, src: node.src, x: nx, y, w: nw, h: nh, at: at + 0.06 + j * 0.14, dur: 0.12 }] : []),
              para(node.name, { x: nx + 4, y: y + nh + 10, w: nw, h: 40 }, at + 0.12 + j * 0.14, { size: 25, weight: 600, dur: 0.05 }),
            ];
          }),
          ...e.links.flatMap(([a, z], j): BoardOp[] => {
            const i0 = e.nodes.findIndex((q) => q.id === a);
            const i1 = e.nodes.findIndex((q) => q.id === z);
            const x0 = b.x + 12 + i0 * (nw + arrow) + nw + 8;
            const x1 = b.x + 12 + i1 * (nw + arrow) - 8;
            return i0 < 0 || i1 < 0 ? [] : [{ t: "arrow", from: [x0, y + nh / 2], to: [x1, y + nh / 2], at: at + 0.24 + j * 0.14, dur: 0.06, color: "amber", ...(j === 0 ? { point: true } : {}) }];
          }),
        ];
      }
    }
  });
}

function head(c: CaseFile, tag: string, narrow = false): BoardOp[] {
  if (narrow) return [para(`${CASE_AREA_LABEL[c.area]}. ${c.title}`, { x: 24, y: 10, w: 560, h: 36 }, 0, { size: 27, weight: 600, color: "cyan", dur: 0.08 }), label(tag, HALF, 36, 0.02, 17, "dim", "end")];
  return [para(`${CASE_AREA_LABEL[c.area]}. ${c.title}`, { x: 36, y: 14, w: 1100, h: 34 }, 0, { size: 27, weight: 600, color: "cyan", dur: 0.08 }), label(tag, 1564, 40, 0.02, 19, "dim", "end")];
}

function questionOps(q: CaseQuestion, state: CaseViewState): BoardOp[] {
  return [
    para(q.prompt, { x: 36, y: 62, w: 1528, h: 162 }, 0, { size: 42, mid: true, dur: 0.42 }),
    ...OPTION_REGIONS.flatMap((r, i): BoardOp[] => {
      const out = state.tried?.includes(i);
      const at = 0.34 + i * 0.12;
      return [
        { t: "rect", x: r.x, y: r.y, w: r.w, h: r.h, at, dur: 0.1, color: out ? "red" : "cyan", fill: true, width: 2, id: `option-${r.id}` },
        para(r.id, { x: r.x + 22, y: r.y + 12, w: 50, h: r.h - 24 }, at + 0.04, { size: 52, mid: true, weight: 700, color: out ? "red" : "amber", dur: 0.02 }),
        para(q.options[i], { x: r.x + 78, y: r.y + 12, w: r.w - 100, h: r.h - 24 }, at + 0.05, { size: 38, mid: true, color: out ? "dim" : "white", dur: 0.12 }),
      ];
    }),
  ];
}

function criteriaOps(s: CaseScores, points: number | undefined, x: number, end: number): BoardOp[] {
  const bar = end - 284;
  return [
    ...CASE_CRITERIA.flatMap((k, i): BoardOp[] => {
      const y = 84 + i * 58;
      const at = 0.4 + i * 0.05;
      return [
        para(CRITERION_LABEL[k], { x, y, w: bar - x - 14, h: 36 }, at, { size: 27, dur: 0.04 }),
        { t: "path", pts: [[bar, y + 18], [bar + 220, y + 18]], at, dur: 0.03, color: "dim", width: 3 },
        { t: "path", pts: [[bar, y + 18], [bar + 44 * Math.max(0.05, s[k]), y + 18]], at: at + 0.03, dur: 0.06, color: s[k] >= 3.5 ? "green" : s[k] >= 2 ? "cyan" : "amber", width: 11 },
        label(s[k].toFixed(1).replace(".", ","), end, y + 28, at + 0.05, 20, "white", "end"),
      ];
    }),
    ...(typeof points === "number" ? [label(`${points} de 100`, end, 590, 0.88, 40, "amber", "end")] : []),
  ];
}

/** The same views for a tall screen: one half of the wall, one thing over the other. The question itself is read in the hand. */
function halfOps(c: CaseFile, view: Exclude<CaseView, "accusation">, state: CaseViewState): BoardOp[] {
  const box: Box = { x: 24, y: 58, w: HALF - 24, h: 550 };
  const pick = (list: Evidence[]) => (list.length > 2 ? list.filter((e) => e.k !== "photo") : list);
  if (view === "evidence" || view === "question") return evidenceOps(pick(c.evidence), box, 0, true);
  if (view === "deepen" || view === "question2") return evidenceOps(pick(c.deepen.evidence), box, 0, true);
  if (view === "resolution") return state.scores ? criteriaOps(state.scores, state.points, 24, HALF) : [];
  const said = state.thesis ? `«${state.thesis}»` : `${LETTERS[c.question.correct]}. ${c.question.options[c.question.correct]}`;
  const [t1, t2] = c.lang === "en" ? ["Your answer", state.counter ? "Her objection" : "Her question"] : [state.thesis ? "Lo que defiendes" : "Respuesta correcta", state.counter ? "Lo que ella objeta" : "Lo que te pregunta"];
  const color: BoardColor = state.counter ? "red" : "amber";
  const inner = box.w - 40;
  return [
    panel({ ...box, h: 214 }, 0.02, "white"), para(t1, { x: 44, y: 70, w: inner, h: 32 }, 0.04, { size: 25, weight: 600, color: "cyan", dur: 0.04 }), para(said, { x: 44, y: 106, w: inner, h: 156 }, 0.06, { size: 38, dur: 0.1 }),
    panel({ ...box, y: 290, h: 318 }, 0.02, color), para(t2, { x: 44, y: 302, w: inner, h: 32 }, 0.04, { size: 25, weight: 600, color, dur: 0.04 }), { ...para(state.counter ?? c.ask, { x: 44, y: 340, w: inner, h: 258 }, 0.08, { size: 42, dur: 0.88 }), point: true },
  ];
}

/** Builds the scene of a view. The timeline (0..1) is a clock of about two seconds, or her voice. */
export function caseScene(c: CaseFile, view: CaseView, state: CaseViewState = {}, narrow = false): BoardScene {
  const id = `${c.id}/${view}${narrow ? "/half" : ""}`;
  const tag = c.lang === "en" ? "Written for this exercise" : "Datos hipotéticos";
  const body: Box = { x: 36, y: 66, w: 1528, h: 530 };
  if (narrow && view !== "accusation") return { id, ops: [...head(c, tag, true), ...halfOps(c, view, state)] };
  switch (view) {
    case "accusation":
      return { id, ops: hero(c.evidence[0]) };
    case "evidence":
      return { id, ops: [...head(c, tag), ...evidenceOps(c.evidence.length > 1 && c.evidence[0].k === "photo" && c.evidence.length > 2 ? c.evidence.slice(1) : c.evidence, body)] };
    case "question":
      return { id, ops: [...head(c, "Pregunta 1 de 2"), ...questionOps(c.question, state)] };
    case "deepen":
      return { id, ops: [...head(c, tag), ...evidenceOps(c.deepen.evidence, body)] };
    case "question2":
      return { id, ops: [...head(c, "Pregunta 2 de 2"), ...questionOps(c.deepen.question, state)] };
    case "defence": {
      const left = c.evidence.find((e) => e.k !== "photo") ?? c.evidence[0];
      const x = 850;
      return {
        id,
        ops: [
          ...head(c, tag),
          ...evidenceOps([left], { ...body, w: 780 }),
          panel({ x, y: 66, w: 714, h: 210 }, 0.1, "white"),
          para(c.lang === "en" ? "Your answer" : state.thesis ? "Lo que defiendes" : "Respuesta correcta", { x: x + 22, y: 80, w: 670, h: 32 }, 0.14, { size: 23, weight: 600, color: "cyan", dur: 0.05 }),
          para(state.thesis ? `«${state.thesis}»` : `${LETTERS[c.question.correct]}. ${c.question.options[c.question.correct]}`, { x: x + 22, y: 116, w: 670, h: 146 }, 0.18, { size: 36, dur: 0.3 }),
          ...[panel({ x, y: 296, w: 714, h: 300 }, 0.02, state.counter ? "red" : "amber"), para(state.counter ? (c.lang === "en" ? "Her objection" : "Lo que ella objeta") : c.lang === "en" ? "Her question" : "Lo que te pregunta", { x: x + 22, y: 310, w: 670, h: 32 }, 0.04, { size: 25, weight: 600, color: state.counter ? "red" : "amber", dur: 0.05 }), { ...para(state.counter ?? c.ask, { x: x + 22, y: 348, w: 670, h: 236 }, 0.08, { size: 38, dur: 0.88 }), point: true }],
        ],
      };
    }
    case "resolution": {
      const qs = [c.question, c.deepen.question];
      const s = state.scores;
      return {
        id,
        ops: [
          ...head(c, c.competency),
          ...qs.flatMap((q, i): BoardOp[] => {
            const y = 66 + i * 268;
            const ok = state.answers?.[i] === q.correct;
            return [
              panel({ x: 36, y, w: 860, h: 254 }, i * 0.2, ok ? "green" : "amber"),
              para(`${LETTERS[q.correct]}. ${q.options[q.correct]}`, { x: 60, y: y + 16, w: 812, h: 104 }, 0.05 + i * 0.2, { size: 32, weight: 600, color: ok ? "green" : "amber", dur: 0.14 }),
              para(q.why, { x: 60, y: y + 128, w: 812, h: 116 }, 0.14 + i * 0.2, { size: 29, dur: 0.2 }),
            ];
          }),
          ...(s ? criteriaOps(s, state.points, 936, 1564) : []),
        ],
      };
    }
  }
}
