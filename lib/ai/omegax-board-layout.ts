/**
 * Spatial organizer for the OmegaX board: ONE continuous whiteboard. There are no pages.
 *
 * The board is as tall as the screen and grows to the right without end, column after column, like a teacher who walks along a long
 * whiteboard. Content lives in "stacks": a note and the notes that continue it, a drawing, or a whole Saber 11 question. Each stack
 * has a real position (column, y) and a real size (measured in the browser once rendered):
 *
 *  - a continuation goes right below the stack it continues when it fits;
 *  - otherwise the highest free spot among the newest columns wins (left first on ties);
 *  - when nothing fits there, the next column to the right is used: nothing is cleared, nothing is left behind blank;
 *  - a large drawing takes two columns when it can.
 *
 * Placed stacks never move. The camera slides over the board. Pure (no DOM), so it is unit-tested.
 */

export type BoardStack = {
  id: string;
  /** Column of the board: 0 is the first one, and there is no last one. */
  zone: number;
  span: 1 | 2 | 3;
  /** Top inside the column, px. */
  y: number;
  /** Measured height (px); 0 until the browser measured it. */
  height: number;
  /** Space promised at placement (estimate or a whole question); the stack never shrinks below it. */
  reserved: number;
  /** Closed stacks (drawings, finished questions) take no more notes. */
  closed?: boolean;
  /** The piece carries its own explanation (map with panel, timeline, mitosis stage): it uses the slot to the last pixel. */
  whole?: boolean;
  /** A Saber 11 question: its context, stem and options stay together here. */
  question?: string;
};

export type BoardGeometry = {
  /** Columns that fit on the screen at once. */
  zones: number;
  /** Usable height of the board (px). */
  boardHeight: number;
  /** Vertical gap between stacks (px). */
  gap: number;
};

export type PlacementRequest = {
  /** Height of the piece in one zone (px). */
  height: number;
  /** Height when drawn across two zones, if it may go wide. */
  wideHeight?: number;
  /** Prefer two zones when a pair has room (large drawings, long questions). */
  preferWide?: boolean;
  /** With preferWide: never fall back to a one-zone cell (painted art goes to the first columns with room for the wide slot). */
  wideOnly?: boolean;
  /** Zones a wide piece takes (2 by default; 3 for a historical map or a long timeline on a very wide screen). */
  wideSpan?: 2 | 3;
};

export function stackBottom(stack: BoardStack, gap: number): number {
  return stack.y + Math.max(stack.height, stack.reserved) + gap;
}

function covers(stack: BoardStack, zone: number): boolean {
  return zone >= stack.zone && zone < stack.zone + stack.span;
}

/** Last column that holds something. */
export function lastColumn(stacks: readonly BoardStack[]): number {
  return stacks.reduce((last, stack) => Math.max(last, stack.zone + stack.span - 1), 0);
}

/** First of the newest columns, the ones that fit together on the screen. */
export const newestFrom = (stacks: readonly BoardStack[], zones: number): number => Math.max(0, lastColumn(stacks) - zones + 1);

/** Lowest free y of a column (skyline). */
export function zoneSkyline(stacks: readonly BoardStack[], zone: number, gap: number): number {
  let bottom = 0;
  for (const stack of stacks) if (covers(stack, zone)) bottom = Math.max(bottom, stackBottom(stack, gap));
  return bottom;
}

/** Whether a stack still has room below it for `height` without reaching the next stack or the bottom of the board. */
export function canAppend(stacks: readonly BoardStack[], stack: BoardStack, height: number, geometry: BoardGeometry): boolean {
  if (stack.closed) return false;
  // The stack's real bottom is the larger of what was measured and what was
  // promised: right after the title renders its height may still read 0,
  // and a note placed at "y + 0" would land on top of the title.
  const used = Math.max(stack.height, stack.reserved);
  const top = stack.y + used + (used ? geometry.gap : 0);
  const bottom = top + height;
  if (bottom > geometry.boardHeight) return false;
  // Nothing placed later may sit in the way below it.
  return !stacks.some((other) => other !== stack
    && other.zone < stack.zone + stack.span && stack.zone < other.zone + other.span
    && other.y >= stack.y && other.y < bottom + geometry.gap);
}

export type Placement = { zone: number; span: 1 | 2 | 3; y: number; height: number };

