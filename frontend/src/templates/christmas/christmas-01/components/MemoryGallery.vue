<script setup lang="ts">
import { ArrowLeft, ArrowRight, X } from '@lucide/vue';
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import albumGarlandMobileUrl from '../assets/album-garland-mobile.webp';
import albumGarlandUrl from '../assets/album-garland.webp';
import type { ChristmasPhotoItem } from '../types';
import SnowCanvas from './SnowCanvas.vue';

const props = withDefaults(
  defineProps<{
    memories: ChristmasPhotoItem[];
    recipientName: string;
    paused?: boolean;
    reducedMotion?: boolean;
  }>(),
  {
    reducedMotion: false,
  },
);

const emit = defineEmits<{
  (e: 'back'): void;
  (e: 'next'): void;
}>();

const scrollContainerRef = ref<HTMLElement | null>(null);
const scrollY = ref(0);
const revealed = ref(false);
const activePhoto = ref<ChristmasPhotoItem | null>(null);

interface ScrapbookSections {
  hero: ChristmasPhotoItem | null;
  strip: ChristmasPhotoItem[];
  pairs: ChristmasPhotoItem[][];
}

// Flexibly arrange 1..10 photos into 3 distinct scrapbook presentations without empty gaps
const layout = computed<ScrapbookSections>(() => {
  const list = props.memories.slice(0, 10);
  if (list.length === 0) {
    return { hero: null, strip: [], pairs: [] };
  }
  if (list.length === 1) {
    return { hero: list[0], strip: [], pairs: [] };
  }
  if (list.length === 2) {
    return { hero: null, strip: [], pairs: [[list[0], list[1]]] };
  }
  if (list.length === 3) {
    return { hero: list[0], strip: [], pairs: [[list[1], list[2]]] };
  }
  // 4..10 photos: 1st = hero Polaroid, next 3 (or 4 if 5/8) = vertical photostrip, rest = offset pairs
  const hero = list[0];
  const remaining = list.slice(1);
  const stripCount = remaining.length === 4 ? 4 : 3;
  const strip = remaining.slice(0, stripCount);
  const tail = remaining.slice(stripCount);
  const pairs: ChristmasPhotoItem[][] = [];
  for (let i = 0; i < tail.length; i += 2) {
    pairs.push(tail.slice(i, i + 2));
  }
  return { hero, strip, pairs };
});

function handleScroll() {
  if (scrollContainerRef.value) {
    scrollY.value = scrollContainerRef.value.scrollTop;
  }
}

function openPhoto(photo: ChristmasPhotoItem) {
  activePhoto.value = photo;
}

function closePhoto() {
  activePhoto.value = null;
}

function handleKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && activePhoto.value) {
    closePhoto();
  }
}

let revealTimer: number | null = null;

onMounted(() => {
  window.addEventListener('keydown', handleKeydown);
  if (props.reducedMotion) {
    revealed.value = true;
  } else {
    revealTimer = window.setTimeout(() => {
      revealed.value = true;
    }, 80);
  }
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeydown);
  if (revealTimer !== null) clearTimeout(revealTimer);
});
</script>

