import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { PointerLockControls, useTexture, MeshReflectorMaterial } from "@react-three/drei";
import * as THREE from "three";
import projectsData from "./projects.json";
import "./gallery.css";

type Project = {
  slug: string;
  title: string;
  oneLiner: string;
  image: string;
  live: string | null;
  categories: string[];
  metric: string | null;
  period: string;
};

// Where the "Open case study" button points (your live portfolio).
const PORTFOLIO_BASE = "https://portfolio-v2-eta-liard.vercel.app";

const HALF_W = 14; // room half-width (x)
const HALF_D = 24; // room half-depth (z)
const WALL_H = 6;

/* ------------------------------ keyboard --------------------------------- */
function useKeys() {
  const keys = useRef<Record<string, boolean>>({});
  useEffect(() => {
    const down = (e: KeyboardEvent) => (keys.current[e.code] = true);
    const up = (e: KeyboardEvent) => (keys.current[e.code] = false);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, []);
  return keys;
}

/* ------------------------------ player ----------------------------------- */
function Player() {
  const keys = useKeys();
  const { camera } = useThree();
  useEffect(() => {
    camera.position.set(0, 1.6, HALF_D - 5);
    camera.lookAt(0, 1.8, 0);
  }, [camera]);

  useFrame((_, dt) => {
    const k = keys.current;
    const speed = 6 * Math.min(dt, 0.05);
    const forward = new THREE.Vector3();
    camera.getWorldDirection(forward);
    forward.y = 0;
    forward.normalize();
    const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0));
    const move = new THREE.Vector3();
    if (k["KeyW"] || k["ArrowUp"]) move.add(forward);
    if (k["KeyS"] || k["ArrowDown"]) move.sub(forward);
    if (k["KeyD"] || k["ArrowRight"]) move.add(right);
    if (k["KeyA"] || k["ArrowLeft"]) move.sub(right);
    if (move.lengthSq() > 0) {
      move.normalize().multiplyScalar(speed);
      camera.position.add(move);
    }
    camera.position.x = THREE.MathUtils.clamp(camera.position.x, -HALF_W + 1.2, HALF_W - 1.2);
    camera.position.z = THREE.MathUtils.clamp(camera.position.z, -HALF_D + 1.2, HALF_D - 1.2);
    camera.position.y = 1.6;
  });
  return null;
}

/* ------------------------------ artwork ---------------------------------- */
function Artwork({
  project,
  position,
  rotationY,
}: {
  project: Project;
  position: [number, number, number];
  rotationY: number;
}) {
  const texture = useTexture(project.image);
  const { w, h } = useMemo(() => {
    const img = texture.image as { width: number; height: number } | undefined;
    const aspect = img && img.height ? img.width / img.height : 1.6;
    const maxW = 4.4;
    const maxH = 2.7;
    let ww = maxW;
    let hh = ww / aspect;
    if (hh > maxH) {
      hh = maxH;
      ww = hh * aspect;
    }
    return { w: ww, h: hh };
  }, [texture]);

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* frame */}
      <mesh position={[0, 0, -0.06]}>
        <boxGeometry args={[w + 0.3, h + 0.3, 0.12]} />
        <meshStandardMaterial color="#15151d" metalness={0.3} roughness={0.6} />
      </mesh>
      {/* image — basic material so it glows in the dark room */}
      <mesh userData={{ slug: project.slug }}>
        <planeGeometry args={[w, h]} />
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>
      {/* label plate */}
      <mesh position={[0, -h / 2 - 0.45, 0]}>
        <planeGeometry args={[Math.max(w, 2.6), 0.5]} />
        <meshBasicMaterial color="#0c0c12" transparent opacity={0.85} />
      </mesh>
      {/* a soft spotlight to lift the wall around the piece */}
      <spotLight
        position={[0, h / 2 + 1.4, 1.8]}
        angle={0.5}
        penumbra={0.8}
        intensity={6}
        distance={8}
        color="#fff2e0"
      />
    </group>
  );
}

