<script setup lang="ts">
import { ArrowRight, Image, PenLine, Send } from '@lucide/vue';
import { computed, ref, watch } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import { classicArtwork, neonArtwork, type TemplateArtwork } from '../assets/dashboard/artwork';
import landingHeroMobileUrl from '../assets/landing-hero-mobile.webp';
import landingHeroUrl from '../assets/landing-hero.webp';
import AuthModal from '../components/AuthModal.vue';
import BrandMark from '../components/BrandMark.vue';
import { useAuthStore } from '../stores/auth';

type CategoryFilter = 'Tất cả' | 'Giáng sinh';

interface LandingTemplate {
  id: string;
  title: string;
  category: 'Giáng sinh';
  thumbnail: TemplateArtwork;
  demoTo: string;
  createTo: string;
}

const auth = useAuthStore();
const route = useRoute();
const router = useRouter();
const activeCategory = ref<CategoryFilter>('Tất cả');
const authModalOpen = ref(false);
const authModalMode = ref<'login' | 'register'>('login');

const authRedirect = computed(() =>
  typeof route.query.redirect === 'string' ? route.query.redirect : undefined,
);

function openAuthModal(mode: 'login' | 'register') {
  authModalMode.value = mode;
  authModalOpen.value = true;
}

function closeAuthModal() {
  authModalOpen.value = false;
  if (route.query.auth || route.query.redirect) {
    const nextQuery = { ...route.query };
    delete nextQuery.auth;
    delete nextQuery.redirect;
    void router.replace({ query: nextQuery });
  }
}

watch(
  () => route.query.auth,
  (mode) => {
    if (auth.authenticated) return;
    if (mode === 'login' || mode === 'register') {
      authModalMode.value = mode;
      authModalOpen.value = true;
    }
  },
  { immediate: true },
);

const categories: CategoryFilter[] = ['Tất cả', 'Giáng sinh'];

const templates: LandingTemplate[] = [
  {
    id: 'christmas-01',
    title: 'Giáng sinh lấp lánh',
    category: 'Giáng sinh',
    thumbnail: classicArtwork,
    demoTo: '/demo/christmas-01',
    createTo: '/cards/new/christmas-01',
  },
  {
    id: 'christmas-neon',
    title: 'Cây thông Neon',
    category: 'Giáng sinh',
    thumbnail: neonArtwork,
    demoTo: '/demo/christmas-neon',
    createTo: '/cards/new/christmas-neon',
  },
  {
    id: 'christmas-neon-2',
    title: 'Giáng sinh huyền ảo',
    category: 'Giáng sinh',
    thumbnail: neonArtwork,
    demoTo: '/demo/christmas-neon-2',
    createTo: '/cards/new/christmas-neon-2',
  },
];

const filteredTemplates = computed(() => {
  if (activeCategory.value === 'Tất cả') return templates;
  return templates.filter((item) => item.category === activeCategory.value);
});

const accountDestination = computed(() =>
  auth.user?.role === 'ADMIN' ? '/admin' : '/dashboard',
);

