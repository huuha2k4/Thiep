<script setup lang="ts">
import { ArrowLeft, Copy, ExternalLink, Eye, Music, Plus, Sparkles, X } from '@lucide/vue';
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import MusicSelect from '../components/MusicSelect.vue';
import { listMusicOptions, type MusicOption } from '../services/music';
import { christmasNeonDemoData } from '../templates/christmas/christmas-neon/demo-data';
import type { ChristmasNeonContent, ChristmasNeonShare } from '../templates/christmas/christmas-neon/types';

const route = useRoute();
const ChristmasNeonTemplate = defineAsyncComponent(() => import('../templates/christmas/christmas-neon/ChristmasNeonTemplate.vue'));
const variant = computed<'pink' | 'ice'>(() => (route.meta.variant === 'ice' ? 'ice' : 'pink'));
const templateTitle = computed(() => (variant.value === 'ice' ? 'Cây thông Noel 2' : 'Cây thông Neon'));

const previewOpen = ref(false);
const musicPreview = ref<HTMLAudioElement | null>(null);
const notice = ref('');
const newWish = ref('');
const musicOptions = ref<MusicOption[]>([]);
const musicLoading = ref(true);
const musicError = ref(false);

const form = reactive({
  recipientLine: christmasNeonDemoData.recipientLine,
  greetingTitle: christmasNeonDemoData.greetingTitle,
  messageText: christmasNeonDemoData.messageLines.join('\n'),
  giftWishes: [...christmasNeonDemoData.giftWishes],
  musicKey: '',
});

const selectedTrack = computed(() => musicOptions.value.find(({ key }) => key === form.musicKey));
const shareContent = computed<ChristmasNeonShare>(() => ({
  recipientLine: form.recipientLine.trim() || christmasNeonDemoData.recipientLine,
  greetingTitle: form.greetingTitle.trim() || christmasNeonDemoData.greetingTitle,
  messageLines: form.messageText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean),
  giftWishes: form.giftWishes.map((w) => w.trim()).filter(Boolean),
  musicKey: selectedTrack.value?.key,
}));

const previewContent = computed<ChristmasNeonContent>(() => ({
  ...shareContent.value,
  musicUrl: selectedTrack.value?.previewUrl,
}));

const sharePath = computed(() => {
  const bytes = new TextEncoder().encode(JSON.stringify(shareContent.value));
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  const encoded = btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const base = variant.value === 'ice' ? '/demo/christmas-neon-2' : '/demo/christmas-neon';
  return `${base}?d=${encoded}`;
});

async function loadMusicOptions() {
  musicLoading.value = true;
  musicError.value = false;
  try {
    musicOptions.value = await listMusicOptions();
  } catch {
    musicError.value = true;
  } finally {
    musicLoading.value = false;
  }
}

onMounted(loadMusicOptions);
watch(previewOpen, (open) => {
  if (open) musicPreview.value?.pause();
  if (typeof document !== 'undefined') {
    document.body.style.overflow = open ? 'hidden' : '';
  }
});

onBeforeUnmount(() => {
  if (typeof document !== 'undefined') {
    document.body.style.overflow = '';
  }
});

function addWish() {
  const text = newWish.value.trim();
  if (!text) return;
  if (form.giftWishes.length >= 12) return;
  form.giftWishes.push(text);
  newWish.value = '';
}

function removeWish(index: number) {
  form.giftWishes.splice(index, 1);
}

function fillSample() {
  form.recipientLine = christmasNeonDemoData.recipientLine;
  form.greetingTitle = christmasNeonDemoData.greetingTitle;
  form.messageText = christmasNeonDemoData.messageLines.join('\n');
  form.giftWishes = [...christmasNeonDemoData.giftWishes];
  form.musicKey = '';
  notice.value = 'Đã khôi phục nội dung mẫu Cây thông Neon.';
}

async function copyShareLink() {
  const fullUrl = `${window.location.origin}${sharePath.value}`;
  try {
    await navigator.clipboard.writeText(fullUrl);
    notice.value = 'Đã sao chép liên kết thiệp Cây thông Neon!';
  } catch {
    notice.value = `Liên kết thiệp: ${fullUrl}`;
  }
}
</script>