<template>
  <section
    ref="scrollContainerRef"
    class="gallery-overlay"
    aria-label="Album kỷ niệm Giáng sinh"
    @scroll.passive="handleScroll"
  >
    <!-- Crisp falling snow & gold dust over the burgundy album -->
    <SnowCanvas
      mode="front"
      :z-index="28"
      :paused="paused"
      :reduced-motion="reducedMotion"
    />

    <!-- Lush Christmas pine, red bow & golden bells garland at top -->
    <div class="album-garland-wrap" aria-hidden="true">
      <picture>
        <source media="(max-width: 767px)" :srcset="albumGarlandMobileUrl" />
        <img :src="albumGarlandUrl" alt="" class="album-garland-img" draggable="false" />
      </picture>
    </div>

    <div class="gallery-sheet" :class="{ 'is-revealed': revealed }">
      <div class="scrapbook-canvas">
        <!-- Presentation 1: Large Hero Polaroid -->
        <div
          v-if="layout.hero"
          class="scrap-block scrap-hero-wrap"
          :style="{
            transform: reducedMotion
              ? undefined
              : `translateY(${Math.min(18, scrollY * -0.04)}px)`,
          }"
        >
          <button
            type="button"
            class="polaroid-card polaroid-hero"
            @click="openPhoto(layout.hero)"
          >
            <span class="washi-tape washi-top-left" aria-hidden="true" />
            <span class="washi-tape washi-top-right" aria-hidden="true" />
            <div class="photo-frame photo-frame--hero">
              <picture>
                <source v-if="layout.hero.mobileUrl" media="(max-width: 767px)" :srcset="layout.hero.mobileUrl" />
                <img :src="layout.hero.url" :alt="layout.hero.caption || 'Kỷ niệm Giáng sinh'" loading="lazy" decoding="async" />
              </picture>
            </div>
            <span v-if="layout.hero.caption" class="polaroid-note">
              {{ layout.hero.caption }}
            </span>
          </button>
        </div>

        <!-- Presentation 2: Vertical Photostrip (3-4 photos) -->
        <div
          v-if="layout.strip.length > 0"
          class="scrap-block scrap-strip-wrap"
          :style="{
            transform: reducedMotion
              ? undefined
              : `translateY(${Math.min(24, scrollY * -0.06)}px)`,
          }"
        >
          <div class="photostrip-card">
            <span class="brass-clip" aria-hidden="true" />
            <div class="photostrip-slots">
              <button
                v-for="(photo, idx) in layout.strip"
                :key="photo.url + idx"
                type="button"
                class="photostrip-slot"
                @click="openPhoto(photo)"
              >
                <picture>
                  <source v-if="photo.mobileUrl" media="(max-width: 767px)" :srcset="photo.mobileUrl" />
                  <img :src="photo.url" :alt="photo.caption || `Kỷ niệm ${idx + 2}`" loading="lazy" decoding="async" />
                </picture>
                <span v-if="photo.caption" class="strip-caption">
                  {{ photo.caption }}
                </span>
              </button>
            </div>
            <div class="photostrip-stamp" aria-hidden="true">
              NOEL · MEMORIES
            </div>
          </div>
        </div>

        <!-- Presentation 3: Offset Two-Photo Clusters -->
        <div
          v-for="(pair, pIdx) in layout.pairs"
          :key="pIdx"
          class="scrap-block scrap-pair-wrap"
        >
          <div
            class="offset-pair"
            :class="{ 'is-single-tail': pair.length === 1 }"
          >
            <button
              v-for="(photo, itemIdx) in pair"
              :key="photo.url + itemIdx"
              type="button"
              class="polaroid-card"
              :class="itemIdx === 0 ? 'polaroid-pair-large' : 'polaroid-pair-small'"
              :style="{ transitionDelay: `${0.25 + (pIdx * 2 + itemIdx) * 0.1}s` }"
              @click="openPhoto(photo)"
            >
              <span
                class="washi-tape"
                :class="itemIdx === 0 ? 'washi-center' : 'washi-corner'"
                aria-hidden="true"
              />
              <div class="photo-frame">
                <picture>
                  <source v-if="photo.mobileUrl" media="(max-width: 767px)" :srcset="photo.mobileUrl" />
                  <img :src="photo.url" :alt="photo.caption || 'Kỷ niệm Giáng sinh'" loading="lazy" decoding="async" />
                </picture>
              </div>
              <span v-if="photo.caption" class="polaroid-note">
                {{ photo.caption }}
              </span>
            </button>
          </div>
        </div>
      </div>

      <footer class="gallery-actions">
        <button type="button" class="action-btn action-btn--ghost" @click="emit('back')">
          <ArrowLeft :size="16" :stroke-width="1.8" />
          <span>Quay lại thiệp</span>
        </button>
        <button type="button" class="action-btn action-btn--primary" @click="emit('next')">
          <span>Không gian kỷ niệm bay</span>
          <ArrowRight :size="16" :stroke-width="1.9" />
        </button>
      </footer>
    </div>

    <!-- Lightbox modal preserving scroll position -->
    <Teleport to="body">
      <div
        v-if="activePhoto"
        class="lightbox-backdrop"
        role="dialog"
        aria-modal="true"
        aria-label="Xem ảnh kỷ niệm"
        @click.self="closePhoto"
      >
        <button
          type="button"
          class="lightbox-close"
          aria-label="Đóng xem ảnh"
          @click="closePhoto"
        >
          <X :size="22" :stroke-width="2" />
        </button>
        <figure class="lightbox-figure">
          <img
            :src="activePhoto.url"
            :alt="activePhoto.caption || 'Ảnh kỷ niệm'"
          />
          <figcaption v-if="activePhoto.caption" class="lightbox-caption">
            {{ activePhoto.caption }}
          </figcaption>
        </figure>
      </div>
    </Teleport>
  </section>
</template>

<style scoped>
.gallery-overlay {
  position: fixed;
  inset: 0;
  z-index: 26;
  overflow-y: auto;
  overflow-x: hidden;
  background:
    radial-gradient(ellipse at 50% 18%, rgba(169, 29, 58, 0.34) 0%, transparent 55%),
    radial-gradient(circle at 15% 75%, rgba(234, 203, 134, 0.08) 0%, transparent 40%),
    linear-gradient(180deg, rgba(64, 10, 26, 0.94) 0%, rgba(72, 12, 30, 0.96) 55%, rgba(40, 7, 17, 0.98) 100%);
  padding:
    0
    max(18px, env(safe-area-inset-right))
    max(48px, env(safe-area-inset-bottom))
    max(18px, env(safe-area-inset-left));
}

