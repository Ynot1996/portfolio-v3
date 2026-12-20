// Life around the museum: a few visitors, a picnic by the lake, cows in the
// fields, swans and ducks on the water. Simple, softly modelled figures in the
// spirit of an architect's model, coloured per part and merged.
import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { rng } from "./textures";

/** Collects coloured shapes and merges them into one geometry. */
export class Painter {
  parts: THREE.BufferGeometry[] = [];
  add(g: THREE.BufferGeometry, colour: THREE.ColorRepresentation, m?: THREE.Matrix4) {
    let geo = g.index ? g.toNonIndexed() : g;
    geo.deleteAttribute("uv");
    if (m) geo = geo.applyMatrix4(m);
    const c = new THREE.Color(colour);
    const n = geo.getAttribute("position").count;
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    this.parts.push(geo);
    return this;
  }
  merge() {
    const g = mergeGeometries(this.parts)!;
    this.parts.forEach((p) => p.dispose());
    this.parts = [];
    return g;
  }
}

const M = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const E = new THREE.Euler();
const V = new THREE.Vector3();
const S = new THREE.Vector3();
/** A transform: position, Euler rotation, scale. */
export const at = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) =>
  M.clone().compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz));

/** A limb from a to b: a cylinder of radius r. */
function limb(p: Painter, a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number, colour: THREE.ColorRepresentation) {
  const len = a.distanceTo(b);
  const g = new THREE.CylinderGeometry(r1, r0, len, 7, 1);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  const m = new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1));
  p.add(g, colour, m);
  // rounded joint at the far end
  p.add(new THREE.SphereGeometry(r1, 7, 5), colour, at(b.x, b.y, b.z));
}

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

const TOPS = ["#2f4a6b", "#8b3a32", "#d8d2c4", "#3d5a45", "#c48a3a", "#5a4f6e", "#1f2024", "#9aa7b4", "#b3584a", "#e6dfcf"];
const BOTTOMS = ["#24272d", "#3a3f4b", "#5a4a3a", "#2c3a52", "#7d7466", "#1c1c1e"];
const SKIN = ["#e8c4a6", "#c99a78", "#8d5f43", "#f0d2b9", "#5e3d2b"];
const HAIR = ["#2a1f18", "#4a3526", "#c9a66b", "#1a1714", "#7a5a3c", "#8c8a86"];

export type Pose = "stand" | "walk" | "sit" | "sitBench" | "look";

/**
 * A person about 1.7 m tall, facing +z, feet at the origin. Each gets their
 * own colours from the seed; some wear a dress or a long coat.
 */
