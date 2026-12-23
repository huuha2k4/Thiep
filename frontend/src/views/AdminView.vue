<script setup lang="ts">
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Home,
  Image as ImageIcon,
  Layers,
  LoaderCircle,
  Lock,
  LogOut,
  MoreHorizontal,
  Music,
  Pause,
  Play,
  Plus,
  Search,
  Unlock,
  Upload,
  Users,
} from '@lucide/vue';
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { RouterLink, useRouter } from 'vue-router';
import heroChristmasUrl from '../assets/dashboard/hero-christmas.jpg';
import tplChristmasClassicUrl from '../assets/dashboard/tpl-christmas-classic.jpg';
import tplChristmasNeonUrl from '../assets/dashboard/tpl-christmas-neon.jpg';
import tplTetUrl from '../assets/dashboard/tpl-tet.jpg';
import tplWeddingUrl from '../assets/dashboard/tpl-wedding.jpg';
import BrandMark from '../components/BrandMark.vue';
import {
  listMusic,
  listUsers,
  setUserStatus,
  updateMusic,
  uploadMusic,
  type AdminUser,
  type MusicTrack,
} from '../services/admin';
import { useAuthStore } from '../stores/auth';
import { authError } from '../utils/auth-form';

type AdminSection = 'overview' | 'templates' | 'categories' | 'banner' | 'music' | 'users';

interface TemplateRow {
  id: string;
  name: string;
  category: string;
  active: boolean;
  thumb: string;
  demoPath?: string;
}

const auth = useAuthStore();
const router = useRouter();

const section = ref<AdminSection>('overview');
const error = ref('');
const notice = ref('');
const busy = ref(false);
const menuOpen = ref(false);
const userMenuRef = ref<HTMLElement | null>(null);

const users = ref<AdminUser[]>([]);
const totalUsers = ref(0);
const offset = ref(0);
const search = ref('');
const statusFilter = ref('');
let activeSearch = '';
let activeStatus = '';
const limit = 20;

const tracks = ref<MusicTrack[]>([]);
const maxBytes = ref(0);
const label = ref('');
const audioFile = ref<File>();
const fileInput = ref<HTMLInputElement>();
const bannerImageInput = ref<HTMLInputElement>();
const bannerImagePreview = ref<string | null>(null);
const templateImageInput = ref<HTMLInputElement>();
const showNewTemplateForm = ref(false);
const newTemplateForm = ref({
  name: '',
  category: 'Giáng sinh',
  thumb: '',
});

const playingKey = ref<string | null>(null);
let previewAudio: HTMLAudioElement | null = null;

const templateRows = ref<TemplateRow[]>([
  {
    id: 'christmas-01',
    name: 'Giáng sinh lấp lánh',
    category: 'Giáng sinh',
    active: true,
    thumb: tplChristmasClassicUrl,
    demoPath: '/demo/christmas-01',
  },
  {
    id: 'christmas-neon',
    name: 'Cây thông Neon',
    category: 'Giáng sinh',
    active: true,
    thumb: tplChristmasNeonUrl,
    demoPath: '/demo/christmas-neon',
  },
  {
    id: 'christmas-neon-2',
    name: 'Cây thông Noel 2',
    category: 'Giáng sinh',
    active: true,
    thumb: tplChristmasNeonUrl,
    demoPath: '/demo/christmas-neon-2',
  },
  {
    id: 'tet-an-khang',
    name: 'Tết an khang',
    category: 'Tết Nguyên Đán',
    active: false,
    thumb: tplTetUrl,
  },
  {
    id: 'wedding-elegant',
    name: 'Thiệp cưới thanh lịch',
    category: 'Cưới hỏi',
    active: false,
    thumb: tplWeddingUrl,
  },
]);

const categoryRows = ref([
  { id: 'christmas', name: 'Giáng sinh', count: 3, active: true },
  { id: 'tet', name: 'Tết Nguyên Đán', count: 1, active: true },
  { id: 'birthday', name: 'Sinh nhật', count: 0, active: false },
  { id: 'wedding', name: 'Cưới hỏi', count: 1, active: true },
]);

const bannerForm = ref({
  title: 'Gửi yêu thương mùa Giáng sinh',
  subtitle: 'Tạo một tấm thiệp thật đặc biệt cho người bạn thương.',
  ctaLabel: 'Khám phá mẫu Giáng sinh',
  active: true,
});

const sectionTitle = computed(() => {
  switch (section.value) {
    case 'overview':
      return 'Tổng quan';
    case 'templates':
      return 'Mẫu thiệp';
    case 'categories':
      return 'Danh mục';
    case 'banner':
      return 'Banner';
    case 'music':
      return 'Nhạc nền';
    case 'users':
      return 'Người dùng';
    default:
      return 'Tổng quan';
  }
});

const activeTemplateCount = computed(() => templateRows.value.filter((t) => t.active).length);
const range = computed(() =>
  totalUsers.value ? `${offset.value + 1}–${Math.min(offset.value + limit, totalUsers.value)}` : '0',
);
const userInitial = computed(() => {
  const name = auth.user?.fullName?.trim();
  if (!name) return 'A';
  const parts = name.split(/\s+/);
  return (parts[parts.length - 1] ?? name).charAt(0).toUpperCase();
});

