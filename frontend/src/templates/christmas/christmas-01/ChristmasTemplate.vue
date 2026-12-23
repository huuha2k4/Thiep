<script setup lang="ts">
import { PenLine, RotateCcw, Volume2, VolumeX } from '@lucide/vue';
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import ChristmasCornerDecorations from './components/ChristmasCornerDecorations.vue';
import ChristmasTree from './components/ChristmasTree.vue';
import GreetingBook from './components/GreetingBook.vue';
import MerryChristmasTitle from './components/MerryChristmasTitle.vue';
import MusicControl from './components/MusicControl.vue';
import SnowCanvas from './components/SnowCanvas.vue';
import { useChristmasTimeline } from './composables/useChristmasTimeline';
import { renderProfiles } from './composables/quality-controller';
import { provideRenderQuality } from './composables/useRenderQuality';
import type { ChristmasCardContent } from './types';

const props = defineProps<{
  content: ChristmasCardContent;
}>();

const route = useRoute();
const floatingMemories = shallowRef<typeof import('./components/FloatingMemories.vue').default>();
const memoryLoadFailed = ref(false);
const MemoryGallery = defineAsyncComponent(() => import('./components/MemoryGallery.vue'));
const reducedMotion = ref(false);
const isTabHidden = ref(false);
const hasAutoStarted = ref(false);
const quality = provideRenderQuality(() => hasAutoStarted.value && !isTabHidden.value && !reducedMotion.value);
const treeRef = ref<InstanceType<typeof ChristmasTree> | null>(null);
const musicRef = ref<InstanceType<typeof MusicControl> | null>(null);

const spiralHead = ref<{ x: number; y: number; active: boolean }>({
  x: 0.5,
  y: 0.5,
  active: false,
});
const burstTrigger = ref<{ x: number; y: number; key: number } | null>(null);

const {
  scene,
  metrics,
  startLightingSequence,
  openBookWithCamera,
  closeBookWithCamera,
  goToScene,
  replay,
  setPaused,
  dispose,
} = useChristmasTimeline({
  reducedMotion: () => reducedMotion.value,
  decorationInterval: () => renderProfiles[quality.value].decorationInterval,
});

const isReceded = computed(() => scene.value === 'gallery' || scene.value === 'memory-space');
const cameraWorldStyle = computed(() => {
  const { xPercent, yPercent, scale } = metrics.value.camera;
  return {
    transform: `translate3d(${xPercent.toFixed(2)}%, ${yPercent.toFixed(2)}%, 0) scale(${scale.toFixed(4)})`,
    opacity: isReceded.value ? 0.14 : 1,
  };
});

const showMerryTitle = computed(
  () => scene.value === 'title-reveal' || scene.value === 'book-ready',
);

const showBaseBook = computed(
  () => scene.value === 'book-ready' || scene.value === 'book-zoom',
);

const showOpenBook = computed(
  () => scene.value === 'book-opening' || scene.value === 'letter-reading',
);
const showTreeBottomActions = computed(
  () =>
    scene.value !== 'book-zoom' &&
    !showOpenBook.value &&
    scene.value !== 'gallery' &&
    scene.value !== 'memory-space',
);
const isMusicPlaying = computed(() => Boolean(musicRef.value?.isPlaying));
const showCreateCardButton = computed(() => !route.path.startsWith('/cards/'));
const hasAlbum = computed(() => props.content.memories.length > 0);

let fallbackTimer: number | null = null;

async function beginAutoExperience() {
  if (hasAutoStarted.value) return;
  hasAutoStarted.value = true;
  if (fallbackTimer !== null) {
    clearTimeout(fallbackTimer);
    fallbackTimer = null;
  }
  startLightingSequence();
  await musicRef.value?.play();
}

function handleTreeLoaded() {
  void beginAutoExperience();
}

function handleReplay() {
  spiralHead.value = { x: 0.5, y: 0.5, active: false };
  replay();
}

function handleSpiralHead(point: { x: number; y: number; active: boolean }) {
  spiralHead.value = point;
}

