<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, onUpdated, ref, watch } from 'vue';
import type { AttentionSignal } from '@/core/puzzles/attention';

/**
 * 注意力信号统一组件（第一批第 3 项）：包住舞台，按集中映射的 focus token
 * 高亮当前元素、把其余已标记元素降到约 40% 不透明度，并贴括号「差」/
 * 问号「未知量」标记。舞台只打 data-attention 语义标记，不写聚光逻辑。
 *
 * 安全约束：
 * - 思考态（active=false）不加任何信号，不干扰孩子自己动手；
 * - 只改 opacity/描边，绝不改 pointer-events，变淡的元素照样可点；
 * - 标记徽章 pointer-events:none 且 aria-hidden（信息已在字幕里）；
 * - focus 在当前画面里找不到对应元素时整场保持全亮，宁可不提示也不误导。
 */
const props = defineProps<{
  signal: AttentionSignal | null;
  active: boolean;
}>();

const root = ref<HTMLElement | null>(null);
const badge = ref<HTMLElement | null>(null);
const badgeStyle = ref<Record<string, string>>({ visibility: 'hidden' });
const showBadge = computed(() => props.active && !!props.signal?.marker && props.signal.focus.length > 0);
const badgeText = computed(() => {
  if (!props.signal?.marker) return '';
  return props.signal.marker === 'diff' ? `〔${props.signal.label}〕` : `? ${props.signal.label}`;
});

let observer: MutationObserver | null = null;
let resizeObserver: ResizeObserver | null = null;
let applying = false;
let frame = 0;

function setBadgeStyle(next: Record<string, string>): void {
  const current = badgeStyle.value;
  if (
    current.visibility === next.visibility &&
    current.left === next.left &&
    current.top === next.top
  ) {
    return;
  }
  badgeStyle.value = next;
}

function scheduleApply(): void {
  if (frame) return;
  frame = requestAnimationFrame(() => {
    frame = 0;
    apply();
  });
}

function markedLeaves(): HTMLElement[] {
  if (!root.value) return [];
  const marked = [...root.value.querySelectorAll<HTMLElement>('[data-attention]')];
  // 只处理叶子标记：容器（如 board）里还有细分标记时由细分元素承担变淡，
  // 否则容器 opacity 会把里面的聚焦元素一起压暗。
  return marked.filter((el) => !el.querySelector('[data-attention]'));
}

function apply(): void {
  if (!root.value || applying) return;
  applying = true;
  try {
    const leaves = markedLeaves();
    const focus = props.active && props.signal ? props.signal.focus : [];
    const matched = focus.length
      ? leaves.filter((el) => (el.dataset.attention ?? '').split(/\s+/).some((t) => focus.includes(t)))
      : [];
    if (matched.length === 0) {
      for (const el of leaves) el.classList.remove('attention-dim', 'attention-focus');
      setBadgeStyle({ visibility: 'hidden' });
      return;
    }
    for (const el of leaves) {
      const hit = matched.includes(el);
      if (el.classList.contains('attention-focus') !== hit) {
        el.classList.toggle('attention-focus', hit);
      }
      if (el.classList.contains('attention-dim') === hit) {
        el.classList.toggle('attention-dim', !hit);
      }
    }
    positionBadge(matched[0]);
  } finally {
    applying = false;
  }
}

function positionBadge(target: HTMLElement | undefined): void {
  if (!root.value || !badge.value || !target || !showBadge.value) {
    setBadgeStyle({ visibility: 'hidden' });
    return;
  }
  const rootRect = root.value.getBoundingClientRect();
  const rect = target.getBoundingClientRect();
  const badgeW = badge.value.offsetWidth || 64;
  const badgeH = badge.value.offsetHeight || 26;
  const centerX = rect.left - rootRect.left + rect.width / 2;
  const left = Math.min(Math.max(centerX - badgeW / 2, 2), Math.max(2, rootRect.width - badgeW - 2));
  // 优先贴在聚焦元素上方；上方空间不够（贴近舞台顶边）就贴到下方，箭头随之翻转。
  const above = rect.top - rootRect.top >= badgeH + 8;
  const top = above ? rect.top - rootRect.top - badgeH - 6 : rect.bottom - rootRect.top + 6;
  setBadgeStyle({
    visibility: 'visible',
    left: `${left}px`,
    top: `${top}px`,
  });
  badge.value.classList.toggle('attention-badge-below', !above);
}

watch(
  () => [props.active, props.signal] as const,
  () => void nextTick(apply),
);

onMounted(() => {
  apply();
  if (root.value) {
    // 舞台内部动画会增删/改标记（如鸡兔逐个变身、余数逐袋装满），跟随刷新信号。
    // 只观察 data-attention 属性与子节点增删，不观察 class，避免与自身切换互相触发。
    observer = new MutationObserver(scheduleApply);
    observer.observe(root.value, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['data-attention'],
    });
    resizeObserver = new ResizeObserver(scheduleApply);
    resizeObserver.observe(root.value);
  }
});

onUpdated(scheduleApply);

onBeforeUnmount(() => {
  if (frame) cancelAnimationFrame(frame);
  observer?.disconnect();
  resizeObserver?.disconnect();
});
</script>

<template>
  <div
    ref="root"
    class="attention-frame"
    :data-attention-active="active && signal && signal.focus.length > 0 ? 'true' : 'false'"
    :data-attention-focus="active && signal ? signal.focus.join(' ') : ''"
  >
    <slot />
    <span
      v-if="showBadge"
      ref="badge"
      class="attention-badge"
      :class="signal?.marker === 'diff' ? 'attention-badge-diff' : 'attention-badge-unknown'"
      :style="badgeStyle"
      aria-hidden="true"
      >{{ badgeText }}</span
    >
  </div>
</template>