async function execute(action: () => Promise<void>) {
  if (busy.value) return;
  busy.value = true;
  error.value = '';
  notice.value = '';
  try {
    await action();
  } catch (cause) {
    error.value = authError(cause);
  } finally {
    busy.value = false;
  }
}

async function fetchUsers(pageOffset: number, keyword: string, filter: string) {
  const result = await listUsers(keyword, filter, limit, pageOffset);
  users.value = result.items;
  totalUsers.value = result.total;
  offset.value = pageOffset;
  activeSearch = keyword;
  activeStatus = filter;
}

async function fetchMusic() {
  const result = await listMusic();
  tracks.value = result.items;
  maxBytes.value = result.maxBytes;
}

function searchUsers() {
  return execute(() => fetchUsers(0, search.value.trim(), statusFilter.value));
}

function page(delta: number) {
  return execute(() => fetchUsers(offset.value + delta * limit, activeSearch, activeStatus));
}

async function openSection(next: AdminSection) {
  section.value = next;
  error.value = '';
  notice.value = '';
  if (next === 'users' && !users.value.length) {
    await execute(() => fetchUsers(0, '', ''));
  } else if (next === 'music' && !tracks.value.length) {
    await execute(fetchMusic);
  }
}

function toggleUser(user: AdminUser) {
  return execute(async () => {
    const next = user.status === 'ACTIVE' ? 'DISABLED' : 'ACTIVE';
    await setUserStatus(user.id, next);
    const targetOffset =
      activeStatus && users.value.length === 1 ? Math.max(0, offset.value - limit) : offset.value;
    await fetchUsers(targetOffset, activeSearch, activeStatus);
    notice.value = next === 'DISABLED' ? 'Đã khóa tài khoản.' : 'Đã mở khóa tài khoản.';
  });
}

function chooseFile(event: Event) {
  const picked = (event.target as HTMLInputElement).files?.[0];
  audioFile.value = picked;
  if (picked && !label.value.trim()) {
    label.value = picked.name.replace(/\.[^.]+$/, '');
  }
}

function chooseBannerImage(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0];
  (event.target as HTMLInputElement).value = '';
  if (!file) return;
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    error.value = 'Chỉ hỗ trợ ảnh JPG, PNG hoặc WebP.';
    return;
  }
  if (bannerImagePreview.value) URL.revokeObjectURL(bannerImagePreview.value);
  bannerImagePreview.value = URL.createObjectURL(file);
  error.value = '';
  notice.value = 'Đã chọn ảnh banner mới để xem trước. Bấm "Lưu cấu hình banner" (cần API `/admin/banner` ở BE để lưu vĩnh viễn).';
}

function chooseTemplateImage(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0];
  (event.target as HTMLInputElement).value = '';
  if (!file) return;
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    error.value = 'Chỉ hỗ trợ ảnh JPG, PNG hoặc WebP.';
    return;
  }
  if (newTemplateForm.value.thumb.startsWith('blob:')) {
    URL.revokeObjectURL(newTemplateForm.value.thumb);
  }
  newTemplateForm.value.thumb = URL.createObjectURL(file);
  if (!newTemplateForm.value.name.trim()) {
    newTemplateForm.value.name = file.name.replace(/\.[^.]+$/, '');
  }
}

function addLocalTemplate() {
  const name = newTemplateForm.value.name.trim();
  if (!name) {
    error.value = 'Vui lòng nhập tên mẫu thiệp.';
    return;
  }
  templateRows.value.unshift({
    id: `custom-${Date.now()}`,
    name,
    category: newTemplateForm.value.category,
    active: true,
    thumb: newTemplateForm.value.thumb || tplChristmasClassicUrl,
  });
  newTemplateForm.value = { name: '', category: 'Giáng sinh', thumb: '' };
  showNewTemplateForm.value = false;
  notice.value = 'Đã thêm mẫu thiệp vào danh sách xem trước (cần API `/admin/templates` ở BE để lưu DB).';
}

function addTrack() {
  if (!audioFile.value) {
    fileInput.value?.click();
    return;
  }
  return execute(async () => {
    const file = audioFile.value;
    const title = label.value.trim();
    if (!file || !title) {
      error.value = 'Điền tên bài và chọn tệp MP3 hoặc WAV.';
      return;
    }
    if (maxBytes.value && file.size > maxBytes.value) {
      error.value = `Tệp nhạc vượt giới hạn ${Math.round(maxBytes.value / 1048576)} MB.`;
      return;
    }
    tracks.value.unshift(await uploadMusic(title, file));
    label.value = '';
    audioFile.value = undefined;
    if (fileInput.value) fileInput.value.value = '';
    notice.value = 'Đã thêm nhạc vào thư viện.';
  });
}

function saveTrack(track: MusicTrack, changes: { label?: string; enabled?: boolean }) {
  return execute(async () => {
    const updated = await updateMusic(track.key, changes);
    Object.assign(track, updated);
    notice.value = 'Đã cập nhật bản nhạc.';
  });
}

