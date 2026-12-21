// English country buildings seen across the fields: a hamlet of stone
// cottages round a church, a farmstead with a big barn, a cottage across the
// lake. Plain shapes and honest colours, so they read well at a distance.
import * as THREE from "three";
import { Painter, at } from "./life";
import { rng } from "./textures";

const STONE = ["#cdb48a", "#c4a87c", "#d6c09a", "#b99c74"]; // Cotswold limestone
const WHITE = ["#e8e2d4", "#efe9dc"];
const BRICK = ["#9a5c45", "#8a4f3c"];
const SLATE = ["#4a4d54", "#55575d", "#3f4248"];
const THATCH = ["#9a8456", "#8c7648"];
const TILE = ["#8c4a36", "#7b4232"];

/** A gabled roof over a w × d plan (ridge along x), as a prism. */
function gable(w: number, d: number, rise: number, over = 0.35) {
  const hw = w / 2 + over, hd = d / 2 + over;
  const s = new THREE.Shape([new THREE.Vector2(-hd, 0), new THREE.Vector2(hd, 0), new THREE.Vector2(0, rise)]);
  const g = new THREE.ExtrudeGeometry(s, { depth: hw * 2, bevelEnabled: false });
  g.translate(0, 0, -hw);
  g.rotateY(Math.PI / 2);
  return g;
}

interface House {
  w: number;
  d: number;
  h: number;
  walls: string;
  roof: string;
  rise: number;
}

/** One cottage or house, built at the origin facing +z. */
function house(p: Painter, m: THREE.Matrix4, o: House, r: () => number, lit: boolean) {
  const { w, d, h } = o;
  const put = (g: THREE.BufferGeometry, c: string, local: THREE.Matrix4) => p.add(g, c, m.clone().multiply(local));
  put(new THREE.BoxGeometry(w, h, d), o.walls, at(0, h / 2, 0));
  put(gable(w, d, o.rise, o.roof === THATCH[0] || o.roof === THATCH[1] ? 0.55 : 0.3), o.roof, at(0, h, 0));
  // chimneys at the gable ends
  for (const s of r() < 0.5 ? [-1, 1] : [1]) put(new THREE.BoxGeometry(0.7, o.rise + 1.2, 0.9), o.walls, at(s * (w / 2 - 0.35), h + (o.rise + 1.2) / 2 - 0.2, 0));
  // windows front and back, a door at the front
  const glow = lit ? "#f2c27a" : "#2b2d31";
  const n = Math.max(2, Math.round(w / 2.6));
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (i + 0.5) * (w / n);
    for (const z of [d / 2 + 0.03, -d / 2 - 0.03]) {
      put(new THREE.BoxGeometry(0.8, 0.9, 0.06), glow, at(x, h * 0.3, z));
      if (h > 4.5) put(new THREE.BoxGeometry(0.8, 0.9, 0.06), glow, at(x, h * 0.72, z));
    }
  }
  put(new THREE.BoxGeometry(1, 2, 0.08), "#3a2e26", at(r() * w * 0.3, 1, d / 2 + 0.04));
}

function church(p: Painter, m: THREE.Matrix4) {
  const put = (g: THREE.BufferGeometry, c: string, local: THREE.Matrix4) => p.add(g, c, m.clone().multiply(local));
  const stone = "#b9a687";
  put(new THREE.BoxGeometry(18, 7, 8), stone, at(0, 3.5, 0));
  put(gable(18, 8, 4.6, 0.3), "#4a4d54", at(0, 7, 0));
  put(new THREE.BoxGeometry(8, 5.5, 6.5), stone, at(-11.5, 2.75, 0));
  put(gable(8, 6.5, 3.6, 0.25), "#4a4d54", at(-11.5, 5.5, 0));
  // west tower with battlements and a slim spire
  put(new THREE.BoxGeometry(5.4, 17, 5.4), stone, at(11.7, 8.5, 0));
  for (let i = 0; i < 4; i++)
    for (const s of [-1, 1]) {
      const a = -2.25 + i * 1.5;
      put(new THREE.BoxGeometry(0.7, 0.9, 0.7), stone, at(11.7 + a, 17.45, s * 2.35));
      put(new THREE.BoxGeometry(0.7, 0.9, 0.7), stone, at(11.7 + s * 2.35, 17.45, a));
    }
  put(new THREE.ConeGeometry(1.9, 9, 4), "#55575d", at(11.7, 21.5, 0, 0, Math.PI / 4));
  for (const z of [4.03, -4.03]) for (let i = 0; i < 4; i++) put(new THREE.BoxGeometry(1, 3, 0.08), "#2b2d31", at(-6 + i * 4, 3.8, z));
}

