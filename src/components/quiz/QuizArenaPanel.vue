<script setup lang="ts" generic="TQuestion extends BaseQuizQuestion">
import { computed } from 'vue';
import MascotBar from '@/components/common/MascotBar.vue';
import {
  gradeQuiz,
  type BaseQuizQuestion,
  type QuizMode,
  type QuizStatsRecord,
  type QuizTier,
  type QuizTierConfig,
} from '@/core/quiz/quizEngine';
import { formatClock } from '@/utils/format';

export interface QuizArenaCopy {
  mascotIntro: string;
  totalLabel: string;
  totalColor: string;
  trainingTitle: string;
  trainingDesc: string;
  compTitle: string;
  compDesc: string;
  tierStepTitle: string;
  startCompText: (tierLabel: string) => string;
  startTrainText: (tierLabel: string) => string;
  startTrainBtnClass?: string;
  defaultKindLabel: string;
  hintBannerTitle: string;
  inspectAnswerLabel: string;
  inspectSummaryLabel: string;
  summaryCompBadge: string;
  summaryTrainBadge: string;
  summarySubtitle: string;
  summaryReviewTitle: string;
  backExploreLabel: string;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

const props = defineProps<{
  totalBankCount: number;
  tiers: readonly QuizTierConfig[];
  tierMap: Record<QuizTier, QuizTierConfig>;
  selectedMode: QuizMode;
  selectedTier: QuizTier;
  stats: QuizStatsRecord<string, TQuestion>;
  kindLabels: Record<string, string>;
  copy: QuizArenaCopy;
  resolveInspectTarget: (q: TQuestion) => string | undefined;
}>();

const emit = defineEmits<{
  (e: 'select-mode', mode: QuizMode): void;
  (e: 'select-tier', tier: QuizTier): void;
  (e: 'start'): void;
  (e: 'start-review'): void;
  (e: 'hint'): void;
  (e: 'answer', idx: number): void;
  (e: 'next'): void;
  (e: 'exit'): void;
  (e: 'back-lobby'): void;
  (e: 'back-explore'): void;
  (e: 'inspect', payload: { questionId: string; targetId: string }): void;
}>();

const session = computed(() => props.stats.activeSession);
const currentTierCfg = computed(() => props.tierMap[props.selectedTier]);
const accuracy = computed(() =>
  props.stats.totalAnswered > 0
    ? Math.round((props.stats.totalCorrect / props.stats.totalAnswered) * 100)
    : 0,
);
const wrongCount = computed(() => props.stats.wrongQuestionIds.length);

// 答题中状态计算
const activeQ = computed(() =>
  session.value ? session.value.questions[session.value.currentIndex] ?? null : null,
);
const activeTierCfg = computed(() =>
  session.value ? props.tierMap[session.value.tier] : currentTierCfg.value,
);
const answered = computed(() => session.value?.selectedOption !== null);
const isCorrect = computed(
  () => Boolean(answered.value && activeQ.value && session.value?.selectedOption === activeQ.value.correctIndex),
);
const isLastQuestion = computed(() =>
  session.value ? session.value.currentIndex >= session.value.questions.length - 1 : false,
);
const progressPct = computed(() => {
  if (!session.value) return 0;
  return Math.round(
    ((session.value.currentIndex + (answered.value ? 1 : 0)) /
      Math.max(1, session.value.questions.length)) *
      100,
  );
});
const clockMs = computed(() => {
  if (!session.value) return 0;
  return session.value.timeLimitMs !== null
    ? Math.max(0, session.value.timeLimitMs - session.value.totalElapsedMs)
    : session.value.totalElapsedMs;
});
const isUrgent = computed(
  () => Boolean(session.value && session.value.timeLimitMs !== null && clockMs.value <= 15_000),
);
const lastResult = computed(() => {
  if (!session.value || session.value.results.length === 0) return null;
  return session.value.results[session.value.results.length - 1] ?? null;
});
const inspectTarget = computed(() =>
  activeQ.value ? props.resolveInspectTarget(activeQ.value) : undefined,
);

// 结算状态计算
const summaryStats = computed(() => {
  if (!session.value) return { correctCount: 0, total: 0, acc: 0, stars: 0, rank: 'C' as const };
  const correctCount = session.value.results.filter((r) => r.isCorrect).length;
  const total = session.value.questions.length;
  const acc = Math.round((correctCount / Math.max(1, total)) * 100);
  const { stars, rank } = gradeQuiz(session.value.results, total);
  return { correctCount, total, acc, stars, rank };
});

function optionClass(idx: number): string[] {
  const classes = ['wq-option-btn'];
  if (!answered.value || !activeQ.value || !session.value) return classes;
  if (idx === activeQ.value.correctIndex) classes.push('correct');
  else if (idx === session.value.selectedOption) classes.push('wrong');
  else classes.push('muted');
  return classes;
}
</script>

<template>
  <!-- 1. 答题进行中 -->
  <div v-if="session && session.status === 'playing' && activeQ" class="game-layout">
    <div class="game-hud">
      <div class="hud-left">
        <button class="btn-soft hud-back-btn" @click="emit('exit')">← 退出</button>
        <span class="world-badge" :style="{ background: activeTierCfg.color }">
          {{
            session.isReviewRound
              ? '📘 错题专攻'
              : `${session.mode === 'competition' ? '🏆 赛' : '🎯 练'} · ${activeTierCfg.label}`
          }}
        </span>
      </div>

