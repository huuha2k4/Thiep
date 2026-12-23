<script setup lang="ts">
import {
  ArrowLeft,
  Check,
  Copy,
  ExternalLink,
  Eye,
  ImagePlus,
  LoaderCircle,
  Music,
  Plus,
  Save,
  Send,
  Sparkles,
  Trash2,
  X,
} from '@lucide/vue';
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import MusicSelect from '../components/MusicSelect.vue';
import {
  createCard,
  deleteCardMedia,
  getCard,
  getTemplateMetadata,
  publishCard,
  unpublishCard,
  updateCard,
  uploadCardImage,
  type CardDetail,
  type CardStatus,
  type TemplateMetadata,
} from '../services/cards';
import { sampleGreetingTitle, sampleGreetingMessage } from '../templates/christmas/christmas-01/sample-greeting';
import type { ChristmasCardContent } from '../templates/christmas/christmas-01/types';
import { authError } from '../utils/auth-form';

interface EditablePhoto {
  mediaId: string;
  url: string;
  caption: string;
}

const route = useRoute();
const router = useRouter();
const ChristmasTemplate = defineAsyncComponent(() => import('../templates/christmas/christmas-01/ChristmasTemplate.vue'));

const loading = ref(typeof route.params.id === 'string' && Boolean(route.params.id));
const loadingMetadata = ref(true);
const saving = ref(false);
const publishing = ref(false);
const uploadingTarget = ref<'cover' | 'memory' | null>(null);
const previewOpen = ref(false);

watch(previewOpen, (open) => {
  if (typeof document !== 'undefined') {
    document.body.style.overflow = open ? 'hidden' : '';
  }
});

onBeforeUnmount(() => {
  if (typeof document !== 'undefined') {
    document.body.style.overflow = '';
  }
});
const error = ref('');
const notice = ref('');

const cardId = ref<string | null>(
  typeof route.params.id === 'string' && route.params.id ? route.params.id : null,
);
const cardStatus = ref<CardStatus>('DRAFT');
const cardSlug = ref('');
const templateMeta = ref<TemplateMetadata | null>(null);

const defaultMessage = 'Chúc bạn một mùa Giáng sinh an lành, ấm áp và đầy tiếng cười. Mong những ngày cuối năm mang đến cho bạn nhiều khoảnh khắc đẹp bên những người thân yêu.\n\nChúc năm mới sẽ có thêm nhiều niềm vui, sức khỏe và những điều đáng mong chờ. Giáng sinh vui vẻ!';
const defaultFloatingMessages = [
  'Giáng sinh an lành!',
  'Chúc bạn thật nhiều niềm vui',
  'Noel ấm áp bên người thương',
  'Mong mọi điều ước thành hiện thực',
  'Chúc bạn luôn mạnh khỏe',
  'Một mùa lễ hội đầy tiếng cười',
  'Bình an trong những ngày cuối năm',
  'Merry Christmas!',
  'Mong ngày nào cũng có điều vui',
  'Chúc bạn có thật nhiều kỷ niệm đẹp',
  'Gửi bạn một cái ôm mùa đông',
  'Chúc mọi điều tốt lành đến với bạn',
  'Mong năm mới tràn đầy hy vọng',
  'Chúc bạn gặp nhiều may mắn',
  'Hẹn một năm mới thật rực rỡ!',
];

const form = reactive({
  title: 'Thiệp Giáng sinh lấp lánh',
  senderName: '',
  recipientName: '',
  greetingTitle: sampleGreetingTitle,
  message: defaultMessage,
  coverPhotos: [] as EditablePhoto[],
  memories: [] as EditablePhoto[],
  floatingMessages: [...defaultFloatingMessages],
  musicKey: '' as string,
});

const newFloatingWish = ref('');
const coverInputRef = ref<HTMLInputElement | null>(null);
const memoryInputRef = ref<HTMLInputElement | null>(null);

const limits = computed(() => templateMeta.value?.limits ?? {
  greetingTitleLength: 150,
  messageLength: 3000,
  coverPhotos: 2,
  memories: 10,
  floatingMessages: 20,
  floatingMessageLength: 150,
  captionLength: 150,
  imageBytes: 8 * 1024 * 1024,
});

