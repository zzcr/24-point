<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue';
import { formatRolled, rollValue } from '@/core/puzzles/choreography';
const props = withDefaults(defineProps<{ value: number; decimals?: number; reduced?: boolean; durationMs?: number }>(), {
  decimals: 0, reduced: false, durationMs: 560,
});
const shown = ref(props.value);
let raf = 0;
watch(() => props.value, (to, from) => {
  cancelAnimationFrame(raf);
  if (props.reduced || from === undefined || from === to) { shown.value = to; return; }
  const start = performance.now();
  const tick = (now: number) => {
    const p = (now - start) / props.durationMs;
    shown.value = rollValue(from, to, p);
    if (p < 1) raf = requestAnimationFrame(tick); else shown.value = to;
  };
  raf = requestAnimationFrame(tick);
});
onBeforeUnmount(() => cancelAnimationFrame(raf));
</script>
<template><span class="animated-number" data-animated-number>{{ formatRolled(shown, decimals) }}</span></template>