.album-garland-wrap {
  position: relative;
  width: calc(100% + max(36px, env(safe-area-inset-left) + env(safe-area-inset-right)));
  margin-left: calc(-1 * max(18px, env(safe-area-inset-left)));
  padding-top: 0;
  margin-bottom: 18px;
  z-index: 5;
  pointer-events: none;
}

.album-garland-img {
  width: 100%;
  height: auto;
  display: block;
  filter: drop-shadow(0 12px 24px rgba(8, 2, 5, 0.65));
}

.gallery-sheet {
  position: relative;
  z-index: 3;
  width: min(1020px, 94vw);
  margin-inline: auto;
  display: flex;
  flex-direction: column;
  gap: clamp(20px, 3dvh, 32px);
}

.gallery-header {
  text-align: center;
  color: #fff4e0;
}

.gallery-kicker {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  margin: 0 0 8px;
  font-size: 0.78rem;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: #eacb86;
}

.gallery-title {
  margin: 0;
  font-family: "Playfair Display Variable", Georgia, serif;
  font-size: clamp(1.75rem, 3.6vw, 2.75rem);
  font-weight: 600;
  color: #fff4e0;
  letter-spacing: -0.02em;
}

.gallery-subtitle {
  margin: 8px 0 0;
  font-size: 0.9rem;
  color: rgba(255, 244, 224, 0.74);
}

.scrapbook-canvas {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: 28px 22px;
  align-items: start;
}

.scrap-block {
  transition: transform 0.25s ease-out;
}

.scrap-hero-wrap {
  grid-column: 1 / 7;
  display: flex;
  justify-content: center;
  padding-top: 12px;
}

.scrap-strip-wrap {
  grid-column: 7 / 13;
  display: flex;
  justify-content: center;
}

.scrap-pair-wrap {
  grid-column: 1 / 13;
  display: flex;
  justify-content: center;
}

.polaroid-card {
  position: relative;
  display: flex;
  flex-direction: column;
  background: #fff4e0;
  background-image: linear-gradient(155deg, #fff8eb 0%, #f7e6c9 100%);
  padding: 12px 12px 18px;
  border: 1px solid rgba(214, 184, 134, 0.45);
  box-shadow:
    0 18px 36px rgba(10, 2, 5, 0.46),
    0 4px 10px rgba(10, 2, 5, 0.25);
  text-align: left;
  opacity: 0;
  transform: translateY(36px) rotate(0deg);
  transition:
    opacity 0.75s cubic-bezier(0.22, 1, 0.36, 1),
    transform 0.8s cubic-bezier(0.22, 1, 0.36, 1),
    box-shadow 0.25s ease;
}

.gallery-sheet.is-revealed .polaroid-hero {
  opacity: 1;
  transform: translateY(0) rotate(-2.4deg);
}

.gallery-sheet.is-revealed .polaroid-pair-large {
  opacity: 1;
  transform: translateY(0) rotate(1.8deg);
}

.gallery-sheet.is-revealed .polaroid-pair-small {
  opacity: 1;
  transform: translateY(24px) rotate(-3.2deg);
}

.polaroid-card:hover {
  box-shadow:
    0 24px 46px rgba(8, 2, 5, 0.6),
    0 0 22px rgba(234, 203, 134, 0.22);
  z-index: 4;
}

.polaroid-hero {
  width: min(100%, 380px);
}

.photo-frame {
  width: 100%;
  aspect-ratio: 4 / 3;
  overflow: hidden;
  background: #3d1822;
}

.photo-frame--hero {
  aspect-ratio: 3 / 4;
}

.photo-frame img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.polaroid-note {
  margin-top: 11px;
  font-size: 0.84rem;
  line-height: 1.45;
  color: #46252b;
  font-style: italic;
  text-align: center;
}

.washi-tape {
  position: absolute;
  height: 20px;
  width: 68px;
  background: rgba(212, 59, 82, 0.42);
  border-left: 1px dashed rgba(255, 244, 224, 0.45);
  border-right: 1px dashed rgba(255, 244, 224, 0.45);
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.14);
  pointer-events: none;
}

.washi-top-left {
  top: -9px;
  left: 18px;
  transform: rotate(-14deg);
}

.washi-top-right {
  top: -9px;
  right: 18px;
  transform: rotate(12deg);
  background: rgba(234, 203, 134, 0.52);
}

.washi-center {
  top: -10px;
  left: 50%;
  transform: translateX(-50%) rotate(-3deg);
  background: rgba(234, 203, 134, 0.52);
}

