/**
 * The plan of the laboratory, in metres. Single source of truth: the 3D room
 * is BUILT from these props and the player (and Nemesis) COLLIDE with the very
 * same boxes, so what you see is what stops you.
 *
 * Axes: x to the right, y up, z toward the player's entrance (the board is on
 * the far wall, z = -ROOM.depth / 2).
 */
import type { AnchorId } from "./types";

export const ROOM = { width: 15, depth: 13, height: 5.4 } as const;
export const HALF = { x: ROOM.width / 2, z: ROOM.depth / 2 } as const;

export const TABLE = {
  /** The projection surface is 1.40 m above the floor. */
  topY: 1.4,
  centerX: 0,
  centerZ: -0.9,
  width: 3.9,
  depth: 2.2,
  thickness: 0.16,
} as const;

export const NEMESIS_HEIGHT = 1.69;

export const BOARD = {
  centerX: 0,
  centerY: 2.55,
  width: 7.16,
  height: 2.8,
  /** Face of the board (where it is drawn), a few cm off the wall. */
  z: -HALF.z + 0.16,
} as const;

export const PLAYER = {
  eyeHeight: 1.62,
  radius: 0.28,
  speed: 2.5,
  start: { x: 0.6, z: 4.9, yaw: 0 }, // looking toward -z (the table and the board)
} as const;

export type Prop = {
  id: string;
  kind:
    | "rack"
    | "cooler"
    | "console"
    | "column"
    | "table"
    | "crate"
    | "duct-riser"
    | "terminal"
    | "door-frame"
    | "pillar-light";
  x: number;
  z: number;
  /** Footprint (full width along x, full depth along z) before rotation. */
  w: number;
  d: number;
  h: number;
  /** Rotation around y, in quarter turns (0..3). */
  rot?: 0 | 1 | 2 | 3;
  /** false = decorative or too small to block. */
  solid?: boolean;
  variant?: number;
};

const RACK_W = 0.9;
const RACK_D = 0.95;

function racks(): Prop[] {
  // West wall: a bank of six racks facing the room (+x), with a gap for the service door.
  const zs = [-5.1, -3.9, -2.7, -0.5, 0.7, 1.9];
  return zs.map((z, i) => ({
    id: `rack-w${i}`,
    kind: "rack",
    x: -HALF.x + RACK_D / 2 + 0.12,
    z,
    w: RACK_D,
    d: RACK_W,
    h: 2.7,
    rot: 1,
    variant: i,
    solid: true,
  }));
}

function coolers(): Prop[] {
  return [-4.6, -2.8].map((z, i) => ({
    id: `cooler-e${i}`,
    kind: "cooler",
    x: HALF.x - 0.75,
    z,
    w: 1.1,
    d: 1.1,
    h: 3.1,
    variant: i,
    solid: true,
  }));
}

