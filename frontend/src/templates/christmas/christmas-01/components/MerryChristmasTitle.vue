<script setup lang="ts">
import '@fontsource/dancing-script/700.css';

defineProps<{
  visible: boolean;
  dimmed?: boolean;
}>();

const MERRY_CHARS = Array.from('Merry');
const CHRISTMAS_CHARS = Array.from('Christmas');
</script>

<template>
  <div
    class="merry-title-wrap"
    :class="{ 'is-visible': visible, 'is-dimmed': dimmed }"
    aria-hidden="true"
  >
    <h2 class="merry-heading">
      <span class="merry-line merry-line--top">
        <span
          v-for="(ch, idx) in MERRY_CHARS"
          :key="`m-${idx}`"
          class="merry-char"
          :style="{ transitionDelay: `${idx * 0.075}s` }"
        >{{ ch }}</span>
      </span>
      <span class="merry-line merry-line--bottom">
        <span
          v-for="(ch, idx) in CHRISTMAS_CHARS"
          :key="`c-${idx}`"
          class="merry-char"
          :style="{ transitionDelay: `${0.46 + idx * 0.055}s` }"
        >{{ ch }}</span>
      </span>
    </h2>
  </div>
</template>

<style scoped>
.merry-title-wrap {
  position: absolute;
  inset: 0;
  z-index: 12;
  pointer-events: none;
  text-align: center;
  transition: opacity 0.65s ease;
}

.merry-title-wrap.is-dimmed {
  opacity: 0;
}

.merry-heading {
  position: relative;
  width: 100%;
  height: 100%;
  margin: 0;
  font-family: "Dancing Script", "Playfair Display Variable", Georgia, serif;
  font-weight: 700;
}

.merry-line {
  position: absolute;
  left: 50%;
  display: inline-flex;
  padding: 6px 24px;
  white-space: nowrap;
}

.merry-char {
  display: inline-block;
  color: #fff8de;
  text-shadow:
    0 2px 6px rgba(24, 10, 4, 0.72),
    0 0 12px rgba(255, 224, 118, 0.96),
    0 0 26px rgba(255, 182, 60, 0.82),
    0 0 44px rgba(245, 140, 32, 0.48);
  opacity: 0;
  transform: translateY(6px) scale(0.86);
  transition:
    opacity 0.28s ease,
    transform 0.34s cubic-bezier(0.22, 1, 0.36, 1);
}

.merry-title-wrap.is-visible .merry-char {
  opacity: 1;
  transform: translateY(0) scale(1);
}

.merry-line--top {
  top: 21%;
  font-size: clamp(1.8rem, 3.6vw, 2.65rem);
  line-height: 1.1;
  transform: translateX(-50%) rotate(-7deg);
}

.merry-line--bottom {
  top: 37%;
  font-size: clamp(2.25rem, 4.7vw, 3.5rem);
  line-height: 1.08;
  transform: translateX(-50%) rotate(-5deg);
}

@media (max-width: 640px) {
  .merry-line--top {
    top: 21%;
    font-size: clamp(1.55rem, 6.6vw, 2.05rem);
  }

  .merry-line--bottom {
    top: 37%;
    font-size: clamp(2.05rem, 8.8vw, 2.75rem);
  }
}
</style>
