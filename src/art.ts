import * as THREE from "three";
import type { Motif } from "./curation";

const W = 1000;
const H = 1333; // 3:4 portrait

function hexToRgb(hex: string) {
  const h = hex.replace("#", "");
  return {
    r: parseInt(h.slice(0, 2), 16),
    g: parseInt(h.slice(2, 4), 16),
    b: parseInt(h.slice(4, 6), 16),
  };
}
function rgba(hex: string, a: number) {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}

function drawMotif(ctx: CanvasRenderingContext2D, motif: Motif, accent: string) {
  const cx = W / 2;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = accent;
  ctx.fillStyle = accent;

  switch (motif) {
    case "chart": {
      const pts = [0.12, 0.38, 0.28, 0.55, 0.47, 0.68, 0.62, 0.82];
      ctx.globalAlpha = 0.85;
      ctx.lineWidth = 7;
      ctx.beginPath();
      pts.forEach((v, i) => {
        const x = 180 + (i / (pts.length - 1)) * (W - 360);
        const y = H * (0.72 - v * 0.5);
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      });
      ctx.stroke();
      ctx.globalAlpha = 0.14;
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        const y = H * 0.3 + i * H * 0.12;
        ctx.beginPath();
        ctx.moveTo(160, y);
        ctx.lineTo(W - 160, y);
        ctx.stroke();
      }
      break;
    }
    case "profile": {
      ctx.lineWidth = 3;
      for (let i = 6; i >= 1; i--) {
        ctx.globalAlpha = 0.1 + (6 - i) * 0.06;
        ctx.beginPath();
        ctx.arc(cx, H * 0.46, i * 70, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.arc(cx, H * 0.46, 18, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "arch": {
      const top = H * 0.2;
      const bot = H * 0.78;
      const w = 150;
      ctx.lineWidth = 6;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.moveTo(cx - w, bot);
      ctx.lineTo(cx - w, top + w);
      ctx.quadraticCurveTo(cx, top - w * 0.4, cx + w, top + w);
      ctx.lineTo(cx + w, bot);
      ctx.stroke();
      ctx.globalAlpha = 0.9;
      const g = ctx.createRadialGradient(cx, bot - 70, 2, cx, bot - 70, 60);
      g.addColorStop(0, rgba(accent, 0.95));
      g.addColorStop(1, rgba(accent, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, bot - 70, 60, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = accent;
      break;
    }
    case "graph": {
      const nodes = [
        [cx, H * 0.3],
        [cx - 180, H * 0.5],
        [cx + 170, H * 0.46],
        [cx - 90, H * 0.68],
        [cx + 110, H * 0.7],
      ];
      ctx.globalAlpha = 0.3;
      ctx.lineWidth = 2.5;
      const edges = [
        [0, 1],
        [0, 2],
        [1, 3],
        [2, 4],
        [3, 4],
        [1, 2],
      ];
      edges.forEach(([a, b]) => {
        ctx.beginPath();
        ctx.moveTo(nodes[a][0], nodes[a][1]);
        ctx.lineTo(nodes[b][0], nodes[b][1]);
        ctx.stroke();
      });
      ctx.globalAlpha = 0.9;
      nodes.forEach(([x, y], i) => {
        ctx.beginPath();
        ctx.arc(x, y, i === 0 ? 20 : 13, 0, Math.PI * 2);
        ctx.fill();
      });
      break;
    }
    case "signal": {
      ctx.lineWidth = 4;
      for (let r = 0; r < 3; r++) {
        ctx.globalAlpha = 0.25 + r * 0.25;
        ctx.beginPath();
        for (let x = 0; x <= W - 320; x += 6) {
          const t = x / (W - 320);
          const amp = (40 + r * 26) * Math.exp(-Math.pow((t - 0.5) * 3, 2));
          const y = H * 0.47 + Math.sin(t * Math.PI * (6 + r * 2)) * amp;
          const px = 160 + x;
          x === 0 ? ctx.moveTo(px, y) : ctx.lineTo(px, y);
        }
        ctx.stroke();
      }
      break;
    }
    case "cards": {
      ctx.lineWidth = 4;
      ctx.globalAlpha = 0.8;
      const cols = 2;
      const rows = 3;
      const gap = 44;
      const cw = 200;
      const ch = 150;
      const totalW = cols * cw + (cols - 1) * gap;
      const totalH = rows * ch + (rows - 1) * gap;
      const ox = cx - totalW / 2;
      const oy = H * 0.46 - totalH / 2;
      for (let r = 0; r < rows; r++)
        for (let c = 0; c < cols; c++) {
          const x = ox + c * (cw + gap);
          const y = oy + r * (ch + gap);
          roundRect(ctx, x, y, cw, ch, 16);
          ctx.stroke();
        }
      break;
    }
    case "chain": {
      ctx.lineWidth = 5;
      ctx.globalAlpha = 0.85;
      for (let i = 0; i < 4; i++) {
        const y = H * 0.26 + i * 150;
        roundRect(ctx, cx - 70, y, 140, 110, 50);
        ctx.stroke();
      }
      break;
    }
    case "scatter": {
      ctx.globalAlpha = 0.55;
      for (let i = 0; i < 60; i++) {
        const x = 180 + Math.random() * (W - 360);
        const t = (x - 180) / (W - 360);
        const y = H * (0.72 - t * 0.34) + (Math.random() - 0.5) * 120;
        ctx.beginPath();
        ctx.arc(x, y, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 0.9;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(180, H * 0.72);
      ctx.lineTo(W - 180, H * 0.38);
      ctx.stroke();
      break;
    }
    case "bars": {
      ctx.globalAlpha = 0.85;
      const vals = [0.5, 0.78, 0.4, 0.92, 0.62];
      const bw = 90;
      const gap = 40;
      const totalW = vals.length * bw + (vals.length - 1) * gap;
      const ox = cx - totalW / 2;
      const base = H * 0.74;
      vals.forEach((v, i) => {
        const x = ox + i * (bw + gap);
        const h = v * H * 0.4;
        roundRect(ctx, x, base - h, bw, h, 10);
        ctx.fill();
      });
      break;
    }
    case "grid":
    default: {
      ctx.lineWidth = 6;
      ctx.globalAlpha = 0.5;
      const s = 360;
      const ox = cx - s / 2;
      const oy = H * 0.46 - s / 2;
      for (let i = 1; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(ox + (s / 3) * i, oy);
        ctx.lineTo(ox + (s / 3) * i, oy + s);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(ox, oy + (s / 3) * i);
        ctx.lineTo(ox + s, oy + (s / 3) * i);
        ctx.stroke();
      }
      ctx.globalAlpha = 0.85;
      ctx.lineWidth = 9;
      // an X
      ctx.beginPath();
      ctx.moveTo(ox + 24, oy + 24);
      ctx.lineTo(ox + s / 3 - 24, oy + s / 3 - 24);
      ctx.moveTo(ox + s / 3 - 24, oy + 24);
      ctx.lineTo(ox + 24, oy + s / 3 - 24);
      ctx.stroke();
      // an O
      ctx.beginPath();
      ctx.arc(ox + s - s / 6, oy + s - s / 6, s / 6 - 26, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
  }
  ctx.globalAlpha = 1;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function makeArtTexture(motif: Motif, accent: string): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  // cream field
  ctx.fillStyle = "#f4f1ea";
  ctx.fillRect(0, 0, W, H);

  // soft tonal wash of the accent at the lower third
  const wash = ctx.createLinearGradient(0, 0, 0, H);
  wash.addColorStop(0, rgba(accent, 0.0));
  wash.addColorStop(0.7, rgba(accent, 0.05));
  wash.addColorStop(1, rgba(accent, 0.12));
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, W, H);

  drawMotif(ctx, motif, accent);

  // vignette
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.25, W / 2, H / 2, H * 0.75);
  vg.addColorStop(0, "rgba(0,0,0,0)");
  vg.addColorStop(1, "rgba(60,54,44,0.1)");
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);

  // faint grain
  ctx.globalAlpha = 0.03;
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? "#000" : "#fff";
    ctx.fillRect(Math.random() * W, Math.random() * H, 1.4, 1.4);
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}
