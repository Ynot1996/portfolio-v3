// Textures drawn in code, so the scene needs no downloaded image files.
import * as THREE from "three";

export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvas(size: number) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  return [c, c.getContext("2d")!] as const;
}

/** Seamless fractal noise: random cells, tiled 3×3, scaled up smoothly. */
function noise(g: CanvasRenderingContext2D, size: number, seed: number, octaves: [number, number][], op: GlobalCompositeOperation = "overlay") {
  const r = rng(seed);
  g.save();
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = "high";
  g.globalCompositeOperation = op;
  for (const [n, alpha] of octaves) {
    const [cell, cg] = canvas(n);
    const img = cg.createImageData(n, n);
    for (let i = 0; i < n * n; i++) {
      const v = r() * 255;
      img.data.set([v, v, v, 255], i * 4);
    }
    cg.putImageData(img, 0, 0);
    const [tile, tg] = canvas(n * 3);
    for (let x = 0; x < 3; x++) for (let y = 0; y < 3; y++) tg.drawImage(cell, x * n, y * n);
    g.globalAlpha = alpha;
    g.drawImage(tile, n, n, n, n, 0, 0, size, size);
  }
  g.restore();
}

function texture(c: HTMLCanvasElement, color: boolean) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Board-formed concrete in the Tadao Ando manner; one tile is 3.6 m square. */
export function concrete(seed: number, tone: number) {
  const S = 1024;
  const px = S / 3.6;
  const [c, g] = canvas(S);
  g.fillStyle = `rgb(${tone},${tone},${tone - 3})`;
  g.fillRect(0, 0, S, S);
  noise(g, S, seed, [[3, 0.14], [6, 0.12], [12, 0.1], [40, 0.07], [160, 0.06], [512, 0.07]], "soft-light");

  const [b, bg] = canvas(S);
  bg.fillStyle = "#808080";
  bg.fillRect(0, 0, S, S);
  noise(bg, S, seed + 7, [[64, 0.35], [256, 0.4], [1024, 0.35]], "source-over");

  const r = rng(seed + 3);
  // pores
  for (let i = 0; i < 1400; i++) {
    const x = r() * S, y = r() * S, s = 0.5 + r() * 1.1;
    g.fillStyle = `rgba(60,58,56,${0.08 + r() * 0.14})`;
    g.beginPath(); g.arc(x, y, s, 0, 7); g.fill();
    bg.fillStyle = "rgba(20,20,20,0.7)";
    bg.beginPath(); bg.arc(x, y, s, 0, 7); bg.fill();
  }
  // faint drip stains
  for (let i = 0; i < 14; i++) {
    const x = r() * S, w = 6 + r() * 30, h = 60 + r() * 260, y = r() * S;
    const grad = g.createLinearGradient(0, y, 0, y + h);
    grad.addColorStop(0, `rgba(70,68,66,${0.02 + r() * 0.03})`);
    grad.addColorStop(1, "rgba(70,66,60,0)");
    g.fillStyle = grad;
    g.fillRect(x, y, w, h);
  }
  // form panel joints: 1.8 m × 0.9 m
  const joints = (ctx: CanvasRenderingContext2D, dark: string, light: string | null) => {
    for (let x = 0; x <= S; x += 1.8 * px) {
      ctx.fillStyle = dark; ctx.fillRect(x - 1, 0, 2, S);
      if (light) { ctx.fillStyle = light; ctx.fillRect(x + 1, 0, 1, S); }
    }
    for (let y = 0; y <= S; y += 0.9 * px) {
      ctx.fillStyle = dark; ctx.fillRect(0, y - 1, S, 2);
      if (light) { ctx.fillStyle = light; ctx.fillRect(0, y + 1, S, 1); }
    }
  };
  joints(g, "rgba(60,58,56,0.22)", "rgba(255,255,255,0.08)");
  joints(bg, "rgba(0,0,0,0.85)", null);
  // tie holes: three by two in every panel
  for (let px0 = 0; px0 < S - 1; px0 += 1.8 * px)
    for (let py0 = 0; py0 < S - 1; py0 += 0.9 * px)
      for (const fx of [0.3, 0.9, 1.5])
        for (const fy of [0.225, 0.675]) {
          const x = px0 + fx * px, y = py0 + fy * px, rad = 0.016 * px;
          const grad = g.createRadialGradient(x, y, 0, x, y, rad * 1.8);
          grad.addColorStop(0, "rgba(30,28,26,0.85)");
          grad.addColorStop(0.55, "rgba(60,56,52,0.5)");
          grad.addColorStop(1, "rgba(60,56,52,0)");
          g.fillStyle = grad;
          g.beginPath(); g.arc(x, y, rad * 1.8, 0, 7); g.fill();
          bg.fillStyle = "#000";
          bg.beginPath(); bg.arc(x, y, rad * 1.2, 0, 7); bg.fill();
        }
  return { map: texture(c, true), bump: texture(b, false) };
}