const musicOptions = computed(() => templateMeta.value?.musicOptions ?? []);
const selectedMusic = computed(() => musicOptions.value.find((option) => option.key === form.musicKey));

const canPublish = computed(() =>
  Boolean(
    form.title.trim() &&
    form.greetingTitle.trim() &&
    form.message.trim(),
  ),
);

const publicUrl = computed(() => {
  if (!cardSlug.value) return '';
  return `${window.location.origin}/c/${cardSlug.value}`;
});

const previewContent = computed<ChristmasCardContent>(() => ({
  senderName: form.senderName,
  recipientName: form.recipientName,
  greetingTitle: form.greetingTitle.trim() || sampleGreetingTitle,
  message: form.message.trim() || sampleGreetingMessage,
  coverPhotos: form.coverPhotos.filter((p) => p.url).map((p) => ({ url: p.url, caption: p.caption.trim() || undefined })),
  memories: form.memories.filter((p) => p.url).map((p) => ({ url: p.url, caption: p.caption.trim() || undefined })),
  floatingMessages: form.floatingMessages.map((line) => line.trim()).filter(Boolean),
  musicUrl: selectedMusic.value?.previewUrl,
}));

function applyCardDetail(card: CardDetail) {
  cardId.value = card.id;
  cardStatus.value = card.status;
  cardSlug.value = card.slug;
  form.title = card.title;
  form.senderName = card.content.senderName;
  form.recipientName = card.content.recipientName;
  form.greetingTitle = card.content.greetingTitle;
  form.message = card.content.message;

  const urlMap = new Map<string, string>();
  for (const asset of card.mediaAssets) {
    if (asset.url) urlMap.set(asset.id, asset.url);
  }
  for (const item of card.renderContent.coverPhotos) {
    urlMap.set(item.mediaId, item.url);
  }
  for (const item of card.renderContent.memories) {
    urlMap.set(item.mediaId, item.url);
  }

  form.coverPhotos = card.content.coverPhotos.map((photo) => ({
    mediaId: photo.mediaId,
    url: urlMap.get(photo.mediaId) ?? '',
    caption: photo.caption ?? '',
  }));
  form.memories = card.content.memories.map((photo) => ({
    mediaId: photo.mediaId,
    url: urlMap.get(photo.mediaId) ?? '',
    caption: photo.caption ?? '',
  }));
  form.floatingMessages = [...card.content.floatingMessages];
  form.musicKey = card.content.musicKey ?? '';
}

onMounted(() => {
  void getTemplateMetadata('christmas-01').then((meta) => {
    templateMeta.value = meta;
    if (!loading.value && !cardId.value && meta.musicOptions.length) form.musicKey = meta.musicOptions[0]!.key;
  }).catch(() => undefined).finally(() => { loadingMetadata.value = false; });
  if (cardId.value) void loadDraft(cardId.value);
});

async function loadDraft(id: string) {
  error.value = '';
  try {
    applyCardDetail(await getCard(id));
  } catch (cause) {
    error.value = authError(cause);
  } finally {
    loading.value = false;
  }
}

function buildTextContent() {
  return {
    greetingTitle: form.greetingTitle.trim(),
    message: form.message.trim(),
    floatingMessages: form.floatingMessages.map((line) => line.trim()).filter(Boolean),
    musicKey: form.musicKey || null,
  };
}

function buildFullContent() {
  return {
    ...buildTextContent(),
    coverPhotos: form.coverPhotos.map((p) => ({
      mediaId: p.mediaId,
      ...(p.caption.trim() ? { caption: p.caption.trim() } : {}),
    })),
    memories: form.memories.map((p) => ({
      mediaId: p.mediaId,
      ...(p.caption.trim() ? { caption: p.caption.trim() } : {}),
    })),
  };
}

async function ensureCardCreated(): Promise<string> {
  if (cardId.value) return cardId.value;
  const created = await createCard({
    templateKey: 'christmas-01',
    title: form.title.trim() || 'Thiệp Giáng sinh lấp lánh',
    content: buildTextContent(),
  });
  cardId.value = created.id;
  cardSlug.value = created.slug;
  cardStatus.value = created.status;
  await router.replace({ name: 'card-edit', params: { id: created.id } });
  return created.id;
}

