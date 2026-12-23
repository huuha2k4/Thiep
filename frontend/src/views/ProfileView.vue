<script setup lang="ts">
import {
  Camera,
  Check,
  ChevronDown,
  KeyRound,
  LoaderCircle,
  Lock,
  LogOut,
  UserRound,
} from '@lucide/vue';
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import profileCoverUrl from '../assets/dashboard/profile-cover.jpg';
import BrandMark from '../components/BrandMark.vue';
import { changePassword, updateProfile, uploadAvatar } from '../services/users';
import { useAuthStore } from '../stores/auth';
import { authError, validateName, validatePassword } from '../utils/auth-form';

const auth = useAuthStore();
const route = useRoute();
const router = useRouter();

const fullName = ref('');
const avatarPreviewUrl = ref<string | null>(null);
const avatarFileInput = ref<HTMLInputElement | null>(null);
const showPasswordSection = ref(route.query.tab === 'password');
const accountMenuOpen = ref(false);
const userMenuRef = ref<HTMLElement | null>(null);

const pendingLogout = ref(false);
const savingProfile = ref(false);
const uploadingAvatar = ref(false);
const changingPassword = ref(false);
const profileError = ref('');
const profileNotice = ref('');
const passwordError = ref('');
const passwordNotice = ref('');

const passwordForm = reactive({
  currentPassword: '',
  newPassword: '',
  confirmPassword: '',
});

const userInitial = computed(() => {
  const name = (fullName.value || auth.user?.fullName || '').trim();
  if (!name) return 'T';
  const parts = name.split(/\s+/);
  const lastWord = parts[parts.length - 1] ?? name;
  return lastWord.charAt(0).toUpperCase();
});

const displayedAvatar = computed(() => avatarPreviewUrl.value || auth.user?.avatarUrl || null);

const hasProfileChanges = computed(() => {
  const originalName = auth.user?.fullName ?? '';
  return fullName.value.trim() !== originalName;
});

watch(
  () => route.query.tab,
  (tab) => {
    showPasswordSection.value = tab === 'password';
  },
);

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

onMounted(async () => {
  document.addEventListener('click', handleDocumentClick);
  window.addEventListener('keydown', handleKeydown);
  try {
    await auth.loadProfile();
    if (auth.user) {
      fullName.value = auth.user.fullName;
    }
  } catch (cause) {
    if (auth.authenticated) profileError.value = authError(cause);
  }
});

onBeforeUnmount(() => {
  document.removeEventListener('click', handleDocumentClick);
  window.removeEventListener('keydown', handleKeydown);
  if (avatarPreviewUrl.value) {
    URL.revokeObjectURL(avatarPreviewUrl.value);
  }
});

function triggerAvatarPicker() {
  avatarFileInput.value?.click();
}

async function handleAvatarSelected(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;

  profileError.value = '';
  profileNotice.value = '';
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  const hasAllowedExt = ['jpg', 'jpeg', 'png', 'webp'].includes(ext);
  if (file.type ? !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) : !hasAllowedExt) {
    profileError.value = 'Ảnh đại diện chỉ hỗ trợ định dạng JPG, PNG hoặc WebP.';
    return;
  }
  if (file.size > 2 * 1024 * 1024) {
    profileError.value = 'Ảnh đại diện không được vượt quá 2 MB.';
    return;
  }

  if (avatarPreviewUrl.value) {
    URL.revokeObjectURL(avatarPreviewUrl.value);
  }
  avatarPreviewUrl.value = URL.createObjectURL(file);
  uploadingAvatar.value = true;
  try {
    const updatedUser = await uploadAvatar(file);
    auth.user = updatedUser;
    if (avatarPreviewUrl.value) {
      URL.revokeObjectURL(avatarPreviewUrl.value);
      avatarPreviewUrl.value = null;
    }
    profileNotice.value = 'Đã cập nhật ảnh đại diện thành công.';
  } catch (cause) {
    profileError.value = authError(cause);
  } finally {
    uploadingAvatar.value = false;
  }
}

