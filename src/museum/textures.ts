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

/** Vertical timber boards (cedar), 3.6 m tile: board width ~0.14 m. */
export function timber(seed = 5, base = [150, 104, 70]) {
  const S = 1024;
  const [c, g] = canvas(S);
  const [b, bg] = canvas(S);
  const r = rng(seed);
  const boards = 26;
  const w = S / boards;
  bg.fillStyle = "#808080";
  bg.fillRect(0, 0, S, S);
  for (let i = 0; i < boards; i++) {
    const k = 0.82 + r() * 0.3;
    g.fillStyle = `rgb(${base[0] * k},${base[1] * k},${base[2] * k})`;
    g.fillRect(i * w, 0, w, S);
    // grain: long wavy streaks
    for (let j = 0; j < 22; j++) {
      const x = i * w + r() * w;
      const a = 0.04 + r() * 0.08;
      g.strokeStyle = r() < 0.5 ? `rgba(60,36,20,${a})` : `rgba(255,220,180,${a * 0.6})`;
      g.lineWidth = 0.6 + r() * 1.6;
      g.beginPath();
      g.moveTo(x, 0);
      for (let y = 0; y <= S; y += 32) g.lineTo(x + Math.sin(y * 0.01 + j) * (1 + r() * 2), y);
      g.stroke();
    }
    g.fillStyle = "rgba(25,16,10,0.7)";
    g.fillRect(i * w, 0, 2, S);
    bg.fillStyle = "#101010";
    bg.fillRect(i * w, 0, 2.5, S);
  }
  noise(g, S, seed + 1, [[8, 0.12], [64, 0.08], [512, 0.08]], "soft-light");
  return { map: texture(c, true), bump: texture(b, false) };
}

/** Pale oak floor planks: 0.18 m wide, staggered joints; tile 3.6 m. */
export function oak() {
  const S = 1024;
  const [c, g] = canvas(S);
  const r = rng(61);
  const rows = 20;
  const h = S / rows;
  for (let i = 0; i < rows; i++) {
    let x = -r() * S * 0.5;
    while (x < S) {
      const len = S * (0.3 + r() * 0.35);
      const k = 0.86 + r() * 0.22;
      g.fillStyle = `rgb(${186 * k},${150 * k},${112 * k})`;
      g.fillRect(x, i * h, len, h);
      for (let j = 0; j < 10; j++) {
        g.strokeStyle = `rgba(90,60,35,${0.05 + r() * 0.08})`;
        g.lineWidth = 0.8;
        const y = i * h + r() * h;
        g.beginPath();
        g.moveTo(x, y);
        g.bezierCurveTo(x + len * 0.3, y + (r() - 0.5) * 6, x + len * 0.6, y + (r() - 0.5) * 6, x + len, y);
        g.stroke();
      }
      g.fillStyle = "rgba(40,28,18,0.55)";
      g.fillRect(x, i * h, 1.5, h);
      x += len;
    }
    g.fillStyle = "rgba(40,28,18,0.5)";
    g.fillRect(0, i * h, S, 1.5);
  }
  noise(g, S, 62, [[4, 0.1], [32, 0.06]], "soft-light");
  return texture(c, true);
}

/** Grass and earth seen from a distance; tile 8 m. */
export function turf() {
  const S = 1024;
  const [c, g] = canvas(S);
  g.fillStyle = "#4d5a2f";
  g.fillRect(0, 0, S, S);
  noise(g, S, 71, [[48, 0.22], [256, 0.2]], "overlay");
  const r = rng(72);
  for (let i = 0; i < 90000; i++) {
    const x = r() * S, y = r() * S;
    const t = r();
    g.fillStyle = t < 0.6 ? `rgba(${70 + r() * 40},${90 + r() * 40},${40 + r() * 20},0.5)` : t < 0.85 ? `rgba(${120 + r() * 40},${110 + r() * 30},${60},0.4)` : "rgba(40,34,24,0.4)";
    g.fillRect(x, y, 1 + r() * 2, 2 + r() * 3);
  }
  return texture(c, true);
}

/** Large sandstone pavers for the forecourt and path; tile 3.6 m (0.9 m stones). */
export function pavers() {
  const S = 1024;
  const [c, g] = canvas(S);
  const [b, bg] = canvas(S);
  const r = rng(81);
  const n = 4;
  const w = S / n;
  bg.fillStyle = "#909090";
  bg.fillRect(0, 0, S, S);
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n * 2; j++) {
      const k = 0.88 + r() * 0.2;
      g.fillStyle = `rgb(${172 * k},${162 * k},${146 * k})`;
      const off = (i % 2) * w * 0.5;
      g.fillRect(j * w * 0.5 + off - S * (j * w * 0.5 + off >= S ? 1 : 0), i * w, w * 0.5, w);
    }
  noise(g, S, 82, [[8, 0.2], [32, 0.15], [256, 0.14], [1024, 0.1]], "soft-light");
  g.fillStyle = "rgba(50,45,40,0.7)";
  bg.fillStyle = "#000";
  for (let i = 0; i <= n; i++) {
    g.fillRect(0, i * w - 2, S, 4);
    bg.fillRect(0, i * w - 2, S, 4);
    for (let j = 0; j <= n * 2; j++) {
      const x = j * w * 0.5 + (i % 2) * w * 0.5;
      g.fillRect((x % S) - 2, i * w, 4, w);
      bg.fillRect((x % S) - 2, i * w, 4, w);
    }
  }
  return { map: texture(c, true), bump: texture(b, false) };
}

/** Warm off-white plaster for gallery walls; tile 3.6 m. */
export function plaster() {
  const S = 512;
  const [c, g] = canvas(S);
  g.fillStyle = "#e4ddd1";
  g.fillRect(0, 0, S, S);
  noise(g, S, 91, [[4, 0.08], [16, 0.06], [128, 0.05], [512, 0.05]], "soft-light");
  return texture(c, true);
}
