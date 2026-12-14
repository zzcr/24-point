<script setup lang="ts">
import { computed } from 'vue';
import { MATCH3_KINDS, type Match3Mark } from './match3Kinds';

const props = defineProps<{ kind: number }>();

const kind = computed(() => MATCH3_KINDS[props.kind] ?? MATCH3_KINDS[0]!);
const toneVar: Record<Match3Mark['tone'], string> = {
  shade: 'var(--gem-shade)',
  detail: 'var(--gem-detail)',
  shine: 'var(--gem-shine)',
  ring: 'var(--gem-ring)',
};

function markAttrs(mark: Match3Mark): Record<string, string | number | undefined> {
  const color = toneVar[mark.tone];
  const base = {
    fill: mark.stroke ? 'none' : color,
    stroke: mark.stroke ? color : 'none',
    'stroke-width': mark.width ?? 1.5,
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    opacity: mark.opacity,
    transform: mark.rotate === undefined ? undefined : `rotate(${mark.rotate} 12 12)`,
  };
  if ('d' in mark) return { ...base, d: mark.d };
  if ('circle' in mark) return { ...base, cx: mark.circle[0], cy: mark.circle[1], r: mark.circle[2] };
  const [cx, cy, rx, ry] = mark.ellipse;
  return { ...base, cx, cy, rx, ry };
}
</script>

<template>
  <span class="match3-gem" :class="`match3-kind-${props.kind}`">
    <svg v-if="kind.under.length" class="match3-mark is-under" viewBox="0 0 24 24" aria-hidden="true">
      <path v-for="(mark, index) in kind.under" :key="index" v-bind="markAttrs(mark)" />
    </svg>
    <span class="match3-orb" aria-hidden="true"></span>
    <svg class="match3-mark" viewBox="0 0 24 24" aria-hidden="true">
      <path v-for="(mark, index) in kind.marks" :key="index" v-bind="markAttrs(mark)" />
    </svg>
    <slot />
  </span>
</template>

<style scoped>
.match3-gem {
  /* --gem-* 色板由全局 .match3-kind-N 提供（games.css），棋盘粒子与大厅预览共用。 */
  position: relative;
  display: grid;
  place-items: center;
  width: 100%;
  height: 100%;
}

.match3-orb {
  position: absolute;
  inset: 8%;
  border-radius: 50%;
  background: radial-gradient(circle at 32% 26%, var(--gem-bright) 0%, var(--gem-base) 48%, var(--gem-deep) 100%);
  box-shadow:
    inset -2px -3px 5px color-mix(in srgb, var(--gem-deep) 55%, transparent),
    inset 1px 1px 1px color-mix(in srgb, var(--text-on-brand) 50%, transparent),
    var(--ss-shadow-flat);
  transition:
    box-shadow 140ms var(--ss-easing-out),
    transform 140ms var(--ss-easing-out);
  pointer-events: none;
}
.match3-kind-6 .match3-orb {
  background: conic-gradient(
    var(--accent-pink),
    var(--accent-gold),
    var(--accent-emerald),
    var(--accent-cyan),
    var(--accent-purple),
    var(--accent-pink)
  );
  animation: match3OrbSpin 7s linear infinite;
}
/* 彩虹星的旋转是特殊元素的标识，减弱动效时停转。 */
@keyframes match3OrbSpin {
  to {
    transform: rotate(360deg);
  }
}
.match3-mark {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
  pointer-events: none;
}

@media (prefers-reduced-motion: reduce) {
  .match3-kind-6 .match3-orb {
    animation: none;
  }
}
</style>
