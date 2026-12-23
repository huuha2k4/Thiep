import { computed, inject, onBeforeUnmount, provide, ref, watch, type InjectionKey, type Ref } from 'vue';
import { createQualityController, renderProfiles, type RenderQuality } from './quality-controller';

const qualityKey: InjectionKey<Readonly<Ref<RenderQuality>>> = Symbol('christmasRenderQuality');

export function provideRenderQuality(enabled: () => boolean) {
  const quality = ref<RenderQuality>('MEDIUM');
  const controller = createQualityController();
  let frame = 0;
  let previous: number | undefined;

  function measure(now: number) {
    if (previous !== undefined) quality.value = controller.sample(now - previous);
    previous = now;
    frame = requestAnimationFrame(measure);
  }

  function stop() {
    cancelAnimationFrame(frame);
    previous = undefined;
    controller.reset();
  }

  provide(qualityKey, quality);
  watch(enabled, (active) => {
    stop();
    if (active) frame = requestAnimationFrame(measure);
  }, { immediate: true });
  onBeforeUnmount(stop);
  return quality;
}

export function useRenderQuality() {
  const quality = inject(qualityKey, ref<RenderQuality>('MEDIUM'));
  return { quality, profile: computed(() => renderProfiles[quality.value]) };
}
