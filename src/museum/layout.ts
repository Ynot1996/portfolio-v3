// Dimensions of the museum, in metres, and the path the visitor walks.
// The building is a ring around an open courtyard. The entrance faces +z,
// and a causeway runs from it out across the lake.
import { CatmullRomCurve3, Vector3 } from "three";
import { tour } from "./store";
import { works } from "./works";

export const R_GLASS = 14; // glass wall facing the courtyard
export const R_WALL = 21; // inner face of the outer wall (works hang here)
export const R_OUTER = 21.8; // outer face of the drum
export const R_ROOF_IN = 13; // roof overhangs the glass into the courtyard
export const R_PLINTH = 23.6;
export const CEIL = 6.2;
export const TOP = 7.2;
export const DOOR_W = 3.6;
export const DOOR_H = 3.8;
export const VEST_END = 28; // z of the vestibule mouth and the doors
export const WATER_Y = -0.55;
export const WALK_R = 17.4;
export const EYE = 1.68;
export const ART_Y = 2.05;
export const WALK_SPAN = Math.PI * 2 * 0.86;
export const ENTRY = Math.PI / 2;

/** Sun direction for a low dusk sun, behind and to the left of the approach. */
export const SUN = new Vector3(-0.55, 0.045, -0.83).normalize();

export const SKY_PROPS = {
  distance: 3000,
  sunPosition: SUN.clone().multiplyScalar(100).toArray() as [number, number, number],
  turbidity: 7,
  rayleigh: 2.4,
  mieCoefficient: 0.006,
  mieDirectionalG: 0.86,
};

// Scroll ranges, as fractions of the whole tour.
export const P_DOORS: [number, number] = [0.2, 0.3];
const P_APPROACH = 0.3;
const P_THRESHOLD = 0.44;
const P_TURN = 0.52;
export const WORK_COUNT = works.length;

/** Walk fraction (0..1 around the ring) at which each work sits. */
export const workS = (i: number) => (i + 0.5) / WORK_COUNT;
/** Angle on the ring of the camera at walk fraction s. */
export const thetaAt = (s: number) => ENTRY - s * WALK_SPAN;
/** Works sit a little ahead of the spot where the visitor stops. */
export const workTheta = (i: number) => thetaAt(workS(i));

const v = (x: number, y: number, z: number) => new Vector3(x, y, z);
const approach = new CatmullRomCurve3(
  [v(-64, 24, 158), v(-30, 10, 100), v(-7, 3.4, 62), v(0, EYE + 0.05, 40), v(0, EYE, 31)],
  false,
  "centripetal",
);
const approachLook = new CatmullRomCurve3(
  [v(0, 3, 0), v(0, 3, 0), v(0, 2.8, 12), v(0, 2.0, 24), v(0, 1.85, 22)],
  false,
  "centripetal",
);

const ease = (t: number) => t * t * (3 - 2 * t);
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const seg = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));
export const smooth = (a: number, b: number, x: number) => ease(seg(x, a, b));

/** How close the visitor is to work i (0..1) at walk fraction s. */
export function nearness(s: number, i: number) {
  return ease(clamp01(1 - Math.abs(s - workS(i)) / 0.085));
}

/** Walk fraction for tour progress p; slows down at each work. */
export function walkS(p: number) {
  const u = seg(p, P_TURN, 1);
  const n = WORK_COUNT;
  return u - Math.sin(2 * Math.PI * n * u - Math.PI) / (2 * Math.PI * n);
}

const tmp = new Vector3();
const tangent = (theta: number) => tmp.set(Math.sin(theta), 0, -Math.cos(theta));

function walkGaze(s: number, out: Vector3) {
  const theta = thetaAt(s);
  let near = 0;
  for (let i = 0; i < WORK_COUNT; i++) near = Math.max(near, nearness(s, i));
  // toward the courtyard → nearly square to the wall, a touch ahead so the work sits right of centre
  const a = -0.2 + (Math.PI / 2 - (tour.portrait ? 0 : 0.1) + 0.2) * near;
  const t = tangent(theta).clone();
  const radial = new Vector3(Math.cos(theta), 0, Math.sin(theta));
  out.copy(t.multiplyScalar(Math.cos(a)).add(radial.multiplyScalar(Math.sin(a))));
  out.y = tour.portrait ? 0.06 - 0.2 * near : 0.06 + 0.04 * near;
  return out.normalize();
}

/** Camera position and look target for tour progress p (0..1). */
export function pose(p: number, pos: Vector3, look: Vector3) {
  if (p <= P_APPROACH) {
    const u = ease(seg(p, 0, P_APPROACH));
    approach.getPoint(u, pos);
    approachLook.getPoint(u, look);
    return;
  }
  if (p <= P_THRESHOLD) {
    const u = ease(seg(p, P_APPROACH, P_THRESHOLD));
    pos.set(0, EYE, 31 + (19.6 - 31) * u);
    look.set(0, 1.85 + (3.4 - 1.85) * u, 22 + (0 - 22) * Math.min(1, u * 1.4));
    return;
  }
  if (p <= P_TURN) {
    const u = ease(seg(p, P_THRESHOLD, P_TURN));
    pos.set(0, EYE, 19.6 + (WALK_R - 19.6) * u);
    const from = new Vector3(0, 3.4 - EYE, -19.6).normalize();
    const to = walkGaze(0, new Vector3());
    const dir = from.lerp(to, u).normalize();
    look.copy(pos).add(dir);
    return;
  }
  const s = walkS(p);
  const theta = thetaAt(s);
  let near = 0;
  for (let i = 0; i < WORK_COUNT; i++) near = Math.max(near, nearness(s, i));
  const r = WALK_R - 1.8 * near; // step back toward the glass to take a work in
  pos.set(Math.cos(theta) * r, EYE, Math.sin(theta) * r);
  look.copy(pos).add(walkGaze(s, new Vector3()));
}

export const isInside = (p: number) => p > P_THRESHOLD - 0.02;
