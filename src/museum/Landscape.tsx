import { useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { ENTRY_X, LOBBY } from "./layout";
import { seasonal } from "./weather";
import { MEADOW, OAK, grass, tree } from "./plants";
import { pavers, rng, turf } from "./textures";
import { LONE_OAKS, countryside, fieldTint, groundHeight } from "./countryside";
import { approach } from "./approach";
import { DRIVE_W, PLAZA, along, drive, fromTrack, ribbon } from "./route";
import { Painter, at, person } from "./life";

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
      // the lawn round the museum catches the light; the land dims away from it, so the eye settles there
      const focus = THREE.MathUtils.lerp(1.3, 0.78, THREE.MathUtils.smoothstep(Math.hypot(x - 14, (-y - 18) * 1.1), 45, 150));
      const k = (0.82 + n * 0.16) * focus;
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

    // sandstone forecourt and water court, and the drive bending away from them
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
    slab(PLAZA.x0, PLAZA.z0, PLAZA.x1, PLAZA.z1);
    const kerb = "#8f897d";
    const driveMat = stone.clone();
    Object.assign(driveMat, { vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const road = new THREE.Mesh(ribbon(drive, groundHeight, 0.05, [[-1, kerb], [-0.94, kerb], [-0.93, "#ffffff"], [0.93, "#ffffff"], [0.94, kerb], [1, kerb]], 3.6), driveMat);
    road.receiveShadow = true;
    g.add(road);

    // path lights: low bronze posts with a warm slot, either side of the drive
    const lamps = along(drive, 7, 4).flatMap((s) => [-1, 1].map((side) => [s.x - s.dz * side * (DRIVE_W / 2 + 0.5), s.z + s.dx * side * (DRIVE_W / 2 + 0.5)]));
    const glow = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.1, 0.06, 0.1),
      new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffc27a").multiplyScalar(3.4), toneMapped: false }),
      lamps.length,
    );
    const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 0.7, 0.12), new THREE.MeshStandardMaterial({ color: "#2e251e", metalness: 0.8, roughness: 0.4 }), lamps.length);
    const o = new THREE.Object3D();
    lamps.forEach(([x, z], i) => {
      const y = groundHeight(x, z);
      o.position.set(x, y + 0.35, z);
      o.updateMatrix();
      posts.setMatrixAt(i, o.matrix);
      o.position.y = y + 0.6;
      o.updateMatrix();
      glow.setMatrixAt(i, o.matrix);
    });
    posts.castShadow = true;
    g.add(posts, glow);

    // trees: a few behind the building and out in the meadows; the front is left clear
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
    for (const [x, z, s] of [[-23, -4, 1.2], [-26, 10, 1.0], [-19, -20, 1.3], [4, -24, 1.2], [16, -22, 1.0]])
      plant(x, z, s);
    for (const [x, z, s] of LONE_OAKS) plant(x, z, s, oaks);

    // the countryside: a lake to the west, hedged fields and low hills
    const land = countryside();
    g.add(land.group);

    // the approach: pool, borders, sculptures; and visitors, a few indoors too
    const crowd = new Painter();
    g.add(approach(land.water, crowd));
    person(crowd, 41, "look", at(3.4, 0.02, 8.9, 0, Math.PI)); // lobby, looking into the garden
    person(crowd, 42, "look", at(-1.5, 0.02, -8.9, 0, Math.PI)); // café
    person(crowd, 43, "stand", at(0.6, 0.02, -8.6, 0, -2.4), 0.93);
    const people = new THREE.Mesh(crowd.merge(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, envMapIntensity: 0.5 }));
    people.castShadow = true;
    people.receiveShadow = true;
    g.add(people);

    // grass near the path and around the building
    // a lawn of long grass round the court and along the drive, thinning out raggedly
    const onStone = (x: number, z: number) =>
      (x > PLAZA.x0 - 2.9 && x < PLAZA.x1 + 2.9 && z > FORE.z1 - 1 && z < PLAZA.z1 + 0.2) || fromTrack(drive, x, z) < DRIVE_W / 2 + 0.25;
    const lawn = (x: number, z: number) => {
      const dx = Math.max(PLAZA.x0 - x, 0, x - PLAZA.x1), dz = Math.max(0, z - PLAZA.z1);
      return Math.min(Math.hypot(dx, dz), fromTrack(drive, x, z)) + 2.5 * Math.sin(x * 0.31 + z * 0.17) + 1.6 * Math.sin(z * 0.43 - x * 0.2);
    };
    const thin = (x: number, z: number, u: number) => onStone(x, z) || (z > FORE.z1 && u > 1 - THREE.MathUtils.smoothstep(lawn(x, z), 6, 15));
    const blades = grass(
      [
        [ENTRY_X - 26, FORE.z1, ENTRY_X + 58, 112],
        [FORE.x0 - 10, -22, FORE.x0, FORE.z1],
        [FORE.x1, -22, FORE.x1 + 6, 7.6],
        [FORE.x1, 13.6, FORE.x1 + 6, FORE.z1],
        [-25, -24, 25, -15],
      ],
      138000,
      9,
      [],
      0.36,
      thin,
      groundHeight,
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
