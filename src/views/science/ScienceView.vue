<script setup lang="ts">
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import ControlIconSvg from '@/components/common/ControlIconSvg.vue';
import QuizArenaPanel from '@/components/quiz/QuizArenaPanel.vue';
import { contentCatalog } from '@/application/contentCatalog';
import { SCIENCE_QUIZ_KIND_LABELS, getScienceQuizCopy, resolveScienceInspectTarget } from '@/application/quizCopy';
import { useScienceStore } from '@/stores/useScienceStore';
import EarthLabStage from '@/views/science/EarthLabStage.vue';
import ScienceExplorePanel from '@/components/science/ScienceExplorePanel.vue';
import PredictExperimentPanel from '@/components/science/PredictExperimentPanel.vue';

const router = useRouter();
const science = useScienceStore();
const questionCount = computed(() => contentCatalog.science.questionBank.length);
const quizCopy = computed(() => getScienceQuizCopy());

function handleStart(): void {
  science.startQuiz();
  void router.push({ name: 'science-quiz' });
}

function handleStartReview(questionIds?: string[]): void {
  science.startReviewQuiz(questionIds);
  void router.push({ name: 'science-quiz' });
}

function handleResume(): void {
  void router.push({ name: 'science-quiz' });
}

function handleExploreSelect(cityId: string): void {
  science.setCity(cityId);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function handleInspect(payload: { questionId: string; targetId: string }): void {
  if (science.verifyQuestionIn3D(payload.questionId)) {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}
</script>

<template>
  <section
    class="glass-panel world-subtab-bar science-subtab-bar"
    :class="{ 'lab-mobile-hidden': science.subTab === 'lab' }"
  >
    <div class="science-subtab-copy">
      <h2 class="section-title" style="font-size: var(--ss-font-size-xl)">
        <ControlIconSvg name="globe" :size="18" /> 地球课堂 · 3D 实验室与天文赛题集
      </h2>
      <p style="font-size: var(--ss-font-size-sm); color: var(--text-muted); margin-top: var(--ss-space-hairline)">
        先动手转 3D 地球做昼夜/四季实验，再到天文赛题集开启独立全屏答题冲 S 级！
      </p>
    </div>
    <div class="tab-bar science-subtab-tabs" role="tablist">
      <button class="nav-pill" :class="{ active: science.subTab === 'lab' }" @click="science.setSubTab('lab')">
        <ControlIconSvg name="globe" :size="14" /> 3D 昼夜与四季实验室
      </button>
      <button class="nav-pill" :class="{ active: science.subTab === 'arena' }" @click="science.setSubTab('arena')">
        <ControlIconSvg name="trophy" :size="14" /> 天文赛题集（训练/比赛）{{
          science.quizStats.activeSession?.status === 'playing' ? ' ●' : ''
        }}
      </button>
    </div>
  </section>

  <template v-if="science.subTab === 'lab'">
    <EarthLabStage />
    <PredictExperimentPanel />
    <ScienceExplorePanel module="earth" @select="handleExploreSelect" />
  </template>

  <QuizArenaPanel
    v-else
    view-mode="lobby"
    :total-bank-count="questionCount"
    :tiers="contentCatalog.science.quizTiers"
    :tier-map="contentCatalog.science.quizTierMap"
    :selected-mode="science.quizMode"
    :selected-tier="science.quizTier"
    :stats="science.quizStats"
    :kind-labels="SCIENCE_QUIZ_KIND_LABELS"
    :copy="quizCopy"
    :resolve-inspect-target="resolveScienceInspectTarget"
    @select-mode="science.selectQuizMode"
    @select-tier="science.selectQuizTier"
    @start="handleStart"
    @start-review="handleStartReview"
    @resume="handleResume"
    @exit="science.exitQuiz"
    @back-explore="science.setSubTab('lab')"
    @inspect="handleInspect"
  />
</template>

<style scoped>
@media (max-width: 640px) {
  .science-subtab-bar.lab-mobile-hidden {
    display: none;
  }

  .science-subtab-bar {
    align-items: flex-start;
    gap: var(--ss-space-2);
    padding: var(--ss-space-2);
  }

  .science-subtab-copy {
    display: none;
  }

  .science-subtab-tabs {
    width: 100%;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .science-subtab-tabs :deep(.nav-pill) {
    min-width: 0;
    justify-content: center;
    padding: var(--ss-space-2) var(--ss-space-2);
    font-size: var(--ss-font-size-xs);
  }
}
</style>
