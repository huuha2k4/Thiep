const STAR_COUNT = 260;
const STAR_COLORS = ['#ffffff', '#cfe6ff', '#fff2dc'] as const;
const RAY_STEP = 2;
const STRIP_H = 256;
const TWO_PI = Math.PI * 2;

interface RibbonConfig {
  stops: Array<[number, string]>;
  baseYRatio: number;
  ampRatio: number;
  heightRatio: number;
  alpha: number;
  f1: number;
  s1: number;
  p1: number;
  f2: number;
  s2: number;
  p2: number;
  f3: number;
  s3: number;
  p3: number;
  foldFreq: number;
  foldSpeed: number;
  shimmerFreq: number;
  shimmerSpeed: number;
}

const RIBBONS: RibbonConfig[] = [
  {
    stops: [
      [0.0, 'rgba(12, 120, 118, 0)'],
      [0.24, 'rgba(14, 165, 148, 0.12)'],
      [0.54, 'rgba(22, 214, 168, 0.36)'],
      [0.8, 'rgba(46, 245, 176, 0.72)'],
      [0.94, 'rgba(61, 255, 176, 1)'],
      [1.0, 'rgba(61, 255, 176, 0)'],
    ],
    baseYRatio: 0.37,
    ampRatio: 0.055,
    heightRatio: 0.28,
    alpha: 0.7,
    f1: 3.1,
    s1: 0.24,
    p1: 0.4,
    f2: 6.7,
    s2: -0.18,
    p2: 1.9,
    f3: 11.3,
    s3: 0.29,
    p3: 3.7,
    foldFreq: 17.0,
    foldSpeed: 0.22,
    shimmerFreq: 49.0,
    shimmerSpeed: -0.52,
  },
  {
    stops: [
      [0.0, 'rgba(20, 92, 168, 0)'],
      [0.25, 'rgba(32, 140, 215, 0.11)'],
      [0.56, 'rgba(54, 186, 245, 0.34)'],
      [0.82, 'rgba(79, 216, 255, 0.70)'],
      [0.94, 'rgba(79, 216, 255, 1)'],
      [1.0, 'rgba(79, 216, 255, 0)'],
    ],
    baseYRatio: 0.29,
    ampRatio: 0.048,
    heightRatio: 0.25,
    alpha: 0.6,
    f1: 2.6,
    s1: -0.2,
    p1: 2.1,
    f2: 5.9,
    s2: 0.16,
    p2: 0.7,
    f3: 10.4,
    s3: -0.26,
    p3: 4.5,
    foldFreq: 19.5,
    foldSpeed: -0.19,
    shimmerFreq: 55.0,
    shimmerSpeed: 0.47,
  },
  {
    stops: [
      [0.0, 'rgba(74, 28, 122, 0)'],
      [0.26, 'rgba(122, 52, 188, 0.10)'],
      [0.58, 'rgba(162, 82, 232, 0.32)'],
      [0.83, 'rgba(180, 107, 255, 0.68)'],
      [0.94, 'rgba(180, 107, 255, 1)'],
      [1.0, 'rgba(180, 107, 255, 0)'],
    ],
    baseYRatio: 0.22,
    ampRatio: 0.042,
    heightRatio: 0.22,
    alpha: 0.55,
    f1: 3.4,
    s1: 0.17,
    p1: 4.2,
    f2: 7.2,
    s2: -0.25,
    p2: 1.3,
    f3: 12.1,
    s3: 0.21,
    p3: 2.9,
    foldFreq: 21.0,
    foldSpeed: 0.25,
    shimmerFreq: 61.0,
    shimmerSpeed: -0.58,
  },
];

function createRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeCanvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function buildRibbonStrip(stops: Array<[number, string]>) {
  const c = makeCanvas(1, STRIP_H);
  const cctx = c.getContext('2d');
  if (!cctx) return c;
  const g = cctx.createLinearGradient(0, 0, 0, STRIP_H);
  for (const [offset, color] of stops) {
    g.addColorStop(offset, color);
  }
  cctx.fillStyle = g;
  cctx.fillRect(0, 0, 1, STRIP_H);
  return c;
}

