import { Suspense, useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Environment, Sky } from "@react-three/drei";
import { Bloom, EffectComposer, N8AO, Noise, ToneMapping, Vignette } from "@react-three/postprocessing";
import { BlendFunction, ToneMappingMode } from "postprocessing";
import * as THREE from "three";
import { Building } from "./Building";
import { Courtyard } from "./Courtyard";
import { Landscape } from "./Landscape";
import { Artworks } from "./Artworks";
import { R_WALL, SKY_PROPS, SUN, WORK_COUNT, isInside, nearness, pose, walkS } from "./layout";
import { tour } from "./store";

export function Scene({ onActive }: { onActive: (i: number) => void }) {
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  useEffect(() => {
    if (import.meta.env.DEV) Object.assign(window, { __three: { scene, camera, THREE } });
  }, [scene, camera]);
  useEffect(() => {
    scene.fog = new THREE.FogExp2("#9a8a8c", 0.0021);
  }, [scene]);

  return (
    <>
      <Rig onActive={onActive} />
      <Environment resolution={256} frames={1} far={5000} environmentIntensity={0.55}>
        <Sky {...SKY_PROPS} />
      </Environment>
      <Lights />
      <Landscape />
      <Building />
      <Courtyard />
      <Suspense fallback={null}>
        <Artworks />
      </Suspense>
      <Effects />
    </>
  );
}

function Lights() {
  const sun = useRef<THREE.DirectionalLight>(null);
  const target = useMemo(() => new THREE.Object3D(), []);
  useEffect(() => {
    if (sun.current) sun.current.target = target;
  }, [target]);
  const lamps = useMemo(() => {
    const out: [number, number, number][] = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      out.push([Math.cos(a) * (R_WALL - 3.4), 3.6, Math.sin(a) * (R_WALL - 3.4)]);
    }
    return out;
  }, []);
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
        shadow-bias={-0.0004}
        shadow-normalBias={0.05}
        shadow-camera-left={-110}
        shadow-camera-right={110}
        shadow-camera-top={110}
        shadow-camera-bottom={-110}
        shadow-camera-near={10}
        shadow-camera-far={420}
      />
      <hemisphereLight args={["#9fb0c8", "#3a3230", 0.35]} />
      {lamps.map((p, i) => (
        <pointLight key={i} position={p} color="#ffc98f" intensity={12} distance={16} decay={2} />
      ))}
    </>
  );
}

function Rig({ onActive }: { onActive: (i: number) => void }) {
  const camera = useThree((s) => s.camera);
  const pos = useMemo(() => new THREE.Vector3(), []);
  const look = useMemo(() => new THREE.Vector3(), []);
  const pointer = useMemo(() => new THREE.Vector2(), []);
  const active = useRef(-2);

  useEffect(() => {
    const move = (e: PointerEvent) => pointer.set((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
    addEventListener("pointermove", move);
    return () => removeEventListener("pointermove", move);
  }, [pointer]);

  const sway = useRef(new THREE.Vector2());
  const aspect = useThree((s) => s.size.width / s.size.height);
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    tour.portrait = aspect < 0.9;
    cam.fov = aspect < 0.9 ? 66 : aspect < 1.3 ? 52 : 42;
    cam.updateProjectionMatrix();
  }, [aspect, camera]);

  useFrame((state, dt) => {
    if (tour.pinned) tour.p = tour.target;
    else tour.p += (tour.target - tour.p) * (1 - Math.exp(-dt * 3.2));
    const p = tour.p;
    pose(p, pos, look);

    // a little life: drift with the pointer and a slow breath
    sway.current.lerp(pointer, 1 - Math.exp(-dt * 2));
    const t = state.clock.elapsedTime;
    const right = new THREE.Vector3().subVectors(look, pos).cross(camera.up).normalize();
    look.addScaledVector(right, sway.current.x * 0.12 * (tour.pinned ? 0 : 1));
    look.y -= sway.current.y * 0.07 * (tour.pinned ? 0 : 1);
    pos.y += Math.sin(t * 0.7) * 0.012;

    camera.position.copy(pos);
    camera.lookAt(look);

    const s = walkS(p);
    let best = -1;
    for (let i = 0; i < WORK_COUNT; i++) {
      tour.near[i] = isInside(p) && p > 0.5 ? nearness(s, i) : 0;
      if (tour.near[i] > 0.55) best = i;
    }
    if (best !== active.current) {
      active.current = best;
      onActive(best);
    }
  });
  return null;
}

function Effects() {
  if (tour.lite) {
    return (
      <EffectComposer multisampling={0}>
        <Bloom mipmapBlur luminanceThreshold={1} intensity={0.7} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        <Vignette offset={0.25} darkness={0.6} />
      </EffectComposer>
    );
  }
  return (
    <EffectComposer multisampling={4}>
      <N8AO aoRadius={1.6} intensity={2.2} distanceFalloff={1.2} quality="medium" halfRes />
      <Bloom mipmapBlur luminanceThreshold={1} luminanceSmoothing={0.2} intensity={0.75} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <Vignette offset={0.25} darkness={0.62} />
      <Noise premultiply blendFunction={BlendFunction.SOFT_LIGHT} opacity={0.1} />
    </EffectComposer>
  );
}
