<script setup lang="ts">
import { computed, watch } from 'vue';
import { useRouter } from 'vue-router';
import ControlIconSvg, { type ControlIconId } from '@/components/common/ControlIconSvg.vue';
import NextModuleCard from '@/components/common/NextModuleCard.vue';
import PlanetSvg from '@/components/common/PlanetSvg.vue';
import { contentCatalog } from '@/application/contentCatalog';
import type { DifficultyId } from '@/core/math/difficulty';
import { useMath24Store } from '@/stores/useMath24Store';
import { formatClock, formatShortSec } from '@/utils/format';

const router = useRouter();
const math24 = useMath24Store();
const difficultyList = computed(() => contentCatalog.math24.difficultyList);
const difficultyMap = computed(() => contentCatalog.math24.difficultyMap);
const achievementDefs = computed(() => contentCatalog.math24.achievements);

const record = computed(() => math24.lastCompletedSession);
const cfg = computed(() => (record.value ? difficultyMap.value[record.value.difficulty] : null));
const accuracy = computed(() =>
  record.value ? Math.round((record.value.solvedCount / Math.max(1, record.value.totalQuestions)) * 100) : 0,
);
const nextDiff = computed(() => {
  if (!record.value) return null;
  const idx = difficultyList.value.findIndex((d) => d.id === record.value!.difficulty) + 1;
  return difficultyList.value[idx] ?? null;
});
const prevDiff = computed(() => {
  if (!record.value) return null;
  const idx = difficultyList.value.findIndex((d) => d.id === record.value!.difficulty) - 1;
  return difficultyList.value[idx] ?? null;
});

/** 试一题结算：只给一句难度建议，不计入正式战绩。 */
const isTrial = computed(() => record.value?.isTrial === true);
const trialSolved = computed(() => (record.value?.solvedCount ?? 0) > 0);
const trialVerdict = computed(() => {
  if (!record.value) return '';
  if (trialSolved.value) {
    return nextDiff.value
      ? `这档适合你！做得不错，想再难一点，可以试试上一档「${nextDiff.value.label}」。`
      : `这档适合你！你已经站在最高一档啦，继续挑战保持手感吧。`;
  }
  return prevDiff.value
    ? `这档有点难，先试试上一档「${prevDiff.value.label}」更合适，练熟了再回来挑战。`
    : `这档有点难，别灰心，在「${cfg.value?.label}」多练几道，熟了就顺了。`;
});

/** 试完直接进正式局：同难度训练营闯关。 */
async function startFormalSession(): Promise<void> {
  if (!record.value) return;
  await math24.startNewSession({
    mode: 'training',
    difficulty: record.value.difficulty,
    variant: 'mission',
  });
  void router.push({ name: 'game' });
}

async function tryAgain(): Promise<void> {
  if (!record.value) return;
  await math24.startTrialSession(record.value.difficulty);
  void router.push({ name: 'game' });
}

async function tryTier(diff: DifficultyId): Promise<void> {
  await math24.startTrialSession(diff);
  void router.push({ name: 'game' });
}
const unlockedBadges = computed(() =>
  math24.newlyUnlockedAchievementIds
    .map((id) => achievementDefs.value.find((a) => a.id === id))
    .filter((a): a is NonNullable<typeof a> => Boolean(a)),
);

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

async function replaySame(): Promise<void> {
  if (!record.value) return;
  await math24.startNewSession({
    mode: record.value.mode,
    difficulty: record.value.difficulty,
    variant: record.value.variant,
  });
  void router.push({ name: 'game' });
}

async function playNextTier(diff: DifficultyId): Promise<void> {
  await math24.startNewSession({
    mode: record.value?.mode ?? 'training',
    difficulty: diff,
  });
  void router.push({ name: 'game' });
}

function backToLobby(): void {
  void router.push({ name: 'math24' });
}

// 直链/刷新进入结算页时若无已完成的对局，回到大厅：与对局页同样的兜底，
// 守卫已在初始化完成后拦过一次，这里防止任何漏网的空白页。
watch(
  () => math24.ready,
  (ready) => {
    if (ready && !record.value) {
      void router.replace({ name: 'math24' });
    }
  },
  { immediate: true },
);
</script>