function buildGlowSprite() {
  const size = 24;
  const half = size * 0.5;
  const c = makeCanvas(size, size);
  const cctx = c.getContext('2d');
  if (!cctx) return c;
  const g = cctx.createRadialGradient(half, half, 0, half, half, half);
  g.addColorStop(0.0, 'rgba(255, 255, 255, 1)');
  g.addColorStop(0.22, 'rgba(225, 240, 255, 0.55)');
  g.addColorStop(0.55, 'rgba(180, 215, 255, 0.14)');
  g.addColorStop(1.0, 'rgba(180, 215, 255, 0)');
  cctx.fillStyle = g;
  cctx.fillRect(0, 0, size, size);
  return c;
}

export class AuroraRenderer {
  private ribbonStrips: HTMLCanvasElement[] | null = null;
  private glowSprite: HTMLCanvasElement | null = null;
  private w = 0;
  private h = 0;
  private ow = 0;
  private oh = 0;
  private auroraRaw: HTMLCanvasElement | null = null;
  private auroraRawCtx: CanvasRenderingContext2D | null = null;
  private auroraBlur: HTMLCanvasElement | null = null;
  private auroraBlurCtx: CanvasRenderingContext2D | null = null;
  private supportsBlurFilter = false;
  private gradCtx: CanvasRenderingContext2D | null = null;
  private skyGrad: CanvasGradient | null = null;
  private vignetteGrad: CanvasGradient | null = null;

  private starX = new Float32Array(STAR_COUNT);
  private starY = new Float32Array(STAR_COUNT);
  private starSize = new Float32Array(STAR_COUNT);
  private starBaseA = new Float32Array(STAR_COUNT);
  private starAmp = new Float32Array(STAR_COUNT);
  private starFreq = new Float32Array(STAR_COUNT);
  private starPhase = new Float32Array(STAR_COUNT);
  private starGlow = new Uint8Array(STAR_COUNT);
  private colorOffsets = [0, 0, 0, 0];

  private rayCols = 0;
  private rayPhase = new Float32Array(0);
  private raySpeed = new Float32Array(0);

  private ensureSharedAssets() {
    if (!this.ribbonStrips) {
      this.ribbonStrips = RIBBONS.map((rb) => buildRibbonStrip(rb.stops));
    }
    if (!this.glowSprite) {
      this.glowSprite = buildGlowSprite();
    }
  }

  private buildStars(w: number, h: number) {
    const rng = createRng(20261225);
    const skyMaxY = h * 0.7;
    const temp: Array<{
      x: number;
      y: number;
      size: number;
      baseA: number;
      amp: number;
      freq: number;
      phase: number;
      glow: number;
      colorIdx: number;
    }> = [];
    const counts = [0, 0, 0];

    for (let i = 0; i < STAR_COUNT; i++) {
      const x = rng() * w;
      const y = rng() * skyMaxY;
      const isBig = i < 18;
      const size = isBig ? 1.2 + rng() * 0.4 : 0.4 + rng() * 0.85;
      const horizonFade = 1 - Math.max(0, (y / skyMaxY - 0.78) / 0.22) * 0.65;
      const baseA = (0.3 + rng() * 0.55) * horizonFade;
      const amp = 0.14 + rng() * 0.34;
      const freq = 0.7 + rng() * 2.1;
      const phase = rng() * TWO_PI;
      const colorPick = rng();
      const colorIdx = colorPick < 0.65 ? 0 : colorPick < 0.85 ? 1 : 2;
      counts[colorIdx] = (counts[colorIdx] ?? 0) + 1;
      temp.push({ x, y, size, baseA, amp, freq, phase, glow: isBig ? 1 : 0, colorIdx });
    }

    const offsets = [0, counts[0] ?? 0, (counts[0] ?? 0) + (counts[1] ?? 0), STAR_COUNT];
    const writeIdx = [offsets[0]!, offsets[1]!, offsets[2]!];

    for (const st of temp) {
      const idx = writeIdx[st.colorIdx]!++;
      this.starX[idx] = st.x;
      this.starY[idx] = st.y;
      this.starSize[idx] = st.size;
      this.starBaseA[idx] = st.baseA;
      this.starAmp[idx] = st.amp;
      this.starFreq[idx] = st.freq;
      this.starPhase[idx] = st.phase;
      this.starGlow[idx] = st.glow;
    }

    this.colorOffsets = offsets;
  }

