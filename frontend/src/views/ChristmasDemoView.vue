<script setup lang="ts">
import ChristmasTemplate from '../templates/christmas/christmas-01/ChristmasTemplate.vue';
import { christmasDemoData } from '../templates/christmas/christmas-01/demo-data';
</script>

<template>
  <ChristmasTemplate :content="christmasDemoData" />
</template>
