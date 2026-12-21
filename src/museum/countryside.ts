// English countryside around the museum: a lake to the west, rolling fields
// bounded by hedgerows rising into low hills to the east and north, oaks along
// the hedges and in small copses, and a few sheep. Everything is instanced from
// a handful of shapes grown in code, finer near the building than far away.
import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { ANNEX, ENTRY_X } from "./layout";
import { rng } from "./textures";
import { seasonal } from "./weather";
import { cow, duck, swan } from "./life";
import { village, type Site } from "./village";
import { LANE_W, along, drive, fromLane, fromTrack, lanes, ribbon } from "./route";

const sm = THREE.MathUtils.smoothstep;

// ---------------------------------------------------------------- the land

const LAKE = { x: -148, z: -30, rx: 100, rz: 150 };
export const WATER_Y = -0.35;

/** Metres inside the lake's shore; negative on land. */
export function lake(x: number, z: number) {
  const dx = (x - LAKE.x) / LAKE.rx, dz = (z - LAKE.z) / LAKE.rz;
  const a = Math.atan2(dz, dx);
  const wobble = 0.06 * Math.sin(3 * a + 0.8) + 0.04 * Math.sin(5 * a + 2.3) + 0.025 * Math.sin(9 * a + 1);
  return (1 + wobble - Math.hypot(dx, dz)) * 100;
}

/** Metres from the museum and its east wing. */
const fromBuilding = (x: number, z: number) => Math.min(Math.hypot(x - 2, z + 2), Math.max(0, Math.hypot(x - ANNEX.x, z - ANNEX.z) - 10));
const PATH = { z0: 14, z1: 175 };
function fromPath(x: number, z: number) {
  const dz = z < PATH.z0 ? z - PATH.z0 : z > PATH.z1 ? z - PATH.z1 : 0;
  return Math.hypot(x - ENTRY_X, dz);
}

/** Rolling ground: flat around the building and the path, swelling into low
 *  hills to the east and north and a wooded rise beyond the lake. */
function land(x: number, z: number) {
  const flat = Math.min(sm(fromBuilding(x, z), 40, 120), sm(fromPath(x, z), 12, 70));
  const roll = 2.6 + 1.7 * Math.sin(x * 0.019 + 0.3) * Math.sin(z * 0.016 + 1.2) + 0.9 * Math.sin((x - z) * 0.031);
  const east = sm(x, 35, 280) * (16 + 9 * Math.sin(z * 0.011 + 0.5) + 5 * Math.sin((x + z) * 0.009 + 2));
  const north = sm(-z, 40, 320) * (10 + 5 * Math.sin(x * 0.013));
  const west = sm(-x, 250, 420) * 14;
  return flat * (roll + east + north + west);
}

export function groundHeight(x: number, z: number) {
  const d = lake(x, z);
  // an even slope through the waterline, so the shore reads as a clean curve from above
  const shore = WATER_Y - 0.05 * d;
  if (d > 0) return shore - 2.5 * sm(d, 8, 32);
  return THREE.MathUtils.lerp(shore, land(x, z), sm(-d, 3, 22));
}

