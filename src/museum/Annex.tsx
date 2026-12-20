// The east wing: where the main building is all straight lines, this one
// flows. An oval room walled in curved glass under a thin white shell roof
// that swells over the middle and sweeps up toward the east like a wave,
// joined to the lobby by a low glass link. Inside, three large sculptures.
import { useMemo } from "react";
import * as THREE from "three";
import { ANNEX as A, LINK } from "./layout";
import { Painter, at, person } from "./life";
import { seasonal } from "./weather";
import { world } from "./collide";

const NT = 160; // segments round the oval
const NR = 16; // rings from the centre out to the roof edge
const EDGE = 1.12; // the roof's reach beyond the glass

const shape = (t: number) => 1 + 0.07 * Math.sin(2 * t + 0.6) + 0.04 * Math.cos(3 * t);
/** A point on the plan at radius fraction rho and angle t. */
export function annexPoint(rho: number, t: number) {
  const k = shape(t) * rho;
  return { x: A.x + A.rx * k * Math.cos(t), z: A.z + A.rz * k * Math.sin(t) };
}
const sm = THREE.MathUtils.smoothstep;
function roofTop(rho: number, t: number) {
  const { x } = annexPoint(rho, t);
  const u = (x - A.x) / A.rx;
  const r1 = Math.min(rho, 1);
  return 6.4 + 3 * ((u + 1) / 2) ** 2 + 1.5 * (1 - r1 * r1) + 0.45 * Math.sin(2 * t + 1) * rho * rho + 2.6 * sm(u, 0.45, 1.1) * rho ** 3;
}
const thick = (rho: number) => 0.3 + 0.3 * (1 - Math.min(rho, 1));
export const roofUnder = (rho: number, t: number) => roofTop(rho, t) - thick(rho);

/** True where the glass gives way to the link from the lobby. */
export const inLinkGap = (x: number, z: number) => x < A.x && z > LINK.z0 - 0.1 && z < LINK.z1 + 0.1;

/** Where the oval's glass crosses a line z = const on its west side. */
export function westGlassX(z: number) {
  let best = A.x;
  for (let i = 0; i <= 720; i++) {
    const t = Math.PI / 2 + (i / 720) * Math.PI;
    const p = annexPoint(1, t);
    if (Math.abs(p.z - z) < 0.12) best = Math.min(best, p.x);
  }
  return best;
}

