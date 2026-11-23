import { useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { ScrollControls, Scroll, useScroll } from "@react-three/drei";
import * as THREE from "three";
import projectsData from "./projects.json";
import { curation, fallbackCuration, exhibition, type Curation } from "./curation";
import { makeArtTexture } from "./art";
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

const PORTFOLIO_BASE = "https://portfolio-v2-eta-liard.vercel.app";

const HALF_W = 6;
const Z_FIRST = 4;
const Z_STEP = 9;
const START_Z = 20;

function layout(projects: Project[]) {
  return projects.map((p, i) => {
    const left = i % 2 === 0;
    const idx = Math.floor(i / 2);
    const z = Z_FIRST - idx * Z_STEP;
    const x = left ? -HALF_W + 0.12 : HALF_W - 0.12;
    const rotationY = left ? Math.PI / 2 : -Math.PI / 2;
    return { project: p, position: [x, 1.9, z] as [number, number, number], rotationY, z };
  });
}

/* ------------------------------- rig ------------------------------------- */
function Rig({
  endZ,
  zList,
  onNearest,
}: {
  endZ: number;
  zList: number[];
  onNearest: (i: number | null) => void;
}) {
  const scroll = useScroll();
  const last = useRef<number | null>(null);
  useFrame((state) => {
    const o = scroll.offset;
    const z = THREE.MathUtils.lerp(START_Z, endZ, o);
    const y = THREE.MathUtils.lerp(3.1, 1.62, Math.min(o / 0.22, 1));
    state.camera.position.set(0, y, z);
    state.camera.lookAt(0, 1.6, z - 14);

    // nearest artwork for the caption (null during the intro)
    let idx: number | null = null;
    if (o > 0.1) {
      let best = Infinity;
      zList.forEach((az, i) => {
        const d = Math.abs(az - (z - 1.5));
        if (d < best) {
          best = d;
          idx = i;
        }
      });
      if (best > 6) idx = null;
    }
    if (idx !== last.current) {
      last.current = idx;
      onNearest(idx);
    }
  });
  return null;
}

/* ------------------------------ artwork ---------------------------------- */
function Artwork({
  project,
  cur,
  position,
  rotationY,
  onOpen,
}: {
  project: Project;
  cur: Curation;
  position: [number, number, number];
  rotationY: number;
  onOpen: (p: Project) => void;
}) {
  const tex = useMemo(() => makeArtTexture(cur.motif, cur.accent), [cur]);
  const [hover, setHover] = useState(false);

  const artW = 1.8;
  const artH = 2.4;
  const matW = artW + 0.38;
  const matH = artH + 0.38;

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh position={[0, 0, -0.09]}>
        <boxGeometry args={[matW + 0.12, matH + 0.12, 0.18]} />
        <meshStandardMaterial color="#211e18" roughness={0.45} metalness={0.15} />
      </mesh>
      <mesh position={[0, 0, -0.02]}>
        <planeGeometry args={[matW, matH]} />
        <meshStandardMaterial color="#fbf9f4" roughness={0.95} />
      </mesh>
      <mesh
        onClick={(e) => {
          e.stopPropagation();
          onOpen(project);
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHover(true);
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          setHover(false);
          document.body.style.cursor = "auto";
        }}
        scale={hover ? 1.015 : 1}
      >
        <planeGeometry args={[artW, artH]} />
        <meshStandardMaterial map={tex} roughness={0.9} />
      </mesh>
      <spotLight position={[0, matH / 2 + 0.7, 1.1]} angle={0.6} penumbra={0.9} intensity={3.5} distance={5} color="#fff6ea" />
    </group>
  );
}

/* ------------------------------- room ------------------------------------ */
function Room({ zMin, zMax }: { zMin: number; zMax: number }) {
  const len = zMax - zMin;
  const midZ = (zMax + zMin) / 2;
  const H = 5.2;
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, midZ]}>
        <planeGeometry args={[HALF_W * 2, len]} />
        <meshStandardMaterial color="#e9e3d7" roughness={0.55} metalness={0.05} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, H, midZ]}>
        <planeGeometry args={[HALF_W * 2, len]} />
        <meshBasicMaterial color="#fffdf8" />
      </mesh>
      <mesh position={[-HALF_W, H / 2, midZ]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[len, H]} />
        <meshStandardMaterial color="#f1ede5" roughness={1} />
      </mesh>
      <mesh position={[HALF_W, H / 2, midZ]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[len, H]} />
        <meshStandardMaterial color="#f1ede5" roughness={1} />
      </mesh>
      <mesh position={[0, H / 2, zMin]}>
        <planeGeometry args={[HALF_W * 2, H]} />
        <meshStandardMaterial color="#efeae1" roughness={1} />
      </mesh>
    </group>
  );
}

