<script setup lang="ts">
import { Eye, EyeOff } from '@lucide/vue';
import { ref } from 'vue';

defineProps<{
  id: string;
  label: string;
  type?: 'email' | 'password' | 'text';
  autocomplete: string;
  placeholder?: string;
  error?: string;
  hint?: string;
}>();
const model = defineModel<string>({ required: true });
defineEmits<{ blur: [] }>();
const visible = ref(false);
</script>

<template>
  <div class="form-field">
    <label :for="id">{{ label }}</label>
    <div class="field-input" :class="{ 'field-invalid': error }">
      <input
        :id="id" v-model="model" :name="id" :type="type === 'password' && visible ? 'text' : (type || 'text')"
        :autocomplete="autocomplete" :placeholder="placeholder" required
        :aria-invalid="Boolean(error)" :aria-describedby="error || hint ? id + '-description' : undefined"
        @blur="$emit('blur')"
      />
      <button v-if="type === 'password'" type="button" class="password-toggle" :aria-controls="id"
        :aria-label="(visible ? 'Ẩn ' : 'Hiện ') + label.toLowerCase()" @click="visible = !visible">
        <EyeOff v-if="visible" :size="19" /><Eye v-else :size="19" />
      </button>
    </div>
    <p v-if="error || hint" :id="id + '-description'" :class="error ? 'field-error' : 'field-hint'">{{ error || hint }}</p>
  </div>
</template>
