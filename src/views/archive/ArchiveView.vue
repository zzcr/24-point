<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';
import PlanetSvg from '@/components/common/PlanetSvg.vue';
import { COSMOS_QUIZ_TIERS } from '@/core/cosmos/cosmosQuizBank';
import { ACHIEVEMENT_DEFS } from '@/core/game/achievements';
import type { ReviewPuzzleRecord } from '@/core/game/types';
import { DIFFICULTY_LIST, DIFFICULTY_MAP, type DifficultyId } from '@/core/math/difficulty';
import { EARTH_QUIZ_TIERS } from '@/core/science/earthQuizBank';
import { WORLD_QUIZ_TIERS } from '@/core/world/worldQuizBank';
import { useCosmosStore } from '@/stores/useCosmosStore';
import { useMath24Store } from '@/stores/useMath24Store';
import { useScienceStore } from '@/stores/useScienceStore';
import { useWorldStore } from '@/stores/useWorldStore';
import { formatClock } from '@/utils/format';

type ArchiveTab = 'overview' | 'review' | 'history' | 'badges';

const router = useRouter();
const math24 = useMath24Store();
const science = useScienceStore();
const world = useWorldStore();
const cosmos = useCosmosStore();

const activeTab = ref<ArchiveTab>('overview');
const unlockedSet = computed(() => new Set(math24.achievements.map((a) => a.id)));

