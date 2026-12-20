// Seven paintings, one per project, drawn in code. Each takes its subject
// from the project it stands for.
import * as THREE from "three";
import { rng } from "./textures";

type Ctx = CanvasRenderingContext2D;
type R = () => number;

function surface(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!] as const;
}

function finish(c: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Linen weave and a little grain over the whole picture. */
function weave(g: Ctx, w: number, h: number, r: R, strength = 1) {
  g.save();
  for (let x = 0; x < w; x += 2) {
    g.fillStyle = `rgba(${r() < 0.5 ? "255,255,255" : "0,0,0"},${0.025 * strength})`;
    g.fillRect(x, 0, 1, h);
  }
  for (let y = 0; y < h; y += 2) {
    g.fillStyle = `rgba(${r() < 0.5 ? "255,255,255" : "0,0,0"},${0.025 * strength})`;
    g.fillRect(0, y, w, 1);
  }
  for (let i = 0; i < (w * h) / 40; i++) {
    g.fillStyle = `rgba(0,0,0,${0.03 * r() * strength})`;
    g.fillRect(r() * w, r() * h, 1.5, 1.5);
  }
  g.restore();
}

/** Laid paper with fibres, for works on paper. */
function paper(g: Ctx, w: number, h: number, r: R, tone = "#efe7d6") {
  g.fillStyle = tone;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 1800; i++) {
    g.strokeStyle = `rgba(120,100,70,${0.03 + r() * 0.05})`;
    g.lineWidth = 0.6;
    const x = r() * w, y = r() * h, a = r() * Math.PI;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + Math.cos(a) * 6, y + Math.sin(a) * 6, x + Math.cos(a + 0.4) * 12, y + Math.sin(a + 0.4) * 12);
    g.stroke();
  }
  const grad = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.2, w / 2, h / 2, Math.max(w, h) * 0.75);
  grad.addColorStop(0, "rgba(0,0,0,0)");
  grad.addColorStop(1, "rgba(120,90,50,0.12)");
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
}

/** A loaded brush: several bristle lines along one path, each a little off. */
function brush(g: Ctx, r: R, pts: [number, number][], width: number, colour: string, alpha: number) {
  const bristles = Math.max(3, Math.round(width / 1.6));
  for (let b = 0; b < bristles; b++) {
    const off = (b / (bristles - 1) - 0.5) * width;
    g.strokeStyle = colour;
    g.globalAlpha = alpha * (0.5 + r() * 0.5);
    g.lineWidth = 1 + r() * 1.4;
    g.beginPath();
    pts.forEach(([x, y], i) => {
      const jx = x + off * 0.9 + (r() - 0.5) * 0.8;
      const jy = y + (r() - 0.5) * 0.8;
      if (i === 0) g.moveTo(jx, jy);
      else g.lineTo(jx, jy);
    });
    g.stroke();
  }
  g.globalAlpha = 1;
}

