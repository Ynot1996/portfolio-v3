import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { BOX, COURT, ENTRY_X, L1, LOBBY, NORTH, P_DOORS, STAIR, TOWER, WALL_T as T, WEST, smooth } from "./layout";
import { Kit } from "./kit";
import { concrete, oak, plaster, stoneFloor, timber } from "./textures";
import { tour } from "./store";
import { world } from "./collide";

type M = "concrete" | "concreteIn" | "plaster" | "timber" | "charred" | "slats" | "oak" | "stone" | "bronze" | "lit" | "lantern";
const WARM = new THREE.Color("#ffbf80");
const h = T / 2;

function materials(): Record<M, THREE.Material> {
  const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(o);
  const c1 = concrete(11, 178);
  const c2 = concrete(23, 192);
  const tb = timber(5, [150, 104, 70]);
  const ch = timber(9, [60, 52, 48]);
  const sl = timber(7, [178, 134, 94]);
  return {
    concrete: std({ map: c1.map, bumpMap: c1.bump, bumpScale: 0.5, roughness: 0.88, envMapIntensity: 0.7 }),
    concreteIn: std({ map: c2.map, bumpMap: c2.bump, bumpScale: 0.4, roughness: 0.86, envMapIntensity: 0.6 }),
    plaster: std({ map: plaster(), roughness: 0.95, envMapIntensity: 0.5 }),
    timber: std({ map: tb.map, bumpMap: tb.bump, bumpScale: 0.6, roughness: 0.72, envMapIntensity: 0.6 }),
    charred: std({ map: ch.map, bumpMap: ch.bump, bumpScale: 0.8, roughness: 0.9, envMapIntensity: 0.5 }),
    slats: std({ map: sl.map, bumpMap: sl.bump, bumpScale: 0.8, roughness: 0.7, envMapIntensity: 0.5 }),
    oak: std({ map: oak(), roughness: 0.42, envMapIntensity: 0.9 }),
    stone: std({ map: stoneFloor(), roughness: 0.32, envMapIntensity: 1 }),
    bronze: std({ color: "#2e251e", metalness: 0.85, roughness: 0.36, envMapIntensity: 1 }),
    lit: new THREE.MeshBasicMaterial({ color: WARM.clone().multiplyScalar(1.5), toneMapped: false }),
    // the lantern's inner skin: pale, lit from within
    lantern: std({ map: plaster(), color: "#efe2cf", emissive: "#ffb46e", emissiveIntensity: 0.42, roughness: 0.95, envMapIntensity: 0.3 }),
  };
}

