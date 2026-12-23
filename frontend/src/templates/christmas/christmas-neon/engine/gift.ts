interface GiftPalette {
  frontTop: string;
  frontBot: string;
  sideTop: string;
  sideBot: string;
  topNear: string;
  topFar: string;
  lidFrontTop: string;
  lidFrontBot: string;
  lidSide: string;
  ribbon: string;
  ribbonShade: string;
  ribbonHi: string;
  outline: string;
  glow: string;
  sparkle: string;
}

const MAIN_PALETTE: GiftPalette = {
  frontTop: '#ffb6e1',
  frontBot: '#ff8fd0',
  sideTop: '#e86eb7',
  sideBot: '#c74c96',
  topNear: '#ffd4ee',
  topFar: '#ffe8f6',
  lidFrontTop: '#ffc4e8',
  lidFrontBot: '#ffa0d7',
  lidSide: '#db5ca8',
  ribbon: '#fff4fa',
  ribbonShade: '#ffd2eb',
  ribbonHi: '#ffffff',
  outline: '#ffe3f5',
  glow: '255, 130, 210',
  sparkle: '#fff0fa',
};

const LEFT_PALETTE: GiftPalette = {
  frontTop: '#d7bdff',
  frontBot: '#b68cff',
  sideTop: '#9c6de8',
  sideBot: '#7c4ec9',
  topNear: '#e6d6ff',
  topFar: '#f3ebff',
  lidFrontTop: '#e0ccff',
  lidFrontBot: '#c9a6ff',
  lidSide: '#8e5fd9',
  ribbon: '#ffffff',
  ribbonShade: '#e8dcff',
  ribbonHi: '#ffffff',
  outline: '#f2e6ff',
  glow: '201, 166, 255',
  sparkle: '#f7f0ff',
};

const RIGHT_PALETTE: GiftPalette = {
  frontTop: '#fff4fa',
  frontBot: '#ffd6ec',
  sideTop: '#efb3d4',
  sideBot: '#d98eb8',
  topNear: '#ffffff',
  topFar: '#fff7fc',
  lidFrontTop: '#ffffff',
  lidFrontBot: '#ffe2f2',
  lidSide: '#e59fc6',
  ribbon: '#ff9ed6',
  ribbonShade: '#e872b8',
  ribbonHi: '#ffd9ef',
  outline: '#ffe3f5',
  glow: '255, 165, 220',
  sparkle: '#ffe8f6',
};

const ICE_MAIN_PALETTE: GiftPalette = {
  frontTop: '#c5d0f0',
  frontBot: '#a5b6e9',
  sideTop: '#8699d0',
  sideBot: '#6577ae',
  topNear: '#dde3f6',
  topFar: '#edf0fa',
  lidFrontTop: '#d0d9f3',
  lidFrontBot: '#b3c1ec',
  lidSide: '#7588c2',
  ribbon: '#f6f8fd',
  ribbonShade: '#dbe2f6',
  ribbonHi: '#ffffff',
  outline: '#e9edf9',
  glow: '130, 180, 255',
  sparkle: '#f3f5fc',
};

const ICE_LEFT_PALETTE: GiftPalette = {
  frontTop: '#caddf2',
  frontBot: '#a3c3e8',
  sideTop: '#86a8cf',
  sideBot: '#6789b0',
  topNear: '#deeaf7',
  topFar: '#eff5fb',
  lidFrontTop: '#d6e4f5',
  lidFrontBot: '#b8d1ed',
  lidSide: '#779ac1',
  ribbon: '#ffffff',
  ribbonShade: '#e3edf8',
  ribbonHi: '#ffffff',
  outline: '#ebf2fa',
  glow: '160, 190, 255',
  sparkle: '#f3f7fc',
};

const ICE_RIGHT_PALETTE: GiftPalette = {
  frontTop: '#f6f8fd',
  frontBot: '#dee4f7',
  sideTop: '#bfc8e3',
  sideBot: '#9da8ca',
  topNear: '#ffffff',
  topFar: '#f9fafd',
  lidFrontTop: '#ffffff',
  lidFrontBot: '#e8ecf9',
  lidSide: '#adb8d7',
  ribbon: '#b1c0ec',
  ribbonShade: '#8a9bd0',
  ribbonHi: '#e1e6f7',
  outline: '#e9edf9',
  glow: '170, 205, 255',
  sparkle: '#edf0fa',
};

function clamp01(v: number) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function easeOutBack(u: number) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const x = u - 1;
  return 1 + c3 * x * x * x + c1 * x * x;
}