function scrollToSection(id: string) {
  const el = document.getElementById(id);
  el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function scrollToTop() {
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
</script>

<template>
  <div class="landing-shell">
    <!-- Top Navigation Bar -->
    <header class="landing-header">
      <div class="landing-container header-inner">
        <BrandMark />

        <nav class="header-links" aria-label="Điều hướng chính">
          <button type="button" class="nav-link-btn" @click="scrollToTop">
            Trang chủ
          </button>
          <button
            type="button"
            class="nav-link-btn"
            @click="scrollToSection('templates')"
          >
            Kho mẫu thiệp
          </button>
          <button
            type="button"
            class="nav-link-btn"
            @click="scrollToSection('steps')"
          >
            Cách sử dụng
          </button>
        </nav>

        <div class="header-auth">
          <RouterLink
            v-if="auth.authenticated"
            :to="accountDestination"
            class="btn-solid-sm"
          >
            Tài khoản
          </RouterLink>
          <template v-else>
            <button
              type="button"
              class="nav-login-link"
              @click="openAuthModal('login')"
            >
              Đăng nhập
            </button>
            <button
              type="button"
              class="btn-solid-sm"
              @click="openAuthModal('register')"
            >
              Đăng ký
            </button>
          </template>
        </div>
      </div>
    </header>

    <main>
      <!-- Hero Banner -->
      <section class="hero-section" aria-label="Giới thiệu Thiệp">
        <img
          :src="landingHeroUrl"
          :srcset="`${landingHeroMobileUrl} 1200w, ${landingHeroUrl} 1920w`"
          sizes="100vw"
          fetchpriority="high"
          alt="Phong thư hồng và thiệp viết tay Thương gửi bạn"
          class="hero-bg"
        />
        <div class="hero-scrim" aria-hidden="true" />

        <div class="landing-container hero-content">
          <div class="hero-copy">
            <h1>
              Một tấm thiệp,<br />
              <em>ngàn lời yêu thương.</em>
            </h1>
            <p>
              Tạo thiệp theo cách của bạn và gửi những điều ý nghĩa đến người thương.
            </p>
            <div class="hero-actions">
              <RouterLink
                v-if="auth.authenticated"
                :to="accountDestination"
                class="btn-hero-primary"
              >
                <span>Tạo thiệp ngay</span>
                <ArrowRight :size="17" :stroke-width="2" />
              </RouterLink>
              <button
                v-else
                type="button"
                class="btn-hero-primary"
                @click="openAuthModal('register')"
              >
                <span>Tạo thiệp ngay</span>
                <ArrowRight :size="17" :stroke-width="2" />
              </button>
              <button
                type="button"
                class="btn-hero-outline"
                @click="scrollToSection('templates')"
              >
                Khám phá mẫu
              </button>
            </div>
          </div>
        </div>
      </section>

      <!-- Template Gallery -->
      <section id="templates" class="section-block landing-container">
        <div class="section-head">
          <h2>Khám phá mẫu thiệp</h2>
          <RouterLink
            v-if="auth.authenticated"
            :to="accountDestination"
            class="see-all-link"
          >
            <span>Xem tất cả</span>
            <ArrowRight :size="15" :stroke-width="1.9" />
          </RouterLink>
          <button
            v-else
            type="button"
            class="see-all-link see-all-btn"
            @click="openAuthModal('register')"
          >
            <span>Xem tất cả</span>
            <ArrowRight :size="15" :stroke-width="1.9" />
          </button>
        </div>

        <div class="filter-row" role="tablist" aria-label="Lọc mẫu thiệp">
          <button
            v-for="cat in categories"
            :key="cat"
            type="button"
            role="tab"
            :aria-selected="activeCategory === cat"
            class="filter-pill"
            :class="{ active: activeCategory === cat }"
            @click="activeCategory = cat"
          >
            {{ cat }}
          </button>
        </div>

        <div class="templates-grid">
          <article
            v-for="item in filteredTemplates"
            :key="item.id"
            class="tpl-card"
          >
            <div class="tpl-thumb-wrap">
              <img :src="item.thumbnail.src" :srcset="item.thumbnail.srcset" sizes="(max-width: 640px) 92vw, 380px" :alt="item.title" width="480" height="270" loading="lazy" decoding="async" />
            </div>
            <div class="tpl-body">
              <h3>{{ item.title }}</h3>
              <div class="tpl-actions">
                <RouterLink :to="item.demoTo" class="btn-card-outline">
                  Xem thử
                </RouterLink>
                <RouterLink :to="item.createTo" class="btn-card-solid">
                  Tạo thiệp
                </RouterLink>
              </div>
            </div>
          </article>
        </div>
      </section>

      <!-- 3 Steps Section -->
      <section id="steps" class="section-block section-steps landing-container">
        <h2 class="steps-heading">Tạo thiệp chỉ với 3 bước</h2>

        <div class="steps-grid">
          <div class="step-card">
            <div class="step-icon" aria-hidden="true">
              <Image :size="32" :stroke-width="1.6" />
            </div>
            <p>Chọn mẫu thiệp</p>
          </div>

          <div class="step-card">
            <div class="step-icon" aria-hidden="true">
              <PenLine :size="32" :stroke-width="1.6" />
            </div>
            <p>Cá nhân hóa lời chúc</p>
          </div>

          <div class="step-card">
            <div class="step-icon" aria-hidden="true">
              <Send :size="32" :stroke-width="1.6" />
            </div>
            <p>Chia sẻ yêu thương</p>
          </div>
        </div>
      </section>
    </main>

    <!-- Footer -->
    <footer class="landing-footer">
      <div class="landing-container footer-inner">
        <BrandMark />

        <nav class="footer-links" aria-label="Điều hướng chân trang">
          <button type="button" class="footer-link-btn" @click="scrollToTop">
            Trang chủ
          </button>
          <button
            type="button"
            class="footer-link-btn"
            @click="scrollToSection('templates')"
          >
            Kho mẫu thiệp
          </button>
          <button
            type="button"
            class="footer-link-btn"
            @click="scrollToSection('steps')"
          >
            Cách sử dụng
          </button>
        </nav>

        <span class="footer-copy">© {{ new Date().getFullYear() }} Thiệp</span>
      </div>
    </footer>

    <AuthModal
      :open="authModalOpen"
      :mode="authModalMode"
      :redirect="authRedirect"
      @update:mode="authModalMode = $event"
      @close="closeAuthModal"
    />
  </div>
</template>

<style scoped>
.landing-shell {
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
  background-color: #fbf7f3;
  background-image: radial-gradient(rgba(125, 22, 44, 0.03) 0.8px, transparent 0.8px);
  background-size: 16px 16px;
  color: #3a1920;
  font-family: 'Be Vietnam Pro', system-ui, sans-serif;
}

.landing-container {
  width: min(1180px, calc(100% - 48px));
  margin-inline: auto;
}

/* Header */
.landing-header {
  position: sticky;
  top: 0;
  z-index: 40;
  background: rgba(251, 247, 243, 0.92);
  backdrop-filter: blur(10px);
  border-bottom: 1px solid rgba(125, 22, 44, 0.08);
}

.header-inner {
  min-height: 68px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
}

.header-links {
  display: flex;
  align-items: center;
  gap: 32px;
}

.nav-link-btn,
.footer-link-btn {
  border: 0;
  background: none;
  padding: 6px 2px;
  font: inherit;
  font-size: 0.94rem;
  font-weight: 500;
  color: #46232a;
  cursor: pointer;
  transition: color 0.18s ease;
}

.nav-link-btn:hover,
.footer-link-btn:hover {
  color: #7d162c;
}

.header-auth {
  display: flex;
  align-items: center;
  gap: 18px;
}

.nav-login-link {
  border: 0;
  background: none;
  padding: 6px 2px;
  font: inherit;
  color: #46232a;
  text-decoration: none;
  font-size: 0.94rem;
  font-weight: 500;
  cursor: pointer;
  transition: color 0.18s ease;
}

.nav-login-link:hover {
  color: #7d162c;
}

.btn-solid-sm {
  border: 0;
  font-family: inherit;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 38px;
  padding: 0 20px;
  border-radius: 9px;
  background: #7d162c;
  color: #fffaf6;
  text-decoration: none;
  font-size: 0.9rem;
  font-weight: 600;
  transition: background-color 0.2s ease, transform 0.15s ease;
}

.btn-solid-sm:hover {
  background: #641022;
}

/* Hero Section */
.hero-section {
  position: relative;
  width: 100%;
  min-height: clamp(390px, 36vw, 480px);
  display: flex;
  align-items: center;
  overflow: hidden;
  background: #eddcd6;
}

.hero-bg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center right;
  pointer-events: none;
  user-select: none;
}

.hero-scrim {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    90deg,
    rgba(245, 229, 223, 0.88) 0%,
    rgba(245, 229, 223, 0.56) 38%,
    rgba(245, 229, 223, 0) 64%
  );
  pointer-events: none;
}

