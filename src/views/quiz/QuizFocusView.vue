<script setup lang="ts">
import { onBeforeUnmount, watch } from 'vue';
import { useRouter } from 'vue-router';
import QuizArenaPanel from '@/components/quiz/QuizArenaPanel.vue';
import {
  COSMOS_QUESTION_BANK,
  COSMOS_QUIZ_COPY,
  COSMOS_QUIZ_KIND_LABELS,
  COSMOS_QUIZ_TIER_MAP,
  COSMOS_QUIZ_TIERS,
  EARTH_QUESTION_BANK,
  SCIENCE_QUIZ_COPY,
  SCIENCE_QUIZ_KIND_LABELS,
  EARTH_QUIZ_TIER_MAP,
  EARTH_QUIZ_TIERS,
  WORLD_QUESTION_BANK,
  WORLD_QUIZ_COPY,
  WORLD_QUIZ_KIND_LABELS,
  WORLD_QUIZ_TIER_MAP,
  WORLD_QUIZ_TIERS,
  resolveCosmosInspectTarget,
  resolveScienceInspectTarget,
  resolveWorldInspectTarget,
  type QuizModuleKey,
} from '@/data/quiz/moduleQuizConfig';
import { soundEngine } from '@/infrastructure/audio/soundEngine';
import { useAppStore } from '@/stores/useAppStore';
import { useCosmosStore } from '@/stores/useCosmosStore';
import { useScienceStore } from '@/stores/useScienceStore';
import { useWorldStore } from '@/stores/useWorldStore';

const props = defineProps<{
  module: QuizModuleKey;
}>();

const router = useRouter();
const app = useAppStore();
const science = useScienceStore();
const world = useWorldStore();
const cosmos = useCosmosStore();

function activeStore() {
  if (props.module === 'science') return science;
  if (props.module === 'world') return world;
  return cosmos;
}

watch(
  [() => props.module, () => app.ready, () => activeStore().quizStats.activeSession?.status],
  () => {
    const store = activeStore();
    if (app.ready && !store.quizStats.activeSession) {
      store.setSubTab('arena');
      void router.replace({ name: props.module });
      return;
    }
    store.syncQuizTimer(true);
  },
  { immediate: true },
);

onBeforeUnmount(() => {
  science.stopQuizTimer();
  world.stopQuizTimer();
  cosmos.stopQuizTimer();
});

function handlePause(): void {
  soundEngine.playUndo();
  const store = activeStore();
  store.stopQuizTimer();
  store.setSubTab('arena');
  void router.push({ name: props.module });
}

function handleBackLobby(): void {
  const store = activeStore();
  store.exitQuiz();
  store.setSubTab('arena');
  void router.push({ name: props.module });
}

function handleBackExplore(): void {
  const store = activeStore();
  if (store.quizStats.activeSession?.status === 'summary') {
    store.exitQuiz();
  } else {
    store.stopQuizTimer();
  }
  if (props.module === 'science') {
    science.setSubTab('lab');
  } else if (props.module === 'world') {
    world.setSubTab('explore');
  } else {
    cosmos.setSubTab('explore');
  }
  void router.push({ name: props.module });
}

function handleInspect(payload: { questionId: string; targetId: string }): void {
  activeStore().stopQuizTimer();
  if (props.module === 'science') {
    science.verifyQuestionIn3D(payload.questionId);
    void router.push({ name: 'science' });
  } else if (props.module === 'world') {
    world.viewLandmarkOnGlobe(payload.targetId);
    void router.push({ name: 'world' });
  } else {
    cosmos.focusSolarBody(payload.targetId);
    void router.push({ name: 'cosmos' });
  }
}
</script>

<template>
  <QuizArenaPanel
    v-if="module === 'science'"
    view-mode="focus"
    :total-bank-count="EARTH_QUESTION_BANK.length"
    :tiers="EARTH_QUIZ_TIERS"
    :tier-map="EARTH_QUIZ_TIER_MAP"
    :selected-mode="science.quizMode"
    :selected-tier="science.quizTier"
    :stats="science.quizStats"
    :kind-labels="SCIENCE_QUIZ_KIND_LABELS"
    :copy="SCIENCE_QUIZ_COPY"
    :resolve-inspect-target="resolveScienceInspectTarget"
    @select-mode="science.selectQuizMode"
    @select-tier="science.selectQuizTier"
    @start="science.startQuiz"
    @start-review="science.startReviewQuiz"
    @hint="science.showQuizHint"
    @answer="science.answerQuiz"
    @next="science.nextQuizQuestion"
    @pause="handlePause"
    @exit="handleBackLobby"
    @back-lobby="handleBackLobby"
    @back-explore="handleBackExplore"
    @inspect="handleInspect"
  />

  <QuizArenaPanel
    v-else-if="module === 'world'"
    view-mode="focus"
    :total-bank-count="WORLD_QUESTION_BANK.length"
    :tiers="WORLD_QUIZ_TIERS"
    :tier-map="WORLD_QUIZ_TIER_MAP"
    :selected-mode="world.quizMode"
    :selected-tier="world.quizTier"
    :stats="world.quizStats"
    :kind-labels="WORLD_QUIZ_KIND_LABELS"
    :copy="WORLD_QUIZ_COPY"
    :resolve-inspect-target="resolveWorldInspectTarget"
    @select-mode="world.selectQuizMode"
    @select-tier="world.selectQuizTier"
    @start="world.startQuiz"
    @start-review="world.startReviewQuiz"
    @hint="world.showQuizHint"
    @answer="world.answerQuiz"
    @next="world.nextQuizQuestion"
    @pause="handlePause"
    @exit="handleBackLobby"
    @back-lobby="handleBackLobby"
    @back-explore="handleBackExplore"
    @inspect="handleInspect"
  />

  <QuizArenaPanel
    v-else
    view-mode="focus"
    :total-bank-count="COSMOS_QUESTION_BANK.length"
    :tiers="COSMOS_QUIZ_TIERS"
    :tier-map="COSMOS_QUIZ_TIER_MAP"
    :selected-mode="cosmos.quizMode"
    :selected-tier="cosmos.quizTier"
    :stats="cosmos.quizStats"
    :kind-labels="COSMOS_QUIZ_KIND_LABELS"
    :copy="COSMOS_QUIZ_COPY"
    :resolve-inspect-target="resolveCosmosInspectTarget"
    @select-mode="cosmos.selectQuizMode"
    @select-tier="cosmos.selectQuizTier"
    @start="cosmos.startQuiz"
    @start-review="cosmos.startReviewQuiz"
    @hint="cosmos.showQuizHint"
    @answer="cosmos.answerQuiz"
    @next="cosmos.nextQuizQuestion"
    @pause="handlePause"
    @exit="handleBackLobby"
    @back-lobby="handleBackLobby"
    @back-explore="handleBackExplore"
    @inspect="handleInspect"
  />
</template>