function barn(p: Painter, m: THREE.Matrix4) {
  const put = (g: THREE.BufferGeometry, c: string, local: THREE.Matrix4) => p.add(g, c, m.clone().multiply(local));
  put(new THREE.BoxGeometry(22, 6, 10), "#5c4636", at(0, 3, 0));
  put(gable(22, 10, 4, 0.4), "#6d6f72", at(0, 6, 0));
  put(new THREE.BoxGeometry(5, 4.6, 0.1), "#3a2c22", at(0, 2.3, 5.05));
  // a round stone silo-ish grain store and a hay stack
  put(new THREE.CylinderGeometry(2.2, 2.2, 8, 14), "#a8a296", at(14, 4, -1));
  put(new THREE.ConeGeometry(2.4, 1.6, 14), "#6d6f72", at(14, 8.8, -1));
  for (let i = 0; i < 6; i++) put(new THREE.CylinderGeometry(0.75, 0.75, 1.2, 12), "#c9a960", at(-6 + (i % 3) * 1.6, 0.75 + Math.floor(i / 3) * 1.4, 8, Math.PI / 2));
}

export interface Site {
  x: number;
  z: number;
  r: number;
}

/**
 * All the buildings as one mesh. `height` gives the ground; the returned
 * sites keep hedges and trees off them.
 */
export function village(height: (x: number, z: number) => number) {
  const r = rng(808);
  const p = new Painter();
  const pk = (l: string[]) => l[Math.floor(r() * l.length)];
  const sites: Site[] = [];
  const place = (x: number, z: number, turn: number) => at(x, height(x, z) - 0.15, z, 0, turn);

  // the hamlet on the north-east slope, round its church
  const H = { x: 250, z: -175 };
  church(p, place(H.x, H.z, 0.3));
  sites.push({ x: H.x, z: H.z, r: 24 });
  const lane = (t: number) => ({ x: H.x - 70 + t * 150, z: H.z + 34 + Math.sin(t * 3) * 12 });
  for (let i = 0; i < 11; i++) {
    const t = i / 10;
    const l = lane(t);
    const side = i % 2 ? 1 : -1;
    const x = l.x + (r() - 0.5) * 6, z = l.z + side * (11 + r() * 5);
    const stone = r() < 0.6;
    const thatched = r() < 0.3;
    house(p, place(x, z, side > 0 ? Math.PI : 0 + (r() - 0.5) * 0.3), {
      w: 7 + r() * 6,
      d: 5 + r() * 1.5,
      h: thatched ? 3.6 : 4.4 + r() * 1.6,
      walls: stone ? pk(STONE) : r() < 0.5 ? pk(WHITE) : pk(BRICK),
      roof: thatched ? pk(THATCH) : stone ? pk(SLATE) : pk(TILE),
      rise: thatched ? 4 : 2.8 + r(),
    }, r, false);
    sites.push({ x, z, r: 10 });
  }

  // a farmstead on the east hill: farmhouse, barn, grain store
  const F = { x: 205, z: 40 };
  house(p, place(F.x, F.z, -0.4), { w: 11, d: 6.5, h: 6, walls: pk(STONE), roof: pk(SLATE), rise: 3.4 }, r, false);
  barn(p, place(F.x + 22, F.z - 20, -0.4));
  sites.push({ x: F.x, z: F.z, r: 12 }, { x: F.x + 22, z: F.z - 20, r: 22 });

  // a lone cottage across the lake, and one up the lane to the north
  for (const [x, z, turn] of [[-300, 20, 1.2], [-40, -300, 0.2], [120, -260, -0.5]]) {
    house(p, place(x, z, turn), { w: 8, d: 5.5, h: 3.8, walls: pk(WHITE), roof: pk(THATCH), rise: 4 }, r, false);
    sites.push({ x, z, r: 12 });
  }

  // seen from afar: soften the painted walls and tiles so they stay background
  const geo = p.merge();
  const c = geo.getAttribute("color") as THREE.BufferAttribute;
  for (let i = 0; i < c.count; i++) {
    const cr = c.getX(i), cg = c.getY(i), cb = c.getZ(i);
    const l = 0.3 * cr + 0.55 * cg + 0.15 * cb, k = 0.42;
    const m = (v: number) => (l * (1 - k) + v * k) * 0.62;
    c.setXYZ(i, m(cr), m(cg), m(cb));
  }
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, envMapIntensity: 0.5 }));
  return { mesh, sites };
}
