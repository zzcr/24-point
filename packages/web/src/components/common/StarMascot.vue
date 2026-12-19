<script setup lang="ts">
/**
 * 星芽角色向导（紧凑版）：欢迎 / 思考 / 庆祝 / 鼓励 4 状态。
 * 与 MascotBar 同一形象（星宝领航员），尺寸可调、克制不遮挡内容。
 */
withDefaults(
  defineProps<{
    mood: 'welcome' | 'thinking' | 'celebrate' | 'encourage';
    size?: number;
    label?: string;
  }>(),
  { size: 44, label: undefined },
);
</script>

<template>
  <span class="star-mascot" :data-mascot-mood="mood" role="img" :aria-label="label ?? '星宝领航员'">
    <svg viewBox="0 0 64 64" :width="size" :height="size" aria-hidden="true">
      <line x1="32" y1="12" x2="32" y2="5" stroke="#93c5fd" stroke-width="2.5" stroke-linecap="round" />
      <circle cx="32" cy="5" r="3.5" fill="#fde047" />
      <rect x="14" y="45" width="36" height="15" rx="8" fill="#e2e8f0" />
      <rect x="24" y="49" width="16" height="7" rx="3.5" fill="#38bdf8" />
      <circle cx="32" cy="33" r="21" fill="#f8fafc" stroke="#93c5fd" stroke-width="2" />
      <rect x="16" y="22" width="32" height="23" rx="11" fill="#0f172a" />
      <path d="M20 26 Q25 23 30 25" stroke="rgba(255,255,255,0.45)" stroke-width="2.2" fill="none" stroke-linecap="round" />
      <!-- 欢迎：睁眼微笑 + 招手 -->
      <template v-if="mood === 'welcome'">
        <circle cx="27" cy="34" r="2.8" fill="#38bdf8" />
        <circle cx="37" cy="34" r="2.8" fill="#38bdf8" />
        <path d="M29 40 Q32 43 35 40" stroke="#fde047" stroke-width="2.2" fill="none" stroke-linecap="round" />
        <path d="M50 30 Q56 24 54 18" stroke="#93c5fd" stroke-width="3" fill="none" stroke-linecap="round" />
      </template>
      <!-- 思考：眼神上瞟 + 小圆嘴 -->
      <template v-else-if="mood === 'thinking'">
        <circle cx="27" cy="33" r="2.6" fill="#7dd3fc" />
        <circle cx="37" cy="35" r="2.6" fill="#7dd3fc" />
        <circle cx="32" cy="41" r="2.2" fill="#fde047" />
      </template>
      <!-- 庆祝：弯弯笑眼 + 大笑 -->
      <template v-else-if="mood === 'celebrate'">
        <path d="M24 35 Q27 31 30 35" stroke="#fde047" stroke-width="2.5" fill="none" stroke-linecap="round" />
        <path d="M34 35 Q37 31 40 35" stroke="#fde047" stroke-width="2.5" fill="none" stroke-linecap="round" />
        <path d="M27 39 Q32 45 37 39" stroke="#fde047" stroke-width="2.4" fill="none" stroke-linecap="round" />
        <path d="M10 18 l2 4 M54 18 l-2 4" stroke="#fde047" stroke-width="2.4" stroke-linecap="round" />
      </template>
      <!-- 鼓励：粉色眼 + 温和笑 -->
      <template v-else>
        <circle cx="27" cy="34" r="2.6" fill="#f9a8d4" />
        <circle cx="37" cy="34" r="2.6" fill="#f9a8d4" />
        <path d="M29 41 Q32 43 35 41" stroke="#f9a8d4" stroke-width="2.2" fill="none" stroke-linecap="round" />
      </template>
    </svg>
  </span>
</template>

<style scoped>
.star-mascot {
  display: inline-flex;
  flex-shrink: 0;
  line-height: 0;
}
</style>
