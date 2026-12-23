<script setup lang="ts">
import { ArrowRight, LoaderCircle, X } from '@lucide/vue';
import { onBeforeUnmount, reactive, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import FormField from './FormField.vue';
import { useAuthForm } from '../composables/use-auth-form';
import { afterLogin } from '../router';
import { useAuthStore } from '../stores/auth';
import { validateEmail, validateName, validatePassword } from '../utils/auth-form';

const props = defineProps<{
  open: boolean;
  mode: 'login' | 'register';
  redirect?: string;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'update:mode', mode: 'login' | 'register'): void;
}>();

const auth = useAuthStore();
const router = useRouter();
const registeredNotice = ref(false);

const loginValues = reactive({ email: '', password: '' });
const loginForm = useAuthForm({
  email: () => validateEmail(loginValues.email),
  password: () => validatePassword(loginValues.password),
});

const registerValues = reactive({
  fullName: '',
  email: '',
  password: '',
  confirmation: '',
});
const registerForm = useAuthForm({
  fullName: () => validateName(registerValues.fullName),
  email: () => validateEmail(registerValues.email),
  password: () => validatePassword(registerValues.password),
  confirmation: () =>
    !registerValues.confirmation
      ? 'Vui lòng xác nhận mật khẩu.'
      : registerValues.confirmation !== registerValues.password
        ? 'Mật khẩu xác nhận chưa khớp.'
        : '',
});

function switchMode(next: 'login' | 'register') {
  registeredNotice.value = false;
  emit('update:mode', next);
}

function submitLogin() {
  return loginForm.submit(async () => {
    await auth.login({ ...loginValues });
    emit('close');
    await router.replace(afterLogin(props.redirect));
  });
}

function submitRegister() {
  return registerForm.submit(async () => {
    const { fullName, email, password } = registerValues;
    await auth.register({ fullName, email, password });
    loginValues.email = email;
    loginValues.password = '';
    registeredNotice.value = true;
    emit('update:mode', 'login');
  });
}

function handleKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && props.open) {
    emit('close');
  }
}

watch(
  () => props.open,
  (isOpen) => {
    if (typeof document !== 'undefined') {
      document.body.style.overflow = isOpen ? 'hidden' : '';
    }
    if (isOpen) {
      window.addEventListener('keydown', handleKeydown);
    } else {
      window.removeEventListener('keydown', handleKeydown);
      registeredNotice.value = false;
    }
  },
);

onBeforeUnmount(() => {
  if (typeof document !== 'undefined') {
    document.body.style.overflow = '';
  }
  window.removeEventListener('keydown', handleKeydown);
});
</script>

<template>
  <Teleport to="body">
    <Transition name="auth-fade">
      <div
        v-if="open"
        class="auth-modal-backdrop"
        role="dialog"
        aria-modal="true"
        :aria-label="mode === 'login' ? 'Đăng nhập Thiệp' : 'Đăng ký tài khoản Thiệp'"
        @click.self="emit('close')"
      >
        <div class="auth-modal-card">
          <button
            type="button"
            class="auth-close-btn"
            aria-label="Đóng"
            @click="emit('close')"
          >
            <X :size="18" :stroke-width="2" />
          </button>

          <div class="auth-modal-head">
            <h2>{{ mode === 'login' ? 'Mừng bạn trở lại.' : 'Gặp bạn ở Thiệp.' }}</h2>
            <p>
              {{
                mode === 'login'
                  ? 'Đăng nhập để vào tài khoản Thiệp của bạn.'
                  : 'Tạo tài khoản để bắt đầu hành trình gửi thiệp của bạn.'
              }}
            </p>
          </div>

          <p v-if="mode === 'login' && registeredNotice" role="status" class="auth-notice success">
            Đăng ký thành công. Bạn có thể đăng nhập ngay.
          </p>
          <p v-if="mode === 'login' && auth.restoreFailed && !loginForm.error.value" role="status" class="auth-notice">
            Chưa thể khôi phục phiên đăng nhập. Bạn có thể đăng nhập lại.
          </p>

          <!-- Login Form -->
          <form
            v-if="mode === 'login'"
            novalidate
            class="auth-form"
            :aria-busy="loginForm.pending.value"
            @submit.prevent="submitLogin"
          >
            <FormField
              id="modal-login-email"
              v-model="loginValues.email"
              label="Email"
              type="email"
              autocomplete="email"
              placeholder="ban@example.com"
              :error="loginForm.fieldError('email')"
              @blur="loginForm.touch('email')"
            />
            <FormField
              id="modal-login-password"
              v-model="loginValues.password"
              label="Mật khẩu"
              type="password"
              autocomplete="current-password"
              placeholder="Nhập mật khẩu"
              :error="loginForm.fieldError('password')"
              @blur="loginForm.touch('password')"
            />
            <p v-if="loginForm.error.value" class="auth-notice" role="alert">
              {{ loginForm.error.value }}
            </p>
            <button :disabled="loginForm.pending.value" class="auth-submit-btn" type="submit">
              <span>{{ loginForm.pending.value ? 'Đang đăng nhập…' : 'Đăng nhập' }}</span>
              <LoaderCircle v-if="loginForm.pending.value" class="spinner" :size="18" />
              <ArrowRight v-else :size="18" />
            </button>
          </form>

          <!-- Register Form -->
          <form
            v-else
            novalidate
            class="auth-form"
            :aria-busy="registerForm.pending.value"
            @submit.prevent="submitRegister"
          >
            <FormField
              id="modal-register-name"
              v-model="registerValues.fullName"
              label="Họ và tên"
              autocomplete="name"
              placeholder="Nguyễn Minh Anh"
              :error="registerForm.fieldError('fullName')"
              @blur="registerForm.touch('fullName')"
            />
            <FormField
              id="modal-register-email"
              v-model="registerValues.email"
              label="Email"
              type="email"
              autocomplete="email"
              placeholder="ban@example.com"
              :error="registerForm.fieldError('email')"
              @blur="registerForm.touch('email')"
            />
            <FormField
              id="modal-register-password"
              v-model="registerValues.password"
              label="Mật khẩu"
              type="password"
              autocomplete="new-password"
              placeholder="Nhập mật khẩu"
              hint="Ít nhất 8 ký tự."
              :error="registerForm.fieldError('password')"
              @blur="registerForm.touch('password')"
            />
            <FormField
              id="modal-register-confirmation"
              v-model="registerValues.confirmation"
              label="Xác nhận mật khẩu"
              type="password"
              autocomplete="new-password"
              placeholder="Nhập lại mật khẩu"
              :error="registerForm.fieldError('confirmation')"
              @blur="registerForm.touch('confirmation')"
            />
            <p v-if="registerForm.error.value" class="auth-notice" role="alert">
              {{ registerForm.error.value }}
            </p>
            <button :disabled="registerForm.pending.value" class="auth-submit-btn" type="submit">
              <span>{{ registerForm.pending.value ? 'Đang đăng ký…' : 'Tạo tài khoản' }}</span>
              <LoaderCircle v-if="registerForm.pending.value" class="spinner" :size="18" />
              <ArrowRight v-else :size="18" />
            </button>
          </form>

          <p class="auth-switch">
            <template v-if="mode === 'login'">
              Chưa có tài khoản?
              <button type="button" class="auth-switch-btn" @click="switchMode('register')">
                Đăng ký
              </button>
            </template>
            <template v-else>
              Đã có tài khoản?
              <button type="button" class="auth-switch-btn" @click="switchMode('login')">
                Đăng nhập
              </button>
            </template>
          </p>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.auth-modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 120;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px 16px;
  background: rgba(34, 10, 16, 0.56);
  backdrop-filter: blur(6px);
  overflow-y: auto;
}