      <div class="hud-center">
        <div style="display: flex; justify-content: space-between; font-size: 0.84rem; font-weight: 800">
          <span>第 {{ session.currentIndex + 1 }} / {{ session.questions.length }} 题</span>
          <span style="color: var(--accent-gold)">得分：{{ session.score }}</span>
        </div>
        <div class="hud-progress-track">
          <div class="hud-progress-fill" :style="{ width: `${progressPct}%` }"></div>
        </div>
      </div>

      <div class="hud-right">
        <span v-if="session.combo >= 2" class="combo-pill">🔥 {{ session.combo }}</span>
        <div class="timer-pill" :class="{ urgent: isUrgent }">
          <span>{{ session.timeLimitMs !== null ? '⏳' : '⏱️' }}</span>
          <span>{{ formatClock(clockMs) }}</span>
        </div>
      </div>
    </div>

    <section class="glass-panel wq-question-panel">
      <div
        style="
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          flex-wrap: wrap;
        "
      >
        <span class="step-chip">{{ kindLabels[activeQ.kind] ?? copy.defaultKindLabel }}</span>
        <button
          v-if="!answered"
          class="btn-soft"
          style="padding: 5px 12px; font-size: 0.8rem"
          @click="emit('hint')"
        >
          💡 看提示
        </button>
        <button
          v-else-if="inspectTarget"
          class="btn-soft"
          style="padding: 5px 12px; font-size: 0.8rem; border-color: var(--accent-cyan)"
          @click="emit('inspect', { questionId: activeQ.id, targetId: inspectTarget })"
        >
          {{ copy.inspectAnswerLabel }}
        </button>
      </div>

      <div v-if="activeQ.image" class="wq-photo-box">
        <img :src="activeQ.image" alt="赛题实景图片" class="wq-photo-img" />
      </div>

      <h3 class="wq-prompt">{{ activeQ.prompt }}</h3>

      <div v-if="session.showHint && !answered" class="hint-banner">
        <div class="hint-banner-title">{{ copy.hintBannerTitle }}</div>
        <div class="hint-banner-msg">{{ activeQ.hint }}</div>
      </div>

      <div class="wq-options-grid">
        <button
          v-for="(opt, idx) in activeQ.options"
          :key="idx"
          :class="optionClass(idx)"
          :disabled="answered"
          @click="emit('answer', idx)"
        >
          <span class="wq-opt-letter">{{ OPTION_LETTERS[idx] }}</span>
          <span class="wq-opt-text">{{ opt }}</span>
        </button>
      </div>

      <div v-if="answered" class="result-action-bar" :class="{ skipped: !isCorrect }">
        <div
          style="
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 12px;
            flex-wrap: wrap;
          "
        >
          <div style="flex: 1; min-width: 200px">
            <div
              style="font-size: 1.05rem; font-weight: 900"
              :style="{ color: isCorrect ? '#6ee7b7' : '#fdba74' }"
            >
              {{
                isCorrect
                  ? `🎉 回答正确！+${lastResult?.pointsEarned ?? 0} 分`
                  : `💡 再记一下！正确答案是 ${OPTION_LETTERS[activeQ.correctIndex]}`
              }}
            </div>
            <div
              style="
                font-size: 0.88rem;
                color: var(--text-secondary);
                margin-top: 4px;
                line-height: 1.5;
              "
            >
              {{ activeQ.explanation }}
            </div>
          </div>
          <button class="btn-cosmic btn-emerald" @click="emit('next')">
            {{ isLastQuestion ? '🏆 查看赛绩' : '下一题 →' }}
          </button>
        </div>
      </div>
    </section>
  </div>