/** Dark honed stone floor, 1.2 m tiles; one tile of texture is 3.6 m. */
export function stoneFloor() {
  const S = 1024;
  const [c, g] = canvas(S);
  g.fillStyle = "#3a3835";
  g.fillRect(0, 0, S, S);
  noise(g, S, 41, [[4, 0.35], [16, 0.22], [64, 0.14], [256, 0.12], [1024, 0.08]]);
  const r = rng(42);
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++) {
      g.fillStyle = `rgba(${r() < 0.5 ? "255,250,240" : "0,0,0"},${0.02 + r() * 0.04})`;
      g.fillRect((i * S) / 3, (j * S) / 3, S / 3, S / 3);
    }
  g.fillStyle = "rgba(10,10,10,0.55)";
  for (let k = 0; k <= 3; k++) {
    g.fillRect((k * S) / 3 - 1, 0, 2, S);
    g.fillRect(0, (k * S) / 3 - 1, S, 2);
  }
  return texture(c, true);
}

/** Raked gravel for the courtyard: concentric ridges around the tree. */
export function gravel(radius: number) {
  const S = 2048;
  const px = S / (radius * 2);
  const [c, g] = canvas(S);
  const [b, bg] = canvas(S);
  g.fillStyle = "#b9b3a8";
  g.fillRect(0, 0, S, S);
  bg.fillStyle = "#808080";
  bg.fillRect(0, 0, S, S);
  noise(g, S, 77, [[6, 0.25], [32, 0.15]]);
  const cx = S / 2;
  for (let rr = 3.4; rr < radius; rr += 0.2) {
    const R = rr * px;
    g.lineWidth = 0.07 * px;
    g.strokeStyle = "rgba(255,255,250,0.13)";
    g.beginPath(); g.arc(cx - 1, cx - 1, R, 0, 7); g.stroke();
    g.strokeStyle = "rgba(60,55,48,0.13)";
    g.beginPath(); g.arc(cx + 1, cx + 1, R + 0.07 * px, 0, 7); g.stroke();
    bg.lineWidth = 0.1 * px;
    bg.strokeStyle = "rgba(255,255,255,0.55)";
    bg.beginPath(); bg.arc(cx, cx, R, 0, 7); bg.stroke();
  }
  const r = rng(78);
  for (let i = 0; i < 160000; i++) {
    const x = r() * S, y = r() * S, v = 120 + r() * 135, s = 1 + r() * 2;
    g.fillStyle = `rgba(${v},${v - 4},${v - 10},0.55)`;
    g.fillRect(x, y, s, s);
    const bv = r() * 255;
    bg.fillStyle = `rgba(${bv},${bv},${bv},0.5)`;
    bg.fillRect(x, y, s, s);
  }
  const map = texture(c, true);
  const bump = texture(b, false);
  map.wrapS = map.wrapT = bump.wrapS = bump.wrapT = THREE.ClampToEdgeWrapping;
  return { map, bump };
}

/** A palmate maple leaf, white on transparent, for use as an alpha map. */
export function leaf() {
  const S = 128;
  const [c, g] = canvas(S);
  g.translate(S / 2, S * 0.62);
  g.fillStyle = "#fff";
  g.beginPath();
  const lobes = 5;
  for (let i = 0; i <= 200; i++) {
    const a = -Math.PI / 2 + ((i / 200) * 2 - 1) * Math.PI * 0.9;
    const k = Math.abs(Math.cos(((a + Math.PI / 2) * lobes) / 2));
    const rr = S * (0.16 + 0.32 * Math.pow(k, 2.2));
    const x = Math.cos(a) * rr, y = Math.sin(a) * rr;
    if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
  }
  g.closePath();
  g.fill();
  g.fillRect(-2, 0, 4, S * 0.36);
  return texture(c, false);
}

/** Soft tileable noise used to ripple reflections on the lake. */
export function ripples() {
  const S = 512;
  const [c, g] = canvas(S);
  g.fillStyle = "#808080";
  g.fillRect(0, 0, S, S);
  noise(g, S, 91, [[8, 0.6], [32, 0.5], [128, 0.4]], "source-over");
  return texture(c, false);
}

/** Scale a geometry's UVs, so one texture tile covers `size` metres. */
export function scaleUV(geo: THREE.BufferGeometry, sx: number, sy: number) {
  const uv = geo.getAttribute("uv") as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * sx, uv.getY(i) * sy);
  uv.needsUpdate = true;
  return geo;
}

/** UVs from world position for box-like geometry, tile = `size` metres. */
export function boxUV(geo: THREE.BufferGeometry, size = 3.6, offset = new THREE.Vector3()) {
  const pos = geo.getAttribute("position") as THREE.BufferAttribute;
  const nor = geo.getAttribute("normal") as THREE.BufferAttribute;
  const uv = geo.getAttribute("uv") as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) + offset.x, y = pos.getY(i) + offset.y, z = pos.getZ(i) + offset.z;
    const nx = Math.abs(nor.getX(i)), ny = Math.abs(nor.getY(i)), nz = Math.abs(nor.getZ(i));
    if (ny >= nx && ny >= nz) uv.setXY(i, x / size, z / size);
    else if (nx >= nz) uv.setXY(i, z / size, y / size);
    else uv.setXY(i, x / size, y / size);
  }
  uv.needsUpdate = true;
  return geo;
}
