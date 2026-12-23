<script setup lang="ts">
import { Volume2, VolumeX } from '@lucide/vue';
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import christmasWaltzUrl from '../assets/christmas-waltz.wav';

const props = withDefaults(
  defineProps<{
    musicUrl?: string;
    showButton?: boolean;
  }>(),
  {
    showButton: true,
  },
);

const audioRef = ref<HTMLAudioElement | null>(null);
const isPlaying = ref(false);
const hasError = ref(false);
const useFallback = ref(false);
let userPaused = false;
let playInFlight: Promise<boolean> | null = null;

const effectiveSrc = computed(() =>
  useFallback.value ? christmasWaltzUrl : props.musicUrl,
);

function removeUnlockListeners() {
  window.removeEventListener('pointerdown', handleFirstInteraction, true);
  window.removeEventListener('keydown', handleFirstInteraction, true);
  window.removeEventListener('touchstart', handleFirstInteraction, true);
  window.removeEventListener('touchend', handleFirstInteraction, true);
  window.removeEventListener('click', handleFirstInteraction, true);
}

function bindUnlockListeners() {
  window.addEventListener('pointerdown', handleFirstInteraction, true);
  window.addEventListener('keydown', handleFirstInteraction, true);
  window.addEventListener('touchstart', handleFirstInteraction, true);
  window.addEventListener('touchend', handleFirstInteraction, true);
  window.addEventListener('click', handleFirstInteraction, true);
}

async function handleFirstInteraction(event: Event) {
  const target = event.target as HTMLElement | null;
  if (target?.closest('.music-btn, [data-music-toggle]')) return;
  if (!userPaused && !isPlaying.value) {
    const started = await play();
    if (started) removeUnlockListeners();
  } else {
    removeUnlockListeners();
  }
}

async function play(): Promise<boolean> {
  if (!effectiveSrc.value || hasError.value) return false;
  if (isPlaying.value) return true;
  if (playInFlight) return playInFlight;

  const audio = audioRef.value;
  if (!audio) return false;

  playInFlight = (async () => {
    try {
      audio.volume = 0.52;
      await audio.play();
      userPaused = false;
      isPlaying.value = true;
      removeUnlockListeners();
      return true;
    } catch {
      isPlaying.value = false;
      return false;
    } finally {
      playInFlight = null;
    }
  })();

  return playInFlight;
}

function pause() {
  const audio = audioRef.value;
  if (!audio) return;
  userPaused = true;
  audio.pause();
  isPlaying.value = false;
  removeUnlockListeners();
}

async function toggle() {
  if (isPlaying.value) {
    pause();
  } else {
    userPaused = false;
    await play();
  }
}

function handleError() {
  if (!useFallback.value && props.musicUrl && props.musicUrl !== christmasWaltzUrl) {
    useFallback.value = true;
    hasError.value = false;
    if (!userPaused) {
      void play();
    }
    return;
  }
  hasError.value = true;
  isPlaying.value = false;
}

watch(
  () => props.musicUrl,
  () => {
    useFallback.value = false;
    hasError.value = false;
    isPlaying.value = false;
    userPaused = false;
    if (props.musicUrl) {
      void play().then((started) => {
        if (!started && !userPaused) bindUnlockListeners();
      });
    }
  },
);

onMounted(async () => {
  if (!effectiveSrc.value) return;
  const started = await play();
  if (!started && !userPaused) {
    bindUnlockListeners();
  }
});

onBeforeUnmount(() => {
  removeUnlockListeners();
  const audio = audioRef.value;
  if (audio) {
    audio.pause();
    audio.src = '';
  }
});

defineExpose({
  play,
  pause,
  toggle,
  isPlaying,
});
</script>

<template>
  <div v-if="effectiveSrc && !hasError" class="music-control">
    <audio
      ref="audioRef"
      :src="effectiveSrc"
      loop
      preload="auto"
      @error="handleError"
    />
    <button
      v-if="showButton"
      type="button"
      class="music-btn"
      :class="{ 'is-playing': isPlaying }"
      :aria-label="isPlaying ? 'Tắt nhạc Giáng sinh' : 'Bật nhạc Giáng sinh'"
      :title="isPlaying ? 'Tắt nhạc' : 'Bật nhạc'"
      @click="toggle"
    >
      <Volume2 v-if="isPlaying" :size="18" :stroke-width="1.8" />
      <VolumeX v-else :size="18" :stroke-width="1.8" />
      <span class="music-label">{{ isPlaying ? 'Nhạc đang phát' : 'Bật nhạc' }}</span>
    </button>
  </div>
</template>

<style scoped>
.music-control {
  position: fixed;
  top: max(16px, env(safe-area-inset-top));
  right: max(16px, env(safe-area-inset-right));
  z-index: 60;
}

.music-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 40px;
  padding: 0 14px;
  border-radius: 999px;
  border: 1px solid rgba(234, 203, 134, 0.35);
  background: rgba(34, 8, 18, 0.65);
  backdrop-filter: blur(10px);
  color: #fff4e0;
  font-size: 0.8rem;
  font-weight: 500;
  letter-spacing: 0.01em;
  transition: background 0.25s ease, border-color 0.25s ease, transform 0.2s ease;
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.32);
}

.music-btn:hover {
  background: rgba(65, 16, 34, 0.82);
  border-color: rgba(255, 240, 188, 0.65);
}

.music-btn:active {
  transform: scale(0.97);
}

.music-btn.is-playing {
  border-color: rgba(234, 203, 134, 0.65);
  box-shadow: 0 0 18px rgba(234, 203, 134, 0.22), 0 6px 20px rgba(0, 0, 0, 0.32);
}

@media (max-width: 480px) {
  .music-label {
    display: none;
  }
  .music-btn {
    width: 40px;
    padding: 0;
    justify-content: center;
  }
}
</style>