  <!-- 2. 本局结算复盘 -->
  <template v-else-if="session && session.status === 'summary'">
    <section
      class="glass-panel"
      style="text-align: center; display: flex; flex-direction: column; gap: 14px"
    >
      <div
        style="display: flex; align-items: center; justify-content: center; gap: 8px; flex-wrap: wrap"
      >
        <span class="world-badge" :style="{ background: activeTierCfg.color }">
          {{ session.mode === 'competition' ? copy.summaryCompBadge : copy.summaryTrainBadge }} ·
          {{ activeTierCfg.label }}
        </span>
      </div>

      <div
        style="
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 22px;
          flex-wrap: wrap;
        "
      >
        <div class="rank-medallion" :class="`rank-${summaryStats.rank}`">
          {{ summaryStats.rank }}
        </div>
        <div>
          <div style="font-size: 2rem; letter-spacing: 4px">
            {{ '⭐'.repeat(summaryStats.stars) + '☆'.repeat(3 - summaryStats.stars) }}
          </div>
          <div style="font-size: 0.86rem; color: var(--text-secondary); margin-top: 4px">
            {{ copy.summarySubtitle }}
          </div>
        </div>
      </div>

      <div class="stats-cards-grid">
        <div class="stat-box">
          <div class="stat-box-val" style="color: #fde047">{{ session.score }}</div>
          <div class="stat-box-label">本局得分</div>
        </div>
        <div class="stat-box">
          <div class="stat-box-val" style="color: #34d399">
            {{ summaryStats.correctCount }}/{{ summaryStats.total }}
          </div>
          <div class="stat-box-label">答对题数 ({{ summaryStats.acc }}%)</div>
        </div>
        <div class="stat-box">
          <div class="stat-box-val" style="color: #38bdf8">
            {{ formatClock(session.totalElapsedMs) }}
          </div>
          <div class="stat-box-label">总用时</div>
        </div>
        <div class="stat-box">
          <div class="stat-box-val" style="color: #f472b6">{{ session.maxCombo }}</div>
          <div class="stat-box-label">最高连击</div>
        </div>
      </div>

      <div style="display: flex; gap: 10px; justify-content: center; flex-wrap: wrap">
        <button
          class="btn-cosmic"
          :class="copy.startTrainBtnClass"
          @click="emit('start')"
        >
          🔄 再来一局
        </button>
        <button
          v-if="wrongCount > 0"
          class="btn-soft"
          style="border-color: #fb7185; color: #fda4af"
          @click="emit('start-review')"
        >
          📘 专攻错题（{{ wrongCount }} 题）
        </button>
        <button class="btn-soft" @click="emit('back-lobby')">📋 返回赛题大厅</button>
        <button class="btn-soft" @click="emit('back-explore')">{{ copy.backExploreLabel }}</button>
      </div>
    </section>

    <section class="glass-panel" style="display: flex; flex-direction: column; gap: 10px">
      <h3 style="font-size: 1.05rem; font-weight: 900">{{ copy.summaryReviewTitle }}</h3>
      <div v-for="(q, idx) in session.questions" :key="q.id" class="list-row">
        <div style="flex: 1; min-width: 200px">
          <div style="font-weight: 800; font-size: 0.9rem">
            <span
              style="margin-right: 6px"
              :style="{ color: session.results[idx]?.isCorrect ? '#34d399' : '#fb7185' }"
            >
              {{ session.results[idx]?.isCorrect ? '✓' : '✗' }}
            </span>
            #{{ idx + 1 }} {{ q.prompt }}
          </div>
          <div style="font-size: 0.8rem; color: var(--text-muted); margin-top: 3px">
            正确答案：<strong style="color: var(--text-primary)">{{
              q.options[q.correctIndex]
            }}</strong>
            — {{ q.explanation }}
          </div>
        </div>
        <button
          v-if="resolveInspectTarget(q)"
          class="btn-soft"
          style="padding: 6px 10px; font-size: 0.76rem"
          @click="
            emit('inspect', {
              questionId: q.id,
              targetId: resolveInspectTarget(q)!,
            })
          "
        >
          {{ copy.inspectSummaryLabel }}
        </button>
      </div>
    </section>
  </template>

