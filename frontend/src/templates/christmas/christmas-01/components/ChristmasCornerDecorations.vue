<script setup lang="ts">
import { computed } from 'vue';
import cornerBottomLeftUrl from '../assets/corner-bottom-left.webp';
import cornerBottomRightUrl from '../assets/corner-bottom-right.webp';
import cornerTopLeftUrl from '../assets/corner-top-left.webp';
import cornerTopRightUrl from '../assets/corner-top-right.webp';
import type { ChristmasSceneState } from '../types';

const props = withDefaults(
  defineProps<{
    scene: ChristmasSceneState;
    elapsedSeconds: number;
    reducedMotion?: boolean;
  }>(),
  {
    reducedMotion: false,
  },
);

const stateClass = computed(() => {
  if (
    props.scene === 'tree-base' ||
    props.scene === 'tree-lighting' ||
    props.scene === 'star-glow' ||
    props.scene === 'full-tree-reveal' ||
    props.scene === 'title-reveal' ||
    props.scene === 'book-ready'
  ) {
    return 'is-active';
  }
  if (
    props.scene === 'book-zoom' ||
    props.scene === 'book-opening' ||
    props.scene === 'letter-reading'
  ) {
    return 'is-letter';
  }
  return 'is-hidden';
});

const isLit = computed(
  () =>
    props.scene !== 'tree-base' &&
    props.scene !== 'gallery' &&
    props.scene !== 'memory-space',
);

const GLINTS = [
  { corner: 'tl', x: '26%', y: '18%', freq: 2.2, phase: 0.3 },
  { corner: 'tl', x: '44%', y: '22%', freq: 2.9, phase: 1.7 },
  { corner: 'tr', x: '72%', y: '20%', freq: 2.5, phase: 0.9 },
  { corner: 'tr', x: '56%', y: '26%', freq: 2.1, phase: 2.6 },
  { corner: 'bl', x: '24%', y: '78%', freq: 2.7, phase: 1.2 },
  { corner: 'bl', x: '36%', y: '88%', freq: 2.0, phase: 3.1 },
  { corner: 'br', x: '74%', y: '82%', freq: 2.4, phase: 0.6 },
  { corner: 'br', x: '62%', y: '88%', freq: 2.8, phase: 2.2 },
] as const;

function glintOpacity(freq: number, phase: number): number {
  if (!isLit.value) return 0;
  if (props.reducedMotion) return 0.6;
  const wave = 0.5 + 0.5 * Math.sin(props.elapsedSeconds * freq + phase);
  return 0.25 + Math.pow(wave, 2.4) * 0.75;
}
</script>

<template>
  <div
    class="corner-decorations"
    :class="stateClass"
    aria-hidden="true"
  >
    <div class="corner-cluster corner-tl">
      <img :src="cornerTopLeftUrl" alt="" draggable="false" />
      <span
        v-for="(g, i) in GLINTS.filter((item) => item.corner === 'tl')"
        :key="`tl-${i}`"
        class="corner-glint"
        :style="{ left: g.x, top: g.y, opacity: glintOpacity(g.freq, g.phase) }"
      />
    </div>

    <div class="corner-cluster corner-tr">
      <img :src="cornerTopRightUrl" alt="" draggable="false" />
      <span
        v-for="(g, i) in GLINTS.filter((item) => item.corner === 'tr')"
        :key="`tr-${i}`"
        class="corner-glint"
        :style="{ left: g.x, top: g.y, opacity: glintOpacity(g.freq, g.phase) }"
      />
    </div>

    <div class="corner-cluster corner-bl">
      <img :src="cornerBottomLeftUrl" alt="" draggable="false" />
      <span
        v-for="(g, i) in GLINTS.filter((item) => item.corner === 'bl')"
        :key="`bl-${i}`"
        class="corner-glint"
        :style="{ left: g.x, top: g.y, opacity: glintOpacity(g.freq, g.phase) }"
      />
    </div>

    <div class="corner-cluster corner-br">
      <img :src="cornerBottomRightUrl" alt="" draggable="false" />
      <span
        v-for="(g, i) in GLINTS.filter((item) => item.corner === 'br')"
        :key="`br-${i}`"
        class="corner-glint"
        :style="{ left: g.x, top: g.y, opacity: glintOpacity(g.freq, g.phase) }"
      />
    </div>
  </div>
</template>

<style scoped>
.corner-decorations {
  position: fixed;
  inset: 0;
  z-index: 4;
  pointer-events: none;
  user-select: none;
  overflow: hidden;
  transition: opacity 0.9s ease;
}

.corner-cluster {
  position: fixed;
  width: clamp(110px, min(16vw, 22dvh), 240px);
  aspect-ratio: 1 / 1;
  transition:
    transform 1.1s cubic-bezier(0.22, 1, 0.36, 1),
    opacity 0.95s ease,
    filter 0.95s ease;
  will-change: transform, opacity;
}

.corner-cluster img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
  filter: brightness(1.38) saturate(1.16) contrast(1.04)
    drop-shadow(0 10px 22px rgba(8, 2, 5, 0.55));
}

.corner-tl {
  top: 0;
  left: 0;
  transform-origin: top left;
}

.corner-tr {
  top: 0;
  right: 0;
  transform-origin: top right;
}

.corner-bl {
  bottom: 0;
  left: 0;
  transform-origin: bottom left;
}

.corner-br {
  bottom: 0;
  right: 0;
  transform-origin: bottom right;
}

/* Idle: subtle hidden entrance state before tree-lighting begins */
.corner-decorations.is-idle .corner-cluster {
  opacity: 0;
}
.corner-decorations.is-idle .corner-tl { transform: translate(-18px, -18px) scale(0.92); }
.corner-decorations.is-idle .corner-tr { transform: translate(18px, -18px) scale(0.92); }
.corner-decorations.is-idle .corner-bl { transform: translate(-18px, 18px) scale(0.92); }
.corner-decorations.is-idle .corner-br { transform: translate(18px, 18px) scale(0.92); }

/* Active: tree-lighting and star-reveal */
.corner-decorations.is-active .corner-cluster {
  opacity: 1;
  transform: translate(0, 0) scale(1);
}

/* Letter: softly recede so the paper greeting book leads */
.corner-decorations.is-letter .corner-cluster {
  opacity: 0.28;
  transform: scale(0.9);
  filter: blur(1px);
}

/* Gallery & Memory Space: hide cleanly */
.corner-decorations.is-hidden {
  opacity: 0;
}

.corner-glint {
  position: absolute;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  transform: translate(-50%, -50%);
  background: radial-gradient(circle, #ffffff 0%, #fff0bc 42%, transparent 75%);
  will-change: opacity;
}

/* Mobile portrait & short screens: scale cleanly with both width and height */
@media (max-width: 640px) {
  .corner-cluster {
    width: clamp(86px, min(27vw, 15.5dvh), 136px);
  }
}
</style>
