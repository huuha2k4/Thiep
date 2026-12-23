<script setup lang="ts">
import { Heart, Mail } from '@lucide/vue';

withDefaults(defineProps<{ to?: string }>(), { to: '/' });
</script>

<template>
  <RouterLink class="brand" :to="to" aria-label="Thiệp · Trang chủ">
    <span class="brand-icon" aria-hidden="true"><Mail :size="19" :stroke-width="1.8" /><Heart :size="8" /></span>
    <span>Thiệp</span>
  </RouterLink>
</template>
