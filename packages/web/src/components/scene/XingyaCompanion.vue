<script setup lang="ts">
/**
 * 星芽陪伴行：四态姿态 + 一句具体表扬/鼓励。
 * 文档流内占位、不遮操作区、点击穿透；减弱动效时姿态静止保留。
 */
import StarMascot from '@/components/common/StarMascot.vue';
import type { XingyaMood } from '@/core/scene/xingyaStates';

withDefaults(
  defineProps<{
    mood: XingyaMood;
    line: string;
    size?: number;
    /** 紧凑档：气泡收窄，答题舞台内用。 */
    compact?: boolean;
  }>(),
  { size: 48, compact: false },
);
</script>

<template>
  <div class="xingya-companion" :class="{ 'is-compact': compact }" :data-xingya-mood="mood">
    <StarMascot :mood="mood" :size="size" />
    <p class="xingya-line" role="status">{{ line }}</p>
  </div>
</template>

<style scoped>
.xingya-companion {
  display: flex;
  align-items: center;
  gap: var(--ss-space-2);
  pointer-events: none;
  min-width: 0;
}
.xingya-line {
  margin: 0;
  padding: var(--ss-space-2) var(--ss-space-3);
  border-radius: var(--ss-radius-md);
  border: 1px solid var(--border-soft);
  background: var(--surface-overlay);
  color: var(--text-primary);
  font-size: var(--ss-font-size-sm);
  font-weight: var(--ss-weight-semibold);
  line-height: var(--ss-leading-snug);
  animation: xingya-pop var(--ss-duration-base) var(--ss-easing-bounce);
}
.xingya-companion.is-compact .xingya-line {
  max-width: 128px;
}
@keyframes xingya-pop {
  from { opacity: 0; transform: translateY(4px) scale(0.97); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}
@media (prefers-reduced-motion: reduce) {
  .xingya-line { animation: xingya-fade 150ms ease; }
}
body.reduced-motion .xingya-line { animation: xingya-fade 150ms ease; }
@keyframes xingya-fade {
  from { opacity: 0; }
  to { opacity: 1; }
}
</style>
