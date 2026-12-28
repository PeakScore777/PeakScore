/**
 * Spatial organizer for the OmegaX board.
 *
 * The board is a wide surface with three work zones on desktop (left, centre,
 * right), but they are NOT columns filled in a fixed order. Content lives in
 * "stacks": a note and the notes that continue it, a drawing, or a whole
 * Saber 11 question. Each stack has a real position (page, zone, y) and a
 * real size (measured in the browser once rendered). Before a new stack is
 * placed the organizer checks the free space of every zone on the page the
 * student is looking at:
 *
 *  - a continuation goes right below the stack it continues when it fits;
 *  - otherwise the zone with the highest free spot wins (top-left first on
 *    ties), so a class naturally goes left → centre → back down the left →
 *    right, depending on what each piece needs;
 *  - a large drawing takes two zones only when a pair really has room;
 *    otherwise it is drawn in one zone (no reserved, empty columns);
 *  - a new page is used only when nothing fits on the current one.
 *
 * Placed stacks never move. Pure (no DOM), so it is unit-tested.
 */

export type BoardStack = {
  id: string;
  page: number;
  zone: number;
  span: 1 | 2 | 3;
  /** Top inside the page, px. */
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
  zones: number;
  /** Usable height of one page (px). */
  pageHeight: number;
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
  /** With preferWide: never fall back to a one-zone cell (painted art waits for a page with room for the wide slot). */
  wideOnly?: boolean;
  /** Zones a wide piece takes (2 by default; 3 for a historical map or a long timeline on a very wide screen). */
  wideSpan?: 2 | 3;
  /** Page the student is looking at: placement stays there when it can. */
  currentPage: number;
};

export function stackBottom(stack: BoardStack, gap: number): number {
  return stack.y + Math.max(stack.height, stack.reserved) + gap;
}

function covers(stack: BoardStack, zone: number): boolean {
  return zone >= stack.zone && zone < stack.zone + stack.span;
}

/** Lowest free y of a zone on a page (skyline). */
export function zoneSkyline(stacks: readonly BoardStack[], page: number, zone: number, gap: number): number {
  let bottom = 0;
  for (const stack of stacks) if (stack.page === page && covers(stack, zone)) bottom = Math.max(bottom, stackBottom(stack, gap));
  return bottom;
}

/** Whether a stack still has room below it for `height` without reaching the next stack or the page end. */
export function canAppend(stacks: readonly BoardStack[], stack: BoardStack, height: number, geometry: BoardGeometry): boolean {
  if (stack.closed) return false;
  // The stack's real bottom is the larger of what was measured and what was
  // promised: right after the title renders its height may still read 0,
  // and a note placed at "y + 0" would land on top of the title.
  const used = Math.max(stack.height, stack.reserved);
  const top = stack.y + used + (used ? geometry.gap : 0);
  const bottom = top + height;
  if (bottom > geometry.pageHeight) return false;
  // Nothing placed later may sit in the way below it.
  return !stacks.some((other) => other !== stack && other.page === stack.page
    && other.zone < stack.zone + stack.span && stack.zone < other.zone + other.span
    && other.y >= stack.y && other.y < bottom + geometry.gap);
}

export function placeStack(stacks: readonly BoardStack[], request: PlacementRequest, geometry: BoardGeometry): { page: number; zone: number; span: 1 | 2 | 3; y: number; height: number } {
  const { zones, pageHeight, gap } = geometry;
  const tryPage = (page: number) => {
    let best: { zone: number; span: 1 | 2 | 3; y: number; height: number } | null = null;
    const consider = (zone: number, span: 1 | 2 | 3, height: number) => {
      let y = 0;
      for (let offset = 0; offset < span; offset += 1) y = Math.max(y, zoneSkyline(stacks, page, zone + offset, gap));
      if (y + height > pageHeight && !(y === 0 && height > pageHeight)) return;
      if (!best || y < best.y || (y === best.y && zone < best.zone)) best = { zone, span, y, height };
    };
    if (request.preferWide && zones >= 2 && request.wideHeight) {
      const wideSpan = Math.min(zones, request.wideSpan ?? 2) as 2 | 3;
      for (let zone = 0; zone + wideSpan <= zones; zone += 1) consider(zone, wideSpan, request.wideHeight);
      if (best) return best;
      // A painted piece never settles for a half-width cell: it waits for a page where it fits full width.
      if (request.wideOnly) return null;
    }
    for (let zone = 0; zone < zones; zone += 1) consider(zone, 1, request.height);
    return best;
  };
  for (let page = Math.max(0, request.currentPage); ; page += 1) {
    const found = tryPage(page) as { zone: number; span: 1 | 2 | 3; y: number; height: number } | null;
    if (found) return { page, ...found };
    // An empty page always takes the piece (a very tall piece starts at its top).
    if (page > request.currentPage + 50) return { page, zone: 0, span: 1, y: 0, height: request.height };
  }
}

