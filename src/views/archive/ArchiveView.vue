<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';
import PlanetSvg from '@/components/common/PlanetSvg.vue';
import { contentCatalog } from '@/application/contentCatalog';
import { dueReviewCount, reviewDueLabel } from '@/core/game/mistakeReview';
import type { ReviewPuzzleRecord } from '@/core/game/types';
import type { DifficultyId } from '@/core/math/difficulty';
import { useCosmosStore } from '@/stores/useCosmosStore';
import { useMath24Store } from '@/stores/useMath24Store';
import { useScienceStore } from '@/stores/useScienceStore';
import { useWorldStore } from '@/stores/useWorldStore';
import ParentReportPanel from './ParentReportPanel.vue';
import SemesterPlanPanel from './SemesterPlanPanel.vue';
import { formatClock } from '@/utils/format';

type ArchiveTab = 'overview' | 'plan' | 'review' | 'history' | 'badges' | 'report';
export type ArchiveSection = 'overview' | 'plan' | 'review' | 'records' | 'parent';
const props = withDefaults(defineProps<{ section?: ArchiveSection }>(), { section: 'overview' });
type ReviewFilter = 'all' | 'favorites' | 'pending';

const route = useRoute();
const router = useRouter();
const math24 = useMath24Store();
const science = useScienceStore();
const world = useWorldStore();
const cosmos = useCosmosStore();
const difficultyList = computed(() => contentCatalog.math24.difficultyList);
const difficultyMap = computed(() => contentCatalog.math24.difficultyMap);
const achievementDefs = computed(() => contentCatalog.math24.achievements);

const activeTab = computed<ArchiveTab>(() =>
  props.section === 'parent' ? 'report' : props.section === 'records' ? 'history' : props.section,
);
const activeReviewFilter = ref<ReviewFilter>('all');

const reviewFilters: readonly ReviewFilter[] = ['all', 'favorites', 'pending'];

function queryText(value: unknown): string | undefined {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) {
    return value.find((item): item is string => typeof item === 'string');
  }
  return undefined;
}

watch(
  () => route.query,
  (query) => {
    const filter = queryText(query.filter);
    if (reviewFilters.includes(filter as ReviewFilter)) {
      activeReviewFilter.value = filter as ReviewFilter;
    }
  },
  { immediate: true },
);
const hasAnyRecord = computed(
  () =>
    math24.profile.totalSolved > 0 ||
    math24.history.length > 0 ||
    [science, world, cosmos].some((store) =>
      Object.values(store.quizStats.bestScores).some((score) => (score ?? 0) > 0),
    ),
);
const unlockedSet = computed(() => new Set(math24.achievements.map((a) => a.id)));
const favoriteReviewCount = computed(() => math24.reviewBank.filter((item) => item.reason === 'bookmark').length);
const pendingReviewCount = computed(() => math24.reviewBank.filter((item) => !item.mastered).length);
/** 到期未复习的错题数：复习完成与否就看它是否降到 0。 */
const dueReviewCountValue = computed(() => dueReviewCount(math24.reviewBank));
const filteredReviewBank = computed(() => {
  if (activeReviewFilter.value === 'favorites') {
    return math24.reviewBank.filter((item) => item.reason === 'bookmark');
  }
  if (activeReviewFilter.value === 'pending') {
    return math24.reviewBank.filter((item) => !item.mastered);
  }
  return math24.reviewBank;
});
const reviewEmptyText = computed(() => {
  if (activeReviewFilter.value === 'favorites') {
    return '还没有收藏题。答题时点亮五角星，题目会一直保留在这里。';
  }
  if (activeReviewFilter.value === 'pending') {
    return '暂时没有待巩固的题目，继续保持！';
  }
  return '收藏和错题都会出现在这里。遇到有趣的题目可以点击「收藏」，跳过或超时的题会自动收录。';
});

const achievementIcons: Record<
  string,
  'rocket' | 'sparkle' | 'bolt' | 'medal' | 'infinity' | 'trophy' | 'globe' | 'star'