function togglePlayTrack(track: MusicTrack) {
  if (!track.previewUrl) {
    notice.value = 'Bản nhạc chưa có URL nghe trước.';
    return;
  }
  if (playingKey.value === track.key && previewAudio) {
    previewAudio.pause();
    playingKey.value = null;
    return;
  }
  if (previewAudio) {
    previewAudio.pause();
    previewAudio.src = '';
  }
  previewAudio = new Audio(track.previewUrl);
  previewAudio.onended = () => {
    playingKey.value = null;
  };
  playingKey.value = track.key;
  void previewAudio.play().catch(() => {
    playingKey.value = null;
  });
}

function formatSize(bytes: number) {
  if (!bytes) return '—';
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function handleBannerSave() {
  notice.value = 'Đã lưu xem trước banner. Cần bổ sung API `/admin/banner` ở Backend để lưu vào cơ sở dữ liệu.';
}

async function logout() {
  await auth.logout();
  await router.replace({ name: 'login' });
}

function handleDocClick(e: MouseEvent) {
  if (!menuOpen.value) return;
  if (userMenuRef.value && !userMenuRef.value.contains(e.target as Node)) {
    menuOpen.value = false;
  }
}

onMounted(async () => {
  document.addEventListener('click', handleDocClick);
  await execute(async () => {
    await Promise.all([fetchUsers(0, '', ''), fetchMusic()]);
  });
});

onBeforeUnmount(() => {
  document.removeEventListener('click', handleDocClick);
  if (previewAudio) {
    previewAudio.pause();
    previewAudio.src = '';
    previewAudio = null;
  }
  if (bannerImagePreview.value) {
    URL.revokeObjectURL(bannerImagePreview.value);
  }
});
</script>

<template>
  <div class="adm-shell">
    <aside class="adm-sidebar">
      <div class="adm-brand-box">
        <BrandMark to="/admin" />
        <p class="adm-brand-sub">Quản trị hệ thống</p>
      </div>

      <nav class="adm-nav" aria-label="Danh mục quản trị">
        <button
          type="button"
          class="adm-nav-item"
          :class="{ 'is-active': section === 'overview' }"
          @click="openSection('overview')"
        >
          <Home :size="18" />
          <span>Tổng quan</span>
        </button>
        <button
          type="button"
          class="adm-nav-item"
          :class="{ 'is-active': section === 'templates' }"
          @click="openSection('templates')"
        >
          <ImageIcon :size="18" />
          <span>Mẫu thiệp</span>
        </button>
        <button
          type="button"
          class="adm-nav-item"
          :class="{ 'is-active': section === 'categories' }"
          @click="openSection('categories')"
        >
          <Layers :size="18" />
          <span>Danh mục</span>
        </button>
        <button
          type="button"
          class="adm-nav-item"
          :class="{ 'is-active': section === 'banner' }"
          @click="openSection('banner')"
        >
          <ImageIcon :size="18" />
          <span>Banner</span>
        </button>
        <button
          type="button"
          class="adm-nav-item"
          :class="{ 'is-active': section === 'music' }"
          @click="openSection('music')"
        >
          <Music :size="18" />
          <span>Nhạc nền</span>
        </button>
        <button
          type="button"
          class="adm-nav-item"
          :class="{ 'is-active': section === 'users' }"
          @click="openSection('users')"
        >
          <Users :size="18" />
          <span>Người dùng</span>
        </button>
      </nav>

      <div class="adm-sidebar-foot">
        <div class="adm-role-chip">
          <span class="adm-avatar-sm">{{ userInitial }}</span>
          <span>Quản trị viên</span>
        </div>
      </div>
    </aside>

    <div class="adm-workspace">
      <header class="adm-topbar">
        <div class="adm-breadcrumb">
          <span>Quản trị</span>
          <span class="sep">/</span>
          <strong>{{ sectionTitle }}</strong>
        </div>

        <div ref="userMenuRef" class="adm-user-wrap">
          <button type="button" class="adm-user-btn" @click="menuOpen = !menuOpen">
            <span class="adm-avatar-sm">{{ userInitial }}</span>
            <span class="adm-user-label">{{ auth.user?.fullName || 'Admin' }}</span>
            <ChevronDown :size="15" />
          </button>

          <div v-if="menuOpen" class="adm-dropdown">
            <button type="button" class="adm-drop-item is-danger" @click="logout">
              <LogOut :size="15" />
              <span>Đăng xuất</span>
            </button>
          </div>
        </div>
      </header>

      <main id="main" class="adm-main">
        <div class="adm-page-head">
          <h1>{{ sectionTitle }}</h1>
          <button
            v-if="section === 'overview' || section === 'templates'"
            type="button"
            class="adm-primary-btn"
            @click="
              openSection('templates');
              showNewTemplateForm = true;
            "
          >
            <Plus :size="16" />
            <span>Thêm mẫu thiệp</span>
          </button>
        </div>

        <p v-if="error" class="adm-alert" role="alert">{{ error }}</p>
        <p v-if="notice" class="adm-notice" role="status">{{ notice }}</p>

        <template v-if="section === 'overview'">
          <div class="adm-kpi-grid">
            <article class="adm-kpi-card">
              <span class="adm-kpi-icon"><Users :size="20" /></span>
              <div>
                <p>Người dùng</p>
                <strong>{{ totalUsers }}</strong>
              </div>
            </article>
            <article class="adm-kpi-card">
              <span class="adm-kpi-icon"><ImageIcon :size="20" /></span>
              <div>
                <p>Thiệp đã tạo</p>
                <strong>—</strong>
              </div>
            </article>
            <article class="adm-kpi-card">
              <span class="adm-kpi-icon"><Layers :size="20" /></span>
              <div>
                <p>Mẫu đang hoạt động</p>
                <strong>{{ activeTemplateCount }}</strong>
              </div>
            </article>
          </div>

          <div class="adm-mid-grid">
            <section class="adm-card">
              <div class="adm-card-head">
                <h2>Mẫu thiệp</h2>
                <button type="button" class="adm-link-btn" @click="openSection('templates')">
                  Xem tất cả →
                </button>
              </div>

              <div class="adm-table-wrap">
                <table class="adm-table">
                  <thead>
                    <tr>
                      <th>Mẫu</th>
                      <th>Tên mẫu</th>
                      <th>Danh mục</th>
                      <th>Trạng thái</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="tpl in templateRows.slice(0, 3)" :key="tpl.id">
                      <td><img :src="tpl.thumb" :alt="tpl.name" class="adm-thumb" /></td>
                      <td><strong>{{ tpl.name }}</strong></td>
                      <td>{{ tpl.category }}</td>
                      <td>
                        <span class="adm-pill" :class="tpl.active ? 'is-on' : 'is-off'">
                          • {{ tpl.active ? 'Hoạt động' : 'Đang ẩn' }}
                        </span>
                      </td>
                      <td class="adm-td-right">
                        <RouterLink
                          v-if="tpl.demoPath"
                          :to="tpl.demoPath"
                          target="_blank"
                          class="adm-icon-btn"
                          title="Xem mẫu"
                        >
                          <MoreHorizontal :size="16" />
                        </RouterLink>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>

            <section class="adm-card">
              <div class="adm-card-head">
                <h2>Banner hiện tại</h2>
              </div>

              <div class="adm-banner-preview">
                <img :src="bannerImagePreview || heroChristmasUrl" alt="Banner Giáng sinh" />
                <div class="adm-banner-overlay">
                  <strong>{{ bannerForm.title }}</strong>
                </div>
              </div>

              <div class="adm-banner-foot">
                <div>
                  <p class="adm-banner-name">{{ bannerForm.title }}</p>
                  <span class="adm-pill is-on">• {{ bannerForm.active ? 'Đang hiển thị' : 'Đang ẩn' }}</span>
                </div>
                <button type="button" class="adm-outline-btn" @click="openSection('banner')">
                  Chỉnh sửa banner
                </button>
              </div>
            </section>
          </div>

          <section class="adm-card adm-mt">
            <div class="adm-card-head">
              <h2>Nhạc nền</h2>
              <div class="adm-head-actions">
                <button type="button" class="adm-primary-btn" @click="openSection('music')">
                  <Plus :size="15" />
                  <span>Thêm nhạc</span>
                </button>
                <button type="button" class="adm-link-btn" @click="openSection('music')">
                  Quản lý nhạc →
                </button>
              </div>
            </div>

            <div class="adm-table-wrap">
              <table class="adm-table">
                <thead>
                  <tr>
                    <th style="width: 48px" />
                    <th>Tên bài nhạc</th>
                    <th>Dung lượng</th>
                    <th>Trạng thái</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="track in tracks.slice(0, 4)" :key="track.key">
                    <td>
                      <button
                        type="button"
                        class="adm-play-btn"
                        :aria-label="`Nghe thử ${track.label}`"
                        @click="togglePlayTrack(track)"
                      >
                        <Pause v-if="playingKey === track.key" :size="14" />
                        <Play v-else :size="14" />
                      </button>
                    </td>
                    <td><strong>{{ track.label }}</strong></td>
                    <td>{{ formatSize(track.sizeBytes) }}</td>
                    <td>
                      <span class="adm-pill" :class="track.enabled ? 'is-on' : 'is-off'">
                        • {{ track.enabled ? 'Hoạt động' : 'Đang ẩn' }}
                      </span>
                    </td>
                    <td class="adm-td-right">
                      <button
                        type="button"
                        class="adm-outline-btn"
                        :disabled="busy"
                        @click="saveTrack(track, { enabled: !track.enabled })"
                      >
                        {{ track.enabled ? 'Ẩn' : 'Bật' }}
                      </button>
                    </td>
                  </tr>
                  <tr v-if="!tracks.length">
                    <td colspan="5" class="adm-empty-cell">Chưa có bài nhạc nào trong thư viện.</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
        </template>

        <template v-else-if="section === 'templates'">
          <section class="adm-card">
            <div class="adm-card-head">
              <h2>Danh sách mẫu thiệp</h2>
              <button
                type="button"
                class="adm-outline-btn"
                @click="showNewTemplateForm = !showNewTemplateForm"
              >
                <Plus :size="15" />
                <span>{{ showNewTemplateForm ? 'Đóng' : 'Tạo mẫu mới' }}</span>
              </button>
            </div>

            <form v-if="showNewTemplateForm" class="adm-new-tpl-box" @submit.prevent="addLocalTemplate">
              <div class="adm-upload-row">
                <input
                  v-model="newTemplateForm.name"
                  type="text"
                  placeholder="Tên mẫu thiệp (ví dụ: Thiệp Noel 3)"
                />
                <select v-model="newTemplateForm.category">
                  <option value="Giáng sinh">Giáng sinh</option>
                  <option value="Tết Nguyên Đán">Tết Nguyên Đán</option>
                  <option value="Sinh nhật">Sinh nhật</option>
                  <option value="Cưới hỏi">Cưới hỏi</option>
                </select>
                <button
                  type="button"
                  class="adm-outline-btn"
                  @click="templateImageInput?.click()"
                >
                  <Upload :size="15" />
                  <span>{{ newTemplateForm.thumb ? 'Đổi ảnh mẫu' : 'Chọn ảnh từ máy' }}</span>
                </button>
                <input
                  ref="templateImageInput"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  hidden
                  @change="chooseTemplateImage"
                />
                <button type="submit" class="adm-primary-btn">Thêm vào danh sách</button>
              </div>
              <img
                v-if="newTemplateForm.thumb"
                :src="newTemplateForm.thumb"
                alt="Xem trước mẫu"
                class="adm-tpl-preview"
              />
            </form>
            <div class="adm-table-wrap">
              <table class="adm-table">
                <thead>
                  <tr>
                    <th>Ảnh</th>
                    <th>Tên mẫu</th>
                    <th>Danh mục</th>
                    <th>Trạng thái</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="tpl in templateRows" :key="tpl.id">
                    <td><img :src="tpl.thumb" :alt="tpl.name" class="adm-thumb" /></td>
                    <td><strong>{{ tpl.name }}</strong></td>
                    <td>{{ tpl.category }}</td>
                    <td>
                      <span class="adm-pill" :class="tpl.active ? 'is-on' : 'is-off'">
                        • {{ tpl.active ? 'Hoạt động' : 'Đang ẩn' }}
                      </span>
                    </td>
                    <td class="adm-td-right">
                      <button
                        type="button"
                        class="adm-outline-btn"
                        @click="tpl.active = !tpl.active"
                      >
                        {{ tpl.active ? 'Ẩn mẫu' : 'Kích hoạt' }}
                      </button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
        </template>

        <template v-else-if="section === 'categories'">
          <section class="adm-card">
            <div class="adm-card-head">
              <h2>Danh mục mẫu thiệp</h2>
              <span class="adm-hint">Cần API `/admin/categories` ở Backend để đồng bộ DB.</span>
            </div>
            <div class="adm-table-wrap">
              <table class="adm-table">
                <thead>
                  <tr>
                    <th>Tên danh mục</th>
                    <th>Số mẫu</th>
                    <th>Trạng thái</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="cat in categoryRows" :key="cat.id">
                    <td><strong>{{ cat.name }}</strong></td>
                    <td>{{ cat.count }}</td>
                    <td>
                      <span class="adm-pill" :class="cat.active ? 'is-on' : 'is-off'">
                        • {{ cat.active ? 'Hoạt động' : 'Đang ẩn' }}
                      </span>
                    </td>
                    <td class="adm-td-right">
                      <button type="button" class="adm-outline-btn" @click="cat.active = !cat.active">
                        {{ cat.active ? 'Ẩn' : 'Bật' }}
                      </button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
        </template>

        <template v-else-if="section === 'banner'">
          <section class="adm-card">
            <div class="adm-card-head">
              <h2>Chỉnh sửa Banner trang chủ</h2>
            </div>

            <div class="adm-banner-editor">
              <div class="adm-banner-preview large">
                <img :src="bannerImagePreview || heroChristmasUrl" alt="Banner" />
                <div class="adm-banner-overlay">
                  <strong>{{ bannerForm.title }}</strong>
                  <span>{{ bannerForm.subtitle }}</span>
                </div>
              </div>

              <form class="adm-form" @submit.prevent="handleBannerSave">
                <div class="adm-upload-row">
                  <button
                    type="button"
                    class="adm-outline-btn"
                    @click="bannerImageInput?.click()"
                  >
                    <Upload :size="15" />
                    <span>Chọn ảnh banner từ máy</span>
                  </button>
                  <input
                    ref="bannerImageInput"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    hidden
                    @change="chooseBannerImage"
                  />
                </div>
                <label class="adm-field">
                  <span>Tiêu đề chính</span>
                  <input v-model="bannerForm.title" type="text" />
                </label>
                <label class="adm-field">
                  <span>Mô tả ngắn</span>
                  <input v-model="bannerForm.subtitle" type="text" />
                </label>
                <label class="adm-field">
                  <span>Chữ nút CTA</span>
                  <input v-model="bannerForm.ctaLabel" type="text" />
                </label>
                <label class="adm-check">
                  <input v-model="bannerForm.active" type="checkbox" />
                  <span>Hiển thị banner trên trang chủ</span>
                </label>
                <div>
                  <button type="submit" class="adm-primary-btn">Lưu cấu hình banner</button>
                </div>
              </form>
            </div>
          </section>
        </template>

        <template v-else-if="section === 'music'">
          <section class="adm-card">
            <div class="adm-card-head">
              <h2>Thêm nhạc nền mới</h2>
            </div>

            <form class="adm-upload-row" @submit.prevent="addTrack">
              <button type="button" class="adm-outline-btn" @click="fileInput?.click()">
                <Upload :size="15" />
                <span>{{ audioFile ? audioFile.name : 'Chọn tệp nhạc (MP3/WAV)' }}</span>
              </button>
              <input
                ref="fileInput"
                type="file"
                accept="audio/mpeg,audio/wav,.mp3,.wav"
                hidden
                @change="chooseFile"
              />
              <input v-model="label" type="text" placeholder="Tên bài nhạc (tự điền khi chọn tệp)" />
              <button type="submit" class="adm-primary-btn" :disabled="busy">
                <LoaderCircle v-if="busy" class="spinner" :size="15" />
                <Upload v-else :size="15" />
                <span>Tải lên</span>
              </button>
            </form>

            <div class="adm-table-wrap adm-mt">
              <table class="adm-table">
                <thead>
                  <tr>
                    <th style="width: 48px" />
                    <th>Tên bài nhạc</th>
                    <th>Dung lượng</th>
                    <th>Trạng thái</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="track in tracks" :key="track.key">
                    <td>
                      <button
                        type="button"
                        class="adm-play-btn"
                        :aria-label="`Nghe thử ${track.label}`"
                        @click="togglePlayTrack(track)"
                      >
                        <Pause v-if="playingKey === track.key" :size="14" />
                        <Play v-else :size="14" />
                      </button>
                    </td>
                    <td>
                      <input
                        v-model="track.label"
                        type="text"
                        class="adm-inline-input"
                        @blur="saveTrack(track, { label: track.label })"
                      />
                    </td>
                    <td>{{ formatSize(track.sizeBytes) }}</td>
                    <td>
                      <span class="adm-pill" :class="track.enabled ? 'is-on' : 'is-off'">
                        • {{ track.enabled ? 'Hoạt động' : 'Đang ẩn' }}
                      </span>
                    </td>
                    <td class="adm-td-right">
                      <button
                        type="button"
                        class="adm-outline-btn"
                        :disabled="busy"
                        @click="saveTrack(track, { enabled: !track.enabled })"
                      >
                        {{ track.enabled ? 'Ẩn' : 'Bật' }}
                      </button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
        </template>

        <template v-else>
          <section class="adm-card">
            <form class="adm-filter-row" @submit.prevent="searchUsers">
              <div class="adm-search-box">
                <Search :size="16" />
                <input v-model="search" type="text" placeholder="Tìm theo tên hoặc email…" />
              </div>
              <select v-model="statusFilter" @change="searchUsers">
                <option value="">Tất cả trạng thái</option>
                <option value="ACTIVE">Đang hoạt động</option>
                <option value="DISABLED">Đã khóa</option>
              </select>
              <button type="submit" class="adm-primary-btn" :disabled="busy">Tìm kiếm</button>
            </form>

            <div class="adm-table-wrap adm-mt">
              <table class="adm-table">
                <thead>
                  <tr>
                    <th>Họ và tên</th>
                    <th>Email</th>
                    <th>Vai trò</th>
                    <th>Trạng thái</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="u in users" :key="u.id">
                    <td><strong>{{ u.fullName }}</strong></td>
                    <td>{{ u.email }}</td>
                    <td>{{ u.role === 'ADMIN' ? 'Quản trị viên' : 'Thành viên' }}</td>
                    <td>
                      <span class="adm-pill" :class="u.status === 'ACTIVE' ? 'is-on' : 'is-off'">
                        • {{ u.status === 'ACTIVE' ? 'Hoạt động' : 'Đã khóa' }}
                      </span>
                    </td>
                    <td class="adm-td-right">
                      <button
                        v-if="u.role !== 'ADMIN'"
                        type="button"
                        class="adm-outline-btn"
                        :disabled="busy"
                        @click="toggleUser(u)"
                      >
                        <Lock v-if="u.status === 'ACTIVE'" :size="14" />
                        <Unlock v-else :size="14" />
                        <span>{{ u.status === 'ACTIVE' ? 'Khóa' : 'Mở khóa' }}</span>
                      </button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div class="adm-pager">
              <span>Hiển thị {{ range }} / {{ totalUsers }}</span>
              <div class="adm-pager-btns">
                <button type="button" class="adm-outline-btn" :disabled="busy || offset === 0" @click="page(-1)">
                  <ChevronLeft :size="15" />
                </button>
                <button
                  type="button"
                  class="adm-outline-btn"
                  :disabled="busy || offset + limit >= totalUsers"
                  @click="page(1)"
                >
                  <ChevronRight :size="15" />
                </button>
              </div>
            </div>
          </section>
        </template>
      </main>
    </div>
  </div>
</template>

<style scoped>
.adm-shell {
  min-height: 100vh;
  display: grid;
  grid-template-columns: 244px minmax(0, 1fr);
  background: #fbf7f2;
  color: #211517;
  font-family: 'Be Vietnam Pro', system-ui, sans-serif;
}

.adm-sidebar {
  background: #ffffff;
  border-right: 1px solid #ede2d9;
  display: flex;
  flex-direction: column;
  padding: 20px 14px;
}

.adm-brand-box {
  padding: 4px 10px 18px;
}

.adm-brand-sub {
  margin: 4px 0 0 40px;
  font-size: 0.78rem;
  color: #7d6b6e;
}

.adm-nav {
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex: 1;
}

.adm-nav-item {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 10px 14px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: #544346;
  font: inherit;
  font-size: 0.92rem;
  font-weight: 500;
  text-align: left;
  cursor: pointer;
  transition: all 0.16s ease;
}

.adm-nav-item:hover {
  background: #faf3ee;
  color: #781326;
}

.adm-nav-item.is-active {
  background: #f6e7ea;
  color: #781326;
  font-weight: 600;
}

.adm-sidebar-foot {
  padding-top: 14px;
  border-top: 1px solid #f0e6de;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.adm-home-link {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 8px 12px;
  color: #5c4b4e;
  text-decoration: none;
  font-size: 0.88rem;
  font-weight: 500;
  border-radius: 9px;
}

.adm-home-link:hover {
  background: #faf3ee;
  color: #781326;
}

.adm-role-chip {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 10px;
  font-size: 0.86rem;
  font-weight: 600;
  color: #3d2c2f;
}

.adm-avatar-sm {
  width: 32px;
  height: 32px;
  border-radius: 999px;
  background: #f3dce0;
  color: #781326;
  font-weight: 700;
  font-size: 0.86rem;
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

.adm-workspace {
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.adm-topbar {
  height: 62px;
  padding: 0 28px;
  background: rgba(255, 252, 248, 0.92);
  border-bottom: 1px solid #ede2d9;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.adm-breadcrumb {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.88rem;
  color: #7c6b6e;
}

.adm-breadcrumb strong {
  color: #211517;
}

.adm-user-wrap {
  position: relative;
}

.adm-user-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 3px 10px 3px 4px;
  border-radius: 999px;
  border: 1px solid #eadfd6;
  background: #ffffff;
  font: inherit;
  font-size: 0.86rem;
  font-weight: 600;
  cursor: pointer;
}

.adm-dropdown {
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  min-width: 185px;
  background: #ffffff;
  border: 1px solid #eadfd6;
  border-radius: 12px;
  box-shadow: 0 14px 32px rgba(33, 21, 23, 0.12);
  padding: 6px;
  z-index: 40;
  display: flex;
  flex-direction: column;
}

.adm-drop-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 9px 11px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: #36272a;
  text-decoration: none;
  font: inherit;
  font-size: 0.86rem;
  text-align: left;
  cursor: pointer;
}

.adm-drop-item:hover {
  background: #f7efe8;
  color: #781326;
}

.adm-drop-item.is-danger {
  color: #a11932;
}

.adm-main {
  padding: 24px 28px 48px;
}

.adm-page-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 18px;
}

