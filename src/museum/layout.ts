// The museum's plan, in metres, and the route the visitor walks.
//
// Asymmetric volumes wrap three sides of an open, double-height garden court:
//   lobby (one storey, south) → west gallery (ground floor, works 1–3)
//   → grand stair → north gallery (upper floor over the court, works 4–5)
//   → a cantilevered room to the east (works 6–7), hung along the same wall.
// The east side of the court has no building, only a tall timber screen.
import { CatmullRomCurve3, Vector2, Vector3 } from "three";
import { tour } from "./store";
import { works } from "./works";

export const L1 = 5; // upper floor level
export const SLAB = 0.4;
export const EYE = 1.7;
export const ART_H = 1.95; // centre of a work above its floor
export const ENTRY_X = -4;

/** The open garden court. */
export const COURT = { x0: -8, x1: 9, z0: -6, z1: 7 };
/** Building volumes (outer faces). */
export const LOBBY = { x0: -15, x1: 9, z0: 7, z1: 14, h: 7.4 };
export const WEST = { x0: -15, x1: -8, z0: -14, z1: 7, h: 10.6 };
export const NORTH = { x0: -8, x1: 9, z0: -14, z1: -6, h: 10.6 };
export const TOWER = { x0: -15, x1: -1, z0: -14, z1: -6, h: 14.2 };
export const BOX = { x0: 9, x1: 20, z0: -14, z1: -3, y0: L1 - SLAB, y1: 10.4 };
export const STAIR = { x0: -14.2, x1: -4, z0: -13.6, z1: -11 };
export const WALL_T = 0.4;
/** The east wing: an oval pavilion under a flowing shell roof, joined to the
 *  lobby by a glass link. */
export const ANNEX = { x: 45, z: 2, rx: 19, rz: 15 };
export const LINK = { x0: 9, z0: 8.6, z1: 12.4, h: 4.4 };

/** Late-afternoon sun from the south-west: it falls full on the front the visitor arrives at. */
export const SUN = new Vector3(-0.72, 0.3, 0.55).normalize();
export const SKY_PROPS = {
  distance: 3000,
  // the painted sky keeps the sun near the horizon: softer, deeper colour than its light suggests
  sunPosition: SUN.clone().setY(0.085).multiplyScalar(100).toArray() as [number, number, number],
  turbidity: 6,
  rayleigh: 2.2,
  mieCoefficient: 0.005,
  mieDirectionalG: 0.85,
};

/** Where each work hangs: centre point and the direction it faces. */
export interface Hang {
  pos: Vector3;
  normal: Vector3;
}
const hang = (x: number, y: number, z: number, nx: number, nz: number): Hang => ({
  pos: new Vector3(x, y, z),
  normal: new Vector3(nx, 0, nz),
});
export const HANGS: Hang[] = [
  hang(WEST.x0 + WALL_T, ART_H, 4.0, 1, 0),
  hang(WEST.x0 + WALL_T, ART_H, -0.7, 1, 0),
  hang(WEST.x0 + WALL_T, ART_H, -5.6, 1, 0),
  hang(0.4, L1 + ART_H, NORTH.z0 + WALL_T, 0, 1),
  hang(5.6, L1 + ART_H, NORTH.z0 + WALL_T, 0, 1),
  // all four works upstairs share one long wall, so the visitor never has to turn
  hang(11.8, L1 + ART_H, BOX.z0 + WALL_T, 0, 1),
  hang(16.6, L1 + ART_H, BOX.z0 + WALL_T, 0, 1),
];
export const WORK_COUNT = works.length;

// ---------------------------------------------------------------------------
// The route. One straight glide down to the doors, one turn left to the first
// wall, one turn right up the stairs. Between works the visitor only steps
// sideways: position and heading are separate, so nothing else swings the view.

interface Key {
  /** Span of p held here; passing points have none and are spaced by distance. */
  p?: [number, number];
  pos: Vector3;
  /** Degrees from north, right positive; and degrees up. */
  yaw: number;
  pitch: number;
  work?: number;
}
const v = (x: number, y: number, z: number) => new Vector3(x, y, z);

const VIEW_DIST = 5.1;
let frameShift = 0;
/** Works are framed in the middle of the screen; only where the window is too
 *  narrow for the wall label beside them do they slide right, just clear of it. */
