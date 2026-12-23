function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hexToHsl(hex: string) {
  const clean = hex.startsWith('#') ? hex.slice(1) : hex;
  const num = parseInt(clean, 16);
  const r = ((num >> 16) & 255) / 255;
  const g = ((num >> 8) & 255) / 255;
  const b = (num & 255) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) * 0.5;
  const d = max - min;

  if (d !== 0) {
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h /= 6;
  }

  return { h: h * 360, s, l };
}

function shadeHsl(hsl: { h: number; s: number; l: number }, deltaL: number) {
  const l = Math.max(0, Math.min(1, hsl.l + deltaL));
  return `hsl(${Math.round(hsl.h)},${Math.round(hsl.s * 100)}%,${(l * 100).toFixed(1)}%)`;
}

function drawFacet(
  ctx: CanvasRenderingContext2D,
  p0: { x: number; y: number },
  p1: { x: number; y: number },
  p2: { x: number; y: number },
  fill: string,
) {
  ctx.beginPath();
  ctx.moveTo(p0.x, p0.y);
  ctx.lineTo(p1.x, p1.y);
  ctx.lineTo(p2.x, p2.y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = fill;
  ctx.lineWidth = 0.7;
  ctx.lineJoin = 'round';
  ctx.stroke();
}

function drawMountainLayer(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  horizonY: number,
  baseHex: string,
  maxPeakFrac: number,
  segments: number,
  phase: number,
  rand: () => number,
) {
  const hsl = hexToHsl(baseHex);
  const segW = W / segments;
  const maxPeak = Math.max(4, maxPeakFrac * H);
  const ridge: Array<{ x: number; y: number }> = [];
  const rawHeights: number[] = [];
  let maxRaw = 0;

  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    const wave =
      0.5 +
      0.3 * Math.sin(u * Math.PI * 3.2 + phase) +
      0.2 * Math.cos(u * Math.PI * 6.7 + phase * 1.7);
    const edgeTaper = i === 0 || i === segments ? 0.45 : 1;
    const hVal = (0.22 + 0.58 * wave + 0.35 * rand()) * edgeTaper;
    rawHeights.push(hVal);
    if (hVal > maxRaw) maxRaw = hVal;
  }

  const scale = maxRaw > 0 ? maxPeak / maxRaw : 1;
  for (let i = 0; i <= segments; i++) {
    let rx = i * segW;
    if (i > 0 && i < segments) rx += (rand() - 0.5) * segW * 0.28;
    ridge.push({ x: rx, y: horizonY - rawHeights[i]! * scale });
  }

  const mid: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < segments; i++) {
    const left = ridge[i]!;
    const right = ridge[i + 1]!;
    const mx = (left.x + right.x) * 0.5 + (rand() - 0.5) * (right.x - left.x) * 0.25;
    const lowestTop = Math.max(left.y, right.y);
    const my = Math.min(horizonY, lowestTop + (horizonY - lowestTop) * (0.35 + rand() * 0.35));
    mid.push({ x: mx, y: my });
  }

  const base: Array<{ x: number; y: number }> = [];
  for (let i = 0; i <= segments; i++) {
    let bx = i * segW;
    if (i > 0 && i < segments) bx += (rand() - 0.5) * segW * 0.26;
    base.push({ x: bx, y: horizonY });
  }

  const pickShade = (bias: number) => {
    const jitter = (rand() * 2 - 1) * 0.045 + bias;
    return shadeHsl(hsl, Math.max(-0.06, Math.min(0.06, jitter)));
  };

  drawFacet(ctx, ridge[0]!, mid[0]!, base[0]!, pickShade(-0.015));

  for (let i = 0; i < segments; i++) {
    const slopeBias = ridge[i]!.y > ridge[i + 1]!.y ? 0.018 : -0.018;
    drawFacet(ctx, ridge[i]!, ridge[i + 1]!, mid[i]!, pickShade(slopeBias));
    if (i < segments - 1) {
      drawFacet(ctx, ridge[i + 1]!, mid[i + 1]!, mid[i]!, pickShade(-0.01));
    }
  }

  drawFacet(ctx, ridge[segments]!, base[segments]!, mid[segments - 1]!, pickShade(0.015));

  for (let i = 0; i < segments; i++) {
    drawFacet(ctx, mid[i]!, base[i + 1]!, base[i]!, pickShade(-0.008));
    if (i < segments - 1) {
      drawFacet(ctx, mid[i]!, mid[i + 1]!, base[i + 1]!, pickShade(0.012));
    }
  }

  ctx.beginPath();
  ctx.moveTo(ridge[0]!.x, ridge[0]!.y);
  for (let i = 1; i <= segments; i++) ctx.lineTo(ridge[i]!.x, ridge[i]!.y);
  ctx.strokeStyle = 'rgba(150,190,230,.25)';
  ctx.lineWidth = 1;
  ctx.lineJoin = 'round';
  ctx.stroke();
}

export class MountainSceneRenderer {
  private offscreen: HTMLCanvasElement | null = null;
  private offW = 0;
  private offH = 0;

  resize(W: number, H: number, horizonY: number) {
    if (!(W > 0 && H > 0)) {
      this.offscreen = null;
      this.offW = 0;
      this.offH = 0;
      return;
    }

    const cw = Math.max(1, Math.round(W));
    const ch = Math.max(1, Math.round(H));
    const hy = Math.max(0, Math.min(ch, Number.isFinite(horizonY) ? horizonY : ch * 0.65));

    const canvas = document.createElement('canvas');
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) {
      this.offscreen = null;
      return;
    }

    const mtnCanvas = document.createElement('canvas');
    mtnCanvas.width = cw;
    mtnCanvas.height = ch;
    const mctx = mtnCanvas.getContext('2d', { alpha: true });
    const rand = mulberry32(7);

