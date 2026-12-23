<script setup lang="ts">
import { ArrowRight, Sparkles } from '@lucide/vue';
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import letterBottomOrnamentUrl from '../assets/letter-bottom-ornament.webp';
import letterTopOrnamentUrl from '../assets/letter-top-ornament.webp';
import type { ChristmasPhotoItem } from '../types';

const props = withDefaults(
  defineProps<{
    greetingTitle: string;
    recipientName: string;
    senderName: string;
    message: string;
    coverPhotos: ChristmasPhotoItem[];
    nextLabel: string;
    /** 'opening' plays 3D cover swing, 'opened' shows settled reading state */
    mode?: 'opening' | 'opened';
    reducedMotion?: boolean;
  }>(),
  {
    mode: 'opening',
    reducedMotion: false,
  },
);

const emit = defineEmits<{
  (e: 'next'): void;
  (e: 'close'): void;
}>();

const stage = ref<'entering' | 'opening' | 'opened'>(
  props.mode === 'opened' ? 'opened' : 'entering',
);
let rafTrigger: number | null = null;
let openTimer2: number | null = null;

const paragraphs = computed(() =>
  props.message
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean),
);

const displayedPhotos = computed(() => props.coverPhotos.slice(0, 2));
const hasPhotos = computed(() => displayedPhotos.value.length > 0);
const messageDensity = computed<'short' | 'medium' | 'long'>(() => {
  const len = props.message.trim().length;
  if (len <= 160) return 'short';
  if (len <= 320) return 'medium';
  return 'long';
});

function handleKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    emit('close');
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleKeydown);
  if (props.reducedMotion || props.mode === 'opened') {
    stage.value = 'opened';
    return;
  }
  // Start swinging open on the very next paint frame from the exact closed card pose
  rafTrigger = requestAnimationFrame(() => {
    rafTrigger = requestAnimationFrame(() => {
      stage.value = 'opening';
    });
  });
  openTimer2 = window.setTimeout(() => {
    stage.value = 'opened';
  }, 1150);
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeydown);
  if (rafTrigger !== null) cancelAnimationFrame(rafTrigger);
  if (openTimer2 !== null) clearTimeout(openTimer2);
});
</script>

