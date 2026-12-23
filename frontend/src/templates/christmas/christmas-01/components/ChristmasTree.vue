<script setup lang="ts">
import { computed, ref } from 'vue';
import giftsBaseUrl from '../assets/gifts-base.webp';
import giftsBaseMobileUrl from '../assets/gifts-base-mobile.webp';
import treeDarkUrl from '../assets/tree-dark-only.webp';
import treeDarkMobileUrl from '../assets/tree-dark-only-mobile.webp';
import treeLitUrl from '../assets/tree-lit-only.webp';
import treeLitMobileUrl from '../assets/tree-lit-only-mobile.webp';
import type { ChristmasSceneState, TimelineMetrics } from '../types';
import { useRenderQuality } from '../composables/useRenderQuality';
import SpiralLight from './SpiralLight.vue';
import StarGlow from './StarGlow.vue';
import TreeLightsCanvas from './TreeLightsCanvas.vue';

const props = withDefaults(
  defineProps<{
    scene: ChristmasSceneState;
    metrics: TimelineMetrics;
    reducedMotion?: boolean;
  }>(),
  {
    reducedMotion: false,
  },
);

const emit = defineEmits<{
  (e: 'spiral-head', point: { x: number; y: number; active: boolean }): void;
  (e: 'tree-loaded'): void;
}>();

const starWrapperRef = ref<HTMLElement | null>(null);
const { quality } = useRenderQuality();

// Subtle ornament & pine needle specular glints
const ORNAMENT_GLINTS = [
  { x: 42, y: 23, freq: 1.4, phase: 0.7 },
  { x: 58, y: 34, freq: 1.7, phase: 2.1 },
  { x: 37, y: 46, freq: 1.3, phase: 3.4 },
  { x: 53, y: 44, freq: 1.8, phase: 1.1 },
  { x: 63, y: 58, freq: 1.5, phase: 4.2 },
  { x: 32, y: 67, freq: 1.6, phase: 2.7 },
  { x: 48, y: 69, freq: 1.4, phase: 0.3 },
  { x: 71, y: 68, freq: 1.9, phase: 3.8 },
];

const revealMaskStyle = computed(() => {
  const p = Math.max(0, Math.min(1, props.metrics.treeRevealProgress));
  if (p <= 0.005) {
    return { opacity: 0 };
  }
  if (p >= 0.995) {
    return {
      opacity: 1,
      maskImage: 'none',
      WebkitMaskImage: 'none',
    };
  }
  const edgePct = p * 112;
  const solidPct = Math.max(0, edgePct - 18);
  const grad = `linear-gradient(to top, rgba(0,0,0,1) 0%, rgba(0,0,0,1) ${solidPct.toFixed(1)}%, rgba(0,0,0,0) ${edgePct.toFixed(1)}%)`;
  return {
    opacity: 1,
    maskImage: grad,
    WebkitMaskImage: grad,
  };
});

const isStarLit = computed(
  () =>
    props.scene !== 'tree-base' &&
    props.scene !== 'tree-lighting',
);

const backGlowOpacity = computed(() => {
  const base = 0.22 + props.metrics.baseGlowIntensity * 0.26;
  const lit = props.metrics.treeRevealProgress * 0.42;
  const dim = 1 - props.metrics.worldDimProgress * 0.52;
  return Math.min(0.95, (base + lit) * dim);
});

const worldDimStyle = computed(() => {
  const d = props.metrics.worldDimProgress;
  if (d <= 0.01) return {};
  return {
    opacity: 1 - d * 0.42,
    filter: quality.value === 'HIGH' && props.scene === 'letter-reading' ? 'blur(2px)' : undefined,
  };
});

function getStarViewportCenter(): { x: number; y: number } {
  const el = starWrapperRef.value;
  if (!el) return { x: 0.5, y: 0.16 };
  const r = el.getBoundingClientRect();
  return {
    x: (r.left + r.width * 0.5) / window.innerWidth,
    y: (r.top + r.height * 0.5) / window.innerHeight,
  };
}

function ornamentGlintOpacity(node: (typeof ORNAMENT_GLINTS)[number]): number {
  const revealThreshold = 1 - node.y / 84;
  if (props.metrics.treeRevealProgress < revealThreshold) return 0;
  const wave =
    0.5 +
    0.5 * Math.sin(props.metrics.elapsedSeconds * node.freq + node.phase);
  return Math.pow(wave, 3.2) * 0.65;
}

defineExpose({
  getStarViewportCenter,
});
</script>

