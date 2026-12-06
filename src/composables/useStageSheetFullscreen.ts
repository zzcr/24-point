import { onBeforeUnmount, ref, watch } from 'vue';

/**
 * Shared behavior for mobile 3D stage sheets. Each stage keeps a unique body
 * class so route transitions cannot remove another stage's fullscreen state.
 */
export function useStageSheetFullscreen(bodyClass: string) {
  const fullscreen = ref(false);

  watch(
    fullscreen,
    (next) => {
      document.body.classList.toggle(bodyClass, next);
    },
    { immediate: true },
  );

  onBeforeUnmount(() => {
    document.body.classList.remove(bodyClass);
  });

  return {
    fullscreen,
    setFullscreen: (next: boolean) => {
      fullscreen.value = next;
    },
  };
}