async function saveDraft(silent = false): Promise<CardDetail | null> {
  saving.value = true;
  error.value = '';
  if (!silent) notice.value = '';
  try {
    let saved: CardDetail;
    if (!cardId.value) {
      const created = await createCard({
        templateKey: 'christmas-01',
        title: form.title.trim() || 'Thiệp Giáng sinh lấp lánh',
        content: buildTextContent(),
      });
      cardId.value = created.id;
      await router.replace({ name: 'card-edit', params: { id: created.id } });
      saved = created;
    } else {
      saved = await updateCard(cardId.value, {
        title: form.title.trim() || 'Thiệp Giáng sinh lấp lánh',
        content: buildFullContent(),
      });
    }
    applyCardDetail(saved);
    if (!silent) notice.value = 'Đã lưu thiệp thành công.';
    return saved;
  } catch (cause) {
    error.value = authError(cause);
    return null;
  } finally {
    saving.value = false;
  }
}

async function handlePublishToggle() {
  if (!canPublish.value && cardStatus.value !== 'PUBLISHED') {
    error.value = 'Vui lòng điền tên thiệp, tiêu đề và lời chúc trước khi xuất bản.';
    return;
  }
  publishing.value = true;
  error.value = '';
  notice.value = '';
  try {
    const saved = await saveDraft(true);
    if (!saved || !cardId.value) return;

    const updated = cardStatus.value === 'PUBLISHED'
      ? await unpublishCard(cardId.value)
      : await publishCard(cardId.value);
    applyCardDetail(updated);
    notice.value = updated.status === 'PUBLISHED'
      ? 'Đã xuất bản thiệp! Bạn có thể sao chép liên kết bên dưới để gửi cho người thương.'
      : 'Đã chuyển thiệp về trạng thái bản nháp.';
  } catch (cause) {
    error.value = authError(cause);
  } finally {
    publishing.value = false;
  }
}

function validateFile(file: File): string | null {
  const allowed = ['image/jpeg', 'image/png', 'image/webp'];
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  const hasAllowedExt = ['jpg', 'jpeg', 'png', 'webp'].includes(ext);
  if (file.type ? !allowed.includes(file.type) : !hasAllowedExt) {
    return 'Chỉ hỗ trợ ảnh định dạng JPG, PNG hoặc WebP.';
  }
  const maxBytes = templateMeta.value?.limits.serverImageBytes ?? limits.value.imageBytes;
  if (file.size > maxBytes) {
    return `Ảnh "${file.name}" vượt quá giới hạn ${maxBytes / (1024 * 1024)} MB.`;
  }
  return null;
}

async function handleUploadFiles(target: 'cover' | 'memory', event: Event) {
  const input = event.target as HTMLInputElement;
  const files = Array.from(input.files ?? []);
  input.value = '';
  if (!files.length) return;

  const list = target === 'cover' ? form.coverPhotos : form.memories;
  const maxCount = target === 'cover' ? limits.value.coverPhotos : limits.value.memories;
  const remaining = maxCount - list.length;
  if (remaining <= 0) {
    error.value = `Đã đạt tối đa ${maxCount} ảnh cho mục này.`;
    return;
  }

  const batch = files.slice(0, remaining);
  for (const file of batch) {
    const validationError = validateFile(file);
    if (validationError) {
      error.value = validationError;
      return;
    }
  }

  uploadingTarget.value = target;
  error.value = '';
  notice.value = '';
  try {
    const id = await ensureCardCreated();
    for (const file of batch) {
      const asset = await uploadCardImage(id, file);
      if (asset.url) {
        list.push({
          mediaId: asset.id,
          url: asset.url,
          caption: '',
        });
      }
    }
    const updated = await updateCard(id, { content: buildFullContent() });
    applyCardDetail(updated);
    notice.value = `Đã tải lên ${batch.length} ảnh thành công.`;
  } catch (cause) {
    error.value = cause instanceof Error && !('response' in cause)
      ? cause.message
      : authError(cause);
  } finally {
    uploadingTarget.value = null;
  }
}