function handleOpenBook() {
  if (scene.value === 'book-ready') {
    openBookWithCamera();
  }
}

watch(scene, (next, prev) => {
  if (next === 'memory-space' && !floatingMemories.value) {
    memoryLoadFailed.value = false;
    void import('./components/FloatingMemories.vue').then(({ default: component }) => {
      floatingMemories.value = component;
    }).catch(() => { memoryLoadFailed.value = true; });
  }
  if (next === 'star-glow' && prev === 'tree-lighting') {
    const center = treeRef.value?.getStarViewportCenter() ?? {
      x: 0.5,
      y: 0.22,
    };
    burstTrigger.value = {
      x: center.x,
      y: center.y,
      key: Date.now(),
    };
  }
});

let motionQuery: MediaQueryList | null = null;

function updateReducedMotion() {
  reducedMotion.value = Boolean(motionQuery?.matches);
}

function handleVisibilityChange() {
  isTabHidden.value = document.hidden;
  setPaused(document.hidden);
}

onMounted(() => {
  if (typeof window !== 'undefined' && window.matchMedia) {
    motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    updateReducedMotion();
    motionQuery.addEventListener('change', updateReducedMotion);
  }
  document.addEventListener('visibilitychange', handleVisibilityChange);
  handleVisibilityChange();
  fallbackTimer = window.setTimeout(() => {
    void beginAutoExperience();
  }, 450);
});

onBeforeUnmount(() => {
  if (fallbackTimer !== null) clearTimeout(fallbackTimer);
  motionQuery?.removeEventListener('change', updateReducedMotion);
  document.removeEventListener('visibilitychange', handleVisibilityChange);
  dispose();
});
</script>

