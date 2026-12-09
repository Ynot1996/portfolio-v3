import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { MeshReflectorMaterial } from "@react-three/drei";
import * as THREE from "three";
import {
  CEIL, DOOR_H, DOOR_W, P_DOORS, R_GLASS, R_OUTER, R_PLINTH, R_ROOF_IN, R_WALL, TOP, VEST_END, WATER_Y, smooth,
} from "./layout";
import { boxUV, concrete, scaleUV, stoneFloor } from "./textures";
import { tour } from "./store";

const TAU = Math.PI * 2;
const TILE = 3.6;
const WARM = new THREE.Color("#ffb46b");

function useConcrete(seed: number, tone: number) {
  return useMemo(() => {
    const { map, bump } = concrete(seed, tone);
    return new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 0.6, roughness: 0.86, envMapIntensity: 0.7 });
  }, [seed, tone]);
}

/** Open cylinder wall, optionally leaving a gap centred on +z. */
function wall(r: number, h: number, gapHalf: number) {
  const len = TAU - gapHalf * 2;
  const g = new THREE.CylinderGeometry(r, r, h, 160, 1, true, gapHalf, len);
  return scaleUV(g, (r * len) / TILE, h / TILE);
}

function ring(inner: number, outer: number) {
  const g = new THREE.RingGeometry(inner, outer, 160, 1);
  const uv = g.getAttribute("uv") as THREE.BufferAttribute;
  const pos = g.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / TILE, pos.getY(i) / TILE);
  return g;
}

function box(w: number, h: number, d: number, x: number, y: number, z: number) {
  const g = new THREE.BoxGeometry(w, h, d);
  boxUV(g, TILE, new THREE.Vector3(x, y, z));
  return g;
}