async function removePhoto(target: 'cover' | 'memory', index: number) {
  const list = target === 'cover' ? form.coverPhotos : form.memories;
  const removed = list[index];
  if (!removed) return;

  list.splice(index, 1);
  if (!cardId.value) return;

  try {
    const updated = await updateCard(cardId.value, { content: buildFullContent() });
    applyCardDetail(updated);
    await deleteCardMedia(cardId.value, removed.mediaId).catch(() => undefined);
  } catch (cause) {
    error.value = authError(cause);
  }
}

function addFloatingWish() {
  const text = newFloatingWish.value.trim();
  if (!text) return;
  if (form.floatingMessages.length >= limits.value.floatingMessages) {
    error.value = `Tối đa ${limits.value.floatingMessages} câu chúc bay.`;
    return;
  }
  form.floatingMessages.push(text.slice(0, limits.value.floatingMessageLength));
  newFloatingWish.value = '';
}

function removeFloatingWish(index: number) {
  form.floatingMessages.splice(index, 1);
}

function fillSampleContent() {
  form.greetingTitle = sampleGreetingTitle;
  form.message = defaultMessage;
  form.floatingMessages = [...defaultFloatingMessages];
  notice.value = 'Đã điền nội dung gợi ý. Bạn có thể chỉnh sửa lại theo ý mình.';
}

async function copyPublicUrl() {
  if (!publicUrl.value) return;
  try {
    await navigator.clipboard.writeText(publicUrl.value);
    notice.value = 'Đã sao chép liên kết chia sẻ thiệp!';
  } catch {
    notice.value = `Liên kết thiệp: ${publicUrl.value}`;
  }
}
</script>