function build() {
  const k = new Kit<M>();
  const C = COURT;

  // ---- lobby: one storey along the south, glass to the court -------------
  const L = LOBBY;
  // the front is glass, so the lit lobby and the garden beyond show from the path
  k.wallZ("concrete", L.z1 - h, T, L.x0, L.x1, 0, L.h, [[-10.5, 8.2, 0, 6.6]]);
  k.curtain("bronze", "x", L.z1 - h, -10.5, ENTRY_X - 2, 0, 6.6, 1.5, [3.6, 5.2]);
  k.curtain("bronze", "x", L.z1 - h, ENTRY_X - 2, ENTRY_X + 2, 3.6, 6.6, 2, [5.2]);
  k.curtain("bronze", "x", L.z1 - h, ENTRY_X + 2, 8.2, 0, 6.6, 1.55, [3.6, 5.2]);
  k.box("bronze", ENTRY_X - 2.04, 0, L.z1 - h - 0.08, ENTRY_X - 1.96, 3.6, L.z1 - h + 0.08);
  k.box("bronze", ENTRY_X + 1.96, 0, L.z1 - h - 0.08, ENTRY_X + 2.04, 3.6, L.z1 - h + 0.08);
  k.wallX("concrete", L.x1 - h, T, L.z0, L.z1, 0, L.h, [[8.6, 12.4, 0, 4.4]]);
  k.box("concrete", L.x0, L.h - 0.4, L.z0, L.x1, L.h, L.z1);
  k.box("slats", L.x0 + T, L.h - 0.46, L.z0, L.x1 - T, L.h - 0.4, L.z1 - T);
  k.box("stone", L.x0 + T, -0.1, L.z0, L.x1 - T, 0.012, L.z1 - T);
  k.curtain("bronze", "x", C.z1 + 0.1, C.x0, C.x1 - T, 0, L.h - 0.46, 1.7, [3.2, 5.2]);
  // entrance canopy on two slim columns
  k.box("concrete", -9.5, 4.1, L.z1, 1.5, 4.45, 19.5);
  k.box("slats", -9.4, 4.04, L.z1, 1.4, 4.1, 19.4);
  k.box("bronze", -9.2, 0, 19.0, -9.0, 4.04, 19.2);
  k.box("bronze", 1.0, 0, 19.0, 1.2, 4.04, 19.2);

  // ---- west wing: two storeys, ground floor is gallery 1 -----------------
  const W = WEST;
  k.wallX("concrete", W.x0 + h, T, W.z0, W.z1, 0, W.h, [[-10, 4, 6.4, 8.6]]);
  k.curtain("bronze", "z", W.x0 + h, -10, 4, 6.4, 8.6, 1.75);
  k.box("lit", W.x0 + T + 0.5, 6.4, -10, W.x0 + T + 0.52, 8.6, 4);
  k.wallX("concrete", W.x0 + h, T, W.z1, L.z1, 0, L.h);
  k.box("plaster", W.x0 + T, 0, -13.6, W.x0 + T + 0.04, 4.6, W.z1);
  // the court face: concrete core, cedar cladding, a garden window, a bay above
  const courtHoles: [number, number, number, number][] = [[-1.6, 0.8, 0.5, 3.8], [-4, 4, 6.2, 9.2]];
  k.wallX("concrete", W.x1 - h, T, C.z0, W.z1, 0, W.h, courtHoles);
  k.wallX("timber", W.x1 + 0.03, 0.06, C.z0, W.z1, 0, W.h, courtHoles);
  k.wallX("plaster", W.x1 - T - 0.02, 0.04, C.z0, W.z1, 0, 4.6, [courtHoles[0]]);
  k.curtain("bronze", "z", W.x1 - h, -1.6, 0.8, 0.5, 3.8, 1.2);
  k.curtain("bronze", "z", W.x1 - h, -4, 4, 6.2, 9.2, 1.6);
  k.box("lit", W.x1 - T - 0.6, 6.2, -4, W.x1 - T - 0.58, 9.2, 4);
  k.wallX("concrete", W.x1 - h, T, -11, C.z0, 0, 4.6);
  k.wallX("plaster", W.x1 - T - 0.02, 0.04, -11, C.z0, 0, 4.6);
  k.box("concreteIn", W.x0 + T, 4.6, -11, W.x1 - T, 5.0, W.z1);
  k.wallZ("concreteIn", C.z0 + 0.02, 0.04, W.x0 + T, W.x1 - T, 5.0, 10.2);
  k.wallZ("concrete", W.z1 - h, T, W.x0, W.x1, L.h - 0.4, W.h);
  k.wallZ("concreteIn", W.z1 - h, T, W.x0 + T, W.x1 - T, 5.0, L.h - 0.4);
  k.box("concrete", W.x0, 10.2, C.z0, W.x1, W.h, W.z1);
  k.box("oak", W.x0 + T, -0.1, -13.6, W.x1 - T, 0.012, W.z1);

  // ---- north wing: café below, gallery 2 above, glass over the court ------
  const N = NORTH;
  k.wallZ("concrete", N.z0 + h, T, TOWER.x0, N.x1, 0, N.h);
  k.box("plaster", -4, L1, N.z0 + T, N.x1 - T, 10.14, N.z0 + T + 0.04);
  k.curtain("bronze", "x", C.z0 - 0.1, C.x0, C.x1 - T, 0, 4.6, 1.7, [3.0]);
  k.box("concrete", C.x0, 4.6, C.z0 - T, C.x1, 5.0, C.z0);
  k.curtain("bronze", "x", C.z0 - 0.1, C.x0, C.x1 - T, 5.0, 10.2, 1.7);
  k.box("concrete", C.x0, 10.2, C.z0 - T, C.x1, N.h, C.z0);
  k.wallX("concrete", N.x1 - h, T, N.z0, C.z0, 0, N.h, [[-13.2, -7, L1, 8.6]]);
  k.box("concreteIn", -4, 4.6, N.z0 + T, N.x1 - T, 5.0, C.z0);
  k.box("concreteIn", C.x0, 4.6, -11, -4, 5.0, C.z0);
  k.box("oak", W.x0 + T, L1, -11, N.x1 - T, L1 + 0.012, C.z0 - 0.2);
  k.box("oak", -4, L1, N.z0 + T, N.x1 - T, L1 + 0.012, -11);
  k.box("slats", W.x0 + T, 10.14, N.z0 + T, N.x1 - T, 10.2, C.z0 - 0.2);
  k.box("concrete", -1, 10.2, N.z0, N.x1, N.h, C.z0);
  // café: a warm timber back wall seen through the glass
  k.wallZ("concreteIn", -11 + 0.2, T, C.x0, N.x1 - T, 0, 4.6);
  k.wallZ("timber", -10.77, 0.06, C.x0, N.x1 - T, 0, 4.6);
  k.box("stone", C.x0, -0.1, -10.6, N.x1 - T, 0.012, C.z0);

  // ---- the lantern: a light timber-finned room on the roof, its roof ----
  // sloping up toward the woods behind, glowing softly through the fins
  k.box("concrete", TOWER.x0, 10.2, TOWER.z0, TOWER.x1, 10.6, TOWER.z1);
  const LN = { x0: -13.4, x1: -4.2, zs: -7.6, zn: -13.2, y0: 10.6, ys: 11.9, yn: 13.5 };
  const roofY = (z: number) => LN.ys + ((LN.zs - z) / (LN.zs - LN.zn)) * (LN.yn - LN.ys);
  k.prism("lantern", LN.x0, LN.x1, [[LN.zs, LN.y0], [LN.zn, LN.y0], [LN.zn, LN.yn], [LN.zs, LN.ys]]);
  const over = { s: 0.8, n: 0.4, x: 0.45, t: 0.2 };
  const zS = LN.zs + over.s, zN = LN.zn - over.n;
  k.prism("concrete", LN.x0 - over.x, LN.x1 + over.x, [[zS, roofY(zS)], [zN, roofY(zN)], [zN, roofY(zN) + over.t], [zS, roofY(zS) + over.t]]);
  const fin = 0.035, out = 0.16;
  for (let x = LN.x0 + 0.17; x < LN.x1; x += 0.34) {
    k.box("timber", x - fin, LN.y0, LN.zs + out - 0.12, x + fin, roofY(LN.zs + out), LN.zs + out + 0.12, 1.2);
    k.box("timber", x - fin, LN.y0, LN.zn - out - 0.12, x + fin, roofY(LN.zn - out), LN.zn - out + 0.12, 1.2);
  }
  for (let z = LN.zn + 0.17; z < LN.zs; z += 0.34) {
    for (const x of [LN.x0 - out, LN.x1 + out]) k.box("timber", x - 0.12, LN.y0, z - fin, x + 0.12, roofY(z + fin), z + fin, 1.2);
  }

  // ---- the grand stair, rising east along the north wall -----------------
  const steps = 28;
  const run = (STAIR.x1 - STAIR.x0) / steps;
  const rise = L1 / steps;
  for (let i = 0; i < steps; i++) {
    const x = STAIR.x0 + i * run;
    k.box("concreteIn", x, 0, STAIR.z0, x + run, (i + 1) * rise - 0.03, STAIR.z1);
    k.box("oak", x - 0.02, (i + 1) * rise - 0.03, STAIR.z0, x + run, (i + 1) * rise, STAIR.z1);
  }
  // glass balustrade round the stair opening upstairs
  k.box("bronze", W.x0 + T, L1 + 1.05, STAIR.z1 - 0.03, STAIR.x1, L1 + 1.1, STAIR.z1 + 0.03);

  // ---- the cantilevered room to the east ---------------------------------
  const B = BOX;
  k.box("concreteIn", B.x0, B.y0, B.z0, B.x1, L1, B.z1);
  k.box("slats", B.x0, B.y0 - 0.05, B.z0, B.x1, B.y0, B.z1);
  k.box("oak", B.x0, L1, B.z0 + T, B.x1 - T, L1 + 0.012, B.z1 - 0.2);
  k.box("concrete", B.x0, B.y1 - 0.4, B.z0, B.x1, B.y1, B.z1);
  k.box("slats", B.x0, B.y1 - 0.46, B.z0 + T, B.x1 - T, B.y1 - 0.4, B.z1 - 0.2);
  k.wallZ("charred", B.z0 + h, T, N.x1, B.x1, L1, B.y1 - 0.4);
  k.wallX("charred", B.x1 - h, T, B.z0, B.z1, L1, B.y1 - 0.4);
  k.wallX("charred", B.x0 + h, T, C.z0, B.z1, L1, B.y1 - 0.4);
  k.box("plaster", B.x1 - T - 0.04, L1, B.z0 + T, B.x1 - T, B.y1 - 0.46, B.z1);
  k.box("plaster", N.x1, L1, B.z0 + T, B.x1 - T, B.y1 - 0.46, B.z0 + T + 0.04);
  k.curtain("bronze", "x", B.z1 - 0.1, B.x0 + T, B.x1 - T, L1, B.y1 - 0.46, 1.8);

  // ---- the east side of the court: only a tall screen of cedar fins ------
  for (let z = C.z0 + 0.2; z < C.z1; z += 0.42) {
    const top = z < B.z1 ? B.y0 : 7.6;
    k.box("timber", C.x1, 0, z - 0.04, C.x1 + 0.3, top, z + 0.04, 1.2);
  }
  k.box("timber", C.x1 - 0.05, 7.6, B.z1, C.x1 + 0.35, 7.8, C.z1, 1.2);

  return k;
}

