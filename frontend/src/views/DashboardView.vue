<script setup lang="ts">
import {
  ArrowRight,
  Check,
  ChevronDown,
  Copy,
  KeyRound,
  LoaderCircle,
  LogOut,
  Pencil,
  ShieldCheck,
  Trash2,
  UserRound,
} from '@lucide/vue';
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { RouterLink, useRouter } from 'vue-router';
import heroChristmasMobileUrl from '../assets/dashboard/hero-christmas-1000.webp';
import heroChristmasUrl from '../assets/dashboard/hero-christmas-1600.webp';
import { classicArtwork, neonArtwork, tetArtwork, weddingArtwork, type TemplateArtwork } from '../assets/dashboard/artwork';
import BrandMark from '../components/BrandMark.vue';
import { deleteCard, listCards, type CardSummary } from '../services/cards';
import { useAuthStore } from '../stores/auth';
import { authError } from '../utils/auth-form';

type NavTab = 'overview' | 'templates' | 'my-cards';
type CategoryFilter = 'Tất cả' | 'Giáng sinh' | 'Tết Nguyên Đán' | 'Sinh nhật' | 'Cưới hỏi';

interface TemplateItem {
  id: string;
  title: string;
  category: Exclude<CategoryFilter, 'Tất cả'>;
  thumbnail: TemplateArtwork;
  to?: string;
}

const auth = useAuthStore();
const router = useRouter();
const error = ref('');
const pending = ref(false);
const loadingCards = ref(false);
const statusToast = ref('');
const activeTab = ref<NavTab>('overview');
const activeCategory = ref<CategoryFilter>('Tất cả');
const accountMenuOpen = ref(false);
const userMenuRef = ref<HTMLElement | null>(null);
const myCards = ref<CardSummary[]>([]);

const categories: CategoryFilter[] = ['Tất cả', 'Giáng sinh', 'Tết Nguyên Đán', 'Sinh nhật', 'Cưới hỏi'];

const templates: TemplateItem[] = [
  {
    id: 'christmas-01',
    title: 'Giáng sinh lấp lánh',
    category: 'Giáng sinh',
    thumbnail: classicArtwork,
    to: '/cards/new/christmas-01',
  },
  {
    id: 'christmas-neon',
    title: 'Cây thông Neon',
    category: 'Giáng sinh',
    thumbnail: neonArtwork,
    to: '/cards/new/christmas-neon',
  },
  {
    id: 'christmas-neon-2',
    title: 'Cây thông Noel 2',
    category: 'Giáng sinh',
    thumbnail: neonArtwork,
    to: '/cards/new/christmas-neon-2',
  },
  {
    id: 'tet-an-khang',
    title: 'Tết an khang',
    category: 'Tết Nguyên Đán',
    thumbnail: tetArtwork,
  },
  {
    id: 'wedding-elegant',
    title: 'Thiệp cưới thanh lịch',
    category: 'Cưới hỏi',
    thumbnail: weddingArtwork,
  },
];

const filteredTemplates = computed(() => {
  if (activeCategory.value === 'Tất cả') return templates;
  return templates.filter((item) => item.category === activeCategory.value);
});

const userInitial = computed(() => {
  const name = auth.user?.fullName?.trim();
  if (!name) return 'T';
  const parts = name.split(/\s+/);
  const lastWord = parts[parts.length - 1] ?? name;
  return lastWord.charAt(0).toUpperCase();
});

const showHero = computed(() => activeTab.value === 'overview');
const showTemplates = computed(() => activeTab.value === 'overview' || activeTab.value === 'templates');
const showMyCards = computed(() => activeTab.value === 'overview' || activeTab.value === 'my-cards');

async function fetchMyCards() {
  loadingCards.value = true;
  try {
    const res = await listCards(20, 0);
    myCards.value = res.items;
  } catch {
    myCards.value = [];
  } finally {
    loadingCards.value = false;
  }
}

function handleDocumentClick(event: MouseEvent) {
  if (!accountMenuOpen.value) return;
  const target = event.target as Node | null;
  if (userMenuRef.value && target && !userMenuRef.value.contains(target)) {
    accountMenuOpen.value = false;
  }
}

function handleKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    accountMenuOpen.value = false;
  }
}

function goToProfile(tab?: 'password') {
  accountMenuOpen.value = false;
  void router.push({
    name: 'profile',
    query: tab === 'password' ? { tab: 'password' } : {},
  });
}