/* ------------------------------ room ------------------------------------- */
function Room() {
  return (
    <group>
      {/* floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <planeGeometry args={[HALF_W * 2, HALF_D * 2]} />
        <MeshReflectorMaterial
          resolution={1024}
          mixBlur={8}
          mixStrength={1.2}
          blur={[300, 100]}
          color="#0b0b12"
          metalness={0.6}
          roughness={0.7}
        />
      </mesh>
      {/* ceiling */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, WALL_H, 0]}>
        <planeGeometry args={[HALF_W * 2, HALF_D * 2]} />
        <meshStandardMaterial color="#0a0a10" />
      </mesh>
      {/* walls */}
      <mesh position={[-HALF_W, WALL_H / 2, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[HALF_D * 2, WALL_H]} />
        <meshStandardMaterial color="#121018" roughness={1} />
      </mesh>
      <mesh position={[HALF_W, WALL_H / 2, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[HALF_D * 2, WALL_H]} />
        <meshStandardMaterial color="#121018" roughness={1} />
      </mesh>
      <mesh position={[0, WALL_H / 2, -HALF_D]}>
        <planeGeometry args={[HALF_W * 2, WALL_H]} />
        <meshStandardMaterial color="#141020" roughness={1} />
      </mesh>
      <mesh position={[0, WALL_H / 2, HALF_D]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[HALF_W * 2, WALL_H]} />
        <meshStandardMaterial color="#141020" roughness={1} />
      </mesh>
    </group>
  );
}

/* --------------------------- interaction --------------------------------- */
function Interaction({ onSelect }: { onSelect: (slug: string) => void }) {
  const { camera, scene, gl } = useThree();
  useEffect(() => {
    const ray = new THREE.Raycaster();
    const handle = () => {
      if (!document.pointerLockElement) return; // only pick while walking
      ray.setFromCamera(new THREE.Vector2(0, 0), camera);
      const hits = ray.intersectObjects(scene.children, true);
      const hit = hits.find((h) => (h.object as THREE.Mesh).userData?.slug);
      if (hit && hit.distance < 8) onSelect((hit.object as THREE.Mesh).userData.slug);
    };
    gl.domElement.addEventListener("click", handle);
    return () => gl.domElement.removeEventListener("click", handle);
  }, [camera, scene, gl, onSelect]);
  return null;
}

/* ------------------------------ layout ----------------------------------- */
function layoutProjects(projects: Project[]) {
  const perWall = Math.ceil(projects.length / 2);
  const span = HALF_D * 2 - 8;
  const step = span / Math.max(perWall - 1, 1);
  const start = -span / 2;
  return projects.map((p, i) => {
    const left = i % 2 === 0;
    const idx = Math.floor(i / 2);
    const z = start + idx * step;
    const x = left ? -HALF_W + 0.15 : HALF_W - 0.15;
    const rotationY = left ? Math.PI / 2 : -Math.PI / 2;
    return { project: p, position: [x, 2.2, z] as [number, number, number], rotationY };
  });
}

/* ------------------------------ app -------------------------------------- */
export default function App() {
  const projects = projectsData as Project[];
  const placed = useMemo(() => layoutProjects(projects), [projects]);
  const [selected, setSelected] = useState<Project | null>(null);
  const [locked, setLocked] = useState(false);

  useEffect(() => {
    const onChange = () => setLocked(!!document.pointerLockElement);
    document.addEventListener("pointerlockchange", onChange);
    return () => document.removeEventListener("pointerlockchange", onChange);
  }, []);

  const onSelect = (slug: string) => {
    const p = projects.find((x) => x.slug === slug) || null;
    if (p) {
      setSelected(p);
      document.exitPointerLock();
    }
  };

  return (
    <div className="gallery-root">
      <Canvas shadows camera={{ fov: 72, near: 0.1, far: 120, position: [0, 1.6, HALF_D - 5] }}>
        <color attach="background" args={["#07070c"]} />
        <fog attach="fog" args={["#07070c", 14, 60]} />
        <ambientLight intensity={0.5} />
        <hemisphereLight args={["#3a3366", "#08080f", 0.7]} />
        {/* dim overhead fill down the corridor, so the floor + walls read */}
        {[-16, -5, 6, 17].map((z) => (
          <pointLight key={z} position={[0, WALL_H - 0.4, z]} intensity={22} distance={24} decay={2} color="#c8bcff" />
        ))}
        <Suspense fallback={null}>
          <Room />
          {placed.map(({ project, position, rotationY }) => (
            <Artwork key={project.slug} project={project} position={position} rotationY={rotationY} />
          ))}
        </Suspense>
        <Player />
        <Interaction onSelect={onSelect} />
        <PointerLockControls />
      </Canvas>

      {/* HUD */}
      <div className="title-tag">
        <span className="dot" /> Tony Kang — Gallery <span className="muted">v3</span>
      </div>

      {locked && !selected && <div className="crosshair" />}

      {!locked && !selected && (
        <div className="overlay enter">
          <div className="enter-card">
            <h1>The Gallery</h1>
            <p>A walkable room of my work. Click to enter, then:</p>
            <ul>
              <li>
                <kbd>W</kbd>
                <kbd>A</kbd>
                <kbd>S</kbd>
                <kbd>D</kbd> move
              </li>
              <li>move the mouse to look</li>
              <li>
                walk up to a piece and <b>click</b> to open it
              </li>
            </ul>
            <p className="hint">
              Click anywhere to begin · <kbd>Esc</kbd> to release the cursor
            </p>
          </div>
        </div>
      )}

      {selected && (
        <div className="overlay">
          <div className="project-card" onClick={(e) => e.stopPropagation()}>
            <button className="close" onClick={() => setSelected(null)} aria-label="Close">
              ✕
            </button>
            <div className="cats">{selected.categories.join(" · ")}</div>
            <h2>{selected.title}</h2>
            <p className="one-liner">{selected.oneLiner}</p>
            {selected.metric && <p className="metric">{selected.metric}</p>}
            <div className="actions">
              <a
                className="btn primary"
                href={`${PORTFOLIO_BASE}/projects/${selected.slug}`}
                target="_blank"
                rel="noreferrer"
              >
                Open case study ↗
              </a>
              {selected.live && (
                <a className="btn" href={selected.live} target="_blank" rel="noreferrer">
                  Live demo ↗
                </a>
              )}
              <button className="btn ghost" onClick={() => setSelected(null)}>
                Back to gallery
              </button>
            </div>
            <p className="resume-hint">Closing returns you to the room — click to walk again.</p>
          </div>
        </div>
      )}
    </div>
  );
}