export function Building() {
  const { group, glass } = useMemo(() => {
    const k = build();
    // what a walking visitor bumps into; plus the glass round the stair well
    world.boxes = [...k.solids, [WEST.x0 + T, L1, STAIR.z1 - 0.05, STAIR.x1, L1 + 1.1, STAIR.z1 + 0.05]];
    return { group: k.build(materials(), { lit: false, plaster: false, oak: false, stone: false }), glass: k.glass };
  }, []);

  const glassMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: "#c3cfcc", transparent: true, opacity: 0.14, roughness: 0.03, metalness: 0,
        envMapIntensity: 1.8, side: THREE.DoubleSide, depthWrite: false,
      }),
    [],
  );

  // sliding glass doors at the entrance
  const left = useRef<THREE.Mesh>(null);
  const right = useRef<THREE.Mesh>(null);
  useFrame(() => {
    const o = (tour.mode === "walk" ? tour.door : smooth(P_DOORS[0], P_DOORS[1], tour.p)) * 1.95;
    if (left.current) left.current.position.x = ENTRY_X - 1 - o;
    if (right.current) right.current.position.x = ENTRY_X + 1 + o;
  });

  const lamps: [number, number, number, number][] = [
    [0, 6.2, 10.5, 55],
    [-11.5, 4.0, 0, 30],
    [1.5, 9.4, -9.6, 34],
    [14.5, 9.4, -8.5, 20],
    [0, 3.6, -8.6, 34],
  ];

  return (
    <group>
      <primitive object={group} />
      {glass.map((g, i) => (
        <mesh key={i} position={g.pos} rotation-y={g.rotY} material={glassMat} renderOrder={2}>
          <planeGeometry args={[g.w, g.h]} />
        </mesh>
      ))}
      <mesh ref={left} position={[ENTRY_X - 1, 1.8, LOBBY.z1 + 0.06]} material={glassMat} renderOrder={2}>
        <boxGeometry args={[2, 3.6, 0.03]} />
      </mesh>
      <mesh ref={right} position={[ENTRY_X + 1, 1.8, LOBBY.z1 + 0.06]} material={glassMat} renderOrder={2}>
        <boxGeometry args={[2, 3.6, 0.03]} />
      </mesh>
      {/* the stair balustrade glass */}
      <mesh position={[(WEST.x0 + T + STAIR.x1) / 2, L1 + 0.55, STAIR.z1]} material={glassMat} renderOrder={2}>
        <planeGeometry args={[STAIR.x1 - WEST.x0 - T, 1.1]} />
      </mesh>

      {lamps.map(([x, y, z, i], n) => (
        <pointLight key={n} position={[x, y, z]} color="#ffc68c" intensity={i} distance={18} decay={2} />
      ))}
      <CanopyLight />
      <Sign />
    </group>
  );
}

