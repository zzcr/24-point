<script setup lang="ts">
import { computed, onBeforeUnmount, watch } from 'vue';
import { useRouter } from 'vue-router';
import QuizArenaPanel from '@/components/quiz/QuizArenaPanel.vue';
import {
  COSMOS_QUIZ_KIND_LABELS,
  SCIENCE_QUIZ_KIND_LABELS,
  WORLD_QUIZ_KIND_LABELS,
  getCosmosQuizCopy,
  getScienceQuizCopy,
  getWorldQuizCopy,
  resolveCosmosInspectTarget,
  resolveScienceInspectTarget,
  resolveWorldInspectTarget,
} from '@/application/quizCopy';
import { contentCatalog } from '@/application/contentCatalog';
import { soundEngine } from '@/infrastructure/audio/soundEngine';
import { useAppStore } from '@/stores/useAppStore';
import { useCosmosStore } from '@/stores/useCosmosStore';
import { useScienceStore } from '@/stores/useScienceStore';
import { useWorldStore } from '@/stores/useWorldStore';
import { useMath24Store } from '@/stores/useMath24Store';

type QuizModuleKey = 'science' | 'world' | 'cosmos';

const props = defineProps<{
  module: QuizModuleKey;
}>();

const router = useRouter();
const app = useAppStore();
const science = useScienceStore();
const world = useWorldStore();
const cosmos = useCosmosStore();
const scienceQuizConfig = computed(() => ({
  bankCount: contentCatalog.science.questionBank.length,
  tiers: contentCatalog.science.quizTiers,
  tierMap: contentCatalog.science.quizTierMap,
  kindLabels: SCIENCE_QUIZ_KIND_LABELS,
  copy: getScienceQuizCopy(),
  resolveInspectTarget: resolveScienceInspectTarget,
}));
const worldQuizConfig = computed(() => ({
  bankCount: contentCatalog.world.questionBank.length,
  tiers: contentCatalog.world.quizTiers,
  tierMap: contentCatalog.world.quizTierMap,
  kindLabels: WORLD_QUIZ_KIND_LABELS,
  copy: getWorldQuizCopy(),
  resolveInspectTarget: resolveWorldInspectTarget,
}));
const cosmosQuizConfig = computed(() => ({
  bankCount: contentCatalog.cosmos.questionBank.length,
  tiers: contentCatalog.cosmos.quizTiers,
  tierMap: contentCatalog.cosmos.quizTierMap,
  kindLabels: COSMOS_QUIZ_KIND_LABELS,
  copy: getCosmosQuizCopy(),
  resolveInspectTarget: resolveCosmosInspectTarget,
}));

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

// 打开系统设置时暂停答题计时，关闭后恢复。
const math24 = useMath24Store();
watch(
  () => math24.modal,
  (modal) => {
    if (modal !== 'none') activeStore().stopQuizTimer();
    else activeStore().syncQuizTimer(true);
  },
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
    :total-bank-count="scienceQuizConfig.bankCount"
    :tiers="scienceQuizConfig.tiers"
    :tier-map="scienceQuizConfig.tierMap"
    :selected-mode="science.quizMode"
    :selected-tier="science.quizTier"
    :stats="science.quizStats"
    :kind-labels="scienceQuizConfig.kindLabels"
    :copy="scienceQuizConfig.copy"
    :resolve-inspect-target="scienceQuizConfig.resolveInspectTarget"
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
    :total-bank-count="worldQuizConfig.bankCount"
    :tiers="worldQuizConfig.tiers"
    :tier-map="worldQuizConfig.tierMap"
    :selected-mode="world.quizMode"
    :selected-tier="world.quizTier"
    :stats="world.quizStats"
    :kind-labels="worldQuizConfig.kindLabels"
    :copy="worldQuizConfig.copy"
    :resolve-inspect-target="worldQuizConfig.resolveInspectTarget"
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
    :total-bank-count="cosmosQuizConfig.bankCount"
    :tiers="cosmosQuizConfig.tiers"
    :tier-map="cosmosQuizConfig.tierMap"
    :selected-mode="cosmos.quizMode"
    :selected-tier="cosmos.quizTier"
    :stats="cosmos.quizStats"
    :kind-labels="cosmosQuizConfig.kindLabels"
    :copy="cosmosQuizConfig.copy"
    :resolve-inspect-target="cosmosQuizConfig.resolveInspectTarget"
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