<template>
  <main class="christmas-experience" :class="{ 'is-tab-hidden': isTabHidden }" :data-christmas-scene="scene" :data-render-quality="quality" aria-label="Thiệp Giáng sinh">
    <!-- Fixed Background Layer -->
    <div class="bg-base" aria-hidden="true" />
    <div class="bg-grain" aria-hidden="true" />
    <div class="bg-vignette" aria-hidden="true" />

    <!-- Fixed Background Snow -->
    <SnowCanvas
      v-if="!isReceded"
      mode="back"
      :paused="isTabHidden"
      :reduced-motion="reducedMotion"
    />

    <!-- Unified Camera World: Tree, Star, Spiral Light, Gifts & Closed Book -->
    <div class="camera-viewport" :class="{ 'is-receded': isReceded }">
      <div class="camera-world" :style="cameraWorldStyle">
        <ChristmasTree
          ref="treeRef"
          :scene="scene"
          :metrics="metrics"
          :reduced-motion="reducedMotion"
          @tree-loaded="handleTreeLoaded"
          @spiral-head="handleSpiralHead"
        >
          <template #tree-title>
            <MerryChristmasTitle
              :visible="showMerryTitle"
              :dimmed="scene === 'book-zoom' || showOpenBook"
            />
          </template>
          <template #base-book>
            <Transition name="book-appear">
              <div
                v-if="showBaseBook"
                class="base-book-anchor"
                :class="{ 'is-zooming': scene === 'book-zoom' }"
              >
                <button
                  type="button"
                  class="base-book-btn"
                  :aria-label="props.content.recipientName.trim() ? `Mở thiệp gửi ${props.content.recipientName}` : 'Mở thiệp Giáng sinh'"
                  @click="handleOpenBook"
                >
                  <span class="base-book-aura" aria-hidden="true" />
                  <span class="base-book-cover">
                    <span class="base-book-spine" aria-hidden="true" />
                    <span class="base-book-border">
                      <span class="base-book-star">✦</span>
                      <span class="base-book-label">
                        <span>Merry</span>
                        <span>Christmas</span>
                      </span>
                    </span>
                  </span>
                </button>
                <span
                  v-if="scene === 'book-ready'"
                  class="base-book-hint"
                >
                  Chạm để mở lời chúc
                </span>
              </div>
            </Transition>
          </template>
        </ChristmasTree>
      </div>
    </div>

    <!-- Fixed Foreground Snow & Gold Dust -->
    <SnowCanvas
      v-if="!isReceded"
      mode="front"
      :paused="isTabHidden"
      :reduced-motion="reducedMotion"
      :emitter-point="spiralHead"
      :burst-trigger="burstTrigger"
    />

    <!-- Fixed Four-Corner Pine, Ornament, Reindeer & Gift Decorations -->
    <ChristmasCornerDecorations
      :scene="scene"
      :elapsed-seconds="metrics.elapsedSeconds"
      :reduced-motion="reducedMotion"
    />

    <!-- Background audio controller (headless, no corner button) -->
    <MusicControl
      ref="musicRef"
      :music-url="props.content.musicUrl"
      :show-button="false"
    />

    <!-- Bottom-center icon-only Replay & Music controls below the tree -->
    <Transition name="scene-fade">
      <div
        v-if="showTreeBottomActions"
        class="tree-bottom-actions"
        role="group"
        aria-label="Điều khiển thiệp"
      >
        <button
          type="button"
          class="tree-icon-btn"
          aria-label="Tải lại hiệu ứng cây thông"
          title="Tải lại"
          @click="handleReplay"
        >
          <RotateCcw :size="17" :stroke-width="1.9" aria-hidden="true" />
        </button>

        <button
          v-if="props.content.musicUrl"
          type="button"
          data-music-toggle
          class="tree-icon-btn"
          :class="{ 'is-playing': isMusicPlaying }"
          :aria-label="isMusicPlaying ? 'Tắt nhạc Giáng sinh' : 'Bật nhạc Giáng sinh'"
          :title="isMusicPlaying ? 'Tắt nhạc' : 'Bật nhạc'"
          @click="musicRef?.toggle()"
        >
          <Volume2
            v-if="isMusicPlaying"
            :size="17"
            :stroke-width="1.9"
            aria-hidden="true"
          />
          <VolumeX
            v-else
            :size="17"
            :stroke-width="1.9"
            aria-hidden="true"
          />
        </button>

        <RouterLink
          v-if="showCreateCardButton"
          to="/cards/new/christmas-01"
          class="tree-create-btn"
        >
          <PenLine :size="15" :stroke-width="1.9" aria-hidden="true" />
          <span>Tạo thiệp</span>
        </RouterLink>
      </div>
    </Transition>

    <!-- Scene 7 & 8: Open Greeting Book (seamless physical open from zoomed card) -->
    <GreetingBook
      v-if="showOpenBook"
      :greeting-title="props.content.greetingTitle"
      :recipient-name="props.content.recipientName"
      :sender-name="props.content.senderName"
      :message="props.content.message"
      :cover-photos="props.content.coverPhotos"
      :next-label="hasAlbum ? 'Mở album kỷ niệm' : 'Xem lời chúc bay 3D'"
      :mode="scene === 'book-opening' ? 'opening' : 'opened'"
      :reduced-motion="reducedMotion"
      @next="goToScene(hasAlbum ? 'gallery' : 'memory-space')"
      @close="closeBookWithCamera"
    />

    <!-- Scene D: Scrapbook Memory Gallery -->
    <Transition name="scene-fade">
      <MemoryGallery
        v-if="scene === 'gallery'"
        :memories="props.content.memories"
        :recipient-name="props.content.recipientName"
        :paused="isTabHidden"
        :reduced-motion="reducedMotion"
        @back="goToScene('letter-reading')"
        @next="goToScene('memory-space')"
      />
    </Transition>

    <!-- Scene E: Floating 3D Memory Space -->
    <Transition name="scene-fade">
      <component
        :is="floatingMemories"
        v-if="scene === 'memory-space' && floatingMemories"
        :memories="props.content.memories"
        :floating-messages="props.content.floatingMessages"
        :back-label="hasAlbum ? 'Quay lại album ảnh' : 'Quay lại thiệp'"
        :reduced-motion="reducedMotion"
        @back="goToScene(hasAlbum ? 'gallery' : 'letter-reading')"
        @replay="handleReplay"
      />
      <section v-else-if="scene === 'memory-space'" class="memory-loading">
        <p role="status">{{ memoryLoadFailed ? 'Chưa tải được không gian lời chúc.' : 'Đang mở lời chúc bay 3D…' }}</p>
        <button type="button" @click="goToScene(hasAlbum ? 'gallery' : 'letter-reading')">
          {{ hasAlbum ? 'Quay lại album ảnh' : 'Quay lại thiệp' }}
        </button>
      </section>
    </Transition>
  </main>
