// The woods around the museum: the building sits in a clearing at the foot of
// low wooded hills, with a long meadow opening south along the path. Trees are
// instanced from a few shapes grown in code, near ones finer than far ones.
import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { ENTRY_X } from "./layout";
import { rng } from "./textures";

const CENTRE = { x: 2, z: 0 };

/** > 0 inside the clearing and the meadow; < 0 in the woods (metres from the edge). */
export function openness(x: number, z: number) {
  const dx = x - CENTRE.x, dz = z - CENTRE.z;
  const a = Math.atan2(dz, dx);
  const ring = 50 + 8 * Math.sin(3 * a + 1) + 5 * Math.sin(7 * a + 2) + 3 * Math.sin(13 * a) - Math.hypot(dx, dz);
  let meadow = -Infinity;
  if (z > 0) {
    const half = 46 + 0.22 * z + 6 * Math.sin(z * 0.05) + 4 * Math.sin(z * 0.13 + 1);
    meadow = half - Math.abs(x - ENTRY_X - 6) - Math.max(0, z - 230);
  }
  return Math.max(ring, meadow);
}

/** Ground height: flat in the clearing, rising into soft wooded hills. */
export function groundHeight(x: number, z: number) {
  const out = -openness(x, z);
  if (out <= 0) return 0;
  const rise = THREE.MathUtils.smoothstep(out, 0, 90);
  const swell =
    9 + 6 * Math.sin(x * 0.012 + 1.1) * Math.sin(z * 0.01 + 0.4) + 4 * Math.sin((x + 2 * z) * 0.017) + 2 * Math.sin(x * 0.05 - z * 0.03);
  const behind = z < 0 ? 1.5 : 0.9; // the hill behind the museum stands taller
  return Math.max(0, rise * swell * behind);
}

/** Smoothly lumpy: welds the shape, pushes it about with soft noise, and keeps
 *  the normals smooth so the crowns read as foliage, not facets. */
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

function paint(g: THREE.BufferGeometry, fn: (y: number, i: number) => THREE.Color) {
  const p = g.getAttribute("position") as THREE.BufferAttribute;
  const c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const col = fn(p.getY(i), i);
    c.set([col.r, col.g, col.b], i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(c, 3));
  return g;
}

const bark = new THREE.Color("#2a231d");

const trunkOf = (h: number, r0: number, r1: number, seg: number) => {
  const t = new THREE.CylinderGeometry(r0, r1, h, seg, 1, true).toNonIndexed();
  t.deleteAttribute("uv");
  t.translate(0, h / 2, 0);
  return paint(t, () => bark);
};

/** A broadleaf: a trunk and a rounded crown of soft clumps, darker inside and below. */
function broadleaf(seed: number, detail: number) {
  const r = rng(seed);
  const parts: THREE.BufferGeometry[] = [trunkOf(5.4, 0.14, 0.3, 6)];
  const clumps = detail ? 8 : 3;
  const top = 6.4;
  for (let i = 0; i < clumps; i++) {
    const s = (detail ? 1.25 : 1.7) + r() * 0.9;
    const a = r() * Math.PI * 2;
    const d = i === 0 ? 0 : 1 + r() * 1.7;
    const y = top + (r() - 0.35) * 2.6 - d * 0.35;
    const g = lumpy(new THREE.IcosahedronGeometry(s * (detail ? 1 : 1.2), detail ? 1 : 0), seed * 7 + i, detail ? 0.16 : 0.1);
    g.translate(Math.cos(a) * d, y, Math.sin(a) * d * 0.9);
    parts.push(paint(g, (py, k) => {
      const pp = g.getAttribute("position") as THREE.BufferAttribute;
      const inner = Math.hypot(pp.getX(k), pp.getZ(k)) / 3.4; // 0 at the core, ~1 at the rim
      const lift = THREE.MathUtils.clamp((py - 4.2) / 5, 0, 1);
      const v = 0.32 + 0.36 * lift + 0.3 * THREE.MathUtils.clamp(inner, 0, 1);
      return new THREE.Color().setRGB(v, v, v * 0.94);
    }));
  }
  return mergeGeometries(parts)!;
}

