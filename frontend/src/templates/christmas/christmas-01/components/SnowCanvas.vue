<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { canvasPixelRatio } from '../composables/canvas-budget';
import { useRenderQuality } from '../composables/useRenderQuality';
import {
  createAmbientDust,
  createSnowflakes,
  detectDensityScale,
  spawnAmbientDustParticle,
  spawnBurstDust,
  type GoldDustParticle,
  type SnowFlake,
} from '../composables/useParticles';

const props = withDefaults(
  defineProps<{
    mode?: 'back' | 'front' | 'all';
    paused?: boolean;
    reducedMotion?: boolean;
    /** Optional z-index override (e.g. inside album overlay) */
    zIndex?: number;
    /** Normalized 0..1 head position in viewport for spiral gold dust emission */
    emitterPoint?: { x: number; y: number; active: boolean } | null;
    /** Trigger a star-burst emission at normalized viewport coordinates */
    burstTrigger?: { x: number; y: number; key: number } | null;
  }>(),
  {
    mode: 'all',
    paused: false,
    reducedMotion: false,
    zIndex: undefined,
    emitterPoint: null,
    burstTrigger: null,
  },
);

const canvasRef = ref<HTMLCanvasElement | null>(null);
const { quality, profile } = useRenderQuality();
let ctx: CanvasRenderingContext2D | null = null;
let width = 0;
let height = 0;
let dpr = 1;
let flakes: SnowFlake[] = [];
let ambientDust: GoldDustParticle[] = [];
let burstDust: GoldDustParticle[] = [];
let rafId: number | null = null;
let lastTime = 0;
let emitterAccum = 0;
const glowSprites = new Map<string, HTMLCanvasElement>();
const recycledSparks: GoldDustParticle[] = [];

function drawGlow(x: number, y: number, radius: number, color?: string) {
  const key = color ?? 'snow';
  let sprite = glowSprites.get(key);
  if (!sprite) {
    sprite = document.createElement('canvas');
    sprite.width = sprite.height = 40;
    const drawing = sprite.getContext('2d')!;
    const gradient = drawing.createRadialGradient(20, 20, 0, 20, 20, 20);
    gradient.addColorStop(0, color ? '#FFFFFF' : 'rgba(255, 250, 242, 0.95)');
    gradient.addColorStop(color ? 0.35 : 0.45, color ?? 'rgba(255, 244, 224, 0.45)');
    gradient.addColorStop(1, 'transparent');
    drawing.fillStyle = gradient;
    drawing.fillRect(0, 0, 40, 40);
    glowSprites.set(key, sprite);
  }
  ctx?.drawImage(sprite, x - radius, y - radius, radius * 2, radius * 2);
}

function initParticles() {
  const density = detectDensityScale();
  const allFlakes = createSnowflakes(width, height, density);
  // Interleave the three depth layers when drawing a lower-density subset.
  allFlakes.sort((a, b) => a.swayPhase - b.swayPhase);
  if (props.mode === 'back') {
    flakes = allFlakes.filter((f) => f.layer === 'background');
  } else if (props.mode === 'front') {
    flakes = allFlakes.filter((f) => f.layer !== 'background');
  } else {
    flakes = allFlakes;
  }

  if (props.mode !== 'back') {
    ambientDust = createAmbientDust(width, height, Math.round(28 * density));
  } else {
    ambientDust = [];
  }
}

function handleResize() {
  const canvas = canvasRef.value;
  if (!canvas) return;
  const resized = width !== window.innerWidth || height !== window.innerHeight;
  width = window.innerWidth;
  height = window.innerHeight;
  dpr = canvasPixelRatio(width, height, quality.value);
  const pixelWidth = Math.floor(width * dpr);
  const pixelHeight = Math.floor(height * dpr);
  if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
  if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  if (resized) initParticles();
  startLoop();
}