<template>
  <div class="editor-page">
    <header class="editor-header">
      <div class="editor-header-inner">
        <div class="editor-left">
          <RouterLink to="/dashboard" class="editor-back">
            <ArrowLeft :size="18" />
            <span>Bảng điều khiển</span>
          </RouterLink>
          <span class="editor-divider" aria-hidden="true" />
          <div class="editor-title-wrap">
            <span class="editor-template-tag">Giáng sinh lấp lánh</span>
            <span class="editor-status" :class="cardStatus === 'PUBLISHED' ? 'is-pub' : 'is-draft'">
              {{ cardStatus === 'PUBLISHED' ? 'Đã xuất bản' : 'Bản nháp' }}
            </span>
          </div>
        </div>

        <div class="editor-actions">
          <button type="button" class="btn-ghost" @click="previewOpen = true">
            <Eye :size="16" />
            <span>Xem trước</span>
          </button>

          <button type="button" class="btn-outline" :disabled="saving || loading || loadingMetadata" @click="saveDraft(false)">
            <LoaderCircle v-if="saving" class="spinner" :size="16" />
            <Save v-else :size="16" />
            <span>{{ saving ? 'Đang lưu…' : 'Lưu nháp' }}</span>
          </button>

          <button
            type="button"
            class="btn-primary"
            :disabled="publishing || loading || loadingMetadata"
            @click="handlePublishToggle"
          >
            <LoaderCircle v-if="publishing" class="spinner" :size="16" />
            <Send v-else :size="16" />
            <span>{{ cardStatus === 'PUBLISHED' ? 'Hủy xuất bản' : 'Xuất bản' }}</span>
          </button>
        </div>
      </div>
    </header>

    <main class="editor-main">
      <div v-if="loading" class="editor-loading">
        <LoaderCircle class="spinner" :size="26" />
        <p>Đang tải trình tạo thiệp…</p>
      </div>

      <template v-else>
        <p v-if="error" class="editor-alert" role="alert">{{ error }}</p>
        <p v-if="notice" class="editor-notice" role="status">{{ notice }}</p>

        <div v-if="cardStatus === 'PUBLISHED' && publicUrl" class="editor-share-bar">
          <div class="share-text">
            <strong>Thiệp đã sẵn sàng gửi tặng:</strong>
            <span>{{ publicUrl }}</span>
          </div>
          <div class="share-btns">
            <button type="button" class="btn-outline" @click="copyPublicUrl">
              <Copy :size="15" />
              <span>Sao chép link</span>
            </button>
            <RouterLink :to="`/c/${cardSlug}`" target="_blank" class="btn-primary">
              <ExternalLink :size="15" />
              <span>Mở thiệp</span>
            </RouterLink>
          </div>
        </div>

        <div class="editor-grid">
          <div class="editor-form-col">
            <section class="editor-card">
              <div class="card-head">
                <div>
                  <h2>1. Thông tin &amp; Lời chúc</h2>
                  <p>Nội dung hiển thị trên trang giấy kem bên phải cuốn thiệp.</p>
                </div>
                <button type="button" class="btn-sample" @click="fillSampleContent">
                  <Sparkles :size="14" />
                  <span>Điền gợi ý</span>
                </button>
              </div>

              <div class="field-grid">
                <label class="field full">
                  <span>Tên tấm thiệp (để quản lý)</span>
                  <input
                    v-model="form.title"
                    type="text"
                    maxlength="150"
                    placeholder="Ví dụ: Giáng sinh an lành"
                  />
                </label>

                <label class="field full">
                  <span>Tiêu đề lời chúc *</span>
                  <input
                    v-model="form.greetingTitle"
                    type="text"
                    :maxlength="limits.greetingTitleLength"
                    placeholder="Ví dụ: Giáng Sinh An Lành"
                  />
                </label>

                <label class="field full">
                  <span class="label-row">
                    <span>Nội dung lời chúc *</span>
                    <small>{{ form.message.length }} / {{ limits.messageLength }}</small>
                  </span>
                  <textarea
                    v-model="form.message"
                    rows="6"
                    :maxlength="limits.messageLength"
                    placeholder="Viết những điều ấm áp bạn muốn nhắn gửi…"
                  />
                </label>
              </div>
            </section>

            <section class="editor-card">
              <div class="card-head">
                <div>
                  <h2>2. Ảnh trang trái cuốn thiệp ({{ form.coverPhotos.length }}/{{ limits.coverPhotos }})</h2>
                  <p>Hiển thị theo phong cách ảnh in Polaroid bên trái cuốn sách mở.</p>
                </div>
                <button
                  type="button"
                  class="btn-outline"
                  :disabled="loadingMetadata || form.coverPhotos.length >= limits.coverPhotos || uploadingTarget !== null"
                  @click="coverInputRef?.click()"
                >
                  <LoaderCircle v-if="uploadingTarget === 'cover'" class="spinner" :size="15" />
                  <ImagePlus v-else :size="15" />
                  <span>{{ uploadingTarget === 'cover' ? 'Đang tải…' : 'Thêm ảnh' }}</span>
                </button>
                <input
                  ref="coverInputRef"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  hidden
                  @change="handleUploadFiles('cover', $event)"
                />
              </div>

              <div v-if="form.coverPhotos.length" class="photo-list">
                <div v-for="(photo, index) in form.coverPhotos" :key="photo.mediaId" class="photo-row">
                  <img :src="photo.url" alt="" class="photo-thumb" />
                  <div class="photo-fields">
                    <input
                      v-model="photo.caption"
                      type="text"
                      :maxlength="limits.captionLength"
                      placeholder="Chú thích ảnh (tùy chọn)"
                    />
                  </div>
                  <button
                    type="button"
                    class="icon-delete"
                    aria-label="Xóa ảnh"
                    @click="removePhoto('cover', index)"
                  >
                    <Trash2 :size="16" />
                  </button>
                </div>
              </div>
              <p v-else class="empty-hint">Có thể để trống để thiệp chỉ hiện trang lời chúc. Hỗ trợ JPG, PNG, WebP (tối đa 8 MB/ảnh).</p>
            </section>

            <section class="editor-card">
              <div class="card-head">
                <div>
                  <h2>3. Album ảnh kỷ niệm ({{ form.memories.length }}/{{ limits.memories }})</h2>
                  <p>Xuất hiện trong album scrapbook và không gian kỷ niệm 3D.</p>
                </div>
                <button
                  type="button"
                  class="btn-outline"
                  :disabled="loadingMetadata || form.memories.length >= limits.memories || uploadingTarget !== null"
                  @click="memoryInputRef?.click()"
                >
                  <LoaderCircle v-if="uploadingTarget === 'memory'" class="spinner" :size="15" />
                  <ImagePlus v-else :size="15" />
                  <span>{{ uploadingTarget === 'memory' ? 'Đang tải…' : 'Thêm ảnh' }}</span>
                </button>
                <input
                  ref="memoryInputRef"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  hidden
                  @change="handleUploadFiles('memory', $event)"
                />
              </div>

              <div v-if="form.memories.length" class="photo-list">
                <div v-for="(photo, index) in form.memories" :key="photo.mediaId" class="photo-row">
                  <img :src="photo.url" alt="" class="photo-thumb" />
                  <div class="photo-fields">
                    <input
                      v-model="photo.caption"
                      type="text"
                      :maxlength="limits.captionLength"
                      placeholder="Chú thích kỷ niệm (tùy chọn)"
                    />
                  </div>
                  <button
                    type="button"
                    class="icon-delete"
                    aria-label="Xóa ảnh kỷ niệm"
                    @click="removePhoto('memory', index)"
                  >
                    <Trash2 :size="16" />
                  </button>
                </div>
              </div>
              <p v-else class="empty-hint">Để trống để chuyển thẳng từ trang thiệp sang lời chúc bay 3D.</p>
            </section>

            <section class="editor-card">
              <div class="card-head">
                <div>
                  <h2>4. Lời chúc bay 3D ({{ form.floatingMessages.length }}/{{ limits.floatingMessages }})</h2>
                  <p>Những dòng chữ ngắn rơi lơ lửng trong màn không gian 3D cuối thiệp.</p>
                </div>
              </div>

              <div class="wish-add-row">
                <input
                  v-model="newFloatingWish"
                  type="text"
                  :maxlength="limits.floatingMessageLength"
                  placeholder="Nhập một câu chúc ngắn…"
                  @keydown.enter.prevent="addFloatingWish"
                />
                <button type="button" class="btn-outline" @click="addFloatingWish">
                  <Plus :size="16" />
                  <span>Thêm</span>
                </button>
              </div>

              <div v-if="form.floatingMessages.length" class="wish-chips">
                <div v-for="(_wish, index) in form.floatingMessages" :key="index" class="wish-item">
                  <input
                    v-model="form.floatingMessages[index]"
                    type="text"
                    :maxlength="limits.floatingMessageLength"
                  />
                  <button
                    type="button"
                    class="icon-delete"
                    aria-label="Xóa câu chúc"
                    @click="removeFloatingWish(index)"
                  >
                    <X :size="15" />
                  </button>
                </div>
              </div>
            </section>
          </div>

          <aside class="editor-side-col">
            <section class="editor-card sticky-card">
              <h2>Nhạc nền &amp; Xuất bản</h2>

              <div class="music-box">
                <div class="music-label">
                  <Music :size="17" />
                  <span>Nhạc nền</span>
                </div>
                <MusicSelect v-model="form.musicKey" :options="musicOptions" :disabled="loadingMetadata" />
                <audio
                  v-if="selectedMusic?.previewUrl" :key="selectedMusic.key" :src="selectedMusic.previewUrl"
                  controls preload="none" class="music-preview" :aria-label="`Nghe thử ${selectedMusic.label}`"
                />
                <p v-if="loadingMetadata" class="music-hint" role="status">Đang tải thư viện nhạc…</p>
                <p v-else-if="!musicOptions.length" class="music-hint">
                  Thư viện nhạc hiện chưa có bài nào.
                </p>
              </div>

              <div class="checklist">
                <h3>Điều kiện xuất bản</h3>
                <ul>
                  <li :class="{ 'is-done': form.greetingTitle.trim() }">
                    <Check :size="14" />
                    <span>Tiêu đề lời chúc</span>
                  </li>
                  <li :class="{ 'is-done': form.message.trim() }">
                    <Check :size="14" />
                    <span>Nội dung lời chúc</span>
                  </li>
                </ul>
              </div>

              <button type="button" class="btn-preview-full" @click="previewOpen = true">
                <Eye :size="17" />
                <span>Xem thử hiệu ứng thiệp</span>
              </button>
            </section>
          </aside>
        </div>
      </template>
    </main>

    <div v-if="previewOpen" class="preview-modal" role="dialog" aria-modal="true" aria-label="Xem trước thiệp">
      <button type="button" class="preview-close-btn" @click="previewOpen = false">
        <ArrowLeft :size="16" />
        <span>Quay lại chỉnh sửa</span>
      </button>
      <ChristmasTemplate :content="previewContent" />
    </div>
  </div>