/** 01 · Root Cause: many ink roots, all traced back to one red seal. */
function rootCause() {
  const W = 760, H = 1030;
  const [c, g] = surface(W, H);
  const r = rng(101);
  paper(g, W, H, r);
  // faint wash where the roots spread
  const wash = g.createRadialGradient(W / 2, H * 0.72, 20, W / 2, H * 0.72, W * 0.6);
  wash.addColorStop(0, "rgba(60,55,50,0.10)");
  wash.addColorStop(1, "rgba(60,55,50,0)");
  g.fillStyle = wash;
  g.fillRect(0, 0, W, H);

  const root = (x: number, y: number, a: number, len: number, wid: number, d: number) => {
    if (d > 8 || wid < 0.5) return;
    const pts: [number, number][] = [];
    let px = x, py = y, pa = a;
    const steps = 8;
    for (let i = 0; i <= steps; i++) {
      pts.push([px, py]);
      pa += (r() - 0.5) * 0.35;
      px += Math.cos(pa) * (len / steps);
      py += Math.sin(pa) * (len / steps);
    }
    g.lineCap = "round";
    brush(g, r, pts, wid, "#17130f", 0.75);
    const kids = d < 2 ? 3 : r() < 0.6 ? 2 : 3;
    for (let k = 0; k < kids; k++)
      root(px, py, pa + (r() - 0.5) * 1.3, len * (0.62 + r() * 0.22), wid * 0.62, d + 1);
  };
  const sx = W / 2, sy = H * 0.17;
  for (const a of [Math.PI * 0.5, Math.PI * 0.32, Math.PI * 0.68, Math.PI * 0.44, Math.PI * 0.58]) root(sx, sy, a, 190, 9, 0);

  // the cinnabar seal: where every root begins
  g.fillStyle = "#b4321f";
  g.beginPath();
  for (let i = 0; i <= 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    const rr = 26 + (r() - 0.5) * 3;
    g.lineTo(sx + Math.cos(a) * rr, sy + Math.sin(a) * rr);
  }
  g.fill();
  for (let i = 0; i < 260; i++) {
    g.fillStyle = "rgba(239,231,214,0.55)";
    g.fillRect(sx + (r() - 0.5) * 50, sy + (r() - 0.5) * 50, 1.5, 1.5);
  }
  // artist's square seal, bottom right
  g.strokeStyle = "#b4321f";
  g.lineWidth = 3;
  g.strokeRect(W - 92, H - 112, 34, 34);
  g.fillStyle = "#b4321f";
  g.fillRect(W - 84, H - 104, 8, 18);
  g.fillRect(W - 72, H - 98, 8, 12);
  return finish(c);
}

/** 04 · Signal: a field of noise; inside the lens it falls into order. */
function signal() {
  const W = 1200, H = 750;
  const [c, g] = surface(W, H);
  const r = rng(202);
  g.fillStyle = "#e9e2d3";
  g.fillRect(0, 0, W, H);
  const cx = W * 0.62, cy = H * 0.48, rad = H * 0.3;
  for (let i = 0; i < 4200; i++) {
    const x = r() * W, y = r() * H;
    const inLens = Math.hypot(x - cx, y - cy) < rad;
    const len = 16 + r() * 20;
    let a = r() * Math.PI;
    let col = `rgba(${70 + r() * 40},${84 + r() * 40},${100 + r() * 40},${0.35 + r() * 0.35})`;
    if (inLens) {
      a = Math.sin((x - cx) * 0.02) * 0.35 + Math.sin(y * 0.05) * 0.1;
      col = `rgba(${32 + r() * 20},${52 + r() * 25},${86 + r() * 25},${0.6 + r() * 0.3})`;
    }
    g.strokeStyle = col;
    g.lineCap = "round";
    g.lineWidth = 3 + r() * 3;
    g.beginPath();
    g.moveTo(x - Math.cos(a) * len / 2, y - Math.sin(a) * len / 2);
    g.lineTo(x + Math.cos(a) * len / 2, y + Math.sin(a) * len / 2);
    g.stroke();
  }
  // the early signal: a small warm cluster inside the lens
  for (let i = 0; i < 40; i++) {
    const a = r() * Math.PI * 2, d = Math.pow(r(), 1.6) * rad * 0.3;
    const x = cx + rad * 0.22 + Math.cos(a) * d, y = cy - rad * 0.12 + Math.sin(a) * d * 0.7;
    g.strokeStyle = `rgba(${210 + r() * 30},${100 + r() * 40},${40 + r() * 20},0.9)`;
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(x - 14, y + Math.sin(x * 0.02) * 3);
    g.lineTo(x + 14, y - Math.sin(x * 0.02) * 3);
    g.stroke();
  }
  // the lens, drawn twice in graphite
  for (const k of [0, 1.5]) {
    g.strokeStyle = `rgba(40,40,44,${k ? 0.3 : 0.7})`;
    g.lineWidth = k ? 1.5 : 3;
    g.beginPath();
    g.arc(cx + k, cy - k, rad + k * 2, 0, Math.PI * 2);
    g.stroke();
  }
  weave(g, W, H, r);
  return finish(c);
}