// Fields: an irregular grid, each cell its own crop, hedges along the edges.
const FIELD = { w: 95, d: 80 };
const warpX = (z: number) => 14 * Math.sin(z * 0.013 + 1);
const warpZ = (x: number) => 12 * Math.sin(x * 0.011 + 2);
const hash = (i: number, j: number) => {
  const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const CROPS = ["#5f6e34", "#6b7a3a", "#56662f", "#748040", "#5f6e34", "#6b7a3a", "#a08e4c", "#b39a52", "#7d7a3e", "#6a5a3c"];
const BASE_TURF = new THREE.Color("#5f6e34");

/** The farm is the land to the east; behind the museum and round the lake it stays open grassland. */
const eastward = (x: number, z: number) => x + 10 * Math.sin(z * 0.012 + 0.4);
/** 0 in the museum's own meadow, 1 out in the farmland. */
const farmland = (x: number, z: number) =>
  Math.min(sm(fromBuilding(x, z), 55, 95), sm(fromPath(x, z), 16, 42), sm(-lake(x, z), 4, 12), sm(eastward(x, z), 52, 92));

/** Vertex tint for the ground: the field's crop relative to the plain turf. */
export function fieldTint(x: number, z: number, out: THREE.Color) {
  const k = farmland(x, z);
  const i = Math.floor((x + warpX(z)) / FIELD.w), j = Math.floor((z + warpZ(x)) / FIELD.d);
  const crop = new THREE.Color(CROPS[Math.floor(hash(i, j) * CROPS.length)]);
  out.setRGB(
    THREE.MathUtils.lerp(1, crop.r / BASE_TURF.r, k),
    THREE.MathUtils.lerp(1, crop.g / BASE_TURF.g, k),
    THREE.MathUtils.lerp(1, crop.b / BASE_TURF.b, k),
  );
  return out;
}

// the meadow between the path and the lake stays open, so the water is in view
let sites: Site[] = [];
const onSite = (x: number, z: number, pad: number) => sites.some((s) => Math.hypot(x - s.x, z - s.z) < s.r + pad);
const hedgeAllowed = (x: number, z: number) =>
  !onSite(x, z, 3) && lake(x, z) < -5 && fromBuilding(x, z) > 62 && fromPath(x, z) > 18 && Math.hypot(x, z) < 480 && !(x < ENTRY_X && z > -70 && z < 210) && fromLane(x, z) > 5 && fromTrack(drive, x, z) > 8 && eastward(x, z) > 72;

/** Single oaks standing in the meadows near the museum (grown leaf by leaf in Landscape). */
export const LONE_OAKS: [number, number, number][] = [[-46, 28, 1.25], [-30, -34, 1.15], [56, 54, 1.2], [44, 112, 1.15], [-72, 150, 1.1]];

// ---------------------------------------------------------------- shapes

/** Welds a shape, pushes it about with soft noise and keeps smooth normals,
 *  so foliage reads as foliage rather than facets. */
function lumpy(src: THREE.BufferGeometry, seed: number, amount: number) {
  src.deleteAttribute("normal");
  src.deleteAttribute("uv");
  const g = mergeVertices(src);
  const p = g.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = Math.sin(x * 2.1 + seed) * Math.sin(y * 1.7 + seed * 0.7) + 0.6 * Math.sin(z * 2.9 + x * 1.3 + seed * 1.3) + 0.35 * Math.sin((x - z) * 5.1 + y * 3.3);
    const k = 1 + n * amount;
    p.setXYZ(i, x * k, y * k, z * k);
  }
  g.computeVertexNormals();
  return g.toNonIndexed();
}

function paint(g: THREE.BufferGeometry, fn: (x: number, y: number, z: number) => THREE.Color) {
  const p = g.getAttribute("position") as THREE.BufferAttribute;
  const c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const col = fn(p.getX(i), p.getY(i), p.getZ(i));
    c.set([col.r, col.g, col.b], i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(c, 3));
  return g;
}

const grey = (v: number, warm = 0.94) => new THREE.Color().setRGB(v, v, v * warm);

function trunkOf(h: number, r0: number, r1: number, seg: number) {
  const t = new THREE.CylinderGeometry(r0, r1, h, seg, 1, true).toNonIndexed();
  t.deleteAttribute("uv");
  t.translate(0, h / 2, 0);
  return paint(t, () => new THREE.Color("#2a231d"));
}

/** An oak: a short trunk under a tall, rounded dome of soft clumps, sunlit
 *  on top and shadowed underneath. */
function oak(seed: number, fine: boolean) {
  const r = rng(seed);
  const parts: THREE.BufferGeometry[] = [trunkOf(4.2, 0.2, 0.42, 6)];
  const C = { y: 7.4, rx: 4.4, ry: 3.6 };
  const clumps = fine ? 14 : 5;
  for (let i = 0; i < clumps; i++) {
    // spread over the dome: a big core clump, the rest round its upper surface
    const core = i === 0;
    const a = r() * Math.PI * 2;
    const up = core ? 0 : -0.35 + r() * 1.25;
    const flat = Math.sqrt(Math.max(0, 1 - Math.min(1, up) ** 2));
    const s = core ? (fine ? 3 : 3.6) : (fine ? 1.5 : 2.2) + r() * (fine ? 0.8 : 0.6);
    const g = lumpy(new THREE.IcosahedronGeometry(s, fine ? 1 : 0), seed * 7 + i, fine ? 0.12 : 0.07);
    const k = core ? 0 : 0.66;
    g.translate(Math.cos(a) * flat * C.rx * k, C.y + Math.min(1, up) * C.ry * k, Math.sin(a) * flat * C.rx * k);
    parts.push(paint(g, (x, y, z) => {
      const lift = THREE.MathUtils.clamp((y - 4) / 7.5, 0, 1);
      const rim = THREE.MathUtils.clamp(Math.hypot(x, z, (y - C.y) * 0.8) / 5, 0, 1);
      const speck = 0.06 * Math.sin(x * 3.1 + z * 2.3) * Math.sin(y * 2.7 + x);
      return grey(0.42 + 0.42 * lift * (0.5 + 0.5 * rim) + 0.16 * rim + speck);
    }));
  }
  return mergeGeometries(parts)!;
}