export function setViewport(w: number, h: number, fovDeg: number) {
  let shift = 0;
  if (w > 900 && w / h > 0.9) {
    const halfW = VIEW_DIST * Math.tan(((fovDeg / 2) * Math.PI) / 180) * (w / h); // metres
    const perM = w / 2 / halfW;
    const label = Math.min(500, Math.max(340, 0.31 * w)) + Math.min(64, Math.max(24, 0.035 * w)) + 28;
    shift = Math.max(0, 1.45 - (w / 2 - label) / perM);
  }
  shift = Math.round(shift * 20) / 20;
  if (shift !== frameShift) {
    frameShift = shift;
    cached = null;
  }
}

/** Eyes are a little below the centre of the works; keep that tilt all the way. */
const LEVEL = 2.8;

/** Stand square to a work and frame it in the middle (see setViewport). */
function view(i: number, p: [number, number]): Key {
  const { pos, normal } = HANGS[i];
  // step left along the wall, rather than turning, to slide the work right
  const at = pos.clone().addScaledVector(normal, VIEW_DIST).add(v(-normal.z, 0, normal.x).multiplyScalar(frameShift));
  return { p, work: i, pos: at.setY(pos.y - ART_H + EYE), yaw: (Math.atan2(-normal.x, normal.z) * 180) / Math.PI, pitch: LEVEL };
}

const pass = (x: number, y: number, z: number, yaw: number, pitch = LEVEL, p?: number): Key => ({ p: p === undefined ? undefined : [p, p], pos: v(x, y, z), yaw, pitch });
/** Eye height on the stairs, by how far east along them. */
const onStair = (x: number) => EYE + (L1 * (x - STAIR.x0)) / (STAIR.x1 - STAIR.x0);

/** From the air to the doors: down across the lawn in one curve with the museum
 *  held in view, up the walk to the right of the pool, and back to the middle. */
function arrival(): Key[] {
  const deg = Math.PI / 180;
  // the museum sits on the right-hand third, over the calm of the lake and the title; centred on a phone
  const yaw = (tour.portrait ? 25 : 15) * deg, pitch = -8 * deg;
  const start = v(-48, 26, 132);
  const stops: [number, Vector3, Vector3][] = [
    [0, start, start.clone().add(v(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)))],
    [0.1, v(-22, 7.5, 74), v(-3, 5, 0)],
    [0.155, v(4.4, 2.3, 53), v(-4.5, 3, 14)],
    [0.19, v(4.4, EYE + 0.15, 31), v(-4, 2.4, 14)],
    [0.212, v(ENTRY_X, EYE, 21), v(ENTRY_X, 1.9, 10)],
  ];
  const path = new CatmullRomCurve3(stops.map((s) => s[1]), false, "centripetal");
  const gaze = new CatmullRomCurve3(stops.map((s) => s[1].clone().add(s[2].clone().sub(s[1]).normalize().multiplyScalar(6))), false, "centripetal");
  const out: Key[] = [];
  const n = stops.length - 1, STEPS = 8;
  for (let i = 0; i <= n * STEPS; i++) {
    const seg = Math.min(n - 1, Math.floor(i / STEPS)), u = i / STEPS - seg;
    const p = stops[seg][0] + (stops[seg + 1][0] - stops[seg][0]) * u;
    const at = path.getPoint(i / (n * STEPS)), d = gaze.getPoint(i / (n * STEPS)).sub(at).normalize();
    out.push(pass(at.x, at.y, at.z, Math.atan2(d.x, -d.z) / deg, Math.asin(d.y) / deg, p));
  }
  return out;
}

export const P_FIRST_WORK = 0.35;
function keys(): Key[] {
  return [
    ...arrival(),
    // in, and round to the left
    pass(ENTRY_X, EYE, 15.5, -5),
    pass(-4.9, EYE, 11.4, -20),
    pass(-7.2, EYE, 8.8, -52),
    pass(-9.1, EYE, 6.4, -80),
    view(0, [P_FIRST_WORK, 0.375]),
    view(1, [0.42, 0.445]),
    view(2, [0.49, 0.515]),
    // round to the right and up the stairs
    pass(-11.2, EYE, -8.0, -46),
    pass(-13, onStair(-13), -10.5, 14),
    pass(-12.4, onStair(-12.4), -11.8, 44, 4.5),
    pass(-8.6, onStair(-8.6), -12, 62, 5.5),
    pass(-4.4, onStair(-4.4), -11.9, 46, 4),
    pass(-1.8, L1 + EYE, -10.4, 18),
    view(3, [0.715, 0.74]),
    view(4, [0.785, 0.81]),
    view(5, [0.86, 0.885]),
    view(6, [0.93, 1]),
  ];
}