</template>

<style scoped>
.editor-page {
  min-height: 100vh;
  background: #fbf7f2;
  color: #211517;
  font-family: 'Be Vietnam Pro', system-ui, sans-serif;
}

.editor-header {
  position: sticky;
  top: 0;
  z-index: 30;
  background: rgba(255, 252, 248, 0.95);
  backdrop-filter: blur(10px);
  border-bottom: 1px solid #ede3da;
}

.editor-header-inner {
  width: min(1240px, 100% - 40px);
  min-height: 66px;
  margin: 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  padding: 10px 0;
}

.editor-left {
  display: flex;
  align-items: center;
  gap: 14px;
  flex-wrap: wrap;
}

.editor-back {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  color: #5c4a4d;
  text-decoration: none;
  font-size: 0.9rem;
  font-weight: 600;
}

.editor-back:hover {
  color: #781326;
}

.editor-divider {
  width: 1px;
  height: 20px;
  background: #e3d6cb;
}

.editor-title-wrap {
  display: flex;
  align-items: center;
  gap: 10px;
}

.editor-template-tag {
  font-family: 'Playfair Display Variable', 'Playfair Display', Georgia, serif;
  font-size: 1.15rem;
  font-weight: 700;
  color: #211517;
}

.editor-status {
  padding: 3px 10px;
  border-radius: 999px;
  font-size: 0.76rem;
  font-weight: 600;
}