.adm-page-head h1 {
  margin: 0;
  font-family: 'Playfair Display Variable', 'Playfair Display', Georgia, serif;
  font-size: 1.9rem;
  color: #781326;
}

.adm-primary-btn,
.adm-outline-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-height: 38px;
  padding: 0 16px;
  border-radius: 10px;
  font: inherit;
  font-size: 0.86rem;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
}

.adm-primary-btn {
  border: 1px solid #781326;
  background: #781326;
  color: #fffaf4;
}

.adm-outline-btn {
  border: 1px solid #dfd2c7;
  background: #ffffff;
  color: #3d2c2f;
}

.adm-outline-btn:disabled,
.adm-primary-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.adm-alert,
.adm-notice {
  margin: 0 0 16px;
  padding: 11px 15px;
  border-radius: 10px;
  font-size: 0.88rem;
}

.adm-alert {
  background: #fdecec;
  border: 1px solid #f5c2c2;
  color: #8c192b;
}

.adm-notice {
  background: #e9f5ec;
  border: 1px solid #c3e2ca;
  color: #1f5c2e;
}

.adm-kpi-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}

.adm-kpi-card {
  background: #ffffff;
  border: 1px solid #eadfd6;
  border-radius: 14px;
  padding: 18px 20px;
  display: flex;
  align-items: center;
  gap: 16px;
}

