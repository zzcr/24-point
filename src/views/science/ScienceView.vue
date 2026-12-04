<script setup lang="ts">
import { onBeforeUnmount, watch } from 'vue';
import QuizArenaPanel, { type QuizArenaCopy } from '@/components/quiz/QuizArenaPanel.vue';
import {
  EARTH_QUESTION_BANK,
  EARTH_QUIZ_TIER_MAP,
  EARTH_QUIZ_TIERS,
  type EarthQuestion,
} from '@/core/science/earthQuizBank';
import { useScienceStore } from '@/stores/useScienceStore';
import EarthLabStage from '@/views/science/EarthLabStage.vue';

const science = useScienceStore();

const KIND_LABELS: Record<string, string> = {
  daynight: '☀️ 昼夜自转题',
  seasons: '🌸 四季公转题',
  experiment: '🧪 地轴实验题',
  city: '📍 中国城市天文题',
};

const ARENA_COPY: QuizArenaCopy = {
  mascotIntro: `欢迎来到「地球课堂」天文赛题集！共收录 ${EARTH_QUESTION_BANK.length} 道昼夜自转、四季公转、0° 地轴实验与中国城市时差赛题，每道题都能一键跳转 3D 实验室亲眼验证！`,
  totalLabel: '天文赛题总数',
  totalColor: '#38bdf8',
  trainingTitle: '天文训练营',
  trainingDesc:
    '轻松无倒计时压力，支持提示、详细科学解析，还能一键进入 3D 地球实验室亲眼验证答案！',
  compTitle: '天文速答赛',
  compDesc: '倒计时竞速闯关 + 连击加分 + 速度加成，冲击 S 级小小天文学家奖章与最高分纪录！',
  tierStepTitle: '🌍 第二步：选择天文赛题等级',
  startCompText: (label) => `开启「${label}」天文速答赛`,
  startTrainText: (label) => `进入「${label}」天文训练营`,
  startTrainBtnClass: 'btn-emerald',
  defaultKindLabel: '🌍 天文问答',
  hintBannerTitle: '💡 星宝天文线索',
  inspectAnswerLabel: '🔬 去 3D 实验室验证',
  inspectSummaryLabel: '🔬 3D 验证',
  summaryCompBadge: '🏆 天文速答赛',
  summaryTrainBadge: '🎯 天文训练营',
  summarySubtitle: '地球课堂天文评级',
  summaryReviewTitle: '📋 本局天文题目复盘',
  backExploreLabel: '🌍 回 3D 实验室',
};

function resolveInspectTarget(q: EarthQuestion): string {
  return q.id;
}

function handleInspect(payload: { questionId: string; targetId: string }): void {
  if (science.verifyQuestionIn3D(payload.questionId)) {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

watch(
  [() => science.subTab, () => science.quizStats.activeSession?.status],
  () => {
    science.syncQuizTimer(true);
  },
  { immediate: true },
);

onBeforeUnmount(() => {
  science.stopQuizTimer();
});
</script>

<template>
  <section class="glass-panel world-subtab-bar">
    <div>
      <h2 style="font-size: 1.18rem; font-weight: 900">🌍 地球课堂 · 3D 实验室与天文赛题集</h2>
      <p style="font-size: 0.82rem; color: var(--text-muted); margin-top: 2px">
        先动手转 3D 地球做昼夜/四季实验，再到天文赛题集训练比赛冲 S 级！
      </p>
    </div>
    <div class="tab-bar" role="tablist">
      <button
        class="nav-pill"
        :class="{ active: science.subTab === 'lab' }"
        @click="science.setSubTab('lab')"
      >
        🌍 3D 昼夜与四季实验室
      </button>
      <button
        class="nav-pill"
        :class="{ active: science.subTab === 'arena' }"
        @click="science.setSubTab('arena')"
      >
        🏆 天文赛题集（训练/比赛）{{
          science.quizStats.activeSession?.status === 'playing' ? ' ●' : ''
        }}
      </button>
    </div>
  </section>

  <EarthLabStage v-if="science.subTab === 'lab'" />

  <QuizArenaPanel
    v-else
    :total-bank-count="EARTH_QUESTION_BANK.length"
    :tiers="EARTH_QUIZ_TIERS"
    :tier-map="EARTH_QUIZ_TIER_MAP"
    :selected-mode="science.quizMode"
    :selected-tier="science.quizTier"
    :stats="science.quizStats"
    :kind-labels="KIND_LABELS"
    :copy="ARENA_COPY"
    :resolve-inspect-target="resolveInspectTarget"
    @select-mode="science.selectQuizMode"
    @select-tier="science.selectQuizTier"
    @start="science.startQuiz"
    @start-review="science.startReviewQuiz"
    @hint="science.showQuizHint"
    @answer="science.answerQuiz"
    @next="science.nextQuizQuestion"
    @exit="science.exitQuiz"
    @back-lobby="science.exitQuiz"
    @back-explore="science.setSubTab('lab')"
    @inspect="handleInspect"
  />
</template>