<template>
  <section
    class="book-overlay"
    aria-label="Thiệp chúc Giáng sinh"
    @click.self="emit('close')"
  >
    <div
      class="book-perspective"
      :class="[`is-${stage}`, { 'book-perspective--letter-only': !hasPhotos }]"
      @click.self="emit('close')"
    >
      <div class="book-folio">
        <!-- Ornate spine crease -->
        <div v-if="hasPhotos" class="book-spine" aria-hidden="true" />

        <!-- Left / Top Page: Printed Polaroid Photos -->
        <div v-if="hasPhotos" class="book-page book-page--photos">
          <div class="page-inner-frame">
            <!-- Corner Christmas filigree -->
            <svg class="corner-ornament corner-tl" viewBox="0 0 40 40" aria-hidden="true">
              <path d="M4 34V8C4 5.8 5.8 4 8 4h26" fill="none" stroke="currentColor" stroke-width="1.2" />
              <circle cx="9" cy="9" r="2.2" fill="currentColor" />
            </svg>
            <svg class="corner-ornament corner-br" viewBox="0 0 40 40" aria-hidden="true">
              <path d="M36 6v26c0 2.2-1.8 4-4 4H6" fill="none" stroke="currentColor" stroke-width="1.2" />
              <circle cx="31" cy="31" r="2.2" fill="currentColor" />
            </svg>

            <div
              class="polaroid-stack"
              :class="{ 'is-single': displayedPhotos.length === 1 }"
            >
              <figure
                v-for="(photo, index) in displayedPhotos"
                :key="photo.url + index"
                class="polaroid-frame"
                :class="`polaroid-${index}`"
              >
                <div class="polaroid-tape" aria-hidden="true" />
                <div class="polaroid-img-wrap">
                  <img
                    :src="photo.url"
                    :alt="photo.caption || 'Khoảnh khắc Giáng sinh'"
                    loading="lazy"
                    decoding="async"
                  />
                </div>
                <figcaption v-if="photo.caption" class="polaroid-caption">
                  {{ photo.caption }}
                </figcaption>
              </figure>
            </div>

            <div class="page-footer-mark" aria-hidden="true">
              <span class="ornament-line" />
              <Sparkles :size="13" :stroke-width="1.6" />
              <span class="ornament-line" />
            </div>
          </div>

          <!-- 3D Front Cover Wing matching the zoomed closed red card -->
          <div class="book-cover-wing" aria-hidden="true">
            <div class="cover-outer">
              <div class="cover-outer-spine" />
              <div class="cover-outer-border">
                <span class="cover-outer-star">✦</span>
                <div class="cover-outer-title">
                  <span>Merry</span>
                  <span>Christmas</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Right / Bottom Page: Vietnamese Greeting Letter -->
        <div class="book-page book-page--letter" :class="`is-${messageDensity}`">
          <div class="page-inner-frame page-inner-frame--letter">
            <svg class="corner-ornament corner-tr" viewBox="0 0 40 40" aria-hidden="true">
              <path d="M6 4h26c2.2 0 4 1.8 4 4v26" fill="none" stroke="currentColor" stroke-width="1.2" />
              <circle cx="31" cy="9" r="2.2" fill="currentColor" />
            </svg>
            <svg class="corner-ornament corner-bl" viewBox="0 0 40 40" aria-hidden="true">
              <path d="M34 36H8c-2.2 0-4-1.8-4-4V6" fill="none" stroke="currentColor" stroke-width="1.2" />
              <circle cx="9" cy="31" r="2.2" fill="currentColor" />
            </svg>

            <!-- Vintage engraved top-right pine sprig -->
            <img
              class="letter-sprig-tr"
              :src="letterTopOrnamentUrl"
              alt=""
              aria-hidden="true"
            />

            <!-- Vintage engraved bottom botanical corners + Christmas tree -->
            <img
              class="letter-bottom-art"
              :src="letterBottomOrnamentUrl"
              alt=""
              aria-hidden="true"
            />

            <header class="letter-header">
              <p v-if="recipientName.trim()" class="letter-eyebrow">Thân gửi {{ recipientName }},</p>
              <h1 class="letter-title">{{ greetingTitle }}</h1>
            </header>

            <div class="letter-body">
              <p
                v-for="(para, idx) in paragraphs"
                :key="idx"
                class="letter-paragraph"
                :style="{ transitionDelay: `${0.35 + idx * 0.14}s` }"
              >
                {{ para }}
              </p>
            </div>

            <footer class="letter-footer">
              <div v-if="senderName.trim()" class="letter-signature">
                <span class="signature-label">Thương mến,</span>
                <strong class="signature-name">{{ senderName }}</strong>
              </div>
              <div class="holly-divider" aria-hidden="true">
                <span class="ornament-line" />
                <span class="holly-berries">
                  <i class="berry" />
                  <i class="berry" />
                  <i class="berry" />
                </span>
                <span class="ornament-line" />
              </div>
            </footer>
          </div>
        </div>
      </div>

      <!-- Subtle CTA below the open book -->
      <div class="book-actions">
        <button
          type="button"
          class="book-next-btn"
          :disabled="mode === 'opening'"
          @click="emit('next')"
        >
          <span>{{ nextLabel }}</span>
          <ArrowRight :size="16" :stroke-width="1.9" />
        </button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.book-overlay {
  position: fixed;
  inset: 0;
  z-index: 25;
  display: grid;
  place-items: center;
  padding:
    max(clamp(12px, 2.5dvh, 32px), env(safe-area-inset-top))
    max(clamp(16px, 3vw, 36px), env(safe-area-inset-right))
    max(clamp(14px, 2.5dvh, 28px), env(safe-area-inset-bottom))
    max(clamp(16px, 3vw, 36px), env(safe-area-inset-left));
  overflow-y: auto;
}

.book-perspective {
  width: min(920px, 94vw, calc(82dvh * 1.65));
  margin-block: auto;
  perspective: 2200px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: clamp(10px, 2dvh, 20px);
}

.book-folio {
  position: relative;
  width: 100%;
  display: grid;
  grid-template-columns: 1fr 1fr;
  border-radius: 6px;
  box-shadow:
    0 28px 65px rgba(8, 2, 5, 0.68),
    0 8px 24px rgba(18, 4, 10, 0.48);
  transform-style: preserve-3d;
  transition: transform 1.05s cubic-bezier(0.25, 0.85, 0.25, 1);
}

/* When closed (entering), center the right half (under the closed cover) in the viewport */
.book-perspective.is-entering .book-folio {
  transform: translateX(-25%);
  box-shadow: none;
}

.book-perspective--letter-only {
  width: min(460px, 94vw);
}

.book-perspective--letter-only .book-folio {
  grid-template-columns: minmax(0, 1fr);
}

.book-perspective--letter-only.is-entering .book-folio {
  transform: rotateY(-18deg) scale(0.88);
}