> = {
  rocket: 'rocket',
  sparkle: 'sparkle',
  bolt: 'bolt',
  medal: 'medal',
  infinity: 'infinity',
  trophy: 'trophy',
  globe: 'globe',
  star: 'star',
};

function getDiffStat(id: DifficultyId) {
  return math24.difficultyStats.find((s) => s.difficulty === id);
}

function formatDate(ts: number): string {
  return new Date(ts).toLocaleString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function goScienceArena(): void {
  science.setSubTab('arena');
  void router.push({ name: 'science' });
}

function goCosmosArena(): void {
  cosmos.setSubTab('arena');
  void router.push({ name: 'cosmos' });
}

function goWorldArena(): void {
  world.setSubTab('arena');
  void router.push({ name: 'world' });
}

async function practiceReview(item: ReviewPuzzleRecord): Promise<void> {
  await math24.practiceReviewPuzzle(item);
  void router.push({ name: 'game' });
}

/** 从档案页直接开始今日复习（到期错题优先，最多 3 道）。 */
async function startDueReview(): Promise<void> {
  const started = await math24.startReviewSession(3);
  if (!started) {
    math24.showToast('错题已经都掌握啦，去挑战新难度吧', 'success');
    return;
  }
  void router.push({ name: 'game' });
}
</script>

<template>
  <!-- 学习总览 -->
  <template v-if="activeTab === 'overview'">
    <div class="stats-cards-grid">
      <div class="stat-box">
        <div class="stat-box-val" style="color: var(--accent-cyan)">{{ math24.profile.totalSolved }}</div>
        <div class="stat-box-label">累计破题总数</div>
      </div>
      <div class="stat-box">
        <div class="stat-box-val" style="color: var(--accent-gold-bright)">
          <ControlIconSvg name="star" :size="16" />
          {{ math24.profile.totalStars }}
        </div>
        <div class="stat-box-label">累计获得星星</div>
      </div>
      <div class="stat-box">
        <div class="stat-box-val" style="color: var(--accent-pink)">{{ math24.profile.bestCombo }}</div>
        <div class="stat-box-label">历史最高连击</div>
      </div>
      <div class="stat-box">
        <div class="stat-box-val" style="color: var(--accent-purple)">
          {{ math24.profile.fractionSolvedCount }}
        </div>
        <div class="stat-box-label">攻克分数神题</div>
      </div>
    </div>

    <div v-if="!hasAnyRecord" class="glass-panel overview-empty">
      <p>还没有学习记录，先去玩一局 24 点或听一节思维动画，进度会自动出现在这里。</p>
      <button type="button" class="btn-cosmic" @click="router.push({ name: 'math24' })">去开始学习</button>
    </div>
    <template v-else>
    <div class="glass-panel overview-panel">
      <h3 class="section-title">
        <ControlIconSvg name="target" :size="18" />
        速算 24 点 · 五大难度星球探索进度
      </h3>
      <div v-for="cfg in difficultyList" :key="cfg.id" class="list-row">
        <div style="display: flex; align-items: center; gap: var(--ss-space-3)">
          <div style="width: var(--ss-space-12); height: 46px; display: flex; align-items: center">
            <PlanetSvg :difficulty="cfg.id" />
          </div>
          <div>
            <div style="display: flex; align-items: center; gap: var(--ss-space-2)">
              <span class="planet-tier-pill" :style="{ background: cfg.badgeGradient }">{{ cfg.label }}</span>
              <strong>{{ cfg.planetName }}</strong>
            </div>
            <div class="diff-grade-hint">{{ cfg.gradeHint }}</div>
          </div>
        </div>
        <div class="diff-metrics">
          <span>
            已破题：<strong style="color: var(--accent-emerald)">{{ getDiffStat(cfg.id)?.uniqueSolved ?? 0 }}</strong>
          </span>
          <span>
            完成场次：<strong>{{ getDiffStat(cfg.id)?.completedSessions ?? 0 }}</strong>
          </span>
          <span>
            赛场最高：<strong style="color: var(--accent-gold-bright)">{{
              getDiffStat(cfg.id)?.bestCompetitionScore ?? 0
            }}</strong>
          </span>
          <span>
            最佳赛评：<strong style="color: var(--accent-cyan)">{{
              getDiffStat(cfg.id)?.bestCompetitionRank ?? '—'
            }}</strong>
          </span>
        </div>
      </div>
    </div>

    <div class="glass-panel overview-panel">
      <div class="section-head-row">
        <h3 class="section-title">
          <ControlIconSvg name="globe" :size="18" />
          地球课堂 · 天文赛题成长记录
        </h3>
        <button class="btn-soft challenge-btn" @click="goScienceArena">
          <ControlIconSvg name="trophy" :size="15" />
          去挑战天文赛题
        </button>
      </div>
      <div v-for="t in contentCatalog.science.quizTiers" :key="t.id" class="list-row">
        <div style="display: flex; align-items: center; gap: var(--ss-space-2)">
          <span class="world-badge" :style="{ background: t.color }">{{ t.badge }}</span>
          <strong>{{ t.label }}</strong>
        </div>
        <div class="quiz-metrics">
          <span>
            最高得分：<strong style="color: var(--accent-gold-bright)">{{
              science.quizStats.bestScores[t.id] ?? 0
            }}</strong>
          </span>
          <span>
            最佳评级：<strong style="color: var(--accent-cyan)">{{ science.quizStats.bestRanks[t.id] ?? '—' }}</strong>
          </span>
        </div>
      </div>
    </div>

    <div class="glass-panel overview-panel">
      <div class="section-head-row">
        <h3 class="section-title">
          <ControlIconSvg name="globe" :size="18" />
          宇宙科普 · 宇宙之最赛题成长记录
        </h3>
        <button class="btn-soft challenge-btn" @click="goCosmosArena">
          <ControlIconSvg name="trophy" :size="15" />
          去挑战宇宙之最
        </button>
      </div>
      <div v-for="t in contentCatalog.cosmos.quizTiers" :key="t.id" class="list-row">
        <div style="display: flex; align-items: center; gap: var(--ss-space-2)">
          <span class="world-badge" :style="{ background: t.color }">{{ t.badge }}</span>
          <strong>{{ t.label }}</strong>
        </div>
        <div class="quiz-metrics">
          <span>
            最高得分：<strong style="color: var(--accent-gold-bright)">{{
              cosmos.quizStats.bestScores[t.id] ?? 0
            }}</strong>
          </span>
          <span>
            最佳评级：<strong style="color: var(--accent-cyan)">{{ cosmos.quizStats.bestRanks[t.id] ?? '—' }}</strong>
          </span>
        </div>
      </div>
    </div>

    <div class="glass-panel overview-panel">
      <div class="section-head-row">
        <h3 class="section-title">
          <ControlIconSvg name="globe" :size="18" />
          世界之最 · 地理赛题成长记录
        </h3>
        <button class="btn-soft challenge-btn" @click="goWorldArena">
          <ControlIconSvg name="trophy" :size="15" />
          去挑战地理赛题
        </button>
      </div>
      <div v-for="t in contentCatalog.world.quizTiers" :key="t.id" class="list-row">
        <div style="display: flex; align-items: center; gap: var(--ss-space-2)">
          <span class="world-badge" :style="{ background: t.color }">{{ t.badge }}</span>
          <strong>{{ t.label }}</strong>
        </div>
        <div class="quiz-metrics">
          <span>
            最高得分：<strong style="color: var(--accent-gold-bright)">{{
              world.quizStats.bestScores[t.id] ?? 0
            }}</strong>
          </span>
          <span>
            最佳评级：<strong style="color: var(--accent-cyan)">{{ world.quizStats.bestRanks[t.id] ?? '—' }}</strong>
          </span>
        </div>
      </div>
    </div>
    </template>
  </template>

  <!-- 收藏与错题 -->
  <div v-else-if="activeTab === 'review'" class="glass-panel review-panel">
    <div class="review-header">
      <h3 class="review-title">
        <ControlIconSvg name="book" :size="18" />
        24 点收藏与错题（共 {{ math24.reviewBank.length }} 题）
      </h3>
      <div class="review-filter" role="group" aria-label="收藏与错题筛选">
        <button
          class="review-filter-btn"
          :class="{ active: activeReviewFilter === 'all' }"
          :aria-pressed="activeReviewFilter === 'all'"
          @click="activeReviewFilter = 'all'"
        >
          全部 {{ math24.reviewBank.length }}
        </button>
        <button
          class="review-filter-btn"
          :class="{ active: activeReviewFilter === 'favorites' }"
          :aria-pressed="activeReviewFilter === 'favorites'"
          @click="activeReviewFilter = 'favorites'"
        >
          <ControlIconSvg name="star" :size="13" />
          我的收藏 {{ favoriteReviewCount }}
        </button>
        <button
          class="review-filter-btn"
          :class="{ active: activeReviewFilter === 'pending' }"
          :aria-pressed="activeReviewFilter === 'pending'"
          @click="activeReviewFilter = 'pending'"
        >
          待巩固 {{ pendingReviewCount }}
        </button>
      </div>
    </div>
    <p class="review-helper">收藏题会一直保留；攻克后只是标记为已攻克，不会从收藏里消失。</p>
    <div v-if="dueReviewCountValue > 0" class="review-due-banner" role="status">
      <span>今日有 {{ dueReviewCountValue }} 道错题到了复习时间</span>
      <button class="btn-soft" @click="startDueReview">
        <ControlIconSvg name="rocket" :size="15" />
        开始今日复习
      </button>
    </div>
    <div v-if="filteredReviewBank.length === 0" class="review-empty">{{ reviewEmptyText }}</div>
    <div v-for="item in filteredReviewBank" :key="item.key" class="list-row">
      <div class="review-item-main">
        <span class="planet-tier-pill" :style="{ background: difficultyMap[item.difficulty].badgeGradient }">
          {{ difficultyMap[item.difficulty].label }}
        </span>
        <div class="mini-cards-row">
          <span v-for="(n, idx) in item.numbers" :key="idx" class="mini-num-pill">{{ n }}</span>
        </div>
        <div class="review-meta">
          <div class="review-status">
            <span class="review-tag" :class="item.reason === 'bookmark' ? 'is-favorite' : 'is-wrong'">
              <ControlIconSvg :name="item.reason === 'bookmark' ? 'star' : 'warning'" :size="13" />
              {{ item.reason === 'bookmark' ? '收藏' : '错题' }}
            </span>
            <span v-if="item.mastered" class="review-tag is-mastered">
              <ControlIconSvg name="check" :size="13" />
              已攻克
            </span>
            <span v-else class="review-tag is-pending">待攻克</span>
            <span
              v-if="!item.mastered && reviewDueLabel(item)"
              class="review-tag"
              :class="reviewDueLabel(item) === '今天复习' ? 'is-due' : 'is-scheduled'"
            >
              <ControlIconSvg name="clock" :size="13" />
              {{ reviewDueLabel(item) }}
            </span>
            <span v-if="item.requiresFraction" class="review-tag is-fraction">分数题</span>
          </div>
          <div class="review-solution">参考解法：{{ item.bestExpression }} = 24</div>
        </div>
      </div>
      <div class="review-actions">
        <button class="btn-soft" style="border-color: var(--accent-cyan)" @click="practiceReview(item)">
          <ControlIconSvg name="rocket" :size="15" />
          重新挑战
        </button>
        <button class="btn-soft danger" @click="math24.removeReviewPuzzle(item.key)">
          <ControlIconSvg name="trash" :size="15" />
          移除
        </button>
      </div>
    </div>
  </div>

  <!-- 3. 历史战绩 -->
  <div v-if="props.section === 'records'" class="glass-panel overview-panel">
    <h3 class="section-title">
      <ControlIconSvg name="clipboard" :size="18" />
      历史训练与比赛记录（最近 30 场）
    </h3>
    <div v-if="math24.history.length === 0" style="text-align: center; color: var(--text-muted); padding: var(--ss-space-6)">
      还没有完成过训练或比赛哦，快去星际大厅发射出发吧！
    </div>
    <div v-for="h in math24.history.slice(0, 30)" :key="h.sessionId" class="list-row">
      <div class="history-main">
        <span class="planet-tier-pill" :style="{ background: difficultyMap[h.difficulty].badgeGradient }">
          {{ h.mode === 'competition' ? '赛' : '练' }} ·
          {{ difficultyMap[h.difficulty].label }}
        </span>
        <strong>评级 {{ h.rank }}</strong>
        <span class="stars-row" :aria-label="`获得${h.starsEarned}星`">
          <ControlIconSvg v-for="n in h.starsEarned" :key="`${h.sessionId}-${n}`" name="star" :size="13" />
        </span>
        <span class="history-solved">答对 {{ h.solvedCount }}/{{ h.totalQuestions }}</span>
      </div>
      <div class="history-meta">
        <strong style="color: var(--accent-gold-bright)">{{ h.score }} 分</strong>
        <span style="color: var(--text-muted)">
          <ControlIconSvg name="timer" :size="13" />
          {{ formatClock(h.totalElapsedMs) }}
        </span>
        <span style="color: var(--text-muted)">{{ formatDate(h.completedAt) }}</span>
      </div>
    </div>
  </div>

  <SemesterPlanPanel v-else-if="activeTab === 'plan'" />
  <ParentReportPanel v-else-if="activeTab === 'report'" />

  <div v-if="props.section === 'records'" class="glass-panel">
    <h3 class="badges-title">
      <ControlIconSvg name="medal" :size="18" />
      宇宙勋章墙（已解锁 {{ math24.achievements.length }}/{{ achievementDefs.length }}）
    </h3>
    <div class="badges-grid">
      <div
        v-for="(def, idx) in achievementDefs"
        :key="def.id"
        class="badge-card"
        :class="unlockedSet.has(def.id) ? 'unlocked' : 'locked'"
      >
        <div
          class="badge-icon"
          :style="unlockedSet.has(def.id) ? { animationDelay: `${(idx % 4) * 0.45}s` } : undefined"
        >
          <ControlIconSvg :name="achievementIcons[def.icon] ?? 'medal'" :size="24" />
        </div>
        <div class="badge-name">{{ def.title }}</div>
        <div class="badge-desc">{{ def.description }}</div>
        <div
          class="badge-state"
          :style="{ color: unlockedSet.has(def.id) ? 'var(--accent-emerald)' : 'var(--text-muted)' }"
        >
          <ControlIconSvg :name="unlockedSet.has(def.id) ? 'sparkle' : 'lock'" :size="13" />
          {{ unlockedSet.has(def.id) ? '已点亮' : '未解锁' }}
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.review-panel {
  display: flex;
  flex-direction: column;
  gap: var(--ss-space-3);
}

.review-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--ss-space-3);
  flex-wrap: wrap;
}