.hero-content {
  position: relative;
  z-index: 2;
  padding-block: 48px;
}

.hero-copy {
  max-width: 500px;
}

.hero-copy h1 {
  margin: 0 0 14px;
  font-family: 'Playfair Display Variable', 'Playfair Display', Georgia, serif;
  font-size: clamp(2.2rem, 4.1vw, 3.35rem);
  font-weight: 700;
  line-height: 1.12;
  letter-spacing: -0.02em;
  color: #5e1424;
}

.hero-copy h1 em {
  font-style: italic;
  font-weight: 700;
}

.hero-copy p {
  margin: 0 0 26px;
  font-size: clamp(0.98rem, 1.35vw, 1.1rem);
  line-height: 1.55;
  color: #46232a;
  max-width: 420px;
}

.hero-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 14px;
}

.btn-hero-primary {
  border: 0;
  font-family: inherit;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 46px;
  padding: 0 24px;
  border-radius: 10px;
  background: #7d162c;
  color: #fffaf6;
  text-decoration: none;
  font-size: 0.96rem;
  font-weight: 600;
  box-shadow: 0 8px 20px rgba(125, 22, 44, 0.22);
  transition: background-color 0.2s ease, transform 0.15s ease;
}

.btn-hero-primary:hover {
  background: #641022;
  transform: translateY(-1px);
}

.btn-hero-outline {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 46px;
  padding: 0 22px;
  border-radius: 10px;
  border: 1.5px solid #933c4d;
  background: rgba(255, 250, 246, 0.68);
  color: #6f1528;
  font: inherit;
  font-size: 0.96rem;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.2s ease, border-color 0.2s ease;
}

.btn-hero-outline:hover {
  background: rgba(255, 255, 255, 0.92);
  border-color: #7d162c;
}

/* Sections */
.section-block {
  padding-top: 48px;
}

.section-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 18px;
}

.section-head h2,
.steps-heading {
  margin: 0;
  font-family: 'Playfair Display Variable', 'Playfair Display', Georgia, serif;
  font-size: clamp(1.65rem, 2.5vw, 2.05rem);
  line-height: 1.5;
  font-weight: 700;
  color: #5e1424;
}

