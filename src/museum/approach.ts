// The approach to the museum: a square pool in a stone water court before the
// doors, flower borders and clipped yews either side, benches, three
// sculptures on the lawn, and a few visitors about.
import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { ENTRY_X } from "./layout";
import { Painter, at, person, picnic } from "./life";
import { rng } from "./textures";
import { seasonal } from "./weather";
import { groundHeight } from "./countryside";
import { world } from "./collide";
import { PLAZA, POOL, along, drive } from "./route";

// a flower border down each side of the court, a low box hedge behind it
const BORDERS = [PLAZA.x0 - 1.9, PLAZA.x1 + 0.3].map((x0) => ({ x0, x1: x0 + 1.6, z0: PLAZA.z0 + 1, z1: PLAZA.z1 - 0.6 }));
const RING = { x: -22, z: 30 };

function blob(detail: number, seed: number, amount: number) {
  let g: THREE.BufferGeometry = new THREE.IcosahedronGeometry(1, detail);
  g.deleteAttribute("normal");
  g.deleteAttribute("uv");
  g = mergeVertices(g);
  const p = g.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 1 + amount * (Math.sin(x * 3.1 + seed) * Math.sin(y * 2.7 + seed) + 0.5 * Math.sin(z * 4.3 + x * 2));
    p.setXYZ(i, x * k, y * k, z * k);
  }
  g.computeVertexNormals();
  return g;
}