onMounted(() => {
  document.addEventListener('click', handleDocumentClick);
  window.addEventListener('keydown', handleKeydown);
  void fetchMyCards();
});

onBeforeUnmount(() => {
  document.removeEventListener('click', handleDocumentClick);
  window.removeEventListener('keydown', handleKeydown);
});

let toastTimer: ReturnType<typeof setTimeout> | undefined;
function showToast(message: string) {
  statusToast.value = message;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    statusToast.value = '';
  }, 3200);
}

function handleTemplateClick(item: TemplateItem) {
  if (item.to) {
    void router.push(item.to);
    return;
  }
  showToast(`Mẫu "${item.title}" đang được hoàn thiện. Hãy trải nghiệm mẫu "Giáng sinh lấp lánh"!`);
}

function handleEditCard(card: CardSummary) {
  void router.push({ name: 'card-edit', params: { id: card.id } });
}

async function handleCopyCard(card: CardSummary) {
  if (card.status !== 'PUBLISHED') {
    showToast('Hãy xuất bản thiệp trước khi sao chép liên kết chia sẻ.');
    return;
  }
  const shareUrl = `${window.location.origin}/c/${card.slug}`;
  try {
    await navigator.clipboard.writeText(shareUrl);
    showToast(`Đã sao chép liên kết "${card.title}".`);
  } catch {
    showToast(`Liên kết thiệp: ${shareUrl}`);
  }
}

async function handleDeleteCard(card: CardSummary) {
  try {
    await deleteCard(card.id);
    myCards.value = myCards.value.filter((item) => item.id !== card.id);
    showToast(`Đã xóa "${card.title}".`);
  } catch (cause) {
    error.value = authError(cause);
  }
}

async function logout() {
  pending.value = true;
  error.value = '';
  try {
    await auth.logout();
    await router.replace({ name: 'login' });
  } catch (cause) {
    error.value = authError(cause);
  } finally {
    pending.value = false;
  }
}
</script>

