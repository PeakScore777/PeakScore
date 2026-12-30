/**
 * The hands of the AI on the board. The model asks for actions by name; this
 * module decides if they are valid and how they are carried out. Nothing the
 * model writes is ever run or parsed as markup: a wrong type, an unknown
 * picture or a series with a missing number is refused with a reason, and the
 * model is told.
 *
 * Every action has an id, a type, its data, an order, a transition, a layer
 * and a state. A picture is only reported as shown once it has loaded.
 * Where things go is decided by the organiser of the OmegaX board.
 */
import { placeStack, type BoardGeometry, type BoardStack } from "@/lib/ai/omegax-board-layout";
import { sanitizeChart } from "@/lib/ai/omegax-data-visuals";
import type { BoardOp } from "./board-script";
import { CASE_IMAGES } from "./cases";

export const BOARD_IMAGES: Record<string, { src: string; alt: string }> = {
  ...CASE_IMAGES,
  represa: { src: "/nemesis/scenes/represa.webp", alt: "La represa Umbral de noche, bajo la lluvia (ficción)" },
  valle: { src: "/nemesis/scenes/valle.webp", alt: "El valle de Orsa inundado (ficción)" },
  ciudad: { src: "/nemesis/scenes/ciudad.webp", alt: "Ciudad de noche con su red de agua (ficción)" },
};
export type BoardImageId = string;

/** Order in which things lie on the glass. */
export const LAYERS = { frame: 1, picture: 2, text: 3, chart: 4, diagram: 5, note: 6, highlight: 7, interactive: 8 } as const;
export type ActionType = "set_title" | "show_image" | "write_note" | "show_chart" | "show_table" | "show_question" | "highlight" | "draw_arrow" | "connect" | "reveal" | "hide" | "erase" | "clear_board";
export type ActionStatus = "queued" | "running" | "done" | "failed" | "cancelled";
export type BoardAction = { id: string; type: ActionType; params: Record<string, unknown>; order: number; seconds: number; layer: number; status: ActionStatus; reason?: string };
export type ActionResult = { id: string; status: "done" | "failed" | "cancelled"; element?: string; reason?: string };

const S = (description: string) => ({ type: "STRING", description });
const LIST = (description: string) => ({ type: "ARRAY", items: { type: "STRING" }, description });
const NUMS = { type: "ARRAY", items: { type: "NUMBER" }, description: "Un valor por etiqueta. Solo cifras que se te hayan dado." };
const TARGET = S("El nombre que le diste al elemento");
/** Function declarations, in the shape both the Live API and a JSON prompt understand. */
export const BOARD_TOOLS: Array<{ name: ActionType; description: string; parameters: { type: string; properties: Record<string, unknown>; required?: string[] } }> = [
  { name: "set_title", description: "Pone o cambia el título de la pizarra.", parameters: { type: "OBJECT", properties: { text: S("Hasta 60 caracteres") }, required: ["text"] } },
  { name: "show_image", description: `Muestra una imagen del archivo. Disponibles: ${Object.entries(BOARD_IMAGES).map(([k, v]) => `${k} (${v.alt})`).join("; ")}.`, parameters: { type: "OBJECT", properties: { name: TARGET, image: { type: "STRING", enum: Object.keys(BOARD_IMAGES) }, caption: S("Pie corto") }, required: ["name", "image"] } },
  { name: "write_note", description: "Escribe una nota breve.", parameters: { type: "OBJECT", properties: { name: TARGET, text: S("Hasta 220 caracteres") }, required: ["name", "text"] } },
  { name: "show_chart", description: "Dibuja una gráfica con datos exactos.", parameters: { type: "OBJECT", properties: { name: TARGET, title: S("Título"), type: { type: "STRING", enum: ["bar", "line"] }, unit: S("Unidad"), labels: LIST("Etiquetas"), values: NUMS }, required: ["name", "title", "type", "labels", "values"] } },
  { name: "show_table", description: "Dibuja una tabla.", parameters: { type: "OBJECT", properties: { name: TARGET, title: S("Título"), headers: LIST("Encabezados"), rows: { type: "ARRAY", items: LIST("Fila"), description: "Filas, con tantas celdas como encabezados" } }, required: ["name", "title", "headers", "rows"] } },
  { name: "show_question", description: "Muestra una pregunta con cuatro opciones.", parameters: { type: "OBJECT", properties: { name: TARGET, prompt: S("Enunciado"), options: LIST("Exactamente cuatro") }, required: ["name", "prompt", "options"] } },
  { name: "highlight", description: "Resalta un elemento que ya está en la pizarra, o una fila de una tabla o un dato de una gráfica.", parameters: { type: "OBJECT", properties: { target: TARGET, part: { type: "INTEGER", description: "Fila o dato, desde 1. Opcional" } }, required: ["target"] } },
  { name: "draw_arrow", description: "Señala un elemento con una flecha y un texto corto.", parameters: { type: "OBJECT", properties: { target: TARGET, text: S("Hasta 40 caracteres") }, required: ["target", "text"] } },
  { name: "connect", description: "Une dos elementos con una línea.", parameters: { type: "OBJECT", properties: { from: TARGET, to: TARGET }, required: ["from", "to"] } },
  { name: "hide", description: "Oculta un elemento sin borrarlo.", parameters: { type: "OBJECT", properties: { target: TARGET }, required: ["target"] } },
  { name: "reveal", description: "Vuelve a mostrar un elemento oculto.", parameters: { type: "OBJECT", properties: { target: TARGET }, required: ["target"] } },
  { name: "erase", description: "Borra un elemento.", parameters: { type: "OBJECT", properties: { target: TARGET }, required: ["target"] } },
  { name: "clear_board", description: "Borra toda la pizarra.", parameters: { type: "OBJECT", properties: {} } },
];