/** A length of hedge, long along x, darker at the foot. */
function hedge(seed: number, fine: boolean) {
  const g = lumpy(new THREE.IcosahedronGeometry(1, fine ? 1 : 0), seed, fine ? 0.14 : 0.06);
  g.scale(2.6, 1, 0.85);
  return paint(g, (x, y) => grey(0.6 + 0.45 * THREE.MathUtils.clamp((y + 0.6) / 1.6, 0, 1) + 0.05 * Math.sin(x * 2.3)));
}

/** A sheep, about 1.3 m long, facing +x: a fleecy body and a dark face. */
function sheep() {
  const body = lumpy(new THREE.IcosahedronGeometry(0.5, 1), 3, 0.08);
  body.scale(1.3, 0.85, 0.9);
  body.translate(0, 0.62, 0);
  const head = new THREE.BoxGeometry(0.3, 0.26, 0.22).toNonIndexed();
  head.deleteAttribute("uv");
  head.translate(0.72, 0.78, 0);
  const legs = [-0.32, 0.32].flatMap((x) =>
    [-0.17, 0.17].map((z) => {
      const l = new THREE.BoxGeometry(0.08, 0.4, 0.08).toNonIndexed();
      l.deleteAttribute("uv");
      l.translate(x, 0.2, z);
      return l;
    }),
  );
  return mergeGeometries([
    paint(body, (_x, y) => grey(0.86 + 0.1 * THREE.MathUtils.clamp(y - 0.5, 0, 1), 0.9)),
    paint(head, () => grey(0.12)),
    ...legs.map((l) => paint(l, () => grey(0.1))),
  ])!;
}

// ---------------------------------------------------------------- water

/** A tiling ripple normal map for the lake. */
function ripples() {
  const S = 256;
  const h = (x: number, y: number) => {
    const u = (x / S) * Math.PI * 2, v = (y / S) * Math.PI * 2;
    return Math.sin(u * 3 + Math.sin(v * 2)) * 0.5 + Math.sin(v * 5 + u) * 0.35 + Math.sin((u + v) * 9) * 0.15 + Math.sin(u * 14 - v * 6) * 0.08;
  };
  const data = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const nx = (h(x - 1, y) - h(x + 1, y)) * 3, ny = (h(x, y - 1) - h(x, y + 1)) * 3;
      const l = Math.hypot(nx, ny, 1);
      const i = (y * S + x) * 4;
      data[i] = (nx / l * 0.5 + 0.5) * 255;
      data[i + 1] = (ny / l * 0.5 + 0.5) * 255;
      data[i + 2] = (1 / l * 0.5 + 0.5) * 255;
      data[i + 3] = 255;
    }
  const t = new THREE.DataTexture(data, S, S);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.needsUpdate = true;
  return t;
}