    if (mctx && hy > 0) {
      mctx.save();
      mctx.beginPath();
      mctx.rect(0, 0, cw, hy);
      mctx.clip();
      drawMountainLayer(mctx, cw, ch, hy, '#1a3350', 0.16, 16, 0.4, rand);
      drawMountainLayer(mctx, cw, ch, hy, '#13253b', 0.11, 14, 2.1, rand);
      mctx.restore();
      ctx.drawImage(mtnCanvas, 0, 0);
    }

    if (hy < ch) {
      const waterH = ch - hy;
      const grad = ctx.createLinearGradient(0, hy, 0, ch);
      grad.addColorStop(0, 'rgba(20,60,70,.55)');
      grad.addColorStop(1, 'rgba(4,10,24,.9)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, hy, cw, waterH);

      if (mctx && hy > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, hy, cw, waterH);
        ctx.clip();
        ctx.globalAlpha = 0.22;
        ctx.translate(0, hy);
        ctx.scale(1, -0.6);
        ctx.drawImage(mtnCanvas, 0, -hy);
        ctx.restore();
      }

      ctx.save();
      ctx.beginPath();
      ctx.rect(0, hy, cw, waterH);
      ctx.clip();
      for (let s = 0; s < 12; s++) {
        const sy = hy + (0.04 + 0.88 * Math.pow(rand(), 1.35)) * waterH;
        const sw = cw * (0.06 + rand() * 0.22);
        const sx = rand() * (cw - sw * 0.5) - sw * 0.25;
        const sa = (0.025 + rand() * 0.055).toFixed(3);
        const sh = 0.8 + rand() * 1.2;
        ctx.fillStyle = `rgba(170,210,245,${sa})`;
        ctx.fillRect(sx, sy, sw, sh);
      }
      ctx.restore();
    }

    this.offscreen = canvas;
    this.offW = W;
    this.offH = H;
  }

  draw(ctx: CanvasRenderingContext2D) {
    if (!this.offscreen || this.offW <= 0 || this.offH <= 0) return;
    ctx.drawImage(this.offscreen, 0, 0, this.offW, this.offH);
  }
}

const BAUBLE_PALETTE = [
  { base: '#d8323f', mid: '#b8222e', rim: '#5a0f18' },
  { base: '#e8b84a', mid: '#c49228', rim: '#66480c' },
  { base: '#2f9e6a', mid: '#217a50', rim: '#0d3b25' },
  { base: '#c9d6e6', mid: '#8ea2ba', rim: '#3e4f66' },
] as const;

export type OrnKind = 'bell' | 'bauble' | 'flake';

export function drawOrnamentSprite(
  ctx: CanvasRenderingContext2D,
  kind: OrnKind,
  x: number,
  y: number,
  size: number,
) {
  const r = size * 0.5;
  if (kind === 'bell') {
    ctx.save();
    ctx.translate(x, y - r * 0.72);
    ctx.strokeStyle = '#e8c26a';
    ctx.lineWidth = Math.max(0.8, size * 0.06);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.arc(0, -r * 0.1, r * 0.12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-r * 0.45, r * 0.05, -r * 0.46, r * 0.68, -r * 0.76, r * 1.26);
    ctx.quadraticCurveTo(0, r * 1.4, r * 0.76, r * 1.26);
    ctx.bezierCurveTo(r * 0.46, r * 0.68, r * 0.45, r * 0.05, 0, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-r * 0.22, r * 0.22, -r * 0.24, r * 0.78, -r * 0.34, r * 1.31);
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(r * 0.22, r * 0.22, r * 0.24, r * 0.78, r * 0.34, r * 1.31);
    ctx.moveTo(-r * 0.55, r * 0.92);
    ctx.quadraticCurveTo(0, r * 1.04, r * 0.55, r * 0.92);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, r * 1.44, r * 0.15, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (kind === 'bauble') {
    const idx = ((Math.floor(x * 7 + y * 3) % 4) + 4) % 4;
    const col = BAUBLE_PALETTE[idx]!;
    ctx.save();
    const grad = ctx.createRadialGradient(x - r * 0.32, y - r * 0.32, r * 0.05, x, y, r);
    grad.addColorStop(0, 'rgba(255,255,255,0.95)');
    grad.addColorStop(0.26, col.base);
    grad.addColorStop(0.75, col.mid);
    grad.addColorStop(1, col.rim);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
    const capW = r * 0.44;
    const capH = r * 0.24;
    ctx.fillStyle = '#e8c26a';
    ctx.fillRect(x - capW * 0.5, y - r - capH * 0.65, capW, capH);
    ctx.strokeStyle = '#e8c26a';
    ctx.lineWidth = Math.max(0.8, size * 0.05);
    ctx.beginPath();
    ctx.arc(x, y - r - capH * 0.95, r * 0.14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    return;
  }

  ctx.save();
  ctx.translate(x, y);
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 1.05);
  glow.addColorStop(0, 'rgba(190,220,255,.18)');
  glow.addColorStop(1, 'rgba(190,220,255,0)');
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.05, 0, Math.PI * 2);
  ctx.fillStyle = glow;
  ctx.fill();
  ctx.strokeStyle = 'rgba(235,245,255,.9)';
  ctx.lineWidth = Math.max(0.8, size * 0.05);
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let arm = 0; arm < 6; arm++) {
    ctx.moveTo(0, 0);
    ctx.lineTo(r, 0);
    ctx.moveTo(r * 0.55, 0);
    ctx.lineTo(r * 0.8, -r * 0.24);
    ctx.moveTo(r * 0.55, 0);
    ctx.lineTo(r * 0.8, r * 0.24);
    ctx.rotate(Math.PI / 3);
  }
  ctx.stroke();
  ctx.restore();
}