/**
 * A NEW SUBTOPIC opens its own column, like Studdy: the column right after
 * the last one used on the board (the next screen when the current one is
 * full), at the top. "newcol" alone only released the current stack and the
 * organizer often put the next subtopic UNDER the previous one, piling every
 * idea into one column. The camera then slides one column to it.
 */
export function placeInFreshColumn(stacks: readonly BoardStack[], height: number, geometry: BoardGeometry): { page: number; zone: number; span: 1 | 2 | 3; y: number; height: number } {
  let last = -1;
  for (const stack of stacks) last = Math.max(last, stack.page * geometry.zones + stack.zone + (stack.span - 1));
  const index = last + 1;
  return { page: Math.floor(index / geometry.zones), zone: index % geometry.zones, span: 1, y: 0, height: Math.min(height, geometry.pageHeight) };
}

/**
 * Reading order: a piece placed directly under `anchor`, in the anchor's own
 * zone(s), starting at its real bottom (measured or promised). Used for the
 * opening of a class (title → theory → drawing, or title → drawing → theory)
 * and for the notes that explain a drawing, so the first illustration is
 * never sent to whichever zone happens to be emptiest. Returns null when it
 * does not fit there (then the general organizer decides).
 */
export function placeBelow(stacks: readonly BoardStack[], anchor: BoardStack, height: number, geometry: BoardGeometry, span: 1 | 2 | 3 = anchor.span): { page: number; zone: number; span: 1 | 2 | 3; y: number; height: number } | null {
  const used = Math.max(anchor.height, anchor.reserved);
  const y = anchor.y + used + (used ? geometry.gap : 0);
  if (y + height > geometry.pageHeight) return null;
  // Widening keeps the LEFT edge on the anchor's zone: the piece grows to the
  // right, so the reading order never shifts sideways.
  if (anchor.zone + span > geometry.zones) return null;
  const candidate: BoardStack = { id: "candidate", page: anchor.page, zone: anchor.zone, span, y, height, reserved: height };
  if (stacks.some((other) => other.id !== anchor.id && stacksOverlap(candidate, other, geometry.gap))) return null;
  return { page: anchor.page, zone: anchor.zone, span, y, height };
}

/**
 * The opening drawing in reading order. placeBelow alone returned null when
 * the picture did not fit under the theory (title + a few notes + a 4:3
 * picture is taller than a 1366×768 page), and openStack then fell back to
 * placeStack, which picked the emptiest zone at the top of the SAME page:
 * the drawing jumped to the centre/right, beside the theory instead of under
 * it. Now, in order:
 *  1. full size right under the anchor;
 *  2. a smaller slot in the room left under it, if that is still a real
 *     drawing (at least `minHeight` and 55 % of the requested height);
 *  3. the top of the next page, in the anchor's zone — continuing downward,
 *     never sideways.
 */