  private buildRayNoise(cols: number) {
    const total = cols * RIBBONS.length;
    if (this.rayPhase.length < total) {
      this.rayPhase = new Float32Array(total);
      this.raySpeed = new Float32Array(total);
    }
    const rng = createRng(91827364);
    for (let i = 0; i < total; i++) {
      this.rayPhase[i] = rng() * TWO_PI;
      this.raySpeed[i] = 0.65 + rng() * 0.85;
    }
    this.rayCols = cols;
  }

  private ensureGradients(ctx: CanvasRenderingContext2D, w: number, h: number) {
    if (this.gradCtx === ctx && this.skyGrad && this.vignetteGrad) return;
    this.gradCtx = ctx;

    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0.0, '#02040d');
    sky.addColorStop(0.7, '#07102a');
    sky.addColorStop(1.0, '#03050f');
    this.skyGrad = sky;

    const cx = w * 0.5;
    const cy = h * 0.5;
    const innerR = Math.min(w, h) * 0.22;
    const outerR = Math.hypot(cx, cy);
    const vig = ctx.createRadialGradient(cx, cy, innerR, cx, cy, outerR);
    vig.addColorStop(0.0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(0.55, 'rgba(0, 0, 0, 0.18)');
    vig.addColorStop(1.0, 'rgba(0, 0, 0, 0.60)');
    this.vignetteGrad = vig;
  }

  resize(w: number, h: number) {
    if (!(w > 0 && h > 0)) {
      this.w = 0;
      this.h = 0;
      return;
    }
    this.ensureSharedAssets();
    this.w = w;
    this.h = h;
    this.gradCtx = null;
    this.skyGrad = null;
    this.vignetteGrad = null;

    const ow = Math.max(1, Math.round(w / 3));
    const oh = Math.max(1, Math.round(h / 3));
    this.ow = ow;
    this.oh = oh;

    if (!this.auroraRaw) {
      this.auroraRaw = makeCanvas(ow, oh);
      this.auroraRawCtx = this.auroraRaw.getContext('2d');
      this.auroraBlur = makeCanvas(ow, oh);
      this.auroraBlurCtx = this.auroraBlur.getContext('2d');
      this.supportsBlurFilter = Boolean(this.auroraBlurCtx && typeof this.auroraBlurCtx.filter === 'string');
    } else {
      this.auroraRaw.width = ow;
      this.auroraRaw.height = oh;
      if (this.auroraBlur) {
        this.auroraBlur.width = ow;
        this.auroraBlur.height = oh;
      }
    }

    this.buildStars(w, h);
    this.buildRayNoise(Math.ceil(ow / RAY_STEP) + 1);
  }

