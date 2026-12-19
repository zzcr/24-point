<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import ControlIconSvg, { type ControlIconId } from '@/components/common/ControlIconSvg.vue';
import { contentCatalog } from '@/application/contentCatalog';
import { collectUncelebratedIds } from '@/core/game/achievementCelebration';
import { useAppStore } from '@/stores/useAppStore';
import { useMath24Store } from '@/stores/useMath24Store';

/**
 * 成就解锁庆祝层（UX 升级第一批第 3 项）。
 *
 * 解锁瞬间在全站顶层弹一个小庆祝层：徽章复用 badgePop（260ms 回弹放大）+
 * celebrateJump（0.9s 跳一下），同时复用 cosmicFx.burst('small') 撒一把金色粒子，
 * 展示徽章名与解锁条件，1.2 秒后自动收起；多枚同时解锁时逐个排队展示。
 *
 * 克制原则：只在解锁时刻出现，不配音效（解题时的音效是原有答对反馈，不动）；
 * 庆祝层 pointer-events: none，1.2 秒的展示永远不会挡住底下的点卡操作。
 */
const SHOW_MS = 1200;
const LEAVE_MS = 200;

const math24 = useMath24Store();
const appStore = useAppStore();
const achievementDefs = computed(() => contentCatalog.math24.achievements);

type BadgeDef = (typeof achievementDefs.value)[number];

const achievementIcons: Record<string, ControlIconId> = {
  rocket: 'rocket',
  sparkle: 'sparkle',
  bolt: 'bolt',
  medal: 'medal',
  infinity: 'infinity',
  trophy: 'trophy',
  globe: 'globe',
  star: 'star',
};

const celebratedIds = new Set<string>();
const queue = ref<string[]>([]);
const current = ref<BadgeDef | null>(null);
const leaving = ref(false);
let showTimer: number | null = null;
let leaveTimer: number | null = null;

function clearShowTimer(): void {
  if (showTimer !== null) {
    window.clearTimeout(showTimer);
    showTimer = null;
  }
}

function clearLeaveTimer(): void {
  if (leaveTimer !== null) {
    window.clearTimeout(leaveTimer);
    leaveTimer = null;
  }
}

function pump(): void {
  if (current.value || queue.value.length === 0) return;
  const id = queue.value.shift()!;
  const def = achievementDefs.value.find((a) => a.id === id);
  if (!def) {
    pump();
    return;
  }
  celebratedIds.add(id);
  current.value = def;
  leaving.value = false;
  // 金色粒子：复用全屏粒子画布的小型庆祝；减弱动效模式下画布内部直接跳过。
  appStore.burstCelebrate('small');
  showTimer = window.setTimeout(dismiss, SHOW_MS);
}

function dismiss(): void {
  if (!current.value || leaving.value) return;
  clearShowTimer();
  leaving.value = true;
  leaveTimer = window.setTimeout(() => {
    current.value = null;
    leaving.value = false;
    pump();
  }, LEAVE_MS);
}

watch(
  () => math24.newlyUnlockedAchievementIds,
  (ids) => {
    const fresh = collectUncelebratedIds(ids, celebratedIds, current.value?.id ?? null, queue.value);
    if (fresh.length > 0) {
      queue.value.push(...fresh);
      pump();
    }
  },
  { immediate: true },
);

onBeforeUnmount(() => {
  clearShowTimer();
  clearLeaveTimer();
});
</script>

<template>
  <Teleport to="body">
    <div
      v-if="current"
      class="achievement-celebration"
      :class="{ leaving }"
      data-testid="achievement-celebration"
      role="status"
      aria-live="polite"
      :aria-label="`解锁新宇宙勋章：${current.title}，${current.description}`"
    >
      <div class="achievement-celebration-card">
        <div class="achievement-celebration-badge-slot" aria-hidden="true">
          <div class="achievement-celebration-badge-pop">
            <div
              class="achievement-celebration-badge-jump"
              :style="{ '--badge-color': current.color }"
            >
              <ControlIconSvg :name="achievementIcons[current.icon] ?? 'medal'" :size="40" />
            </div>
          </div>
        </div>
        <div class="achievement-celebration-kicker">解锁新宇宙勋章！</div>
        <div class="achievement-celebration-title">{{ current.title }}</div>
        <div class="achievement-celebration-desc">{{ current.description }}</div>
      </div>
    </div>
  </Teleport>
</template>