/** A conifer: a slim spire of soft, drooping tiers. */
function conifer(seed: number, detail: number) {
  const parts: THREE.BufferGeometry[] = [trunkOf(3, 0.1, 0.22, 5)];
  const tiers = detail ? 6 : 3;
  for (let i = 0; i < tiers; i++) {
    const t = i / tiers;
    const rad = 2.1 * (1 - t * 0.72);
    const g = lumpy(new THREE.ConeGeometry(rad, 3.2 - t * 1.2, detail ? 12 : 7, 2, false), seed * 5 + i, 0.07);
    g.translate(0, 3.2 + i * (8.6 / tiers), 0);
    parts.push(paint(g, (y) => {
      const k = 0.42 + THREE.MathUtils.clamp(y / 13, 0, 1) * 0.42;
      return new THREE.Color().setRGB(k, k, k * 0.97);
    }));
  }
  return mergeGeometries(parts)!;
}

const LEAVES = ["#3e4a28", "#47532c", "#354124", "#4f562c", "#3a4526", "#5a5a2e", "#6c5a2e"];
const NEEDLES = ["#26321f", "#2c3a25", "#1f2b1c"];

/** All the woods, as four instanced meshes. */
export function forest() {
  const r = rng(4242);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, envMapIntensity: 0.35 });
  const shapes = [
    { geo: broadleaf(11, 1), far: false, conifer: false },
    { geo: conifer(12, 1), far: false, conifer: true },
    { geo: broadleaf(13, 0), far: true, conifer: false },
    { geo: conifer(14, 0), far: true, conifer: true },
  ];
  const spots: { x: number; z: number; s: number; far: boolean; conifer: boolean }[] = [];
  const place = (x: number, z: number, far: boolean) => {
    const open = openness(x, z);
    if (open > -2.5) return;
    // a ragged edge: some trees step into the clearing's margin, some hang back
    if (open > -9 && r() < 0.35) return;
    const conif = !far && r() < (z < -30 ? 0.22 : 0.1);
    spots.push({ x, z, s: (far ? 1.5 : 1) * (0.75 + r() * 0.6), far, conifer: conif });
  };
  // near belt: dense and fine
  for (let x = -260; x < 260; x += 8)
    for (let z = -260; z < 300; z += 8) {
      const jx = x + (r() - 0.5) * 7, jz = z + (r() - 0.5) * 7;
      if (openness(jx, jz) < -75) continue;
      place(jx, jz, false);
    }
  // far woods: sparser, coarser, larger
  for (let x = -560; x < 560; x += 19)
    for (let z = -560; z < 560; z += 19) {
      const jx = x + (r() - 0.5) * 17, jz = z + (r() - 0.5) * 17;
      if (Math.hypot(jx, jz) > 560 || openness(jx, jz) >= -75) continue;
      place(jx, jz, true);
    }

  // one instanced mesh per shape and patch of ground, so the patches out of
  // view are skipped (inside the building most of the woods are)
  const group = new THREE.Group();
  const o = new THREE.Object3D();
  for (const shape of shapes) {
    const size = shape.far ? 220 : 110;
    const patches = new Map<string, typeof spots>();
    for (const p of spots) {
      if (p.far !== shape.far || p.conifer !== shape.conifer) continue;
      const key = `${Math.floor(p.x / size)},${Math.floor(p.z / size)}`;
      const list = patches.get(key) ?? [];
      list.push(p);
      patches.set(key, list);
    }
    const palette = shape.conifer ? NEEDLES : LEAVES;
    for (const mine of patches.values()) {
      const m = new THREE.InstancedMesh(shape.geo, mat, mine.length);
      mine.forEach((p, i) => {
        o.position.set(p.x, groundHeight(p.x, p.z) - 0.3, p.z);
        o.rotation.set((r() - 0.5) * 0.06, r() * Math.PI * 2, (r() - 0.5) * 0.06);
        const tall = p.s * (0.85 + r() * 0.35);
        o.scale.set(p.s, tall, p.s);
        o.updateMatrix();
        m.setMatrixAt(i, o.matrix);
        m.setColorAt(i, new THREE.Color(palette[Math.floor(r() * palette.length)]).multiplyScalar(0.85 + r() * 0.35));
      });
      m.instanceMatrix.needsUpdate = true;
      m.computeBoundingSphere();
      group.add(m);
    }
  }
  return { group, count: spots.length, near: spots.filter((p) => !p.far).length };
}