export function placeStack(stacks: readonly BoardStack[], request: PlacementRequest, geometry: BoardGeometry): Placement {
  const { zones, boardHeight, gap } = geometry;
  const from = newestFrom(stacks, zones), until = Math.max(from + zones - 1, lastColumn(stacks));
  const at = (zone: number, span: 1 | 2 | 3, height: number): Placement | null => {
    let y = 0;
    for (let offset = 0; offset < span; offset += 1) y = Math.max(y, zoneSkyline(stacks, zone + offset, gap));
    // An empty column always takes the piece (a very tall piece starts at its top).
    return y + height > boardHeight && y > 0 ? null : { zone, span, y, height };
  };
  const highest = (span: 1 | 2 | 3, height: number): Placement | null => {
    let best: Placement | null = null;
    for (let zone = from; zone + span - 1 <= until; zone += 1) { const spot = at(zone, span, height); if (spot && (!best || spot.y < best.y)) best = spot; }
    return best;
  };
  /** Nothing on screen: the board goes on to the right. */
  const onwards = (span: 1 | 2 | 3, height: number): Placement => {
    for (let zone = Math.max(from, until - span + 2); ; zone += 1) { const spot = at(zone, span, height); if (spot) return spot; }
  };
  if (request.preferWide && zones >= 2 && request.wideHeight) {
    const span = Math.min(zones, request.wideSpan ?? 2) as 2 | 3;
    const wide = highest(span, request.wideHeight);
    if (wide) return wide;
    // A painted piece never settles for a half-width cell.
    if (request.wideOnly) return onwards(span, request.wideHeight);
  }
  return highest(1, request.height) ?? onwards(1, request.height);
}

/**
 * The stack a new subtopic can continue under: the lowest piece of the last column in use, when at least `share` of the board's
 * height is still free there. Null: the subtopic opens the next column. (A single heading per column left half of the board blank.)
 */
export function roomBelowNewest(stacks: readonly BoardStack[], share: number, geometry: BoardGeometry): BoardStack | null {
  if (!stacks.length) return null;
  const last = lastColumn(stacks), here = stacks.filter((stack) => stack.zone <= last && last < stack.zone + stack.span);
  const lowest = here.reduce((low, stack) => (stackBottom(stack, 0) > stackBottom(low, 0) ? stack : low), here[0]);
  // Under a drawing of several columns the text would start at its left edge, far from the last column.
  return lowest.span === 1 && !lowest.question && geometry.boardHeight - stackBottom(lowest, 0) - geometry.gap >= geometry.boardHeight * share ? lowest : null;
}

/**
 * A NEW SUBTOPIC opens its own column, like Studdy: the one right after the last used, at the top. "newcol" alone only released the
 * current stack and the organizer often put the next subtopic UNDER the previous one. The camera then slides one column to it.
 */
export function placeInFreshColumn(stacks: readonly BoardStack[], height: number, geometry: BoardGeometry): Placement {
  return { zone: stacks.length ? lastColumn(stacks) + 1 : 0, span: 1, y: 0, height: Math.min(height, geometry.boardHeight) };
}

/**
 * Reading order: a piece placed directly under `anchor`, in the anchor's own
 * zone(s), starting at its real bottom (measured or promised). Used for the
 * opening of a class (title → theory → drawing, or title → drawing → theory)
 * and for the notes that explain a drawing, so the first illustration is
 * never sent to whichever zone happens to be emptiest. Returns null when it
 * does not fit there (then the general organizer decides).
 */
export function placeBelow(stacks: readonly BoardStack[], anchor: BoardStack, height: number, geometry: BoardGeometry, span: 1 | 2 | 3 = anchor.span): Placement | null {
  const used = Math.max(anchor.height, anchor.reserved);
  const y = anchor.y + used + (used ? geometry.gap : 0);
  if (y + height > geometry.boardHeight) return null;
  // Widening keeps the LEFT edge on the anchor's column: the piece grows to the right.
  if (span > geometry.zones) return null;
  const candidate: BoardStack = { id: "candidate", zone: anchor.zone, span, y, height, reserved: height };
  if (stacks.some((other) => other.id !== anchor.id && stacksOverlap(candidate, other, geometry.gap))) return null;
  return { zone: anchor.zone, span, y, height };
}

/**
 * The opening drawing in reading order:
 *  1. full size right under the anchor;
 *  2. a smaller slot in the room left under it, if that is still a real drawing (at least `minHeight` and 55 % of what was asked);
 *  3. the top of the next free column to the right.
 */