export function person(p: Painter, seed: number, pose: Pose, place: THREE.Matrix4, height = 1) {
  const r = rng(seed);
  const pk = <T,>(l: T[]) => l[Math.floor(r() * l.length)];
  const top = pk(TOPS), bottom = pk(BOTTOMS), skin = pk(SKIN), hair = pk(HAIR);
  const dress = r() < 0.3, coat = !dress && r() < 0.35;
  const shoe = "#1d1a18";
  const local = new Painter();

  const sit = pose === "sit" || pose === "sitBench";
  const hipY = pose === "sit" ? 0.12 : pose === "sitBench" ? 0.46 : 0.9;
  const swing = pose === "walk" ? 0.32 : 0;

  // legs
  for (const side of [-1, 1]) {
    const hip = v(side * 0.09, hipY, 0);
    if (sit) {
      const knee = v(side * 0.11, hipY + (pose === "sit" ? 0.12 : 0.02), 0.42);
      const foot = pose === "sit" ? v(side * 0.12, 0.05, 0.78) : v(side * 0.11, 0.06, 0.5);
      limb(local, hip, knee, 0.085, 0.07, bottom);
      limb(local, knee, foot, 0.065, 0.055, bottom);
      local.add(new THREE.BoxGeometry(0.1, 0.08, 0.22), shoe, at(foot.x, foot.y, foot.z + 0.06));
    } else {
      const a = side * swing;
      const knee = v(side * 0.09, 0.48, Math.sin(a) * 0.42);
      const foot = v(side * 0.09, 0.06, Math.sin(a) * 0.62 + (a < 0 ? -0.05 : 0.02));
      limb(local, hip, knee, 0.085, 0.065, bottom);
      limb(local, knee, foot, 0.062, 0.05, bottom);
      local.add(new THREE.BoxGeometry(0.1, 0.08, 0.24), shoe, at(foot.x, 0.04, foot.z + 0.05));
    }
  }
  if (dress && !sit) local.add(new THREE.CylinderGeometry(0.18, 0.3, 0.62, 10, 1, true), top, at(0, hipY - 0.2, 0));
  if (coat && !sit) local.add(new THREE.CylinderGeometry(0.2, 0.26, 0.55, 10, 1, true), top, at(0, hipY - 0.12, 0));

  // torso, a soft capsule, a little forward when walking or looking
  const lean = pose === "look" ? 0.1 : pose === "walk" ? 0.06 : 0;
  const torso = new THREE.CapsuleGeometry(0.16, 0.4, 4, 10);
  local.add(torso, top, at(0, hipY + 0.32, lean * 0.6, lean, 0, 0, 1.08, 1, 0.78));
  const neck = v(0, hipY + 0.64, lean * 1.6);
  // head and hair
  local.add(new THREE.SphereGeometry(0.105, 12, 9), skin, at(neck.x, neck.y + 0.15, neck.z + 0.01, 0, 0, 0, 1, 1.12, 1));
  local.add(new THREE.SphereGeometry(0.112, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), hair, at(neck.x, neck.y + 0.17, neck.z - 0.012, -0.2));

  // arms
  for (const side of [-1, 1]) {
    const shoulder = v(side * 0.2, hipY + 0.55, lean * 1.2);
    let hand: THREE.Vector3, elbow: THREE.Vector3;
    if (pose === "sit") {
      elbow = v(side * 0.24, hipY + 0.28, -0.12);
      hand = v(side * 0.25, 0.04, -0.2); // leaning back on the hands
    } else if (pose === "sitBench") {
      elbow = v(side * 0.23, hipY + 0.3, 0.1);
      hand = v(side * 0.16, hipY + 0.12, 0.32);
    } else if (pose === "look") {
      elbow = v(side * 0.22, hipY + 0.28, -0.08);
      hand = v(side * 0.06, hipY + 0.14, -0.16); // hands behind the back
    } else {
      const a = -side * swing * 0.8;
      elbow = v(side * 0.23, hipY + 0.28, Math.sin(a) * 0.26);
      hand = v(side * 0.24, hipY + 0.02, Math.sin(a) * 0.4);
    }
    limb(local, shoulder, elbow, 0.055, 0.048, top);
    limb(local, elbow, hand, 0.045, 0.04, top);
    local.add(new THREE.SphereGeometry(0.045, 6, 5), skin, at(hand.x, hand.y, hand.z));
  }

  const g = local.merge();
  g.scale(height, height, height);
  g.applyMatrix4(place);
  p.parts.push(g);
}

/** A gingham picnic blanket texture. */
function gingham(colour: string) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  g.fillStyle = "#f4efe6";
  g.fillRect(0, 0, 128, 128);
  g.globalAlpha = 0.55;
  g.fillStyle = colour;
  for (let i = 0; i < 8; i++) {
    g.fillRect(i * 16, 0, 8, 128);
    g.fillRect(0, i * 16, 128, 8);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 2.4);
  return t;
}

/** A picnic: a blanket, a basket, a bottle, and friends sitting round. */
export function picnic(x: number, y: number, z: number, turn: number, people: Painter, colour = "#b2322b", seed = 1) {
  const g = new THREE.Group();
  const blanket = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.9), new THREE.MeshStandardMaterial({ map: gingham(colour), roughness: 1 }));
  blanket.rotation.x = -Math.PI / 2;
  blanket.position.y = 0.02;
  blanket.receiveShadow = true;
  g.add(blanket);
  const things = new Painter();
  things.add(new THREE.BoxGeometry(0.46, 0.26, 0.32), "#9c7448", at(0.3, 0.15, 0.05));
  things.add(new THREE.TorusGeometry(0.17, 0.018, 5, 12, Math.PI), "#7d5a36", at(0.3, 0.28, 0.05));
  things.add(new THREE.CylinderGeometry(0.035, 0.04, 0.3, 8), "#2e5a3a", at(-0.25, 0.17, 0.25));
  things.add(new THREE.CylinderGeometry(0.11, 0.11, 0.02, 12), "#e8e2d4", at(-0.1, 0.03, -0.2));
  things.add(new THREE.CylinderGeometry(0.11, 0.11, 0.02, 12), "#e8e2d4", at(0.15, 0.03, 0.45));
  const things3 = new THREE.Mesh(things.merge(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }));
  things3.castShadow = true;
  g.add(things3);
  g.position.set(x, y, z);
  g.rotation.y = turn;
  g.updateMatrixWorld();
  const place = (lx: number, lz: number, face: number) => g.matrixWorld.clone().multiply(at(lx, 0.02, lz, 0, face));
  person(people, seed * 11 + 1, "sit", place(-0.7, -0.55, 0.7));
  person(people, seed * 11 + 2, "sit", place(0.75, -0.5, -0.6));
  person(people, seed * 11 + 3, "sit", place(0.05, 0.95, Math.PI), 0.95);
  return g;
}

