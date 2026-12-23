import { nextTick, ref, shallowReactive } from 'vue';
import { authError } from '../utils/auth-form';

export function useAuthForm<K extends string>(validators: Record<K, () => string>) {
  const touched = shallowReactive(new Set<K>());
  const pending = ref(false);
  const error = ref('');

  async function submit(action: () => Promise<unknown>) {
    if (pending.value) return;
    error.value = '';
    const fields = Object.keys(validators) as K[];
    fields.forEach((field) => touched.add(field));
    const invalid = fields.find((field) => validators[field]());
    if (invalid) {
      await nextTick();
      document.getElementById(invalid)?.focus();
      return;
    }
    pending.value = true;
    try {
      await action();
    } catch (cause) {
      error.value = authError(cause);
    } finally {
      pending.value = false;
    }
  }

  return {
    pending, error, submit,
    touch: (field: K) => touched.add(field),
    fieldError: (field: K) => touched.has(field) ? validators[field]() : '',
  };
}