  <!-- 3. 赛题大厅 -->
  <template v-else>
    <MascotBar mood="happy" :text="copy.mascotIntro" :tag="`已答对 ${stats.totalCorrect} 题`" />

    <section class="glass-panel" style="display: flex; flex-direction: column; gap: 14px">
      <div class="stats-cards-grid">
        <div class="stat-box">
          <div class="stat-box-val" :style="{ color: copy.totalColor }">{{ totalBankCount }}</div>
          <div class="stat-box-label">{{ copy.totalLabel }}</div>
        </div>
        <div class="stat-box">
          <div class="stat-box-val" style="color: #34d399">{{ stats.totalCorrect }}</div>
          <div class="stat-box-label">累计答对题数</div>
        </div>
        <div class="stat-box">
          <div class="stat-box-val" style="color: #fde047">{{ accuracy }}%</div>
          <div class="stat-box-label">历史正确率</div>
        </div>
        <div class="stat-box">
          <div class="stat-box-val" style="color: #fb7185">{{ wrongCount }}</div>
          <div class="stat-box-label">待巩固错题</div>
        </div>
      </div>

      <div>
        <h3 style="font-size: 1.05rem; font-weight: 900; margin-bottom: 10px">
          🎮 第一步：选择训练或比赛模式
        </h3>
        <div class="mode-tabs">
          <button
            class="mode-card"
            :class="{ selected: selectedMode === 'training' }"
            @click="emit('select-mode', 'training')"
          >
            <div class="mode-card-title">
              <span>🎯</span><span>{{ copy.trainingTitle }}</span>
            </div>
            <div class="mode-card-desc">{{ copy.trainingDesc }}</div>
          </button>
          <button
            class="mode-card comp"
            :class="{ selected: selectedMode === 'competition' }"
            @click="emit('select-mode', 'competition')"
          >
            <div class="mode-card-title">
              <span>🏆</span><span>{{ copy.compTitle }}</span>
            </div>
            <div class="mode-card-desc">{{ copy.compDesc }}</div>
          </button>
        </div>
      </div>

      <div>
        <h3 style="font-size: 1.05rem; font-weight: 900; margin-bottom: 10px">
          {{ copy.tierStepTitle }}
        </h3>
        <div class="wq-tiers-grid">
          <button
            v-for="t in tiers"
            :key="t.id"
            class="wq-tier-card"
            :class="{ selected: t.id === selectedTier }"
            :style="{ '--wq-accent': t.color }"
            @click="emit('select-tier', t.id)"
          >
            <div
              style="display: flex; align-items: center; justify-content: space-between; width: 100%"
            >
              <span class="world-badge" :style="{ background: t.color }">{{ t.badge }}</span>
              <span v-if="stats.bestRanks[t.id]" style="font-weight: 900; color: #fde047">
                最佳 {{ stats.bestRanks[t.id] }} 级
              </span>
            </div>
            <div style="font-size: 1.1rem; font-weight: 900; margin-top: 4px">{{ t.label }}</div>
            <div style="font-size: 0.8rem; color: var(--text-secondary); line-height: 1.45">
              {{ t.subtitle }}
            </div>
            <div style="font-size: 0.78rem; color: var(--text-muted); margin-top: auto; padding-top: 6px">
              {{
                selectedMode === 'competition'
                  ? `🏁 ${t.competitionCount} 题 · 限时 ${t.competitionTimeSec} 秒`
                  : `🎯 ${t.trainingCount} 题 · 无限时精练`
              }}
              {{ (stats.bestScores[t.id] ?? 0) > 0 ? ` ｜ 最高 ${stats.bestScores[t.id]} 分` : '' }}
            </div>
          </button>
        </div>
      </div>

      <div
        style="display: flex; gap: 12px; flex-wrap: wrap; justify-content: center; padding-top: 4px"
      >
        <button
          class="btn-cosmic"
          :class="selectedMode === 'competition' ? 'btn-gold' : copy.startTrainBtnClass"
          @click="emit('start')"
        >
          🚀
          {{
            selectedMode === 'competition'
              ? copy.startCompText(currentTierCfg.label)
              : copy.startTrainText(currentTierCfg.label)
          }}
        </button>
        <button
          v-if="wrongCount > 0"
          class="btn-soft"
          style="border-color: #fb7185; color: #fda4af"
          @click="emit('start-review')"
        >
          📘 专攻错题巩固（{{ wrongCount }} 题）
        </button>
      </div>
    </section>
  </template>
</template>