export const PROPS: Prop[] = [
  { id: "table", kind: "table", x: TABLE.centerX, z: TABLE.centerZ, w: TABLE.width, d: TABLE.depth, h: TABLE.topY, solid: true },
  ...racks(),
  ...coolers(),
  // consoles: two flank the board, two on the east side, all stand at waist height
  { id: "console-board-l", kind: "console", x: -3.1, z: -5.75, w: 1.9, d: 0.8, h: 1.05, variant: 0, solid: true },
  { id: "console-board-r", kind: "console", x: 3.1, z: -5.75, w: 1.9, d: 0.8, h: 1.05, variant: 1, solid: true },
  { id: "console-e1", kind: "console", x: HALF.x - 0.6, z: 0.9, w: 0.9, d: 1.9, h: 1.05, variant: 2, solid: true },
  { id: "console-e2", kind: "console", x: HALF.x - 0.6, z: 3.2, w: 0.9, d: 1.9, h: 1.05, variant: 3, solid: true },
  // structural columns (also carry the cable trays)
  { id: "col-nw", kind: "column", x: -HALF.x + 0.35, z: -HALF.z + 0.35, w: 0.7, d: 0.7, h: ROOM.height, solid: true },
  { id: "col-ne", kind: "column", x: HALF.x - 0.35, z: -HALF.z + 0.35, w: 0.7, d: 0.7, h: ROOM.height, solid: true },
  { id: "col-sw", kind: "column", x: -HALF.x + 0.35, z: HALF.z - 0.35, w: 0.7, d: 0.7, h: ROOM.height, solid: true },
  { id: "col-se", kind: "column", x: HALF.x - 0.35, z: HALF.z - 0.35, w: 0.7, d: 0.7, h: ROOM.height, solid: true },
  { id: "col-w", kind: "column", x: -HALF.x + 0.35, z: 3.4, w: 0.6, d: 0.6, h: ROOM.height, solid: true },
  { id: "col-e", kind: "column", x: HALF.x - 0.35, z: -0.9, w: 0.6, d: 0.6, h: ROOM.height, solid: true },
  // equipment crates near the south-west
  { id: "crate-1", kind: "crate", x: -5.9, z: 5.3, w: 1.1, d: 0.8, h: 0.9, solid: true },
  { id: "crate-2", kind: "crate", x: -5.0, z: 5.5, w: 0.7, d: 0.7, h: 0.6, solid: true },
  // analysis terminals by the entrance
  { id: "terminal-1", kind: "terminal", x: 4.9, z: 5.6, w: 0.9, d: 0.6, h: 1.2, solid: true },
];

/** The main door the player walks in through (south wall) and the sealed service door (east wall). */
export const DOORS = {
  main: { x: 0, z: HALF.z, width: 2.2, height: 3.1 },
  service: { x: HALF.x, z: 3.9, width: 1.8, height: 2.6 },
} as const;

export type Box = { minX: number; maxX: number; minZ: number; maxZ: number; id: string };

export function propBox(p: Prop, margin = 0): Box {
  const swap = p.rot === 1 || p.rot === 3;
  const hw = (swap ? p.d : p.w) / 2 + margin;
  const hd = (swap ? p.w : p.d) / 2 + margin;
  return { minX: p.x - hw, maxX: p.x + hw, minZ: p.z - hd, maxZ: p.z + hd, id: p.id };
}

export const COLLIDERS: Box[] = PROPS.filter((p) => p.solid !== false).map((p) => propBox(p));

/** Walkable limits for a body of the given radius: the walls. */
export function bounds(radius: number) {
  return { minX: -HALF.x + radius + 0.05, maxX: HALF.x - radius - 0.05, minZ: -HALF.z + radius + 0.05, maxZ: HALF.z - radius - 0.05 };
}

/** True when a circle at (x,z) with this radius overlaps a prop or leaves the room. */
export function blocked(x: number, z: number, radius: number, colliders: Box[] = COLLIDERS): boolean {
  const b = bounds(radius);
  if (x < b.minX || x > b.maxX || z < b.minZ || z > b.maxZ) return true;
  for (const box of colliders) {
    const cx = Math.max(box.minX, Math.min(x, box.maxX));
    const cz = Math.max(box.minZ, Math.min(z, box.maxZ));
    const dx = x - cx;
    const dz = z - cz;
    if (dx * dx + dz * dz < radius * radius) return true;
  }
  return false;
}

/**
 * Moves a circle by (dx,dz) and slides along what it hits: each axis is tried
 * alone, so walking diagonally into a wall keeps the parallel motion. Long
 * steps are split so a fast frame can never tunnel through a thin box.
 */
export function moveWithCollisions(
  pos: { x: number; z: number },
  dx: number,
  dz: number,
  radius: number,
  colliders: Box[] = COLLIDERS,
): { x: number; z: number; hit: boolean } {
  const length = Math.hypot(dx, dz);
  const steps = Math.max(1, Math.ceil(length / (radius * 0.5)));
  let x = pos.x;
  let z = pos.z;
  let hit = false;
  for (let i = 0; i < steps; i += 1) {
    const sx = dx / steps;
    const sz = dz / steps;
    if (!blocked(x + sx, z, radius, colliders)) x += sx;
    else if (sx !== 0) hit = true;
    if (!blocked(x, z + sz, radius, colliders)) z += sz;
    else if (sz !== 0) hit = true;
  }
  return { x, z, hit };
}