.review-title {
  display: inline-flex;
  align-items: center;
  gap: var(--ss-space-2);
  font-size: var(--ss-font-size-lg);
  font-weight: 900;
}

.review-filter {
  display: inline-flex;
  align-items: center;
  gap: var(--ss-space-1);
  padding: var(--ss-space-1);
  border-radius: var(--ss-radius-pill);
  border: 1px solid var(--border-soft);
  background: var(--surface-sunken);
}

.review-filter-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--ss-space-1);
  min-height: 32px;
  padding: 0 var(--ss-space-3);
  border: 0;
  border-radius: var(--ss-radius-pill);
  background: transparent;
  color: var(--text-secondary);
  font-size: var(--ss-font-size-sm);
  font-weight: 800;
  white-space: nowrap;
  cursor: pointer;
  transition:
    background var(--transition-fast),
    color var(--transition-fast);
}

.review-filter-btn:hover {
  color: var(--text-primary);
}

.review-filter-btn.active {
  background: var(--surface-option-active);
  color: var(--accent-cyan-bright);
}

.review-helper {
  margin: 0;
  color: var(--text-muted);
  font-size: var(--ss-font-size-sm);
  line-height: var(--ss-leading-snug);
}

.review-empty {
  padding: var(--ss-space-8) var(--ss-space-4);
  border-radius: var(--ss-radius-lg);
  border: 1px dashed var(--border-soft);
  background: var(--surface-inverse);
  color: var(--text-muted);
  text-align: center;
  font-size: var(--ss-font-size-base);
}

