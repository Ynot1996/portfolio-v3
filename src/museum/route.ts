// How you arrive: a stone terrace and a wide mirror pool, a broad paved
// drive bending away east across the meadow, and a hedged country lane from
// there past the farm and up to the village.
import * as THREE from "three";

/** The stone terrace along the front; a wide pool lies against it, and a walk
 *  passes to the right of the water, so you arrive beside the reflection. */
export const FORE = { x0: -18, x1: 16, z0: 14, z1: 32 };
export const POOL = { x0: -18, x1: 1.6, z0: 32, z1: 44.1 };
export const WALK = { x0: 1.6, x1: 7.2, z0: 32, z1: 50 };
export const DRIVE_W = 4.6;
export const LANE_W = 4.2;

const curve = (pts: number[][]) => new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, "centripetal");

const DRIVE = curve([[4.4, 49.5], [4.8, 57], [8.5, 67], [16.5, 77.5], [28, 86.5], [40, 92]]);
const LANE = curve([[40, 92], [62, 95], [100, 86], [146, 74], [190, 70], [228, 60], [252, 28], [262, -20], [258, -78], [242, -118], [226, -134]]);
/** The hamlet's own street, through to the church. */
const STREET = curve([[180, -141], [210, -133], [240, -131], [270, -139], [300, -150], [330, -158]]);

export interface Track {
  pts: THREE.Vector2[];
  width: number;
}
const sample = (c: THREE.CatmullRomCurve3, step: number) => {
  const n = Math.max(2, Math.ceil(c.getLength() / step));
  return c.getSpacedPoints(n).map((p) => new THREE.Vector2(p.x, p.z));
};
export const drive: Track = { pts: sample(DRIVE, 1.5), width: DRIVE_W };
export const lanes: Track[] = [
  { pts: sample(LANE, 3), width: LANE_W },
  { pts: sample(STREET, 3), width: LANE_W },
];

/** Metres from (x, z) to a track's centre line. */
export function fromTrack(t: Track, x: number, z: number) {
  let best = Infinity;
  const p = t.pts;
  for (let i = 0; i < p.length - 1; i++) {
    const ax = p[i].x, az = p[i].y, bx = p[i + 1].x - ax, bz = p[i + 1].y - az;
    const k = Math.max(0, Math.min(1, ((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz)));
    const d = Math.hypot(x - ax - k * bx, z - az - k * bz);
    if (d < best) best = d;
  }
  return best;
}
export const fromLane = (x: number, z: number) => Math.min(...lanes.map((l) => fromTrack(l, x, z)));

/** A flat ribbon along a track, laid on the ground; `cols` are fractions of
 *  the width across it (−1..1) with a colour for each. */
export function ribbon(t: Track, height: (x: number, z: number) => number, lift: number, cols: [number, string][], uvScale = 0) {
  const pos: number[] = [], col: number[] = [], uv: number[] = [], idx: number[] = [];
  const c = new THREE.Color();
  const n = t.pts.length;
  let run = 0;
  for (let i = 0; i < n; i++) {
    const a = t.pts[Math.max(0, i - 1)], b = t.pts[Math.min(n - 1, i + 1)];
    const dir = new THREE.Vector2().subVectors(b, a).normalize();
    const side = new THREE.Vector2(-dir.y, dir.x);
    if (i > 0) run += t.pts[i].distanceTo(t.pts[i - 1]);
    for (const [f, hex] of cols) {
      const x = t.pts[i].x + side.x * f * (t.width / 2), z = t.pts[i].y + side.y * f * (t.width / 2);
      pos.push(x, height(x, z) + lift, z);
      c.set(hex);
      col.push(c.r, c.g, c.b);
      uv.push(uvScale ? ((f + 1) * t.width) / 2 / uvScale : 0, uvScale ? run / uvScale : 0);
    }
  }
  const m = cols.length;
  for (let i = 0; i < n - 1; i++)
    for (let j = 0; j < m - 1; j++) {
      const a = i * m + j, b = a + m;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Points along a track, `every` metres apart, with the direction there. */
export function along(t: Track, every: number, from = 0, to = Infinity) {
  const out: { x: number; z: number; dx: number; dz: number; s: number }[] = [];
  let run = 0, next = from;
  for (let i = 0; i < t.pts.length - 1; i++) {
    const a = t.pts[i], b = t.pts[i + 1];
    const len = a.distanceTo(b);
    while (next <= run + len && next <= to) {
      const k = (next - run) / len;
      out.push({ x: a.x + (b.x - a.x) * k, z: a.y + (b.y - a.y) * k, dx: (b.x - a.x) / len, dz: (b.y - a.y) / len, s: next });
      next += every;
    }
    run += len;
  }
  return out;
}
