<script setup lang="ts">
import { ArrowLeft } from '@lucide/vue';
</script>

<template>
  <section class="not-found page-width text-left">
    <h1>Không tìm thấy trang.</h1>
    <p>Đường dẫn bạn mở có thể đã thay đổi hoặc không tồn tại.</p>
    <RouterLink class="button button-primary" to="/"><ArrowLeft :size="18" /> Về trang chủ</RouterLink>
  </section>
</template>
