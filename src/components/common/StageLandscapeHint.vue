<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';
import {
  isLandscapeHintDismissed,
  LANDSCAPE_HINT_AUTO_DISMISS_MS,
  markLandscapeHintDismissed,
} from '@/core/science/landscapeHint';

const props = withDefaults(
  defineProps<{
    visible?: boolean;
  }>(),
  {
    visible: true,
  },
);

// 提示不常现：只在未读过时短暂出现，5 秒自动消失或手动关闭后记住，
// 此后同设备不再出现；转到横屏（visible 变 false）视为已看到并照做，同样记住。
const shown = ref(false);
let timer = 0;

function clearTimer(): void {
  if (timer) {
    window.clearTimeout(timer);
    timer = 0;
  }
}

function dismiss(): void {
  clearTimer();
  shown.value = false;
  markLandscapeHintDismissed();
}

watch(
  () => props.visible,
  (visible) => {
    if (visible) {
      if (isLandscapeHintDismissed()) {
        shown.value = false;
        return;
      }
      shown.value = true;
      clearTimer();
      timer = window.setTimeout(dismiss, LANDSCAPE_HINT_AUTO_DISMISS_MS);
    } else if (shown.value) {
      dismiss();
    }
  },
  { immediate: true },
);

onBeforeUnmount(clearTimer);
</script>

<template>
  <div v-if="shown" class="stage-landscape-hint" role="status" aria-live="polite">
    <ControlIconSvg name="rotate-device" :size="17" />
    <span>横屏观看，信息更多</span>
    <button
      type="button"
      class="stage-landscape-hint-close"
      aria-label="关闭横屏提示"
      @click="dismiss"
    >
      <ControlIconSvg name="close" :size="14" />
    </button>
  </div>
</template>
