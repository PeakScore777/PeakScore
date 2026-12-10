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
  span: 1 | 2;
  /** Top inside the page, px. */
  y: number;
  /** Measured height (px); 0 until the browser measured it. */
  height: number;
  /** Space promised at placement (estimate or a whole question); the stack never shrinks below it. */
  reserved: number;
  /** Closed stacks (drawings, finished questions) take no more notes. */
  closed?: boolean;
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

export function placeStack(stacks: readonly BoardStack[], request: PlacementRequest, geometry: BoardGeometry): { page: number; zone: number; span: 1 | 2; y: number; height: number } {
  const { zones, pageHeight, gap } = geometry;
  const tryPage = (page: number) => {
    let best: { zone: number; span: 1 | 2; y: number; height: number } | null = null;
    const consider = (zone: number, span: 1 | 2, height: number) => {
      let y = 0;
      for (let offset = 0; offset < span; offset += 1) y = Math.max(y, zoneSkyline(stacks, page, zone + offset, gap));
      if (y + height > pageHeight && !(y === 0 && height > pageHeight)) return;
      if (!best || y < best.y || (y === best.y && zone < best.zone)) best = { zone, span, y, height };
    };
    if (request.preferWide && zones >= 2 && request.wideHeight) {
      for (let zone = 0; zone + 1 < zones; zone += 1) consider(zone, 2, request.wideHeight);
      if (best) return best;
    }
    for (let zone = 0; zone < zones; zone += 1) consider(zone, 1, request.height);
    return best;
  };
  for (let page = Math.max(0, request.currentPage); ; page += 1) {
    const found = tryPage(page) as { zone: number; span: 1 | 2; y: number; height: number } | null;
    if (found) return { page, ...found };
    // An empty page always takes the piece (a very tall piece starts at its top).
    if (page > request.currentPage + 50) return { page, zone: 0, span: 1, y: 0, height: request.height };
  }
}

/**
 * Reading order: a piece placed directly under `anchor`, in the anchor's own
 * zone(s), starting at its real bottom (measured or promised). Used for the
 * opening of a class (title → theory → drawing, or title → drawing → theory)
 * and for the notes that explain a drawing, so the first illustration is
 * never sent to whichever zone happens to be emptiest. Returns null when it
 * does not fit there (then the general organizer decides).
 */
export function placeBelow(stacks: readonly BoardStack[], anchor: BoardStack, height: number, geometry: BoardGeometry): { page: number; zone: number; span: 1 | 2; y: number; height: number } | null {
  const used = Math.max(anchor.height, anchor.reserved);
  const y = anchor.y + used + (used ? geometry.gap : 0);
  if (y + height > geometry.pageHeight) return null;
  const candidate: BoardStack = { id: "candidate", page: anchor.page, zone: anchor.zone, span: anchor.span, y, height, reserved: height };
  if (stacks.some((other) => other.id !== anchor.id && stacksOverlap(candidate, other, geometry.gap))) return null;
  return { page: anchor.page, zone: anchor.zone, span: anchor.span as 1 | 2, y, height };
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