.book-spine {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 50%;
  width: 28px;
  transform: translateX(-50%);
  z-index: 6;
  pointer-events: none;
  background: linear-gradient(
    90deg,
    rgba(90, 58, 36, 0) 0%,
    rgba(90, 58, 36, 0.16) 42%,
    rgba(58, 32, 18, 0.3) 50%,
    rgba(255, 250, 238, 0.35) 56%,
    rgba(90, 58, 36, 0) 100%
  );
  transition: opacity 0.4s ease;
}

.book-perspective.is-entering .book-spine {
  opacity: 0;
}

.book-page {
  position: relative;
  background-color: #fff4e0;
  background-image:
    radial-gradient(rgba(165, 130, 92, 0.06) 0.7px, transparent 0.8px),
    linear-gradient(135deg, rgba(255, 250, 240, 0.6) 0%, rgba(242, 224, 194, 0.4) 100%);
  background-size: 6px 6px, 100% 100%;
  padding: clamp(10px, 1.8dvh, 18px);
  min-height: clamp(330px, 66dvh, 510px);
  display: flex;
}

.book-page--photos {
  border-radius: 6px 0 0 6px;
  transform-style: preserve-3d;
}

/* Hide left page inner content while cover is closed, reveal smoothly as cover swings past 90deg */
.book-page--photos > .page-inner-frame {
  transition: opacity 0.3s ease 0.38s;
}

.book-perspective.is-entering .book-page--photos {
  background: transparent;
}

.book-perspective.is-entering .book-page--photos > .page-inner-frame {
  opacity: 0;
}

.book-page--letter {
  border-radius: 0 6px 6px 0;
}

.book-perspective--letter-only .book-page--letter {
  border-radius: 6px;
}

/* 3D Cover Wing: swings from 180deg (covering right page) to 0deg (open to the left) */
.book-cover-wing {
  position: absolute;
  inset: 0;
  z-index: 8;
  transform-origin: right center;
  transform-style: preserve-3d;
  pointer-events: none;
  border-radius: 6px 0 0 6px;
  transition:
    transform 1.1s cubic-bezier(0.25, 0.85, 0.25, 1),
    opacity 0.25s ease 0.82s;
}

.book-perspective.is-entering .book-cover-wing {
  transform: rotateY(180deg);
  opacity: 1;
}

.book-perspective.is-opening .book-cover-wing,
.book-perspective.is-opened .book-cover-wing {
  transform: rotateY(0deg);
  opacity: 0;
}