.washi-corner {
  top: -8px;
  right: 14px;
  transform: rotate(16deg);
}

/* Photostrip */
.photostrip-card {
  position: relative;
  width: min(100%, 310px);
  background: #fff4e0;
  padding: 20px 14px 16px;
  border: 1px solid rgba(214, 184, 134, 0.45);
  box-shadow: 0 20px 40px rgba(10, 2, 5, 0.5);
  opacity: 0;
  transform: translateY(42px) rotate(3deg);
  transition:
    opacity 0.85s cubic-bezier(0.22, 1, 0.36, 1) 0.18s,
    transform 0.9s cubic-bezier(0.22, 1, 0.36, 1) 0.18s;
}

.gallery-sheet.is-revealed .photostrip-card {
  opacity: 1;
  transform: translateY(0) rotate(1.6deg);
}

.brass-clip {
  position: absolute;
  top: -12px;
  left: 50%;
  transform: translateX(-50%);
  width: 34px;
  height: 22px;
  border-radius: 6px 6px 2px 2px;
  background: linear-gradient(135deg, #f3d794, #b7893a);
  box-shadow: 0 4px 10px rgba(0, 0, 0, 0.35);
}

.photostrip-slots {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.photostrip-slot {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 0;
  border: none;
  background: transparent;
  text-align: left;
}

.photostrip-slot img {
  width: 100%;
  aspect-ratio: 4 / 3;
  object-fit: cover;
  display: block;
  transition: transform 0.25s ease;
}

.photostrip-slot:hover img {
  transform: scale(1.02);
}

.strip-caption {
  font-size: 0.76rem;
  color: #553439;
  font-style: italic;
}

.photostrip-stamp {
  margin-top: 12px;
  text-align: center;
  font-size: 0.68rem;
  letter-spacing: 0.24em;
  color: #9e6b43;
  font-weight: 600;
}

/* Offset Pair */
.offset-pair {
  width: min(100%, 760px);
  display: grid;
  grid-template-columns: 1.15fr 0.85fr;
  gap: 28px;
  align-items: center;
}

.offset-pair.is-single-tail {
  grid-template-columns: minmax(0, 360px);
  justify-content: center;
}

/* Footer actions */
.gallery-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 14px;
  padding-top: 12px;
}

.action-btn {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  height: 46px;
  padding: 0 22px;
  border-radius: 999px;
  font-size: 0.9rem;
  font-weight: 600;
  transition: transform 0.2s ease, background 0.2s ease, border-color 0.2s ease;
}

.action-btn:hover {
  transform: translateY(-1px);
}

.action-btn--ghost {
  border: 1px solid rgba(255, 244, 224, 0.3);
  background: rgba(32, 6, 16, 0.55);
  color: #fff4e0;
}

.action-btn--ghost:hover {
  border-color: rgba(255, 240, 188, 0.65);
  background: rgba(58, 12, 29, 0.72);
}

.action-btn--primary {
  border: 1px solid rgba(255, 240, 188, 0.55);
  background: linear-gradient(135deg, #a91d3a, #74122a);
  color: #fff4e0;
  box-shadow: 0 10px 26px rgba(0, 0, 0, 0.42);
}

/* Lightbox */
.lightbox-backdrop {
  position: fixed;
  inset: 0;
  z-index: 80;
  background: rgba(14, 3, 8, 0.9);
  backdrop-filter: blur(8px);
  display: grid;
  place-items: center;
  padding: 24px;
}

.lightbox-close {
  position: fixed;
  top: max(18px, env(safe-area-inset-top));
  right: max(18px, env(safe-area-inset-right));
  width: 44px;
  height: 44px;
  border-radius: 50%;
  border: 1px solid rgba(255, 244, 224, 0.35);
  background: rgba(40, 8, 20, 0.85);
  color: #fff4e0;
  display: grid;
  place-items: center;
}

.lightbox-figure {
  margin: 0;
  max-width: min(92vw, 860px);
  max-height: 86dvh;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
}

.lightbox-figure img {
  max-width: 100%;
  max-height: 76dvh;
  object-fit: contain;
  border-radius: 4px;
  border: 8px solid #fff4e0;
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.7);
}

.lightbox-caption {
  color: #fff4e0;
  font-size: 0.95rem;
  font-style: italic;
  text-align: center;
}

@media (max-width: 767px) {
  .scrapbook-canvas {
    grid-template-columns: 1fr;
    gap: 28px;
  }

  .scrap-hero-wrap,
  .scrap-strip-wrap,
  .scrap-pair-wrap {
    grid-column: 1 / -1;
  }

  .offset-pair {
    grid-template-columns: 1fr;
    gap: 26px;
  }

  .gallery-sheet.is-revealed .polaroid-pair-small {
    transform: translateY(0) rotate(-2deg);
  }
}
</style>