<template>
  <div class="neon-editor-page">
    <header class="neon-ed-header">
      <div class="neon-ed-header-inner">
        <div class="neon-ed-left">
          <RouterLink to="/dashboard" class="neon-ed-back">
            <ArrowLeft :size="18" />
            <span>Bảng điều khiển</span>
          </RouterLink>
          <span class="neon-ed-sep" aria-hidden="true" />
          <strong class="neon-ed-title">{{ templateTitle }}</strong>
        </div>

        <div class="neon-ed-actions">
          <button type="button" class="btn-outline" @click="previewOpen = true">
            <Eye :size="16" />
            <span>Xem trước</span>
          </button>
          <button type="button" class="btn-primary" @click="copyShareLink">
            <Copy :size="16" />
            <span>Sao chép link thiệp</span>
          </button>
        </div>
      </div>
    </header>

    <main class="neon-ed-main">
      <p v-if="notice" class="neon-ed-notice" role="status">{{ notice }}</p>

      <div class="neon-ed-grid">
        <div class="neon-ed-form-col">
          <section class="neon-ed-card">
            <div class="card-head">
              <div>
                <h2>1. Nội dung lời chúc</h2>
                <p>Mẫu Cây thông Neon chỉ dùng chữ và hiệu ứng ánh sáng, không cần tải ảnh.</p>
              </div>
              <button type="button" class="btn-sample" @click="fillSample">
                <Sparkles :size="14" />
                <span>Khôi phục mẫu</span>
              </button>
            </div>

            <div class="field-stack">
              <label class="field">
                <span>Dòng gửi tới</span>
                <input
                  v-model="form.recipientLine"
                  type="text"
                  maxlength="100"
                  placeholder="Ví dụ: GỬI: người thương của tôi"
                />
              </label>

              <label class="field">
                <span>Tiêu đề lời chúc</span>
                <input
                  v-model="form.greetingTitle"
                  type="text"
                  maxlength="120"
                  placeholder="Ví dụ: Giáng Sinh An Lành!"
                />
              </label>

              <label class="field">
                <span>Lời chúc chính (mỗi dòng sẽ hiện mờ dần nối tiếp nhau)</span>
                <textarea
                  v-model="form.messageText"
                  rows="5"
                  maxlength="1200"
                  placeholder="Nhập từng dòng lời chúc…"
                />
              </label>
            </div>
          </section>

          <section class="neon-ed-card">
            <div class="card-head">
              <div>
                <h2>2. Lời chúc khi chạm hộp quà ({{ form.giftWishes.length }}/12)</h2>
                <p>Khi người nhận bấm vào hộp quà phát sáng dưới gốc cây, các câu chúc này sẽ lần lượt hiện lên.</p>
              </div>
            </div>

            <div class="wish-add-row">
              <input
                v-model="newWish"
                type="text"
                maxlength="150"
                placeholder="Thêm câu chúc bất ngờ khi mở hộp quà…"
                @keydown.enter.prevent="addWish"
              />
              <button type="button" class="btn-outline" @click="addWish">
                <Plus :size="16" />
                <span>Thêm</span>
              </button>
            </div>

            <div v-if="form.giftWishes.length" class="wish-list">
              <div v-for="(_w, idx) in form.giftWishes" :key="idx" class="wish-row">
                <input v-model="form.giftWishes[idx]" type="text" maxlength="150" />
                <button
                  type="button"
                  class="icon-del"
                  aria-label="Xóa câu chúc"
                  @click="removeWish(idx)"
                >
                  <X :size="15" />
                </button>
              </div>
            </div>
          </section>
        </div>

        <aside class="neon-ed-side">
          <section class="neon-ed-card sticky">
            <h2>Âm thanh &amp; Chia sẻ</h2>

            <div class="field">
              <div class="music-label">
                <Music :size="17" aria-hidden="true" />
                <span>Nhạc nền</span>
              </div>
              <MusicSelect v-model="form.musicKey" :options="musicOptions" :disabled="!musicOptions.length" />
            </div>
            <p v-if="musicLoading" class="music-status" role="status">Đang tải thư viện nhạc…</p>
            <div v-else-if="musicError" class="music-status" role="status">
              Chưa tải được thư viện nhạc.
              <button type="button" class="btn-outline" @click="loadMusicOptions">Thử lại</button>
            </div>
            <p v-else-if="!musicOptions.length" class="music-status" role="status">Thư viện chưa có bài nhạc đang bật.</p>
            <audio
              v-if="selectedTrack?.previewUrl"
              :key="selectedTrack.key"
              ref="musicPreview"
              class="music-preview"
              :src="selectedTrack.previewUrl"
              aria-label="Nghe thử nhạc nền"
              controls
              preload="none"
            />

            <button type="button" class="btn-preview-full" @click="previewOpen = true">
              <Eye :size="17" />
              <span>Xem thử {{ templateTitle }}</span>
            </button>

            <RouterLink :to="sharePath" target="_blank" class="btn-open-new">
              <ExternalLink :size="16" />
              <span>Mở thiệp ở tab mới</span>
            </RouterLink>
          </section>
        </aside>
      </div>
    </main>

    <div v-if="previewOpen" class="preview-modal" role="dialog" aria-modal="true" aria-label="Xem trước Cây thông Neon">
      <button type="button" class="preview-close" @click="previewOpen = false">
        <ArrowLeft :size="16" />
        <span>Quay lại chỉnh sửa</span>
      </button>
      <ChristmasNeonTemplate :content="previewContent" :variant="variant" />
    </div>
  </div>
</template>

<style scoped>
.neon-editor-page {
  min-height: 100vh;
  background: #fbf7f2;
  color: #211517;
  font-family: 'Be Vietnam Pro', system-ui, sans-serif;
}