</template>

<style scoped>
.christmas-experience {
  position: relative;
  width: 100%;
  min-height: 100dvh;
  overflow: hidden;
  background-color: #350b1b;
  color: #fff4e0;
  font-family: "Be Vietnam Pro", sans-serif;
}

.memory-loading {
  position: fixed;
  inset: 0;
  z-index: 27;
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 12px;
  background: rgba(22, 4, 12, 0.92);
}

.memory-loading button {
  border: 1px solid rgba(255, 244, 224, 0.5);
  border-radius: 999px;
  padding: 8px 16px;
}

.is-tab-hidden :deep(*),
.is-receded :deep(*) {
  animation-play-state: paused;
}

@media (max-width: 767px) {
  .tree-bottom-actions :deep(button),
  .tree-bottom-actions :deep(a) {
    -webkit-backdrop-filter: blur(4px);
    backdrop-filter: blur(4px);
  }
}

.bg-base {
  position: fixed;
  inset: 0;
  z-index: 0;
  background:
    radial-gradient(ellipse at 50% 48%, rgba(169, 29, 58, 0.36) 0%, rgba(104, 15, 38, 0.38) 38%, rgba(53, 11, 27, 0.95) 78%),
    radial-gradient(circle at 20% 20%, rgba(212, 59, 82, 0.14) 0%, transparent 45%),
    radial-gradient(circle at 82% 78%, rgba(35, 75, 61, 0.22) 0%, transparent 50%),
    #260713;
}

.bg-grain {
  position: fixed;
  inset: 0;
  z-index: 1;
  pointer-events: none;
  opacity: 0.16;
  background-image: radial-gradient(rgba(255, 240, 188, 0.22) 0.55px, transparent 0.65px);
  background-size: 7px 7px;
}

.bg-vignette {
  position: fixed;
  inset: 0;
  z-index: 1;
  pointer-events: none;
  box-shadow: inset 0 0 150px rgba(10, 2, 5, 0.85);
}

.camera-viewport {
  position: fixed;
  inset: 0;
  z-index: 5;
  overflow: hidden;
  pointer-events: none;
}

.camera-world {
  width: 100%;
  height: 100%;
  transform-origin: 50% 50%;
  will-change: transform, opacity;
  transition: opacity 0.8s ease;
}

/* Closed book anchored proportionally on lower-center foliage above the gift boxes */
.base-book-anchor {
  position: absolute;
  bottom: 17%;
  left: 50%;
  transform: translateX(-50%) rotate(-3.5deg);
  z-index: 14;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  width: 100%;
  pointer-events: none;
}

.base-book-btn {
  position: relative;
  width: 17%;
  aspect-ratio: 3 / 4;
  padding: 0;
  border: none;
  background: transparent;
  cursor: pointer;
  pointer-events: auto;
  transition: transform 1.05s cubic-bezier(0.22, 1, 0.36, 1);
}

.base-book-btn:hover {
  transform: translateY(-3px) scale(1.04);
}

.base-book-anchor.is-zooming .base-book-btn {
  transform: scale(1.92) rotate(3.5deg);
}

@media (max-width: 767px) {
  .base-book-anchor.is-zooming .base-book-btn {
    transform: scale(1.78) rotate(3.5deg);
  }
}

