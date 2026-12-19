<script setup lang="ts">
import { computed } from 'vue';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';

const props = withDefaults(
  defineProps<{
    fullscreen: boolean;
    subject?: string;
  }>(),
  {
    subject: '',
  },
);

const emit = defineEmits<{
  toggle: [next: boolean];
}>();

const accessibleLabel = computed(() =>
  props.fullscreen
    ? '退出全屏'
    : props.subject
      ? `全屏观看 ${props.subject}`
      : '全屏观看',
);
</script>

<template>
  <button
    class="canvas-fs-btn"
    :class="{ exit: fullscreen }"
    type="button"
    :aria-pressed="fullscreen ? 'true' : 'false'"
    :aria-label="accessibleLabel"
    :title="fullscreen ? '退出全屏 (Esc)' : accessibleLabel"
    @click="emit('toggle', !fullscreen)"
  >
    <ControlIconSvg :name="fullscreen ? 'close' : 'expand'" :size="14" />
    {{ fullscreen ? '退出全屏' : '全屏观看' }}
  </button>
</template>
