import { useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { ENTRY_X, LOBBY } from "./layout";
import { seasonal } from "./weather";
import { MEADOW, OAK, grass, tree } from "./plants";
import { pavers, rng, turf } from "./textures";
import { LONE_OAKS, countryside, fieldTint, groundHeight } from "./countryside";
import { POOL, approach } from "./approach";
import { Painter, at, person } from "./life";

const PATH_END = 170;
const PATH_W = 3.6;
const FORE = { x0: -20, x1: 16, z0: LOBBY.z1, z1: 30 };

export function Landscape() {
  const scene = useMemo(() => {
    const g = new THREE.Group();

    // the ground: vertices packed close near the museum and looser far out,
    // so the lake shore and the hedges sit on it cleanly
    const t = turf();
    t.repeat.set(1, 1);
    const SEG = 320;
    const spread = (u: number) => Math.sign(u) * (640 * Math.abs(u) + 1460 * Math.abs(u) ** 3);
    const gg = new THREE.PlaneGeometry(2, 2, SEG, SEG);
    const gp = gg.getAttribute("position") as THREE.BufferAttribute;
    const guv = gg.getAttribute("uv") as THREE.BufferAttribute;
    const tint: number[] = [];
    const crop = new THREE.Color();
    for (let i = 0; i < gp.count; i++) {
      const x = spread(gp.getX(i)), y = spread(gp.getY(i));
      gp.setXYZ(i, x, y, groundHeight(x, -y)); // plane is laid flat: its y is -z
      guv.setXY(i, x / 6, y / 6);
      const n = 0.5 * Math.sin(x * 0.043 + Math.sin(y * 0.021) * 2) + 0.35 * Math.sin(y * 0.067 + 1.7) * Math.sin(x * 0.029) + 0.2 * Math.sin((x + y) * 0.11);
      const k = 0.82 + n * 0.16;
      fieldTint(x, -y, crop);
      tint.push(k * (1 + n * 0.05) * crop.r, k * crop.g, k * (1 - n * 0.06) * crop.b);
    }
    gg.setAttribute("color", new THREE.Float32BufferAttribute(tint, 3));
    gg.computeVertexNormals();
    const ground = new THREE.Mesh(gg, seasonal(new THREE.MeshStandardMaterial({ map: t, vertexColors: true, roughness: 1, envMapIntensity: 0.4 }), "ground"));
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
    const oaks = [0, 1].map((i) => tree(OAK, 500 + i));
    for (const t of [...kinds, ...oaks])
      t.traverse((o) => {
        if (o instanceof THREE.InstancedMesh) seasonal(o.material as THREE.Material, "leaves");
      });
    const plant = (x: number, z: number, s: number, from = kinds) => {
      const tr = from[Math.floor(r() * from.length)].clone();
      tr.traverse((o) => (o.castShadow = false));
      tr.position.set(x, groundHeight(x, z), z);
      tr.scale.setScalar(s);
      tr.rotation.y = r() * Math.PI * 2;
      g.add(tr);
    };
    for (let z = 52; z < 150; z += 16 + r() * 8) plant(ENTRY_X + 10 + r() * 8, z, 0.9 + r() * 0.4);
    for (const [x, z, s] of [[-23, -4, 1.2], [-26, 10, 1.0], [-19, -20, 1.3], [4, -24, 1.2], [16, -22, 1.0]])
      plant(x, z, s);
    for (const [x, z, s] of LONE_OAKS) plant(x, z, s, oaks);

    // the countryside: a lake to the west, hedged fields and low hills
    const land = countryside();
    g.add(land.group);

    // the approach: pool, borders, sculptures; and visitors, a few indoors too
    const crowd = new Painter();
    g.add(approach(land.water, crowd));
    person(crowd, 41, "look", at(-6, 0.02, 8.9, 0, Math.PI)); // lobby, looking into the garden
    person(crowd, 42, "look", at(-1.5, 0.02, -8.9, 0, Math.PI)); // café
    person(crowd, 43, "stand", at(0.6, 0.02, -8.6, 0, -2.4), 0.93);
    const people = new THREE.Mesh(crowd.merge(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, envMapIntensity: 0.5 }));
    people.castShadow = true;
    people.receiveShadow = true;
    g.add(people);

    // grass near the path and around the building
    const blades = grass(
      [
        [ENTRY_X - 16, FORE.z1, ENTRY_X + 16, 85],
        [FORE.x0 - 10, -22, FORE.x0, FORE.z1],
        [FORE.x1, -22, FORE.x1 + 6, 7.6],
        [FORE.x1, 13.6, FORE.x1 + 6, FORE.z1],
        [-25, -24, 25, -15],
      ],
      52000,
      9,
      [
        [ENTRY_X - PATH_W / 2 - 0.2, FORE.z1 - 1, ENTRY_X + PATH_W / 2 + 0.2, 200],
        [POOL.x0 - 0.6, POOL.z0 - 0.6, POOL.x1 + 1.6, POOL.z1 + 0.6],
        [ENTRY_X + 2.1, 32, ENTRY_X + 6.4, 200],
      ],
      0.36,
    );
    g.add(blades.mesh);

    return { group: g, time: blades.time, ripple: land.ripple, swim: land.swim, hills: hillsGeometry() };
  }, []);

  useFrame((s) => {
    scene.time.value = s.clock.elapsedTime;
    scene.ripple.offset.set(s.clock.elapsedTime * 0.006, s.clock.elapsedTime * 0.004);
    scene.swim(s.clock.elapsedTime);
  });

  return (
    <group>
      <primitive object={scene.group} />
      <mesh geometry={scene.hills} position-y={-0.5}>
        <meshStandardMaterial color="#4b5440" roughness={1} side={THREE.DoubleSide} />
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