/** 05 · Page within a Page: nested squares, after Albers. */
function pageWithinPage() {
  const S = 900;
  const [c, g] = surface(S, S);
  const r = rng(303);
  const squares: [string, number, number][] = [
    ["#4a2f3d", 1, 0],
    ["#8f4f52", 0.78, 0.03],
    ["#cf8d63", 0.56, 0.06],
    ["#f0d6a4", 0.34, 0.09],
  ];
  for (const [col, size, drop] of squares) {
    const s = S * size;
    const x = (S - s) / 2, y = (S - s) / 2 + S * drop;
    g.fillStyle = col;
    g.fillRect(x, y, s, s);
    // brush work within each square
    for (let i = 0; i < 900; i++) {
      const bx = x + r() * s, by = y + r() * s;
      g.fillStyle = `rgba(${r() < 0.5 ? "255,255,255" : "0,0,0"},${0.02 + r() * 0.03})`;
      g.fillRect(bx, by, 10 + r() * 40, 2 + r() * 3);
    }
    // a soft, slightly uneven edge
    g.strokeStyle = col;
    g.globalAlpha = 0.5;
    g.lineWidth = 3;
    g.strokeRect(x + (r() - 0.5) * 2, y + (r() - 0.5) * 2, s, s);
    g.globalAlpha = 1;
  }
  weave(g, S, S, r, 1.3);
  return finish(c);
}