<template>
  <template v-if="record && cfg">
    <section class="glass-panel" style="text-align: center; display: flex; flex-direction: column; gap: var(--ss-space-4)">
      <div style="display: flex; align-items: center; justify-content: center; gap: var(--ss-space-2); flex-wrap: wrap">
        <span class="planet-tier-pill" :style="{ background: cfg.badgeGradient }">
          {{ record.mode === 'competition' ? '银河速算赛' : '星际训练营' }} · {{ cfg.label }}
        </span>
        <span style="font-weight: 800; color: var(--text-secondary)">{{ cfg.planetName }}</span>
      </div>

      <div style="display: flex; align-items: center; justify-content: center; gap: var(--ss-space-6); flex-wrap: wrap">
        <div><PlanetSvg :difficulty="cfg.id" /></div>
        <div class="rank-medallion" :class="`rank-${record.rank}`">{{ record.rank }}</div>
        <div>
          <div class="stars-row" :aria-label="`获得${record.starsEarned}星`">
            <ControlIconSvg
              v-for="n in 3"
              :key="n"
              name="star"
              :size="28"
              :class="{ 'star-inactive': n > record.starsEarned }"
            />
          </div>
          <div style="font-size: var(--ss-font-size-sm); color: var(--text-secondary); margin-top: var(--ss-space-1)">任务完成评级</div>
        </div>
      </div>

      <!-- 试一题 verdict：只给一句难度建议，说明不计入正式战绩 -->
      <div
        v-if="isTrial"
        style="
          border: var(--ss-space-hairline) solid var(--accent-gold);
          background: var(--accent-gold-soft);
          border-radius: var(--ss-radius-lg);
          padding: var(--ss-space-3);
          text-align: center;
        "
        data-testid="trial-verdict"
        role="status"
      >
        <div style="font-size: var(--ss-font-size-xl); font-weight: 900; color: var(--accent-gold-bright)">
          {{ trialVerdict }}
        </div>
        <div style="font-size: var(--ss-font-size-sm); color: var(--text-secondary); margin-top: var(--ss-space-2)">
          试一题不计入正式战绩 · 星星、题数与勋章都没有变化
        </div>
      </div>

      <div class="stats-cards-grid">
        <div class="stat-box">
          <div class="stat-box-val" style="color: var(--accent-gold-bright)">{{ record.score }}</div>
          <div class="stat-box-label">本局总分</div>
        </div>
        <div class="stat-box">
          <div class="stat-box-val" style="color: var(--accent-emerald)">
            {{ record.solvedCount }}/{{ record.totalQuestions }}
          </div>
          <div class="stat-box-label">答对题数 ({{ accuracy }}%)</div>
        </div>
        <div class="stat-box">
          <div class="stat-box-val" style="color: var(--accent-cyan)">
            {{ formatClock(record.totalElapsedMs) }}
          </div>
          <div class="stat-box-label">总用时</div>
        </div>
        <div class="stat-box">
          <div class="stat-box-val" style="color: var(--accent-pink)">{{ record.maxCombo }}</div>
          <div class="stat-box-label">最高连击</div>
        </div>
      </div>

      <div v-if="isTrial" style="display: flex; gap: var(--ss-space-3); justify-content: center; flex-wrap: wrap; margin-top: var(--ss-space-2)">
        <button class="btn-cosmic btn-gold" data-testid="trial-enter-formal" @click="startFormalSession">
          <ControlIconSvg name="rocket" :size="16" />
          直接进入正式局
        </button>
        <button class="btn-cosmic" @click="tryAgain">
          <ControlIconSvg name="refresh" :size="16" />
          再试一题
        </button>
        <button
          v-if="trialSolved && nextDiff"
          class="btn-soft"
          data-testid="trial-try-harder"
          @click="tryTier(nextDiff.id)"
        >
          <ControlIconSvg name="sparkle" :size="16" />
          试试上一档：{{ nextDiff.label }}
        </button>
        <button
          v-if="!trialSolved && prevDiff"
          class="btn-soft"
          data-testid="trial-try-easier"
          @click="tryTier(prevDiff.id)"
        >
          <ControlIconSvg name="sparkle" :size="16" />
          试试上一档：{{ prevDiff.label }}
        </button>
        <button class="btn-soft" @click="router.push({ name: 'math24' })">
          <ControlIconSvg name="target" :size="16" />
          返回 24 点大厅
        </button>
      </div>
      <div v-else style="display: flex; gap: var(--ss-space-3); justify-content: center; flex-wrap: wrap; margin-top: var(--ss-space-2)">
        <button class="btn-cosmic" @click="replaySame">
          <ControlIconSvg name="refresh" :size="16" />
          再来一局
        </button>
        <button v-if="nextDiff" class="btn-cosmic btn-gold" @click="playNextTier(nextDiff.id)">
          <ControlIconSvg name="rocket" :size="16" />
          挑战下一星：{{ nextDiff.label }}
        </button>
        <button class="btn-soft" @click="router.push({ name: 'math24' })">
          <ControlIconSvg name="target" :size="16" />
          返回 24 点大厅
        </button>
        <button class="btn-soft" @click="router.push({ name: 'home' })">
          <ControlIconSvg name="home" :size="16" />
          返回探索首页
        </button>
      </div>
    </section>

    <div
      v-if="unlockedBadges.length > 0"
      class="glass-panel"
      style="border-color: var(--accent-gold); background: var(--accent-gold-soft)"
    >
      <h3 style="font-size: var(--ss-font-size-base); font-weight: 900; color: var(--accent-gold-bright); margin-bottom: var(--ss-space-2)">
        <ControlIconSvg name="medal" :size="16" />
        本局新解锁宇宙勋章！
      </h3>
      <div style="display: flex; gap: var(--ss-space-2); flex-wrap: wrap; justify-content: center">
        <div
          v-for="(badge, idx) in unlockedBadges"
          :key="badge.id"
          class="summary-new-badge"
          :style="{ animationDelay: `${idx * 120}ms` }"
          data-testid="summary-new-badge"
        >
          <span class="summary-new-badge-icon" :style="{ color: badge.color, borderColor: badge.color }">
            <ControlIconSvg :name="achievementIcons[badge.icon] ?? 'medal'" :size="26" />
          </span>
          <span class="summary-new-badge-title">{{ badge.title }}</span>
          <span class="summary-new-badge-desc">{{ badge.description }}</span>
        </div>
      </div>
    </div>

    <section class="glass-panel" style="display: flex; flex-direction: column; gap: var(--ss-space-2)">
      <h3 class="section-title">
        <ControlIconSvg name="clipboard" :size="18" />
        本局题目复盘
      </h3>
      <p v-if="record.results.length === 0" style="color: var(--text-muted)">暂无作答记录</p>
      <div v-for="(r, idx) in record.results" :key="idx" class="list-row">
        <div style="display: flex; align-items: center; gap: var(--ss-space-2); flex-wrap: wrap">
          <span style="font-weight: 800; color: var(--text-muted); width: 26px">#{{ idx + 1 }}</span>
          <div class="mini-cards-row">
            <span v-for="(n, nIdx) in r.numbers" :key="nIdx" class="mini-num-pill">{{ n }}</span>
          </div>
          <div style="font-size: var(--ss-font-size-base)">
            <strong v-if="r.outcome === 'solved'">{{ r.userExpression }} = 24</strong>
            <span v-else style="color: var(--text-secondary)">
              参考：<strong>{{ r.bestExpression }} = 24</strong>
            </span>
          </div>
        </div>
        <div style="display: flex; align-items: center; gap: var(--ss-space-3); font-size: var(--ss-font-size-sm)">
          <span style="color: var(--text-muted)">{{ formatShortSec(r.elapsedMs) }}</span>
          <span
            v-if="r.outcome === 'solved'"
            style="display: inline-flex; align-items: center; gap: var(--ss-space-1); color: var(--accent-emerald); font-weight: 900"
          >
            <ControlIconSvg name="check" :size="14" />
            +{{ r.pointsEarned }}分
          </span>
          <span v-else-if="r.outcome === 'timeout'" style="color: var(--accent-danger); font-weight: 900">
            <ControlIconSvg name="hourglass" :size="14" />
            超时
          </span>
          <span
            v-else
            style="display: inline-flex; align-items: center; gap: var(--ss-space-1); color: var(--accent-orange); font-weight: 900"
          >
            <ControlIconSvg name="chevron-right" :size="14" />
            跳过
          </span>
        </div>
      </div>
    </section>

    <!-- 第三批第 17 项：跨模块推荐——做完 24 点，告诉孩子接下来玩什么。 -->
    <NextModuleCard />
  </template>

  <!-- 无结算记录兜底：直链进入结算页时若无已完成的对局，上面 v-if 不渲染；
       这里给一句提示和回大厅的路，绝不再出现永久空白。正常流程下
       守卫 + 上面的 watcher 会直接带回大厅，这个空态只是最后一道防线。 -->
  <template v-else>
    <section class="glass-panel" data-testid="no-record-empty-state" style="text-align: center; display: flex; flex-direction: column; gap: var(--ss-space-3); align-items: center">
      <h2 style="font-weight: 900; font-size: var(--ss-font-size-lg)">还没有完成的对局</h2>
      <p style="color: var(--text-secondary)">直接打开的结算链接没有已完成的对局，先回大厅开始一局吧。</p>
      <button class="btn-cosmic btn-gold" data-testid="back-to-lobby" @click="backToLobby">返回大厅</button>
    </section>
  </template>
</template>
