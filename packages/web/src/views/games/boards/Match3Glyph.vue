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
/* 接触阴影：星球正下方的椭圆投影，让它像坐在凹槽里而不是贴纸。 */
.match3-gem::before {
  content: '';
  position: absolute;
  left: 15%;
  right: 15%;
  bottom: 1%;
  height: 13%;
  border-radius: 50%;
  background: radial-gradient(ellipse at center, color-mix(in srgb, var(--surface-backdrop) 72%, transparent), transparent 72%);
  pointer-events: none;
  transition:
    transform 140ms var(--ss-easing-out),
    opacity 140ms var(--ss-easing-out);
}

.match3-orb {
  position: absolute;
  inset: 3%;
  border-radius: 50%;
  /* 玻璃星球四段光学层：左上亮点 → 保色中段 → 边缘加深，静态渐变模拟不做 backdrop-filter。 */
  background: radial-gradient(
    circle at 30% 24%,
    color-mix(in srgb, var(--gem-bright) 72%, var(--text-on-brand)) 0%,
    var(--gem-bright) 26%,
    var(--gem-base) 58%,
    var(--gem-deep) 100%
  );
  box-shadow:
    inset 0 0 0 1px color-mix(in srgb, var(--text-on-brand) 42%, transparent),
    inset 0 2px 3px color-mix(in srgb, var(--text-on-brand) 55%, transparent),
    inset -4px -6px 9px color-mix(in srgb, var(--gem-deep) 68%, transparent),
    inset 0 -5px 6px color-mix(in srgb, var(--gem-bright) 58%, transparent),
    0 3px 5px color-mix(in srgb, var(--surface-backdrop) 55%, transparent);
  transition:
    box-shadow 140ms var(--ss-easing-out),
    transform 140ms var(--ss-easing-out);
  pointer-events: none;
}
/* 镜面高光斑：玻璃感的第一来源，左上小椭圆羽化。 */
.match3-orb::before {
  content: '';
  position: absolute;
  left: 13%;
  top: 7%;
  width: 38%;
  height: 25%;
  border-radius: 50%;
  background: radial-gradient(
    ellipse at center,
    color-mix(in srgb, var(--text-on-brand) 88%, transparent) 0%,
    color-mix(in srgb, var(--text-on-brand) 34%, transparent) 52%,
    transparent 78%
  );
  transform: rotate(-24deg);
  pointer-events: none;
}
/* 底部反光弧：模拟光穿过玻璃球体在下缘透出。 */
.match3-orb::after {
  content: '';
  position: absolute;
  left: 16%;
  right: 16%;
  bottom: 4%;
  height: 20%;
  border-radius: 50%;
  background: radial-gradient(
    ellipse at center,
    color-mix(in srgb, var(--gem-bright) 62%, var(--text-on-brand)) 0%,
    transparent 74%
  );
  opacity: 0.62;
  pointer-events: none;
}
.match3-kind-6 .match3-orb {
  background:
    radial-gradient(circle at 30% 24%, color-mix(in srgb, var(--text-on-brand) 72%, transparent), transparent 46%),
    conic-gradient(
      var(--accent-pink),
      var(--accent-gold),
      var(--accent-emerald),
      var(--accent-cyan),
      var(--accent-purple),
      var(--accent-pink)
    );
}
.match3-mark {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
  opacity: 0.94;
  pointer-events: none;
}
</style>
