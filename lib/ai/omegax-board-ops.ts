/**
 * The board is a persistent DOCUMENT, not a render of the model's last answer.
 * Every change is one operation on one identified element:
 *
 *   ADD, UPDATE, MOVE, ANNOTATE, ANIMATE, ARCHIVE, REMOVE, NEW_PAGE
 *
 * Rules (enforced here, not asked of the model):
 *  - an operation only ever touches the element it names; adding at the right
 *    never changes the left;
 *  - operations are idempotent: the same `opId` twice is applied once, and an
 *    ADD with an existing id is an UPDATE of that element, never a duplicate;
 *  - there is no "clear": the only way to empty the board is RESET with the
 *    token of the class that owns it (a new class), never a model answer;
 *  - REMOVE needs an explicit id and refuses the title, drawings, tables and
 *    question parts; ARCHIVE keeps the element in the history, unpainted.
 */
export type BoardRegion = "header" | "kept" | "main" | "explain" | "notes" | "question";
export type BoardElementState = "visible" | "archived" | "removed";

export type BoardDoc = {
  id: string;
  type: "title" | "write" | "science" | "sketch" | "image" | "diagram" | "plot" | "table" | "question" | "annotation";
  content: unknown;
  /** Column and vertical slot chosen by the layout engine, never by the model. */
  page: number;
  zone: number;
  y: number;
  width: number;
  height: number;
  region: BoardRegion;
  layer: number;
  state: BoardElementState;
  /** Concept the element explains ("mitosis", "ciclo-celular"): how related things stay together. */
  concept: string;
  animation?: string;
  annotations: Array<{ id: string; text: string }>;
};

export type BoardState = {
  readonly owner: string;
  readonly elements: ReadonlyMap<string, BoardDoc>;
  readonly applied: ReadonlySet<string>;
  readonly pages: number;
};

export type BoardOp =
  | { op: "ADD"; opId: string; element: Omit<BoardDoc, "state" | "annotations" | "layer"> & Partial<Pick<BoardDoc, "layer">> }
  | { op: "UPDATE"; opId: string; id: string; patch: Partial<Pick<BoardDoc, "content" | "concept" | "region" | "layer">> }
  | { op: "MOVE"; opId: string; id: string; page: number; zone: number; y: number; width?: number; height?: number }
  | { op: "ANNOTATE"; opId: string; id: string; annotation: { id: string; text: string } }
  | { op: "ANIMATE"; opId: string; id: string; animation: string }
  | { op: "ARCHIVE"; opId: string; id: string }
  | { op: "REMOVE"; opId: string; id: string }
  | { op: "NEW_PAGE"; opId: string }
  | { op: "RESET"; opId: string; owner: string };

const UNREMOVABLE = new Set<BoardDoc["type"]>(["title", "science", "sketch", "image", "diagram", "plot", "table", "question"]);

export function createBoard(owner: string): BoardState {
  return { owner, elements: new Map(), applied: new Set(), pages: 1 };
}

const withElement = (state: BoardState, doc: BoardDoc, opId: string): BoardState => {
  const elements = new Map(state.elements);
  elements.set(doc.id, doc);
  return { ...state, elements, applied: new Set(state.applied).add(opId), pages: Math.max(state.pages, doc.page + 1) };
};

export function applyBoardOp(state: BoardState, op: BoardOp): BoardState {
  if (state.applied.has(op.opId)) return state;
  const done = (next: BoardState) => ({ ...next, applied: new Set(next.applied).add(op.opId) });
  switch (op.op) {
    case "ADD": {
      const existing = state.elements.get(op.element.id);
      // Idempotent: the same id never creates a second element, and never moves the existing one.
      if (existing) return withElement(state, { ...existing, content: op.element.content }, op.opId);
      return withElement(state, { ...op.element, layer: op.element.layer ?? 0, state: "visible", annotations: [] }, op.opId);
    }
    case "RESET":
      // The one global erase: only the owning class can ask for it.
      return op.owner === state.owner ? { ...createBoard(state.owner), applied: new Set([op.opId]) } : done(state);
    case "NEW_PAGE":
      return done({ ...state, pages: state.pages + 1 });
  }
  const target = state.elements.get(op.id);
  if (!target) return done(state);
  switch (op.op) {
    case "UPDATE": return withElement(state, { ...target, ...op.patch }, op.opId);
    case "MOVE": return withElement(state, { ...target, page: op.page, zone: op.zone, y: op.y, width: op.width ?? target.width, height: op.height ?? target.height }, op.opId);
    case "ANNOTATE": return withElement(state, { ...target, annotations: target.annotations.some((item) => item.id === op.annotation.id) ? target.annotations : [...target.annotations, op.annotation] }, op.opId);
    case "ANIMATE": return withElement(state, { ...target, animation: op.animation }, op.opId);
    case "ARCHIVE": return withElement(state, { ...target, state: "archived" }, op.opId);
    case "REMOVE": return UNREMOVABLE.has(target.type) ? done(state) : withElement(state, { ...target, state: "removed" }, op.opId);
  }
}

/** What is painted now: the main composition (archived and removed stay in the history). */
export const visibleElements = (state: BoardState): BoardDoc[] => [...state.elements.values()].filter((item) => item.state === "visible");
/** Everything ever built, in insertion order: the class memory. */
export const boardHistory = (state: BoardState): BoardDoc[] => [...state.elements.values()];