function drawFrame(now: number) {
  if (!ctx) return;
  if (lastTime === 0) lastTime = now;
  const budget = profile.value;
  if (!props.reducedMotion && now > lastTime && now - lastTime < budget.decorationInterval - 2) {
    rafId = requestAnimationFrame(drawFrame);
    return;
  }
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;

  ctx.clearRect(0, 0, width, height);

  const timeSec = now / 1000;
  const motionScale = props.reducedMotion ? 0 : 1;

  // 1. Snowflakes
  const flakeCount = Math.round(flakes.length * budget.ornamentDensity);
  for (let i = 0; i < flakeCount; i++) {
    const f = flakes[i];
    if (motionScale > 0) {
      f.y += f.speedY * dt;
      f.x +=
        (f.speedX + Math.sin(timeSec * 0.9 + f.swayPhase) * f.swayAmp) * dt;
      if (f.y > height + 12) {
        f.y = -12;
        f.x = Math.random() * width;
      }
      if (f.x > width + 16) f.x = -16;
      if (f.x < -16) f.x = width + 16;
    }

    ctx.save();
    ctx.globalAlpha = f.alpha;
    if (f.blur > 0) {
      drawGlow(f.x, f.y, f.radius * 2.2);
    } else {
      ctx.fillStyle = '#FFF9F0';
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 2. Ambient gold dust
  if (props.mode !== 'back') {
    const dustCount = Math.round(ambientDust.length * budget.ornamentDensity);
    for (let i = 0; i < dustCount; i++) {
      const p = ambientDust[i];
      if (motionScale > 0) {
        p.life += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.life >= p.maxLife || p.y < -20) {
          ambientDust[i] = spawnAmbientDustParticle(width, height, false);
          continue;
        }
      }
      const lifeRatio = p.life / p.maxLife;
      const envelope = Math.sin(lifeRatio * Math.PI);
      const twinkle = 0.6 + 0.4 * Math.sin(timeSec * 3.4 + p.twinklePhase);
      const alpha = p.alpha * envelope * twinkle;
      if (alpha <= 0.01) continue;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.warmColor;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 3. Emit gold dust from active spiral head
    if (
      motionScale > 0 &&
      props.emitterPoint?.active &&
      burstDust.length < 180 * budget.ornamentDensity
    ) {
      emitterAccum += dt * 42 * budget.ornamentDensity;
      while (emitterAccum >= 1) {
        emitterAccum -= 1;
        const px = props.emitterPoint.x * width + (Math.random() - 0.5) * 10;
        const py = props.emitterPoint.y * height + (Math.random() - 0.5) * 10;
        const spark = recycledSparks.pop() ?? { x: 0, y: 0, vx: 0, vy: 0, radius: 0, alpha: 0.85, life: 0, maxLife: 0, twinklePhase: 0, warmColor: '' };
        spark.x = px;
        spark.y = py;
        spark.vx = (Math.random() - 0.5) * 24;
        spark.vy = 12 + Math.random() * 26;
        spark.radius = 0.9 + Math.random() * 1.8;
        spark.alpha = 0.85;
        spark.life = 0;
        spark.maxLife = 0.7 + Math.random() * 0.9;
        spark.warmColor = Math.random() > 0.35 ? '#FFF0BC' : '#EACB86';
        burstDust.push(spark);
      }
    }

    // 4. Update & draw burst/trail gold dust
    for (let i = burstDust.length - 1; i >= 0; i--) {
      const p = burstDust[i];
      if (motionScale > 0) {
        p.life += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.98;
        p.vy += 8 * dt;
        if (p.life >= p.maxLife) {
          burstDust[i] = burstDust[burstDust.length - 1];
          burstDust.pop();
          recycledSparks.push(p);
          continue;
        }
      }
      const fade = 1 - p.life / p.maxLife;
      const alpha = p.alpha * fade * fade;
      if (alpha <= 0.01) continue;

      ctx.save();
      ctx.globalAlpha = alpha;
      drawGlow(p.x, p.y, p.radius * 2.5, p.warmColor);
      ctx.restore();
    }
  }

  if (!props.paused && !props.reducedMotion) {
    rafId = requestAnimationFrame(drawFrame);
  } else {
    rafId = null;
  }
}

function startLoop() {
  if (rafId !== null) return;
  if (props.paused) return;
  lastTime = 0;
  rafId = requestAnimationFrame(drawFrame);
}

function stopLoop() {
  if (rafId !== null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
}

watch(
  () => props.burstTrigger?.key,
  (key) => {
    if (!key || !props.burstTrigger || props.mode === 'back') return;
    const bx = props.burstTrigger.x * width;
    const by = props.burstTrigger.y * height;
    burstDust.push(...spawnBurstDust(bx, by, Math.round(52 * profile.value.ornamentDensity), 1.15));
  },
);
watch(quality, handleResize, { flush: 'post' });

watch(
  () => props.paused,
  (paused) => {
    if (paused) {
      stopLoop();
    } else {
      startLoop();
    }
  },
);

onMounted(() => {
  handleResize();
  window.addEventListener('resize', handleResize, { passive: true });
});

onBeforeUnmount(() => {
  stopLoop();
  glowSprites.clear();
  window.removeEventListener('resize', handleResize);
});
</script>

<template>
  <canvas
    ref="canvasRef"
    class="snow-canvas"
    :class="`snow-canvas--${mode}`"
    :style="zIndex !== undefined ? { zIndex } : undefined"
    aria-hidden="true"
  />
</template>

<style scoped>
.snow-canvas {
  position: fixed;
  inset: 0;
  pointer-events: none;
  user-select: none;
}

.snow-canvas--back {
  z-index: 2;
}

.snow-canvas--front,
.snow-canvas--all {
  z-index: 15;
}
</style>