export function Building() {
  const outerConcrete = useConcrete(11, 176);
  const innerConcrete = useConcrete(23, 186);
  const backOf = useMemo(
    () => (m: THREE.MeshStandardMaterial) => {
      const c = m.clone();
      c.side = THREE.BackSide;
      return c;
    },
    [],
  );
  const innerBack = useMemo(() => backOf(innerConcrete), [backOf, innerConcrete]);
  const outerBack = useMemo(() => backOf(outerConcrete), [backOf, outerConcrete]);
  const floorMap = useMemo(() => {
    const t = stoneFloor();
    t.repeat.set(1, 1);
    return t;
  }, []);

  const geo = useMemo(() => {
    const gapOuter = Math.asin(DOOR_W / 2 / R_OUTER);
    const gapInner = Math.asin(DOOR_W / 2 / R_WALL);
    return {
      outer: wall(R_OUTER, TOP, gapOuter),
      inner: wall(R_WALL, CEIL, gapInner),
      lintelOuter: scaleUV(new THREE.CylinderGeometry(R_OUTER, R_OUTER, TOP - DOOR_H, 12, 1, true, -gapOuter, gapOuter * 2), 1, 0.9),
      lintelInner: scaleUV(new THREE.CylinderGeometry(R_WALL, R_WALL, CEIL - DOOR_H, 12, 1, true, -gapInner, gapInner * 2), 1, 0.7),
      roofTop: ring(R_ROOF_IN, R_OUTER + 0.02),
      ceiling: ring(R_ROOF_IN, R_WALL),
      fascia: wall(R_ROOF_IN, TOP - CEIL, 0),
      floor: ring(R_GLASS, R_WALL),
      plinthTop: ring(R_OUTER, R_PLINTH),
      plinthSide: wall(R_PLINTH, 1.2, 0),
      glass: new THREE.CylinderGeometry(R_GLASS, R_GLASS, CEIL, 160, 1, true),
    };
  }, []);

  const glassMat = useMemo(
    () => new THREE.MeshPhysicalMaterial({
      color: "#b9c8c8", transparent: true, opacity: 0.16, roughness: 0.04, metalness: 0,
      envMapIntensity: 1.6, side: THREE.DoubleSide, depthWrite: false,
    }),
    [],
  );
  const bronze = useMemo(
    () => new THREE.MeshStandardMaterial({ color: "#2d241d", metalness: 0.85, roughness: 0.38, envMapIntensity: 1 }),
    [],
  );
  const glow = useMemo(() => new THREE.MeshBasicMaterial({ color: WARM.clone().multiplyScalar(3.2), toneMapped: false }), []);
  const softGlow = useMemo(() => new THREE.MeshBasicMaterial({ color: WARM.clone().multiplyScalar(1.6), toneMapped: false }), []);

  // Mullions around the glass ring.
  const mullions = useMemo(() => {
    const n = 44;
    const m = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, CEIL, 0.16), bronze, n);
    const o = new THREE.Object3D();
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + TAU / n / 2;
      o.position.set(Math.cos(a) * R_GLASS, CEIL / 2, Math.sin(a) * R_GLASS);
      o.rotation.set(0, -a, 0);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    }
    m.castShadow = true;
    return m;
  }, [bronze]);

  // Vestibule: a low concrete box that reaches out from the drum.
  const vest = useMemo(() => {
    const z0 = R_WALL - 0.2, z1 = VEST_END, d = z1 - z0, zc = (z0 + z1) / 2;
    const half = DOOR_W / 2, t = 0.55, roof = 0.7;
    return [
      box(t, DOOR_H + roof, d, -half - t / 2, (DOOR_H + roof) / 2, zc),
      box(t, DOOR_H + roof, d, half + t / 2, (DOOR_H + roof) / 2, zc),
      box(DOOR_W + t * 2, roof, d, 0, DOOR_H + roof / 2, zc),
    ].map((g, i) => ({ g, key: i, pos: [[-half - t / 2, (DOOR_H + roof) / 2, zc], [half + t / 2, (DOOR_H + roof) / 2, zc], [0, DOOR_H + roof / 2, zc]][i] as [number, number, number] }));
  }, []);

  const leftDoor = useRef<THREE.Group>(null);
  const rightDoor = useRef<THREE.Group>(null);
  useFrame(() => {
    const open = smooth(P_DOORS[0], P_DOORS[1], tour.p) * 1.75;
    if (leftDoor.current) leftDoor.current.rotation.y = open;
    if (rightDoor.current) rightDoor.current.rotation.y = -open;
  });

  const doorLeaf = useMemo(() => new THREE.BoxGeometry(DOOR_W / 2 - 0.02, DOOR_H - 0.02, 0.09), []);

  return (
    <group>
      {/* the drum */}
      <mesh geometry={geo.outer} material={outerConcrete} position={[0, TOP / 2, 0]} castShadow receiveShadow />
      <mesh geometry={geo.inner} material={innerBack} position={[0, CEIL / 2, 0]} receiveShadow />
      <mesh geometry={geo.lintelOuter} material={outerConcrete} position={[0, (TOP + DOOR_H) / 2, 0]} castShadow />
      <mesh geometry={geo.lintelInner} material={innerBack} position={[0, (CEIL + DOOR_H) / 2, 0]} />
      <mesh geometry={geo.roofTop} material={outerConcrete} rotation-x={-Math.PI / 2} position-y={TOP} castShadow receiveShadow />
      <mesh geometry={geo.ceiling} material={innerConcrete} rotation-x={Math.PI / 2} position-y={CEIL} />
      <mesh geometry={geo.fascia} material={outerBack} position-y={(TOP + CEIL) / 2} castShadow />

      {/* the lit slot that rings the facade, and the cove light inside */}
      <mesh position-y={TOP - 0.62} material={glow}>
        <cylinderGeometry args={[R_OUTER + 0.012, R_OUTER + 0.012, 0.16, 160, 1, true]} />
      </mesh>
      <mesh rotation-x={Math.PI / 2} position-y={CEIL - 0.01} material={softGlow}>
        <ringGeometry args={[R_WALL - 0.42, R_WALL - 0.3, 160]} />
      </mesh>

      {/* glass to the courtyard */}
      <mesh geometry={geo.glass} material={glassMat} position-y={CEIL / 2} renderOrder={2} />
      <primitive object={mullions} />
      {[0.05, CEIL - 0.05].map((y) => (
        <mesh key={y} position-y={y} material={bronze}>
          <cylinderGeometry args={[R_GLASS + 0.05, R_GLASS + 0.05, 0.1, 160, 1, true]} />
        </mesh>
      ))}

      {/* floors */}
      <mesh geometry={geo.floor} rotation-x={-Math.PI / 2} position-y={0.004} receiveShadow>
        {tour.lite ? <meshStandardMaterial map={floorMap} roughness={0.3} envMapIntensity={1.2} /> : <FloorMaterial map={floorMap} />}
      </mesh>
      <mesh geometry={geo.plinthTop} material={outerConcrete} rotation-x={-Math.PI / 2} position-y={0.002} receiveShadow />
      <mesh geometry={geo.plinthSide} material={outerConcrete} position-y={-0.6} receiveShadow />

      {/* vestibule */}
      {vest.map(({ g, key, pos }) => (
        <mesh key={key} geometry={g} material={outerConcrete} position={pos} castShadow receiveShadow />
      ))}
      <mesh position={[0, 0.003, (R_WALL + VEST_END) / 2]} rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[DOOR_W, VEST_END - R_WALL]} />
        <meshStandardMaterial map={floorMap} roughness={0.35} />
      </mesh>
      <mesh position={[0, DOOR_H - 0.01, (R_WALL + VEST_END) / 2]} rotation-x={Math.PI / 2} material={glow}>
        <planeGeometry args={[0.05, VEST_END - R_WALL - 1]} />
      </mesh>
      <pointLight position={[0, 3.2, 24.5]} color={WARM} intensity={30} distance={12} decay={2} />
      <EntranceLight />

      {/* doors: bronze leaves with light leaking round the edges */}
      <group ref={leftDoor} position={[-DOOR_W / 2, DOOR_H / 2, VEST_END - 0.1]}>
        <mesh geometry={doorLeaf} material={bronze} position-x={DOOR_W / 4} castShadow />
        <mesh position={[DOOR_W / 2 - 0.16, 0, 0.07]} material={bronze}>
          <boxGeometry args={[0.04, 1.6, 0.04]} />
        </mesh>
      </group>
      <group ref={rightDoor} position={[DOOR_W / 2, DOOR_H / 2, VEST_END - 0.1]}>
        <mesh geometry={doorLeaf} material={bronze} position-x={-DOOR_W / 4} castShadow />
        <mesh position={[-DOOR_W / 2 + 0.16, 0, 0.07]} material={bronze}>
          <boxGeometry args={[0.04, 1.6, 0.04]} />
        </mesh>
      </group>
      {[
        [0, 0.015, DOOR_W, 0.03],
        [0, DOOR_H / 2, 0.03, DOOR_H],
      ].map(([x, y, w, h], i) => (
        <mesh key={i} position={[x, y, VEST_END - 0.16]} material={glow}>
          <planeGeometry args={[w, h]} />
        </mesh>
      ))}

      {/* water off the plinth edge, so the building reads as standing in the lake */}
      <mesh position-y={WATER_Y - 0.02} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[R_PLINTH - 0.01, R_PLINTH + 0.02, 160]} />
        <meshBasicMaterial color="#000" />
      </mesh>
    </group>
  );
}

function FloorMaterial({ map }: { map: THREE.Texture }) {
  return (
    <MeshReflectorMaterial
      map={map}
      color="#b3aea6"
      blur={[300, 80]}
      resolution={1024}
      mixBlur={0.9}
      mixStrength={2.2}
      mixContrast={1}
      mirror={0.75}
      depthScale={0.6}
      minDepthThreshold={0.6}
      maxDepthThreshold={1.2}
      roughness={0.55}
      metalness={0.1}
    />
  );
}

/** A warm downlight washing the face of the doors, so the entrance reads from afar. */
function EntranceLight() {
  const target = useMemo(() => {
    const o = new THREE.Object3D();
    o.position.set(0, 0, VEST_END + 0.4);
    return o;
  }, []);
  return (
    <>
      <primitive object={target} />
      <spotLight position={[0, DOOR_H + 0.62, VEST_END + 1.6]} target={target} color={WARM} intensity={60} angle={0.9} penumbra={0.9} distance={12} decay={2} />
    </>
  );
}
