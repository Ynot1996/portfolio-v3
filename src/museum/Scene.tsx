import { Suspense, useEffect, useMemo, useRef, type ReactNode } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import { Bloom, EffectComposer, N8AO, SMAA, ToneMapping, Vignette } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import * as THREE from "three";
import { Building } from "./Building";
import { Annex } from "./Annex";
import { Garden } from "./Garden";
import { Landscape } from "./Landscape";
import { Artworks } from "./Artworks";
import { ENTRY_X, HANGS, LOBBY, P_FIRST_WORK, WORK_COUNT, isOutside, nearness, pose, setViewport, smooth } from "./layout";
import { blocked, floorAt, world } from "./collide";
import { Atmosphere } from "./Atmosphere";
import { mirrored } from "./mirror";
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
    if (import.meta.env.DEV) Object.assign(window, { __three: { scene, camera, THREE }, __world: world });
  }, [scene, camera]);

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
      <Walker onActive={onActive} />
      <Mirrored>
        <Atmosphere />
      </Mirrored>
      <Landscape />
      <Mirrored>
        <Building />
        <Annex />
        <Garden />
      </Mirrored>
      <EnterTarget />
      <Suspense fallback={null}>
        <Artworks />
      </Suspense>
      <Effects quality={quality} />
    </>
  );
}

/** What shows in the pool. Clouds and lamps can come and go with the weather, so look again now and then. */
function Mirrored({ children }: { children: ReactNode }) {
  const group = useRef<THREE.Group>(null);
  const next = useRef(0);
  useFrame(({ clock }) => {
    if (clock.elapsedTime < next.current || !group.current) return;
    next.current = clock.elapsedTime + (clock.elapsedTime < 5 ? 0.25 : 2);
    mirrored(group.current);
  });
  return <group ref={group}>{children}</group>;
}

/** At the first work: where a click on the building leads. */
const P_INSIDE = P_FIRST_WORK + 0.01;

