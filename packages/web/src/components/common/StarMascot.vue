<script setup lang="ts">
/**
 * 星芽四态（原创 SVG）：待机陪伴 / 托腮思考 / 双臂庆祝 / 伸手鼓励。
 * 姿态本身区分状态，不只换表情；减弱动效时静止但姿态保留。
 * welcome 为旧调用别名，等同 idle。
 */
import { computed } from 'vue';
import { XINGYA_MOOD_LABELS, type XingyaMood } from '@/core/scene/xingyaStates';

const props = withDefaults(
  defineProps<{
    mood: XingyaMood | 'welcome';
    size?: number;
    label?: string;
  }>(),
  { size: 44, label: undefined },
);

const state = computed<XingyaMood>(() => (props.mood === 'welcome' ? 'idle' : props.mood));
</script>

<template>
  <span
    class="star-mascot"
    :class="`is-${state}`"
    :data-mascot-mood="state"
    role="img"
    :aria-label="label ?? XINGYA_MOOD_LABELS[state]"
  >
    <svg viewBox="0 0 72 72" :width="size" :height="size" aria-hidden="true">
      <ellipse cx="36" cy="67" rx="15" ry="3" class="mascot-shadow" />
      <g class="mascot-body">
        <!-- 天线与星芽 -->
        <path d="M36 14 V7" class="mascot-antenna" />
        <path
          d="M36 1.5 l1.8 3.6 4 .6 -2.9 2.8 .7 4 -3.6-1.9 -3.6 1.9 .7-4 -2.9-2.8 4-.6z"
          class="mascot-sprout"
        />
        <!-- 身体 -->
        <rect x="21" y="47" width="30" height="16" rx="8" class="mascot-suit" />
        <rect x="29" y="51" width="14" height="7" rx="3.5" class="mascot-belt" />
        <!-- 手臂：四态姿态 -->
        <template v-if="state === 'celebrate'">
          <path d="M23 50 Q12 42 10 30" class="mascot-arm" />
          <path d="M49 50 Q60 42 62 30" class="mascot-arm" />
          <circle cx="10" cy="28" r="4" class="mascot-hand" />
          <circle cx="62" cy="28" r="4" class="mascot-hand" />
        </template>
        <template v-else-if="state === 'thinking'">
          <path d="M23 52 Q16 58 15 63" class="mascot-arm" />
          <path d="M49 52 Q52 44 45 40" class="mascot-arm" />
          <circle cx="15" cy="64" r="3.6" class="mascot-hand" />
          <circle cx="44" cy="40" r="3.8" class="mascot-hand" />
        </template>
        <template v-else-if="state === 'encourage'">
          <path d="M23 52 Q16 58 15 63" class="mascot-arm" />
          <path d="M49 50 Q59 48 63 42" class="mascot-arm" />
          <circle cx="15" cy="64" r="3.6" class="mascot-hand" />
          <circle cx="64" cy="41" r="4.2" class="mascot-hand" />
        </template>
        <template v-else>
          <path d="M23 52 Q16 58 15 63" class="mascot-arm" />
          <path d="M49 52 Q56 58 57 63" class="mascot-arm" />
          <circle cx="15" cy="64" r="3.6" class="mascot-hand" />
          <circle cx="57" cy="64" r="3.6" class="mascot-hand" />
        </template>
        <!-- 头盔与脸 -->
        <g class="mascot-head">
          <circle cx="36" cy="33" r="20" class="mascot-helmet" />
          <rect x="21" y="22" width="30" height="22" rx="11" class="mascot-visor" />
          <path d="M25 26 Q30 23.5 35 25" class="mascot-shine" />
          <template v-if="state === 'celebrate'">
            <path d="M27 34 Q30 30.5 33 34" class="mascot-eye-line" />
            <path d="M39 34 Q42 30.5 45 34" class="mascot-eye-line" />
            <path d="M31 38 Q36 44 41 38 Q36 40.5 31 38z" class="mascot-mouth-open" />
          </template>
          <template v-else-if="state === 'thinking'">
            <circle cx="31" cy="31" r="2.6" class="mascot-eye" />
            <circle cx="41" cy="31" r="2.6" class="mascot-eye" />
            <circle cx="36" cy="40" r="2" class="mascot-mouth-dot" />
          </template>
          <template v-else-if="state === 'encourage'">
            <circle cx="31" cy="33" r="2.7" class="mascot-eye is-warm" />
            <circle cx="41" cy="33" r="2.7" class="mascot-eye is-warm" />
            <path d="M32 39.5 Q36 42.5 40 39.5" class="mascot-mouth is-warm" />
            <circle cx="26" cy="38" r="2.4" class="mascot-cheek" />
            <circle cx="46" cy="38" r="2.4" class="mascot-cheek" />
          </template>
          <template v-else>
            <circle cx="31" cy="33" r="2.7" class="mascot-eye" />
            <circle cx="41" cy="33" r="2.7" class="mascot-eye" />
            <path d="M32.5 39.5 Q36 42 39.5 39.5" class="mascot-mouth" />
          </template>
        </g>
        <!-- 状态符号 -->
        <g v-if="state === 'thinking'" class="mascot-thought">
          <circle cx="57" cy="20" r="2" />
          <circle cx="62" cy="14" r="2.8" />
          <circle cx="68" cy="7" r="3.6" />
        </g>
        <g v-else-if="state === 'celebrate'" class="mascot-sparkles">
          <path d="M8 14 v7 M4.5 17.5 h7" />
          <path d="M64 12 v7 M60.5 15.5 h7" />
          <circle cx="14" cy="8" r="1.8" />
          <circle cx="58" cy="6" r="1.8" />
        </g>
        <path
          v-else-if="state === 'encourage'"
          d="M63 24 c-1.8-3.4-8-2.2-8 1.8 0 3.2 4.4 5.4 8 8 3.6-2.6 8-4.8 8-8 0-4-6.2-5.2-8-1.8z"
          class="mascot-heart"
          transform="translate(-5 -6) scale(0.82)"
        />
      </g>
    </svg>
  </span>