const text = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[<>\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max) : "");
const name = (v: unknown) => text(v, 40).toLowerCase();

type Parsed = { ok: true; type: ActionType; params: Record<string, unknown> } | { ok: false; reason: string };
const no = (reason: string): Parsed => ({ ok: false, reason });

/** Checks an action coming from a model. Only clean, bounded data goes through. */
export function parseAction(type: unknown, raw: unknown): Parsed {
  const p = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const yes = (params: Record<string, unknown>): Parsed => ({ ok: true, type: type as ActionType, params });
  switch (type) {
    case "set_title": {
      const t = text(p.text, 60);
      return t ? yes({ text: t }) : no("falta el texto");
    }
    case "show_image": {
      if (typeof p.image !== "string" || !Object.hasOwn(BOARD_IMAGES, p.image)) return no(`imagen desconocida; disponibles: ${Object.keys(BOARD_IMAGES).join(", ")}`);
      return yes({ name: name(p.name) || p.image, image: p.image, caption: text(p.caption, 70) });
    }
    case "write_note": {
      const t = text(p.text, 220);
      return t ? yes({ name: name(p.name) || "nota", text: t }) : no("falta el texto");
    }
    case "show_chart": {
      if (p.type !== "bar" && p.type !== "line") return no("tipo de gráfica no admitido");
      const chart = sanitizeChart(p, "nemesis");
      if (!chart || chart.values.length < 2) return no("los datos no son válidos: hace falta un número por etiqueta");
      if (chart.values.some((v) => v < 0)) return no("esta gráfica solo admite valores positivos");
      return yes({ name: name(p.name) || "gráfica", title: chart.title || "Datos", type: p.type, unit: chart.unit, labels: chart.labels, values: chart.values });
    }
    case "show_table": {
      const headers = Array.isArray(p.headers) ? p.headers.map((h) => text(h, 28)).slice(0, 5) : [];
      const rows = Array.isArray(p.rows) ? p.rows.slice(0, 7).map((r) => (Array.isArray(r) ? r.map((c) => text(typeof c === "number" ? String(c) : c, 28)) : [])) : [];
      if (headers.length < 2 || !rows.length || rows.some((r) => r.length !== headers.length)) return no("cada fila necesita tantas celdas como encabezados");
      return yes({ name: name(p.name) || "tabla", title: text(p.title, 60) || "Tabla", headers, rows });
    }
    case "show_question": {
      const options = Array.isArray(p.options) ? p.options.map((o) => text(o, 160)).filter(Boolean) : [];
      const prompt = text(p.prompt, 320);
      return prompt && options.length === 4 && new Set(options).size === 4 ? yes({ name: name(p.name) || "pregunta", prompt, options }) : no("hacen falta un enunciado y cuatro opciones distintas");
    }
    case "highlight":
      return name(p.target) ? yes({ target: name(p.target), ...(Number.isInteger(p.part) && (p.part as number) > 0 ? { part: p.part } : {}) }) : no("falta el elemento");
    case "draw_arrow":
      return name(p.target) && text(p.text, 40) ? yes({ target: name(p.target), text: text(p.text, 40) }) : no("faltan el elemento o el texto");
    case "connect":
      return name(p.from) && name(p.to) && name(p.from) !== name(p.to) ? yes({ from: name(p.from), to: name(p.to) }) : no("hacen falta dos elementos distintos");
    case "hide":
    case "reveal":
    case "erase":
      return name(p.target) ? yes({ target: name(p.target) }) : no("falta el elemento");
    case "clear_board":
      return yes({});
    default:
      return no("acción desconocida");
  }
}