function roofGeometry(top: boolean) {
  const pos: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= NR; j++) {
    const rho = (j / NR) * EDGE;
    for (let i = 0; i <= NT; i++) {
      const t = (i / NT) * Math.PI * 2;
      const p = annexPoint(rho, t);
      pos.push(p.x, top ? roofTop(rho, t) : roofUnder(rho, t), p.z);
    }
  }
  const row = NT + 1;
  for (let j = 0; j < NR; j++)
    for (let i = 0; i < NT; i++) {
      const a = j * row + i, b = a + row;
      if (top) idx.push(a, a + 1, b, a + 1, b + 1, b);
      else idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function edgeGeometry() {
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= NT; i++) {
    const t = (i / NT) * Math.PI * 2;
    const p = annexPoint(EDGE, t);
    pos.push(p.x, roofTop(EDGE, t), p.z, p.x, roofUnder(EDGE, t), p.z);
  }
  for (let i = 0; i < NT; i++) {
    const a = i * 2;
    idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function glassGeometry() {
  const pos: number[] = [];
  for (let i = 0; i < NT; i++) {
    const t0 = (i / NT) * Math.PI * 2, t1 = ((i + 1) / NT) * Math.PI * 2;
    const a = annexPoint(1, t0), b = annexPoint(1, t1);
    if (inLinkGap((a.x + b.x) / 2, (a.z + b.z) / 2)) continue;
    const ha = roofUnder(1, t0), hb = roofUnder(1, t1);
    pos.push(a.x, 0, a.z, b.x, 0, b.z, b.x, hb, b.z, a.x, 0, a.z, b.x, hb, b.z, a.x, ha, a.z);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** The plan outline at the glass line, for the floor and for walking. */
export function annexOutline(n = NT) {
  return Array.from({ length: n }, (_, i) => annexPoint(1, (i / n) * Math.PI * 2));
}

export function Annex() {
  const parts = useMemo(() => {
    const shell = seasonal(new THREE.MeshStandardMaterial({ color: "#eeece6", roughness: 0.42, envMapIntensity: 0.9 }), "plain");
    // the shell's underside: smooth plaster, lit from within
    const ceiling = new THREE.MeshStandardMaterial({ color: "#f3eee6", emissive: "#ffe7c9", emissiveIntensity: 0.32, roughness: 0.9, side: THREE.DoubleSide });
    const glass = new THREE.MeshPhysicalMaterial({ color: "#c3cfcc", transparent: true, opacity: 0.16, roughness: 0.03, envMapIntensity: 1.8, side: THREE.DoubleSide, depthWrite: false });
    const floorMat = new THREE.MeshStandardMaterial({ color: "#cdc3b4", roughness: 0.7, envMapIntensity: 0.45 });
    const steel = new THREE.MeshStandardMaterial({ color: "#d8d8d4", metalness: 0.6, roughness: 0.35 });

    const g = new THREE.Group();
    const top = new THREE.Mesh(roofGeometry(true), shell);
    const under = new THREE.Mesh(roofGeometry(false), ceiling);
    const edge = new THREE.Mesh(edgeGeometry(), shell);
    top.castShadow = edge.castShadow = true;
    top.receiveShadow = under.receiveShadow = true;
    g.add(top, under, edge);

    // walls for a walking visitor: the oval glass (open to the link) and the link's sides
    const ring = annexOutline();
    const walls: [number, number, number, number, number][] = [];
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length];
      if (!inLinkGap((a.x + b.x) / 2, (a.z + b.z) / 2)) walls.push([a.x, a.z, b.x, b.z, 6]);
    });
    walls.push([LINK.x0, LINK.z0, westGlassX(LINK.z0), LINK.z0, 4], [LINK.x0, LINK.z1, westGlassX(LINK.z1), LINK.z1, 4]);
    world.walls = walls;
    world.posts.annex = [[A.x + 5, A.z - 3, 1.6], [A.x - 7, A.z + 1, 2.1], [A.x + 9, A.z + 6, 2.3]];

    const glassMesh = new THREE.Mesh(glassGeometry(), glass);
    glassMesh.renderOrder = 2;
    g.add(glassMesh);

    // slim steel mullions round the glass
    const posts: { x: number; z: number; h: number }[] = [];
    for (let i = 0; i < NT; i += 3) {
      const t = (i / NT) * Math.PI * 2;
      const p = annexPoint(1, t);
      if (inLinkGap(p.x, p.z)) continue;
      posts.push({ ...p, h: roofUnder(1, t) });
    }
    const pm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.09, 1, 0.09), steel, posts.length);
    const o = new THREE.Object3D();
    posts.forEach((p, i) => {
      o.position.set(p.x, p.h / 2, p.z);
      o.scale.set(1, p.h, 1);
      o.updateMatrix();
      pm.setMatrixAt(i, o.matrix);
    });
    pm.castShadow = true;
    g.add(pm);

    // floor
    const outline = annexOutline();
    const floor = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(outline.map((p) => new THREE.Vector2(p.x, -p.z)))), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.03;
    floor.receiveShadow = true;
    g.add(floor);

    // the glass link from the lobby
    const L = LINK;
    const xs = westGlassX(L.z0), xn = westGlassX(L.z1);
    const linkFloor = new THREE.Mesh(new THREE.BoxGeometry(Math.max(xs, xn) + 0.6 - L.x0, 0.06, L.z1 - L.z0), floorMat);
    linkFloor.position.set((L.x0 + Math.max(xs, xn) + 0.6) / 2, 0.01, (L.z0 + L.z1) / 2);
    linkFloor.receiveShadow = true;
    const linkRoof = new THREE.Mesh(new THREE.BoxGeometry(Math.max(xs, xn) + 0.8 - L.x0, 0.34, L.z1 - L.z0 + 0.7), shell);
    linkRoof.position.set((L.x0 + Math.max(xs, xn) + 0.8) / 2, L.h + 0.17, (L.z0 + L.z1) / 2);
    linkRoof.castShadow = true;
    g.add(linkFloor, linkRoof);
    for (const [z, x1] of [[L.z0, xs], [L.z1, xn]]) {
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(x1 - L.x0, L.h), glass);
      pane.position.set((L.x0 + x1) / 2, L.h / 2, z);
      pane.renderOrder = 2;
      g.add(pane);
      for (let x = L.x0 + 2; x < x1 - 0.5; x += 2.1) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, L.h, 0.08), steel);
        post.position.set(x, L.h / 2, z);
        g.add(post);
      }
    }

    // three sculptures, and a couple of visitors among them
    const bronze = new THREE.MeshStandardMaterial({ color: "#8a6a46", metalness: 0.9, roughness: 0.25, envMapIntensity: 1.3 });
    const lacquer = new THREE.MeshStandardMaterial({ color: "#9e2a22", roughness: 0.25, envMapIntensity: 1.1 });
    const white = new THREE.MeshStandardMaterial({ color: "#f2efe9", roughness: 0.6 });
    const plinth = new THREE.MeshStandardMaterial({ color: "#3a3835", roughness: 0.6 });
    const ovoid = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), bronze);
    ovoid.scale.set(1.5, 2.3, 1.5);
    ovoid.position.set(A.x + 5, 2.6, A.z - 3);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 0.35, 40), plinth);
    base.position.set(A.x + 5, 0.2, A.z - 3);
    const arc = new THREE.Shape();
    arc.absarc(0, 0, 2.4, 0.2, Math.PI - 0.2, false);
    arc.absarc(0, -0.5, 2.0, Math.PI - 0.25, 0.25, true);
    const fin = new THREE.Mesh(new THREE.ExtrudeGeometry(arc, { depth: 0.22, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, curveSegments: 40 }), white);
    fin.scale.set(1, 2.1, 1);
    fin.position.set(A.x - 7, -0.6, A.z + 1);
    fin.rotation.y = 0.9;
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.22, 20, 80), lacquer);
    hoop.rotation.set(0, 0.7, 0.12);
    hoop.position.set(A.x + 9, 2.36, A.z + 6);
    for (const m of [ovoid, base, fin, hoop]) m.castShadow = m.receiveShadow = true;
    g.add(ovoid, base, fin, hoop);

    const crowd = new Painter();
    person(crowd, 61, "look", at(A.x + 2.2, 0.03, A.z + 0.6, 0, Math.atan2(5 - 2.2, -3 - 0.6)));
    person(crowd, 62, "stand", at(A.x + 6.5, 0.03, A.z + 9.5, 0, Math.atan2(9 - 6.5, 6 - 9.5)), 0.95);
    const people = new THREE.Mesh(crowd.merge(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }));
    people.castShadow = true;
    g.add(people);
    return g;
  }, []);
  return <primitive object={parts} />;
}
