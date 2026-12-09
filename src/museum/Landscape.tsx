import { useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { Sky } from "@react-three/drei";
import * as THREE from "three";
import { ENTRY_X, LOBBY, SKY_PROPS } from "./layout";
import { MEADOW, grass, tree } from "./plants";
import { pavers, rng, turf } from "./textures";

const PATH_END = 170;
const PATH_W = 3.6;
const FORE = { x0: -20, x1: 16, z0: LOBBY.z1, z1: 30 };

export function Landscape() {
  const scene = useMemo(() => {
    const g = new THREE.Group();

    // meadow ground
    const t = turf();
    t.repeat.set(700, 700);
    const gg = new THREE.PlaneGeometry(4200, 4200, 180, 180);
    const gp = gg.getAttribute("position") as THREE.BufferAttribute;
    const tint: number[] = [];
    for (let i = 0; i < gp.count; i++) {
      const x = gp.getX(i), y = gp.getY(i);
      const n = 0.5 * Math.sin(x * 0.043 + Math.sin(y * 0.021) * 2) + 0.35 * Math.sin(y * 0.067 + 1.7) * Math.sin(x * 0.029) + 0.2 * Math.sin((x + y) * 0.11);
      const k = 0.82 + n * 0.16;
      tint.push(k * (1 + n * 0.05), k, k * (1 - n * 0.06));
    }
    gg.setAttribute("color", new THREE.Float32BufferAttribute(tint, 3));
    const ground = new THREE.Mesh(gg, new THREE.MeshStandardMaterial({ map: t, vertexColors: true, roughness: 1, envMapIntensity: 0.4 }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.03;
    ground.receiveShadow = true;
    g.add(ground);

    // sandstone forecourt and the long path out to it
    const pv = pavers();
    const stone = new THREE.MeshStandardMaterial({ map: pv.map, bumpMap: pv.bump, bumpScale: 0.6, roughness: 0.82, envMapIntensity: 0.5 });
    const slab = (x0: number, z0: number, x1: number, z1: number) => {
      const geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0);
      const uv = geo.getAttribute("uv") as THREE.BufferAttribute;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * (x1 - x0)) / 3.6, (uv.getY(i) * (z1 - z0)) / 3.6);
      const m = new THREE.Mesh(geo, stone);
      m.rotation.x = -Math.PI / 2;
      m.position.set((x0 + x1) / 2, 0.004, (z0 + z1) / 2);
      m.receiveShadow = true;
      g.add(m);
    };
    slab(FORE.x0, FORE.z0, FORE.x1, FORE.z1);
    slab(ENTRY_X - PATH_W / 2, FORE.z1, ENTRY_X + PATH_W / 2, PATH_END);

    // path lights: low bronze posts with a warm slot
    const zs: number[] = [];
    for (let z = FORE.z1 + 3; z < PATH_END; z += 7) zs.push(z);
    const glow = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.1, 0.06, 0.1),
      new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffc27a").multiplyScalar(3.4), toneMapped: false }),
      zs.length * 2,
    );
    const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 0.7, 0.12), new THREE.MeshStandardMaterial({ color: "#2e251e", metalness: 0.8, roughness: 0.4 }), zs.length * 2);
    const o = new THREE.Object3D();
    zs.forEach((z, i) => {
      for (const s of [0, 1]) {
        o.position.set(ENTRY_X + (s ? 1 : -1) * (PATH_W / 2 + 0.5), 0.35, z);
        o.updateMatrix();
        posts.setMatrixAt(i * 2 + s, o.matrix);
        o.position.y = 0.6;
        o.updateMatrix();
        glow.setMatrixAt(i * 2 + s, o.matrix);
      }
    });
    posts.castShadow = true;
    g.add(posts, glow);

    // trees: an avenue beside the path, a few around the building
    const r = rng(1234);
    const kinds = [0, 1, 2, 3].map((i) => tree(MEADOW, 300 + i));
    const plant = (x: number, z: number, s: number) => {
      const tr = kinds[Math.floor(r() * kinds.length)].clone();
      tr.traverse((o) => (o.castShadow = false));
      tr.position.set(x, 0, z);
      tr.scale.setScalar(s);
      tr.rotation.y = r() * Math.PI * 2;
      g.add(tr);
    };
    for (let z = 52; z < 150; z += 16 + r() * 8) plant(ENTRY_X + 10 + r() * 8, z, 0.9 + r() * 0.4);
    for (const [x, z, s] of [[21, 12, 0.9], [27, -2, 1.2], [-23, -4, 1.2], [-26, 10, 1.0], [-19, -20, 1.3], [4, -24, 1.2], [16, -22, 1.0]])
      plant(x, z, s);

    // distant woods: dark crowns on the far fields
    const blob = new THREE.IcosahedronGeometry(1, 3);
    const woods = new THREE.InstancedMesh(blob, new THREE.MeshStandardMaterial({ color: "#283020", roughness: 1 }), 420);
    for (let i = 0; i < 420; i++) {
      const a = r() * Math.PI * 2;
      const d = 280 + r() * 380;
      const x = Math.cos(a) * d, z = Math.sin(a) * d - 40;
      if (Math.abs(x - ENTRY_X) < 30 && z > 0) {
        i--;
        continue;
      }
      const s = 3.5 + r() * 5;
      const tall = s * (1.3 + r() * 0.6);
      o.position.set(x, tall * 0.85, z);
      o.scale.set(s * (0.7 + r() * 0.3), tall, s * (0.7 + r() * 0.3));
      o.rotation.set(0, r() * 6, 0);
      o.updateMatrix();
      woods.setMatrixAt(i, o.matrix);
    }
    g.add(woods);

    // grass near the path and around the building
    const blades = grass(
      [
        [ENTRY_X - 16, FORE.z1, ENTRY_X + 16, 85],
        [FORE.x0 - 10, -22, FORE.x0, FORE.z1],
        [FORE.x1, -22, FORE.x1 + 14, FORE.z1],
        [-25, -24, 25, -15],
      ],
      52000,
      9,
      [[ENTRY_X - PATH_W / 2 - 0.2, FORE.z1 - 1, ENTRY_X + PATH_W / 2 + 0.2, 200]],
      0.36,
    );
    g.add(blades.mesh);

    return { group: g, time: blades.time, hills: hillsGeometry() };
  }, []);

  useFrame((s) => {
    scene.time.value = s.clock.elapsedTime;
  });

  return (
    <group>
      <Sky {...SKY_PROPS} />
      <primitive object={scene.group} />
      <mesh geometry={scene.hills} position-y={-0.5}>
        <meshStandardMaterial color="#363a3a" roughness={1} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

/** A ring of soft hills well beyond the fields. */
function hillsGeometry() {
  const seg = 360;
  const rows = 6;
  const pos: number[] = [];
  const idx: number[] = [];
  const height = (a: number) =>
    22 + 18 * Math.sin(a * 3 + 1.3) + 10 * Math.sin(a * 7 + 0.4) + 5 * Math.sin(a * 17 + 2.1) + 2.5 * Math.sin(a * 41);
  for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * Math.PI * 2;
    const h = Math.max(6, height(a));
    for (let j = 0; j <= rows; j++) {
      const t = j / rows;
      const r = 620 + t * 380;
      const y = h * Math.sin(Math.PI * Math.pow(t, 0.7)) * (t < 0.5 ? 1 : 1.25);
      pos.push(Math.cos(a) * r, y, Math.sin(a) * r);
    }
  }
  for (let i = 0; i < seg; i++)
    for (let j = 0; j < rows; j++) {
      const a = i * (rows + 1) + j, b = a + rows + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