.editor-status.is-pub {
  background: #e2f1e4;
  color: #256436;
}

.editor-status.is-draft {
  background: #f5ece1;
  color: #7c582b;
}

.editor-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.btn-primary,
.btn-outline,
.btn-ghost,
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
  text-decoration: none;
  transition: all 0.16s ease;
}

.btn-primary {
  border: 1px solid #781326;
  background: #781326;
  color: #fffaf4;
}

.btn-primary:hover:not(:disabled) {
  background: #5e0d1d;
}

.btn-outline {
  border: 1px solid #dfd1c4;
  background: #ffffff;
  color: #3d2c2f;
}

.btn-outline:hover:not(:disabled) {
  border-color: #781326;
  color: #781326;
}

.btn-ghost {
  border: 1px solid transparent;
  background: #f3e8df;
  color: #5c1927;
}

.btn-ghost:hover {
  background: #ead9cd;
}

.btn-sample {
  min-height: 34px;
  padding: 0 12px;
  border: 1px solid #ebd4b0;
  background: #fff7ea;
  color: #734410;
  font-size: 0.82rem;
}

button:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.editor-main {
  width: min(1240px, 100% - 40px);
  margin: 0 auto;
  padding: 24px 0 60px;
}

.editor-loading {
  padding: 80px 20px;
  text-align: center;
  color: #6b5a5d;
}

.editor-alert,
.editor-notice {
  margin: 0 0 18px;
  padding: 12px 16px;
  border-radius: 12px;
  font-size: 0.9rem;
}

.editor-alert {
  background: #fdecec;
  border: 1px solid #f5c2c2;
  color: #8c192b;
}

.editor-notice {
  background: #e9f5ec;
  border: 1px solid #c3e2ca;
  color: #1f5c2e;
}

.editor-share-bar {
  margin-bottom: 20px;
  padding: 14px 18px;
  border-radius: 14px;
  background: #ffffff;
  border: 1px solid #d5e6d7;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
}

.share-text {
  display: flex;
  flex-direction: column;
  gap: 3px;
  font-size: 0.88rem;
}

.share-text span {
  color: #781326;
  word-break: break-all;
}

.share-btns {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.editor-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 330px;
  gap: 22px;
  align-items: start;
}

