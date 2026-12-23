interface Flake {
  x: number;
  y: number;
  vy: number;
  alpha: number;
  phase: number;
  swayAmp: number;
  swayFreq: number;
  size: number;
  half: number;
  twinkle: boolean;
}

function rand(min: number, max: number) {
  return min + Math.random() * (max - min);
}

function makeRadialSprite(size: number, stops: Array<[number, string]>) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  if (!g) return c;
  const half = size * 0.5;
  const grad = g.createRadialGradient(half, half, 0, half, half, half);
  for (const [offset, color] of stops) {
    grad.addColorStop(offset, color);
  }
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

export class NeonSnowRenderer {
  private width = 0;
  private height = 0;
  private farFlakes: Flake[] = [];
  private midFlakes: Flake[] = [];
  private nearFlakes: Flake[] = [];
  private spriteSharp: HTMLCanvasElement | null = null;
  private spriteSoft: HTMLCanvasElement | null = null;
  private spriteBlur: HTMLCanvasElement | null = null;

  private ensureSprites() {
    if (this.spriteSharp) return;
    this.spriteSharp = makeRadialSprite(16, [
      [0, 'rgba(255,255,255,1)'],
      [0.55, 'rgba(255,255,255,0.92)'],
      [0.82, 'rgba(255,255,255,0.22)'],
      [1, 'rgba(255,255,255,0)'],
    ]);
    this.spriteSoft = makeRadialSprite(24, [
      [0, 'rgba(255,255,255,1)'],
      [0.38, 'rgba(255,255,255,0.88)'],
      [0.72, 'rgba(255,255,255,0.32)'],
      [1, 'rgba(255,255,255,0)'],
    ]);
    this.spriteBlur = makeRadialSprite(64, [
      [0, 'rgba(255,255,255,0.95)'],
      [0.25, 'rgba(255,255,255,0.68)'],
      [0.55, 'rgba(255,255,255,0.24)'],
      [0.82, 'rgba(255,255,255,0.05)'],
      [1, 'rgba(255,255,255,0)'],
    ]);
  }

  private buildLayer(
    count: number,
    rMin: number,
    rMax: number,
    vMin: number,
    vMax: number,
    aMin: number,
    aMax: number,
    ampMin: number,
    ampMax: number,
    freqMin: number,
    freqMax: number,
    padScale: number,
    twinkleEvery: number,
  ): Flake[] {
    const list: Flake[] = [];
    for (let i = 0; i < count; i++) {
      const r = rand(rMin, rMax);
      const size = r * padScale;
      list.push({
        x: rand(0, this.width),
        y: rand(-size, this.height + size),
        vy: rand(vMin, vMax),
        alpha: rand(aMin, aMax),
        phase: rand(0, Math.PI * 2),
        swayAmp: rand(ampMin, ampMax),
        swayFreq: rand(freqMin, freqMax),
        size,
        half: size * 0.5,
        twinkle: twinkleEvery > 0 && i % twinkleEvery === 0,
      });
    }
    return list;
  }

  resize(w: number, h: number) {
    this.width = w > 0 ? w : 0;
    this.height = h > 0 ? h : 0;
    if (this.width <= 0 || this.height <= 0) {
      this.farFlakes = [];
      this.midFlakes = [];
      this.nearFlakes = [];
      return;
    }
    this.ensureSprites();
    this.farFlakes = this.buildLayer(90, 0.5, 1.1, 8, 16, 0.25, 0.5, 1.2, 3.2, 0.35, 0.85, 2.4, 0);
    this.midFlakes = this.buildLayer(55, 1.2, 2.4, 22, 42, 0.4, 0.7, 7, 16, 0.55, 1.25, 2.8, 8);
    this.nearFlakes = this.buildLayer(18, 4, 9, 55, 95, 0.15, 0.35, 20, 40, 0.5, 1.05, 3.6, 0);
  }

  private drawLayer(
    ctx: CanvasRenderingContext2D,
    list: Flake[],
    count: number,
    sprite: HTMLCanvasElement,
    dt: number,
    t: number,
    speedScale: number,
    windX: number,
    allowTwinkle: boolean,
  ) {
    const w = this.width;
    const h = this.height;
    for (let i = 0; i < count; i++) {
      const f = list[i]!;
      const half = f.half;
      const sway = Math.sin(t * f.swayFreq + f.phase) * f.swayAmp * speedScale;
      let x = f.x + (windX + sway) * dt;
      let y = f.y + f.vy * speedScale * dt;

      if (y - half > h) {
        y = -half;
        x = Math.random() * w;
      }
      const wrapSpan = w + f.size;
      if (x < -half) {
        x += wrapSpan;
      } else if (x > w + half) {
        x -= wrapSpan;
      }

      f.x = x;
      f.y = y;

      let alpha = f.alpha;
      if (allowTwinkle && f.twinkle) {
        alpha *= 0.55 + 0.45 * Math.sin(t * 2.6 + f.phase);
      }

      ctx.globalAlpha = alpha;
      ctx.drawImage(sprite, x - half, y - half, f.size, f.size);
    }
  }

  draw(ctx: CanvasRenderingContext2D, t: number, dt: number, reduced: boolean) {
    if (this.width <= 0 || this.height <= 0) return;
    this.ensureSprites();
    if (!this.spriteSharp || !this.spriteSoft || !this.spriteBlur) return;

    const safeDt = dt > 0 ? (dt > 0.1 ? 0.1 : dt) : 0;
    const speedScale = reduced ? 0.4 : 1;
    const wind = reduced ? 0 : Math.sin(t * 0.23) * 14 + Math.sin(t * 0.09 + 1.3) * 8;

    ctx.globalCompositeOperation = 'source-over';
    ctx.filter = 'none';

    const farCount = reduced ? this.farFlakes.length >> 1 : this.farFlakes.length;
    const midCount = reduced ? this.midFlakes.length >> 1 : this.midFlakes.length;

    this.drawLayer(ctx, this.farFlakes, farCount, this.spriteSharp, safeDt, t, speedScale, wind * 0.25, false);
    this.drawLayer(ctx, this.midFlakes, midCount, this.spriteSoft, safeDt, t, speedScale, wind * 0.65, !reduced);

    if (!reduced) {
      this.drawLayer(ctx, this.nearFlakes, this.nearFlakes.length, this.spriteBlur, safeDt, t, 1, wind * 1.35, false);
    }

    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.filter = 'none';
  }
}