<template>
  <div v-if="auth.user" class="dash-page">
    <header class="dash-header">
      <div class="dash-header-inner">
        <div class="dash-brand" @click="activeTab = 'overview'">
          <BrandMark to="/dashboard" />
        </div>

        <nav class="dash-nav" aria-label="Điều hướng bảng điều khiển">
          <button
            type="button"
            class="dash-nav-tab"
            :class="{ 'is-active': activeTab === 'overview' }"
            @click="activeTab = 'overview'"
          >
            Tổng quan
          </button>
          <button
            type="button"
            class="dash-nav-tab"
            :class="{ 'is-active': activeTab === 'templates' }"
            @click="activeTab = 'templates'"
          >
            Kho mẫu thiệp
          </button>
          <button
            type="button"
            class="dash-nav-tab"
            :class="{ 'is-active': activeTab === 'my-cards' }"
            @click="activeTab = 'my-cards'"
          >
            Thiệp của tôi
          </button>
        </nav>

        <div class="dash-actions">
          <div ref="userMenuRef" class="dash-user-group">
            <button
              type="button"
              class="dash-user-trigger"
              :aria-expanded="accountMenuOpen"
              aria-haspopup="menu"
              @click="accountMenuOpen = !accountMenuOpen"
            >
              <span class="dash-avatar-circle">
                <img v-if="auth.user.avatarUrl" :src="auth.user.avatarUrl" :alt="auth.user.fullName" />
                <template v-else>{{ userInitial }}</template>
              </span>
              <span class="dash-user-name">{{ auth.user.fullName }}</span>
              <ChevronDown :size="16" class="dash-chevron" :class="{ 'is-open': accountMenuOpen }" />
            </button>

            <div
              v-if="accountMenuOpen"
              class="dash-account-popover"
              role="menu"
              aria-label="Tùy chọn tài khoản"
            >
              <div class="dash-popover-head">
                <p class="dash-popover-name">{{ auth.user.fullName }}</p>
                <p class="dash-popover-email">{{ auth.user.email }}</p>
                <span class="dash-popover-role">
                  {{ auth.user.role === 'ADMIN' ? 'Quản trị viên' : 'Thành viên' }}
                </span>
              </div>

              <div class="dash-popover-list">
                <RouterLink v-if="auth.user.role === 'ADMIN'" class="dash-popover-item" role="menuitem" to="/admin">
                  <ShieldCheck :size="16" />
                  <span>Quản trị hệ thống</span>
                </RouterLink>
                <button type="button" class="dash-popover-item" role="menuitem" @click="goToProfile()">
                  <UserRound :size="16" />
                  <span>Thông tin cá nhân</span>
                </button>
                <button type="button" class="dash-popover-item" role="menuitem" @click="goToProfile('password')">
                  <KeyRound :size="16" />
                  <span>Đổi mật khẩu</span>
                </button>
                <div class="dash-popover-sep" role="separator" />
                <button
                  type="button"
                  class="dash-popover-item is-danger"
                  role="menuitem"
                  :disabled="pending"
                  @click="logout"
                >
                  <LoaderCircle v-if="pending" class="spinner" :size="16" />
                  <LogOut v-else :size="16" />
                  <span>{{ pending ? 'Đang đăng xuất…' : 'Đăng xuất' }}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </header>

    <main id="main" class="dash-main">
      <section class="dash-greeting">
        <h1>Chào {{ auth.user.fullName }}!</h1>
        <p class="dash-subtitle">Hôm nay bạn muốn gửi lời chúc đến ai?</p>
      </section>

      <p v-if="error" class="dash-alert" role="alert">{{ error }}</p>
      <p v-if="statusToast" class="dash-toast" role="status">{{ statusToast }}</p>

      <section v-if="showHero" class="dash-hero" aria-label="Nổi bật mùa Giáng sinh">
        <img :src="heroChristmasUrl" :srcset="`${heroChristmasMobileUrl} 1000w, ${heroChristmasUrl} 1600w`" sizes="(max-width: 720px) 94vw, 1150px" fetchpriority="high" alt="" class="dash-hero-bg" aria-hidden="true" />
        <div class="dash-hero-scrim" aria-hidden="true" />

        <div class="dash-hero-copy">
          <h2>Gửi yêu thương mùa Giáng sinh</h2>
          <p>Tạo một tấm thiệp thật đặc biệt cho người bạn thương.</p>
          <RouterLink to="/demo/christmas-01" class="dash-hero-cta">
            <span>Khám phá mẫu Giáng sinh</span>
            <ArrowRight :size="16" />
          </RouterLink>
        </div>
      </section>

      <section v-if="showTemplates" class="dash-section">
        <div class="dash-section-head">
          <h2>Mẫu thiệp nổi bật</h2>
          <button
            type="button"
            class="dash-see-all"
            @click="
              activeTab = 'templates';
              activeCategory = 'Tất cả';
            "
          >
            <span>Xem tất cả</span>
            <ArrowRight :size="15" />
          </button>
        </div>

        <div class="dash-pills" role="tablist" aria-label="Danh mục mẫu thiệp">
          <button
            v-for="cat in categories"
            :key="cat"
            type="button"
            role="tab"
            :aria-selected="activeCategory === cat"
            class="dash-pill"
            :class="{ 'is-active': activeCategory === cat }"
            @click="activeCategory = cat"
          >
            {{ cat }}
          </button>
        </div>

        <div v-if="filteredTemplates.length" class="dash-template-grid">
          <article
            v-for="item in filteredTemplates"
            :key="item.id"
            class="dash-template-card"
            tabindex="0"
            role="button"
            @click="handleTemplateClick(item)"
            @keydown.enter.prevent="handleTemplateClick(item)"
            @keydown.space.prevent="handleTemplateClick(item)"
          >
            <div class="dash-template-thumb">
              <img
                :src="item.thumbnail.src"
                :srcset="item.thumbnail.srcset"
                sizes="(max-width: 600px) 45vw, 320px"
                :alt="item.title"
                class="dash-template-img"
                :class="{ 'is-ice-thumb': item.id === 'christmas-neon-2' }"
                loading="lazy"
                decoding="async"
                width="480"
                height="270"
              />
            </div>
            <div class="dash-template-body">
              <h3>{{ item.title }}</h3>
            </div>
          </article>
        </div>

        <div v-else class="dash-empty">
          <p>Các mẫu thiệp thuộc chủ đề "{{ activeCategory }}" đang được bổ sung.</p>
          <button type="button" class="dash-empty-reset" @click="activeCategory = 'Tất cả'">
            Xem tất cả mẫu hiện có
          </button>
        </div>
      </section>

      <section v-if="showMyCards" class="dash-section">
        <div class="dash-section-head">
          <h2>Thiệp của tôi</h2>
          <button type="button" class="dash-see-all" @click="activeTab = 'my-cards'">
            <span>Xem tất cả</span>
            <ArrowRight :size="15" />
          </button>
        </div>

        <div v-if="loadingCards" class="dash-empty">
          <p>Đang tải danh sách thiệp của bạn…</p>
        </div>

        <div v-else-if="myCards.length" class="dash-my-grid">
          <article v-for="card in myCards" :key="card.id" class="dash-my-card">
            <img :src="classicArtwork.src" :alt="card.title" class="dash-my-thumb" loading="lazy" decoding="async" />

            <div class="dash-my-meta">
              <h3>{{ card.title }}</h3>
              <span
                class="dash-status-pill"
                :class="card.status === 'PUBLISHED' ? 'is-published' : 'is-draft'"
              >
                <Check v-if="card.status === 'PUBLISHED'" :size="13" />
                <Pencil v-else :size="12" />
                <span>{{ card.status === 'PUBLISHED' ? 'Đã xuất bản' : 'Bản nháp' }}</span>
              </span>
            </div>

            <div class="dash-my-actions">
              <button
                type="button"
                class="dash-icon-btn"
                :aria-label="`Chỉnh sửa ${card.title}`"
                @click="handleEditCard(card)"
              >
                <Pencil :size="16" />
              </button>
              <button
                type="button"
                class="dash-icon-btn"
                :aria-label="`Sao chép liên kết ${card.title}`"
                @click="handleCopyCard(card)"
              >
                <Copy :size="16" />
              </button>
              <button
                type="button"
                class="dash-icon-btn"
                :aria-label="`Xóa ${card.title}`"
                @click="handleDeleteCard(card)"
              >
                <Trash2 :size="16" />
              </button>
            </div>
          </article>
        </div>

        <div v-else class="dash-empty">
          <p>Bạn chưa tạo tấm thiệp nào. Hãy bắt đầu với mẫu Giáng sinh lấp lánh!</p>
          <RouterLink to="/cards/new/christmas-01" class="dash-empty-reset" style="display:inline-block;text-decoration:none;">
            + Tạo thiệp Giáng sinh đầu tiên
          </RouterLink>
        </div>
      </section>
    </main>
  </div>
