// The museum's plan, in metres, and the route the visitor walks.
//
// Asymmetric volumes wrap three sides of an open, double-height garden court:
//   lobby (one storey, south) → west gallery (ground floor, works 1–3)
//   → grand stair → north gallery (upper floor over the court, works 4–5)
//   → a cantilevered room to the east (works 6–7) with a window onto the garden.
// The east side of the court has no building, only a tall timber screen.
import { CatmullRomCurve3, Vector3 } from "three";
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

export const SUN = new Vector3(-0.62, 0.075, -0.78).normalize();
export const SKY_PROPS = {
  distance: 3000,
  sunPosition: SUN.clone().multiplyScalar(100).toArray() as [number, number, number],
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
  hang(13, L1 + ART_H, BOX.z0 + WALL_T, 0, 1),
  hang(BOX.x1 - WALL_T, L1 + ART_H, -8.2, -1, 0),
];
export const WORK_COUNT = works.length;

// ---------------------------------------------------------------------------
// The route: keyframes hold a position and a look target over a span of p.

interface Key {
  p: [number, number];
  pos: Vector3;
  look: Vector3;
  work?: number;
}
const v = (x: number, y: number, z: number) => new Vector3(x, y, z);
const UP = new Vector3(0, 1, 0);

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

/** Stand back from a work and frame it in the middle (see setViewport). */
function view(i: number, p: [number, number]): Key {
  const { pos, normal } = HANGS[i];
  const floor = pos.y - ART_H;
  const facing = normal.clone().negate();
  const right = facing.clone().cross(UP).normalize();
  const shift = frameShift;
  return {
    p,
    work: i,
    pos: pos.clone().addScaledVector(normal, VIEW_DIST).setY(floor + EYE),
    look: pos.clone().addScaledVector(right, -shift),
  };
}

function keys(): Key[] {
  return [
    { p: [0, 0], pos: v(-46, 17, 118), look: v(25, 5, 14) },
    { p: [0.1, 0.1], pos: v(-22, 7.5, 74), look: v(-3, 5, 0) },
    { p: [0.18, 0.18], pos: v(4.3, 2.3, 53), look: v(-4.5, 3, 14) },
    { p: [0.222, 0.222], pos: v(4.2, EYE + 0.15, 31), look: v(-4, 2.4, 14) },
    { p: [0.26, 0.26], pos: v(ENTRY_X, EYE, 21), look: v(ENTRY_X, 1.9, 10) },
    { p: [0.32, 0.32], pos: v(ENTRY_X + 0.5, EYE, 11.4), look: v(-1, 3.4, 0) },
    { p: [0.355, 0.385], pos: v(0.8, EYE, 10.6), look: v(-0.4, 4.4, -4) },
    { p: [0.41, 0.41], pos: v(-11.2, EYE, 9.6), look: v(-11.4, 1.9, 0) },
    view(0, [0.44, 0.465]),
    view(1, [0.49, 0.515]),
    view(2, [0.54, 0.565]),
    { p: [0.595, 0.595], pos: v(-13.3, EYE + 0.25, -12.3), look: v(-6, 3.2, -12.3) },
    { p: [0.625, 0.625], pos: v(-8, 3.1 + EYE, -12.3), look: v(-2, 6.3, -12.3) },
    { p: [0.65, 0.65], pos: v(-3, L1 + EYE, -11.6), look: v(1, L1 + 1.6, -8) },
    view(3, [0.68, 0.705]),
    view(4, [0.735, 0.76]),
    { p: [0.79, 0.815], pos: v(4.4, L1 + EYE, -7.0), look: v(2.6, 1.0, 2.4) },
    view(5, [0.85, 0.875]),
    view(6, [0.905, 0.93]),
    { p: [0.965, 1], pos: v(14.4, L1 + EYE, -6.4), look: v(12, L1 + 0.6, 12) },
  ];
}

// The camera eases to a stop only at keys it holds on (works, views); it flows
// through the others at a steady pace, so a long scroll feels like one walk.
let cached: { portrait: boolean; keys: Key[]; curve: CatmullRomCurve3; lookCurve: CatmullRomCurve3; rate: number[] } | null = null;
function route() {
  if (!cached || cached.portrait !== tour.portrait) {
    const k = keys();
    const n = k.length;
    const dur = k.slice(0, -1).map((a, i) => Math.max(1e-4, k[i + 1].p[0] - a.p[1]));
    // speed through each key, in curve segments per unit of p
    const rate = k.map((key, i) => {
      if (i === 0 || i === n - 1 || key.p[1] > key.p[0]) return 0;
      return 2 / (dur[i - 1] + dur[i]);
    });
    const lookPts = k.map((x) => x.pos.clone().add(x.look.clone().sub(x.pos).normalize().multiplyScalar(6)));
    cached = {
      portrait: tour.portrait,
      keys: k,
      curve: new CatmullRomCurve3(k.map((x) => x.pos), false, "centripetal"),
      lookCurve: new CatmullRomCurve3(lookPts, false, "centripetal"),
      rate,
    };
  }
  return cached;
}

const ease = (t: number) => t * t * (3 - 2 * t);
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
export const smooth = (a: number, b: number, x: number) => ease(clamp01((x - a) / (b - a)));
/** Cubic Hermite from 0 to 1 with start and end slopes m0, m1. */
const hermite = (t: number, m0: number, m1: number) => {
  const t2 = t * t, t3 = t2 * t;
  return (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) + (t3 - t2) * m1;
};

/** Camera position and look target at tour progress p (0..1). */
export function pose(p: number, pos: Vector3, look: Vector3) {
  const { keys: k, curve, lookCurve, rate } = route();
  const n = k.length;
  let i = 0;
  while (i < n - 1 && p >= k[i + 1].p[0]) i++;
  const a = k[i];
  if (p <= a.p[1] || i === n - 1) {
    pos.copy(a.pos);
    look.copy(lookCurve.points[i]);
    return;
  }
  const d = k[i + 1].p[0] - a.p[1];
  const t = clamp01((p - a.p[1]) / d);
  const u = clamp01(hermite(t, rate[i] * d, rate[i + 1] * d));
  const at = (i + u) / (n - 1);
  curve.getPoint(at, pos);
  lookCurve.getPoint(at, look);
}

/** How strongly the visitor is attending to work i (0..1). */
export function nearness(p: number, i: number) {
  const key = route().keys.find((k) => k.work === i)!;
  const [a, b] = key.p;
  if (p >= a && p <= b) return 1;
  const d = p < a ? a - p : p - b;
  return ease(clamp01(1 - d / 0.022));
}

/** Glass doors slide open as the visitor reaches them. */
export const P_DOORS: [number, number] = [0.215, 0.255];
export const isOutside = (p: number) => p < 0.3;