.base-book-aura {
  position: absolute;
  inset: -26%;
  border-radius: 50%;
  background: radial-gradient(
    circle,
    rgba(255, 240, 188, 0.72) 0%,
    rgba(234, 203, 134, 0.32) 45%,
    transparent 74%
  );
  animation: bookPulse 2.6s ease-in-out infinite;
  pointer-events: none;
}

.base-book-cover {
  position: relative;
  display: flex;
  width: 100%;
  height: 100%;
  border-radius: 2px 5px 5px 2px;
  background:
    radial-gradient(circle at 30% 25%, rgba(255, 110, 120, 0.32), transparent 55%),
    linear-gradient(145deg, #d1223d 0%, #991127 58%, #6e0a1a 100%);
  border: 1px solid rgba(255, 224, 130, 0.85);
  box-shadow:
    0 12px 28px rgba(8, 2, 5, 0.72),
    0 0 18px rgba(255, 200, 90, 0.32),
    inset 0 0 14px rgba(255, 190, 120, 0.16);
  padding: 5px 5px 5px 9px;
}

.base-book-spine {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 3px;
  width: 4px;
  background: linear-gradient(90deg, rgba(234, 203, 134, 0.45), rgba(0, 0, 0, 0.35));
}

.base-book-border {
  container-type: inline-size;
  width: 100%;
  height: 100%;
  border: 1px solid rgba(255, 226, 138, 0.72);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  padding-inline: 4px;
  color: #ffe680;
  text-shadow: 0 0 10px rgba(255, 210, 80, 0.65);
}

.base-book-star {
  font-size: 26cqw;
  line-height: 1;
  color: #ffe680;
  margin-bottom: 3cqw;
}

.base-book-label {
  display: flex;
  flex-direction: column;
  align-items: center;
  font-family: "Dancing Script", "Playfair Display Variable", Georgia, serif;
  font-size: 27.5cqw;
  font-weight: 700;
  line-height: 1.06;
  color: #ffffff;
  text-shadow: 0 1px 6px rgba(0, 0, 0, 0.55), 0 0 8px rgba(255, 255, 255, 0.45);
}

.base-book-hint {
  white-space: nowrap;
  padding: 3px 10px;
  border-radius: 999px;
  background: rgba(34, 8, 18, 0.82);
  border: 1px solid rgba(234, 203, 134, 0.55);
  color: #fff0bc;
  font-size: clamp(0.56rem, 1.5vw, 0.68rem);
  font-weight: 500;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.45);
  pointer-events: none;
  animation: hintFloat 2.2s ease-in-out infinite;
}

@keyframes bookPulse {
  0%, 100% {
    opacity: 0.65;
    transform: scale(0.95);
  }
  50% {
    opacity: 1;
    transform: scale(1.12);
  }
}

@keyframes hintFloat {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-3px); }
}

.replay-pill {
  position: fixed;
  top: max(16px, env(safe-area-inset-top));
  left: max(16px, env(safe-area-inset-left));
  z-index: 60;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 40px;
  padding: 0 14px;
  border-radius: 999px;
  border: 1px solid rgba(255, 244, 224, 0.28);
  background: rgba(34, 8, 18, 0.65);
  backdrop-filter: blur(10px);
  color: #fff4e0;
  font-size: 0.8rem;
  font-weight: 500;
  transition: background 0.2s ease, border-color 0.2s ease;
}

.replay-pill:hover {
  background: rgba(65, 16, 34, 0.82);
  border-color: rgba(255, 240, 188, 0.6);
}

.idle-cta-wrap {
  position: fixed;
  bottom: max(26px, env(safe-area-inset-bottom));
  left: 50%;
  transform: translateX(-50%);
  z-index: 30;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  width: max-content;
  max-width: calc(100vw - 32px);
}

.idle-recipient {
  margin: 0;
  font-size: 0.88rem;
  color: rgba(255, 244, 224, 0.86);
  text-shadow: 0 2px 10px rgba(0, 0, 0, 0.65);
}

