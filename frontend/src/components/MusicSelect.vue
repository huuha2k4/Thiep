<script setup lang="ts">
import { ChevronDown } from '@lucide/vue';
import { computed, onBeforeUnmount, onMounted, ref, useId } from 'vue';
import type { MusicOption } from '../services/music';

const props = defineProps<{
  options: MusicOption[];
  disabled?: boolean;
}>();
const musicKey = defineModel<string>({ required: true });
const open = ref(false);
const container = ref<HTMLElement | null>(null);
const trigger = ref<HTMLButtonElement | null>(null);
const optionsId = useId();
const noMusic = 'Không phát nhạc';
const selectedLabel = computed(() => {
  if (!musicKey.value) return noMusic;
  return props.options.find(({ key }) => key === musicKey.value)?.label ?? 'Bản nhạc đã lưu hiện chưa có trong thư viện';
});

function dismissOutside(event: Event) {
  if (event.target instanceof Node && !container.value?.contains(event.target)) open.value = false;
}

function dismissOnBlur(event: FocusEvent) {
  if (event.relatedTarget instanceof Node && !container.value?.contains(event.relatedTarget)) open.value = false;
}

function close() {
  open.value = false;
  trigger.value?.focus();
}

function select(key: string) {
  musicKey.value = key;
  close();
}

onMounted(() => document.addEventListener('pointerdown', dismissOutside));
onBeforeUnmount(() => document.removeEventListener('pointerdown', dismissOutside));
</script>

<template>
  <div ref="container" class="music-select" @focusout="dismissOnBlur" @keydown.escape="open && close()">
    <button
      ref="trigger"
      type="button"
      class="music-trigger"
      :disabled="disabled"
      :aria-expanded="open"
      :aria-controls="open ? optionsId : undefined"
      :aria-label="`Nhạc nền: ${selectedLabel}`"
      :title="selectedLabel"
      @click="open = !open"
    >
      <span>{{ selectedLabel }}</span>
      <ChevronDown :size="16" aria-hidden="true" />
    </button>
    <div v-if="open" :id="optionsId" class="music-options" role="group" aria-label="Các bài nhạc nền">
      <button type="button" :aria-pressed="!musicKey" @click="select('')">{{ noMusic }}</button>
      <button
        v-for="track in options"
        :key="track.key"
        type="button"
        :title="track.label"
        :aria-pressed="track.key === musicKey"
        @click="select(track.key)"
      >
        {{ track.label }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.music-select {
  position: relative;
  min-width: 0;
  width: 100%;
}

.music-trigger,
.music-options {
  box-sizing: border-box;
  width: 100%;
  border: 1px solid #dfd3c8;
  border-radius: 10px;
  background: #fffdfb;
  color: #211517;
  font-size: 0.92rem;
}

.music-trigger {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 42px;
  padding: 10px 13px;
  text-align: start;
  cursor: pointer;
}

.music-trigger:disabled {
  cursor: default;
  opacity: 0.65;
}

.music-trigger:focus-visible,
.music-trigger[aria-expanded="true"] {
  border-color: #781326;
  box-shadow: 0 0 0 3px rgba(120, 19, 38, 0.1);
}

.music-trigger svg {
  flex: none;
}

.music-options {
  position: absolute;
  inset-inline: 0;
  top: calc(100% + 4px);
  z-index: 2;
  max-height: 14rem;
  overflow: auto;
  padding: 4px;
  box-shadow: 0 8px 18px rgba(33, 21, 23, 0.1);
}

.music-options button {
  display: block;
  width: 100%;
  padding: 8px;
  border-radius: 6px;
  text-align: start;
  cursor: pointer;
}

.music-trigger span,
.music-options button {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.music-options button:hover,
.music-options button:focus-visible,
.music-options button[aria-pressed="true"] {
  background: #f8ecee;
  color: #781326;
}
</style>