export function placeInReadingOrder(stacks: readonly BoardStack[], anchor: BoardStack, height: number, geometry: BoardGeometry, minHeight = 220, wide?: { height: number; preferred: boolean; span?: 2 | 3 }): Placement {
  const wideSpan = Math.min(geometry.zones, wide?.span ?? 2) as 2 | 3;
  // A drawing worth seeing big takes two zones FIRST, growing rightwards from
  // the theory it belongs to: placeBelow used to copy the anchor's span, so a
  // cell or an organ stayed as wide as one text column on a huge screen.
  if (wide?.preferred && geometry.zones >= 2 && anchor.span === 1) {
    const widened = placeBelow(stacks, anchor, wide.height, geometry, wideSpan);
    if (widened) return widened;
  }
  const full = placeBelow(stacks, anchor, height, geometry);
  if (full) return full;
  const used = Math.max(anchor.height, anchor.reserved);
  const top = anchor.y + used + (used ? geometry.gap : 0);
  const room = geometry.boardHeight - top;
  // A drawing that deserves two zones is never squeezed into a small single
  // slot: it takes the room left (if that is nearly its full size) or the top
  // of the next columns, where it can be drawn big.
  if (wide?.preferred && geometry.zones >= 2 && anchor.span === 1 && room >= Math.round(wide.height * 0.85)) {
    const fittedWide = placeBelow(stacks, anchor, room, geometry, wideSpan);
    if (fittedWide) return fittedWide;
  }
  // On a phone (one zone) the same rule holds: a drawing that must be big goes to the next column instead of a leftover strip.
  if (!wide?.preferred && room >= Math.max(minHeight, Math.round(height * 0.55))) {
    const fitted = placeBelow(stacks, anchor, room, geometry);
    if (fitted) return fitted;
  }
  const span = wide?.preferred && geometry.zones >= 2 ? wideSpan : anchor.span;
  const asked = wide?.preferred && geometry.zones >= 2 ? wide.height : height;
  for (let zone = anchor.zone + anchor.span; ; zone += 1) {
    const y = Math.max(...Array.from({ length: span }, (_, offset) => zoneSkyline(stacks, zone + offset, geometry.gap)));
    if (y === 0 || y + asked <= geometry.boardHeight) return { zone, span, y, height: Math.min(asked, geometry.boardHeight) };
  }
}

/**
 * Board columns for a screen width: three on a large desktop (≥ ~1650 px,
 * like Studdy at 1920), two on laptops and tablets, one on phones. Columns
 * are at least 480 px (a readable line of marker handwriting) and capped at a
 * readable measure; text size never changes.
 */
export function boardColumns(width: number): { zones: number; columnWidth: number; columnGap: number; sidePadding: number } {
  if (width < 768) {
    const columnWidth = Math.round(Math.max(280, Math.min(560, width * 0.9)));
    return { zones: 1, columnWidth, columnGap: 28, sidePadding: Math.max(12, Math.round((width - columnWidth) / 2)) };
  }
  const gap = width < 1100 ? 36 : 56;
  const padding = width < 1100 ? 24 : 48;
  const available = width - padding * 2;
  const MAX = 680;
  const third = (available - gap * 2) / 3;
  // Three columns as soon as each one still holds a readable line (Studdy
  // shows three at 1920 px). Two wide columns at 1920 left a lot of board blank.
  const zones = third >= 480 ? 3 : 2;
  const columnWidth = Math.round(Math.min(MAX, (available - gap * (zones - 1)) / zones));
  const used = columnWidth * zones + gap * (zones - 1);
  return { zones, columnWidth, columnGap: gap, sidePadding: Math.round((width - used) / 2) };
}

/** No two stacks overlap (used by tests and as a runtime guard). */
export function stacksOverlap(a: BoardStack, b: BoardStack, gap = 0): boolean {
  if (!(a.zone < b.zone + b.span && b.zone < a.zone + a.span)) return false;
  const aBottom = a.y + Math.max(a.height, a.reserved);
  const bBottom = b.y + Math.max(b.height, b.reserved);
  return a.y < bBottom + gap && b.y < aBottom + gap && !(aBottom <= b.y || bBottom <= a.y);
}