</template>

<style scoped>
.dash-page {
  min-height: 100vh;
  background: #fbf7f2;
  color: #211517;
  font-family: 'Be Vietnam Pro', system-ui, sans-serif;
  overflow-x: clip;
}

.dash-header {
  position: sticky;
  top: 0;
  z-index: 30;
  background: rgba(255, 252, 248, 0.94);
  backdrop-filter: blur(10px);
  border-bottom: 1px solid #ede3da;
}

.dash-header-inner {
  width: min(1240px, 100% - 48px);
  min-height: 68px;
  margin: 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
}

.dash-brand {
  flex: 0 0 auto;
}

.dash-nav {
  display: flex;
  align-items: stretch;
  gap: 28px;
  height: 68px;
}

.dash-nav-tab {
  position: relative;
  border: 0;
  background: transparent;
  padding: 0 4px;
  font: inherit;
  font-size: 0.94rem;
  font-weight: 500;
  color: #6b5a5d;
  cursor: pointer;
  transition: color 0.18s ease;
  white-space: nowrap;
}

.dash-nav-tab:hover {
  color: #211517;
}

.dash-nav-tab.is-active {
  color: #781326;
  font-weight: 600;
}

.dash-nav-tab.is-active::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 2.5px;
  border-radius: 999px;
  background: #781326;
}

.dash-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  flex: 0 0 auto;
}

.dash-user-group {
  position: relative;
  display: flex;
  align-items: center;
}

.dash-user-trigger {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 4px 12px 4px 5px;
  border-radius: 999px;
  border: 1px solid #eadfd6;
  background: #ffffff;
  color: #211517;
  font: inherit;
  cursor: pointer;
  transition: border-color 0.18s ease, box-shadow 0.18s ease;
}

.dash-user-trigger:hover {
  border-color: #d6b6bc;
  box-shadow: 0 4px 14px rgba(120, 19, 38, 0.08);
}

