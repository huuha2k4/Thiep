<script setup lang="ts">
import { Flower2, Heart, Sparkles } from '@lucide/vue';
</script>

<template>
  <div class="card-artwork" aria-hidden="true">
    <div class="art-grain"></div>
    <Sparkles class="art-sparkle art-sparkle-top" :size="31" :stroke-width="1.1" />
    <Sparkles class="art-sparkle art-sparkle-bottom" :size="24" :stroke-width="1.1" />
    <div class="art-still-life">
      <div class="art-envelope-back"></div>
      <div class="art-card">
        <div class="art-card-frame">
          <Flower2 :size="39" :stroke-width="1" />
          <span>Thương<br />gửi bạn</span>
          <div class="art-card-line"></div>
        </div>
      </div>
      <div class="art-envelope-front"></div>
      <div class="art-seal"><Heart :size="18" :stroke-width="1.55" /></div>
    </div>
  </div>
</template>
