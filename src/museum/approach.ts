// The approach to the museum: a wide mirror pool against the terrace, one long
// bed of lavender beside the walk, a bench, a bronze ring in the water, and a
// few visitors about.
import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Painter, at, person, picnic } from "./life";
import { rng } from "./textures";
import { seasonal } from "./weather";
import { groundHeight } from "./countryside";
import { world } from "./collide";
import { POOL, WALK, along, drive } from "./route";
import { mirrorPool, mirrored } from "./mirror";

const BED = { x0: WALK.x1 + 0.25, x1: WALK.x1 + 2.6, z0: WALK.z0 + 0.4, z1: WALK.z1 - 0.4 };
const RING = { x: -13.4, z: 36.4 };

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

export function approach(crowd: Painter) {
  const g = new THREE.Group();
  const r = rng(2024);
  const P = POOL;
  world.keepOut.approach = [
    [P.x0, P.z0, P.x1, P.z1],
    [BED.x0, BED.z0, BED.x1 + 1.1, BED.z1],
  ];
  world.posts.approach = [[-29, 60, 1.3]];
  const o = new THREE.Object3D();

  // ---- the mirror pool: brim-full, against the terrace, in a fine stone edge
  const edge = new THREE.MeshStandardMaterial({ color: "#c4bbab", roughness: 0.7 });
  const pool = mirrorPool(P.x1 - P.x0, P.z1 - P.z0);
  pool.rotation.x = -Math.PI / 2;
  pool.position.set((P.x0 + P.x1) / 2, 0.035, (P.z0 + P.z1) / 2);
  g.add(pool);
  const K = 0.22;
  for (const [x0, z0, x1, z1] of [
    [P.x0 - K, P.z0 - K, P.x1 + K, P.z0],
    [P.x0 - K, P.z1, P.x1 + K, P.z1 + K],
    [P.x0 - K, P.z0, P.x0, P.z1],
    [P.x1, P.z0, P.x1 + K, P.z1],
  ]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.1, z1 - z0), edge);
    m.position.set((x0 + x1) / 2, 0.02, (z0 + z1) / 2);
    m.receiveShadow = true;
    g.add(m);
  }

  // ---- one long bed beside the walk: a haze of lavender and soft grasses in a
  // single muted colour, with a low clipped hedge behind
  const spike = new THREE.ConeGeometry(0.022, 0.2, 4);
  spike.translate(0, 0.1, 0);
  const stems: [number, number][] = [];
  for (let z = BED.z0 + 0.3; z < BED.z1 - 0.3; z += 0.5)
    for (let x = BED.x0 + 0.35; x < BED.x1 - 0.2; x += 0.5) stems.push([x + (r() - 0.5) * 0.12, z + (r() - 0.5) * 0.12]);
  const mound = new THREE.InstancedMesh(blob(1, 5, 0.1), seasonal(new THREE.MeshStandardMaterial({ color: "#66735a", roughness: 1 }), "foliage"), stems.length);
  const PER = 26;
  const heads = new THREE.InstancedMesh(spike, new THREE.MeshStandardMaterial({ roughness: 1 }), stems.length * PER);
  const tone = new THREE.Color();
  stems.forEach(([x, z], i) => {
    const s = 0.9 + r() * 0.25;
    o.position.set(x, 0.12, z);
    o.rotation.set(0, r() * 6, 0);
    o.scale.set(0.31 * s, 0.27 * s, 0.31 * s);
    o.updateMatrix();
    mound.setMatrixAt(i, o.matrix);
    for (let k = 0; k < PER; k++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 0.3 * s;
      o.position.set(x + Math.cos(a) * d, 0.3 * s + (0.3 - d) * 0.35 + r() * 0.06, z + Math.sin(a) * d);
      o.rotation.set(Math.sin(a) * d * 1.2, 0, -Math.cos(a) * d * 1.2);
      o.scale.setScalar(0.8 + r() * 0.5);
      o.updateMatrix();
      heads.setMatrixAt(i * PER + k, o.matrix);
      heads.setColorAt(i * PER + k, tone.set("#7d7396").multiplyScalar(0.8 + r() * 0.35));
    }
  });
  mound.receiveShadow = heads.receiveShadow = true;
  g.add(mound, heads);
  const hedge = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.62, BED.z1 - BED.z0), seasonal(new THREE.MeshStandardMaterial({ color: "#46582f", roughness: 1 }), "foliage"));
  hedge.position.set(BED.x1 + 0.55, 0.31, (BED.z0 + BED.z1) / 2);
  hedge.castShadow = hedge.receiveShadow = true;
  g.add(hedge);

  // ---- a long oak bench on the terrace, facing the water
  const bench = new Painter();
  bench.add(new THREE.BoxGeometry(5.2, 0.09, 0.5), "#8c6f52", at(-9.6, 0.44, 30));
  for (const dx of [-1.9, 1.9]) bench.add(new THREE.BoxGeometry(0.5, 0.4, 0.42), "#aba294", at(-9.6 + dx, 0.2, 30));
  world.keepOut.bench = [[-12.2, 29.75, -7, 30.25]];
  const bm = new THREE.Mesh(bench.merge(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }));
  bm.castShadow = true;
  g.add(bm);

  // ---- a slender bronze ring standing in the pool, closed by its reflection
  const ring = mirrored(new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.13, 16, 96), new THREE.MeshStandardMaterial({ color: "#6f5238", metalness: 0.85, roughness: 0.38, envMapIntensity: 1 })));
  ring.position.set(RING.x, 1.62, RING.z);
  ring.rotation.y = 0.35;
  ring.castShadow = true;
  g.add(ring);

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
  walk(-14.6, 31, face(-14.6, 31, RING.x, RING.z), 12, "look"); // at the ring
  walk(9, 21.4, face(9, 21.4, 2, 14), 21, "stand"); // on the forecourt, looking up
  walk(10.1, 22, face(10.1, 22, 2, 14), 22, "stand");
  person(crowd, 31, "sitBench", at(-8.4, 0.02, 30, 0, 0)); // on the bench, facing the water

  // a picnic on the meadow by the lake
  g.add(picnic(-29, groundHeight(-29, 60), 60, 0.5, crowd, "#b2322b", 1));

  return g;
}
