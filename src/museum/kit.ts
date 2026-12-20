// A small kit for building architecture from boxes. Boxes are collected per
// material and merged, so the whole building is a handful of draw calls.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { boxUV } from "./textures";

export type Hole = [a0: number, a1: number, y0: number, y1: number];

export class Kit<K extends string> {
  private parts = new Map<K, THREE.BufferGeometry[]>();
  glass: { w: number; h: number; pos: THREE.Vector3; rotY: number }[] = [];
  /** Every box and pane, for walking into: x0, y0, z0, x1, y1, z1. */
  solids: [number, number, number, number, number, number][] = [];

  box(mat: K, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, tile = 3.6) {
    const [ax, bx] = x0 < x1 ? [x0, x1] : [x1, x0];
    const [ay, by] = y0 < y1 ? [y0, y1] : [y1, y0];
    const [az, bz] = z0 < z1 ? [z0, z1] : [z1, z0];
    if (bx - ax < 1e-3 || by - ay < 1e-3 || bz - az < 1e-3) return;
    this.solids.push([ax, ay, az, bx, by, bz]);
    const g = new THREE.BoxGeometry(bx - ax, by - ay, bz - az);
    g.translate((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
    boxUV(g, tile);
    const list = this.parts.get(mat) ?? [];
    list.push(g);
    this.parts.set(mat, list);
  }

  /**
   * A prism running along x from x0 to x1, with the given (z, y) cross-section:
   * sloped roofs and wedge-shaped rooms.
   */
  prism(mat: K, x0: number, x1: number, profile: [z: number, y: number][], tile = 3.6) {
    const shape = new THREE.Shape(profile.map(([z, y]) => new THREE.Vector2(-z, y)));
    const g = new THREE.ExtrudeGeometry(shape, { depth: x1 - x0, bevelEnabled: false });
    g.rotateY(Math.PI / 2);
    g.translate(x0, 0, 0);
    g.setIndex([...Array(g.getAttribute("position").count).keys()]);
    g.deleteAttribute("uv");
    g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(g.getAttribute("position").count * 2), 2));
    boxUV(g, tile);
    const list = this.parts.get(mat) ?? [];
    list.push(g);
    this.parts.set(mat, list);
  }

  /** A wall in the plane x = const (it runs along z), with rectangular holes. */
  wallX(mat: K, x: number, t: number, z0: number, z1: number, y0: number, y1: number, holes: Hole[] = []) {
    this.split(z0, z1, y0, y1, holes, (a, b, ya, yb) => this.box(mat, x - t / 2, ya, a, x + t / 2, yb, b));
  }

  /** A wall in the plane z = const (it runs along x), with rectangular holes. */
  wallZ(mat: K, z: number, t: number, x0: number, x1: number, y0: number, y1: number, holes: Hole[] = []) {
    this.split(x0, x1, y0, y1, holes, (a, b, ya, yb) => this.box(mat, a, ya, z - t / 2, b, yb, z + t / 2));
  }

  private split(s0: number, s1: number, y0: number, y1: number, holes: Hole[], emit: (a: number, b: number, ya: number, yb: number) => void) {
    let cur = s0;
    for (const [a, b, ya, yb] of [...holes].sort((p, q) => p[0] - q[0])) {
      emit(cur, a, y0, y1);
      emit(a, b, y0, ya);
      emit(a, b, yb, y1);
      cur = b;
    }
    emit(cur, s1, y0, y1);
  }

  /** Glazing with bronze mullions; axis "x" runs along x at fixed z, "z" along z at fixed x. */
  curtain(frame: K, axis: "x" | "z", fixed: number, a0: number, a1: number, y0: number, y1: number, bay = 1.6, transoms: number[] = []) {
    const n = Math.max(1, Math.round((a1 - a0) / bay));
    const step = (a1 - a0) / n;
    for (let i = 0; i <= n; i++) {
      const a = a0 + i * step;
      if (axis === "x") this.box(frame, a - 0.035, y0, fixed - 0.08, a + 0.035, y1, fixed + 0.08);
      else this.box(frame, fixed - 0.08, y0, a - 0.035, fixed + 0.08, y1, a + 0.035);
    }
    for (const y of [y0 + 0.04, y1 - 0.04, ...transoms]) {
      if (axis === "x") this.box(frame, a0, y - 0.04, fixed - 0.06, a1, y + 0.04, fixed + 0.06);
      else this.box(frame, fixed - 0.06, y - 0.04, a0, fixed + 0.06, y + 0.04, a1);
    }
    this.solids.push(axis === "x" ? [a0, y0, fixed - 0.05, a1, y1, fixed + 0.05] : [fixed - 0.05, y0, a0, fixed + 0.05, y1, a1]);
    const w = a1 - a0, h = y1 - y0;
    const mid = (a0 + a1) / 2, ym = (y0 + y1) / 2;
    this.glass.push(
      axis === "x"
        ? { w, h, pos: new THREE.Vector3(mid, ym, fixed), rotY: 0 }
        : { w, h, pos: new THREE.Vector3(fixed, ym, mid), rotY: Math.PI / 2 },
    );
  }

  build(materials: Record<K, THREE.Material>, shadows: Partial<Record<K, boolean>> = {}) {
    const group = new THREE.Group();
    for (const [mat, list] of this.parts) {
      const geo = mergeGeometries(list)!;
      list.forEach((g) => g.dispose());
      const mesh = new THREE.Mesh(geo, materials[mat]);
      mesh.castShadow = shadows[mat] ?? true;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    return group;
  }
}
