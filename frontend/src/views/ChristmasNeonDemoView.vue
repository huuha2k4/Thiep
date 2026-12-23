<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { getMusicOption } from '../services/music';
import ChristmasNeonTemplate from '../templates/christmas/christmas-neon/ChristmasNeonTemplate.vue';
import { christmasNeonDemoData } from '../templates/christmas/christmas-neon/demo-data';
import type { ChristmasNeonContent, ChristmasNeonShare } from '../templates/christmas/christmas-neon/types';

const route = useRoute();
const variant = computed<'pink' | 'ice'>(() => (route.meta.variant === 'ice' ? 'ice' : 'pink'));

const encoded = computed(() => typeof route.query.d === 'string' ? route.query.d : '');
const shared = computed(() => {
  if (!encoded.value) return null;
  try {
    const base64 = encoded.value.replace(/-/g, '+').replace(/_/g, '/');
    const binary = atob(base64);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes)) as Partial<ChristmasNeonShare & { musicUrl: string }> | null;
  } catch {
    return null;
  }
});

const musicKey = computed(() => typeof shared.value?.musicKey === 'string' ? shared.value.musicKey : '');
const musicUrl = ref<string>();
watch(musicKey, async (key, _, onCleanup) => {
  musicUrl.value = undefined;
  if (!key) return;
  const request = new AbortController();
  onCleanup(() => request.abort());
  const track = await getMusicOption(key, request.signal).catch(() => undefined);
  if (!request.signal.aborted) musicUrl.value = track?.previewUrl;
}, { immediate: true });

const resolvedContent = computed<ChristmasNeonContent>(() => {
  if (!encoded.value) return christmasNeonDemoData;
  const parsed = shared.value;
  const legacyMusic = !musicKey.value && parsed?.musicUrl === 'default' ? christmasNeonDemoData.musicUrl : undefined;
  return {
    recipientLine: parsed?.recipientLine || christmasNeonDemoData.recipientLine,
    greetingTitle: parsed?.greetingTitle || christmasNeonDemoData.greetingTitle,
    messageLines: Array.isArray(parsed?.messageLines) && parsed.messageLines.length
      ? parsed.messageLines
      : christmasNeonDemoData.messageLines,
    giftWishes: Array.isArray(parsed?.giftWishes) && parsed.giftWishes.length
      ? parsed.giftWishes
      : christmasNeonDemoData.giftWishes,
    musicUrl: musicUrl.value ?? legacyMusic,
  };
});
</script>

<template>
  <ChristmasNeonTemplate :content="resolvedContent" :variant="variant" />
</template>