<template>
  <div class="tree-world-node" :class="{ 'simplified-glow': quality !== 'HIGH' }">
    <div class="tree-dim-group" :style="worldDimStyle">
      <!-- Warm crimson-gold halo behind the tree -->
      <div
        class="tree-backlight"
        :style="{ opacity: backGlowOpacity }"
        aria-hidden="true"
      />

      <!-- Base gathering glow at the foot of the tree -->
      <div
        class="tree-base-glow"
        :style="{
          opacity: Math.min(0.95, metrics.baseGlowIntensity * 0.85),
        }"
        aria-hidden="true"
      />

      <div class="tree-container">
        <!-- Spiral light behind branches -->
        <SpiralLight
          layer="back"
          :progress="metrics.spiralProgress"
          :elapsed-seconds="metrics.elapsedSeconds"
          :active="scene === 'tree-lighting'"
        />

        <!-- Unlit dark tree layer (without gifts) -->
        <picture>
          <source media="(max-width: 767px)" :srcset="treeDarkMobileUrl" />
          <img :src="treeDarkUrl" alt="Cây thông Giáng sinh" class="tree-layer tree-layer--dark" fetchpriority="high" draggable="false" @load="emit('tree-loaded')" />
        </picture>

        <!-- Illuminated tree layer revealed from bottom to top -->
        <picture>
          <source media="(max-width: 767px)" :srcset="treeLitMobileUrl" />
          <img :src="treeLitUrl" alt="" aria-hidden="true" class="tree-layer tree-layer--lit" :style="revealMaskStyle" draggable="false" />
        </picture>

        <!-- Gift boxes at the base, revealed only when camera pulls back -->
        <picture>
          <source media="(max-width: 767px)" :srcset="giftsBaseMobileUrl" />
          <img
            :src="giftsBaseUrl" alt="" aria-hidden="true" class="tree-layer tree-layer--gifts" draggable="false"
            :style="{ opacity: metrics.giftsReveal, transform: `translateY(${((1 - metrics.giftsReveal) * 14).toFixed(1)}px)` }"
          />
        </picture>

        <!-- Dense LED string bulbs anchored inside the pine foliage -->
        <TreeLightsCanvas
          :reveal-progress="metrics.treeRevealProgress"
          :elapsed-seconds="metrics.elapsedSeconds"
          :reduced-motion="reducedMotion"
        />

        <!-- Asynchronous ornament reflections -->
        <div class="tree-twinkles" aria-hidden="true">
          <span
            v-for="(glint, idx) in ORNAMENT_GLINTS"
            :key="`gl-${idx}`"
            class="ornament-glint"
            :style="{
              left: `${glint.x}%`,
              top: `${glint.y}%`,
              opacity: ornamentGlintOpacity(glint),
            }"
          />
        </div>

        <!-- Spiral light in front of branches -->
        <SpiralLight
          layer="front"
          :progress="metrics.spiralProgress"
          :elapsed-seconds="metrics.elapsedSeconds"
          :active="scene === 'tree-lighting'"
          @head-move="emit('spiral-head', $event)"
        />

        <!-- Topper star at the apex -->
        <div ref="starWrapperRef" class="tree-star-anchor">
          <StarGlow
            :lit="isStarLit"
            :burst-progress="metrics.starBurstProgress"
            :elapsed-seconds="metrics.elapsedSeconds"
          />
        </div>

        <!-- Merry / Christmas title positioned below the star over upper foliage -->
        <slot name="tree-title" />
      </div>
    </div>

    <!-- Closed book anchored at tree base, kept sharp during camera zoom -->
    <div class="tree-container tree-container--book-layer">
      <slot name="base-book" />
    </div>
  </div>
</template>

<style scoped>
.tree-world-node {
  position: relative;
  width: 100%;
  height: 100%;
  display: grid;
  place-items: center;
  padding-bottom: clamp(28px, 4.5dvh, 48px);
  box-sizing: border-box;
}

.tree-dim-group {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
}

.simplified-glow .tree-backlight,
.simplified-glow .tree-base-glow,
.simplified-glow .tree-layer--lit {
  filter: none;
}

.simplified-glow .tree-layer--dark {
  filter: drop-shadow(0 12px 14px rgba(10, 2, 6, 0.58));
}

.simplified-glow .tree-layer--gifts {
  filter: drop-shadow(0 9px 10px rgba(10, 2, 6, 0.55));
}

.tree-container--book-layer {
  pointer-events: none;
  z-index: 14;
}

.tree-backlight {
  position: absolute;
  width: min(88vw, 660px);
  height: min(82vh, 760px);
  border-radius: 50%;
  background: radial-gradient(
    ellipse at 50% 52%,
    rgba(212, 59, 82, 0.44) 0%,
    rgba(169, 29, 58, 0.26) 38%,
    rgba(234, 203, 134, 0.12) 56%,
    rgba(53, 11, 27, 0) 76%
  );
  filter: blur(18px);
}

.tree-base-glow {
  position: absolute;
  bottom: 9%;
  width: min(68vw, 440px);
  height: 110px;
  border-radius: 50%;
  background: radial-gradient(
    ellipse at center,
    rgba(255, 240, 188, 0.65) 0%,
    rgba(234, 203, 134, 0.32) 42%,
    rgba(212, 59, 82, 0) 74%
  );
  filter: blur(12px);
}

.tree-container {
  position: relative;
  width: min(94vw, calc(84dvh * 0.75), 660px);
  aspect-ratio: 3 / 4;
  display: grid;
  place-items: center;
}

.tree-layer {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: contain;
  user-select: none;
  pointer-events: none;
}

.tree-layer--dark {
  z-index: 4;
  filter: drop-shadow(0 22px 36px rgba(10, 2, 6, 0.72));
}

.tree-layer--lit {
  z-index: 5;
  filter: drop-shadow(0 0 22px rgba(234, 203, 134, 0.24));
}

.tree-layer--gifts {
  z-index: 7;
  filter: drop-shadow(0 14px 24px rgba(10, 2, 6, 0.62));
}

.tree-twinkles {
  position: absolute;
  inset: 0;
  z-index: 6;
  pointer-events: none;
}

.twinkle-dot {
  position: absolute;
  border-radius: 50%;
  transform: translate(-50%, -50%);
  will-change: opacity;
}

.ornament-glint {
  position: absolute;
  width: 16px;
  height: 16px;
  transform: translate(-50%, -50%);
  background: radial-gradient(
    circle,
    rgba(255, 255, 255, 0.95) 0%,
    rgba(255, 240, 188, 0.45) 35%,
    transparent 72%
  );
  will-change: opacity;
}

.tree-star-anchor {
  position: absolute;
  top: 6.2%;
  left: 50%;
  width: 23%;
  aspect-ratio: 1 / 1;
  transform: translate(-50%, -50%);
  z-index: 10;
}

@media (max-width: 640px) {
  .tree-container {
    width: min(94vw, calc(78dvh * 0.75), 470px);
  }
}
</style>
