/** The ten debates on the physical board: situation, figures, what each side says, and the verdict. Pure. */
import type { BoardColor, BoardOp, BoardScene } from "./board-script";
import { AREA_LABEL } from "./challenges";
import { RUBRIC_LABEL } from "./evaluation";
import { RUBRIC_KEYS, type Challenge, type ChallengeRecord } from "./types";

type Box = { x: number; y: number; w: number; h: number };
const para = (text: string, b: Box, at: number, size: number, color: BoardColor = "white", weight = 400, dur = 0.24): BoardOp => ({ t: "para", text, ...b, at, dur, size, color, weight });
const panel = (b: Box, at: number, color: BoardColor): BoardOp => ({ t: "rect", ...b, at, dur: 0.1, color, fill: true, width: 2 });

function card(title: string, text: string, b: Box, at: number, color: BoardColor, size = 30, dur = 0.4, point = false): BoardOp[] {
  return [panel(b, at, color), para(title, { x: b.x + 22, y: b.y + 14, w: b.w - 44, h: 30 }, at + 0.03, 22, color, 600, 0.05), { ...para(text, { x: b.x + 22, y: b.y + 52, w: b.w - 44, h: b.h - 66 }, at + 0.07, size, "white", 400, dur), ...(point ? { point: true } : {}) }];
}

export function debateScene(c: Challenge, r: ChallengeRecord, number: number, total: number, narrow = false): BoardScene {
  const id = `${c.id}/${r.stage}${narrow ? "/half" : ""}`;
  const end = narrow ? 780 : 1564;
  const head = [para(`Debate ${number} de ${total}. ${c.title}`, { x: 36, y: 14, w: narrow ? 560 : 1000, h: 36 }, 0, 27, "cyan", 600, 0.08), { t: "label" as const, text: `${AREA_LABEL[c.area]}${c.simulation ? " · Simulación" : ""}`, x: end, y: 40, size: 17, anchor: "end" as const, color: "dim" as const, at: 0.02, dur: 0.05 }];
  const table = (b: Box, at: number): BoardOp[] => (c.data ? [{ t: "table", title: c.data.caption, headers: c.data.headers, rows: c.data.rows, ...b, h: Math.min(b.h, 62 + (c.data.rows.length + 1) * 84), at, dur: 0.4 }] : []);
  // a tall screen holds half of the wall: what was beside goes below
  const left: Box = narrow ? { x: 24, y: 58, w: 756, h: 262 } : { x: 36, y: 66, w: 752, h: 530 };
  const right: Box = narrow ? { x: 24, y: 334, w: 756, h: 274 } : { x: 812, y: 66, w: 752, h: 530 };
  const side = c.data ? table(left, 0.05) : card("La situación", c.context, left, 0.02, "cyan", 38, 0.3);
  switch (r.stage) {
    case "context":
      return { id, ops: [...head, ...(c.data ? [...card("La situación", c.context, left, 0.02, "cyan", 38, 0.4), ...table(right, 0.5)] : card("La situación", c.context, narrow ? { x: 24, y: 58, w: 756, h: 550 } : { x: 36, y: 66, w: 1528, h: 530 }, 0.02, "cyan", 46, 0.7))] };
    case "provocation":
      return { id, ops: [...head, ...(narrow ? [] : side), ...card("Lo que ella sostiene", c.provocation, narrow ? { x: 24, y: 58, w: 756, h: 550 } : right, 0, "red", 44, 0.88, true)] };
    case "position":
    case "answer":
      return { id, ops: [...head, ...card("Lo que ella sostiene", c.provocation, left, 0, "red", 38, 0.2), ...(c.data && !narrow ? [...table({ ...right, h: 300 }, 0.2), ...card("Tu parte", c.position, { ...right, y: 380, h: 216 }, 0.4, "amber", 38, 0.3)] : card("Tu parte", c.position, right, 0.3, "amber", 40, 0.4))] };
    case "counter":
      return { id, ops: [...head, ...card("Lo que defiendes", `«${r.thesis ?? r.attempts[0]?.text.slice(0, 200) ?? ""}»`, left, 0, "white", 40, 0.1), ...card("Lo que ella objeta", r.counter ?? "", right, 0.08, "red", 42, 0.82, true)] };
    case "evidence":
    case "second":
      return { id, ops: [...head, ...card("Lo que ella objetó", r.counter ?? "", left, 0, "red", 36, 0.1), ...card("Lo que te pide", r.evidenceRequest ?? "", right, 0.1, "amber", 42, 0.8, true)] };
    case "verdict": {
      const v = r.verdict;
      if (!v) return { id, ops: head };
      return {
        id,
        ops: [
          ...head,
          ...RUBRIC_KEYS.flatMap((k, i): BoardOp[] => {
            const y = 82 + i * 62;
            const at = 0.05 + i * 0.07;
            const color: BoardColor = k === v.strongest ? "green" : k === v.weakest ? "amber" : "cyan";
            return [para(RUBRIC_LABEL[k], { x: 44, y, w: 320, h: 36 }, at, 28, color === "cyan" ? "white" : color, 400, 0.04), { t: "path", pts: [[380, y + 20], [660, y + 20]], at, dur: 0.03, color: "dim", width: 3 }, { t: "path", pts: [[380, y + 20], [380 + 56 * Math.max(0.05, v.scores[k]), y + 20]], at: at + 0.03, dur: 0.06, color, width: 12 }, { t: "label", text: v.scores[k].toFixed(1).replace(".", ","), x: 740, y: y + 30, size: 21, anchor: "end", at: at + 0.05, dur: 0.04, color: "white" }];
          }),
          { t: "label", text: `${r.points ?? 0} de ${r.maxPoints}`, x: 44, y: 588, size: 44, color: "amber", at: 0.6, dur: 0.1 },
          ...(narrow ? [] : card("Por qué", v.summary, right, 0.55, "white", 36, 0.4)),
        ],
      };
    }
  }
}