.auth-modal-card {
  position: relative;
  width: min(440px, 100%);
  margin-block: auto;
  background: #fffcf8;
  border: 1px solid rgba(125, 22, 44, 0.14);
  border-radius: 20px;
  padding: 30px 28px 26px;
  box-shadow: 0 24px 60px rgba(34, 10, 16, 0.28);
  color: #3a1920;
  font-family: 'Be Vietnam Pro', system-ui, sans-serif;
}

.auth-close-btn {
  position: absolute;
  top: 16px;
  right: 16px;
  width: 34px;
  height: 34px;
  border-radius: 999px;
  border: 1px solid rgba(125, 22, 44, 0.14);
  background: #fbf7f3;
  color: #5e1424;
  display: grid;
  place-items: center;
  cursor: pointer;
  transition: background-color 0.18s ease;
}

.auth-close-btn:hover {
  background: #f3e4e7;
}

.auth-modal-head {
  margin-bottom: 20px;
  padding-right: 28px;
}

.auth-modal-head h2 {
  margin: 0 0 6px;
  font-family: 'Playfair Display Variable', 'Playfair Display', Georgia, serif;
  font-size: 1.7rem;
  font-weight: 700;
  color: #5e1424;
}

.auth-modal-head p {
  margin: 0;
  font-size: 0.92rem;
  line-height: 1.5;
  color: #6b4c52;
}

.auth-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.auth-notice {
  margin: 0 0 12px;
  padding: 10px 12px;
  border-radius: 10px;
  background: #fcebef;
  border: 1px solid rgba(169, 29, 58, 0.22);
  color: #7d162c;
  font-size: 0.86rem;
  line-height: 1.45;
}

.auth-notice.success {
  background: #edf7f0;
  border-color: rgba(35, 75, 61, 0.25);
  color: #234b3d;
}

.auth-submit-btn {
  margin-top: 4px;
  height: 44px;
  width: 100%;
  border: 0;
  border-radius: 10px;
  background: #7d162c;
  color: #fffaf6;
  font: inherit;
  font-size: 0.95rem;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  cursor: pointer;
  transition: background-color 0.2s ease;
}

.auth-submit-btn:hover:not(:disabled) {
  background: #641022;
}

.auth-submit-btn:disabled {
  opacity: 0.7;
  cursor: not-allowed;
}

.auth-switch {
  margin: 18px 0 0;
  text-align: center;
  font-size: 0.9rem;
  color: #6b4c52;
}

.auth-switch-btn {
  border: 0;
  background: none;
  padding: 0 2px;
  font: inherit;
  font-weight: 600;
  color: #7d162c;
  cursor: pointer;
  text-decoration: underline;
}

.spinner {
  animation: spin 0.9s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.auth-fade-enter-active,
.auth-fade-leave-active {
  transition: opacity 0.2s ease;
}

.auth-fade-enter-from,
.auth-fade-leave-to {
  opacity: 0;
}
</style>