.review-item-main {
  display: flex;
  align-items: center;
  gap: var(--ss-space-2);
  flex: 1 1 340px;
  min-width: 0;
  flex-wrap: wrap;
}

.review-meta {
  min-width: 180px;
  flex: 1 1 180px;
}

.review-status {
  display: flex;
  align-items: center;
  gap: var(--ss-space-2);
  flex-wrap: wrap;
  font-size: var(--ss-font-size-sm);
  font-weight: 800;
}

.review-tag {
  display: inline-flex;
  align-items: center;
  gap: var(--ss-space-1);
  min-height: 24px;
  padding: var(--ss-space-1) var(--ss-space-2);
  border-radius: var(--ss-radius-pill);
  background: var(--surface-inverse);
  color: var(--text-secondary);
  font-size: var(--ss-font-size-xs);
  font-weight: 800;
  white-space: nowrap;
}

.review-tag.is-favorite {
  background: var(--accent-gold-soft);
  color: var(--accent-gold);
}

.review-tag.is-wrong {
  background: var(--accent-danger-soft);
  color: var(--accent-danger);
}

.review-tag.is-mastered {
  background: var(--accent-emerald-soft);
  color: var(--accent-emerald);
}

.review-tag.is-pending {
  background: var(--accent-orange-soft);
  color: var(--accent-orange);
}