const achievementIcons: Record<string, 'rocket' | 'sparkle' | 'bolt' | 'medal' | 'infinity' | 'trophy' | 'globe' | 'star'> = {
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
</script>

<template>
  <div
    class="glass-panel"
    style="
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    "
  >
    <div>
      <h2 style="font-size: 1.2rem; font-weight: 900">
        <ControlIconSvg name="book" :size="18" />
        {{ math24.profile.nickname }} 的星芽探知成长档案
      </h2>
      <p style="font-size: 0.82rem; color: var(--text-muted); margin-top: 2px">
        汇总 24 点速算与地球/地理/宇宙赛题的全部战绩、错题与勋章，自动保存在这台设备上
      </p>
    </div>
    <div class="tab-bar" role="tablist">
      <button
        class="nav-pill"
        :class="{ active: activeTab === 'overview' }"
        @click="activeTab = 'overview'"
      >
        <ControlIconSvg name="globe" :size="14" />
        星系进度
      </button>
      <button
        class="nav-pill"
        :class="{ active: activeTab === 'review' }"
        @click="activeTab = 'review'"
      >
        <ControlIconSvg name="book" :size="14" />
        错题本 ({{ math24.reviewBank.length }})
      </button>
      <button
        class="nav-pill"
        :class="{ active: activeTab === 'history' }"
        @click="activeTab = 'history'"
      >
        <ControlIconSvg name="clipboard" :size="14" />
        战绩 ({{ math24.history.length }})
      </button>
      <button
        class="nav-pill"
        :class="{ active: activeTab === 'badges' }"
        @click="activeTab = 'badges'"
      >
        <ControlIconSvg name="medal" :size="14" />
        勋章 ({{ math24.achievements.length }})
      </button>
    </div>
  </div>

  <!-- 1. 星系进度总览 -->
  <template v-if="activeTab === 'overview'">
    <div class="stats-cards-grid">
      <div class="stat-box">
        <div class="stat-box-val" style="color: #38bdf8">{{ math24.profile.totalSolved }}</div>
        <div class="stat-box-label">累计破题总数</div>
      </div>
      <div class="stat-box">
        <div class="stat-box-val" style="color: #fde047">
          <ControlIconSvg name="star" :size="16" />
          {{ math24.profile.totalStars }}
        </div>
        <div class="stat-box-label">累计获得星星</div>
      </div>
      <div class="stat-box">
        <div class="stat-box-val" style="color: #f472b6">{{ math24.profile.bestCombo }}</div>
        <div class="stat-box-label">历史最高连击</div>
      </div>
      <div class="stat-box">
        <div class="stat-box-val" style="color: #a78bfa">
          {{ math24.profile.fractionSolvedCount }}
        </div>
        <div class="stat-box-label">攻克分数神题</div>
      </div>
    </div>

    <div class="glass-panel" style="display: flex; flex-direction: column; gap: 10px">
      <h3 class="section-title">
        <ControlIconSvg name="target" :size="18" />
        速算 24 点 · 五大难度星球探索进度
      </h3>
      <div v-for="cfg in DIFFICULTY_LIST" :key="cfg.id" class="list-row">
        <div style="display: flex; align-items: center; gap: 12px">
          <div style="width: 46px; height: 46px; display: flex; align-items: center">
            <PlanetSvg :difficulty="cfg.id" />
          </div>
          <div>
            <div style="display: flex; align-items: center; gap: 8px">
              <span class="planet-tier-pill" :style="{ background: cfg.badgeGradient }">{{
                cfg.label
              }}</span>
              <strong>{{ cfg.planetName }}</strong>
            </div>
            <div style="font-size: 0.8rem; color: var(--text-muted); margin-top: 3px">
              {{ cfg.gradeHint }}
            </div>
          </div>
        </div>
        <div style="display: flex; gap: 16px; font-size: 0.86rem; flex-wrap: wrap">
          <span>
            已破题：<strong style="color: #34d399">{{
              getDiffStat(cfg.id)?.uniqueSolved ?? 0
            }}</strong>
          </span>
          <span>
            完成场次：<strong>{{ getDiffStat(cfg.id)?.completedSessions ?? 0 }}</strong>
          </span>
          <span>
            赛场最高：<strong style="color: #fde047">{{
              getDiffStat(cfg.id)?.bestCompetitionScore ?? 0
            }}</strong>
          </span>
          <span>
            最佳赛评：<strong style="color: #38bdf8">{{
              getDiffStat(cfg.id)?.bestCompetitionRank ?? '—'
            }}</strong>
          </span>
        </div>
      </div>
    </div>

    <div class="glass-panel" style="display: flex; flex-direction: column; gap: 10px">
      <div
        style="
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          flex-wrap: wrap;
        "
      >
        <h3 class="section-title">
          <ControlIconSvg name="globe" :size="18" />
          地球课堂 · 天文赛题成长记录
        </h3>
        <button
          class="btn-soft"
          style="padding: 5px 12px; font-size: 0.8rem"
          @click="goScienceArena"
        >
          <ControlIconSvg name="trophy" :size="15" />
          去挑战天文赛题
        </button>
      </div>
      <div v-for="t in EARTH_QUIZ_TIERS" :key="t.id" class="list-row">
        <div style="display: flex; align-items: center; gap: 8px">
          <span class="world-badge" :style="{ background: t.color }">{{ t.badge }}</span>
          <strong>{{ t.label }}</strong>
        </div>
        <div style="display: flex; gap: 16px; font-size: 0.85rem">
          <span>
            最高得分：<strong style="color: #fde047">{{
              science.quizStats.bestScores[t.id] ?? 0
            }}</strong>
          </span>
          <span>
            最佳评级：<strong style="color: #38bdf8">{{
              science.quizStats.bestRanks[t.id] ?? '—'
            }}</strong>
          </span>
        </div>
      </div>
    </div>

    <div class="glass-panel" style="display: flex; flex-direction: column; gap: 10px">
      <div
        style="
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          flex-wrap: wrap;
        "
      >
        <h3 class="section-title">
          <ControlIconSvg name="globe" :size="18" />
          宇宙科普 · 宇宙之最赛题成长记录
        </h3>
        <button
          class="btn-soft"
          style="padding: 5px 12px; font-size: 0.8rem"
          @click="goCosmosArena"
        >
          <ControlIconSvg name="trophy" :size="15" />
          去挑战宇宙之最
        </button>
      </div>
      <div v-for="t in COSMOS_QUIZ_TIERS" :key="t.id" class="list-row">
        <div style="display: flex; align-items: center; gap: 8px">
          <span class="world-badge" :style="{ background: t.color }">{{ t.badge }}</span>
          <strong>{{ t.label }}</strong>
        </div>
        <div style="display: flex; gap: 16px; font-size: 0.85rem">
          <span>
            最高得分：<strong style="color: #fde047">{{
              cosmos.quizStats.bestScores[t.id] ?? 0
            }}</strong>
          </span>
          <span>
            最佳评级：<strong style="color: #38bdf8">{{
              cosmos.quizStats.bestRanks[t.id] ?? '—'
            }}</strong>
          </span>
        </div>
      </div>
    </div>

    <div class="glass-panel" style="display: flex; flex-direction: column; gap: 10px">
      <div
        style="
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          flex-wrap: wrap;
        "
      >
        <h3 class="section-title">
          <ControlIconSvg name="globe" :size="18" />
          世界之最 · 地理赛题成长记录
        </h3>
        <button
          class="btn-soft"
          style="padding: 5px 12px; font-size: 0.8rem"
          @click="goWorldArena"
        >
          <ControlIconSvg name="trophy" :size="15" />
          去挑战地理赛题
        </button>
      </div>
      <div v-for="t in WORLD_QUIZ_TIERS" :key="t.id" class="list-row">
        <div style="display: flex; align-items: center; gap: 8px">
          <span class="world-badge" :style="{ background: t.color }">{{ t.badge }}</span>
          <strong>{{ t.label }}</strong>
        </div>
        <div style="display: flex; gap: 16px; font-size: 0.85rem">
          <span>
            最高得分：<strong style="color: #fde047">{{
              world.quizStats.bestScores[t.id] ?? 0
            }}</strong>
          </span>
          <span>
            最佳评级：<strong style="color: #38bdf8">{{
              world.quizStats.bestRanks[t.id] ?? '—'
            }}</strong>
          </span>
        </div>
      </div>
    </div>
  </template>

  <!-- 2. 错题与收藏本 -->
  <div
    v-else-if="activeTab === 'review'"
    class="glass-panel"
    style="display: flex; flex-direction: column; gap: 10px"
  >
    <h3 style="font-size: 1.05rem; font-weight: 900">
      <ControlIconSvg name="book" :size="18" />
      星际错题与收藏本（共 {{ math24.reviewBank.length }} 题）
    </h3>
    <div
      v-if="math24.reviewBank.length === 0"
      class="glass-panel"
      style="text-align: center; color: var(--text-muted); padding: 32px"
    >
      错题收藏本还是空的哦！遇到有趣的难题可以点击「收藏」，或者跳过的题会自动收录到这里。
    </div>
    <div v-for="item in math24.reviewBank" :key="item.key" class="list-row">
      <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap">
        <span
          class="planet-tier-pill"
          :style="{ background: DIFFICULTY_MAP[item.difficulty].badgeGradient }"
        >
          {{ DIFFICULTY_MAP[item.difficulty].label }}
        </span>
        <div class="mini-cards-row">
          <span v-for="(n, idx) in item.numbers" :key="idx" class="mini-num-pill">{{ n }}</span>
        </div>
        <div>
          <div style="font-size: 0.86rem; font-weight: 800">
            <span v-if="item.mastered" style="color: #34d399">
              <ControlIconSvg name="check" :size="13" />
              已攻克
            </span>
            <span v-else style="color: #fbbf24">待攻克</span>
            {{ item.requiresFraction ? ' · 分数题' : '' }}
          </div>
          <div style="font-size: 0.8rem; color: var(--text-muted)">
            参考解法：{{ item.bestExpression }} = 24
          </div>
        </div>
      </div>
      <div style="display: flex; gap: 8px">
        <button
          class="btn-soft"
          style="border-color: var(--accent-cyan)"
          @click="practiceReview(item)"
        >
          <ControlIconSvg name="rocket" :size="15" />
          重新挑战
        </button>
        <button class="btn-soft danger" @click="math24.removeReviewPuzzle(item.key)">移除</button>
      </div>
    </div>
  </div>

  <!-- 3. 历史战绩 -->
  <div
    v-else-if="activeTab === 'history'"
    class="glass-panel"
    style="display: flex; flex-direction: column; gap: 10px"
  >
    <h3 class="section-title">
      <ControlIconSvg name="clipboard" :size="18" />
      历史训练与比赛记录（最近 30 场）
    </h3>
    <div
      v-if="math24.history.length === 0"
      style="text-align: center; color: var(--text-muted); padding: 28px"
    >
      还没有完成过训练或比赛哦，快去星际大厅发射出发吧！
    </div>
    <div v-for="h in math24.history.slice(0, 30)" :key="h.sessionId" class="list-row">
      <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap">
        <span
          class="planet-tier-pill"
          :style="{ background: DIFFICULTY_MAP[h.difficulty].badgeGradient }"
        >
          {{ h.mode === 'competition' ? '赛' : '练' }} ·
          {{ DIFFICULTY_MAP[h.difficulty].label }}
        </span>
        <strong>评级 {{ h.rank }}</strong>
        <span class="stars-row" :aria-label="`获得${h.starsEarned}星`">
          <ControlIconSvg
            v-for="n in h.starsEarned"
            :key="`${h.sessionId}-${n}`"
            name="star"
            :size="13"
          />
        </span>
        <span style="font-size: 0.86rem; color: var(--text-secondary)">
          答对 {{ h.solvedCount }}/{{ h.totalQuestions }}
        </span>
      </div>
      <div style="display: flex; align-items: center; gap: 14px; font-size: 0.84rem">
        <strong style="color: #fde047">{{ h.score }} 分</strong>
        <span style="color: var(--text-muted)">
          <ControlIconSvg name="timer" :size="13" />
          {{ formatClock(h.totalElapsedMs) }}
        </span>
        <span style="color: var(--text-muted)">{{ formatDate(h.completedAt) }}</span>
      </div>
    </div>
  </div>

  <!-- 4. 宇宙勋章墙 -->
  <div v-else class="glass-panel">
    <h3 style="font-size: 1.05rem; font-weight: 900; margin-bottom: 12px">
      <ControlIconSvg name="medal" :size="18" />
      宇宙勋章墙（已解锁 {{ math24.achievements.length }}/{{ ACHIEVEMENT_DEFS.length }}）
    </h3>
    <div class="badges-grid">
      <div
        v-for="def in ACHIEVEMENT_DEFS"
        :key="def.id"
        class="badge-card"
        :class="unlockedSet.has(def.id) ? 'unlocked' : 'locked'"
      >
        <div class="badge-icon">
          <ControlIconSvg :name="achievementIcons[def.icon] ?? 'medal'" :size="24" />
        </div>
        <div style="font-weight: 900; font-size: 0.95rem">{{ def.title }}</div>
        <div style="font-size: 0.78rem; color: var(--text-secondary); line-height: 1.4">
          {{ def.description }}
        </div>
        <div
          style="font-size: 0.74rem; font-weight: 800"
          :style="{ color: unlockedSet.has(def.id) ? '#34d399' : 'var(--text-muted)' }"
        >
          <ControlIconSvg :name="unlockedSet.has(def.id) ? 'sparkle' : 'lock'" :size="13" />
          {{ unlockedSet.has(def.id) ? '已点亮' : '未解锁' }}
        </div>
      </div>
    </div>
  </div>
</template>