/* ------------------------------- scene ----------------------------------- */
function Scene({ onOpen, onNearest }: { onOpen: (p: Project) => void; onNearest: (i: number | null) => void }) {
  const projects = projectsData as Project[];
  const placed = useMemo(() => layout(projects), [projects]);
  const lastZ = placed.reduce((m, p) => Math.min(m, p.z), 0);
  const zMin = lastZ - 6;
  const zMax = START_Z + 4;
  const endZ = lastZ - 2;
  const zList = placed.map((p) => p.z);

  return (
    <>
      <ambientLight intensity={0.9} />
      <hemisphereLight args={["#ffffff", "#efe8da", 1.0]} />
      <directionalLight position={[6, 12, 10]} intensity={1.1} color="#fff6e8" />
      <Room zMin={zMin} zMax={zMax} />
      {placed.map(({ project, position, rotationY }) => (
        <Artwork
          key={project.slug}
          project={project}
          cur={curation[project.slug] || fallbackCuration}
          position={position}
          rotationY={rotationY}
          onOpen={onOpen}
        />
      ))}
      <Rig endZ={endZ} zList={zList} onNearest={onNearest} />
    </>
  );
}

/* ------------------------------- app ------------------------------------- */
export default function App() {
  const projects = projectsData as Project[];
  const [selected, setSelected] = useState<Project | null>(null);
  const [nearest, setNearest] = useState<number | null>(null);

  const near = nearest !== null ? projects[nearest] : null;
  const nearCur = near ? curation[near.slug] || fallbackCuration : null;

  return (
    <div className="gallery-root">
      <Canvas camera={{ fov: 50, near: 0.1, far: 150, position: [0, 3.1, START_Z] }} dpr={[1, 2]}>
        <color attach="background" args={["#ece7dd"]} />
        <fog attach="fog" args={["#ece7dd", 26, 70]} />
        <ScrollControls pages={7} damping={0.28}>
          <Scene onOpen={setSelected} onNearest={setNearest} />
          <Scroll html style={{ width: "100%" }}>
            <section className="intro-screen">
              <div className="intro">
                <div className="eyebrow">An exhibition</div>
                <h1>{exhibition.title}</h1>
                <div className="artist">{exhibition.artist}</div>
                <p>{exhibition.statement}</p>
                <div className="scroll-hint">{exhibition.hint} ↓</div>
              </div>
            </section>
            <div className="scroll-spacer" />
            <section className="outro-screen">
              <div className="outro">
                <p>— end of exhibition —</p>
                <a className="btn primary" href={PORTFOLIO_BASE} target="_blank" rel="noreferrer">
                  Visit the full portfolio ↗
                </a>
              </div>
            </section>
          </Scroll>
        </ScrollControls>
      </Canvas>

      <div className="title-tag">
        <span className="dot" /> {exhibition.artist} — Gallery <span className="muted">v3</span>
      </div>

      {/* curatorial caption — the wall label for the piece you're beside */}
      {near && nearCur && !selected && (
        <div className="caption" key={near.slug}>
          <div className="c-no">
            {String((nearest ?? 0) + 1).padStart(2, "0")} / {String(projects.length).padStart(2, "0")}
          </div>
          <div className="c-body">
            <div className="c-cat">{near.categories.join(" · ")}</div>
            <div className="c-title">{near.title}</div>
            <div className="c-blurb">{nearCur.blurb}</div>
            <button className="c-open" onClick={() => setSelected(near)}>
              Open the work ↗
            </button>
          </div>
        </div>
      )}

      {selected && (
        <div className="overlay" onClick={() => setSelected(null)}>
          <div className="project-card" onClick={(e) => e.stopPropagation()}>
            <button className="close" onClick={() => setSelected(null)} aria-label="Close">
              ✕
            </button>
            <div className="cats">{selected.categories.join(" · ")}</div>
            <h2>{selected.title}</h2>
            <p className="one-liner">{selected.oneLiner}</p>
            {selected.metric && <p className="metric">{selected.metric}</p>}
            <div className="actions">
              <a className="btn primary" href={`${PORTFOLIO_BASE}/projects/${selected.slug}`} target="_blank" rel="noreferrer">
                Open case study ↗
              </a>
              {selected.live && (
                <a className="btn" href={selected.live} target="_blank" rel="noreferrer">
                  Live demo ↗
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
