<script setup lang="ts">
import { ArrowLeft, LoaderCircle } from '@lucide/vue';
import { onMounted, ref, watch } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import { getPublicCard } from '../services/cards';
import ChristmasTemplate from '../templates/christmas/christmas-01/ChristmasTemplate.vue';
import christmasWaltzUrl from '../templates/christmas/christmas-01/assets/christmas-waltz.mp3';
import type { ChristmasCardContent } from '../templates/christmas/christmas-01/types';
import { authError } from '../utils/auth-form';

const route = useRoute();
const loading = ref(true);
const error = ref('');
const cardContent = ref<ChristmasCardContent | null>(null);

async function loadPublicCard(slug: string) {
  loading.value = true;
  error.value = '';
  cardContent.value = null;
  try {
    const data = await getPublicCard(slug);
    cardContent.value = {
      senderName: data.content.senderName,
      recipientName: data.content.recipientName,
      greetingTitle: data.content.greetingTitle,
      message: data.content.message,
      coverPhotos: data.content.coverPhotos.map(({ url, caption }) => ({ url, caption })),
      memories: data.content.memories.map(({ url, caption }) => ({ url, caption })),
      floatingMessages: data.content.floatingMessages,
      musicUrl: data.content.musicUrl || christmasWaltzUrl,
    };
  } catch (cause) {
    error.value = authError(cause);
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  const slug = String(route.params.slug ?? '');
  if (slug) void loadPublicCard(slug);
});

watch(
  () => route.params.slug,
  (nextSlug) => {
    const slug = String(nextSlug ?? '');
    if (slug) void loadPublicCard(slug);
  },
);
</script>

<template>
  <ChristmasTemplate v-if="cardContent" :content="cardContent" />

  <div v-else class="public-state">
    <div v-if="loading" class="public-card-box">
      <LoaderCircle class="spinner" :size="28" />
      <p>Đang mở thiệp Giáng sinh…</p>
    </div>

    <div v-else class="public-card-box">
      <h1>Không thể mở thiệp</h1>
      <p>{{ error || 'Liên kết thiệp không tồn tại hoặc chưa được xuất bản.' }}</p>
      <RouterLink to="/" class="public-home-link">
        <ArrowLeft :size="16" />
        <span>Về trang chủ Thiệp</span>
      </RouterLink>
    </div>
  </div>
</template>

<style scoped>
.public-state {
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: 24px;
  background: radial-gradient(circle at 50% 35%, #5c1022 0%, #24060d 100%);
  color: #fff6ea;
  font-family: 'Be Vietnam Pro', system-ui, sans-serif;
}

.public-card-box {
  max-width: 440px;
  width: 100%;
  padding: 32px 28px;
  border-radius: 18px;
  background: rgba(34, 6, 13, 0.84);
  border: 1px solid rgba(234, 203, 134, 0.28);
  text-align: center;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.45);
}

.public-card-box h1 {
  margin: 0 0 10px;
  font-family: 'Playfair Display Variable', 'Playfair Display', Georgia, serif;
  font-size: 1.65rem;
  color: #fff0bc;
}

.public-card-box p {
  margin: 0;
  color: rgba(255, 244, 224, 0.85);
  line-height: 1.6;
}

.public-home-link {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin-top: 22px;
  padding: 10px 18px;
  border-radius: 999px;
  background: #fff2de;
  color: #4f0c1a;
  text-decoration: none;
  font-weight: 600;
  font-size: 0.9rem;
}

.spinner {
  margin: 0 auto 12px;
  color: #eacb86;
  animation: spin 0.9s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
