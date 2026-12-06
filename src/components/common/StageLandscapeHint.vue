<script setup lang="ts">
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';

withDefaults(
  defineProps<{
    visible?: boolean;
  }>(),
  {
    visible: true,
  },
);
</script>

<template>
  <div v-if="visible" class="stage-landscape-hint" role="status" aria-live="polite">
    <ControlIconSvg name="rotate-device" :size="17" />
    <span>横屏观看，信息更多</span>
  </div>
</template>
