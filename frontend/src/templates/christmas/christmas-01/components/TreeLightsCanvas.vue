<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';

const props = withDefaults(
  defineProps<{
    revealProgress: number;
    elapsedSeconds: number;
    reducedMotion?: boolean;
  }>(),
  {
    reducedMotion: false,
  },
);

interface LedBulb {
  xPct: number;
  yPct: number;
  radius: number;
  color: string;
  haloColor: string;
  freq: number;
  phase: number;
  minAlpha: number;
}

const canvasRef = ref<HTMLCanvasElement | null>(null);

// Deterministic pseudo-random generator for stable organic LED placement
function seeded(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

const BULBS: LedBulb[] = (() => {
  const list: LedBulb[] = [];
  const total = 108;
  for (let i = 0; i < total; i++) {
    // Distribute across 8 draped garland tiers from y=14% to y=77%
    const tier = i / total;
    const baseY = 0.14 + tier * 0.63;
    const coneHalfW = 0.035 + Math.pow((baseY - 0.11) / 0.68, 0.94) * 0.315;
    // Draped horizontal wave along each tier
    const lane = (seeded(i * 3 + 1) - 0.5) * 2;
    const sag = (1 - lane * lane) * 0.018;
    const xPct = 0.5 + lane * coneHalfW;
    const yPct = Math.min(0.785, baseY + sag + (seeded(i * 5 + 2) - 0.5) * 0.025);

    const colorPick = seeded(i * 7 + 3);
    let color = '#FFE49E';
    let haloColor = 'rgba(255, 224, 140, 0.55)';
    if (colorPick > 0.88) {
      color = '#FF6B7D';
      haloColor = 'rgba(255, 95, 118, 0.52)';
    } else if (colorPick > 0.81) {
      color = '#8CE6B8';
      haloColor = 'rgba(120, 228, 175, 0.45)';
    } else if (colorPick > 0.55) {
      color = '#FFF9E8';
      haloColor = 'rgba(255, 248, 224, 0.55)';
    }

    list.push({
      xPct,
      yPct,
      radius: 1.3 + seeded(i * 11 + 4) * 1.1,
      color,
      haloColor,
      freq: 1.3 + seeded(i * 13 + 5) * 2.5,
      phase: seeded(i * 17 + 6) * Math.PI * 2,
      minAlpha: 0.2 + seeded(i * 19 + 7) * 0.18,
    });
  }
  return list;
})();

function renderLights() {
  const canvas = canvasRef.value;
  if (!canvas) return;
  const rect = canvas.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.floor(rect.width * dpr);
  const h = Math.floor(rect.height * dpr);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, rect.width, rect.height);

  if (props.revealProgress <= 0.01) return;

  for (let i = 0; i < BULBS.length; i++) {
    const b = BULBS[i];
    // Activate progressively from bottom (yPct ~0.78) to top (yPct ~0.14)
    const bulbHeightNorm = 1 - (b.yPct - 0.1) / 0.72;
    if (props.revealProgress < bulbHeightNorm) continue;

    const fadeIn = Math.min(1, (props.revealProgress - bulbHeightNorm) / 0.08);
    const wave = props.reducedMotion
      ? 0.75
      : 0.5 + 0.5 * Math.sin(props.elapsedSeconds * b.freq + b.phase);
    const alpha = fadeIn * (b.minAlpha + Math.pow(wave, 2.0) * (1 - b.minAlpha));

    const cx = b.xPct * rect.width;
    const cy = b.yPct * rect.height;
    const haloR = b.radius * (3.2 + wave * 1.4);

    ctx.save();
    ctx.globalAlpha = alpha;
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, haloR);
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(0.28, b.color);
    grad.addColorStop(0.62, b.haloColor);
    grad.addColorStop(1, 'rgba(255, 224, 140, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, haloR, 0, Math.PI * 2);
    ctx.fill();

    // Crisp bright LED diode core
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(cx, cy, b.radius * 0.65, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

watch(
  () => [props.revealProgress, props.elapsedSeconds],
  () => {
    renderLights();
  },
);

onMounted(() => {
  renderLights();
  window.addEventListener('resize', renderLights, { passive: true });
});

onBeforeUnmount(() => {
  window.removeEventListener('resize', renderLights);
});
</script>

<template>
  <canvas ref="canvasRef" class="tree-lights-canvas" aria-hidden="true" />
</template>

<style scoped>
.tree-lights-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  z-index: 6;
  pointer-events: none;
}
</style>