type Box = { x: number; y: number; w: number; h: number };
type Item = { ops: BoardOp[]; box: Box; stack: BoardStack | null; hidden: boolean; kind: ActionType; count: number };
/** What the conductor needs from the renderer. */
export type BoardSurface = { add: (ops: BoardOp[], seconds?: number) => void; remove: (ops: BoardOp[]) => void; load: (src: string) => Promise<boolean> };

const ZONES = 3;
const COL = 494;
const GAP = 23;
const TOP = 74;
const GEOMETRY: BoardGeometry = { zones: ZONES, pageHeight: 530, gap: 18 };
const LAYER: Record<ActionType, number> = { set_title: LAYERS.text, show_image: LAYERS.picture, write_note: LAYERS.note, show_chart: LAYERS.chart, show_table: LAYERS.chart, show_question: LAYERS.interactive, highlight: LAYERS.highlight, draw_arrow: LAYERS.note, connect: LAYERS.diagram, reveal: LAYERS.frame, hide: LAYERS.frame, erase: LAYERS.frame, clear_board: LAYERS.frame };
const SECONDS: Partial<Record<ActionType, number>> = { show_chart: 1.4, show_table: 1.1, show_question: 1.6, write_note: 1.2, show_image: 0.7 };
const MAX_QUEUE = 8;

export class BoardConductor {
  /** Everything asked for, with its state: what the lab shows and what the model is answered. */
  readonly log: BoardAction[] = [];
  /** Where to look and point: the last thing that changed. */
  focus: { x: number; y: number } | null = null;
  private readonly items = new Map<string, Item>();
  private chain: Promise<unknown> = Promise.resolve();
  private epoch = 0;
  private order = 0;
  private waiting = 0;