.review-tag.is-fraction {
  background: var(--accent-purple-soft);
  color: var(--accent-purple-bright);
}

.review-tag.is-due {
  background: var(--accent-danger-soft);
  color: var(--accent-danger);
}

.review-tag.is-scheduled {
  background: var(--accent-cyan-soft);
  color: var(--accent-cyan);
}

/** 今日复习入口条：到期未复习时出现在收藏与错题 tab 顶部。 */
.review-due-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--ss-space-3);
  flex-wrap: wrap;
  padding: var(--ss-space-2) var(--ss-space-3);
  margin-top: var(--ss-space-2);
  border-radius: var(--ss-radius-lg);
  background: var(--accent-danger-soft);
  color: var(--text-primary);
  font-weight: var(--ss-weight-bold);
}

.review-solution {
  margin-top: var(--ss-space-1);
  color: var(--text-muted);
  font-size: var(--ss-font-size-sm);
}

.review-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: var(--ss-space-2);
  flex-shrink: 0;
}

@media (max-width: 640px) {
  .review-header {
    align-items: flex-start;
    flex-direction: column;
  }

  .review-filter {
    width: 100%;
    justify-content: space-between;
  }

  .review-filter-btn {
    flex: 1;
    min-width: 0;
    min-height: 44px;
    padding: 0 var(--ss-space-2);
  }

  .review-item-main {
    align-items: flex-start;
  }

  .review-meta {
    width: 100%;
    flex-basis: 100%;
  }

  .review-actions {
    width: 100%;
    justify-content: stretch;
  }

  .review-actions > button {
    flex: 1;
    min-width: 0;
  }
}