.editor-form-col {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.editor-card {
  background: #ffffff;
  border: 1px solid #eadfd6;
  border-radius: 16px;
  padding: 22px;
  box-shadow: 0 6px 18px rgba(33, 21, 23, 0.04);
}

.sticky-card {
  position: sticky;
  top: 88px;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.card-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
  margin-bottom: 18px;
}

.card-head h2,
.sticky-card h2 {
  margin: 0;
  font-family: 'Playfair Display Variable', 'Playfair Display', Georgia, serif;
  font-size: 1.25rem;
  color: #211517;
}

.card-head p {
  margin: 4px 0 0;
  font-size: 0.86rem;
  color: #6d5c5f;
}

.field-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.field.full {
  grid-column: 1 / -1;
}

.field span {
  font-size: 0.86rem;
  font-weight: 600;
  color: #3d2d30;
}

.label-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.label-row small {
  font-weight: 400;
  color: #7c6b6e;
}

.field input,
.field textarea,
.photo-fields input,
.wish-add-row input,
.wish-item input {
  width: 100%;
  box-sizing: border-box;
  padding: 10px 13px;
  border-radius: 10px;
  border: 1px solid #dfd3c8;
  background: #fffdfb;
  color: #211517;
  font: inherit;
  font-size: 0.92rem;
}

.field input:focus,
.field textarea:focus,
.photo-fields input:focus,
.wish-add-row input:focus,
.wish-item input:focus {
  outline: none;
  border-color: #781326;
  box-shadow: 0 0 0 3px rgba(120, 19, 38, 0.1);
}

.photo-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.photo-row {
  display: grid;
  grid-template-columns: 76px minmax(0, 1fr) auto;
  align-items: center;
  gap: 12px;
  padding: 10px;
  border-radius: 12px;
  background: #fcf8f4;
  border: 1px solid #efe5dc;
}

.photo-thumb {
  width: 76px;
  height: 58px;
  border-radius: 8px;
  object-fit: cover;
  display: block;
}

.icon-delete {
  width: 34px;
  height: 34px;
  border-radius: 8px;
  border: 0;
  background: transparent;
  color: #7c6568;
  display: grid;
  place-items: center;
  cursor: pointer;
}

.icon-delete:hover {
  background: #fdecec;
  color: #a3192f;
}

.empty-hint {
  margin: 0;
  font-size: 0.88rem;
  color: #7c6b6e;
}

.wish-add-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 10px;
}

.wish-chips {
  margin-top: 14px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.wish-item {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 8px;
}

.music-box {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.music-label {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 0.9rem;
  font-weight: 600;
  color: #3d2d30;
}

.music-preview {
  display: block;
  width: 100%;
}

.music-hint {
  margin: 0;
  font-size: 0.78rem;
  line-height: 1.45;
  color: #7b696c;
}

.checklist h3 {
  margin: 0 0 10px;
  font-size: 0.92rem;
  color: #3d2d30;
}

.checklist ul {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.checklist li {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.86rem;
  color: #8a787b;
}

.checklist li.is-done {
  color: #256436;
  font-weight: 600;
}

.btn-preview-full {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 44px;
  border-radius: 12px;
  border: 1px solid #781326;
  background: #fdf3f4;
  color: #781326;
  font: inherit;
  font-size: 0.92rem;
  font-weight: 600;
  cursor: pointer;
}

.btn-preview-full:hover {
  background: #781326;
  color: #fffaf4;
}

.preview-modal {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100dvh;
  overflow: hidden;
  z-index: 100;
  background: #1b050b;
}

.preview-close-btn {
  position: fixed;
  top: max(14px, env(safe-area-inset-top));
  left: max(14px, env(safe-area-inset-left));
  z-index: 120;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 9px 15px;
  border-radius: 999px;
  border: 1px solid rgba(255, 240, 188, 0.4);
  background: rgba(24, 5, 10, 0.82);
  color: #fff4e0;
  font: inherit;
  font-size: 0.86rem;
  font-weight: 600;
  cursor: pointer;
  backdrop-filter: blur(8px);
}

.spinner {
  animation: spin 0.9s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

@media (max-width: 960px) {
  .editor-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .sticky-card {
    position: static;
  }
}

@media (max-width: 600px) {
  .editor-header-inner,
  .editor-main {
    width: min(100% - 28px, 1240px);
  }

  .field-grid {
    grid-template-columns: 1fr;
  }
}
</style>