.adm-kpi-icon {
  width: 44px;
  height: 44px;
  border-radius: 999px;
  background: #f8ebed;
  color: #781326;
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

.adm-kpi-card p {
  margin: 0;
  font-size: 0.86rem;
  color: #6d5c5f;
}

.adm-kpi-card strong {
  font-size: 1.65rem;
  color: #781326;
}

.adm-mid-grid {
  margin-top: 18px;
  display: grid;
  grid-template-columns: minmax(0, 1.35fr) minmax(300px, 0.9fr);
  gap: 18px;
  align-items: stretch;
}

.adm-card {
  background: #ffffff;
  border: 1px solid #eadfd6;
  border-radius: 16px;
  padding: 20px;
}

.adm-mt {
  margin-top: 18px;
}

.adm-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
}

.adm-card-head h2 {
  margin: 0;
  font-family: 'Playfair Display Variable', 'Playfair Display', Georgia, serif;
  font-size: 1.25rem;
  color: #781326;
}

.adm-head-actions {
  display: flex;
  align-items: center;
  gap: 14px;
}

.adm-link-btn {
  border: 0;
  background: transparent;
  color: #781326;
  font: inherit;
  font-size: 0.86rem;
  font-weight: 600;
  cursor: pointer;
}

.adm-new-tpl-box {
  margin-bottom: 16px;
  padding: 14px;
  border-radius: 12px;
  background: #fcf8f4;
  border: 1px solid #ede2d9;
}