.see-all-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: #7d162c;
  text-decoration: none;
  font-size: 0.94rem;
  font-weight: 600;
}

.see-all-link:hover {
  text-decoration: underline;
}

.see-all-btn {
  border: 0;
  background: none;
  padding: 0;
  font-family: inherit;
  cursor: pointer;
}

.filter-row {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 22px;
}

.filter-pill {
  height: 36px;
  padding: 0 18px;
  border-radius: 999px;
  border: 1px solid #d9c5c0;
  background: #ffffff;
  color: #46232a;
  font: inherit;
  font-size: 0.88rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.18s ease;
}

.filter-pill.active {
  background: #7d162c;
  border-color: #7d162c;
  color: #fffaf6;
}

.templates-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 22px;
}

.tpl-card {
  background: #ffffff;
  border-radius: 16px;
  border: 1px solid rgba(125, 22, 44, 0.09);
  padding: 12px 12px 16px;
  box-shadow: 0 8px 24px rgba(58, 25, 32, 0.05);
  display: flex;
  flex-direction: column;
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

.tpl-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 12px 28px rgba(58, 25, 32, 0.09);
}

.tpl-thumb-wrap {
  width: 100%;
  aspect-ratio: 16 / 10;
  border-radius: 11px;
  overflow: hidden;
  background: #2b0912;
}

.tpl-thumb-wrap img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.tpl-body {
  padding: 14px 4px 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.tpl-body h3 {
  margin: 0;
  font-family: 'Playfair Display Variable', 'Playfair Display', Georgia, serif;
  font-size: 1.15rem;
  font-weight: 700;
  color: #3a1920;
}

.tpl-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.btn-card-outline,
.btn-card-solid {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 38px;
  border-radius: 9px;
  font-size: 0.88rem;
  font-weight: 600;
  text-decoration: none;
  transition: all 0.18s ease;
}

.btn-card-outline {
  border: 1px solid #cdb2ac;
  background: #ffffff;
  color: #46232a;
}

.btn-card-outline:hover {
  border-color: #7d162c;
  color: #7d162c;
}

.btn-card-solid {
  background: #7d162c;
  color: #fffaf6;
}

.btn-card-solid:hover {
  background: #641022;
}

/* 3 Steps */
.section-steps {
  padding-bottom: 56px;
}

.steps-heading {
  text-align: center;
  margin-bottom: 24px;
}

.steps-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 20px;
}

.step-card {
  background: #f5e7e9;
  border: 1px solid rgba(125, 22, 44, 0.08);
  border-radius: 16px;
  padding: 28px 20px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
  text-align: center;
}

.step-icon {
  color: #7d162c;
  display: grid;
  place-items: center;
}

.step-card p {
  margin: 0;
  font-size: 1rem;
  font-weight: 600;
  color: #3a1920;
}

/* Footer */
.landing-footer {
  margin-top: auto;
  border-top: 1px solid rgba(125, 22, 44, 0.1);
  background: rgba(251, 247, 243, 0.9);
}

.footer-inner {
  min-height: 70px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
}

.footer-links {
  display: flex;
  align-items: center;
  gap: 28px;
}

.footer-copy {
  font-size: 0.88rem;
  color: #6b4c52;
}

/* Responsive */
@media (max-width: 900px) {
  .templates-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .header-links {
    display: none;
  }

  .hero-section {
    min-height: 360px;
  }

  .hero-scrim {
    background: linear-gradient(
      90deg,
      rgba(245, 229, 223, 0.94) 0%,
      rgba(245, 229, 223, 0.82) 55%,
      rgba(245, 229, 223, 0.28) 100%
    );
  }
}

@media (max-width: 640px) {
  .landing-container {
    width: calc(100% - 32px);
  }

  .header-inner {
    min-height: 60px;
  }

  .header-auth {
    gap: 12px;
  }

  .btn-solid-sm {
    height: 34px;
    padding: 0 14px;
    font-size: 0.84rem;
  }

  .hero-section {
    min-height: 320px;
  }

  .hero-content {
    padding-block: 36px;
  }

  .hero-scrim {
    background: linear-gradient(
      180deg,
      rgba(245, 229, 223, 0.9) 0%,
      rgba(245, 229, 223, 0.84) 68%,
      rgba(245, 229, 223, 0.68) 100%
    );
  }

  .templates-grid,
  .steps-grid {
    grid-template-columns: 1fr;
  }

  .footer-inner {
    flex-direction: column;
    padding-block: 20px;
    gap: 12px;
  }

  .footer-links {
    gap: 18px;
  }
}
</style>