/** An invisible box round the building: click it from outside to walk in. */
function EnterTarget() {
  const outside = () => isOutside(tour.p) && !tour.pinned && tour.mode === "tour";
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
      {/* the east wing too */}
      <mesh position={[42.5, 0, -0.75]}>
        <boxGeometry args={[42, 15, 34]} />
        <meshBasicMaterial visible={false} />
      </mesh>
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
const CAM = new URLSearchParams(location.search).get("cam")?.split(",").map(Number);
/** How far the pointer can turn the head before setting off, radians. */
const YAW = 0.16;
const PITCH = 0.07;
/** The fastest the guided walk turns, radians a second. */
const TURN = 0.4;

function Rig({ onActive }: { onActive: (i: number) => void }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const pos = useMemo(() => new THREE.Vector3(), []);
  const heading = useMemo(() => new THREE.Vector2(), []);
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
  const size = useThree((s) => s.size);
  const aspect = size.width / size.height;
  useEffect(() => {
    tour.portrait = aspect < 0.9;
    camera.fov = aspect < 0.9 ? 66 : aspect < 1.3 ? 52 : 42;
    camera.updateProjectionMatrix();
    setViewport(size.width, size.height, camera.fov);
  }, [aspect, camera, size.width, size.height]);

  const vel = useRef(0);
  const probe = useMemo(() => [new THREE.Vector3(), new THREE.Vector3()], []);
  const turn = useMemo(() => [new THREE.Vector2(), new THREE.Vector2()], []);

  useFrame((_, dt) => {
    if (tour.mode === "walk") {
      active.current = -2; // so the label is set afresh on return
      return;
    }
    dt = Math.min(dt, 0.1);
    if (tour.pinned || tour.cut) {
      tour.p = tour.target;
      tour.cut = false;
      vel.current = 0;
    } else {
      // follow the scroll, but no faster than a walk, nor than a comfortable
      // turn: quick over the fields, an unhurried stroll once through the doors
      pose(tour.p - 0.001, probe[0], turn[0]);
      pose(tour.p + 0.001, probe[1], turn[1]);
      const metresPerP = probe[0].distanceTo(probe[1]) / 0.002;
      const turnPerP = turn[0].distanceTo(turn[1]) / 0.002;
      const indoors = smooth(0.12, 0.225, tour.p);
      const behind = tour.target - tour.p;
      // a fast wheel runs ahead of the walk: the further behind, the brisker the
      // pace, though the turns quicken far less than the steps
      const brisk = 1 + 1.8 * smooth(0.012, 0.12, Math.abs(behind));
      const vmax = THREE.MathUtils.lerp(15, 1.6, indoors) * brisk;
      // where the route pauses at a work it covers no ground, so progress itself is capped too
      const cap = Math.min(
        vmax / Math.max(metresPerP, 1e-3),
        (TURN * (0.65 + 0.35 * brisk)) / Math.max(turnPerP, 1e-3),
        THREE.MathUtils.lerp(0.035, 0.016, indoors) * brisk,
      );
      const want = THREE.MathUtils.clamp((behind * (1 - Math.exp(-dt * 4))) / dt, -cap, cap);
      vel.current += (want - vel.current) * (1 - Math.exp(-dt * 3.5));
      vel.current = THREE.MathUtils.clamp(vel.current, -cap, cap);
      tour.p = THREE.MathUtils.clamp(tour.p + vel.current * dt, 0, 1);
    }
    const p = tour.p;
    pose(p, pos, heading);

    // before setting off the view leans a little toward the pointer; once
    // moving, it only follows the route
    const reach = tour.pinned ? 0 : 1 - smooth(0.005, 0.05, p);
    head.current.lerp(pointer, 1 - Math.exp(-dt * 2.6));
    const yaw = heading.x + head.current.x * YAW * reach;
    const pitch = heading.y - head.current.y * PITCH * reach;
    dir.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));

    if (import.meta.env.DEV && CAM) {
      // ?p=0&cam=x,y,z,yaw,pitch tries out a view
      pos.set(CAM[0], CAM[1], CAM[2]);
      const [cy, cp] = [CAM[3], CAM[4]].map(THREE.MathUtils.degToRad);
      dir.set(Math.sin(cy) * Math.cos(cp), Math.sin(cp), -Math.cos(cy) * Math.cos(cp));
    }
    camera.position.copy(pos);
    camera.up.copy(UP);
    camera.lookAt(pos.add(dir));

    // outside, everything is far away: a deeper near plane keeps distant
    // surfaces from fighting over depth (the shimmer on the facade)
    const nearPlane = THREE.MathUtils.lerp(1.5, 0.1, smooth(0.14, 0.195, p));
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

/**
 * Walk mode: the visitor roams freely. Keys or a touch on the left half walk;
 * dragging looks round. Walls, glass and sculptures stop you; stairs carry
 * you up. The nearest work you face shows its label.
 */
function Walker({ onActive }: { onActive: (i: number) => void }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const gl = useThree((s) => s.gl);
  const me = useRef({ x: 0, z: 0, feet: 0, yaw: 0, pitch: 0, vx: 0, vz: 0, vy: 0, on: false });
  const keys = useRef(new Set<string>());
  const stick = useRef({ x: 0, y: 0 });
  const active = useRef(-2);
  const dir = useMemo(() => new THREE.Vector3(), []);
  const eye = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    const MOVE = new Set(["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "ShiftLeft", "ShiftRight", "Space"]);
    const down = (e: KeyboardEvent) => {
      if (tour.mode !== "walk" || !MOVE.has(e.code)) return;
      if (e.target instanceof HTMLElement && e.target.closest("button, a, input")) return;
      keys.current.add(e.code);
      e.preventDefault();
    };
    const up = (e: KeyboardEvent) => keys.current.delete(e.code);
    const blur = () => keys.current.clear();

    // pointers: a mouse drag or a right-half touch looks; a left-half touch walks
    const drags = new Map<number, { kind: "look" | "move"; x: number; y: number; sx: number; sy: number }>();
    const el = gl.domElement;
    const pdown = (e: PointerEvent) => {
      if (tour.mode !== "walk") return;
      const kind = e.pointerType === "touch" && e.clientX < innerWidth / 2 ? "move" : "look";
      drags.set(e.pointerId, { kind, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY });
      el.setPointerCapture?.(e.pointerId);
    };
    const pmove = (e: PointerEvent) => {
      const d = drags.get(e.pointerId);
      if (!d || tour.mode !== "walk") return;
      if (d.kind === "look") {
        const k = e.pointerType === "touch" ? 0.006 : 0.0034;
        me.current.yaw -= (e.clientX - d.x) * k;
        me.current.pitch = THREE.MathUtils.clamp(me.current.pitch - (e.clientY - d.y) * k, -1.1, 1.1);
      } else {
        stick.current.x = THREE.MathUtils.clamp((e.clientX - d.sx) / 60, -1, 1);
        stick.current.y = THREE.MathUtils.clamp((e.clientY - d.sy) / 60, -1, 1);
      }
      d.x = e.clientX;
      d.y = e.clientY;
    };
    const pup = (e: PointerEvent) => {
      const d = drags.get(e.pointerId);
      if (d?.kind === "move") stick.current = { x: 0, y: 0 };
      drags.delete(e.pointerId);
    };
    addEventListener("keydown", down);
    addEventListener("keyup", up);
    addEventListener("blur", blur);
    el.addEventListener("pointerdown", pdown);
    addEventListener("pointermove", pmove);
    addEventListener("pointerup", pup);
    addEventListener("pointercancel", pup);
    return () => {
      removeEventListener("keydown", down);
      removeEventListener("keyup", up);
      removeEventListener("blur", blur);
      el.removeEventListener("pointerdown", pdown);
      removeEventListener("pointermove", pmove);
      removeEventListener("pointerup", pup);
      removeEventListener("pointercancel", pup);
    };
  }, [gl]);

  useFrame((_, dt) => {
    const m = me.current;
    if (tour.mode !== "walk") {
      m.on = false;
      return;
    }
    dt = Math.min(dt, 0.05);
    if (!m.on) {
      // start where the guided walk left off; from outside, at the doors
      m.on = true;
      m.vx = m.vz = m.vy = 0;
      camera.getWorldDirection(dir);
      if (isOutside(tour.p)) {
        m.x = ENTRY_X;
        m.z = 23;
        m.yaw = Math.PI;
        m.pitch = 0.05;
      } else {
        m.x = camera.position.x;
        m.z = camera.position.z;
        m.yaw = Math.atan2(dir.x, dir.z);
        m.pitch = THREE.MathUtils.clamp(Math.asin(dir.y), -0.4, 0.4);
      }
      m.feet = floorAt(m.x, m.z, camera.position.y - 1.2);
      camera.near = 0.1;
      camera.updateProjectionMatrix();
    }

    const k = keys.current;
    const fwd = (k.has("KeyW") || k.has("ArrowUp") ? 1 : 0) - (k.has("KeyS") || k.has("ArrowDown") ? 1 : 0) - stick.current.y;
    const side = (k.has("KeyD") || k.has("ArrowRight") ? 1 : 0) - (k.has("KeyA") || k.has("ArrowLeft") ? 1 : 0) + stick.current.x;
    const speed = k.has("ShiftLeft") || k.has("ShiftRight") ? 3.6 : 1.7;
    const fx = Math.sin(m.yaw), fz = Math.cos(m.yaw);
    let wx = fx * fwd - fz * side, wz = fz * fwd + fx * side;
    const len = Math.hypot(wx, wz);
    if (len > 1) {
      wx /= len;
      wz /= len;
    }
    const ease = 1 - Math.exp(-dt * 7);
    m.vx += (wx * speed - m.vx) * ease;
    m.vz += (wz * speed - m.vz) * ease;
    // move along each axis on its own, so walls slide rather than stick
    const nx = m.x + m.vx * dt;
    if (!blocked(nx, m.z, m.feet)) m.x = nx;
    else m.vx = 0;
    const nz = m.z + m.vz * dt;
    if (!blocked(m.x, nz, m.feet)) m.z = nz;
    else m.vz = 0;

    const floor = floorAt(m.x, m.z, m.feet);
    if (floor >= m.feet) {
      m.feet += (floor - m.feet) * Math.min(1, dt * 14);
      m.vy = 0;
    } else {
      m.vy -= 9.8 * dt;
      m.feet = Math.max(floor, m.feet + m.vy * dt);
    }

    eye.set(m.x, m.feet + 1.65, m.z);
    dir.set(Math.sin(m.yaw) * Math.cos(m.pitch), Math.sin(m.pitch), Math.cos(m.yaw) * Math.cos(m.pitch));
    camera.position.copy(eye);
    camera.up.set(0, 1, 0);
    camera.lookAt(eye.clone().add(dir));

    // the entrance doors open as you come near
    const nearDoor = Math.hypot(m.x - ENTRY_X, m.z - LOBBY.z1) < 4.5 ? 1 : 0;
    tour.door += (nearDoor - tour.door) * Math.min(1, dt * 2.5);

    // the work you're facing, close by and on your floor
    let best = -1, score = 0;
    for (let i = 0; i < WORK_COUNT; i++) {
      const w = HANGS[i].pos;
      const dx = w.x - eye.x, dz = w.z - eye.z, dy = w.y - eye.y;
      const d = Math.hypot(dx, dz);
      const facing = (dx * dir.x + dz * dir.z) / (d * Math.hypot(dir.x, dir.z) || 1);
      const s = facing - d / 14;
      if (d < 7.5 && facing > 0.78 && Math.abs(dy) < 2.4 && s > score) {
        score = s;
        best = i;
      }
    }
    for (let i = 0; i < WORK_COUNT; i++) tour.near[i] += ((i === best ? 1 : 0) - tour.near[i]) * Math.min(1, dt * 4);
    if (best !== active.current) {
      active.current = best;
      onActive(best);
    }
  });
  return null;
}
