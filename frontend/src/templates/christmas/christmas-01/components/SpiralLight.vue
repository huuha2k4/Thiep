<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';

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

const TURNS = 4.25;
const START_Y = 0.81;
const END_Y = 0.112;
const BASE_RX = 0.37;
const TOP_RX = 0;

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

function renderSpiral() {
  const canvas = canvasRef.value;
  if (!canvas) return;
  const rect = canvas.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const targetW = Math.floor(rect.width * dpr);
  const targetH = Math.floor(rect.height * dpr);
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, rect.width, rect.height);

  const p = Math.max(0, Math.min(1, props.progress));
  if (p <= 0.002) {
    if (props.layer === 'front') {
      emit('head-move', { x: 0.5, y: 0.5, active: false });
    }
    return;
  }

  const totalSteps = 280;
  const maxStep = Math.floor(p * totalSteps);
  const tailWindow = 0.24;

  // Draw ribbon segments matching this layer (front: z >= 0, back: z < 0)
  let prev = sampleHelix(0, rect.width, rect.height);
  for (let i = 1; i <= maxStep; i++) {
    const t = i / totalSteps;
    const curr = sampleHelix(t, rect.width, rect.height);

    const isFront = (curr.z + prev.z) * 0.5 >= 0;
    const belongsHere = props.layer === 'front' ? isFront : !isFront;

    if (belongsHere) {
      const distFromHead = p - t;
      const inTail = distFromHead <= tailWindow;
      const endFade = p > 0.88 ? Math.max(0, (1 - p) / 0.12) : 1;
      const tailStrength = inTail
        ? (1 - distFromHead / tailWindow) * endFade
        : 0;

      // Persistent soft delicate fairy-ribbon after head passes
      const settledAlpha = p >= 0.98 ? 0.09 : 0.18;
      const baseAlpha = Math.max(settledAlpha, tailStrength * 0.88);
      const layerOpacity = props.layer === 'front' ? 1 : 0.34;
      const alpha = baseAlpha * layerOpacity;

      const lineWidth =
        props.layer === 'front'
          ? 1.1 + tailStrength * 3.0
          : 0.9 + tailStrength * 2.0;

      // Outer warm glow
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = `rgba(255, 224, 150, ${(alpha * 0.38).toFixed(3)})`;
      ctx.lineWidth = lineWidth * 3.2;
      ctx.beginPath();
      ctx.moveTo(prev.x, prev.y);
      ctx.lineTo(curr.x, curr.y);
      ctx.stroke();

      // Inner bright core
      ctx.strokeStyle = `rgba(255, 248, 224, ${(alpha * 0.95).toFixed(3)})`;
      ctx.lineWidth = lineWidth;
      ctx.beginPath();
      ctx.moveTo(prev.x, prev.y);
      ctx.lineTo(curr.x, curr.y);
      ctx.stroke();
      ctx.restore();
    }

    prev = curr;
  }

  // Draw glowing head particle if ascending
  const head = sampleHelix(p, rect.width, rect.height);
  const headIsFront = head.z >= 0;
  const isAscending = props.active && p > 0.01 && p < 0.995;

  if (props.layer === 'front') {
    if (isAscending) {
      emit('head-move', {
        x: (rect.left + head.x) / window.innerWidth,
        y: (rect.top + head.y) / window.innerHeight,
        active: true,
      });
    } else {
      emit('head-move', { x: 0.5, y: 0.5, active: false });
    }
  }

  if (isAscending && (props.layer === 'front' ? headIsFront : !headIsFront)) {
    const headAlpha = props.layer === 'front' ? 1 : 0.45;
    const pulse = 1 + 0.14 * Math.sin(props.elapsedSeconds * 14);
    const r = 22 * pulse;

    ctx.save();
    ctx.globalAlpha = headAlpha;
    const grad = ctx.createRadialGradient(head.x, head.y, 0, head.x, head.y, r);
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(0.22, '#FFF4CC');
    grad.addColorStop(0.55, 'rgba(234, 203, 134, 0.55)');
    grad.addColorStop(1, 'rgba(234, 203, 134, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(head.x, head.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

watch(
  () => [props.progress, props.elapsedSeconds, props.active],
  () => {
    renderSpiral();
  },
);

onMounted(() => {
  renderSpiral();
  window.addEventListener('resize', renderSpiral, { passive: true });
});

onBeforeUnmount(() => {
  window.removeEventListener('resize', renderSpiral);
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
