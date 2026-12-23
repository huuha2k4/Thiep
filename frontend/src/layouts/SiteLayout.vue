<script setup lang="ts">
import { ArrowUpRight } from '@lucide/vue';
import BrandMark from '../components/BrandMark.vue';
import { useAuthStore } from '../stores/auth';

const auth = useAuthStore();
</script>

<template>
  <div class="site-shell">
    <a href="#main" class="skip-link">Đến nội dung chính</a>
    <header class="site-header page-width">
      <BrandMark />
      <nav aria-label="Điều hướng chính" class="site-nav">
        <RouterLink v-if="auth.authenticated" class="button button-small button-primary" to="/dashboard">
          Tài khoản <ArrowUpRight :size="15" />
        </RouterLink>
        <template v-else>
          <RouterLink class="nav-login" :to="{ name: 'home', query: { auth: 'login' } }">Đăng nhập</RouterLink>
          <RouterLink class="button button-small button-primary" :to="{ name: 'home', query: { auth: 'register' } }">
            Đăng ký <ArrowUpRight :size="15" />
          </RouterLink>
        </template>
      </nav>
    </header>
    <main id="main" tabindex="-1" class="site-main"><slot /></main>
    <footer class="site-footer page-width">
      <span>© {{ new Date().getFullYear() }} Thiệp</span>
    </footer>
  </div>
</template>
