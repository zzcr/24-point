<script setup lang="ts" generic="TQuestion extends BaseQuizQuestion">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';
import MascotBar from '@/components/common/MascotBar.vue';
import {
  gradeQuiz,
  type BaseQuizQuestion,
  type QuizMode,
  type QuizStatsRecord,
  type QuizTier,
  type QuizTierConfig,
} from '@/core/quiz/quizEngine';
import { soundEngine } from '@/infrastructure/audio/soundEngine';
import { useMath24Store } from '@/stores/useMath24Store';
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
const router = useRouter();

const props = withDefaults(
  defineProps<{
    viewMode?: 'lobby' | 'focus';
    totalBankCount: number;
    tiers: readonly QuizTierConfig[];
    tierMap: Record<QuizTier, QuizTierConfig>;
    selectedMode: QuizMode;
    selectedTier: QuizTier;
    stats: QuizStatsRecord<string, TQuestion>;
    kindLabels: Record<string, string>;
    copy: QuizArenaCopy;
    resolveInspectTarget: (q: TQuestion) => string | undefined;
  }>(),
  {
    viewMode: 'lobby',
  },
);

const emit = defineEmits<{
  (e: 'select-mode', mode: QuizMode): void;
  (e: 'select-tier', tier: QuizTier): void;
  (e: 'start'): void;
  (e: 'start-review'): void;
  (e: 'resume'): void;
  (e: 'hint'): void;
  (e: 'answer', idx: number): void;
  (e: 'next'): void;
  (e: 'pause'): void;
  (e: 'exit'): void;
  (e: 'back-lobby'): void;
  (e: 'back-explore'): void;
  (e: 'inspect', payload: { questionId: string; targetId: string }): void;
}>();

const math24 = useMath24Store();
const launchModalOpen = ref(false);

function openTierModal(tier: QuizTier): void {
  emit('select-tier', tier);
  launchModalOpen.value = true;
}

function closeTierModal(): void {
  if (!launchModalOpen.value) return;
  soundEngine.playUndo();
  launchModalOpen.value = false;
}

function handleModalStart(): void {
  launchModalOpen.value = false;
  emit('start');
}

function handleModalReview(): void {
  launchModalOpen.value = false;
  emit('start-review');
}

function goHome(): void {
  void router.push({ name: 'home' });
}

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
  () =>
    Boolean(
      answered.value && activeQ.value && session.value?.selectedOption === activeQ.value.correctIndex,
    ),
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

function toggleEyeCare(): void {
  const next = !math24.settings.eyeCareMode;
  void math24.updateSettings({ eyeCareMode: next });
  math24.showToast(
    next ? '已开启护眼模式（豆沙绿低蓝光）' : '已切换回深空宇宙模式',
    'success',
  );
}

function toggleSound(): void {
  void math24.updateSettings({ soundEnabled: !math24.settings.soundEnabled });
}

function handleKeyDown(e: KeyboardEvent): void {
  if (props.viewMode === 'lobby') {
    if (e.key === 'Escape' && launchModalOpen.value) {
      e.preventDefault();
      closeTierModal();
    }
    return;
  }
  if (math24.modal !== 'none') return;
  const tag = (e.target as HTMLElement | null)?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;

  const s = session.value;
  if (!s || s.status !== 'playing' || !activeQ.value) return;

  if (e.key === 'Escape') {
    e.preventDefault();
    emit('pause');
    return;
  }

  if (answered.value) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      emit('next');
    }
    return;
  }

  const keyUpper = e.key.toUpperCase();
  const letterIdx = OPTION_LETTERS.indexOf(keyUpper as (typeof OPTION_LETTERS)[number]);
  if (letterIdx >= 0 && letterIdx < activeQ.value.options.length) {
    e.preventDefault();
    emit('answer', letterIdx);
    return;
  }

  if (e.key >= '1' && e.key <= '4') {
    const numIdx = Number(e.key) - 1;
    if (numIdx < activeQ.value.options.length) {
      e.preventDefault();
      emit('answer', numIdx);
    }
    return;
  }

  if (keyUpper === 'H') {
    e.preventDefault();
    emit('hint');
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleKeyDown);
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeyDown);
});
</script>

