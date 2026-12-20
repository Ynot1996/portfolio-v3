// What a visitor walking freely bumps into and stands on: the building's
// boxes (walls, glass, floors, stair treads), the east wing's curved glass,
// sculptures, the pools and the lake.
import { groundHeight, lake } from "./countryside";

/** An axis-aligned box: x0, y0, z0, x1, y1, z1. */
export type Box = [number, number, number, number, number, number];
/** A wall line on the ground plan, from (x0, z0) to (x1, z1), up to height h. */
export type Wall = [number, number, number, number, number];
/** A round obstacle: x, z, radius. */
export type Post = [number, number, number];

export const world = {
  boxes: [] as Box[],
  walls: [] as Wall[],
  /** Round obstacles, by who placed them (so a rebuild replaces, not adds). */
  posts: {} as Record<string, Post[]>,
  /** Ground-plan rectangles the visitor can't enter (pools): x0, z0, x1, z1. */
  keepOut: {} as Record<string, [number, number, number, number][]>,
};

export const RADIUS = 0.3;
export const STEP = 0.45;
export const BODY = 1.8;
const LIMIT = 230;

/** The highest floor under (x, z) at or below feet + STEP. */
export function floorAt(x: number, z: number, feet: number) {
  let best = groundHeight(x, z);
  for (const b of world.boxes) {
    if (x < b[0] || x > b[3] || z < b[2] || z > b[5]) continue;
    if (b[4] <= feet + STEP && b[4] > best) best = b[4];
  }
  return best;
}

/** Would a body standing at (x, z) with feet at `feet` overlap anything? */
export function blocked(x: number, z: number, feet: number) {
  if (Math.abs(x) > LIMIT || Math.abs(z) > LIMIT || lake(x, z) > -0.8) return true;
  const r = RADIUS;
  for (const b of world.boxes) {
    if (b[1] >= feet + BODY || b[4] <= feet + STEP) continue;
    if (x > b[0] - r && x < b[3] + r && z > b[2] - r && z < b[5] + r) return true;
  }
  for (const [x0, z0, x1, z1] of Object.values(world.keepOut).flat()) if (x > x0 - r && x < x1 + r && z > z0 - r && z < z1 + r) return true;
  for (const [px, pz, pr] of Object.values(world.posts).flat()) if (Math.hypot(x - px, z - pz) < pr + r) return true;
  for (const w of world.walls) {
    if (feet > w[4]) continue;
    if (segmentDistance(x, z, w) < r + 0.05) return true;
  }
  return false;
}

function segmentDistance(x: number, z: number, [x0, z0, x1, z1]: Wall) {
  const dx = x1 - x0, dz = z1 - z0;
  const t = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - (x0 + t * dx), z - (z0 + t * dz));
}