function resetProfileForm() {
  profileError.value = '';
  profileNotice.value = '';
  fullName.value = auth.user?.fullName ?? '';
  if (avatarPreviewUrl.value) {
    URL.revokeObjectURL(avatarPreviewUrl.value);
    avatarPreviewUrl.value = null;
  }
}

async function saveProfileChanges() {
  profileError.value = '';
  profileNotice.value = '';
  const trimmedName = fullName.value.trim();
  const nameError = validateName(trimmedName);
  if (nameError) {
    profileError.value = nameError;
    return;
  }
  savingProfile.value = true;
  try {
    const updatedUser = await updateProfile({ fullName: trimmedName });
    auth.user = updatedUser;
    fullName.value = updatedUser.fullName;
    profileNotice.value = 'Đã lưu thay đổi hồ sơ cá nhân.';
  } catch (cause) {
    profileError.value = authError(cause);
  } finally {
    savingProfile.value = false;
  }
}

async function submitPasswordChange() {
  passwordError.value = '';
  passwordNotice.value = '';
  if (!passwordForm.currentPassword) {
    passwordError.value = 'Vui lòng nhập mật khẩu hiện tại.';
    return;
  }
  const newPassErr = validatePassword(passwordForm.newPassword);
  if (newPassErr) {
    passwordError.value = newPassErr;
    return;
  }
  if (passwordForm.newPassword !== passwordForm.confirmPassword) {
    passwordError.value = 'Mật khẩu xác nhận không khớp.';
    return;
  }
  changingPassword.value = true;
  try {
    const result = await changePassword({
      currentPassword: passwordForm.currentPassword,
      newPassword: passwordForm.newPassword,
    });
    passwordForm.currentPassword = '';
    passwordForm.newPassword = '';
    passwordForm.confirmPassword = '';
    if (result.reauthenticate) {
      passwordNotice.value = 'Đổi mật khẩu thành công. Đang chuyển về trang đăng nhập…';
      await auth.logout().catch(() => undefined);
      setTimeout(() => {
        void router.replace({ name: 'login' });
      }, 900);
    } else {
      passwordNotice.value = 'Đã cập nhật mật khẩu thành công.';
    }
  } catch (cause) {
    passwordError.value = authError(cause);
  } finally {
    changingPassword.value = false;
  }
}

async function logout() {
  pendingLogout.value = true;
  profileError.value = '';
  try {
    await auth.logout();
    await router.replace({ name: 'login' });
  } catch (cause) {
    profileError.value = authError(cause);
  } finally {
    pendingLogout.value = false;
  }
}
</script>