<template>
  <!-- 1. 沉浸式独立答题页（Focus Mode） -->
  <div
    v-if="viewMode === 'focus' && session && session.status === 'playing' && activeQ"
    class="focus-arena-shell"
  >
    <!-- 顶部精简状态栏 -->
    <header class="focus-topbar">
      <div class="focus-topbar-left">
        <button
          class="focus-topbar-btn focus-util-btn focus-exit-btn"
          title="退出并返回大厅 (Esc)"
          aria-label="退出并返回大厅"
          @click="emit('pause')"
        >
          <ControlIconSvg name="arrow-left" :size="20" />
        </button>
        <span class="world-badge focus-tier-badge" :style="{ background: activeTierCfg.color }">
          {{
            session.isReviewRound
              ? '错题专攻'
              : `${session.mode === 'competition' ? '赛' : '练'} · ${activeTierCfg.label}`
          }}
        </span>
      </div>

      <div class="focus-topbar-center">
        <div class="focus-progress-meta">
          <span>第 {{ session.currentIndex + 1 }} / {{ session.questions.length }} 题</span>
          <span class="focus-score-text">得分 {{ session.score }}</span>
        </div>
        <div class="hud-progress-track focus-progress-track">
          <div class="hud-progress-fill" :style="{ width: `${progressPct}%` }"></div>
        </div>
      </div>

      <div class="focus-topbar-right">
        <span v-if="session.combo >= 2" class="combo-pill">
          <ControlIconSvg name="flame" :size="14" />
          {{ session.combo }}
        </span>
        <div class="timer-pill focus-timer-pill" :class="{ urgent: isUrgent }">
          <ControlIconSvg :name="session.timeLimitMs !== null ? 'hourglass' : 'timer'" :size="14" />
          <span>{{ formatClock(clockMs) }}</span>
        </div>
        <button
          class="focus-topbar-btn focus-util-btn"
          title="返回首页"
          aria-label="返回首页"
          @click="goHome"
        >
          <ControlIconSvg name="home" />
        </button>
        <button
          class="focus-topbar-btn focus-util-btn"
          :class="{ 'eye-care-on': math24.settings.eyeCareMode }"
          title="切换护眼模式"
          aria-label="切换护眼模式"
          @click="toggleEyeCare"
        >
          <ControlIconSvg name="leaf" />
        </button>
        <button
          class="focus-topbar-btn focus-util-btn"
          title="切换音效"
          aria-label="切换音效"
          @click="toggleSound"
        >
          <ControlIconSvg :name="math24.settings.soundEnabled ? 'volume-on' : 'volume-off'" />
        </button>
      </div>
    </header>

    <!-- 中央聚焦题目舞台 -->
    <div class="focus-arena-main">
      <Transition name="quiz-slide" mode="out-in">
        <section :key="activeQ.id" class="glass-panel wq-question-panel focus-question-card">
          <div class="focus-question-meta">
            <span class="step-chip">
              <ControlIconSvg name="clipboard" :size="13" />
              {{ kindLabels[activeQ.kind] ?? copy.defaultKindLabel }}
            </span>
            <span class="focus-q-counter">Q{{ session.currentIndex + 1 }}</span>
          </div>

          <div v-if="activeQ.image" class="wq-photo-box focus-photo-box">
            <img
              v-img-fade
              :src="activeQ.image"
              alt="赛题实景图片"
              class="wq-photo-img"
              decoding="async"
            />
          </div>

          <h2 class="wq-prompt focus-prompt">{{ activeQ.prompt }}</h2>

          <div v-if="session.showHint && !answered" class="hint-banner focus-hint-banner">
            <div class="hint-banner-title">
              <ControlIconSvg name="lightbulb" :size="14" />
              {{ copy.hintBannerTitle }}
            </div>
            <div class="hint-banner-msg">{{ activeQ.hint }}</div>
          </div>

          <div class="wq-options-grid focus-options-grid">
            <button
              v-for="(opt, idx) in activeQ.options"
              :key="idx"
              :class="optionClass(idx)"
              :disabled="answered"
              @click="emit('answer', idx)"
            >
              <span class="wq-opt-letter">{{ OPTION_LETTERS[idx] }}</span>
              <span class="wq-opt-text">{{ opt }}</span>
              <span
                v-if="answered && idx === activeQ.correctIndex"
                class="wq-opt-mark mark-correct"
                aria-hidden="true"
              >
                <ControlIconSvg name="check" :size="15" />
              </span>
              <span
                v-else-if="answered && idx === session.selectedOption"
                class="wq-opt-mark mark-wrong"
                aria-hidden="true"
              >
                <ControlIconSvg name="close" :size="15" />
              </span>
            </button>
          </div>
        </section>
      </Transition>
    </div>

    <!-- 底部固定反馈与操作坞（Duolingo 风格，无需滚动即可点下一题） -->
    <footer
      class="focus-bottom-dock"
      :class="{
        'is-answered': answered,
        'is-correct': answered && isCorrect,
        'is-wrong': answered && !isCorrect,
      }"
    >
      <div v-if="!answered" class="focus-dock-inner focus-dock-idle">
        <button
          class="btn-soft focus-hint-btn"
          :disabled="session.showHint"
          @click="emit('hint')"
        >
          <ControlIconSvg name="lightbulb" :size="15" />
          {{ session.showHint ? '线索已展开' : '看提示' }}
          <kbd class="kbd-hint">H</kbd>
        </button>
        <span class="focus-shortcut-tip">
          快捷键：<kbd class="kbd-hint">A</kbd>~<kbd class="kbd-hint">D</kbd> 或
          <kbd class="kbd-hint">1</kbd>~<kbd class="kbd-hint">4</kbd> 快速作答
        </span>
      </div>

      <div v-else class="focus-dock-inner focus-dock-feedback">
        <div class="focus-feedback-copy">
          <div class="focus-feedback-title" :class="isCorrect ? 'txt-correct' : 'txt-wrong'">
            <span class="focus-feedback-icon">
              <ControlIconSvg :name="isCorrect ? 'sparkle' : 'lightbulb'" :size="20" />
            </span>
            <span>
              {{
                isCorrect
                  ? `回答正确！+${lastResult?.pointsEarned ?? 0} 分`
                  : `再记一下！正确答案是 ${OPTION_LETTERS[activeQ.correctIndex]}`
              }}
            </span>
          </div>
          <p class="focus-feedback-explain">{{ activeQ.explanation }}</p>
        </div>

        <div class="focus-feedback-actions">
          <button
            v-if="inspectTarget"
            class="btn-soft focus-inspect-btn"
            @click="emit('inspect', { questionId: activeQ.id, targetId: inspectTarget })"
          >
            <ControlIconSvg name="map-pin" :size="15" />
            {{ copy.inspectAnswerLabel }}
          </button>
          <button
            class="btn-cosmic focus-next-btn"
            :class="isCorrect ? 'btn-emerald' : 'btn-gold'"
            @click="emit('next')"
          >
            <span class="focus-next-label">
              <ControlIconSvg :name="isLastQuestion ? 'trophy' : 'chevron-right'" :size="15" />
              {{ isLastQuestion ? '查看赛绩' : '下一题' }}
            </span>
            <kbd class="kbd-hint kbd-on-primary">Enter</kbd>
          </button>
        </div>
      </div>
    </footer>
  </div>

  <!-- 2. 本局结算复盘（独立聚焦结算页） -->
  <div v-else-if="viewMode === 'focus' && session && session.status === 'summary'" class="focus-summary-shell">
    <header class="focus-topbar">
      <div class="focus-topbar-left">
        <button class="focus-topbar-btn focus-back-btn" @click="emit('back-lobby')">
          <ControlIconSvg name="arrow-left" />
          <span>返回赛题大厅</span>
        </button>
        <span class="world-badge focus-tier-badge" :style="{ background: activeTierCfg.color }">
          <ControlIconSvg
            :name="session.mode === 'competition' ? 'trophy' : 'target'"
            :size="14"
          />
          {{ session.mode === 'competition' ? copy.summaryCompBadge : copy.summaryTrainBadge }} ·
          {{ activeTierCfg.label }}
        </span>
      </div>
      <div class="focus-topbar-right">
        <button
          class="focus-topbar-btn focus-util-btn"
          title="返回首页"
          aria-label="返回首页"
          @click="goHome"
        >
          <ControlIconSvg name="home" />
        </button>
        <button
          class="focus-topbar-btn focus-util-btn"
          :class="{ 'eye-care-on': math24.settings.eyeCareMode }"
          title="切换护眼模式"
          @click="toggleEyeCare"
        >
          <ControlIconSvg name="leaf" />
        </button>
        <button
          class="focus-topbar-btn focus-util-btn"
          title="切换音效"
          @click="toggleSound"
        >
          <ControlIconSvg :name="math24.settings.soundEnabled ? 'volume-on' : 'volume-off'" />
        </button>
      </div>
    </header>

    <div class="focus-summary-scroll">
      <section
        class="glass-panel"
        style="text-align: center; display: flex; flex-direction: column; gap: 14px"
      >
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
            <div class="stars-row" :aria-label="`获得${summaryStats.stars}星`">
              <ControlIconSvg
                v-for="n in 3"
                :key="n"
                name="star"
                :size="28"
                :class="{ 'star-inactive': n > summaryStats.stars }"
              />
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
            <ControlIconSvg name="refresh" :size="16" />
            再来一局
          </button>
          <button
            v-if="wrongCount > 0"
            class="btn-soft"
            style="border-color: #fb7185; color: #fda4af"
            @click="emit('start-review')"
          >
            <ControlIconSvg name="book" :size="16" />
            专攻错题（{{ wrongCount }} 题）
          </button>
          <button class="btn-soft" @click="emit('back-lobby')">
            <ControlIconSvg name="clipboard" :size="16" />
            返回赛题大厅
          </button>
          <button class="btn-soft" @click="emit('back-explore')">
            <ControlIconSvg name="chevron-left" :size="16" />
            {{ copy.backExploreLabel }}
          </button>
        </div>
      </section>

      <section class="glass-panel" style="display: flex; flex-direction: column; gap: 10px">
        <h3 class="section-title">
          <ControlIconSvg name="clipboard" :size="18" />
          {{ copy.summaryReviewTitle }}
        </h3>
        <div v-for="(q, idx) in session.questions" :key="q.id" class="list-row">
          <div style="flex: 1; min-width: 200px">
            <div style="font-weight: 800; font-size: 0.9rem">
              <span
                style="margin-right: 6px"
                :style="{ color: session.results[idx]?.isCorrect ? '#34d399' : '#fb7185' }"
              >
                <ControlIconSvg
                  :name="session.results[idx]?.isCorrect ? 'check' : 'close'"
                  :size="14"
                />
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
            <ControlIconSvg name="map-pin" :size="14" />
            {{ copy.inspectSummaryLabel }}
          </button>
        </div>
      </section>
    </div>
  </div>

  <!-- 3. 赛题大厅（Lobby Mode） -->
  <template v-else>
    <!-- 未完成赛题续答横幅 -->
    <section
      v-if="session && session.status === 'playing'"
      class="resume-banner"
      :style="{ borderColor: activeTierCfg.color }"
    >
      <div>
        <div class="resume-badge">
          <ControlIconSvg name="save" :size="14" />
          本模块有未完成的答题进度
        </div>
        <div style="font-size: 1.04rem; font-weight: 900">
          {{
            session.isReviewRound
              ? '错题专攻'
              : `${session.mode === 'competition' ? copy.summaryCompBadge : copy.summaryTrainBadge}`
          }}
          · {{ activeTierCfg.label }}
        </div>
        <div style="font-size: 0.83rem; color: var(--text-secondary); margin-top: 3px">
          第 {{ session.currentIndex + 1 }} / {{ session.questions.length }} 题 ｜ 当前得分
          {{ session.score }}
        </div>
      </div>
      <div class="resume-actions">
        <button class="btn-cosmic btn-gold" @click="emit('resume')">
          <ControlIconSvg name="play" :size="16" />
          继续沉浸答题
        </button>
        <button class="btn-soft danger" @click="emit('exit')">放弃本局</button>
      </div>
    </section>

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
        <div
          style="
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 10px;
            margin-bottom: 10px;
            flex-wrap: wrap;
          "
        >
          <h3 style="font-size: 1.05rem; font-weight: 900">
            <ControlIconSvg name="target" :size="18" />
            选择难度等级 · 点击即刻选模式出征
          </h3>
          <button
            v-if="wrongCount > 0"
            class="btn-soft"
            style="padding: 6px 12px; font-size: 0.8rem; border-color: #fb7185; color: #fda4af"
            @click="emit('start-review')"
          >
            <ControlIconSvg name="book" :size="16" />
            专攻错题巩固（{{ wrongCount }} 题）
          </button>
        </div>
        <div class="wq-tiers-grid">
          <button
            v-for="t in tiers"
            :key="t.id"
            class="wq-tier-card"
            :class="{ selected: t.id === selectedTier }"
            :style="{ '--wq-accent': t.color }"
            @click="openTierModal(t.id)"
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
            <div
              style="
                display: flex;
                align-items: center;
                justify-content: space-between;
                width: 100%;
                margin-top: auto;
                padding-top: 8px;
                gap: 6px;
              "
            >
              <span style="font-size: 0.76rem; color: var(--text-muted)">
                {{ (stats.bestScores[t.id] ?? 0) > 0 ? `最高 ${stats.bestScores[t.id]} 分` : `${t.trainingCount} 题精练` }}
              </span>
              <span class="planet-tap-cue" style="margin-top: 0">
                选择模式
                <ControlIconSvg name="chevron-right" :size="12" />
              </span>
            </div>
          </button>
        </div>
      </div>
    </section>

    <!-- 统一模式选择弹窗（与 24 点交互对齐：桌面居中 / 手机底部抽屉） -->
    <Teleport to="body">
      <Transition name="launch-modal-fade">
        <div
          v-if="launchModalOpen"
          class="launch-modal-backdrop"
          role="dialog"
          aria-modal="true"
          @click.self="closeTierModal"
        >
          <div class="launch-modal-sheet" :style="{ '--sheet-accent': currentTierCfg.color }">
            <div class="launch-sheet-handle" aria-hidden="true"></div>

            <div class="launch-modal-head">
              <div>
                <div class="launch-title-row">
                  <span class="world-badge" :style="{ background: currentTierCfg.color }">
                    {{ currentTierCfg.badge }}
                  </span>
                  <h3 class="launch-planet-name">{{ currentTierCfg.label }}</h3>
                </div>
                <div class="launch-planet-sub">
                  {{ currentTierCfg.subtitle }}
                </div>
              </div>
              <button class="icon-btn launch-close-btn" aria-label="关闭弹窗" @click="closeTierModal">
                <ControlIconSvg name="close" :size="18" />
              </button>
            </div>

            <!-- 3 档难度快捷切换 -->
            <div class="launch-diff-switcher" style="grid-template-columns: repeat(3, minmax(0, 1fr))">
              <button
                v-for="t in tiers"
                :key="t.id"
                class="launch-diff-chip"
                :class="{ active: t.id === selectedTier }"
                :style="t.id === selectedTier ? { borderColor: t.color } : undefined"
                @click="emit('select-tier', t.id)"
              >
                {{ t.label }}
              </button>
            </div>

            <!-- 训练 vs 比赛二选一 -->
            <div class="launch-section">
              <div class="launch-section-label">选择玩法模式</div>
              <div class="launch-mode-grid">
                <button
                  class="mode-card launch-mode-card"
                  :class="{ selected: selectedMode === 'training' }"
                  @click="emit('select-mode', 'training')"
                >
                  <div class="mode-card-title">
                    <span><ControlIconSvg name="target" :size="18" /></span>
                    <span>{{ copy.trainingTitle }}</span>
                  </div>
                  <div class="mode-card-desc">
                    {{ currentTierCfg.trainingCount }} 题 · 无限时 · 支持提示与解析
                  </div>
                </button>
                <button
                  class="mode-card comp launch-mode-card"
                  :class="{ selected: selectedMode === 'competition' }"
                  @click="emit('select-mode', 'competition')"
                >
                  <div class="mode-card-title">
                    <span><ControlIconSvg name="trophy" :size="18" /></span>
                    <span>{{ copy.compTitle }}</span>
                  </div>
                  <div class="mode-card-desc">
                    {{ currentTierCfg.competitionCount }} 题 · 限时 {{ currentTierCfg.competitionTimeSec }} 秒冲 S 级
                  </div>
                </button>
              </div>
            </div>

            <div class="launch-modal-footer" style="display: flex; flex-direction: column; gap: 8px">
              <button
                class="btn-cosmic launch-start-btn"
                :class="selectedMode === 'competition' ? 'btn-gold' : copy.startTrainBtnClass"
                @click="handleModalStart"
              >
                <ControlIconSvg name="rocket" :size="18" />
                {{
                  selectedMode === 'competition'
                    ? copy.startCompText(currentTierCfg.label)
                    : copy.startTrainText(currentTierCfg.label)
                }}
              </button>
              <button
                v-if="wrongCount > 0"
                class="btn-soft"
                style="width: 100%; border-color: rgba(251, 113, 133, 0.5); color: #fda4af"
                @click="handleModalReview"
              >
                <ControlIconSvg name="book" :size="16" />
                专攻错题巩固（{{ wrongCount }} 题）
              </button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </template>
</template>