  private renderAuroraOffscreen(t: number): HTMLCanvasElement | null {
    const { ow, oh, auroraRawCtx: rctx, auroraBlurCtx: bctx, ribbonStrips } = this;
    if (!rctx || !ribbonStrips || !this.auroraRaw) return null;

    const drawW = RAY_STEP + 0.4;
    rctx.globalCompositeOperation = 'source-over';
    rctx.globalAlpha = 1;
    rctx.clearRect(0, 0, ow, oh);
    rctx.globalCompositeOperation = 'lighter';

    for (let r = 0; r < RIBBONS.length; r++) {
      const rb = RIBBONS[r]!;
      const strip = ribbonStrips[r]!;
      const baseY = oh * rb.baseYRatio;
      const amp = oh * rb.ampRatio;
      const baseRayH = oh * rb.heightRatio;
      const rowOffset = r * this.rayCols;

      const t1 = t * rb.s1 + rb.p1;
      const t2 = t * rb.s2 + rb.p2;
      const t3 = t * rb.s3 + rb.p3;
      const tFold = t * rb.foldSpeed + rb.p1;
      const tShim = t * rb.shimmerSpeed + rb.p2;

      for (let c = 0, x = 0; x < ow; c++, x += RAY_STEP) {
        const u = x / ow;
        const wave =
          Math.sin(u * rb.f1 + t1) * 0.52 +
          Math.sin(u * rb.f2 + t2) * 0.31 +
          Math.sin(u * rb.f3 + t3) * 0.17;
        const yBottom = baseY + wave * amp;
        const fold = 0.5 + 0.5 * Math.sin(u * rb.foldFreq + tFold + wave * 1.4);
        const shim = 0.5 + 0.5 * Math.sin(u * rb.shimmerFreq + tShim);
        const nIdx = rowOffset + c;
        const flicker = 0.65 + 0.35 * Math.sin(t * (this.raySpeed[nIdx] ?? 1) + (this.rayPhase[nIdx] ?? 0));
        const intensity = rb.alpha * (0.35 + 0.65 * fold) * (0.55 + 0.45 * shim) * flicker;
        if (intensity < 0.01) continue;

        const rayH = baseRayH * (0.82 + 0.36 * fold);
        const yTop = yBottom - rayH * 0.94;
        rctx.globalAlpha = intensity;
        rctx.drawImage(strip, x, yTop, drawW, rayH);
      }
    }

    rctx.globalAlpha = 1;
    rctx.globalCompositeOperation = 'source-over';

    if (this.supportsBlurFilter && bctx && this.auroraBlur) {
      bctx.globalCompositeOperation = 'source-over';
      bctx.globalAlpha = 1;
      bctx.clearRect(0, 0, ow, oh);
      bctx.filter = 'blur(2px)';
      bctx.drawImage(this.auroraRaw, 0, 0);
      bctx.filter = 'none';
      return this.auroraBlur;
    }
    return this.auroraRaw;
  }

  private drawStars(ctx: CanvasRenderingContext2D, t: number) {
    for (let c = 0; c < 3; c++) {
      const start = this.colorOffsets[c] ?? 0;
      const end = this.colorOffsets[c + 1] ?? 0;
      if (start >= end) continue;

      ctx.fillStyle = STAR_COLORS[c]!;
      for (let i = start; i < end; i++) {
        let alpha = this.starBaseA[i]! + this.starAmp[i]! * Math.sin(t * this.starFreq[i]! + this.starPhase[i]!);
        if (alpha <= 0.04) continue;
        if (alpha > 1) alpha = 1;

        const x = this.starX[i]!;
        const y = this.starY[i]!;
        const s = this.starSize[i]!;
        const half = s * 0.5;

        if (this.starGlow[i] && this.glowSprite) {
          const glowSize = s * 7.5;
          ctx.globalAlpha = alpha * 0.72;
          ctx.drawImage(this.glowSprite, x - glowSize * 0.5, y - glowSize * 0.5, glowSize, glowSize);
        }

        ctx.globalAlpha = alpha;
        ctx.fillRect(x - half, y - half, s, s);
      }
    }
  }

  draw(ctx: CanvasRenderingContext2D, t: number) {
    const { w, h } = this;
    if (!(w > 0 && h > 0)) return;
    this.ensureGradients(ctx, w, h);

    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.filter = 'none';
    if (this.skyGrad) {
      ctx.fillStyle = this.skyGrad;
      ctx.fillRect(0, 0, w, h);
    }

    this.drawStars(ctx, t);

    const auroraCanvas = this.renderAuroraOffscreen(t);
    if (auroraCanvas) {
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.95;
      if (!this.supportsBlurFilter) {
        ctx.filter = 'blur(6px)';
      }
      ctx.drawImage(auroraCanvas, 0, 0, w, h);
      ctx.restore();
    }

    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(2, 3, 10, 0.35)';
    ctx.fillRect(0, 0, w, h);

    if (this.vignetteGrad) {
      ctx.fillStyle = this.vignetteGrad;
      ctx.fillRect(0, 0, w, h);
    }

    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.filter = 'none';
  }
}
