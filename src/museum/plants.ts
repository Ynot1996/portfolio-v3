// Trees, shrubs and grass, grown in code from fixed seeds.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { leaf, rng } from "./textures";

export interface TreeKind {
  trunk: number; // trunk length, m
  radius: number; // trunk radius, m
  depth: number; // branching levels
  flatten: number; // < 1 spreads the crown wide
  tilt: number; // branch angle, radians
  leaf: number; // leaf size, m
  perTip: number;
  colours: string[];
  bark: string;
  glow: string; // faint emissive, standing in for light through leaves
}

export const MAPLE: TreeKind = {
  trunk: 3.2, radius: 0.32, depth: 5, flatten: 0.62, tilt: 0.5, leaf: 0.16, perTip: 50,
  colours: ["#9e2414", "#b8321a", "#c9441c", "#d65d22", "#a8301b", "#e07b2a", "#7f1d12"],
  bark: "#2c2420", glow: "#5a1206",
};
export const GINKGO: TreeKind = {
  trunk: 3.6, radius: 0.26, depth: 5, flatten: 0.95, tilt: 0.36, leaf: 0.13, perTip: 42,
  colours: ["#d9a521", "#e8b82e", "#c99418", "#f0c94a", "#b98512", "#e3ad2a"],
  bark: "#3a332c", glow: "#4a3204",
};
export const MEADOW: TreeKind = {
  trunk: 2.6, radius: 0.24, depth: 5, flatten: 0.8, tilt: 0.5, leaf: 0.17, perTip: 46,
  colours: ["#6f6a2c", "#8a6d24", "#a5662a", "#5d6630", "#7c5520", "#94812f"],
  bark: "#2f2925", glow: "#1d1a08",
};

export const OAK: TreeKind = {
  trunk: 3, radius: 0.36, depth: 5, flatten: 0.85, tilt: 0.55, leaf: 0.22, perTip: 64,
  colours: ["#4f6128", "#5b6d2c", "#46562a", "#667530", "#58682a", "#7a7a32"],
  bark: "#2c2621", glow: "#141a06",
};

let leafAlpha: THREE.Texture | null = null;
const alpha = () => (leafAlpha ??= leaf());

export function tree(kind: TreeKind, seed: number) {
  const r = rng(seed);
  const tubes: THREE.BufferGeometry[] = [];
  const mats: THREE.Matrix4[] = [];
  const cols: THREE.Color[] = [];
  const up = new THREE.Vector3(0, 1, 0);
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();

  const addLeaves = (at: THREE.Vector3, spread: number, count: number) => {
    for (let k = 0; k < count; k++) {
      const p = new THREE.Vector3(r() - 0.5, (r() - 0.5) * 0.7, r() - 0.5).multiplyScalar(spread * 2).add(at);
      e.set(r() * Math.PI, r() * Math.PI * 2, r() * Math.PI);
      q.setFromEuler(e);
      const s = kind.leaf * (0.8 + r() * 0.5);
      mats.push(new THREE.Matrix4().compose(p, q.clone(), new THREE.Vector3(s, s, s)));
      cols.push(new THREE.Color(kind.colours[Math.floor(r() * kind.colours.length)]).multiplyScalar(0.8 + r() * 0.4));
    }
  };

  const branch = (start: THREE.Vector3, dir: THREE.Vector3, len: number, rad: number, d: number) => {
    const bend = new THREE.Vector3(r() - 0.5, r() * 0.2, r() - 0.5).multiplyScalar(len * 0.25);
    const end = start.clone().addScaledVector(dir, len).add(bend);
    const mid = start.clone().addScaledVector(dir, len * 0.5).add(bend.clone().multiplyScalar(-0.4));
    tubes.push(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(start, mid, end), d < 2 ? 10 : 4, rad, d < 2 ? 10 : 5, false));
    if (d >= kind.depth - 1) addLeaves(end, 0.55 + (kind.depth - d) * 0.1, d === kind.depth ? kind.perTip : Math.round(kind.perTip * 0.3));
    if (d === kind.depth) return;
    const n = d === 0 ? 3 : r() < 0.55 ? 2 : 3;
    const turn0 = r() * Math.PI * 2;
    for (let i = 0; i < n; i++) {
      const side = new THREE.Vector3().crossVectors(dir, up);
      if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
      side.normalize().applyAxisAngle(dir, turn0 + (i / n) * Math.PI * 2 + (r() - 0.5) * 0.6);
      const nd = dir.clone().applyAxisAngle(side, kind.tilt + r() * 0.4 + d * 0.04);
      if (d >= 1) nd.y *= kind.flatten;
      branch(end, nd.normalize(), len * (0.7 + r() * 0.14), rad * 0.6, d + 1);
    }
  };
  branch(new THREE.Vector3(0, -0.2, 0), new THREE.Vector3(0.1, 1, 0.05).normalize(), kind.trunk, kind.radius, 0);

  const group = new THREE.Group();
  const wood = new THREE.Mesh(mergeGeometries(tubes)!, new THREE.MeshStandardMaterial({ color: kind.bark, roughness: 0.95 }));
  tubes.forEach((t) => t.dispose());
  wood.castShadow = wood.receiveShadow = true;
  group.add(wood);
  group.add(leaves(mats, cols, kind.glow));
  return group;
}