.dash-avatar-circle {
  width: 34px;
  height: 34px;
  border-radius: 999px;
  background: #f3dce0;
  border: 1px solid #e5c4ca;
  color: #781326;
  font-weight: 700;
  font-size: 0.92rem;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  overflow: hidden;
}

.dash-avatar-circle img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.dash-user-name {
  max-width: 170px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.9rem;
  font-weight: 600;
  color: #2c1d20;
}

.dash-chevron {
  color: #6b5a5d;
  transition: transform 0.2s ease;
  flex-shrink: 0;
}

.dash-chevron.is-open {
  transform: rotate(180deg);
}

.dash-account-popover {
  position: absolute;
  top: calc(100% + 10px);
  right: 0;
  min-width: 248px;
  border-radius: 14px;
  background: #ffffff;
  border: 1px solid #eadfd6;
  box-shadow: 0 18px 40px rgba(33, 21, 23, 0.14);
  overflow: hidden;
  z-index: 40;
}

.dash-popover-head {
  padding: 14px 16px 12px;
  border-bottom: 1px solid #f2e9e1;
  background: #fdfaf7;
}

.dash-popover-name {
  margin: 0;
  font-weight: 700;
  font-size: 0.95rem;
  color: #211517;
}

.dash-popover-email {
  margin: 3px 0 8px;
  font-size: 0.82rem;
  color: #705f62;
  word-break: break-word;
}

.dash-popover-role {
  display: inline-block;
  padding: 3px 9px;
  border-radius: 999px;
  background: #f8ecee;
  color: #781326;
  font-size: 0.75rem;
  font-weight: 600;
}

.dash-popover-list {
  padding: 6px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.dash-popover-item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 11px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: #38282b;
  font: inherit;
  font-size: 0.88rem;
  font-weight: 500;
  text-align: left;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.dash-popover-item:hover:not(:disabled) {
  background: #f7efe8;
  color: #781326;
}

.dash-popover-item.is-danger {
  color: #a11932;
}

.dash-popover-item.is-danger:hover:not(:disabled) {
  background: #fdecec;
}

.dash-popover-item:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.dash-popover-sep {
  height: 1px;
  margin: 4px 8px;
  background: #f0e6de;
}

.dash-modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 80;
  background: rgba(24, 9, 13, 0.45);
  backdrop-filter: blur(4px);
  display: grid;
  place-items: center;
  padding: 20px;
}

.dash-modal {
  width: min(440px, 100%);
  border-radius: 16px;
  background: #ffffff;
  border: 1px solid #eadfd6;
  box-shadow: 0 24px 54px rgba(24, 9, 13, 0.22);
  overflow: hidden;
}

.dash-modal-head {
  padding: 16px 20px;
  border-bottom: 1px solid #f0e6de;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.dash-modal-head h2 {
  margin: 0;
  font-family: 'Playfair Display Variable', 'Playfair Display', Georgia, serif;
  font-size: 1.25rem;
  color: #211517;
}

.dash-modal-close {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  border: 0;
  background: transparent;
  color: #6b5a5d;
  display: grid;
  place-items: center;
  cursor: pointer;
}

.dash-modal-close:hover {
  background: #f5ede6;
  color: #211517;
}

.dash-modal-body {
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.dash-profile-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid #f4ece5;
  font-size: 0.9rem;
}

.dash-profile-row:last-child {
  padding-bottom: 0;
  border-bottom: 0;
}

.dash-profile-row span {
  color: #6d5c5f;
}

.dash-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.dash-field span {
  font-size: 0.85rem;
  font-weight: 600;
  color: #3d2d30;
}

.dash-field input {
  width: 100%;
  box-sizing: border-box;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid #dfd3c8;
  font: inherit;
  font-size: 0.92rem;
}

.dash-field input:focus {
  outline: none;
  border-color: #781326;
}

.dash-modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 4px;
}

.dash-modal-cancel,
.dash-modal-submit {
  min-height: 38px;
  padding: 0 16px;
  border-radius: 10px;
  font: inherit;
  font-size: 0.88rem;
  font-weight: 600;
  cursor: pointer;
}

.dash-modal-cancel {
  border: 1px solid #dfd1c4;
  background: #ffffff;
  color: #4f3d40;
}

.dash-modal-submit {
  border: 1px solid #781326;
  background: #781326;
  color: #fffaf4;
}

.dash-main {
  width: min(1240px, 100% - 48px);
  margin: 0 auto;
  padding: 28px 0 56px;
}