  constructor(private readonly board: BoardSurface, private readonly wait: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms))) {}

  /** What can be read on the board now, for the context of the model. */
  describe(): string[] {
    return [...this.items].filter(([, i]) => !i.hidden).map(([n, i]) => `${n} (${i.kind.replace(/^(show|set|write)_/, "")})`);
  }

  /** One action at a time, in order. The promise says how it really ended. */
  run(type: unknown, params: unknown, id = `a${this.order + 1}`): Promise<ActionResult> {
    this.order += 1;
    const parsed = parseAction(type, params);
    const action: BoardAction = { id, type: type as ActionType, params: parsed.ok ? parsed.params : {}, order: this.order, seconds: SECONDS[type as ActionType] ?? 0.6, layer: LAYER[type as ActionType] ?? 0, status: "queued" };
    this.log.push(action);
    if (this.log.length > 60) this.log.shift();
    const close = (status: "done" | "failed" | "cancelled", extra: Partial<ActionResult> = {}): ActionResult => {
      action.status = status;
      action.reason = extra.reason;
      return { id, status, ...extra };
    };
    if (!parsed.ok) return Promise.resolve(close("failed", { reason: parsed.reason }));
    if (this.waiting >= MAX_QUEUE) return Promise.resolve(close("failed", { reason: "hay demasiadas acciones en espera" }));
    this.waiting += 1;
    const epoch = this.epoch;
    const job = this.chain.then(async () => {
      this.waiting -= 1;
      if (epoch !== this.epoch) return close("cancelled", { reason: "interrumpida" });
      action.status = "running";
      const out = await this.apply(parsed.type, parsed.params, action.seconds, epoch);
      return out.ok ? close("done", { element: out.element }) : close(epoch === this.epoch ? "failed" : "cancelled", { reason: out.reason });
    });
    this.chain = job.catch(() => undefined);
    return job;
  }

  /** Names something a case already drew, so that it can be pointed at. */
  adopt(n: string, box: Box, kind: ActionType, count: number) {
    this.items.clear();
    this.items.set(n, { ops: [], box, stack: null, hidden: false, kind, count });
  }

  /** The student spoke over her: what had not been drawn yet is not drawn. */
  interrupt() {
    this.epoch += 1;
  }

  private async apply(type: ActionType, p: Record<string, unknown>, seconds: number, epoch: number): Promise<{ ok: true; element?: string } | { ok: false; reason: string }> {
    const at = (key = "target") => this.items.get(String(p[key]));
    const missing = (key = "target") => ({ ok: false as const, reason: `no hay ningún elemento llamado «${String(p[key])}»; en la pizarra: ${this.describe().join(", ") || "nada"}` });
    const show = async (ops: BoardOp[], box: Box) => {
      this.focus = { x: box.x + box.w / 2, y: box.y + box.h / 2 };
      this.board.add(ops, seconds);
      await this.wait(seconds * 1000);
    };
    const put = async (n: string, w: 1 | 2 | 3, h: number, make: (b: Box) => BoardOp[], count = 0) => {
      const old = this.items.get(n);
      if (old) this.drop(n);
      const spot = this.room(w, h);
      const box = { x: 36 + spot.zone * (COL + GAP), y: TOP + spot.y, w: COL * w + GAP * (w - 1), h };
      const ops = make(box);
      this.items.set(n, { ops, box, stack: { id: n, page: 0, zone: spot.zone, span: w, y: spot.y, height: h, reserved: h }, hidden: false, kind: type, count });
      await show(ops, box);
      return { ok: true as const, element: n };
    };
    switch (type) {
      case "set_title": {
        this.drop("título");
        const box = { x: 36, y: 14, w: 1528, h: 46 };
        const ops: BoardOp[] = [{ t: "para", text: String(p.text), ...box, at: 0, dur: 1, size: 36, weight: 600, color: "cyan" }];
        this.items.set("título", { ops, box, stack: null, hidden: false, kind: type, count: 0 });
        await show(ops, box);
        return { ok: true, element: "título" };
      }
      case "show_image": {
        const image = BOARD_IMAGES[String(p.image)];
        const loaded = await this.board.load(image.src);
        if (epoch !== this.epoch) return { ok: false, reason: "interrumpida" };
        if (!loaded) return { ok: false, reason: "la imagen no se pudo cargar: no la menciones como si se viera" };
        return put(String(p.name), 2, 300, (b) => [{ t: "photo", src: image.src, ...b, at: 0, dur: 0.7 }, ...(p.caption ? [{ t: "label" as const, text: String(p.caption), x: b.x + 14, y: b.y + b.h - 16, at: 0.6, dur: 0.4, size: 19, color: "white" as const }] : [])]);
      }
      case "write_note": {
        const t = String(p.text);
        const h = 58 + Math.ceil(t.length / 38) * 36;
        return put(String(p.name), 1, h, (b) => [{ t: "rect", ...b, at: 0, dur: 0.3, fill: true, width: 2, color: "cyan" }, { t: "para", text: t, x: b.x + 20, y: b.y + 18, w: b.w - 40, h: b.h - 30, at: 0.2, dur: 0.8, size: 27, color: "white" }]);
      }
      case "show_chart":
        return put(String(p.name), 1, 330, (b) => [{ t: "chart", kind: p.type as "bar" | "line", title: String(p.title), unit: String(p.unit ?? ""), labels: p.labels as string[], values: p.values as number[], ...b, at: 0, dur: 1 }], (p.values as number[]).length);
      case "show_table": {
        const rows = p.rows as string[][];
        return put(String(p.name), rows[0].length > 3 ? 2 : 1, 62 + (rows.length + 1) * 50, (b) => [{ t: "table", title: String(p.title), headers: p.headers as string[], rows, ...b, at: 0, dur: 1 }], rows.length);
      }
      case "show_question": {
        const options = p.options as string[];
        return put(String(p.name), 2, 420, (b) => [
          { t: "rect", ...b, at: 0, dur: 0.1, fill: true, width: 2, color: "cyan" },
          { t: "para", text: String(p.prompt), x: b.x + 22, y: b.y + 18, w: b.w - 44, h: 120, at: 0.05, dur: 0.35, size: 29, color: "white" },
          ...options.map((o, i): BoardOp => ({ t: "para", text: `${"ABCD"[i]}. ${o}`, x: b.x + 22, y: b.y + 150 + i * 66, w: b.w - 44, h: 60, at: 0.4 + i * 0.13, dur: 0.12, size: 25, color: "white" })),
        ]);
      }
      case "highlight": {
        const item = at();
        if (!item) return missing();
        if (item.hidden) return { ok: false, reason: "ese elemento está oculto" };
        const part = p.part as number | undefined;
        if (part && part > item.count) return { ok: false, reason: `solo tiene ${item.count} partes` };
        this.drop("resaltado");
        const box = part ? partBox(item, part) : item.box;
        const ops: BoardOp[] = [{ t: "rect", x: box.x + 3, y: box.y + 3, w: box.w - 6, h: box.h - 6, at: 0, dur: 1, width: 6, color: "amber" }];
        this.items.set("resaltado", { ops, box, stack: null, hidden: false, kind: type, count: 0 });
        await show(ops, box);
        return { ok: true, element: String(p.target) };
      }
      case "draw_arrow": {
        const item = at();
        if (!item) return missing();
        const n = `flecha ${String(p.target)}`;
        this.drop(n);
        const { x, y, w } = item.box;
        const ops: BoardOp[] = [{ t: "arrow", from: [x + w * 0.72, y + 66], to: [x + w * 0.5, y + 24], at: 0.4, dur: 0.6, color: "amber" }, { t: "label", text: String(p.text), x: x + w - 14, y: y + 98, at: 0, dur: 0.6, size: 22, anchor: "end", color: "amber" }];
        this.items.set(n, { ops, box: item.box, stack: null, hidden: false, kind: type, count: 0 });
        await show(ops, item.box);
        return { ok: true, element: n };
      }
      case "connect": {
        const [a, b] = [at("from"), at("to")];
        if (!a) return missing("from");
        if (!b) return missing("to");
        const n = `línea ${String(p.from)} ${String(p.to)}`;
        const c = (i: Item): [number, number] => [i.box.x + i.box.w / 2, i.box.y + i.box.h / 2];
        const [p0, p1] = [edge(a.box, c(b)), edge(b.box, c(a))];
        const ops: BoardOp[] = [{ t: "arrow", from: p0, to: p1, at: 0, dur: 1, color: "amber" }];
        const box = { x: Math.min(p0[0], p1[0]), y: Math.min(p0[1], p1[1]), w: Math.abs(p0[0] - p1[0]), h: Math.abs(p0[1] - p1[1]) };
        this.items.set(n, { ops, box, stack: null, hidden: false, kind: type, count: 0 });
        await show(ops, box);
        return { ok: true, element: n };
      }
      case "hide": {
        const item = at();
        if (!item) return missing();
        if (!item.hidden) this.board.remove(item.ops);
        item.hidden = true;
        return { ok: true, element: String(p.target) };
      }
      case "reveal": {
        const item = at();
        if (!item) return missing();
        if (item.hidden) {
          item.hidden = false;
          await show(item.ops, item.box);
        }
        return { ok: true, element: String(p.target) };
      }
      case "erase":
        if (!at()) return missing();
        this.drop(String(p.target));
        return { ok: true };
      case "clear_board":
        for (const n of [...this.items.keys()]) this.drop(n);
        return { ok: true };
    }
  }

  private drop(n: string) {
    const item = this.items.get(n);
    if (!item) return;
    if (!item.hidden) this.board.remove(item.ops);
    this.items.delete(n);
  }

  /** The OmegaX organiser looks for room; when the wall is full the oldest piece leaves. */
  private room(span: 1 | 2 | 3, height: number): { zone: number; y: number } {
    for (;;) {
      const stacks = [...this.items.values()].flatMap((i) => (i.stack && !i.hidden ? [i.stack] : []));
      const spot = placeStack(stacks, span === 1 ? { height, currentPage: 0 } : { height, wideHeight: height, preferWide: true, wideOnly: true, wideSpan: span, currentPage: 0 }, GEOMETRY);
      if (spot.page === 0) return spot;
      const oldest = [...this.items].find(([, i]) => i.stack && !i.hidden);
      if (!oldest) return { zone: 0, y: 0 };
      this.drop(oldest[0]);
      this.drop("resaltado");
    }
  }
}

function partBox(item: Item, part: number): Box {
  const { x, y, w, h } = item.box;
  if (item.kind === "show_table") {
    const rh = Math.min(84, (h - 58) / (item.count + 1));
    return { x: x + 6, y: y + 50 + part * rh, w: w - 12, h: rh };
  }
  const inner = (w - 116) / item.count;
  return { x: x + 92 + (part - 1) * inner, y: y + 46, w: inner, h: h - 52 };
}

/** The point of a box closest to somewhere outside it. */
function edge(b: Box, to: [number, number]): [number, number] {
  return [Math.max(b.x, Math.min(b.x + b.w, to[0])), Math.max(b.y, Math.min(b.y + b.h, to[1]))];
}