/** The keys laid out as knots along p, with smooth slopes through each. */
interface Route {
  portrait: boolean;
  views: { work: number; p: [number, number] }[];
  t: number[];
  /** x, y, z, yaw, pitch at each knot, and their slopes */
  y: number[][];
  m: number[][];
}
let cached: Route | null = null;
function route(): Route {
  if (cached && cached.portrait === tour.portrait) return cached;
  const k = keys();
  // space the passing points between fixed ones by the distance walked
  for (let i = 0; i < k.length; i++) {
    if (k[i].p) continue;
    let j = i;
    while (!k[j].p) j++;
    const from = k[i - 1].p![1], to = k[j].p![0];
    const run = [0];
    for (let n = i; n <= j; n++) run.push(run[run.length - 1] + k[n].pos.distanceTo(k[n - 1].pos));
    for (let n = i; n < j; n++) {
      const at = from + ((to - from) * run[n - i + 1]) / run[run.length - 1];
      k[n].p = [at, at];
    }
    i = j;
  }
  const t: number[] = [], y: number[][] = [];
  for (const key of k) {
    const row = [key.pos.x, key.pos.y, key.pos.z, (key.yaw * Math.PI) / 180, (key.pitch * Math.PI) / 180];
    const [a, b] = key.p!;
    t.push(a);
    y.push(row);
    if (b > a) {
      t.push(b);
      y.push(row);
    }
  }
  // monotone cubic slopes: the view never overshoots a key and swings back
  const n = t.length;
  const m = y.map((row, i) =>
    row.map((_, c) => {
      if (i === 0 || i === n - 1) return 0;
      const h0 = t[i] - t[i - 1], h1 = t[i + 1] - t[i];
      const d0 = (y[i][c] - y[i - 1][c]) / h0, d1 = (y[i + 1][c] - y[i][c]) / h1;
      if (d0 * d1 <= 0) return 0;
      const w0 = 2 * h1 + h0, w1 = h1 + 2 * h0;
      return (w0 + w1) / (w0 / d0 + w1 / d1);
    }),
  );
  cached = { portrait: tour.portrait, views: k.flatMap((key) => (key.work === undefined ? [] : [{ work: key.work, p: key.p! }])), t, y, m };
  return cached;
}

const ease = (t: number) => t * t * (3 - 2 * t);
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
export const smooth = (a: number, b: number, x: number) => ease(clamp01((x - a) / (b - a)));

/** Camera position and heading (x: yaw, right of north; y: pitch; radians) at tour progress p (0..1). */
export function pose(p: number, pos: Vector3, heading: Vector2) {
  const { t, y, m } = route();
  p = clamp01(p);
  let i = 0;
  while (i < t.length - 2 && p > t[i + 1]) i++;
  const h = t[i + 1] - t[i];
  const u = (p - t[i]) / h, u2 = u * u, u3 = u2 * u;
  const at = (c: number) =>
    (2 * u3 - 3 * u2 + 1) * y[i][c] + (u3 - 2 * u2 + u) * h * m[i][c] + (3 * u2 - 2 * u3) * y[i + 1][c] + (u3 - u2) * h * m[i + 1][c];
  pos.set(at(0), at(1), at(2));
  heading.set(at(3), at(4));
}

/** How strongly the visitor is attending to work i (0..1). */
export function nearness(p: number, i: number) {
  const [a, b] = route().views.find((k) => k.work === i)!.p;
  if (p >= a && p <= b) return 1;
  const d = p < a ? a - p : p - b;
  return ease(clamp01(1 - d / 0.022));
}

/** Glass doors slide open as the visitor reaches them. */
export const P_DOORS: [number, number] = [0.19, 0.225];
export const isOutside = (p: number) => p < 0.24;
