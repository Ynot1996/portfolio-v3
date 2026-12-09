import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { MeshReflectorMaterial, Sky } from "@react-three/drei";
import * as THREE from "three";
import { R_PLINTH, SKY_PROPS, VEST_END, WATER_Y, isInside } from "./layout";
import { boxUV, concrete, ripples } from "./textures";
import { tour } from "./store";


const CAUSEWAY_END = 170;

export function Landscape() {
  const lake = useRef<THREE.Mesh>(null);
  useFrame(() => {
    // the lake can't be seen from inside; skip its reflection pass there
    if (lake.current) lake.current.visible = !isInside(tour.p);
  });

  const distortion = useMemo(() => {
    const t = ripples();
    t.repeat.set(40, 40);
    return t;
  }, []);

  const deck = useMemo(() => {
    const { map, bump } = concrete(5, 168);
    const len = CAUSEWAY_END - VEST_END;
    const g = new THREE.BoxGeometry(4.6, 0.9, len);
    boxUV(g, 3.6, new THREE.Vector3(0, 0, VEST_END + len / 2));
    return { g, len, mat: new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 0.5, roughness: 0.9, envMapIntensity: 0.6 }) };
  }, []);

  // low path lights along both edges of the causeway
  const lamps = useMemo(() => {
    const zs: number[] = [];
    for (let z = VEST_END + 4; z < CAUSEWAY_END; z += 7) zs.push(z);
    const m = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.1, 0.05, 0.6),
      new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffc27a").multiplyScalar(4), toneMapped: false }),
      zs.length * 2,
    );
    const o = new THREE.Object3D();
    zs.forEach((z, i) => {
      for (const s of [0, 1]) {
        o.position.set(s ? 2.15 : -2.15, 0.03, z);
        o.updateMatrix();
        m.setMatrixAt(i * 2 + s, o.matrix);
      }
    });
    return m;
  }, []);

  const hills = useMemo(() => hillsGeometry(), []);

  return (
    <group>
      <Sky {...SKY_PROPS} />

      <mesh ref={lake} rotation-x={-Math.PI / 2} position-y={WATER_Y}>
        <planeGeometry args={[5000, 5000]} />
        <MeshReflectorMaterial
          color="#55616b"
          blur={[60, 20]}
          resolution={tour.lite ? 512 : 1024}
          mixBlur={0.35}
          mixStrength={7}
          mixContrast={1}
          mirror={1}
          distortion={0.25}
          distortionMap={distortion}
          depthScale={0}
          roughness={0.3}
          metalness={0.6}
        />
      </mesh>

      <mesh geometry={deck.g} material={deck.mat} position={[0, -0.45, VEST_END + deck.len / 2]} castShadow receiveShadow />
      <primitive object={lamps} />

      <mesh geometry={hills} position-y={WATER_Y}>
        <meshStandardMaterial color="#2a2c33" roughness={1} />
      </mesh>

      {/* a far, dark shore line under the hills */}
      <mesh rotation-x={-Math.PI / 2} position-y={WATER_Y + 0.4}>
        <ringGeometry args={[R_PLINTH + 520, 2400, 96]} />
        <meshStandardMaterial color="#1d2026" roughness={1} />
      </mesh>
    </group>
  );
}

/** A ring of soft hills well beyond the lake. */
function hillsGeometry() {
  const seg = 360;
  const rows = 6;
  const pos: number[] = [];
  const idx: number[] = [];
  const height = (a: number) =>
    18 +
    16 * Math.sin(a * 3 + 1.3) +
    10 * Math.sin(a * 7 + 0.4) +
    5 * Math.sin(a * 17 + 2.1) +
    2.5 * Math.sin(a * 41);
  for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * Math.PI * 2;
    const h = Math.max(4, height(a));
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