.dash-greeting h1 {
  margin: 0;
  font-family: 'Playfair Display Variable', 'Playfair Display', Georgia, serif;
  font-size: clamp(1.85rem, 3vw, 2.35rem);
  font-weight: 700;
  line-height: 1.15;
  color: #1f1416;
}

.dash-subtitle {
  margin: 6px 0 0;
  font-size: 0.98rem;
  color: #6d5c5f;
}

.dash-alert,
.dash-toast {
  margin: 16px 0 0;
  padding: 11px 15px;
  border-radius: 10px;
  font-size: 0.9rem;
}

.dash-alert {
  background: #fdecec;
  border: 1px solid #f5c2c2;
  color: #8c192b;
}

.dash-toast {
  background: #fff4e3;
  border: 1px solid #ebd4b0;
  color: #633c11;
}

.dash-hero {
  position: relative;
  margin-top: 22px;
  min-height: 236px;
  border-radius: 18px;
  overflow: hidden;
  display: flex;
  align-items: center;
  background: #420813;
  box-shadow: 0 18px 40px rgba(64, 10, 21, 0.18);
}

.dash-hero-bg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: right center;
  pointer-events: none;
}

.dash-hero-scrim {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    90deg,
    rgba(66, 8, 19, 0.92) 0%,
    rgba(66, 8, 19, 0.72) 44%,
    rgba(66, 8, 19, 0.12) 72%,
    transparent 100%
  );
  pointer-events: none;
}

.dash-hero-copy {
  position: relative;
  z-index: 2;
  max-width: 560px;
  padding: 36px 32px 36px 64px;
}

.dash-hero-copy h2 {
  margin: 0;
  font-family: 'Playfair Display Variable', 'Playfair Display', Georgia, serif;
  font-size: clamp(1.65rem, 3vw, 2.35rem);
  font-weight: 600;
  line-height: 1.18;
  color: #fffaf2;
  text-shadow: 0 2px 12px rgba(24, 3, 7, 0.35);
}

.dash-hero-copy p {
  margin: 10px 0 22px;
  font-size: 0.98rem;
  color: rgba(255, 244, 229, 0.9);
}

.dash-hero-cta {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 42px;
  padding: 0 20px;
  border-radius: 10px;
  background: #fbf2e3;
  color: #4f0c1a;
  text-decoration: none;
  font-size: 0.92rem;
  font-weight: 600;
  box-shadow: 0 8px 20px rgba(24, 4, 8, 0.25);
  transition: transform 0.18s ease, background-color 0.18s ease;
}

.dash-hero-cta:hover {
  background: #ffffff;
  transform: translateY(-1px);
}

.dash-section {
  margin-top: 34px;
}

.dash-section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.dash-section-head h2 {
  margin: 0;
  font-family: 'Playfair Display Variable', 'Playfair Display', Georgia, serif;
  font-size: 1.5rem;
  font-weight: 700;
  color: #1f1416;
}

.dash-see-all {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  border: 0;
  background: transparent;
  padding: 4px 2px;
  color: #781326;
  font: inherit;
  font-size: 0.9rem;
  font-weight: 600;
  cursor: pointer;
}

.dash-see-all:hover {
  text-decoration: underline;
}

.dash-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 14px;
}

.dash-pill {
  min-height: 36px;
  padding: 0 16px;
  border-radius: 999px;
  border: 1px solid #e4d9cf;
  background: #ffffff;
  color: #4f3f42;
  font: inherit;
  font-size: 0.86rem;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.16s ease;
}

.dash-pill:hover {
  border-color: #781326;
  color: #781326;
}

.dash-pill.is-active {
  background: #781326;
  border-color: #781326;
  color: #fffaf4;
  font-weight: 600;
}

.dash-template-grid {
  margin-top: 18px;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 18px;
}

.dash-template-card {
  background: #ffffff;
  border: 1px solid #eadfd6;
  border-radius: 14px;
  overflow: hidden;
  cursor: pointer;
  box-shadow: 0 6px 18px rgba(33, 21, 23, 0.04);
  transition: transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease;
}

.dash-template-card:hover,
.dash-template-card:focus-visible {
  transform: translateY(-3px);
  border-color: #d6b6bc;
  box-shadow: 0 14px 28px rgba(64, 10, 21, 0.1);
  outline: none;
}