function water() {
  const w = LAKE.rx * 2.4, d = LAKE.rz * 2.4;
  const map = ripples();
  map.repeat.set(w / 9, d / 9);
  const mat = new THREE.MeshStandardMaterial({
    color: "#3f5157",
    metalness: 1,
    roughness: 0.14,
    normalMap: map,
    normalScale: new THREE.Vector2(0.18, 0.18),
    envMapIntensity: 1.5,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
  m.rotation.x = -Math.PI / 2;
  m.position.set(LAKE.x, WATER_Y, LAKE.z);
  return { mesh: m, ripple: map, mat };
}

// ---------------------------------------------------------------- placing

interface Spot {
  x: number;
  y: number;
  z: number;
  turn: number;
  scale: [number, number, number];
  colour: THREE.Color;
}

/** One instanced mesh per patch of ground, so patches out of view are skipped. */
function patches(group: THREE.Group, geo: THREE.BufferGeometry, mat: THREE.Material, spots: Spot[], size: number) {
  const byPatch = new Map<string, Spot[]>();
  for (const s of spots) {
    const key = `${Math.floor(s.x / size)},${Math.floor(s.z / size)}`;
    const list = byPatch.get(key) ?? [];
    list.push(s);
    byPatch.set(key, list);
  }
  const o = new THREE.Object3D();
  for (const list of byPatch.values()) {
    const m = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((s, i) => {
      o.position.set(s.x, s.y, s.z);
      o.rotation.set(0, s.turn, 0);
      o.scale.set(...s.scale);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, s.colour);
    });
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
    group.add(m);
  }
}

const LEAVES = ["#4a5a2c", "#55652f", "#435228", "#5d6631", "#4f5f2a", "#66682f", "#5a6a34"];
const HEDGE = ["#45552a", "#4d5d2e", "#3f4e26", "#55602f"];
const NEAR = 220;

export function countryside() {
  const r = rng(5151);
  const group = new THREE.Group();
  const farms = village(groundHeight);
  sites = farms.sites;
  group.add(farms.mesh);
  const mat = seasonal(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, envMapIntensity: 0.35 }), "foliage");
  const fleece = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, envMapIntensity: 0.35 });
  const pick = (list: string[]) => new THREE.Color(list[Math.floor(r() * list.length)]).multiplyScalar(0.85 + r() * 0.3);

  const trees: Spot[] = [];
  const addTree = (x: number, z: number, size = 1) => {
    if (fromBuilding(x, z) < 130 || onSite(x, z, 2) || fromLane(x, z) < 5) return; // near the museum, only the leafy lone oaks
    const s = size * (0.8 + r() * 0.45);
    trees.push({ x, y: groundHeight(x, z) - 0.3, z, turn: r() * Math.PI * 2, scale: [s, s * (0.9 + r() * 0.25), s], colour: pick(LEAVES) });
  };

  // hedgerows along the field edges, with gateways, and oaks standing in them
  const hedges: Spot[] = [];
  const STEP = 4;
  const run = (at: (t: number) => [number, number]) => {
    for (let t = -520; t < 520; t += STEP) {
      const [x, z] = at(t);
      if (!hedgeAllowed(x, z)) continue;
      if (r() < 0.035) {
        t += STEP; // a gate
        continue;
      }
      const [x2, z2] = at(t + 1);
      hedges.push({
        x,
        y: groundHeight(x, z) + 0.55,
        z,
        turn: -Math.atan2(z2 - z, x2 - x),
        scale: [1, 1 + r() * 0.35, 1 + r() * 0.2],
        colour: pick(HEDGE),
      });
      if (r() < 0.045) addTree(x + (r() - 0.5) * 2, z + (r() - 0.5) * 2, 1.1);
    }
  };
  for (let i = -6; i <= 6; i++) run((z) => [i * FIELD.w - warpX(z), z]);
  for (let j = -7; j <= 7; j++) run((x) => [x, j * FIELD.d - warpZ(x)]);

  // the lane: worn tracks either side of a grassy crown, hedged both sides
  const end = drive.pts[drive.pts.length - 1];
  for (const l of lanes) {
    for (const s of along(l, STEP)) {
      for (const side of [-1, 1]) {
        const off = LANE_W / 2 + 1.4;
        const x = s.x - s.dz * side * off, z = s.z + s.dx * side * off;
        if (onSite(x, z, 1) || lake(x, z) > -4 || Math.hypot(x - end.x, z - end.y) < 9 || r() < 0.03) continue;
        hedges.push({ x, y: groundHeight(x, z) + 0.55, z, turn: -Math.atan2(s.dz, s.dx), scale: [1, 1 + r() * 0.3, 1 + r() * 0.2], colour: pick(HEDGE) });
        if (r() < 0.035) addTree(x - s.dz * side * 1.5, z + s.dx * side * 1.5, 1.1);
      }
    }
    const road = new THREE.Mesh(
      ribbon(l, groundHeight, 0.14, [[-1, "#6c6655"], [-0.8, "#8b8471"], [-0.24, "#857e6b"], [-0.1, "#646b3c"], [0.1, "#646b3c"], [0.24, "#857e6b"], [0.8, "#8b8471"], [1, "#6c6655"]]),
      seasonal(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, envMapIntensity: 0.35, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), "plain"),
    );
    road.receiveShadow = true;
    group.add(road);
  }

  // copses on the hills and beyond the lake
  const okForCopse = (x: number, z: number) => lake(x, z) < -6 && fromBuilding(x, z) > 85 && fromPath(x, z) > 40 && Math.hypot(x, z) < 470;
  for (let n = 0, tries = 0; n < 16 && tries < 400; tries++) {
    const cx = (r() - 0.5) * 900, cz = (r() - 0.5) * 900;
    if (!okForCopse(cx, cz)) continue;
    n++;
    const count = 6 + Math.floor(r() * 14);
    const rad = 10 + count * 1.1;
    for (let k = 0; k < count; k++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * rad;
      const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d * 0.8;
      if (okForCopse(x, z)) addTree(x, z, 1.05);
    }
  }

  // trees along the far shores of the lake
  for (let a = 0; a < Math.PI * 2; a += 0.05) {
    if (Math.cos(a) > -0.1) continue; // keep the near (east) shore open
    if (r() < 0.45) continue;
    const x = LAKE.x + Math.cos(a) * LAKE.rx * (1.12 + r() * 0.12), z = LAKE.z + Math.sin(a) * LAKE.rz * (1.08 + r() * 0.1);
    if (lake(x, z) < -4 && fromPath(x, z) > 25) addTree(x, z, 1.1);
  }

  for (const fine of [true, false]) {
    const near = (s: Spot) => Math.hypot(s.x, s.z) < NEAR === fine;
    patches(group, oak(fine ? 21 : 22, fine), mat, trees.filter(near), fine ? 110 : 220);
    patches(group, hedge(31, fine), mat, hedges.filter(near), fine ? 110 : 220);
  }

  // a flock grazing on the slope east of the path
  const flock: Spot[] = [];
  const onHedge = (x: number, z: number) => {
    const u = (x + warpX(z)) / FIELD.w, w = (z + warpZ(x)) / FIELD.d;
    return Math.min(Math.abs(u - Math.round(u)) * FIELD.w, Math.abs(w - Math.round(w)) * FIELD.d) < 4;
  };
  for (let tries = 0; flock.length < 26 && tries < 500; tries++) {
    const x = 96 + (r() - 0.5) * 50, z = 130 + (r() - 0.5) * 36;
    if (onHedge(x, z) || farmland(x, z) < 0.9 || fromLane(x, z) < 8) continue;
    const s = 0.9 + r() * 0.2;
    flock.push({ x, y: groundHeight(x, z), z, turn: r() * Math.PI * 2, scale: [s, s, s], colour: new THREE.Color(1, 1, 1).multiplyScalar(0.9 + r() * 0.12) });
  }
  patches(group, sheep(), fleece, flock, 400);

  // a herd of Friesians on the rise to the east
  const herd: Spot[] = [];
  for (let tries = 0; herd.length < 14 && tries < 500; tries++) {
    const x = 128 + (r() - 0.5) * 70, z = 18 + (r() - 0.5) * 50;
    if (onHedge(x, z) || farmland(x, z) < 0.9 || fromLane(x, z) < 8) continue;
    herd.push({ x, y: groundHeight(x, z), z, turn: r() * Math.PI * 2, scale: [1, 1, 1], colour: new THREE.Color(1, 1, 1) });
  }
  patches(group, cow(77), fleece, herd, 400);

  // swans and ducks drifting near the east shore
  const birds: { mesh: THREE.Mesh; cx: number; cz: number; rad: number; speed: number; phase: number }[] = [];
  const birdMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
  const swanGeo = swan(), drake = duck(true), hen = duck(false);
  const flocks = [
    { cx: -82, cz: 18, n: 3, geo: swanGeo, rad: 9 },
    { cx: -95, cz: 58, n: 2, geo: swanGeo, rad: 6 },
    { cx: -74, cz: -22, n: 6, geo: null, rad: 5 },
  ];
  for (const f of flocks)
    for (let i = 0; i < f.n; i++) {
      const mesh = new THREE.Mesh(f.geo ?? (i % 2 ? drake : hen), birdMat);
      mesh.castShadow = false;
      group.add(mesh);
      birds.push({ mesh, cx: f.cx + (r() - 0.5) * 4, cz: f.cz + (r() - 0.5) * 4, rad: f.rad * (0.6 + r() * 0.6), speed: (0.025 + r() * 0.02) * (r() < 0.5 ? -1 : 1), phase: r() * Math.PI * 2 });
    }
  const swim = (t: number) => {
    for (const b of birds) {
      const a = b.phase + t * b.speed;
      b.mesh.position.set(b.cx + Math.cos(a) * b.rad, WATER_Y - 0.02 + Math.sin(t * 1.3 + b.phase) * 0.02, b.cz + Math.sin(a) * b.rad * 0.7);
      // face along the circle
      b.mesh.rotation.y = -Math.atan2(Math.cos(a) * 0.7 * Math.sign(b.speed), -Math.sin(a) * Math.sign(b.speed));
    }
  };
  swim(0);

  const lakeWater = water();
  group.add(lakeWater.mesh);

  return { group, ripple: lakeWater.ripple, water: lakeWater.mat, swim, trees: trees.length, hedges: hedges.length };
}