<template>
  <div v-if="auth.user" class="prof-page">
    <header class="prof-header">
      <div class="prof-header-inner">
        <BrandMark to="/dashboard" />

        <nav class="prof-nav" aria-label="Điều hướng chính">
          <RouterLink to="/dashboard" class="prof-nav-link">Tổng quan</RouterLink>
          <RouterLink to="/dashboard" class="prof-nav-link">Kho mẫu thiệp</RouterLink>
          <RouterLink to="/dashboard" class="prof-nav-link">Thiệp của tôi</RouterLink>
        </nav>

        <div ref="userMenuRef" class="prof-user-wrap">
          <button
            type="button"
            class="prof-user-trigger"
            :aria-expanded="accountMenuOpen"
            aria-haspopup="menu"
            @click="accountMenuOpen = !accountMenuOpen"
          >
            <span class="prof-avatar-sm">
              <img v-if="displayedAvatar" :src="displayedAvatar" alt="" />
              <template v-else>{{ userInitial }}</template>
            </span>
            <ChevronDown :size="15" class="prof-chevron" :class="{ 'is-open': accountMenuOpen }" />
          </button>

          <div v-if="accountMenuOpen" class="prof-dropdown" role="menu">
            <div class="prof-drop-head">
              <strong>{{ auth.user.fullName }}</strong>
              <span>{{ auth.user.email }}</span>
            </div>
            <button
              type="button"
              class="prof-drop-item"
              role="menuitem"
              @click="
                showPasswordSection = false;
                accountMenuOpen = false;
              "
            >
              <UserRound :size="15" />
              <span>Thông tin cá nhân</span>
            </button>
            <button
              type="button"
              class="prof-drop-item"
              role="menuitem"
              @click="
                showPasswordSection = true;
                accountMenuOpen = false;
              "
            >
              <KeyRound :size="15" />
              <span>Đổi mật khẩu</span>
            </button>
            <div class="prof-drop-sep" role="separator" />
            <button
              type="button"
              class="prof-drop-item is-danger"
              role="menuitem"
              :disabled="pendingLogout"
              @click="logout"
            >
              <LoaderCircle v-if="pendingLogout" class="spinner" :size="15" />
              <LogOut v-else :size="15" />
              <span>{{ pendingLogout ? 'Đang đăng xuất…' : 'Đăng xuất' }}</span>
            </button>
          </div>
        </div>
      </div>
    </header>

    <main id="main" class="prof-main">
      <div class="prof-title-block">
        <h1>Hồ sơ cá nhân</h1>
        <div class="prof-ornament" aria-hidden="true">
          <span class="ornament-line" />
          <svg width="20" height="14" viewBox="0 0 24 16" fill="none">
            <path
              d="M12 8C9.5 4 5.5 2 3.2 4.2C1.2 6.1 2.8 10.2 6.5 9.6C8.8 9.2 10.5 8.5 12 8ZM12 8C14.5 4 18.5 2 20.8 4.2C22.8 6.1 21.2 10.2 17.5 9.6C15.2 9.2 13.5 8.5 12 8ZM12 8L9.2 14.2M12 8L14.8 14.2"
              stroke="#d29591"
              stroke-width="1.5"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
          <span class="ornament-line" />
        </div>
      </div>

      <section class="prof-card">
        <div class="prof-cover">
          <img :src="profileCoverUrl" alt="" class="prof-cover-img" />
        </div>

        <div class="prof-identity">
          <div class="prof-avatar-box">
            <div class="prof-avatar-lg">
              <img v-if="displayedAvatar" :src="displayedAvatar" :alt="auth.user.fullName" />
              <span v-else>{{ userInitial }}</span>
            </div>
            <button
              type="button"
              class="prof-cam-btn"
              :disabled="uploadingAvatar"
              aria-label="Đổi ảnh đại diện"
              @click="triggerAvatarPicker"
            >
              <LoaderCircle v-if="uploadingAvatar" class="spinner" :size="15" />
              <Camera v-else :size="15" />
            </button>
            <input
              ref="avatarFileInput"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              hidden
              @change="handleAvatarSelected"
            />
          </div>

          <div class="prof-identity-meta">
            <div class="prof-identity-text">
              <h2>{{ auth.user.fullName }}</h2>
              <p>{{ auth.user.email }}</p>
            </div>
            <span class="prof-identity-divider" aria-hidden="true" />
            <button
              type="button"
              class="prof-change-avatar-link"
              :disabled="uploadingAvatar"
              @click="triggerAvatarPicker"
            >
              {{ uploadingAvatar ? 'Đang tải ảnh…' : 'Đổi ảnh đại diện' }}
            </button>
          </div>
        </div>

        <div class="prof-card-body">
          <div class="prof-section-head">
            <h3>Thông tin cá nhân</h3>
            <button
              type="button"
              class="prof-toggle-pass"
              @click="showPasswordSection = !showPasswordSection"
            >
              <KeyRound :size="14" />
              <span>{{ showPasswordSection ? 'Ẩn đổi mật khẩu' : 'Đổi mật khẩu' }}</span>
            </button>
          </div>

          <p v-if="profileError" class="prof-alert" role="alert">{{ profileError }}</p>
          <p v-if="profileNotice" class="prof-notice" role="status">{{ profileNotice }}</p>

          <form class="prof-form" @submit.prevent="saveProfileChanges">
            <label class="prof-field">
              <span>Họ và tên</span>
              <input v-model="fullName" type="text" maxlength="100" placeholder="Nhập họ và tên" />
            </label>

            <label class="prof-field">
              <span>Địa chỉ email</span>
              <div class="prof-readonly-wrap">
                <input :value="auth.user.email" type="email" readonly disabled />
                <Lock :size="16" class="prof-lock-icon" aria-hidden="true" />
              </div>
            </label>

            <div class="prof-form-actions">
              <button
                type="button"
                class="prof-btn-cancel"
                :disabled="!hasProfileChanges"
                @click="resetProfileForm"
              >
                Hủy
              </button>
              <button type="submit" class="prof-btn-save" :disabled="savingProfile || !hasProfileChanges">
                <LoaderCircle v-if="savingProfile" class="spinner" :size="16" />
                <Check v-else :size="16" />
                <span>{{ savingProfile ? 'Đang lưu…' : 'Lưu thay đổi' }}</span>
              </button>
            </div>
          </form>

          <div v-if="showPasswordSection" class="prof-password-block">
            <h3>Đổi mật khẩu</h3>
            <p v-if="passwordError" class="prof-alert" role="alert">{{ passwordError }}</p>
            <p v-if="passwordNotice" class="prof-notice" role="status">{{ passwordNotice }}</p>

            <form class="prof-form" @submit.prevent="submitPasswordChange">
              <label class="prof-field">
                <span>Mật khẩu hiện tại</span>
                <input
                  v-model="passwordForm.currentPassword"
                  type="password"
                  autocomplete="current-password"
                  placeholder="Nhập mật khẩu hiện tại"
                />
              </label>

              <div class="prof-pass-grid">
                <label class="prof-field">
                  <span>Mật khẩu mới</span>
                  <input
                    v-model="passwordForm.newPassword"
                    type="password"
                    autocomplete="new-password"
                    placeholder="Tối thiểu 8 ký tự"
                  />
                </label>

                <label class="prof-field">
                  <span>Xác nhận mật khẩu mới</span>
                  <input
                    v-model="passwordForm.confirmPassword"
                    type="password"
                    autocomplete="new-password"
                    placeholder="Nhập lại mật khẩu mới"
                  />
                </label>
              </div>

              <div class="prof-form-actions">
                <button type="submit" class="prof-btn-save" :disabled="changingPassword">
                  <LoaderCircle v-if="changingPassword" class="spinner" :size="15" />
                  <KeyRound v-else :size="15" />
                  <span>{{ changingPassword ? 'Đang cập nhật…' : 'Cập nhật mật khẩu' }}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </section>
    </main>
  </div>