.cover-outer {
  position: relative;
  width: 100%;
  height: 100%;
  transform: rotateY(180deg);
  backface-visibility: hidden;
  border-radius: 3px 8px 8px 3px;
  background:
    radial-gradient(circle at 30% 25%, rgba(255, 110, 120, 0.32), transparent 55%),
    linear-gradient(145deg, #d1223d 0%, #991127 58%, #6e0a1a 100%);
  border: 2px solid rgba(255, 224, 130, 0.85);
  padding: 20px;
  display: grid;
  place-items: center;
  box-shadow:
    0 20px 50px rgba(8, 2, 5, 0.72),
    inset 0 0 28px rgba(255, 190, 120, 0.16);
}

.cover-outer-spine {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 10px;
  width: 10px;
  background: linear-gradient(90deg, rgba(234, 203, 134, 0.45), rgba(0, 0, 0, 0.35));
}

.cover-outer-border {
  width: 100%;
  height: 100%;
  border: 1.5px solid rgba(255, 226, 138, 0.72);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  color: #ffe680;
  text-align: center;
  padding: 24px;
}

.cover-outer-star {
  font-size: 1.65rem;
  line-height: 1;
}

.cover-outer-title {
  display: flex;
  flex-direction: column;
  align-items: center;
  font-family: "Dancing Script", "Playfair Display Variable", Georgia, serif;
  font-size: clamp(2.4rem, 4.2vw, 3.3rem);
  font-weight: 700;
  line-height: 1.08;
  color: #ffffff;
  text-shadow: 0 2px 10px rgba(0, 0, 0, 0.55), 0 0 14px rgba(255, 255, 255, 0.45);
}

.page-inner-frame {
  position: relative;
  width: 100%;
  border: 1px solid rgba(182, 142, 86, 0.42);
  padding: clamp(14px, 2.4dvh, 24px) clamp(16px, 2.2vw, 24px) clamp(12px, 1.8dvh, 18px);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}

.corner-ornament {
  position: absolute;
  width: 26px;
  height: 26px;
  color: #a97c46;
  opacity: 0.75;
  pointer-events: none;
}

.corner-tl { top: 8px; left: 8px; }
.corner-tr { top: 8px; right: 8px; }
.corner-bl { bottom: 8px; left: 8px; }
.corner-br { bottom: 8px; right: 8px; }

.polaroid-stack {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
  padding-block: 6px;
}

.polaroid-frame {
  position: relative;
  width: min(82%, 260px, 27dvh);
  background: #fffdf8;
  padding: clamp(6px, 1dvh, 10px) clamp(6px, 1dvh, 10px) clamp(8px, 1.4dvh, 14px);
  border: 1px solid rgba(188, 165, 134, 0.35);
  box-shadow:
    0 10px 24px rgba(58, 30, 20, 0.16),
    0 2px 6px rgba(58, 30, 20, 0.08);
  transition:
    transform 0.9s cubic-bezier(0.22, 1, 0.36, 1) 0.35s,
    opacity 0.75s ease 0.35s;
}

.polaroid-0 {
  transform: rotate(-2.8deg);
}

.polaroid-1 {
  transform: rotate(2.4deg) translateX(10px);
  margin-top: -12px;
}

.polaroid-stack.is-single .polaroid-0 {
  width: min(92%, 330px);
  transform: rotate(-1.5deg);
}

.book-perspective.is-entering .polaroid-frame {
  opacity: 0;
  transform: translateY(14px) scale(0.95);
}

.polaroid-tape {
  position: absolute;
  top: -8px;
  left: 50%;
  transform: translateX(-50%) rotate(-2deg);
  width: 58px;
  height: 16px;
  background: rgba(234, 203, 134, 0.45);
  border-left: 1px dashed rgba(170, 136, 76, 0.35);
  border-right: 1px dashed rgba(170, 136, 76, 0.35);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
}

.polaroid-img-wrap {
  width: 100%;
  aspect-ratio: 4 / 3;
  overflow: hidden;
  background: #eadbc6;
}

.polaroid-img-wrap img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.polaroid-caption {
  margin-top: 8px;
  font-size: 0.78rem;
  line-height: 1.4;
  color: #5c3d35;
  text-align: center;
  font-style: italic;
}

.page-footer-mark,
.holly-divider {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  color: #a97c46;
  margin-top: 10px;
}

.ornament-line {
  width: 36px;
  height: 1px;
  background: rgba(169, 124, 70, 0.45);
}

.holly-berries {
  display: inline-flex;
  gap: 4px;
  align-items: center;
}

.berry {
  display: inline-block;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #a91d3a;
}

/* Right Page: Letter */
.page-inner-frame--letter {
  justify-content: flex-start;
  gap: 14px;
}

.letter-header {
  position: relative;
  z-index: 2;
  padding-top: 4px;
  transition: opacity 0.75s ease 0.3s, transform 0.75s ease 0.3s;
}

.book-perspective.is-entering .letter-header {
  opacity: 0;
  transform: translateY(8px);
}

.letter-eyebrow {
  margin: 0 0 6px;
  font-size: 0.92rem;
  font-weight: 600;
  color: #8c263b;
}

.letter-title {
  margin: 0;
  font-family: "Playfair Display Variable", Georgia, serif;
  font-size: clamp(1.65rem, 2.8vw, 2.25rem);
  font-weight: 600;
  line-height: 1.15;
  color: #350b1b;
  letter-spacing: -0.02em;
}

.letter-body {
  position: relative;
  z-index: 2;
  flex: 1;
  overflow-y: auto;
  max-height: clamp(170px, 40dvh, 380px);
  padding-right: 4px;
  display: flex;
  flex-direction: column;
  gap: clamp(8px, 1.3dvh, 12px);
}

.letter-paragraph {
  margin: 0;
  font-size: clamp(0.84rem, 1.45dvh, 0.96rem);
  line-height: 1.66;
  color: #42242a;
  transition: opacity 0.7s ease, transform 0.7s ease;
}

.book-page--letter.is-medium .letter-title {
  font-size: clamp(1.85rem, 3vw, 2.45rem);
}

.book-page--letter.is-medium .letter-body {
  justify-content: center;
  gap: clamp(10px, 1.5dvh, 15px);
}

.book-page--letter.is-medium .letter-paragraph {
  font-size: clamp(0.95rem, 1.65dvh, 1.08rem);
  line-height: 1.72;
}

.book-page--letter.is-short .letter-eyebrow {
  font-size: 1.06rem;
}

.book-page--letter.is-short .letter-title {
  font-size: clamp(2.05rem, 3.4vw, 2.75rem);
}

.book-page--letter.is-short .letter-body {
  justify-content: center;
  gap: clamp(12px, 1.9dvh, 18px);
}

.book-page--letter.is-short .letter-paragraph {
  font-size: clamp(1.06rem, 1.85dvh, 1.24rem);
  line-height: 1.76;
}

.book-page--letter.is-short .signature-name {
  font-size: 1.25rem;
}

.book-perspective.is-entering .letter-paragraph {
  opacity: 0;
  transform: translateY(8px);
}

.letter-footer {
  position: relative;
  z-index: 2;
  margin-top: auto;
  padding-top: 6px;
}

.letter-sprig-tr {
  position: absolute;
  top: 6px;
  right: 6px;
  width: clamp(110px, 32%, 175px);
  height: auto;
  pointer-events: none;
  user-select: none;
  z-index: 1;
  opacity: 0.92;
}

.book-page--letter.is-long .letter-sprig-tr {
  opacity: 0.45;
}

.letter-bottom-art {
  position: absolute;
  left: 8px;
  right: 8px;
  width: calc(100% - 16px);
  bottom: 18px;
  height: auto;
  pointer-events: none;
  user-select: none;
  z-index: 1;
  opacity: 0.92;
}

.book-page--letter.is-long .letter-bottom-art {
  opacity: 0.32;
}

.letter-signature {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
  color: #350b1b;
}

.signature-label {
  font-size: 0.82rem;
  font-style: italic;
  color: #6b464c;
}

.signature-name {
  font-family: "Playfair Display Variable", Georgia, serif;
  font-size: 1.15rem;
  font-weight: 600;
  color: #8c1d38;
}

.book-actions {
  display: flex;
  justify-content: center;
  transition: opacity 0.7s ease 0.75s, transform 0.7s ease 0.75s;
}

.book-perspective.is-entering .book-actions {
  opacity: 0;
  transform: translateY(10px);
}

.book-next-btn {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  height: 46px;
  padding: 0 24px;
  border-radius: 999px;
  border: 1px solid rgba(255, 240, 188, 0.55);
  background: linear-gradient(135deg, rgba(169, 29, 58, 0.92), rgba(112, 18, 42, 0.95));
  color: #fff4e0;
  font-size: 0.9rem;
  font-weight: 600;
  letter-spacing: 0.01em;
  box-shadow:
    0 10px 28px rgba(0, 0, 0, 0.42),
    0 0 20px rgba(234, 203, 134, 0.2);
  transition: transform 0.2s ease, box-shadow 0.25s ease, border-color 0.25s ease;
}

.book-next-btn:hover {
  transform: translateY(-1px);
  border-color: #fff0bc;
  box-shadow:
    0 12px 32px rgba(0, 0, 0, 0.5),
    0 0 26px rgba(255, 240, 188, 0.32);
}

/* Mobile & portrait tablet (< 768px): show ONLY the greeting letter page, centered */
@media (max-width: 767px) {
  .book-overlay {
    align-items: center;
    padding:
      max(24px, env(safe-area-inset-top))
      0
      max(28px, env(safe-area-inset-bottom))
      0;
  }

  .book-perspective {
    width: 100%;
    gap: 18px;
  }

  .book-folio {
    width: calc(100% - 32px);
    margin-inline: auto;
    grid-template-columns: 1fr;
    border-radius: 6px;
  }

  .book-perspective.is-entering .book-folio {
    transform: translateX(0) rotateY(-18deg) scale(0.88);
    opacity: 0.75;
  }

  .book-spine,
  .book-page--photos {
    display: none;
  }

  .book-page--letter {
    min-height: 0;
    height: auto;
    padding: 12px;
    border-radius: 6px;
  }

  .page-inner-frame--letter {
    padding: 24px;
    gap: 14px;
  }

  .letter-title {
    font-size: clamp(26px, 6.8vw, 28px);
    line-height: 1.18;
  }

  .letter-body {
    max-height: none;
    overflow-y: visible;
    padding-right: 0;
  }

  .letter-paragraph {
    font-size: clamp(15px, 4vw, 16px);
    line-height: 1.65;
  }

  .book-page--letter.is-medium .letter-title {
    font-size: clamp(27px, 7.2vw, 31px);
  }

  .book-page--letter.is-medium .letter-paragraph {
    font-size: clamp(16px, 4.2vw, 17.5px);
    line-height: 1.7;
  }

  .book-page--letter.is-short .letter-title {
    font-size: clamp(29px, 7.8vw, 34px);
  }

  .book-page--letter.is-short .letter-paragraph {
    font-size: clamp(17.5px, 4.6vw, 19.5px);
    line-height: 1.74;
  }
}
</style>
