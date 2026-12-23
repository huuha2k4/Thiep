<script setup lang="ts">
import { computed } from 'vue';

const props = withDefaults(
  defineProps<{
    lit: boolean;
    burstProgress: number;
    elapsedSeconds: number;
  }>(),
  {
    lit: false,
    burstProgress: 0,
    elapsedSeconds: 0,
  },
);

const burstPeak = computed(() => {
  if (!props.lit) return 0;
  const t = Math.max(0, Math.min(1, props.burstProgress));
  return Math.sin(t * Math.PI) * Math.pow(1 - t * 0.45, 1.15);
});

const auraOpacity = computed(() => {
  if (!props.lit) return 0;
  const breath = 0.08 * Math.sin(props.elapsedSeconds * 2.2);
  return Math.min(1, 0.72 + burstPeak.value * 0.28 + breath);
});

const sparkleScale = computed(() => {
  if (!props.lit) return 0.6;
  const breath = 0.04 * Math.sin(props.elapsedSeconds * 2.2 + 0.5);
  return 1 + burstPeak.value * 0.28 + breath;
});
</script>

<template>
  <div
    class="star-glow"
    :class="{ 'is-lit': lit }"
    aria-hidden="true"
  >
    <!-- Soft warm golden aura illuminating the tree's own photorealistic gold star -->
    <div
      class="star-aura"
      :style="{
        opacity: auraOpacity,
        transform: `scale(${sparkleScale.toFixed(3)})`,
      }"
    />

    <!-- Subtle pinpoint twinkle & delicate cross glint on the star center -->
    <div
      class="star-glint"
      :style="{
        opacity: lit ? 0.68 + burstPeak * 0.32 : 0,
        transform: `scale(${(0.88 + burstPeak * 0.25).toFixed(3)})`,
      }"
    >
      <span class="glint-h" />
      <span class="glint-v" />
      <span class="glint-core" />
    </div>
  </div>
</template>

<style scoped>
.star-glow {
  position: relative;
  width: 100%;
  height: 100%;
  display: grid;
  place-items: center;
  pointer-events: none;
}

.star-aura {
  position: absolute;
  inset: -15%;
  border-radius: 50%;
  background: radial-gradient(
    circle,
    rgba(255, 246, 204, 0.72) 0%,
    rgba(255, 214, 110, 0.38) 32%,
    rgba(234, 180, 72, 0.14) 58%,
    rgba(234, 180, 72, 0) 78%
  );
  transition: opacity 0.45s ease;
  will-change: transform, opacity;
}

.star-glint {
  position: relative;
  width: 48%;
  height: 48%;
  display: grid;
  place-items: center;
  transition: opacity 0.45s ease;
  will-change: transform, opacity;
}

.glint-h,
.glint-v {
  position: absolute;
  border-radius: 999px;
  background: linear-gradient(
    90deg,
    rgba(255, 248, 220, 0) 0%,
    rgba(255, 248, 220, 0.85) 50%,
    rgba(255, 248, 220, 0) 100%
  );
}

.glint-h {
  width: 100%;
  height: 1.5px;
}

.glint-v {
  width: 1.5px;
  height: 100%;
  background: linear-gradient(
    180deg,
    rgba(255, 248, 220, 0) 0%,
    rgba(255, 248, 220, 0.85) 50%,
    rgba(255, 248, 220, 0) 100%
  );
}

.glint-core {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: radial-gradient(circle, #ffffff 0%, rgba(255, 244, 200, 0.65) 50%, transparent 78%);
}
</style>