</template>

<style scoped>
.prof-page {
  min-height: 100vh;
  background:
    radial-gradient(circle at 12% 20%, rgba(236, 210, 206, 0.32) 0%, transparent 40%),
    radial-gradient(circle at 88% 82%, rgba(236, 210, 206, 0.28) 0%, transparent 42%),
    #fbf7f2;
  color: #211517;
  font-family: 'Be Vietnam Pro', system-ui, sans-serif;
}

.prof-header {
  position: sticky;
  top: 0;
  z-index: 30;
  background: rgba(255, 252, 248, 0.94);
  backdrop-filter: blur(10px);
  border-bottom: 1px solid #ede3da;
}

.prof-header-inner {
  width: min(1240px, 100% - 48px);
  min-height: 66px;
  margin: 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
}

.prof-nav {
  display: flex;
  align-items: center;
  gap: 28px;
}

.prof-nav-link {
  text-decoration: none;
  font-size: 0.94rem;
  font-weight: 500;
  color: #5c4b4e;
  transition: color 0.16s ease;
}

.prof-nav-link:hover {
  color: #781326;
}

.prof-user-wrap {
  position: relative;
}

.prof-user-trigger {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px;
  border-radius: 999px;
  border: 1px solid #eadfd6;
  background: #ffffff;
  white-space: nowrap;
  flex-shrink: 0;
  cursor: pointer;
}

.prof-avatar-sm {
  width: 34px;
  height: 34px;
  border-radius: 999px;
  background: #f3dce0;
  color: #781326;
  font-weight: 700;
  font-size: 0.92rem;
  display: grid;
  place-items: center;
  overflow: hidden;
}

.prof-avatar-sm img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.prof-chevron {
  color: #6b5a5d;
  margin-right: 4px;
  transition: transform 0.2s ease;
}

.prof-chevron.is-open {
  transform: rotate(180deg);
}

