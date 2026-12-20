import { useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { COURT } from "./layout";
import { GINKGO, MAPLE, grass, shrub, tree } from "./plants";
import { rng, turf } from "./textures";

const POND = { x0: 2.4, x1: 7.2, z0: -4.8, z1: -1.4 };

/** A lumpy stone: a subdivided sphere pushed about by smooth noise. */
export function stoneGeometry(seed: number, detail = 4) {
  const r = rng(seed);
  const a = r() * 10, b = r() * 10;
  let g: THREE.BufferGeometry = new THREE.IcosahedronGeometry(1, detail);
  g.deleteAttribute("normal");
  g.deleteAttribute("uv");
  g = mergeVertices(g);
  const p = g.getAttribute("position") as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = 1 + 0.16 * Math.sin(v.x * 2.3 + a) * Math.sin(v.y * 3.1 + b) + 0.06 * Math.sin(v.z * 7 + a * 2) + 0.03 * Math.sin(v.x * 13 + v.y * 11);
    v.multiplyScalar(k);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

export function Garden() {
  const scene = useMemo(() => {
    const g = new THREE.Group();
    const C = COURT;

    // moss and soil under the grass
    const soil = turf();
    soil.repeat.set(3, 2.4);
    const base = new THREE.Mesh(
      new THREE.PlaneGeometry(C.x1 - C.x0, C.z1 - C.z0),
      new THREE.MeshStandardMaterial({ map: soil, color: "#8a8f78", roughness: 1 }),
    );
    base.rotation.x = -Math.PI / 2;
    base.position.set((C.x0 + C.x1) / 2, 0.002, (C.z0 + C.z1) / 2);
    base.receiveShadow = true;
    g.add(base);

    // a winding line of stepping stones from the lobby toward the pond
    const r = rng(404);
    const stoneMat = new THREE.MeshStandardMaterial({ color: "#8e8a82", roughness: 0.85 });
    const avoid: [number, number, number, number][] = [[POND.x0 - 0.3, POND.z0 - 0.3, POND.x1 + 0.3, POND.z1 + 0.3]];
    const path = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.6, 0, 6.6), new THREE.Vector3(-1.2, 0, 4.4), new THREE.Vector3(0.4, 0, 1.6),
      new THREE.Vector3(1.6, 0, -0.6), new THREE.Vector3(1.0, 0, -3.4), new THREE.Vector3(-2.4, 0, -5.2),
    ]);
    const flat = stoneGeometry(9, 3);
    for (let i = 0; i <= 15; i++) {
      const p = path.getPoint(i / 15);
      const s = new THREE.Mesh(flat, stoneMat);
      s.position.set(p.x + (r() - 0.5) * 0.2, 0.02, p.z + (r() - 0.5) * 0.2);
      s.scale.set(0.34 + r() * 0.12, 0.06, 0.28 + r() * 0.1);
      s.rotation.y = r() * Math.PI;
      s.receiveShadow = true;
      g.add(s);
      avoid.push([p.x - 0.45, p.z - 0.4, p.x + 0.45, p.z + 0.4]);
    }

    // the pond: dark still water inside a granite kerb
    const water = new THREE.Mesh(
      new THREE.PlaneGeometry(POND.x1 - POND.x0, POND.z1 - POND.z0),
      new THREE.MeshPhysicalMaterial({ color: "#14201f", roughness: 0.04, metalness: 0.2, envMapIntensity: 1.6, clearcoat: 1 }),
    );
    water.rotation.x = -Math.PI / 2;
    water.position.set((POND.x0 + POND.x1) / 2, -0.05, (POND.z0 + POND.z1) / 2);
    g.add(water);
    const kerb = new THREE.MeshStandardMaterial({ color: "#5d5a55", roughness: 0.7 });
    const kerbs: [number, number, number, number][] = [
      [POND.x0 - 0.25, POND.z0 - 0.25, POND.x1 + 0.25, POND.z0],
      [POND.x0 - 0.25, POND.z1, POND.x1 + 0.25, POND.z1 + 0.25],
      [POND.x0 - 0.25, POND.z0, POND.x0, POND.z1],
      [POND.x1, POND.z0, POND.x1 + 0.25, POND.z1],
    ];
    for (const [x0, z0, x1, z1] of kerbs) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.14, z1 - z0), kerb);
      m.position.set((x0 + x1) / 2, 0.05, (z0 + z1) / 2);
      m.castShadow = m.receiveShadow = true;
      g.add(m);
    }

    // a granite bench by the pond
    const bench = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.12, 0.5), kerb);
    bench.position.set(-0.4, 0.44, -5.1);
    bench.castShadow = true;
    g.add(bench);
    for (const x of [-1.1, 0.3]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.38, 0.42), kerb);
      leg.position.set(x, 0.19, -5.1);
      g.add(leg);
    }

    // boulders
    const rock = new THREE.MeshStandardMaterial({ color: "#46443f", roughness: 0.82 });
    for (const [x, z, sx, sy, sz, ry, seed] of [
      [6.6, -0.6, 0.9, 0.5, 0.7, 0.4, 3], [-6.4, 2.6, 1.1, 0.55, 0.8, 1.9, 8], [-5.6, 3.8, 0.5, 0.3, 0.45, 2.7, 13], [3.1, -5.2, 0.6, 0.35, 0.5, 1.2, 21],
    ]) {
      const m = new THREE.Mesh(stoneGeometry(seed), rock);
      m.position.set(x, sy * 0.35, z);
      m.scale.set(sx, sy, sz);
      m.rotation.y = ry;
      m.castShadow = m.receiveShadow = true;
      g.add(m);
    }

    // trees: a red maple at the heart, a golden ginkgo, a young maple
    const maple = tree(MAPLE, 1996);
    maple.position.set(-2.2, 0, 0.6);
    maple.scale.setScalar(0.95);
    const ginkgo = tree(GINKGO, 2026);
    ginkgo.position.set(5.6, 0, 2.2);
    const young = tree(MAPLE, 77);
    young.position.set(-3.4, 0, -3.9);
    young.scale.setScalar(0.62);
    g.add(maple, ginkgo, young);
    avoid.push([-2.8, 0, -1.6, 1.2], [5.1, 1.7, 6.1, 2.7]);

    // shrubs along the edges
    for (const [x, z, sx, sy, sz, seed] of [
      [-6.7, 5.6, 1.1, 0.8, 0.9, 1], [7.6, 5.9, 0.9, 0.7, 0.9, 2], [7.9, -5.1, 1.0, 0.8, 0.8, 3],
      [-6.9, -1.4, 0.8, 0.6, 0.8, 4], [1.2, -5.3, 1.2, 0.6, 0.55, 5], [-3.6, 5.8, 0.7, 0.5, 0.6, 6], [7.9, 0.6, 0.7, 0.6, 0.7, 7],
    ]) {
      const s = shrub(seed * 31, [sx, sy, sz]);
      s.position.set(x, 0, z);
      g.add(s);
      avoid.push([x - sx * 0.7, z - sz * 0.7, x + sx * 0.7, z + sz * 0.7]);
    }

    // low lantern posts
    const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffc98f").multiplyScalar(2.2), toneMapped: false });
    for (const [x, z] of [[-1.6, 5.8], [1.8, -2.2], [-4.6, -2.6]]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.55, 0.16), kerb);
      post.position.set(x, 0.275, z);
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.12), glow);
      lamp.position.set(x, 0.5, z);
      g.add(post, lamp);
    }

    const turfGrass = grass([[C.x0 + 0.2, C.z0 + 0.2, C.x1 - 0.2, C.z1 - 0.2]], 22000, 5, avoid, 0.28);
    g.add(turfGrass.mesh);
    return { group: g, time: turfGrass.time };
  }, []);

  useFrame((s) => {
    scene.time.value = s.clock.elapsedTime;
  });

  return (
    <group>
      <primitive object={scene.group} />
      <Uplight from={[-0.4, 0.15, 1.2]} to={[-2.2, 6.2, 0.6]} />
      <Uplight from={[-3.4, 0.15, -2.2]} to={[-2.2, 5.8, 0.6]} />
      <Uplight from={[4.4, 0.15, 3.6]} to={[5.6, 6.5, 2.2]} />
    </group>
  );
}

function Uplight({ from, to }: { from: [number, number, number]; to: [number, number, number] }) {
  const target = useMemo(() => {
    const o = new THREE.Object3D();
    o.position.set(...to);
    return o;
  }, [to]);
  return (
    <>
      <primitive object={target} />
      <spotLight position={from} target={target} color="#ffd2a0" intensity={140} angle={0.6} penumbra={0.8} distance={16} decay={2} />
    </>
  );
}