/** A Friesian cow, about 2.3 m long, facing +x; black and white patches. */
export function cow(seed: number) {
  const r = rng(seed);
  const a = r() * 10, b = r() * 10;
  const p = new Painter();
  let body: THREE.BufferGeometry = new THREE.IcosahedronGeometry(1, 2);
  body.deleteAttribute("normal");
  body.deleteAttribute("uv");
  body = mergeVertices(body);
  body.scale(1.05, 0.5, 0.42);
  body.translate(0, 1.05, 0);
  body.computeVertexNormals();
  const nb = body.toNonIndexed();
  const pos = nb.getAttribute("position") as THREE.BufferAttribute;
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const n = Math.sin(x * 2.6 + a) * Math.sin(z * 3.1 + b) + 0.6 * Math.sin(y * 4 + x * 1.7 + a);
    const k = n > 0.15 ? 0.08 : 0.9;
    col.set([k, k, k * 0.97], i * 3);
  }
  nb.setAttribute("color", new THREE.BufferAttribute(col, 3));
  p.parts.push(nb);
  // head, muzzle, ears
  p.add(new THREE.BoxGeometry(0.52, 0.36, 0.3), "#161616", at(1.18, 1.18, 0, 0, 0, -0.5));
  p.add(new THREE.BoxGeometry(0.2, 0.22, 0.26), "#d9c2b6", at(1.4, 1.02, 0, 0, 0, -0.5));
  p.add(new THREE.BoxGeometry(0.06, 0.08, 0.5), "#161616", at(1.04, 1.32, 0));
  // legs and tail
  for (const [lx, lz] of [[0.62, 0.22], [0.62, -0.22], [-0.66, 0.22], [-0.66, -0.22]])
    p.add(new THREE.CylinderGeometry(0.075, 0.06, 0.82, 6), lx > 0 ? "#efefea" : "#1a1a1a", at(lx, 0.41, lz));
  p.add(new THREE.CylinderGeometry(0.025, 0.02, 0.8, 5), "#1a1a1a", at(-1.06, 0.8, 0, 0, 0, -0.12));
  return p.merge();
}

/** A swan on the water, facing +x, with its S-curved neck. */
export function swan() {
  const p = new Painter();
  p.add(new THREE.SphereGeometry(0.5, 14, 10), "#f3f2ee", at(0, 0.18, 0, 0, 0, 0.12, 1.25, 0.55, 0.62));
  p.add(new THREE.SphereGeometry(0.34, 10, 8), "#eceae4", at(-0.45, 0.32, 0, 0, 0, -0.5, 1, 0.6, 0.8));
  const neck = new THREE.CatmullRomCurve3([v(0.4, 0.3, 0), v(0.62, 0.62, 0), v(0.5, 0.95, 0), v(0.62, 1.12, 0)]);
  p.add(new THREE.TubeGeometry(neck, 12, 0.07, 6), "#f3f2ee");
  p.add(new THREE.SphereGeometry(0.1, 8, 6), "#f3f2ee", at(0.66, 1.14, 0, 0, 0, 0, 1.3, 0.9, 0.9));
  p.add(new THREE.ConeGeometry(0.045, 0.2, 6), "#e07a2a", at(0.84, 1.1, 0, 0, 0, -Math.PI / 2 - 0.3));
  return p.merge();
}

/** A mallard, facing +x. */
export function duck(drake: boolean) {
  const p = new Painter();
  p.add(new THREE.SphereGeometry(0.2, 10, 8), drake ? "#8a7b6a" : "#7a5e44", at(0, 0.08, 0, 0, 0, 0.1, 1.3, 0.62, 0.75));
  p.add(new THREE.SphereGeometry(0.09, 8, 6), drake ? "#1f5a3a" : "#6e543c", at(0.23, 0.24, 0));
  p.add(new THREE.ConeGeometry(0.03, 0.1, 5), "#d9a23a", at(0.33, 0.22, 0, 0, 0, -Math.PI / 2));
  p.add(new THREE.ConeGeometry(0.06, 0.16, 5), "#2a2622", at(-0.27, 0.14, 0, 0, 0, Math.PI / 2 + 0.5));
  return p.merge();
}