function drawSparkle(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  r: number,
  color: string,
  alpha: number,
) {
  if (alpha <= 0.02 || r <= 0.3) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(sx, sy - r);
  ctx.quadraticCurveTo(sx, sy, sx + r, sy);
  ctx.quadraticCurveTo(sx, sy, sx, sy + r);
  ctx.quadraticCurveTo(sx, sy, sx - r, sy);
  ctx.quadraticCurveTo(sx, sy, sx, sy - r);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawSingleGift(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  size: number,
  t: number,
  k: number,
  pal: GiftPalette,
  showSparkles: boolean,
) {
  if (k <= 0) return;
  const p = clamp01(k);
  const alpha = clamp01(p * 2.3);
  const scaleT = clamp01(p / 0.78);
  const scale = Math.max(0.01, easeOutBack(scaleT));

  const lidT = clamp01((p - 0.14) / 0.86);
  let lidDrop = -size * 0.42 * Math.pow(1 - lidT, 2.4);
  if (lidT > 0.72 && lidT < 1) {
    lidDrop -= size * 0.045 * Math.sin(((lidT - 0.72) / 0.28) * Math.PI);
  }

  const w = size;
  const h = size * 0.78;
  const dx = size * 0.32;
  const dy = -size * 0.22;

  ctx.save();
  ctx.translate(cx, baseY);
  ctx.scale(scale, scale);

  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = alpha;
  const gx = 0;
  const gy = -h * 0.56;
  const gr = size * 1.18;
  const glowGrad = ctx.createRadialGradient(gx, gy, size * 0.08, gx, gy, gr);
  glowGrad.addColorStop(0, `rgba(${pal.glow}, 0.42)`);
  glowGrad.addColorStop(0.5, `rgba(${pal.glow}, 0.16)`);
  glowGrad.addColorStop(1, `rgba(${pal.glow}, 0)`);
  ctx.fillStyle = glowGrad;
  ctx.beginPath();
  ctx.arc(gx, gy, gr, 0, Math.PI * 2);
  ctx.fill();

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = alpha;

  const fx = -(w + dx) * 0.5;
  const topY = -h;
  const botY = 0;

  const frontGrad = ctx.createLinearGradient(fx, topY, fx, botY);
  frontGrad.addColorStop(0, pal.frontTop);
  frontGrad.addColorStop(1, pal.frontBot);
  ctx.fillStyle = frontGrad;
  ctx.fillRect(fx, topY, w, h);

  const sideGrad = ctx.createLinearGradient(fx + w, topY, fx + w + dx, botY + dy);
  sideGrad.addColorStop(0, pal.sideTop);
  sideGrad.addColorStop(1, pal.sideBot);
  ctx.fillStyle = sideGrad;
  ctx.beginPath();
  ctx.moveTo(fx + w, topY);
  ctx.lineTo(fx + w + dx, topY + dy);
  ctx.lineTo(fx + w + dx, botY + dy);
  ctx.lineTo(fx + w, botY);
  ctx.closePath();
  ctx.fill();

  const rw = w * 0.18;
  const rfx = fx + (w - rw) * 0.5;
  ctx.fillStyle = pal.ribbon;
  ctx.fillRect(rfx, topY, rw, h);
  ctx.fillStyle = pal.ribbonHi;
  ctx.fillRect(rfx + rw * 0.2, topY, rw * 0.22, h);

  const rs0 = 0.41;
  const rs1 = 0.59;
  ctx.fillStyle = pal.ribbonShade;
  ctx.beginPath();
  ctx.moveTo(fx + w + dx * rs0, topY + dy * rs0);
  ctx.lineTo(fx + w + dx * rs1, topY + dy * rs1);
  ctx.lineTo(fx + w + dx * rs1, botY + dy * rs1);
  ctx.lineTo(fx + w + dx * rs0, botY + dy * rs0);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(70, 10, 48, 0.22)';
  ctx.fillRect(fx, topY, w, h * 0.08);
  ctx.beginPath();
  ctx.moveTo(fx + w, topY);
  ctx.lineTo(fx + w + dx, topY + dy);
  ctx.lineTo(fx + w + dx, topY + dy + h * 0.08);
  ctx.lineTo(fx + w, topY + h * 0.08);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = pal.outline;
  ctx.lineWidth = Math.max(0.9, size * 0.022);
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(fx, topY);
  ctx.lineTo(fx, botY);
  ctx.lineTo(fx + w, botY);
  ctx.lineTo(fx + w + dx, botY + dy);
  ctx.lineTo(fx + w + dx, topY + dy);
  ctx.moveTo(fx + w, topY);
  ctx.lineTo(fx + w, botY);
  ctx.stroke();

  const ov = size * 0.055;
  const lw = w + ov * 2;
  const lidH = h * 0.26;
  const ldx = dx * 1.09;
  const ldy = dy * 1.09;
  const lx = fx - ov - dx * 0.045;
  const lidBotY = topY + lidH * 0.42 - dy * 0.045 + lidDrop;
  const lidTopY = lidBotY - lidH;

  const lidFrontGrad = ctx.createLinearGradient(lx, lidTopY, lx, lidBotY);
  lidFrontGrad.addColorStop(0, pal.lidFrontTop);
  lidFrontGrad.addColorStop(1, pal.lidFrontBot);
  ctx.fillStyle = lidFrontGrad;
  ctx.fillRect(lx, lidTopY, lw, lidBotY - lidTopY);

  ctx.fillStyle = pal.lidSide;
  ctx.beginPath();
  ctx.moveTo(lx + lw, lidTopY);
  ctx.lineTo(lx + lw + ldx, lidTopY + ldy);
  ctx.lineTo(lx + lw + ldx, lidBotY + ldy);
  ctx.lineTo(lx + lw, lidBotY);
  ctx.closePath();
  ctx.fill();

  const topGrad = ctx.createLinearGradient(lx, lidTopY, lx + ldx, lidTopY + ldy);
  topGrad.addColorStop(0, pal.topNear);
  topGrad.addColorStop(1, pal.topFar);
  ctx.fillStyle = topGrad;
  ctx.beginPath();
  ctx.moveTo(lx, lidTopY);
  ctx.lineTo(lx + lw, lidTopY);
  ctx.lineTo(lx + lw + ldx, lidTopY + ldy);
  ctx.lineTo(lx + ldx, lidTopY + ldy);
  ctx.closePath();
  ctx.fill();

  const lrfx = lx + (lw - rw) * 0.5;
  ctx.fillStyle = pal.ribbon;
  ctx.fillRect(lrfx, lidTopY, rw, lidBotY - lidTopY);
  ctx.fillStyle = pal.ribbonHi;
  ctx.fillRect(lrfx + rw * 0.2, lidTopY, rw * 0.22, lidBotY - lidTopY);

  ctx.fillStyle = pal.ribbonShade;
  ctx.beginPath();
  ctx.moveTo(lx + lw + ldx * rs0, lidTopY + ldy * rs0);
  ctx.lineTo(lx + lw + ldx * rs1, lidTopY + ldy * rs1);
  ctx.lineTo(lx + lw + ldx * rs1, lidBotY + ldy * rs1);
  ctx.lineTo(lx + lw + ldx * rs0, lidBotY + ldy * rs0);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = pal.ribbon;
  ctx.beginPath();
  ctx.moveTo(lrfx, lidTopY);
  ctx.lineTo(lrfx + rw, lidTopY);
  ctx.lineTo(lrfx + rw + ldx, lidTopY + ldy);
  ctx.lineTo(lrfx + ldx, lidTopY + ldy);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(lx + ldx * rs0, lidTopY + ldy * rs0);
  ctx.lineTo(lx + lw + ldx * rs0, lidTopY + ldy * rs0);
  ctx.lineTo(lx + lw + ldx * rs1, lidTopY + ldy * rs1);
  ctx.lineTo(lx + ldx * rs1, lidTopY + ldy * rs1);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = pal.ribbonHi;
  ctx.beginPath();
  ctx.moveTo(lrfx + rw * 0.25, lidTopY);
  ctx.lineTo(lrfx + rw * 0.45, lidTopY);
  ctx.lineTo(lrfx + rw * 0.45 + ldx, lidTopY + ldy);
  ctx.lineTo(lrfx + rw * 0.25 + ldx, lidTopY + ldy);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = pal.outline;
  ctx.beginPath();
  ctx.moveTo(lx, lidTopY);
  ctx.lineTo(lx + lw, lidTopY);
  ctx.lineTo(lx + lw + ldx, lidTopY + ldy);
  ctx.lineTo(lx + ldx, lidTopY + ldy);
  ctx.closePath();
  ctx.moveTo(lx, lidTopY);
  ctx.lineTo(lx, lidBotY);
  ctx.lineTo(lx + lw, lidBotY);
  ctx.lineTo(lx + lw + ldx, lidBotY + ldy);
  ctx.lineTo(lx + lw + ldx, lidTopY + ldy);
  ctx.moveTo(lx + lw, lidTopY);
  ctx.lineTo(lx + lw, lidBotY);
  ctx.stroke();

  const bowX = lx + lw * 0.5 + ldx * 0.5;
  const bowY = lidTopY + ldy * 0.5;
  const bw = size * 0.25;
  const bh = size * 0.16;

  ctx.fillStyle = pal.ribbonShade;
  ctx.strokeStyle = pal.outline;
  ctx.lineWidth = Math.max(0.8, size * 0.018);

  ctx.beginPath();
  ctx.moveTo(bowX - size * 0.02, bowY + size * 0.01);
  ctx.quadraticCurveTo(bowX - bw * 0.7, bowY + bh * 0.55, bowX - bw * 1.05, bowY + bh * 0.88);
  ctx.lineTo(bowX - bw * 0.65, bowY + bh * 0.95);
  ctx.quadraticCurveTo(bowX - bw * 0.35, bowY + bh * 0.45, bowX, bowY + size * 0.03);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(bowX + size * 0.02, bowY + size * 0.01);
  ctx.quadraticCurveTo(bowX + bw * 0.72, bowY + bh * 0.55, bowX + bw * 1.08, bowY + bh * 0.82);
  ctx.lineTo(bowX + bw * 0.68, bowY + bh * 0.92);
  ctx.quadraticCurveTo(bowX + bw * 0.35, bowY + bh * 0.45, bowX, bowY + size * 0.03);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = pal.ribbon;
  ctx.beginPath();
  ctx.moveTo(bowX, bowY);
  ctx.bezierCurveTo(bowX - bw * 0.45, bowY - bh * 1.35, bowX - bw * 1.35, bowY - bh * 0.65, bowX - bw * 0.95, bowY + bh * 0.12);
  ctx.bezierCurveTo(bowX - bw * 0.6, bowY + bh * 0.35, bowX - bw * 0.2, bowY + bh * 0.12, bowX, bowY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(bowX, bowY);
  ctx.bezierCurveTo(bowX + bw * 0.45, bowY - bh * 1.35, bowX + bw * 1.35, bowY - bh * 0.65, bowX + bw * 0.95, bowY + bh * 0.12);
  ctx.bezierCurveTo(bowX + bw * 0.6, bowY + bh * 0.35, bowX + bw * 0.2, bowY + bh * 0.12, bowX, bowY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = pal.ribbonHi;
  ctx.lineWidth = Math.max(0.8, size * 0.018);
  ctx.beginPath();
  ctx.moveTo(bowX - bw * 0.25, bowY - bh * 0.35);
  ctx.quadraticCurveTo(bowX - bw * 0.75, bowY - bh * 0.72, bowX - bw * 0.9, bowY - bh * 0.2);
  ctx.moveTo(bowX + bw * 0.25, bowY - bh * 0.35);
  ctx.quadraticCurveTo(bowX + bw * 0.75, bowY - bh * 0.72, bowX + bw * 0.9, bowY - bh * 0.2);
  ctx.stroke();

  const kr = size * 0.055;
  ctx.fillStyle = pal.ribbonHi;
  ctx.strokeStyle = pal.outline;
  ctx.beginPath();
  ctx.ellipse(bowX, bowY - kr * 0.15, kr * 1.15, kr * 0.85, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (showSparkles && lidT > 0.4) {
    ctx.globalCompositeOperation = 'lighter';
    const sAlphaBase = alpha * clamp01((lidT - 0.4) / 0.6);
    const s1 = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 4.2 + 0.3));
    const s2 = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 5.1 + 2.1));
    const s3 = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 3.7 + 4.4));
    const s4 = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 6.0 + 1.1));
    drawSparkle(ctx, bowX - bw * 1.15, bowY - bh * 1.05, size * 0.075 * s1, pal.sparkle, sAlphaBase * s1);
    drawSparkle(ctx, bowX + bw * 1.22, bowY - bh * 0.85, size * 0.065 * s2, pal.sparkle, sAlphaBase * s2);
    drawSparkle(ctx, bowX + bw * 0.25, bowY - bh * 1.55, size * 0.055 * s3, pal.sparkle, sAlphaBase * s3);
    drawSparkle(ctx, bowX - bw * 0.45, bowY - bh * 1.35, size * 0.045 * s4, pal.sparkle, sAlphaBase * s4);
  }

  ctx.restore();
}

export function drawGiftsCluster(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  size: number,
  t: number,
  k: number,
  theme: 'pink' | 'ice' = 'pink',
) {
  if (k <= 0 || size <= 0) return;
  const mainPal = theme === 'ice' ? ICE_MAIN_PALETTE : MAIN_PALETTE;
  const leftPal = theme === 'ice' ? ICE_LEFT_PALETTE : LEFT_PALETTE;
  const rightPal = theme === 'ice' ? ICE_RIGHT_PALETTE : RIGHT_PALETTE;
  ctx.save();
  try {
    const kLeft = clamp01((k - 0.06) / 0.94);
    const kRight = clamp01((k - 0.12) / 0.88);
    drawSingleGift(ctx, x - size * 0.84, baseY, size * 0.7, t + 0.7, kLeft, leftPal, false);
    drawSingleGift(ctx, x + size * 0.8, baseY, size * 0.55, t + 1.4, kRight, rightPal, false);
    drawSingleGift(ctx, x, baseY, size, t, k, mainPal, true);
  } finally {
    ctx.restore();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
  }
}
