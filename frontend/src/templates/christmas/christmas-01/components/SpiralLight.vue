<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { canvasPixelRatio } from '../composables/canvas-budget';
import { useRenderQuality } from '../composables/useRenderQuality';

const props = withDefaults(
  defineProps<{
    /** 0..1 progress from base to star */
    progress: number;
    /** 'back' renders behind the tree, 'front' renders in front of the tree */
    layer: 'back' | 'front';
    /** Continuous clock in seconds for subtle shimmer */
    elapsedSeconds: number;
    /** Active lighting state */
    active: boolean;
  }>(),
  {
    progress: 0,
    elapsedSeconds: 0,
    active: false,
  },
);

const emit = defineEmits<{
  (e: 'head-move', point: { x: number; y: number; active: boolean }): void;
}>();

const canvasRef = ref<HTMLCanvasElement | null>(null);
const { quality, profile } = useRenderQuality();

const TURNS = 4.25;
const START_Y = 0.81;
const END_Y = 0.112;
const BASE_RX = 0.37;
const TOP_RX = 0;
const totalSteps = 280;
let width = 0;
let height = 0;
let points: HelixPoint[] = [];
let observer: ResizeObserver | undefined;
let lastPaint = -Infinity;
let wasAscending = false;
let headSprite: HTMLCanvasElement | undefined;

export interface HelixPoint {
  x: number;
  y: number;
  z: number; // -1 (back) .. +1 (front)
  t: number;
}

function sampleHelix(t: number, width: number, height: number): HelixPoint {
  const clamped = Math.max(0, Math.min(1, t));
  // Taper radius smoothly to 0 at t=1 so head touches exact star center
  const radiusFactor = Math.pow(1 - clamped, 1.05);
  const rx = (TOP_RX + (BASE_RX - TOP_RX) * radiusFactor) * width;
  const ry = rx * 0.16; // perspective ellipse tilt
  const angle = clamped * TURNS * Math.PI * 2 + Math.PI * 0.15;

  const centerX = width * 0.5;
  const baseY = height * (START_Y + (END_Y - START_Y) * clamped);

  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);

  return {
    x: centerX + cosA * rx,
    y: baseY + sinA * ry,
    z: sinA, // > 0 is front, < 0 is back
    t: clamped,
  };
}

function resize() {
  const canvas = canvasRef.value;
  if (!canvas) return;
  width = canvas.clientWidth;
  height = canvas.clientHeight;
  const dpr = canvasPixelRatio(width, height, quality.value);
  const pixelWidth = Math.floor(width * dpr);
  const pixelHeight = Math.floor(height * dpr);
  if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
  if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
  canvas.getContext('2d')?.setTransform(dpr, 0, 0, dpr, 0, 0);
  points = Array.from({ length: totalSteps + 1 }, (_, step) => sampleHelix(step / totalSteps, width, height));
  renderSpiral(true);
}

function renderSpiral(force = false) {
  const canvas = canvasRef.value;
  if (!canvas || !width || !height) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const p = Math.max(0, Math.min(1, props.progress));
  const isAscending = props.active && p > 0.01 && p < 0.995;
  const now = performance.now();
  if (!force && isAscending && wasAscending && now - lastPaint < profile.value.decorationInterval - 2) return;
  lastPaint = now;
  const stopEmitting = wasAscending && !isAscending;
  wasAscending = isAscending;
  ctx.clearRect(0, 0, width, height);
  if (p <= 0.002) {
    if (props.layer === 'front' && stopEmitting) {
      emit('head-move', { x: 0.5, y: 0.5, active: false });
    }
    return;
  }

  const maxStep = Math.floor(p * totalSteps);
  const tailWindow = 0.24;
  const bands = profile.value.ribbonBands;
  const paths = Array.from({ length: bands + 1 }, () => new Path2D());
  const endFade = p > 0.88 ? Math.max(0, (1 - p) / 0.12) : 1;
  const front = props.layer === 'front';
  const settledAlpha = p >= 0.98 ? 0.09 : 0.18;
  const layerOpacity = front ? 1 : 0.34;
  for (let i = 1; i <= maxStep; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    if ((curr.z + prev.z >= 0) !== front) continue;
    const tailStrength = Math.max(0, 1 - (p - i / totalSteps) / tailWindow) * endFade;
    const path = paths[Math.round(tailStrength * bands)];
    path.moveTo(prev.x, prev.y);
    path.lineTo(curr.x, curr.y);
  }
  ctx.lineCap = 'round';
  for (const [index, path] of paths.entries()) {
    const strength = index / bands;
    const alpha = Math.max(settledAlpha, strength * 0.88) * layerOpacity;
    const lineWidth = front ? 1.1 + strength * 3 : 0.9 + strength * 2;
    ctx.strokeStyle = '#ffe096';
    ctx.globalAlpha = alpha * (quality.value === 'LOW' ? 0.28 : 0.38);
    ctx.lineWidth = lineWidth * 3.2;
    ctx.stroke(path);
    ctx.strokeStyle = '#fff8e0';
    ctx.globalAlpha = alpha * 0.95;
    ctx.lineWidth = lineWidth;
    ctx.stroke(path);
  }
  ctx.globalAlpha = 1;

  // Draw glowing head particle if ascending
  const head = sampleHelix(p, width, height);
  const headIsFront = head.z >= 0;

  if (props.layer === 'front') {
    if (isAscending) {
      const rect = canvas.getBoundingClientRect();
      emit('head-move', {
        x: (rect.left + head.x * rect.width / width) / window.innerWidth,
        y: (rect.top + head.y * rect.height / height) / window.innerHeight,
        active: true,
      });
    } else if (stopEmitting) {
      emit('head-move', { x: 0.5, y: 0.5, active: false });
    }
  }

  if (isAscending && (props.layer === 'front' ? headIsFront : !headIsFront)) {
    const headAlpha = props.layer === 'front' ? 1 : 0.45;
    const pulse = 1 + 0.14 * Math.sin(props.elapsedSeconds * 14);
    const r = 22 * pulse;

    ctx.globalAlpha = headAlpha;
    if (!headSprite) {
      headSprite = document.createElement('canvas');
      headSprite.width = headSprite.height = 64;
      const drawing = headSprite.getContext('2d')!;
      const grad = drawing.createRadialGradient(32, 32, 0, 32, 32, 32);
      grad.addColorStop(0, '#FFFFFF');
      grad.addColorStop(0.22, '#FFF4CC');
      grad.addColorStop(0.55, 'rgba(234, 203, 134, 0.55)');
      grad.addColorStop(1, 'rgba(234, 203, 134, 0)');
      drawing.fillStyle = grad;
      drawing.fillRect(0, 0, 64, 64);
    }
    ctx.drawImage(headSprite, head.x - r, head.y - r, 2 * r, 2 * r);
    ctx.globalAlpha = 1;
  }
}

watch(
  () => [props.progress, props.active, props.active ? props.elapsedSeconds : 0],
  () => renderSpiral(),
  { flush: 'post' },
);
watch(quality, resize, { flush: 'post' });

onMounted(() => {
  const canvas = canvasRef.value;
  if (!canvas) return;
  resize();
  observer = new ResizeObserver(resize);
  observer.observe(canvas);
});

onBeforeUnmount(() => {
  observer?.disconnect();
});
</script>

<template>
  <canvas
    ref="canvasRef"
    class="spiral-canvas"
    :class="`spiral-canvas--${layer}`"
    aria-hidden="true"
  />
</template>

<style scoped>
.spiral-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}

.spiral-canvas--back {
  z-index: 3;
}

.spiral-canvas--front {
  z-index: 9;
}
</style>