.idle-recipient strong {
  color: #fff0bc;
  font-weight: 600;
}

.start-tree-btn {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  height: 50px;
  padding: 0 28px;
  border-radius: 999px;
  border: 1px solid rgba(255, 240, 188, 0.68);
  background: linear-gradient(135deg, rgba(169, 29, 58, 0.92), rgba(112, 16, 38, 0.96));
  color: #fff4e0;
  font-size: 0.95rem;
  font-weight: 600;
  letter-spacing: 0.02em;
  box-shadow:
    0 12px 32px rgba(0, 0, 0, 0.5),
    0 0 28px rgba(234, 203, 134, 0.28);
  transition: transform 0.2s ease, box-shadow 0.25s ease;
}

.start-tree-btn:hover {
  transform: translateY(-2px);
  box-shadow:
    0 16px 38px rgba(0, 0, 0, 0.55),
    0 0 36px rgba(255, 240, 188, 0.42);
}

.book-appear-enter-active,
.book-appear-leave-active {
  transition: opacity 0.65s ease, transform 0.65s cubic-bezier(0.22, 1, 0.36, 1);
}
.book-appear-enter-from,
.book-appear-leave-to {
  opacity: 0;
  transform: translateX(-50%) scale(0.84);
}

.book-open-fade-enter-active,
.book-open-fade-leave-active {
  transition: opacity 0.4s ease;
}
.book-open-fade-enter-from,
.book-open-fade-leave-to {
  opacity: 0;
}

.scene-fade-enter-active,
.scene-fade-leave-active {
  transition: opacity 0.65s ease;
}
.scene-fade-enter-from,
.scene-fade-leave-to {
  opacity: 0;
}

.tree-bottom-actions {
  position: fixed;
  bottom: max(14px, env(safe-area-inset-bottom));
  left: 50%;
  transform: translateX(-50%);
  z-index: 60;
  display: flex;
  align-items: center;
  gap: 10px;
}

.tree-icon-btn {
  width: 38px;
  height: 38px;
  padding: 0;
  border-radius: 999px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid rgba(234, 203, 134, 0.42);
  background: rgba(34, 8, 18, 0.72);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  color: #fff0bc;
  cursor: pointer;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.42);
  transition:
    transform 0.2s ease,
    border-color 0.2s ease,
    background 0.2s ease,
    box-shadow 0.2s ease;
}

.tree-icon-btn:hover {
  transform: translateY(-1px);
  border-color: rgba(255, 240, 188, 0.85);
  background: rgba(74, 14, 34, 0.85);
}

.tree-icon-btn:active {
  transform: scale(0.95);
}

.tree-icon-btn.is-playing {
  border-color: rgba(255, 240, 188, 0.78);
  box-shadow:
    0 6px 20px rgba(0, 0, 0, 0.45),
    0 0 14px rgba(234, 203, 134, 0.26);
}

.tree-create-btn {
  height: 38px;
  padding: 0 15px;
  border-radius: 999px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  border: 1px solid rgba(255, 240, 188, 0.62);
  background: linear-gradient(135deg, rgba(169, 29, 58, 0.9), rgba(112, 18, 42, 0.94));
  color: #fff4e0;
  text-decoration: none;
  font-size: 0.84rem;
  font-weight: 600;
  white-space: nowrap;
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  box-shadow:
    0 6px 18px rgba(0, 0, 0, 0.42),
    0 0 14px rgba(234, 203, 134, 0.18);
  transition:
    transform 0.2s ease,
    border-color 0.2s ease,
    box-shadow 0.2s ease;
}

.tree-create-btn:hover {
  transform: translateY(-1px);
  border-color: #fff0bc;
  box-shadow:
    0 8px 22px rgba(0, 0, 0, 0.5),
    0 0 18px rgba(255, 240, 188, 0.28);
}

@media (max-width: 480px) {
  .replay-label {
    display: none;
  }
  .replay-pill {
    width: 40px;
    padding: 0;
    justify-content: center;
  }
}
</style>