.dash-template-thumb {
  position: relative;
  aspect-ratio: 16 / 10;
  overflow: hidden;
  background: #f3ece5;
}

.dash-template-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: transform 0.35s ease;
}

.dash-template-img.is-ice-thumb {
  filter: hue-rotate(155deg) saturate(1.15);
}

.dash-template-card:hover .dash-template-img {
  transform: scale(1.04);
}

.dash-template-body {
  padding: 13px 16px 15px;
}

.dash-template-body h3 {
  margin: 0;
  font-size: 0.96rem;
  font-weight: 600;
  color: #211517;
}

.dash-empty {
  margin-top: 18px;
  padding: 28px 20px;
  border-radius: 14px;
  background: #ffffff;
  border: 1px dashed #dccfc3;
  text-align: center;
  color: #6b5a5d;
}

.dash-empty p {
  margin: 0 0 12px;
}

.dash-empty-reset {
  padding: 8px 16px;
  border-radius: 999px;
  border: 1px solid #781326;
  background: #fff;
  color: #781326;
  font: inherit;
  font-size: 0.86rem;
  font-weight: 600;
  cursor: pointer;
}

.dash-my-grid {
  margin-top: 16px;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px;
}

.dash-my-card {
  display: grid;
  grid-template-columns: 112px minmax(0, 1fr) auto;
  align-items: center;
  gap: 16px;
  padding: 14px 18px;
  border-radius: 14px;
  background: #ffffff;
  border: 1px solid #eadfd6;
  box-shadow: 0 6px 18px rgba(33, 21, 23, 0.04);
}

.dash-my-thumb {
  width: 112px;
  height: 70px;
  border-radius: 9px;
  object-fit: cover;
  display: block;
}

.dash-my-meta {
  min-width: 0;
}

.dash-my-meta h3 {
  margin: 0 0 8px;
  font-size: 0.98rem;
  font-weight: 600;
  color: #211517;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dash-status-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 0.78rem;
  font-weight: 600;
}

.dash-status-pill.is-published {
  background: #e2f1e4;
  color: #256436;
}

.dash-status-pill.is-draft {
  background: #f5ece1;
  color: #7c582b;
}

.dash-my-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  padding-left: 12px;
  border-left: 1px solid #f0e6de;
}

.dash-icon-btn {
  width: 34px;
  height: 34px;
  border-radius: 8px;
  border: 0;
  background: transparent;
  color: #5e4f52;
  display: grid;
  place-items: center;
  cursor: pointer;
  transition: background-color 0.16s ease, color 0.16s ease;
}

.dash-icon-btn:hover {
  background: #f7efe8;
  color: #781326;
}

.spinner {
  animation: spin 0.9s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

@media (max-width: 1024px) {
  .dash-template-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .dash-my-grid {
    grid-template-columns: 1fr;
  }

  .dash-hero-copy {
    padding: 32px 28px 32px 36px;
  }
}

@media (max-width: 768px) {
  .dash-header-inner,
  .dash-main {
    width: min(100% - 32px, 1240px);
  }

  .dash-header-inner {
    flex-wrap: wrap;
    padding: 10px 0;
    gap: 10px;
  }

  .dash-nav {
    order: 3;
    width: 100%;
    height: 42px;
    gap: 20px;
    overflow-x: auto;
    border-top: 1px solid #f2e8df;
  }

  .dash-hero {
    min-height: 220px;
    align-items: flex-end;
  }

  .dash-hero-bg {
    object-position: 78% center;
  }

  .dash-hero-scrim {
    background: linear-gradient(
      180deg,
      rgba(66, 8, 19, 0.45) 0%,
      rgba(66, 8, 19, 0.86) 65%,
      rgba(66, 8, 19, 0.94) 100%
    );
  }

  .dash-hero-copy {
    padding: 26px 22px;
  }
}

@media (max-width: 540px) {
  .dash-user-name {
    max-width: 110px;
    font-size: 0.84rem;
  }

  .dash-template-grid {
    grid-template-columns: 1fr;
  }

  .dash-my-card {
    grid-template-columns: 84px minmax(0, 1fr);
  }

  .dash-my-thumb {
    width: 84px;
    height: 60px;
  }

  .dash-my-actions {
    grid-column: 1 / -1;
    justify-content: flex-end;
    padding-left: 0;
    padding-top: 8px;
    border-left: 0;
    border-top: 1px solid #f0e6de;
  }
}
</style>