</template>

<style scoped>
.star-mascot {
  display: inline-flex;
  flex-shrink: 0;
  line-height: 0;
}
.mascot-shadow { fill: var(--surface-sunken); opacity: 0.65; }
.mascot-antenna { stroke: var(--accent-cyan); stroke-width: 2.6; stroke-linecap: round; }
.mascot-sprout { fill: var(--accent-gold); }
.mascot-suit { fill: var(--surface-inverse-solid); stroke: var(--accent-cyan); stroke-width: 2; }
.mascot-belt { fill: var(--accent-cyan); }
.mascot-arm { fill: none; stroke: var(--accent-cyan); stroke-width: 4.5; stroke-linecap: round; }
.mascot-hand { fill: var(--accent-gold); stroke: var(--accent-cyan); stroke-width: 1.6; }
.mascot-helmet { fill: var(--surface-inverse-solid); stroke: var(--accent-cyan); stroke-width: 2.2; }
.mascot-visor { fill: var(--surface-overlay); }
.mascot-shine { fill: none; stroke: var(--text-on-brand); stroke-width: 2.2; stroke-linecap: round; opacity: 0.55; }
.mascot-eye { fill: var(--accent-cyan); }
.mascot-eye.is-warm { fill: var(--accent-pink); }
.mascot-eye-line { fill: none; stroke: var(--accent-gold); stroke-width: 2.6; stroke-linecap: round; }
.mascot-mouth { fill: none; stroke: var(--accent-gold); stroke-width: 2.3; stroke-linecap: round; }
.mascot-mouth.is-warm { stroke: var(--accent-pink); }
.mascot-mouth-open { fill: var(--accent-gold); }
.mascot-mouth-dot { fill: var(--accent-gold); }
.mascot-cheek { fill: var(--accent-pink); opacity: 0.55; }
.mascot-thought circle { fill: var(--accent-cyan); opacity: 0.85; }
.mascot-sparkles path { stroke: var(--accent-gold); stroke-width: 2.4; stroke-linecap: round; }
.mascot-sparkles circle { fill: var(--accent-gold); }
.mascot-heart { fill: var(--accent-pink); }

/* 四态动效：只走 transform，幅度克制 */
.star-mascot.is-idle .mascot-body { animation: xingya-bob 3.2s ease-in-out infinite alternate; }
.star-mascot.is-thinking .mascot-head {
  transform-origin: 36px 44px;
  animation: xingya-tilt 2.4s ease-in-out infinite alternate;
}
.star-mascot.is-celebrate .mascot-body { animation: xingya-jump 620ms var(--ss-easing-bounce) 2; }
.star-mascot.is-encourage .mascot-body { animation: xingya-lean 1.8s ease-in-out infinite alternate; }
@keyframes xingya-bob { from { transform: translateY(0); } to { transform: translateY(-2.5px); } }
@keyframes xingya-tilt { from { transform: rotate(-3deg); } to { transform: rotate(2deg); } }
@keyframes xingya-jump {
  0% { transform: translateY(0); }
  45% { transform: translateY(-6px); }
  100% { transform: translateY(0); }
}
@keyframes xingya-lean { from { transform: rotate(0deg); } to { transform: rotate(2.5deg); } }
@media (prefers-reduced-motion: reduce) {
  .star-mascot .mascot-body,
  .star-mascot .mascot-head { animation: none; }
}
body.reduced-motion .star-mascot .mascot-body,
body.reduced-motion .star-mascot .mascot-head { animation: none; }
</style>
