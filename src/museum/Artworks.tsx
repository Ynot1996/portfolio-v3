import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { ART_H, HANGS } from "./layout";
import { paintings, type Painting } from "./paintings";
import { tour } from "./store";
import { workUrl, works } from "./works";

export function Artworks() {
  const all = useMemo(() => paintings(), []);
  return (
    <group>
      {works.map((w, i) => (
        <Artwork key={w.slug} index={i} art={all[i]} url={workUrl(w)} />
      ))}
    </group>
  );
}

const OAK = new THREE.MeshStandardMaterial({ color: "#a07a52", roughness: 0.55 });
const BLACK = new THREE.MeshStandardMaterial({ color: "#16130f", roughness: 0.5, metalness: 0.3 });
const MOUNT = new THREE.MeshStandardMaterial({ color: "#f1ece2", roughness: 0.95 });
const EDGE = new THREE.MeshStandardMaterial({ color: "#e8e1d2", roughness: 0.9 });

function Artwork({ index, art, url }: { index: number; art: Painting; url: string }) {
  const { pos, normal } = HANGS[index];
  const rotY = Math.atan2(normal.x, normal.z);
  const floor = pos.y - ART_H;

  const light = useRef<THREE.SpotLight>(null);
  const target = useMemo(() => {
    const o = new THREE.Object3D();
    o.position.copy(pos);
    return o;
  }, [pos]);
  const lamp = useMemo(() => pos.clone().addScaledVector(normal, 2.5).setY(floor + (floor === 0 ? 4.45 : 5.0)), [pos, normal, floor]);

  useFrame((_, dt) => {
    const near = tour.near[index];
    if (light.current) {
      const goal = 7 + 24 * near;
      light.current.intensity += (goal - light.current.intensity) * Math.min(1, dt * 3);
    }
  });

  // a drag to look around in walk mode is not a click
  const open = (e: { delta: number }) => e.delta < 6 && window.open(url, "_blank", "noopener");
  const hover = (on: boolean) => () => (document.body.style.cursor = on ? "pointer" : "");
  const mount = art.mount ? 0.2 : 0;
  const rim = art.frame === "none" ? 0 : 0.05;
  const fw = art.w + mount * 2 + rim * 2;
  const fh = art.h + mount * 2 + rim * 2;
  const surface = useMemo(() => new THREE.MeshStandardMaterial({ map: art.texture, roughness: 0.82 }), [art]);

  return (
    <>
      <primitive object={target} />
      <spotLight ref={light} position={lamp} target={target} color="#fff0dc" intensity={7} angle={0.5} penumbra={1} distance={12} decay={2} />
      <group position={pos} rotation-y={rotY}>
        {art.frame !== "none" && (
          <mesh position-z={0.035} material={art.frame === "oak" ? OAK : BLACK} castShadow>
            <boxGeometry args={[fw, fh, 0.07]} />
          </mesh>
        )}
        {art.mount && (
          <mesh position-z={0.072} material={MOUNT}>
            <planeGeometry args={[art.w + mount * 2, art.h + mount * 2]} />
          </mesh>
        )}
        {art.frame === "none" && (
          // a stretched canvas: its painted face stands off the wall on a deep edge
          <mesh position-z={0.025} material={EDGE} castShadow>
            <boxGeometry args={[art.w, art.h, 0.045]} />
          </mesh>
        )}
        <mesh position-z={art.frame === "none" ? 0.049 : 0.075} material={surface} onClick={open} onPointerOver={hover(true)} onPointerOut={hover(false)}>
          <planeGeometry args={[art.w, art.h]} />
        </mesh>
      </group>
    </>
  );
}