/** 06 · Still Life with Savings: vessels in the manner of Morandi, and three coins. */
function stillLife() {
  const W = 1100, H = 770;
  const [c, g] = surface(W, H);
  const r = rng(404);
  const table = H * 0.64;
  g.fillStyle = "#cdc3b1";
  g.fillRect(0, 0, W, table);
  g.fillStyle = "#b5a68e";
  g.fillRect(0, table, W, H - table);
  g.fillStyle = "rgba(255,255,255,0.08)";
  g.fillRect(0, table - 2, W, 3);

  const vessel = (x: number, w: number, hgt: number, neck: number, col: string, round: number) => {
    const base = table + 14;
    // cast shadow to the right
    g.fillStyle = "rgba(70,58,44,0.22)";
    g.beginPath();
    g.ellipse(x + w * 0.65, base, w * 0.75, 9, 0, 0, Math.PI * 2);
    g.fill();
    const path = new Path2D();
    path.moveTo(x - w / 2, base);
    path.lineTo(x - w / 2, base - hgt * (1 - round));
    path.quadraticCurveTo(x - w / 2, base - hgt, x - neck / 2, base - hgt);
    path.lineTo(x - neck / 2, base - hgt - (neck < w * 0.5 ? hgt * 0.32 : 0));
    path.lineTo(x + neck / 2, base - hgt - (neck < w * 0.5 ? hgt * 0.32 : 0));
    path.lineTo(x + neck / 2, base - hgt);
    path.quadraticCurveTo(x + w / 2, base - hgt, x + w / 2, base - hgt * (1 - round));
    path.lineTo(x + w / 2, base);
    path.closePath();
    const grad = g.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
    grad.addColorStop(0, col);
    grad.addColorStop(0.35, col);
    grad.addColorStop(1, "rgba(60,50,40,0.9)");
    g.fillStyle = col;
    g.fill(path);
    g.globalAlpha = 0.35;
    g.fillStyle = grad;
    g.fill(path);
    g.globalAlpha = 1;
    // dabs of paint over the shape
    g.save();
    g.clip(path);
    for (let i = 0; i < 260; i++) {
      g.fillStyle = `rgba(${r() < 0.5 ? "255,250,240" : "40,30,20"},${0.03 + r() * 0.04})`;
      g.fillRect(x - w / 2 + r() * w, base - hgt * 1.4 + r() * hgt * 1.4, 4 + r() * 14, 2 + r() * 3);
    }
    g.restore();
  };
  vessel(W * 0.24, 120, 330, 46, "#8f9a94", 0.2);
  vessel(W * 0.36, 190, 190, 150, "#d8ccb4", 0.35);
  vessel(W * 0.5, 96, 410, 40, "#a7877a", 0.12);
  vessel(W * 0.62, 210, 150, 210, "#6e7a86", 0.05);
  vessel(W * 0.75, 110, 120, 96, "#e6ddcd", 0.45);
  // three coins, stacked
  for (let i = 0; i < 3; i++) {
    const y = table + 40 - i * 9;
    g.fillStyle = "#8a6b3a";
    g.beginPath();
    g.ellipse(W * 0.86, y + 4, 30, 9, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#c69b52";
    g.beginPath();
    g.ellipse(W * 0.86, y, 30, 9, 0, 0, Math.PI * 2);
    g.fill();
  }
  weave(g, W, H, r, 1.2);
  return finish(c);
}

/** 07 · Five Cards: five hands, one study, rising in a cascade. */
function fiveCards() {
  const W = 800, H = 1000;
  const [c, g] = surface(W, H);
  const r = rng(505);
  g.fillStyle = "#d8d1c4";
  g.fillRect(0, 0, W, H);
  const cards: [string, number, number, number][] = [
    ["#4c5868", 0.3, 0.78, -0.12],
    ["#3e7c79", 0.44, 0.64, -0.05],
    ["#efe6d3", 0.56, 0.5, 0.03],
    ["#a84d3a", 0.5, 0.36, 0.1],
    ["#c99a3e", 0.62, 0.22, 0.04],
  ];
  cards.forEach(([col, fx, fy, rot], i) => {
    g.save();
    g.translate(W * fx, H * fy);
    g.rotate(rot);
    const cw = W * 0.5, ch = H * 0.22;
    g.shadowColor = "rgba(40,30,20,0.35)";
    g.shadowBlur = 18;
    g.shadowOffsetX = 6;
    g.shadowOffsetY = 8;
    g.fillStyle = col;
    g.fillRect(-cw / 2, -ch / 2, cw, ch);
    g.shadowColor = "transparent";
    // pencil notes on each card
    g.strokeStyle = col === "#efe6d3" ? "rgba(60,50,40,0.45)" : "rgba(255,248,235,0.35)";
    g.lineWidth = 1.2;
    for (let l = 0; l < 4; l++) {
      g.beginPath();
      const y = -ch / 2 + ch * (0.3 + l * 0.15);
      g.moveTo(-cw / 2 + 22, y);
      g.lineTo(-cw / 2 + 22 + cw * (0.35 + r() * 0.45), y + (r() - 0.5) * 2);
      g.stroke();
    }
    if (i === 2) {
      g.beginPath();
      g.arc(cw / 2 - 40, -ch / 2 + 36, 14, 0, Math.PI * 2);
      g.stroke();
      g.beginPath();
      g.moveTo(cw / 2 - 47, -ch / 2 + 36);
      g.lineTo(cw / 2 - 41, -ch / 2 + 42);
      g.lineTo(cw / 2 - 32, -ch / 2 + 29);
      g.stroke();
    }
    for (let k = 0; k < 300; k++) {
      g.fillStyle = `rgba(${r() < 0.5 ? "255,255,255" : "0,0,0"},${0.03})`;
      g.fillRect(-cw / 2 + r() * cw, -ch / 2 + r() * ch, 8 + r() * 20, 2);
    }
    g.restore();
  });
  weave(g, W, H, r, 1.2);
  return finish(c);
}

/** 02 · Two Hundred Days: a hand-ruled calendar of an application season.
 *  Each square is a day. Coloured days are applications, one colour per market
 *  (UK, Singapore, Japan, Taiwan); ringed days are interviews, joined in order
 *  by one vermilion thread. */
function twoHundredDays() {
  const W = 1400, H = 840;
  const [c, g] = surface(W, H);
  const r = rng(212);
  paper(g, W, H, r, "#ede5d3");
  const cols = 20, rows = 10;
  const mx = 92, my = 96;
  const cell = Math.min((W - mx * 2) / cols, (H - my * 2) / rows);
  const ox = (W - cell * cols) / 2, oy = (H - cell * rows) / 2 + 8;
  const markets = ["#2f4566", "#b4573f", "#6d805c", "#c8a14c"];
  const rings: [number, number][] = [];
  for (let d = 0; d < cols * rows; d++) {
    const cx = ox + (d % cols) * cell, cy = oy + Math.floor(d / cols) * cell;
    const pad = cell * 0.14;
    const x = cx + pad + (r() - 0.5) * 2, y = cy + pad + (r() - 0.5) * 2, s = cell - pad * 2;
    // applications thin out a little as the season goes on, never to nothing
    const applied = r() < 0.46 - (d / 200) * 0.16;
    if (applied) {
      const col = markets[Math.floor(Math.pow(r(), 1.3) * 4)];
      // gouache: a few overlapping, slightly shifted layers
      for (let k = 0; k < 4; k++) {
        g.globalAlpha = 0.28 + r() * 0.2;
        g.fillStyle = col;
        g.fillRect(x + (r() - 0.5) * 3, y + (r() - 0.5) * 3, s + (r() - 0.5) * 3, s + (r() - 0.5) * 3);
      }
      g.globalAlpha = 1;
      for (let k = 0; k < 14; k++) {
        g.fillStyle = `rgba(${r() < 0.5 ? "255,250,240" : "30,24,18"},${0.05 + r() * 0.05})`;
        g.fillRect(x + r() * s * 0.8, y + r() * s, 4 + r() * s * 0.4, 1.5 + r() * 2);
      }
      if (r() < 0.16) rings.push([x + s / 2, y + s / 2]);
    }
    // a hand-ruled graphite square for every day
    g.strokeStyle = `rgba(60,52,44,${0.28 + r() * 0.18})`;
    g.lineWidth = 1.1;
    g.strokeRect(x + (r() - 0.5) * 1.5, y + (r() - 0.5) * 1.5, s, s);
  }
  // the thread through every interview, in order
  g.strokeStyle = "rgba(196,58,38,0.85)";
  g.lineWidth = 2.2;
  g.lineJoin = "round";
  g.beginPath();
  rings.forEach(([x, y], i) => (i === 0 ? g.moveTo(x, y) : g.lineTo(x + (r() - 0.5) * 3, y + (r() - 0.5) * 3)));
  g.stroke();
  for (const [x, y] of rings) {
    g.strokeStyle = "rgba(40,34,30,0.8)";
    g.lineWidth = 2;
    g.beginPath();
    g.ellipse(x, y, cell * 0.5, cell * 0.47, r() * 0.4, 0.2, Math.PI * 2 + 0.05);
    g.stroke();
  }
  // a pencilled count in the margin
  g.fillStyle = "rgba(60,52,44,0.55)";
  g.font = "italic 22px Georgia, serif";
  g.fillText("200", W - mx - 34, H - 36);
  return finish(c);
}

/** 03 · Nocturne with Lit Windows: a winter street at night, people out walking,
 *  and the chapel door open at the end of it. */
function nocturne() {
  const W = 1400, H = 900;
  const [c, g] = surface(W, H);
  const r = rng(313);
  const street = H * 0.8;
  const sky = g.createLinearGradient(0, 0, 0, street);
  sky.addColorStop(0, "#0f1526");
  sky.addColorStop(0.7, "#232a46");
  sky.addColorStop(1, "#3a3550");
  g.fillStyle = sky;
  g.fillRect(0, 0, W, street);
  const ground = g.createLinearGradient(0, street, 0, H);
  ground.addColorStop(0, "#2b2731");
  ground.addColorStop(1, "#17151b");
  g.fillStyle = ground;
  g.fillRect(0, street, W, H - street);

  const glow = (x: number, y: number, rad: number, a: number) => {
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, `rgba(255,196,110,${a})`);
    gr.addColorStop(1, "rgba(255,196,110,0)");
    g.fillStyle = gr;
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  };
  const window_ = (x: number, y: number, w: number, h: number, lit: boolean) => {
    g.fillStyle = lit ? "#f0c070" : "#1c1d28";
    g.fillRect(x, y, w, h);
    if (lit) {
      g.fillStyle = "rgba(150,80,30,0.35)";
      g.fillRect(x + w / 2 - 1.5, y, 3, h);
      g.fillRect(x, y + h / 2 - 1.5, w, 3);
      glow(x + w / 2, y + h / 2, w * 1.6, 0.22);
    }
  };

  // the chapel, centred, with its door open
  const chX = W * 0.5, chW = 230, chH = 400;
  const house = (x: number, w: number, h: number, col: string, gable: boolean, cafe: boolean) => {
    g.fillStyle = col;
    g.fillRect(x, street - h, w, h);
    if (gable) {
      g.beginPath();
      g.moveTo(x - 6, street - h);
      g.lineTo(x + w / 2, street - h - w * 0.42);
      g.lineTo(x + w + 6, street - h);
      g.closePath();
      g.fill();
    } else {
      g.fillStyle = "rgba(0,0,0,0.25)";
      g.fillRect(x - 4, street - h - 8, w + 8, 10);
    }
    const ww = 22, wh = 32;
    for (let row = 0; row < Math.floor((h - 120) / 70); row++) {
      for (let k = 0; k < Math.max(1, Math.floor(w / 62)); k++) {
        const wx = x + 18 + k * ((w - 36 - ww) / Math.max(1, Math.floor(w / 62) - 1 || 1));
        window_(wx, street - h + 30 + row * 70, ww, wh, r() < 0.55);
      }
    }
    if (cafe) {
      // a lit shopfront and a striped awning
      window_(x + 12, street - 78, w - 24, 62, true);
      glow(x + w / 2, street - 40, w * 0.9, 0.25);
      for (let s = 0; s < 8; s++) {
        g.fillStyle = s % 2 ? "#e9dcc8" : "#8c3b3b";
        g.fillRect(x + 6 + s * ((w - 12) / 8), street - 100, (w - 12) / 8 + 0.5, 16);
      }
    }
  };
  const tones = ["#3a3342", "#433a3d", "#2f3946", "#3d4038", "#4a3c36", "#353048"];
  let x = 10;
  while (x < chX - chW / 2 - 70) {
    const w = 120 + r() * 90;
    house(x, Math.min(w, chX - chW / 2 - 20 - x), 220 + r() * 150, tones[Math.floor(r() * tones.length)], r() < 0.6, r() < 0.5);
    x += w + 6;
  }
  x = W - 10;
  while (x > chX + chW / 2 + 70) {
    const w = 120 + r() * 90;
    const left = Math.max(x - w, chX + chW / 2 + 20);
    house(left, x - left, 220 + r() * 150, tones[Math.floor(r() * tones.length)], r() < 0.6, r() < 0.5);
    x = left - 6;
  }
  // chapel: stone front, steep gable, a small bell-cote and a round window
  g.fillStyle = "#5a4e48";
  g.fillRect(chX - chW / 2, street - chH, chW, chH);
  g.beginPath();
  g.moveTo(chX - chW / 2 - 8, street - chH);
  g.lineTo(chX, street - chH - 150);
  g.lineTo(chX + chW / 2 + 8, street - chH);
  g.closePath();
  g.fill();
  g.fillRect(chX - 18, street - chH - 200, 36, 60);
  g.beginPath();
  g.moveTo(chX - 24, street - chH - 200);
  g.lineTo(chX, street - chH - 236);
  g.lineTo(chX + 24, street - chH - 200);
  g.fill();
  g.fillStyle = "#f3c77a";
  g.beginPath();
  g.arc(chX, street - chH + 40, 26, 0, Math.PI * 2);
  g.fill();
  glow(chX, street - chH + 40, 70, 0.3);
  // the open door, and the candles inside it
  g.fillStyle = "#ffd690";
  g.beginPath();
  g.moveTo(chX - 42, street);
  g.lineTo(chX - 42, street - 120);
  g.arc(chX, street - 120, 42, Math.PI, 0);
  g.lineTo(chX + 42, street);
  g.fill();
  glow(chX, street - 70, 230, 0.4);
  for (let i = 0; i < 9; i++) {
    const fx = chX - 26 + (i % 5) * 13 + (i > 4 ? 6 : 0), fy = street - 48 - (i > 4 ? 14 : 0);
    g.fillStyle = "#fffaf0";
    g.fillRect(fx - 2, fy, 4, 10);
    g.fillStyle = "#ff9b3a";
    g.beginPath();
    g.ellipse(fx, fy - 4, 2.4, 5, 0, 0, Math.PI * 2);
    g.fill();
  }
  // warm light spilling onto the street
  g.fillStyle = "rgba(255,190,110,0.16)";
  g.beginPath();
  g.moveTo(chX - 42, street);
  g.lineTo(chX + 42, street);
  g.lineTo(chX + 190, H);
  g.lineTo(chX - 190, H);
  g.fill();

  // people out walking, a few carrying lanterns
  for (let i = 0; i < 11; i++) {
    const px = 80 + r() * (W - 160), s = 0.8 + r() * 0.5, py = street + 10 + r() * 60 * s;
    if (Math.abs(px - chX) < 50) continue;
    g.fillStyle = "#15131a";
    g.beginPath();
    g.ellipse(px, py - 58 * s, 7 * s, 8 * s, 0, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.moveTo(px - 11 * s, py);
    g.quadraticCurveTo(px - 13 * s, py - 44 * s, px, py - 50 * s);
    g.quadraticCurveTo(px + 13 * s, py - 44 * s, px + 11 * s, py);
    g.fill();
    g.fillStyle = "rgba(255,190,110,0.35)";
    g.fillRect(px + (px < chX ? 6 : -9) * s, py - 46 * s, 3 * s, 36 * s);
    if (r() < 0.35) glow(px + 16 * s, py - 22 * s, 18, 0.6);
  }
  // falling snow
  for (let i = 0; i < 900; i++) {
    g.fillStyle = `rgba(240,240,250,${0.2 + r() * 0.5})`;
    const s = r() < 0.9 ? 1.4 : 2.6;
    g.fillRect(r() * W, r() * H, s, s);
  }
  // oil: dabs of paint over everything
  for (let i = 0; i < 5000; i++) {
    g.fillStyle = `rgba(${r() < 0.5 ? "255,240,220" : "0,0,10"},${0.02 + r() * 0.035})`;
    g.fillRect(r() * W, r() * H, 6 + r() * 18, 2 + r() * 3);
  }
  weave(g, W, H, r, 1.4);
  return finish(c);
}

export interface Painting {
  texture: THREE.Texture;
  /** size in metres */
  w: number;
  h: number;
  frame: "oak" | "black" | "none";
  mount: boolean;
}

export function paintings(): Painting[] {
  return [
    { texture: rootCause(), w: 1.3, h: 1.76, frame: "oak", mount: true },
    { texture: twoHundredDays(), w: 1.9, h: 1.14, frame: "black", mount: true },
    { texture: nocturne(), w: 2.2, h: 1.41, frame: "none", mount: false },
    { texture: signal(), w: 2.5, h: 1.56, frame: "none", mount: false },
    { texture: pageWithinPage(), w: 1.75, h: 1.75, frame: "black", mount: false },
    { texture: stillLife(), w: 2.1, h: 1.47, frame: "oak", mount: false },
    { texture: fiveCards(), w: 1.4, h: 1.75, frame: "black", mount: false },
  ];
}