function CanopyLight() {
  const target = useMemo(() => {
    const o = new THREE.Object3D();
    o.position.set(ENTRY_X, 0, 16.5);
    return o;
  }, []);
  return (
    <>
      <primitive object={target} />
      <spotLight position={[ENTRY_X, 4.0, 16.6]} target={target} color={WARM} intensity={55} angle={0.85} penumbra={0.9} distance={10} decay={2} />
    </>
  );
}

/** Bronze lettering on the solid end of the front facade. */
function Sign() {
  const mat = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 1024;
    c.height = 256;
    const g = c.getContext("2d")!;
    g.fillStyle = "#fff";
    g.textBaseline = "middle";
    g.font = "500 74px 'Helvetica Neue', Arial, sans-serif";
    g.letterSpacing = "26px";
    g.fillText("TONY KANG", 20, 82);
    g.font = "400 44px 'Helvetica Neue', Arial, sans-serif";
    g.letterSpacing = "18px";
    g.fillText("SELECTED WORKS", 22, 188);
    const t = new THREE.CanvasTexture(c);
    return new THREE.MeshStandardMaterial({
      color: "#8a6a45", metalness: 0.85, roughness: 0.35, alphaMap: t, alphaTest: 0.4,
      polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    });
  }, []);
  return (
    <mesh position={[-12.6, 3.0, LOBBY.z1 + 0.03]} material={mat}>
      <planeGeometry args={[3.6, 0.9]} />
    </mesh>
  );
}

