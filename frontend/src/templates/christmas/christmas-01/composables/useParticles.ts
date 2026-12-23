export type SnowLayer = 'background' | 'midground' | 'foreground';

export interface SnowFlake {
  x: number;
  y: number;
  radius: number;
  speedY: number;
  speedX: number;
  swayPhase: number;
  swayAmp: number;
  alpha: number;
  layer: SnowLayer;
  blur: number;
}

export interface GoldDustParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  life: number;
  maxLife: number;
  twinklePhase: number;
  warmColor: string;
}

export interface ParticleSystemConfig {
  /** Multiplier 0.35..1.0 based on viewport & hardware */
  densityScale: number;
}

const GOLD_PALETTE = ['#FFF0BC', '#EACB86', '#FFE59E', '#FFFFFF', '#F7D08A'];

export function detectDensityScale(): number {
  if (typeof window === 'undefined') return 0.75;
  const width = window.innerWidth;
  const cores = navigator.hardwareConcurrency || 4;
  if (width < 480) return cores <= 4 ? 0.45 : 0.6;
  if (width < 900) return 0.75;
  return cores <= 4 ? 0.8 : 1.0;
}

export function createSnowflakes(
  width: number,
  height: number,
  densityScale: number,
): SnowFlake[] {
  const flakes: SnowFlake[] = [];
  const bgCount = Math.round(55 * densityScale);
  const midCount = Math.round(42 * densityScale);
  const fgCount = Math.round(16 * densityScale);

  for (let i = 0; i < bgCount; i++) {
    flakes.push({
      x: Math.random() * width,
      y: Math.random() * height,
      radius: 0.9 + Math.random() * 1.1,
      speedY: 14 + Math.random() * 14,
      speedX: (Math.random() - 0.5) * 6,
      swayPhase: Math.random() * Math.PI * 2,
      swayAmp: 6 + Math.random() * 8,
      alpha: 0.16 + Math.random() * 0.22,
      layer: 'background',
      blur: 0,
    });
  }

  for (let i = 0; i < midCount; i++) {
    flakes.push({
      x: Math.random() * width,
      y: Math.random() * height,
      radius: 1.6 + Math.random() * 1.6,
      speedY: 28 + Math.random() * 22,
      speedX: 8 + Math.random() * 14,
      swayPhase: Math.random() * Math.PI * 2,
      swayAmp: 12 + Math.random() * 14,
      alpha: 0.34 + Math.random() * 0.32,
      layer: 'midground',
      blur: 0,
    });
  }

  for (let i = 0; i < fgCount; i++) {
    flakes.push({
      x: Math.random() * width,
      y: Math.random() * height,
      radius: 3.0 + Math.random() * 2.8,
      speedY: 48 + Math.random() * 34,
      speedX: 12 + Math.random() * 18,
      swayPhase: Math.random() * Math.PI * 2,
      swayAmp: 18 + Math.random() * 16,
      alpha: 0.22 + Math.random() * 0.28,
      layer: 'foreground',
      blur: 1.5 + Math.random() * 2,
    });
  }

  return flakes;
}

export function createAmbientDust(
  width: number,
  height: number,
  count: number,
): GoldDustParticle[] {
  const dust: GoldDustParticle[] = [];
  for (let i = 0; i < count; i++) {
    dust.push(spawnAmbientDustParticle(width, height, true));
  }
  return dust;
}

export function spawnAmbientDustParticle(
  width: number,
  height: number,
  randomAge = false,
): GoldDustParticle {
  const maxLife = 4 + Math.random() * 5;
  return {
    x: width * (0.15 + Math.random() * 0.7),
    y: height * (0.1 + Math.random() * 0.8),
    vx: (Math.random() - 0.5) * 10,
    vy: -(6 + Math.random() * 12),
    radius: 0.9 + Math.random() * 1.7,
    alpha: 0.25 + Math.random() * 0.55,
    life: randomAge ? Math.random() * maxLife : 0,
    maxLife,
    twinklePhase: Math.random() * Math.PI * 2,
    warmColor: GOLD_PALETTE[Math.floor(Math.random() * GOLD_PALETTE.length)],
  };
}

export function spawnBurstDust(
  x: number,
  y: number,
  count: number,
  speedScale = 1,
): GoldDustParticle[] {
  const result: GoldDustParticle[] = [];
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = (18 + Math.random() * 75) * speedScale;
    result.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 12,
      radius: 1.1 + Math.random() * 2.2,
      alpha: 0.7 + Math.random() * 0.3,
      life: 0,
      maxLife: 1.2 + Math.random() * 1.6,
      twinklePhase: Math.random() * Math.PI * 2,
      warmColor: GOLD_PALETTE[Math.floor(Math.random() * GOLD_PALETTE.length)],
    });
  }
  return result;
}