/**
 * Reading time a Saber 11 question needs before its clock starts: about
 * 200 words per minute for the text and the options, never under 8 s or
 * over 60 s.
 */
export function questionReadingMs(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.min(60_000, Math.max(8_000, Math.round((words / 200) * 60_000)));
}

/**
 * Height a drawing may use in its stack: its reserved slot (the loading
 * surface and the final picture share it, so nothing moves when it arrives),
 * never more than 72 % of the board.
 */
export function drawingHeight(stack: BoardStack, usableHeight: number): number {
  // A piece that carries its own explanation (map with panel, timeline, stage of mitosis) uses its slot to the last pixel.
  if (stack.whole && stack.reserved > 0) return Math.min(usableHeight, stack.reserved);
  const cap = Math.round(usableHeight * 0.72);
  // A slot the budget rule made taller (up to 90 % of the board) is honoured by the drawing.
  return stack.closed && !stack.question && stack.reserved > 0 ? Math.min(Math.round(usableHeight * 0.9), Math.max(160, stack.reserved - 36)) : cap;
}

export type BoardRegionName = "header" | "kept" | "main" | "explain" | "notes" | "question";

/**
 * Which semantic region an element belongs to. The layout engine, not the
 * model, decides where it goes from this: illustrations are the MAIN region,
 * the spoken-idea notes EXPLAIN it, short marks are NOTES, one question is the
 * ACTIVE question, the title is the HEADER, and what the camera already
 * left behind is KEPT context.
 */
export function regionOf(item: { kind: string; style?: string; group?: string }, behind: boolean): BoardRegionName {
  if (item.kind === "title") return "header";
  if (item.group || item.style === "question") return "question";
  if (behind) return "kept";
  if (["science", "sketch", "image", "plot", "incline", "map", "chart", "diagram", "table"].includes(item.kind)) return "main";
  if (item.style === "warn" || item.style === "trick" || item.style === "quote") return "notes";
  return "explain";
}

/** Share of the screen, from column `from`, that each region takes (design budget check, in 0–1). */
export function regionBudget(stacks: readonly BoardStack[], regionOfStack: (stack: BoardStack) => BoardRegionName, geometry: { zones: number; boardHeight: number; columnWidth: number; columnGap: number }, from: number): Record<BoardRegionName, number> & { free: number } {
  const total = geometry.zones * geometry.columnWidth * geometry.boardHeight;
  const share: Record<BoardRegionName, number> = { header: 0, kept: 0, main: 0, explain: 0, notes: 0, question: 0 };
  for (const stack of stacks) {
    if (stack.zone + stack.span <= from || stack.zone >= from + geometry.zones) continue;
    const width = geometry.columnWidth * stack.span + geometry.columnGap * (stack.span - 1);
    share[regionOfStack(stack)] += (width * Math.max(stack.height, stack.reserved)) / total;
  }
  const used = Object.values(share).reduce((a, b) => a + b, 0);
  return { ...share, free: Math.max(0, 1 - used) };
}

/**
 * The budget rule, applied by the engine when it sizes a new drawing: a visual
 * concept's illustration should take about 40–55 % of the screen. If the
 * main region is below 40 %, the drawing gets a taller slot (up to 90 % of the
 * height) instead of the default 72 %; secondary content never shrinks it.
 */
export function drawingCapFraction(mainShare: number): number {
  if (mainShare >= 0.4) return 0.72;
  return Math.min(0.9, 0.72 + (0.4 - mainShare) * 0.5);
}

/** Share of the newest columns that drawings take (stacks holding a drawing), from the stacks and the ids of those that hold one. */
export function mainShareOfView(stacks: readonly BoardStack[], drawingStackIds: ReadonlySet<string>, geometry: { zones: number; boardHeight: number; columnWidth: number; columnGap: number }): number {
  const total = geometry.zones * geometry.columnWidth * geometry.boardHeight;
  const from = newestFrom(stacks, geometry.zones);
  let area = 0;
  for (const stack of stacks) {
    if (stack.zone + stack.span <= from || !drawingStackIds.has(stack.id)) continue;
    const width = geometry.columnWidth * stack.span + geometry.columnGap * (stack.span - 1);
    area += width * Math.max(stack.height, stack.reserved);
  }
  return area / total;
}

/** First column in view for a scroll position (board px). */
export const columnAtScroll = (x: number, pitch: number): number => Math.max(0, Math.round(x / Math.max(1, pitch)));
