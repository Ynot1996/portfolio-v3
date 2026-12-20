import { Suspense, useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Environment, PerformanceMonitor, Sky } from "@react-three/drei";
import { Bloom, EffectComposer, N8AO, SMAA, ToneMapping, Vignette } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import * as THREE from "three";
import { Building } from "./Building";
import { Garden } from "./Garden";
import { Landscape } from "./Landscape";
import { Artworks } from "./Artworks";
import { SKY_PROPS, SUN, WORK_COUNT, nearness, pose, smooth } from "./layout";
import { tour } from "./store";

/** 2: full effects, 1: lighter, 0: plain. Steps down on slow machines. */
export type Quality = 0 | 1 | 2;

export function Scene({ onActive, quality, onQuality }: { onActive: (i: number) => void; quality: Quality; onQuality: (q: Quality) => void }) {
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const gl = useThree((s) => s.gl);
  // the sun and the building never move, so draw the shadows once and keep them
  useEffect(() => {
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;
  }, [gl]);
  useEffect(() => {
    if (import.meta.env.DEV) Object.assign(window, { __three: { scene, camera, THREE } });
  }, [scene, camera]);
  useEffect(() => {
    scene.fog = new THREE.FogExp2("#a39a9c", 0.0027);
  }, [scene]);

  return (
    <>
      <PerformanceMonitor
        bounds={() => [50, 58]}
        flipflops={2}
        onDecline={() => onQuality(Math.max(0, quality - 1) as Quality)}
        onFallback={() => onQuality(0)}
      />
      <ShadowWarmup />
      <Rig onActive={onActive} />
      <Environment resolution={256} frames={1} far={5000} environmentIntensity={0.55}>
        <Sky {...SKY_PROPS} />
      </Environment>
      <Lights />
      <Landscape />
      <Building />
      <EnterTarget />
      <Garden />
      <Suspense fallback={null}>
        <Artworks />
      </Suspense>
      <Effects quality={quality} />
    </>
  );
}

function Lights() {
  const sun = useRef<THREE.DirectionalLight>(null);
  const target = useMemo(() => new THREE.Object3D(), []);
  useEffect(() => {
    if (sun.current) sun.current.target = target;
  }, [target]);
  return (
    <>
      <primitive object={target} />
      <directionalLight
        ref={sun}
        position={SUN.clone().multiplyScalar(200).toArray()}
        color="#ffb27a"
        intensity={2.6}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0003}
        shadow-normalBias={0.04}
        shadow-camera-left={-48}
        shadow-camera-right={48}
        shadow-camera-top={48}
        shadow-camera-bottom={-48}
        shadow-camera-near={10}
        shadow-camera-far={420}
      />
      <hemisphereLight args={["#9fb0c8", "#3a3230", 0.35]} />
    </>
  );
}

/** Inside the lobby, looking into the garden court: where a click on the building leads. */
const P_INSIDE = 0.37;

/** An invisible box round the building: click it from outside to walk in. */
function EnterTarget() {
  const outside = () => tour.p < 0.3 && !tour.pinned;
  return (
    <mesh
      position={[2.5, 7, 2.75]}
      onClick={(e) => {
        if (!outside()) return;
        e.stopPropagation();
        tour.goto?.(P_INSIDE);
      }}
      onPointerOver={() => outside() && (document.body.style.cursor = "pointer")}
      onPointerOut={() => (document.body.style.cursor = "")}
    >
      <boxGeometry args={[36, 15, 34]} />
      <meshBasicMaterial visible={false} />
    </mesh>
  );
}

/** Redraw the shadows for the first moments, while trees and works load in. */
function ShadowWarmup() {
  const gl = useThree((s) => s.gl);
  const frames = useRef(0);
  useFrame(() => {
    if (frames.current++ < 90) gl.shadowMap.needsUpdate = true;
  });
  return null;
}

const UP = new THREE.Vector3(0, 1, 0);
/** How far the pointer can turn the head: left/right and up/down, radians. */
const YAW = 0.55;
const PITCH = 0.24;

function Rig({ onActive }: { onActive: (i: number) => void }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const pos = useMemo(() => new THREE.Vector3(), []);
  const look = useMemo(() => new THREE.Vector3(), []);
  const dir = useMemo(() => new THREE.Vector3(), []);
  const pointer = useMemo(() => new THREE.Vector2(), []);
  const active = useRef(-2);

  useEffect(() => {
    const move = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      pointer.set((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
    };
    const leave = () => pointer.set(0, 0);
    addEventListener("pointermove", move);
    document.addEventListener("pointerleave", leave);
    return () => {
      removeEventListener("pointermove", move);
      document.removeEventListener("pointerleave", leave);
    };
  }, [pointer]);

  const head = useRef(new THREE.Vector2());
  const aspect = useThree((s) => s.size.width / s.size.height);
  useEffect(() => {
    tour.portrait = aspect < 0.9;
    camera.fov = aspect < 0.9 ? 66 : aspect < 1.3 ? 52 : 42;
    camera.updateProjectionMatrix();
  }, [aspect, camera]);

  useFrame((_, dt) => {
    if (tour.pinned) tour.p = tour.target;
    else tour.p += (tour.target - tour.p) * (1 - Math.exp(-dt * 4));
    const p = tour.p;
    pose(p, pos, look);

    // turn the head toward the pointer, softly; a little less while a work is in front
    let near = 0;
    for (let i = 0; i < WORK_COUNT; i++) near = Math.max(near, tour.near[i]);
    const reach = tour.pinned ? 0 : 1 - near * 0.45;
    head.current.lerp(pointer, 1 - Math.exp(-dt * 2.6));
    dir.subVectors(look, pos).normalize();
    const yaw = Math.atan2(dir.x, dir.z) - head.current.x * YAW * reach;
    const pitch = THREE.MathUtils.clamp(
      Math.asin(THREE.MathUtils.clamp(dir.y, -1, 1)) - head.current.y * PITCH * reach,
      -1.2,
      1.2,
    );
    dir.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));

    camera.position.copy(pos);
    camera.up.copy(UP);
    camera.lookAt(look.copy(pos).add(dir));

    // outside, everything is far away: a deeper near plane keeps distant
    // surfaces from fighting over depth (the shimmer on the facade)
    const nearPlane = THREE.MathUtils.lerp(1.5, 0.1, smooth(0.17, 0.235, p));
    if (Math.abs(camera.near - nearPlane) > 1e-3) {
      camera.near = nearPlane;
      camera.updateProjectionMatrix();
    }

    let best = -1;
    for (let i = 0; i < WORK_COUNT; i++) {
      tour.near[i] = nearness(p, i);
      if (tour.near[i] > 0.55) best = i;
    }
    if (best !== active.current) {
      active.current = best;
      onActive(best);
    }
  });
  return null;
}

function Effects({ quality }: { quality: Quality }) {
  if (tour.lite || quality === 0) {
    return (
      <EffectComposer multisampling={0}>
        <Bloom mipmapBlur luminanceThreshold={1} intensity={0.6} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        <SMAA />
        <Vignette offset={0.25} darkness={0.6} />
      </EffectComposer>
    );
  }
  return (
    <EffectComposer multisampling={quality === 2 ? 4 : 0}>
      <N8AO aoRadius={1.6} intensity={2.2} distanceFalloff={1.2} quality={quality === 2 ? "medium" : "performance"} halfRes />
      <Bloom mipmapBlur luminanceThreshold={1} luminanceSmoothing={0.2} intensity={0.55} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      {quality === 2 ? <></> : <SMAA />}
      <Vignette offset={0.25} darkness={0.62} />
    </EffectComposer>
  );
}