.prof-dropdown {
  position: absolute;
  top: calc(100% + 10px);
  right: 0;
  min-width: 230px;
  border-radius: 14px;
  background: #ffffff;
  border: 1px solid #eadfd6;
  box-shadow: 0 18px 40px rgba(33, 21, 23, 0.14);
  overflow: hidden;
  z-index: 40;
}

.prof-drop-head {
  padding: 12px 14px;
  border-bottom: 1px solid #f2e9e1;
  background: #fdfaf7;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.prof-drop-head strong {
  font-size: 0.9rem;
}

.prof-drop-head span {
  font-size: 0.8rem;
  color: #705f62;
  word-break: break-word;
}

.prof-drop-item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 10px 14px;
  border: 0;
  background: transparent;
  color: #38282b;
  font: inherit;
  font-size: 0.87rem;
  font-weight: 500;
  text-align: left;
  white-space: nowrap;
  flex-shrink: 0;
  cursor: pointer;
}

.prof-drop-item:hover:not(:disabled) {
  background: #f7efe8;
  color: #781326;
}

.prof-drop-item.is-danger {
  color: #a11932;
}

.prof-drop-sep {
  height: 1px;
  background: #f0e6de;
  margin: 2px 8px;
}

.prof-main {
  width: min(820px, 100% - 36px);
  margin: 0 auto;
  padding: 28px 0 64px;
}

.prof-title-block {
  text-align: center;
}

.prof-title-block h1 {
  margin: 0;
  font-family: 'Playfair Display Variable', 'Playfair Display', Georgia, serif;
  font-size: clamp(1.85rem, 3.2vw, 2.35rem);
  font-weight: 700;
  color: #781326;
}

.prof-ornament {
  margin-top: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
}

.ornament-line {
  width: 68px;
  height: 1px;
  background: linear-gradient(90deg, transparent, #dfb4af, transparent);
}

.prof-card {
  margin-top: 22px;
  border-radius: 18px;
  background: #ffffff;
  border: 1px solid #ede2d9;
  box-shadow: 0 18px 46px rgba(64, 24, 30, 0.08);
  overflow: hidden;
}

.prof-cover {
  height: 170px;
  overflow: hidden;
  background: #edd4d4;
}

.prof-cover-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center;
  display: block;
}

.prof-identity {
  padding: 0 32px 22px;
  display: flex;
  align-items: flex-end;
  gap: 20px;
  border-bottom: 1px solid #f2e9e2;
}

.prof-avatar-box {
  position: relative;
  margin-top: -54px;
  flex-shrink: 0;
}

.prof-avatar-lg {
  width: 108px;
  height: 108px;
  border-radius: 999px;
  border: 4px solid #ffffff;
  background: #f3dce0;
  color: #781326;
  font-family: 'Playfair Display Variable', 'Playfair Display', Georgia, serif;
  font-size: 2.5rem;
  font-weight: 700;
  display: grid;
  place-items: center;
  overflow: hidden;
  box-shadow: 0 8px 22px rgba(64, 24, 30, 0.14);
}

.prof-avatar-lg img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.prof-cam-btn {
  position: absolute;
  right: 2px;
  bottom: 2px;
  width: 32px;
  height: 32px;
  border-radius: 999px;
  border: 2px solid #ffffff;
  background: #781326;
  color: #ffffff;
  display: grid;
  place-items: center;
  white-space: nowrap;
  flex-shrink: 0;
  cursor: pointer;
  box-shadow: 0 4px 10px rgba(33, 21, 23, 0.25);
}

.prof-cam-btn:hover {
  background: #5e0d1d;
}

.prof-identity-meta {
  padding-top: 14px;
  display: flex;
  align-items: center;
  gap: 22px;
  flex-wrap: wrap;
}

.prof-identity-text h2 {
  margin: 0;
  font-size: 1.35rem;
  font-weight: 700;
  color: #211517;
}

.prof-identity-text p {
  margin: 3px 0 0;
  font-size: 0.9rem;
  color: #766467;
}

.prof-identity-divider {
  width: 1px;
  height: 34px;
  background: #ebe0d7;
}