.neon-ed-header {
  position: sticky;
  top: 0;
  z-index: 30;
  background: rgba(255, 252, 248, 0.95);
  backdrop-filter: blur(10px);
  border-bottom: 1px solid #ede3da;
}

.neon-ed-header-inner {
  width: min(1160px, 100% - 40px);
  min-height: 66px;
  margin: 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  padding: 10px 0;
}

.neon-ed-left {
  display: flex;
  align-items: center;
  gap: 14px;
}

.neon-ed-back {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  color: #5c4a4d;
  text-decoration: none;
  font-size: 0.9rem;
  font-weight: 600;
}

.neon-ed-back:hover {
  color: #781326;
}

.neon-ed-sep {
  width: 1px;
  height: 20px;
  background: #e3d6cb;
}

.neon-ed-title {
  font-family: 'Playfair Display Variable', 'Playfair Display', Georgia, serif;
  font-size: 1.15rem;
}

.neon-ed-actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.btn-primary,
.btn-outline,
.btn-sample {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-height: 38px;
  padding: 0 15px;
  border-radius: 10px;
  font: inherit;
  font-size: 0.88rem;
  font-weight: 600;
  cursor: pointer;
}

.btn-primary {
  border: 1px solid #781326;
  background: #781326;
  color: #fffaf4;
}

.btn-outline {
  border: 1px solid #dfd1c4;
  background: #ffffff;
  color: #3d2c2f;
}

.btn-sample {
  min-height: 34px;
  padding: 0 12px;
  border: 1px solid #ebd4b0;
  background: #fff7ea;
  color: #734410;
  font-size: 0.82rem;
}

.neon-ed-main {
  width: min(1160px, 100% - 40px);
  margin: 0 auto;
  padding: 24px 0 60px;
}

.neon-ed-notice {
  margin: 0 0 18px;
  padding: 12px 16px;
  border-radius: 12px;
  background: #e9f5ec;
  border: 1px solid #c3e2ca;
  color: #1f5c2e;
  font-size: 0.9rem;
}

.neon-ed-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 320px;
  gap: 22px;
  align-items: start;
}

.neon-ed-form-col {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.neon-ed-card {
  background: #ffffff;
  border: 1px solid #eadfd6;
  border-radius: 16px;
  padding: 22px;
  box-shadow: 0 6px 18px rgba(33, 21, 23, 0.04);
}

.neon-ed-card.sticky {
  position: sticky;
  top: 88px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.card-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 16px;
}

.card-head h2,
.neon-ed-side h2 {
  margin: 0;
  font-family: 'Playfair Display Variable', 'Playfair Display', Georgia, serif;
  font-size: 1.25rem;
}

.card-head p {
  margin: 4px 0 0;
  font-size: 0.86rem;
  color: #6d5c5f;
}

.field-stack {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.field span {
  font-size: 0.86rem;
  font-weight: 600;
  color: #3d2d30;
}

.field input,
.field textarea,
.wish-add-row input,
.wish-row input {
  width: 100%;
  box-sizing: border-box;
  padding: 10px 13px;
  border-radius: 10px;
  border: 1px solid #dfd3c8;
  background: #fffdfb;
  font: inherit;
  font-size: 0.92rem;
}

.wish-add-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 10px;
}

.wish-list {
  margin-top: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.wish-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 8px;
  align-items: center;
}

.icon-del {
  width: 34px;
  height: 34px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: #7c6568;
  display: grid;
  place-items: center;
  cursor: pointer;
}

.icon-del:hover {
  background: #fdecec;
  color: #a3192f;
}

.music-label {
  display: flex;
  align-items: center;
  gap: 7px;
}

.music-status {
  margin: 0;
  color: #6d5c5f;
  font-size: 0.86rem;
}

.music-status button {
  margin-top: 6px;
}

.music-preview {
  width: 100%;
}

.btn-preview-full,
.btn-open-new {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 44px;
  border-radius: 12px;
  font: inherit;
  font-size: 0.92rem;
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;
}

.btn-preview-full {
  border: 1px solid #781326;
  background: #fdf3f4;
  color: #781326;
}

.btn-open-new {
  border: 1px solid #dfd1c4;
  background: #ffffff;
  color: #3d2c2f;
}

.preview-modal {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100dvh;
  overflow: hidden;
  z-index: 100;
  background: #03050f;
}

.preview-close {
  position: fixed;
  top: max(14px, env(safe-area-inset-top));
  left: max(14px, env(safe-area-inset-left));
  z-index: 120;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 9px 15px;
  border-radius: 999px;
  border: 1px solid rgba(255, 143, 224, 0.45);
  background: rgba(12, 8, 28, 0.8);
  color: #f4ecff;
  font: inherit;
  font-size: 0.86rem;
  font-weight: 600;
  cursor: pointer;
  backdrop-filter: blur(8px);
}

@media (max-width: 900px) {
  .neon-ed-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .neon-ed-card.sticky {
    position: static;
  }
}
</style>