.adm-tpl-preview {
  margin-top: 12px;
  width: 160px;
  height: 100px;
  border-radius: 10px;
  object-fit: cover;
  display: block;
}

.adm-hint {
  font-size: 0.8rem;
  color: #7a696c;
}

.adm-table-wrap {
  overflow-x: auto;
}

.adm-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.88rem;
}

.adm-table thead th {
  text-align: left;
  padding: 10px 12px;
  background: #f9eff0;
  color: #5e3b41;
  font-weight: 600;
}

.adm-table thead th:first-child {
  border-radius: 8px 0 0 8px;
}

.adm-table thead th:last-child {
  border-radius: 0 8px 8px 0;
}

.adm-table tbody td {
  padding: 11px 12px;
  border-bottom: 1px solid #f2e9e1;
  vertical-align: middle;
}

.adm-td-right {
  text-align: right;
}

.adm-thumb {
  width: 76px;
  height: 46px;
  border-radius: 7px;
  object-fit: cover;
  display: block;
}

.adm-pill {
  display: inline-block;
  padding: 3px 10px;
  border-radius: 999px;
  font-size: 0.78rem;
  font-weight: 600;
  white-space: nowrap;
}

.adm-pill.is-on {
  background: #e3f2e6;
  color: #266a38;
}

.adm-pill.is-off {
  background: #f5ece2;
  color: #7c582b;
}