function leaves(mats: THREE.Matrix4[], cols: THREE.Color[], glow: string) {
  const m = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshStandardMaterial({ alphaMap: alpha(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.75, emissive: glow, emissiveIntensity: 0.4 }),
    mats.length,
  );
  mats.forEach((mx, i) => {
    m.setMatrixAt(i, mx);
    m.setColorAt(i, cols[i]);
  });
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/** A rounded shrub: leaves scattered over an ellipsoid. */
export function shrub(seed: number, size: [number, number, number], colours = ["#3f5a2a", "#4d6a31", "#355024", "#5b7436"]) {
  const r = rng(seed);
  const mats: THREE.Matrix4[] = [];
  const cols: THREE.Color[] = [];
  const count = Math.round(260 * size[0] * size[2]);
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  for (let i = 0; i < count; i++) {
    const u = r() * Math.PI * 2, v = Math.acos(2 * r() - 1) * 0.5;
    const rad = 0.75 + r() * 0.3;
    const p = new THREE.Vector3(Math.sin(v) * Math.cos(u) * size[0] * rad, Math.cos(v) * size[1] * rad, Math.sin(v) * Math.sin(u) * size[2] * rad);
    e.set(r() * Math.PI, r() * Math.PI * 2, 0);
    q.setFromEuler(e);
    const s = 0.12 + r() * 0.08;
    mats.push(new THREE.Matrix4().compose(p, q.clone(), new THREE.Vector3(s, s, s)));
    cols.push(new THREE.Color(colours[Math.floor(r() * colours.length)]).multiplyScalar(0.75 + r() * 0.4));
  }
  const g = new THREE.Group();
  const core = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), new THREE.MeshStandardMaterial({ color: "#1d2814", roughness: 1 }));
  core.scale.set(size[0] * 0.78, size[1] * 0.8, size[2] * 0.78);
  g.add(core);
  g.add(leaves(mats, cols, "#0c1406"));
  return g;
}

/**
 * Grass blades scattered over rectangles, swaying gently. `avoid` removes
 * blades inside the given rectangles (paths, pools, buildings).
 */
export function grass(
  areas: [number, number, number, number][],
  count: number,
  seed: number,
  avoid: [number, number, number, number][] = [],
  height = 0.32,
  skip: (x: number, z: number, u: number) => boolean = () => false,
  ground: (x: number, z: number) => number = () => 0,
) {
  const r = rng(seed);
  const blade = new THREE.PlaneGeometry(0.045, height, 1, 4);
  blade.translate(0, height / 2, 0);
  const pos = blade.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const t = pos.getY(i) / height;
    pos.setX(i, pos.getX(i) * (1 - t * 0.85));
    pos.setZ(i, t * t * 0.08);
  }
  blade.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.85 });
  const time = { value: 0 };
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = time;
    shader.vertexShader = "uniform float uTime;\n" + shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      float h = position.y / ${height.toFixed(3)};
      vec4 base = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
      float sway = sin(uTime * 1.3 + base.x * 0.6 + base.z * 0.45) + 0.4 * sin(uTime * 2.7 + base.z * 1.3);
      transformed.x += sway * 0.05 * h * h;`,
    );
  };

  const total = areas.reduce((s, a) => s + (a[2] - a[0]) * (a[3] - a[1]), 0);
  const m = new THREE.InstancedMesh(blade, mat, count);
  const o = new THREE.Object3D();
  let n = 0;
  const greens = ["#5f6e33", "#6b7a3a", "#7d8442", "#566330", "#8a8a4a", "#77703a"];
  for (const a of areas) {
    const share = Math.round((count * (a[2] - a[0]) * (a[3] - a[1])) / total);
    for (let i = 0; i < share && n < count; i++) {
      const x = a[0] + r() * (a[2] - a[0]);
      const z = a[1] + r() * (a[3] - a[1]);
      if (skip(x, z, r()) || avoid.some(([x0, z0, x1, z1]) => x > x0 && x < x1 && z > z0 && z < z1)) continue;
      o.position.set(x, Math.max(0, ground(x, z)), z);
      o.rotation.set((r() - 0.5) * 0.3, r() * Math.PI * 2, (r() - 0.5) * 0.3);
      const s = 0.6 + r() * 0.8;
      o.scale.set(1, s, 1);
      o.updateMatrix();
      m.setMatrixAt(n, o.matrix);
      m.setColorAt(n, new THREE.Color(greens[Math.floor(r() * greens.length)]).multiplyScalar(0.7 + r() * 0.45));
      n++;
    }
  }
  m.count = n;
  m.receiveShadow = true;
  return { mesh: m, time };
}