.prof-change-avatar-link {
  border: 0;
  background: transparent;
  padding: 4px 2px;
  color: #781326;
  font: inherit;
  font-size: 0.92rem;
  font-weight: 600;
  white-space: nowrap;
  flex-shrink: 0;
  cursor: pointer;
}

.prof-change-avatar-link:hover {
  text-decoration: underline;
}

.prof-card-body {
  padding: 24px 32px 30px;
}

.prof-section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
}

.prof-section-head h3,
.prof-password-block h3 {
  margin: 0;
  font-family: 'Playfair Display Variable', 'Playfair Display', Georgia, serif;
  font-size: 1.25rem;
  font-weight: 700;
  color: #781326;
}

.prof-toggle-pass {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  border: 1px solid #e6d7cd;
  background: #fdf9f5;
  color: #6b2431;
  padding: 6px 12px;
  border-radius: 999px;
  font: inherit;
  font-size: 0.82rem;
  font-weight: 600;
  white-space: nowrap;
  flex-shrink: 0;
  cursor: pointer;
}

.prof-toggle-pass:hover {
  border-color: #781326;
}

.prof-alert,
.prof-notice {
  margin: 0 0 14px;
  padding: 11px 14px;
  border-radius: 10px;
  font-size: 0.88rem;
}

.prof-alert {
  background: #fdecec;
  border: 1px solid #f5c2c2;
  color: #8c192b;
}

.prof-notice {
  background: #fff4e3;
  border: 1px solid #ebd4b0;
  color: #633c11;
}

.prof-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.prof-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.prof-field span {
  font-size: 0.88rem;
  font-weight: 600;
  color: #3a2b2e;
}

.prof-field input {
  width: 100%;
  box-sizing: border-box;
  padding: 11px 14px;
  border-radius: 10px;
  border: 1px solid #dfd3c8;
  background: #ffffff;
  color: #211517;
  font: inherit;
  font-size: 0.94rem;
}

.prof-field input:focus {
  outline: none;
  border-color: #781326;
  box-shadow: 0 0 0 3px rgba(120, 19, 38, 0.08);
}

.prof-readonly-wrap {
  position: relative;
}

.prof-readonly-wrap input {
  background: #f2eeeb;
  color: #5c4f52;
  padding-right: 40px;
  cursor: not-allowed;
}

.prof-lock-icon {
  position: absolute;
  right: 13px;
  top: 50%;
  transform: translateY(-50%);
  color: #8a7c7e;
  pointer-events: none;
}

.prof-form-actions {
  margin-top: 6px;
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}

.prof-btn-cancel,
.prof-btn-save {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-height: 40px;
  padding: 0 18px;
  border-radius: 10px;
  font: inherit;
  font-size: 0.9rem;
  font-weight: 600;
  white-space: nowrap;
  flex-shrink: 0;
  cursor: pointer;
}

.prof-btn-cancel {
  border: 1px solid #dfd2c7;
  background: #ffffff;
  color: #524144;
}

.prof-btn-cancel:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.prof-btn-save {
  border: 1px solid #781326;
  background: #781326;
  color: #fffaf4;
}

.prof-btn-save:hover {
  background: #5e0d1d;
}

.prof-password-block {
  margin-top: 26px;
  padding-top: 22px;
  border-top: 1px solid #f0e6de;
}

.prof-password-block h3 {
  margin-bottom: 14px;
}

.prof-pass-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.spinner {
  animation: spin 0.9s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

@media (max-width: 768px) {
  .prof-header-inner {
    width: min(100% - 32px, 1240px);
  }

  .prof-nav {
    display: none;
  }

  .prof-cover {
    height: 150px;
  }

  .prof-cover-img {
    object-position: 88% center;
  }

  .prof-identity {
    padding: 0 20px 20px;
    flex-direction: column;
    align-items: center;
    text-align: center;
  }

  .prof-identity-meta {
    justify-content: center;
    gap: 12px;
  }

  .prof-identity-divider {
    display: none;
  }

  .prof-card-body {
    padding: 20px;
  }

  .prof-pass-grid {
    grid-template-columns: 1fr;
  }
}
</style>
