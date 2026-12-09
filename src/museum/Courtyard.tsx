import { useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { R_GLASS } from "./layout";
import { gravel, leaf, rng } from "./textures";

const LEAF_COLOURS = ["#9e2414", "#b8321a", "#c9441c", "#d65d22", "#a8301b", "#e07b2a", "#7f1d12"];

/** A Japanese maple, grown from a fixed seed so it looks the same every visit. */
function grow(seed: number) {
  const r = rng(seed);
  const tubes: THREE.BufferGeometry[] = [];
  const leaves: THREE.Matrix4[] = [];
  const colours: THREE.Color[] = [];
  const MAX = 5;
  const up = new THREE.Vector3(0, 1, 0);
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();

  const addLeaves = (at: THREE.Vector3, spread: number, count: number) => {
    for (let k = 0; k < count; k++) {
      const p = new THREE.Vector3(r() - 0.5, (r() - 0.5) * 0.7, r() - 0.5).multiplyScalar(spread * 2).add(at);
      e.set(r() * Math.PI, r() * Math.PI * 2, r() * Math.PI);
      q.setFromEuler(e);
      const s = 0.13 + r() * 0.09;
      leaves.push(new THREE.Matrix4().compose(p, q.clone(), new THREE.Vector3(s, s, s)));
      colours.push(new THREE.Color(LEAF_COLOURS[Math.floor(r() * LEAF_COLOURS.length)]).multiplyScalar(0.8 + r() * 0.4));
    }
  };

  const branch = (start: THREE.Vector3, dir: THREE.Vector3, len: number, rad: number, depth: number) => {
    const bend = new THREE.Vector3(r() - 0.5, r() * 0.2, r() - 0.5).multiplyScalar(len * 0.25);
    const end = start.clone().addScaledVector(dir, len).add(bend);
    const mid = start.clone().addScaledVector(dir, len * 0.5).add(bend.clone().multiplyScalar(-0.4));
    const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
    tubes.push(new THREE.TubeGeometry(curve, depth < 2 ? 10 : 4, rad, depth < 2 ? 10 : 5, false));
    if (depth >= MAX - 1) addLeaves(end, 0.55 + (MAX - depth) * 0.1, depth === MAX ? 46 : 14);
    if (depth === MAX) return;
    const n = depth === 0 ? 3 : r() < 0.55 ? 2 : 3;
    const turn0 = r() * Math.PI * 2;
    for (let i = 0; i < n; i++) {
      const side = new THREE.Vector3().crossVectors(dir, up);
      if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
      side.normalize().applyAxisAngle(dir, turn0 + (i / n) * Math.PI * 2 + (r() - 0.5) * 0.6);
      const tilt = 0.45 + r() * 0.4 + depth * 0.04;
      const d = dir.clone().applyAxisAngle(side, tilt);
      // maples spread wide: flatten the upper branches toward the horizontal
      if (depth >= 1) d.y *= 0.62;
      d.normalize();
      branch(end, d, len * (0.7 + r() * 0.14), rad * 0.6, depth + 1);
    }
  };

  branch(new THREE.Vector3(0, -0.2, 0), new THREE.Vector3(0.12, 1, 0.05).normalize(), 3.0, 0.3, 0);
  const wood = mergeGeometries(tubes)!;
  tubes.forEach((t) => t.dispose());
  return { wood, leaves, colours };
}

function stone(seed: number) {
  const r = rng(seed);
  const a = r() * 10, b = r() * 10;
  let g: THREE.BufferGeometry = new THREE.IcosahedronGeometry(1, 5);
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

export function Courtyard() {
  const ground = useMemo(() => gravel(R_GLASS), []);
  const tree = useMemo(() => {
    const { wood, leaves, colours } = grow(1996);
    const alpha = leaf();
    const mat = new THREE.MeshStandardMaterial({
      alphaMap: alpha, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.75,
      emissive: "#5a1206", emissiveIntensity: 0.35,
    });
    const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mat, leaves.length);
    leaves.forEach((mx, i) => {
      m.setMatrixAt(i, mx);
      m.setColorAt(i, colours[i]);
    });
    m.castShadow = true;
    m.receiveShadow = true;
    return { wood, leavesMesh: m };
  }, []);
  const stones = useMemo(() => [stone(3), stone(8), stone(13)], []);

  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position-y={0.001} receiveShadow>
        <circleGeometry args={[R_GLASS, 128]} />
        <meshStandardMaterial map={ground.map} bumpMap={ground.bump} bumpScale={1.2} roughness={0.95} envMapIntensity={0.5} />
      </mesh>

      {/* moss mound */}
      <mesh position-y={-0.05} scale={[1, 0.11, 1]} receiveShadow>
        <sphereGeometry args={[3.3, 64, 24]} />
        <meshStandardMaterial color="#38452a" roughness={1} bumpMap={ground.bump} bumpScale={3} />
      </mesh>

      <mesh geometry={tree.wood} castShadow receiveShadow>
        <meshStandardMaterial color="#2c2420" roughness={0.95} />
      </mesh>
      <primitive object={tree.leavesMesh} />

      {stones.map((g, i) => {
        const at = [[6.2, 0.15, -4.1, 1.5, 0.55, 1.0, 0.4], [-7.4, 0.1, 2.6, 1.1, 0.45, 0.8, 1.9], [-5.6, 0.08, 4.0, 0.6, 0.3, 0.5, 2.7]][i];
        return (
          <mesh key={i} geometry={g} position={[at[0], at[1], at[2]]} scale={[at[3], at[4], at[5]]} rotation-y={at[6]} castShadow receiveShadow>
            <meshStandardMaterial color="#3d3d3b" roughness={0.8} />
          </mesh>
        );
      })}

      {/* uplights hidden in the moss light the canopy from below */}
      <Uplight position={[2.4, 0.2, 2.2]} />
      <Uplight position={[-2.6, 0.2, -1.8]} />
    </group>
  );
}

function Uplight({ position }: { position: [number, number, number] }) {
  const target = useMemo(() => {
    const o = new THREE.Object3D();
    o.position.set(position[0] * 0.2, 6.5, position[2] * 0.2);
    return o;
  }, [position]);
  return (
    <>
      <primitive object={target} />
      <spotLight position={position} target={target} color="#ffcf9a" intensity={260} angle={0.75} penumbra={0.8} distance={22} decay={2} />
    </>
  );
}