export function placeInReadingOrder(stacks: readonly BoardStack[], anchor: BoardStack, height: number, geometry: BoardGeometry, minHeight = 220, wide?: { height: number; preferred: boolean; span?: 2 | 3 }): { page: number; zone: number; span: 1 | 2 | 3; y: number; height: number } {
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
  const room = geometry.pageHeight - top;
  // A drawing that deserves two zones is never squeezed into a small single
  // slot: it takes the room left (if that is nearly its full size) or the top
  // of the next page, where it can be drawn big.
  if (wide?.preferred && geometry.zones >= 2 && anchor.span === 1 && room >= Math.round(wide.height * 0.85)) {
    const fittedWide = placeBelow(stacks, anchor, room, geometry, wideSpan);
    if (fittedWide) return fittedWide;
  }
  // On a phone (one zone) the same rule holds: a drawing that must be big goes to the top of the next page instead of a leftover strip.
  if (!wide?.preferred && room >= Math.max(minHeight, Math.round(height * 0.55))) {
    const fitted = placeBelow(stacks, anchor, room, geometry);
    if (fitted) return fitted;
  }
  for (let page = anchor.page + 1; ; page += 1) {
    const y = zoneSkyline(stacks, page, anchor.zone, geometry.gap);
    // Three zones start at the first one; two keep the anchor's zone.
    const zone = Math.max(0, Math.min(anchor.zone, geometry.zones - wideSpan));
    if (wide?.preferred && geometry.zones >= 2 && zone + wideSpan <= geometry.zones) {
      const wideY = Math.max(...Array.from({ length: wideSpan }, (_, i) => zoneSkyline(stacks, page, zone + i, geometry.gap)));
      if (wideY + wide.height <= geometry.pageHeight || wideY === 0) {
        return { page, zone, span: wideSpan, y: wideY, height: Math.min(wide.height, geometry.pageHeight) };
      }
    }
    const fits = y + height <= geometry.pageHeight || y === 0;
    if (fits) return { page, zone: anchor.zone, span: anchor.span, y, height: Math.min(height, geometry.pageHeight) };
    if (page > anchor.page + 50) return { page, zone: anchor.zone, span: 1, y: 0, height };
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

/** Last page that holds content. */
export function lastBoardPage(stacks: readonly BoardStack[]): number {
  return stacks.reduce((page, stack) => Math.max(page, stack.page), 0);
}

/** No two stacks overlap (used by tests and as a runtime guard). */
export function stacksOverlap(a: BoardStack, b: BoardStack, gap = 0): boolean {
  if (a.page !== b.page) return false;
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
 * never more than 72 % of the page.
 */
export function drawingHeight(stack: BoardStack, usableHeight: number): number {
  // A piece that carries its own explanation (map with panel, timeline, stage of mitosis) uses its slot to the last pixel.
  if (stack.whole && stack.reserved > 0) return Math.min(usableHeight, stack.reserved);
  const cap = Math.round(usableHeight * 0.72);
  // A slot the budget rule made taller (up to 90 % of the page) is honoured by the drawing.
  return stack.closed && !stack.question && stack.reserved > 0 ? Math.min(Math.round(usableHeight * 0.9), Math.max(160, stack.reserved - 36)) : cap;
}

export type BoardRegionName = "header" | "kept" | "main" | "explain" | "notes" | "question";

/**
 * Which semantic region an element belongs to. The layout engine, not the
 * model, decides where it goes from this: illustrations are the MAIN region,
 * the spoken-idea notes EXPLAIN it, short marks are NOTES, one question is the
 * ACTIVE question, the title is the HEADER, and whatever sits on an earlier
 * page is KEPT context.
 */
export function regionOf(item: { kind: string; style?: string; group?: string }, stackPage: number, currentPage: number): BoardRegionName {
  if (item.kind === "title") return "header";
  if (item.group || item.style === "question") return "question";
  if (stackPage < currentPage) return "kept";
  if (["science", "sketch", "image", "plot", "incline", "map", "chart", "diagram", "table"].includes(item.kind)) return "main";
  if (item.style === "warn" || item.style === "trick" || item.style === "quote") return "notes";
  return "explain";
}

/** Share of the page area each region takes (design budget check, in 0–1). */
export function regionBudget(stacks: readonly BoardStack[], regionOfStack: (stack: BoardStack) => BoardRegionName, geometry: { zones: number; pageHeight: number; columnWidth: number; columnGap: number }, page: number): Record<BoardRegionName, number> & { free: number } {
  const total = geometry.zones * geometry.columnWidth * geometry.pageHeight;
  const share: Record<BoardRegionName, number> = { header: 0, kept: 0, main: 0, explain: 0, notes: 0, question: 0 };
  for (const stack of stacks) {
    if (stack.page !== page) continue;
    const width = geometry.columnWidth * stack.span + geometry.columnGap * (stack.span - 1);
    share[regionOfStack(stack)] += (width * Math.max(stack.height, stack.reserved)) / total;
  }
  const used = Object.values(share).reduce((a, b) => a + b, 0);
  return { ...share, free: Math.max(0, 1 - used) };
}

/**
 * The budget rule, applied by the engine when it sizes a new drawing: a visual
 * concept's illustration should take about 40–55 % of the page. If the page's
 * main region is below 40 %, the drawing gets a taller slot (up to 90 % of the
 * page) instead of the default 72 %; secondary content never shrinks it. The
 * share is the main region's area on `page` as a fraction of the usable page.
 */
export function drawingCapFraction(mainShare: number): number {
  if (mainShare >= 0.4) return 0.72;
  return Math.min(0.9, 0.72 + (0.4 - mainShare) * 0.5);
}

/** Share of a page that drawings take (stacks holding a drawing), from the stacks and the ids of those that hold one. */
export function mainShareOfPage(stacks: readonly BoardStack[], drawingStackIds: ReadonlySet<string>, geometry: { zones: number; pageHeight: number; columnWidth: number; columnGap: number }, page: number): number {
  const total = geometry.zones * geometry.columnWidth * geometry.pageHeight;
  let area = 0;
  for (const stack of stacks) {
    if (stack.page !== page || !drawingStackIds.has(stack.id)) continue;
    const width = geometry.columnWidth * stack.span + geometry.columnGap * (stack.span - 1);
    area += width * Math.max(stack.height, stack.reserved);
  }
  return area / total;
}

/** First column of a page (pages are `zones` columns wide). */
export const pageFirstColumn = (page: number, zones: number) => page * zones;

/** Page a scroll position shows (the page whose first column is nearest the left edge). */
export function pageAtScroll(scrollLeft: number, pitch: number, zones: number): number {
  return Math.max(0, Math.round(scrollLeft / Math.max(1, pitch * zones)));
}