export function approach(water: THREE.Material, crowd: Painter) {
  const g = new THREE.Group();
  const r = rng(2024);
  world.keepOut.approach = [
    [POOL.x0 - 0.35, POOL.z0 - 0.35, POOL.x1 + 0.35, POOL.z1 + 0.35],
    ...BORDERS.map((b) => [b.x0 - 0.9, b.z0, b.x1 + 0.9, b.z1] as [number, number, number, number]),
  ];
  world.posts.approach = [[RING.x, RING.z, 1.4], [-20, 66, 1.0], [-18, 98, 1.0], [-36, 86, 1.3], [-50, 40, 1.3]];
  const o = new THREE.Object3D();

  // ---- the reflecting pool, in a crisp stone kerb
  const P = POOL;
  const kerb = new THREE.MeshStandardMaterial({ color: "#b4ada1", roughness: 0.75 });
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(P.x1 - P.x0, P.z1 - P.z0), water);
  pool.rotation.x = -Math.PI / 2;
  pool.position.set((P.x0 + P.x1) / 2, 0.12, (P.z0 + P.z1) / 2);
  g.add(pool);
  const K = 0.35;
  for (const [x0, z0, x1, z1] of [
    [P.x0 - K, P.z0 - K, P.x1 + K, P.z0],
    [P.x0 - K, P.z1, P.x1 + K, P.z1 + K],
    [P.x0 - K, P.z0, P.x0, P.z1],
    [P.x1, P.z0, P.x1 + K, P.z1],
  ]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.26, z1 - z0), kerb);
    m.position.set((x0 + x1) / 2, 0.13, (z0 + z1) / 2);
    m.receiveShadow = m.castShadow = true;
    g.add(m);
  }

  // ---- flower borders down both sides of the court, with box hedge and yews behind
  // a soft green mound, studded with small flower heads
  const moundMat = seasonal(new THREE.MeshStandardMaterial({ color: "#4a6233", roughness: 1 }), "foliage");
  const moundGeo = blob(1, 5, 0.1);
  const mounds: [number, number][] = [];
  for (const B of BORDERS) for (let z = B.z0; z < B.z1; z += 1.1) mounds.push([(B.x0 + B.x1) / 2 + (r() - 0.5) * 0.3, z]);
  const mm = new THREE.InstancedMesh(moundGeo, moundMat, mounds.length);
  mounds.forEach(([x, z], i) => {
    o.position.set(x, 0.05, z);
    o.scale.set(0.85, 0.42 + r() * 0.12, 0.8);
    o.rotation.y = r() * 6;
    o.updateMatrix();
    mm.setMatrixAt(i, o.matrix);
  });
  mm.receiveShadow = true;
  g.add(mm);
  const flowerGeo = blob(0, 3, 0.1);
  const COLOURS = ["#8f7cc0", "#a28fcc", "#7b68a8", "#e9e5da", "#c98aa6", "#9b88c9", "#e2c45e", "#f0efe8"];
  const flowers: [number, number, number, string][] = [];
  for (const B of BORDERS)
    for (let z = B.z0; z < B.z1; z += 0.26)
      for (let x = B.x0; x < B.x1; x += 0.24) {
        const c = COLOURS[Math.floor((Math.sin(z * 0.21) * 0.5 + 0.5) * 3 + r() * 4) % COLOURS.length];
        const edge = 1 - Math.abs((x - (B.x0 + B.x1) / 2) / ((B.x1 - B.x0) / 2));
        flowers.push([x + (r() - 0.5) * 0.2, z + (r() - 0.5) * 0.2, 0.2 + edge * 0.28 + r() * 0.1, c]);
      }
  const fm = new THREE.InstancedMesh(flowerGeo, new THREE.MeshStandardMaterial({ roughness: 0.9 }), flowers.length);
  flowers.forEach(([x, z, h, c], i) => {
    const s = 0.05 + r() * 0.04;
    o.position.set(x, h, z);
    o.scale.set(s, s * (c === "#8f7cc0" || c === "#7b68a8" ? 2.6 : 1), s);
    o.rotation.y = r() * 6;
    o.updateMatrix();
    fm.setMatrixAt(i, o.matrix);
    fm.setColorAt(i, new THREE.Color(c));
  });
  fm.computeBoundingSphere();
  g.add(fm);

  const hedgeMat = seasonal(new THREE.MeshStandardMaterial({ color: "#3f5a2c", roughness: 1 }), "foliage");
  for (const B of BORDERS) {
    const outer = B.x0 < ENTRY_X ? B.x0 - 0.55 : B.x1 + 0.55;
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.75, B.z1 - B.z0), hedgeMat);
    box.position.set(outer, 0.375, (B.z0 + B.z1) / 2);
    box.castShadow = box.receiveShadow = true;
    g.add(box);
  }

  // ---- clipped yew cones at the corners of the court and where the drive leaves it
  const cone = new THREE.ConeGeometry(0.9, 2.8, 14, 3);
  cone.translate(0, 1.4, 0);
  const yews: [number, number][] = [];
  for (const B of BORDERS) {
    const x = B.x0 < ENTRY_X ? B.x0 - 0.55 : B.x1 + 0.55;
    yews.push([x, B.z0 - 0.9], [x, B.z1 + 0.9]);
  }
  for (const s of along(drive, 9, 2.5, 30)) for (const side of [-1, 1]) yews.push([s.x - s.dz * side * 3.6, s.z + s.dx * side * 3.6]);
  const ym = new THREE.InstancedMesh(cone, seasonal(new THREE.MeshStandardMaterial({ color: "#2f4426", roughness: 1 }), "foliage"), yews.length);
  yews.forEach(([x, z], i) => {
    o.position.set(x, groundHeight(x, z), z);
    o.scale.set(1, 1, 1);
    o.updateMatrix();
    ym.setMatrixAt(i, o.matrix);
  });
  ym.castShadow = true;
  g.add(ym);
  world.posts.yews = yews.map(([x, z]) => [x, z, 0.7] as [number, number, number]);

  // ---- benches on the west walk of the court, facing the pool
  const bench = new Painter();
  for (const z of [37.5, 42.5]) {
    const x = PLAZA.x0 + 1.1;
    bench.add(new THREE.BoxGeometry(0.55, 0.08, 2), "#8c6a48", at(x, 0.46, z));
    bench.add(new THREE.BoxGeometry(0.08, 0.45, 2), "#8c6a48", at(x - 0.26, 0.74, z, 0, 0, 0.12));
    for (const dz of [-0.85, 0.85]) bench.add(new THREE.BoxGeometry(0.5, 0.46, 0.08), "#2b2622", at(x, 0.23, z + dz));
  }
  const bm = new THREE.Mesh(bench.merge(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }));
  bm.castShadow = true;
  g.add(bm);

  // ---- three sculptures on the west lawn
  const bronze = new THREE.MeshStandardMaterial({ color: "#7a5a3a", metalness: 0.85, roughness: 0.32, envMapIntensity: 1.2 });
  const steel = new THREE.MeshStandardMaterial({ color: "#d9dadc", metalness: 1, roughness: 0.12, envMapIntensity: 1.4 });
  const plinth = new THREE.MeshStandardMaterial({ color: "#c9c2b6", roughness: 0.85 });
  const addPlinth = (x: number, z: number, w: number, h: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), plinth);
    m.position.set(x, h / 2, z);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
  };
  // a great bronze ring, standing on edge
  addPlinth(RING.x, RING.z, 2.4, 0.4);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.32, 18, 64), bronze);
  ring.position.set(RING.x, 2.7, RING.z);
  ring.rotation.y = 0.6;
  ring.castShadow = true;
  g.add(ring);
  // a polished steel ribbon, twisting upward
  addPlinth(-20, 66, 1.6, 0.5);
  const twist = new THREE.CatmullRomCurve3(
    Array.from({ length: 40 }, (_, i) => {
      const t = i / 39;
      return new THREE.Vector3(Math.sin(t * 5.2) * 0.7, 0.5 + t * 4.2, Math.cos(t * 5.2) * 0.7 * (1 - t * 0.4));
    }),
  );
  const ribbon = new THREE.Mesh(new THREE.TubeGeometry(twist, 120, 0.16, 10), steel);
  ribbon.position.set(-20, 0, 66);
  ribbon.scale.set(1, 1, 0.45);
  ribbon.castShadow = true;
  g.add(ribbon);
  // a cairn of smooth stone discs
  const discs = new Painter();
  let y = 0;
  for (let i = 0; i < 6; i++) {
    const rad = 0.9 - i * 0.11 + (r() - 0.5) * 0.08, h = 0.34 - i * 0.02;
    discs.add(new THREE.CylinderGeometry(rad, rad * 1.04, h, 28), i % 2 ? "#5d5a55" : "#8a857c", at((r() - 0.5) * 0.12, y + h / 2, (r() - 0.5) * 0.12, (r() - 0.5) * 0.06, 0, (r() - 0.5) * 0.06));
    y += h;
  }
  const cairn = new THREE.Mesh(discs.merge(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }));
  cairn.position.set(-18, 0, 98);
  cairn.castShadow = true;
  g.add(cairn);

  // ---- visitors, not many
  const face = (x: number, z: number, tx: number, tz: number) => Math.atan2(tx - x, tz - z);
  const walk = (x: number, z: number, turn: number, seed: number, pose: "walk" | "stand" | "look" = "walk") =>
    person(crowd, seed, pose, at(x, 0.02, z, 0, turn), 0.95 + (seed % 5) * 0.02);
  // a couple walking up the drive, someone heading out
  const inA = along(drive, 1, 14)[0], out = along(drive, 1, 38)[0];
  const up = Math.atan2(-inA.dx, -inA.dz);
  for (const [k, seed] of [[-0.45, 3], [0.45, 4]]) {
    const x = inA.x - inA.dz * k, z = inA.z + inA.dx * k;
    person(crowd, seed, "walk", at(x, groundHeight(x, z) + 0.02, z, 0, up), 0.97);
  }
  person(crowd, 7, "walk", at(out.x + out.dz * 0.8, groundHeight(out.x, out.z) + 0.02, out.z - out.dx * 0.8, 0, Math.atan2(out.dx, out.dz)), 0.99);
  walk(RING.x + 1.8, RING.z + 1.6, face(RING.x + 1.8, RING.z + 1.6, RING.x, RING.z), 12, "look"); // at the ring
  walk(-21.6, 64.2, face(-21.6, 64.2, -20, 66), 15, "look"); // at the ribbon
  walk(3, 23, face(3, 23, 0, 14), 21, "stand"); // on the forecourt, looking up
  walk(4.1, 23.6, face(4.1, 23.6, 0, 14), 22, "stand");
  walk(POOL.x0 - 0.9, 35.2, face(POOL.x0 - 0.9, 35.2, ENTRY_X, 41), 23, "look"); // by the pool
  person(crowd, 31, "sitBench", at(PLAZA.x0 + 1.25, 0.02, 42.9, 0, Math.PI / 2)); // on a bench

  // a picnic on the meadow by the lake, and another further along the shore
  g.add(picnic(-36, groundHeight(-36, 86), 86, 0.5, crowd, "#b2322b", 1));
  g.add(picnic(-50, groundHeight(-50, 40), 40, -0.9, crowd, "#3a5a8a", 2));

  return g;
}
