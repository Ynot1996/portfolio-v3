// The approach to the museum: a long reflecting pool beside the path, flower
// borders, clipped yew cones, benches and three sculptures on the lawn, and a
// few visitors about.
import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { ENTRY_X } from "./layout";
import { Painter, at, person, picnic } from "./life";
import { rng } from "./textures";
import { seasonal } from "./weather";
import { groundHeight } from "./countryside";
import { world } from "./collide";

export const POOL = { x0: ENTRY_X - 8.6, x1: ENTRY_X - 3.4, z0: 36, z1: 104 };
const BORDER = { x0: ENTRY_X + 2.3, x1: ENTRY_X + 3.9, z0: 33, z1: 150 };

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
  world.keepOut.approach = [[POOL.x0 - 0.35, POOL.z0 - 0.35, POOL.x1 + 1.4, POOL.z1 + 0.35]];
  world.posts.approach = [[-19, 30, 1.4], [-20, 66, 1.0], [-18, 98, 1.0], [-36, 86, 1.3], [-50, 40, 1.3]];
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

  // ---- flower borders along the east side of the path, and a low box hedge on the west
  // a soft green mound, studded with small flower heads
  const moundMat = seasonal(new THREE.MeshStandardMaterial({ color: "#4a6233", roughness: 1 }), "foliage");
  const moundGeo = blob(1, 5, 0.1);
  const mounds: [number, number][] = [];
  for (let z = BORDER.z0; z < BORDER.z1; z += 1.1) mounds.push([(BORDER.x0 + BORDER.x1) / 2 + (r() - 0.5) * 0.3, z]);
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
  for (let z = BORDER.z0; z < BORDER.z1; z += 0.26)
    for (let x = BORDER.x0; x < BORDER.x1; x += 0.24) {
      const c = COLOURS[Math.floor((Math.sin(z * 0.21) * 0.5 + 0.5) * 3 + r() * 4) % COLOURS.length];
      const edge = 1 - Math.abs((x - (BORDER.x0 + BORDER.x1) / 2) / ((BORDER.x1 - BORDER.x0) / 2));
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
  const boxHedge = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.6, P.z1 - P.z0 + 0.7), hedgeMat);
  boxHedge.position.set(P.x1 + 1.05, 0.3, (P.z0 + P.z1) / 2);
  boxHedge.castShadow = boxHedge.receiveShadow = true;
  g.add(boxHedge);

  // ---- clipped yew cones behind the border
  const cone = new THREE.ConeGeometry(0.9, 2.8, 14, 3);
  cone.translate(0, 1.4, 0);
  const yews: number[] = [];
  for (let z = 40; z < 148; z += 13) yews.push(z);
  const ym = new THREE.InstancedMesh(cone, seasonal(new THREE.MeshStandardMaterial({ color: "#2f4426", roughness: 1 }), "foliage"), yews.length);
  yews.forEach((z, i) => {
    o.position.set(BORDER.x1 + 1.2, 0, z);
    o.scale.set(1, 1, 1);
    o.updateMatrix();
    ym.setMatrixAt(i, o.matrix);
  });
  ym.castShadow = true;
  g.add(ym);

  // ---- benches facing the pool, from the lawn to the west
  const bench = new Painter();
  for (const z of [52, 78]) {
    const x = P.x0 - 3.2;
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
  addPlinth(-19, 30, 2.4, 0.4);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.32, 18, 64), bronze);
  ring.position.set(-19, 2.7, 30);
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
  walk(ENTRY_X - 0.6, 58, Math.PI, 3); // a couple walking up to the doors
  walk(ENTRY_X + 0.1, 58.4, Math.PI, 4);
  walk(ENTRY_X + 0.6, 122, 0, 7); // someone heading out
  walk(-17.2, 31.6, face(-17.2, 31.6, -19, 30), 12, "look"); // at the ring
  walk(-21.6, 64.2, face(-21.6, 64.2, -20, 66), 15, "look"); // at the ribbon
  walk(3, 23, face(3, 23, 0, 14), 21, "stand"); // on the forecourt, looking up
  walk(4.1, 23.6, face(4.1, 23.6, 0, 14), 22, "stand");
  person(crowd, 31, "sitBench", at(P.x0 - 3.05, 0.02, 78.4, 0, Math.PI / 2)); // by the pool

  // a picnic on the meadow by the lake, and another further along the shore
  g.add(picnic(-36, groundHeight(-36, 86), 86, 0.5, crowd, "#b2322b", 1));
  g.add(picnic(-50, groundHeight(-50, 40), 40, -0.9, crowd, "#3a5a8a", 2));

  return g;
}
