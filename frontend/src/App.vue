<script setup lang="ts">
import { onMounted, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import SiteLayout from './layouts/SiteLayout.vue';
import { useAuthStore } from './stores/auth';

const auth = useAuthStore();
const route = useRoute();
const router = useRouter();
onMounted(() => { if (!route.meta.private && !route.meta.guest) void auth.restore(); });
watch(() => auth.authenticated, (signedIn) => {
  if (!signedIn && route.meta.private) {
    void router.replace({ name: 'login', query: { redirect: route.fullPath } });
  }
});
</script>

<template>
  <RouterView v-if="route.meta.standalone" />
  <SiteLayout v-else>
    <RouterView />
  </SiteLayout>
</template>