/* ---- 档案页外壳与各 tab（移动端密度优化，桌面保持原样） ---- */
.archive-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--ss-space-3);
  flex-wrap: wrap;
}

.archive-title {
  display: flex;
  align-items: center;
  gap: var(--ss-space-2);
  margin: 0;
  font-size: var(--ss-font-size-xl);
  font-weight: 900;
}

.archive-subtitle {
  margin: var(--ss-space-hairline) 0 0;
  font-size: var(--ss-font-size-sm);
  color: var(--text-muted);
}

.tab-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  padding: 0 var(--ss-space-1);
  border-radius: var(--ss-radius-pill);
  background: var(--surface-inverse);
  color: var(--text-secondary);
  font-size: var(--ss-font-size-xs);
  font-weight: 800;
  line-height: var(--ss-leading-snug);
}

.overview-empty { display: grid; gap: var(--ss-space-3); justify-items: start; color: var(--text-secondary); font-size: var(--ss-font-size-base); }
.overview-empty p { margin: 0; }
.overview-panel {
  display: flex;
  flex-direction: column;
  gap: var(--ss-space-2);
}

.section-head-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--ss-space-2);
  flex-wrap: wrap;
}

.challenge-btn {
  padding: var(--ss-space-1) var(--ss-space-3);
  font-size: var(--ss-font-size-sm);
}