/** World positions Nemesis can stand on. Every one is outside every collider (tested). */
export const ANCHORS: Record<AnchorId, { x: number; y: number; z: number; yaw: number }> = {
  "table-top": { x: 0, y: TABLE.topY + 0.02, z: TABLE.centerZ, yaw: 0 },
  "table-side": { x: 2.75, y: 0, z: 0.55, yaw: -0.5 },
  "player-front": { x: 0.5, y: 0, z: 2.3, yaw: 0 },
  "board-front": { x: -3.55, y: 0, z: -4.35, yaw: 0.2 },
  "room-center": { x: 0, y: 0, z: 1.8, yaw: 0 },
};

/**
 * A path from one floor position to another that does not cross a prop:
 * straight when the way is clear, otherwise through the nearest of a few
 * waypoints around the table. Small on purpose: the room has one big obstacle.
 */
const WAYPOINTS: Array<[number, number]> = [
  [2.9, 1.1], [-2.9, 1.1], [2.9, -2.9], [-2.9, -2.9], [0, 1.4], [0, -3.2], [3.2, -0.9], [-3.2, -0.9],
];

function segmentClear(ax: number, az: number, bx: number, bz: number, radius: number, colliders: Box[]): boolean {
  const length = Math.hypot(bx - ax, bz - az);
  const steps = Math.max(2, Math.ceil(length / 0.1));
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    if (blocked(ax + (bx - ax) * t, az + (bz - az) * t, radius, colliders)) return false;
  }
  return true;
}

export function planPath(
  from: { x: number; z: number },
  to: { x: number; z: number },
  radius = 0.3,
  colliders: Box[] = COLLIDERS,
): Array<{ x: number; z: number }> {
  if (segmentClear(from.x, from.z, to.x, to.z, radius, colliders)) return [{ x: to.x, z: to.z }];
  let best: Array<{ x: number; z: number }> | null = null;
  let bestLength = Infinity;
  for (const [wx, wz] of WAYPOINTS) {
    if (blocked(wx, wz, radius, colliders)) continue;
    if (segmentClear(from.x, from.z, wx, wz, radius, colliders) && segmentClear(wx, wz, to.x, to.z, radius, colliders)) {
      const length = Math.hypot(wx - from.x, wz - from.z) + Math.hypot(to.x - wx, to.z - wz);
      if (length < bestLength) {
        bestLength = length;
        best = [{ x: wx, z: wz }, { x: to.x, z: to.z }];
      }
    }
  }
  if (best) return best;
  // two-waypoint detour as a last resort
  for (const [ax, az] of WAYPOINTS) for (const [bx, bz] of WAYPOINTS) {
    if (blocked(ax, az, radius, colliders) || blocked(bx, bz, radius, colliders)) continue;
    if (segmentClear(from.x, from.z, ax, az, radius, colliders) && segmentClear(ax, az, bx, bz, radius, colliders) && segmentClear(bx, bz, to.x, to.z, radius, colliders)) {
      const length = Math.hypot(ax - from.x, az - from.z) + Math.hypot(bx - ax, bz - az) + Math.hypot(to.x - bx, to.z - bz);
      if (length < bestLength) {
        bestLength = length;
        best = [{ x: ax, z: az }, { x: bx, z: bz }, { x: to.x, z: to.z }];
      }
    }
  }
  return best ?? [{ x: to.x, z: to.z }];
}

/** World position on the board face for a point in board units (1600 x 626). */
export function boardToWorld(bx: number, by: number, boardW = 1600, boardH = 626): { x: number; y: number; z: number } {
  return {
    x: BOARD.centerX + (bx / boardW - 0.5) * BOARD.width,
    y: BOARD.centerY + (0.5 - by / boardH) * BOARD.height,
    z: BOARD.z,
  };
}
