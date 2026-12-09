import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import * as THREE from "three";
import { ART_Y, CEIL, R_WALL, workTheta } from "./layout";
import { tour } from "./store";
import { workUrl, works } from "./works";

const MAX_W = 2.6;
const MAX_H = 1.65;

export function Artworks() {
  const maps = useTexture(works.map((w) => w.image));
  maps.forEach((t) => {
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
  });
  return (
    <group>
      {works.map((w, i) => (
        <Artwork key={w.slug} index={i} map={maps[i]} url={workUrl(w)} />
      ))}
    </group>
  );
}

function Artwork({ index, map, url }: { index: number; map: THREE.Texture; url: string }) {
  const theta = workTheta(index);
  const img = map.image as { width: number; height: number };
  const aspect = img.width / img.height;
  const w = Math.min(MAX_W, MAX_H * aspect);
  const h = w / aspect;
  const r = R_WALL - 0.07;

  const placement = useMemo(() => {
    const pos = new THREE.Vector3(Math.cos(theta) * r, ART_Y, Math.sin(theta) * r);
    const rotY = Math.atan2(-Math.cos(theta), -Math.sin(theta));
    return { pos, rotY };
  }, [theta, r]);

  // a ceiling spot aimed at the work, brightening as the visitor arrives
  const light = useRef<THREE.SpotLight>(null);
  const face = useRef<THREE.MeshStandardMaterial>(null);
  const target = useMemo(() => {
    const o = new THREE.Object3D();
    o.position.copy(placement.pos);
    return o;
  }, [placement]);
  const lamp = useMemo(() => {
    const rr = R_WALL - 1.9;
    return new THREE.Vector3(Math.cos(theta) * rr, CEIL - 0.05, Math.sin(theta) * rr);
  }, [theta]);

  useFrame((_, dt) => {
    const near = tour.near[index];
    if (light.current) {
      const goal = 16 + 46 * near;
      light.current.intensity += (goal - light.current.intensity) * Math.min(1, dt * 3);
    }
    if (face.current) face.current.emissiveIntensity = 0.03 + 0.05 * near;
  });

  const open = () => window.open(url, "_blank", "noopener");
  const hover = (on: boolean) => () => (document.body.style.cursor = on ? "pointer" : "");

  return (
    <>
      <primitive object={target} />
      <spotLight ref={light} position={lamp} target={target} color="#fff1de" intensity={16} angle={0.36} penumbra={1} distance={14} decay={2} />
      <group position={placement.pos} rotation-y={placement.rotY}>
        {/* shadow-gap frame in dark bronze, the print set in a pale mount */}
        <mesh position-z={0.03} castShadow>
          <boxGeometry args={[w + 0.34, h + 0.34, 0.06]} />
          <meshStandardMaterial color="#1f1a16" metalness={0.6} roughness={0.42} />
        </mesh>
        <mesh position-z={0.062}>
          <planeGeometry args={[w + 0.26, h + 0.26]} />
          <meshStandardMaterial color="#ece8df" roughness={0.9} />
        </mesh>
        <mesh position-z={0.066} onClick={open} onPointerOver={hover(true)} onPointerOut={hover(false)}>
          <planeGeometry args={[w, h]} />
          <meshStandardMaterial ref={face} map={map} emissiveMap={map} emissive="#ffffff" emissiveIntensity={0.03} roughness={0.6} />
        </mesh>
        {/* small wall label, right of the work */}
        <mesh position={[w / 2 + 0.55, -h / 2 + 0.12, 0.01]}>
          <boxGeometry args={[0.24, 0.16, 0.012]} />
          <meshStandardMaterial color="#f1eee8" roughness={0.8} />
        </mesh>
      </group>
    </>
  );
}