.diff-grade-hint {
  margin-top: var(--ss-space-1);
  font-size: var(--ss-font-size-sm);
  color: var(--text-muted);
}

.diff-metrics {
  display: flex;
  gap: var(--ss-space-4);
  flex-wrap: wrap;
  font-size: var(--ss-font-size-base);
}

.quiz-metrics {
  display: flex;
  gap: var(--ss-space-4);
  font-size: var(--ss-font-size-base);
}

.history-main {
  display: flex;
  align-items: center;
  gap: var(--ss-space-2);
  flex-wrap: wrap;
}

.history-solved {
  font-size: var(--ss-font-size-base);
  color: var(--text-secondary);
}

.history-meta {
  display: flex;
  align-items: center;
  gap: var(--ss-space-3);
  margin-left: auto;
  font-size: var(--ss-font-size-base);
}

.badges-title {
  margin: 0 0 var(--ss-space-3);
  font-size: var(--ss-font-size-lg);
  font-weight: 900;
}

.badge-name {
  font-size: var(--ss-font-size-md);
  font-weight: 900;
}

.badge-desc {
  font-size: var(--ss-font-size-sm);
  color: var(--text-secondary);
  line-height: var(--ss-leading-snug);
}

.badge-state {
  display: inline-flex;
  align-items: center;
  gap: var(--ss-space-1);
  font-size: var(--ss-font-size-xs);
  font-weight: 800;
}

@media (max-width: 640px) {
  /* 头部紧凑化：副标题隐藏、标题降一档、padding 收紧 */
  .archive-head {
    padding: var(--ss-space-3) var(--ss-space-3);
    gap: var(--ss-space-2);
  }

  .archive-title {
    font-size: var(--ss-font-size-lg);
  }

  .archive-subtitle {
    display: none;
  }

  /* tab 栏单行 5 等分，计数改右上角小徽标不撑宽 */
  .archive-tab-bar {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: var(--ss-space-2);
    width: 100%;
  }

  .archive-tab-bar .nav-pill {
    justify-content: center;
    min-height: 44px;
    padding: var(--ss-space-2) var(--ss-space-hairline);
    font-size: var(--ss-font-size-xs);
    gap: var(--ss-space-hairline);
  }

  .archive-tab-bar .nav-pill :deep(svg) {
    display: none;
  }

  .tab-count {
    position: absolute;
    top: 2px;
    right: 2px;
    min-width: 14px;
    padding: 0 var(--ss-space-1);
    line-height: var(--ss-leading-snug);
  }

  /* 总览：统计卡与行密度收紧 */
  .stats-cards-grid {
    gap: var(--ss-space-2);
  }

  .stat-box {
    padding: var(--ss-space-2) var(--ss-space-2);
  }

  .stat-box-val {
    font-size: var(--ss-font-size-3xl);
  }

  .overview-panel {
    gap: var(--ss-space-2);
  }

  .list-row {
    padding: var(--ss-space-2) var(--ss-space-3);
  }

  .diff-metrics {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--ss-space-1) var(--ss-space-3);
    width: 100%;
    font-size: var(--ss-font-size-sm);
  }

  .quiz-metrics {
    flex-wrap: wrap;
    gap: var(--ss-space-1) var(--ss-space-3);
    font-size: var(--ss-font-size-sm);
  }

  .btn-soft {
    min-height: 44px;
  }

  .challenge-btn {
    padding: var(--ss-space-2) var(--ss-space-3);
  }

  /* 战绩行：分数/用时/日期右对齐成列 */
  .history-meta {
    width: 100%;
    justify-content: flex-end;
    font-size: var(--ss-font-size-sm);
  }

  /* 勋章卡收紧 */
  .badges-grid {
    gap: var(--ss-space-2);
  }

  .badge-card {
    padding: var(--ss-space-2) var(--ss-space-2);
    gap: var(--ss-space-1);
  }
}
</style>