.adm-icon-btn,
.adm-play-btn {
  width: 32px;
  height: 32px;
  border-radius: 999px;
  border: 0;
  background: #f6e7ea;
  color: #781326;
  display: inline-grid;
  place-items: center;
  cursor: pointer;
  text-decoration: none;
}

.adm-banner-preview {
  position: relative;
  border-radius: 12px;
  overflow: hidden;
  aspect-ratio: 16 / 7;
}

.adm-banner-preview img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.adm-banner-overlay {
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, rgba(66, 8, 19, 0.85), transparent 65%);
  padding: 18px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  color: #fffaf2;
}

.adm-banner-overlay strong {
  font-family: 'Playfair Display Variable', 'Playfair Display', Georgia, serif;
  font-size: 1.15rem;
  max-width: 65%;
}

.adm-banner-overlay span {
  font-size: 0.82rem;
  opacity: 0.9;
  max-width: 65%;
  margin-top: 4px;
}

.adm-banner-foot {
  margin-top: 14px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.adm-banner-name {
  margin: 0 0 6px;
  font-weight: 600;
  font-size: 0.92rem;
}

.adm-banner-editor {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 20px;
  align-items: start;
}

.adm-form,
.adm-field {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.adm-field {
  gap: 6px;
}

.adm-field span {
  font-size: 0.85rem;
  font-weight: 600;
}

.adm-field input,
.adm-upload-row input[type='text'],
.adm-filter-row select,
.adm-inline-input {
  padding: 9px 12px;
  border-radius: 9px;
  border: 1px solid #dfd3c8;
  font: inherit;
  font-size: 0.88rem;
}

.adm-check {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.88rem;
}

.adm-upload-row,
.adm-filter-row {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  align-items: center;
}

.adm-search-box {
  flex: 1;
  min-width: 200px;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 12px;
  border-radius: 9px;
  border: 1px solid #dfd3c8;
  background: #ffffff;
}

.adm-search-box input {
  width: 100%;
  border: 0;
  padding: 9px 0;
  font: inherit;
  outline: none;
}

.adm-pager {
  margin-top: 14px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 0.85rem;
  color: #6d5c5f;
}

.adm-pager-btns {
  display: flex;
  gap: 8px;
}

.adm-empty-cell {
  text-align: center;
  color: #7c6b6e;
  padding: 20px;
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
  .adm-shell {
    grid-template-columns: 1fr;
  }

  .adm-sidebar {
    border-right: 0;
    border-bottom: 1px solid #ede2d9;
    padding: 12px 16px;
  }

  .adm-nav {
    flex-direction: row;
    overflow-x: auto;
  }

  .adm-sidebar-foot {
    display: none;
  }

  .adm-mid-grid,
  .adm-banner-editor {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 680px) {
  .adm-kpi-grid {
    grid-template-columns: 1fr;
  }

  .adm-main {
    padding: 18px 16px 40px;
  }
}
</style>
