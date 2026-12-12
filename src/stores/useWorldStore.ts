import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import type { RankGrade } from '@/core/game/types';
import { contentCatalog } from '@/application/contentCatalog';
import {
  createDefaultWorldQuizStats,
  generateWorldQuizSession,
  gradeWorldQuiz,
  scoreWorldQuizAnswer,
  type WorldQuizMode,
  type WorldQuizRecord,
  type WorldQuizStatsRecord,
  type WorldQuizTier,
} from '@/core/world/worldQuizBank';
import type { ComparisonGroup, WorldCategory } from '@/data/world/extremes';
import { soundEngine } from '@/infrastructure/audio/soundEngine';
import { sharedGameRepo } from './index';
import { useAppStore } from './useAppStore';
import { useScienceExploreStore } from './useScienceExploreStore';

export type WorldSubTab = 'explore' | 'arena';

/** 世界之最（3D 地球仪探索 + 地理赛题）状态仓库 */
export const useWorldStore = defineStore('world', () => {
  const subTab = ref<WorldSubTab>('explore');
  const category = ref<WorldCategory>('all');
  const activeMilestoneId = ref('everest_v');
  const activeComparisonId = ref<ComparisonGroup['id']>('peaks');
  const selectedCardId = ref('everest');
  const exploredIds = ref<string[]>([...useScienceExploreStore().state.explored.world]);
  const autoRotate = ref(false);
  const isFullscreen = ref(false);

  const quizMode = ref<WorldQuizMode>('training');
  const quizTier = ref<WorldQuizTier>('starter');
  const quizStats = ref<WorldQuizStatsRecord>(createDefaultWorldQuizStats());

  let quizTimer: number | null = null;
  let lastTick = 0;

  const activeItem = computed(() => contentCatalog.worldExtremeById(selectedCardId.value));
  const activeMilestone = computed(
    () =>
      contentCatalog.world.verticalMilestones.find((m) => m.id === activeMilestoneId.value) ??
      contentCatalog.world.verticalMilestones[1]!,
  );
  const activeComparison = computed(
    () =>
      contentCatalog.world.comparisonGroups.find((g) => g.id === activeComparisonId.value) ??
      contentCatalog.world.comparisonGroups[0]!,
  );
  const filteredCards = computed(() =>
    contentCatalog.world.extremes.filter((item) => {
      if (category.value === 'all') return true;
      if (category.value === 'china') return item.isChinaRelated;
      return item.category === category.value;
    }),
  );

  async function loadStats(): Promise<void> {
    quizStats.value = await sharedGameRepo.loadWorldQuizStats();
  }

  function setSubTab(tab: WorldSubTab): void {
    soundEngine.playSelect();
    subTab.value = tab;
  }

  function setCategory(cat: WorldCategory): void {
    soundEngine.playSelect();
    category.value = cat;
  }

  function setMilestone(id: string): void {
    soundEngine.playSelect();
    activeMilestoneId.value = id;
  }

  function setComparison(id: ComparisonGroup['id']): void {
    soundEngine.playSelect();
    activeComparisonId.value = id;
  }

  function selectLandmark(id: string): void {
    selectedCardId.value = id;
    autoRotate.value = false;
    if (!exploredIds.value.includes(id)) {
      exploredIds.value = [...exploredIds.value, id];
    }
    useScienceExploreStore().explore('world', id);
  }

  function toggleAutoRotate(): void {
    soundEngine.playSelect();
    autoRotate.value = !autoRotate.value;
  }

  function setFullscreen(next: boolean): void {
    soundEngine.playSelect();
    isFullscreen.value = next;
    if (typeof document !== 'undefined') {
      document.body.style.overflow = next ? 'hidden' : '';
    }
  }

  function persistStats(next: WorldQuizStatsRecord): void {
    const stamped = { ...next, updatedAt: Date.now() };
    quizStats.value = stamped;
    void sharedGameRepo.saveWorldQuizStats(stamped);
  }

  function selectQuizMode(mode: WorldQuizMode): void {
    soundEngine.playSelect();
    quizMode.value = mode;
  }

  function selectQuizTier(tier: WorldQuizTier): void {
    soundEngine.playSelect();
    quizTier.value = tier;
  }

  function startQuiz(): void {
    soundEngine.playMerge('+');
    const session = generateWorldQuizSession({
      mode: quizMode.value,
      tier: quizTier.value,
      bank: contentCatalog.world.questionBank,
      tierMap: contentCatalog.world.quizTierMap,
    });
    persistStats({ ...quizStats.value, activeSession: session });
  }

  function startReviewQuiz(questionIds?: readonly string[]): void {
    soundEngine.playMerge('+');
    const session = generateWorldQuizSession({
      mode: 'training',
      tier: quizTier.value,
      reviewIds: questionIds && questionIds.length > 0 ? questionIds : quizStats.value.wrongQuestionIds,
      bank: contentCatalog.world.questionBank,
      tierMap: contentCatalog.world.quizTierMap,
    });
    persistStats({ ...quizStats.value, activeSession: session });
  }

  function showQuizHint(): void {
    const sess = quizStats.value.activeSession;
    if (!sess || sess.status !== 'playing' || sess.selectedOption !== null) return;
    soundEngine.playSelect();
    persistStats({
      ...quizStats.value,
      activeSession: { ...sess, showHint: true },
    });
  }

  function answerQuiz(idx: number): void {
    const sess = quizStats.value.activeSession;
    if (!sess || sess.status !== 'playing' || sess.selectedOption !== null || !Number.isInteger(idx)) {
      return;
    }
    const q = sess.questions[sess.currentIndex];
    if (!q) return;

    const isCorrect = idx === q.correctIndex;
    const nextCombo = isCorrect ? sess.combo + 1 : 0;
    const nextMaxCombo = Math.max(sess.maxCombo, nextCombo);
    const points = scoreWorldQuizAnswer({
      tier: sess.tier,
      mode: sess.mode,
      isCorrect,
      elapsedMs: sess.questionElapsedMs,
      comboAfter: nextCombo,
      usedHint: sess.showHint,
      tierMap: contentCatalog.world.quizTierMap,
    });

    const rec: WorldQuizRecord = {
      questionId: q.id,
      selectedIndex: idx,
      isCorrect,
      elapsedMs: sess.questionElapsedMs,
      pointsEarned: points,
    };

    const prevStats = quizStats.value;
    const wrongSet = new Set(prevStats.wrongQuestionIds);
    if (isCorrect) {
      wrongSet.delete(q.id);
      soundEngine.playSolved();
      useAppStore().burstCelebrate('small');
    } else {
      wrongSet.add(q.id);
      soundEngine.playWrong();
    }

    useScienceExploreStore().stampActivity();
    persistStats({
      ...prevStats,
      totalAnswered: prevStats.totalAnswered + 1,
      totalCorrect: prevStats.totalCorrect + (isCorrect ? 1 : 0),
      wrongQuestionIds: Array.from(wrongSet),
      activeSession: {
        ...sess,
        selectedOption: idx,
        score: sess.score + points,
        combo: nextCombo,
        maxCombo: nextMaxCombo,
        results: [...sess.results, rec],
      },
    });
  }

  function finishQuiz(): void {
    stopQuizTimer();
    const prev = quizStats.value;
    const sess = prev.activeSession;
    if (!sess) return;

    const { rank } = gradeWorldQuiz(sess.results, sess.questions.length);
    const rankOrder: Record<RankGrade, number> = { S: 4, A: 3, B: 2, C: 1 };
    const prevRank = prev.bestRanks[sess.tier];
    const bestRank = !prevRank || rankOrder[rank] > rankOrder[prevRank] ? rank : prevRank;
    const bestScore = Math.max(prev.bestScores[sess.tier] ?? 0, sess.score);

    // 结算庆祝分档：≥80% 满庆祝、≥50% 适度、低分温和鼓励不撒满屏纸屑
    const correctCount = sess.results.filter((r) => r.isCorrect).length;
    const acc = sess.questions.length > 0 ? correctCount / sess.questions.length : 0;
    if (acc >= 0.8) {
      soundEngine.playFanfare();
      useAppStore().burstCelebrate('big');
    } else if (acc >= 0.5) {
      soundEngine.playSolved();
      useAppStore().burstCelebrate('small');
    } else {
      soundEngine.playSelect();
    }

    persistStats({
      ...prev,
      bestScores: { ...prev.bestScores, [sess.tier]: bestScore },
      bestRanks: { ...prev.bestRanks, [sess.tier]: bestRank },
      activeSession: { ...sess, status: 'summary' },
    });
  }

  function nextQuizQuestion(): void {
    const sess = quizStats.value.activeSession;
    if (!sess || sess.status !== 'playing') return;
    if (sess.currentIndex >= sess.questions.length - 1) {
      finishQuiz();
      return;
    }
    soundEngine.playSelect();
    persistStats({
      ...quizStats.value,
      activeSession: {
        ...sess,
        currentIndex: sess.currentIndex + 1,
        selectedOption: null,
        showHint: false,
        questionElapsedMs: 0,
      },
    });
  }

  function exitQuiz(): void {
    soundEngine.playUndo();
    stopQuizTimer();
    persistStats({ ...quizStats.value, activeSession: null });
  }

  function viewLandmarkOnGlobe(landmarkId: string): void {
    soundEngine.playOperator('+');
    selectLandmark(landmarkId);
    subTab.value = 'explore';
  }

  function syncQuizTimer(isRouteActive: boolean): void {
    const sess = quizStats.value.activeSession;
    const shouldRun = isRouteActive && sess?.status === 'playing';
    if (!shouldRun) {
      stopQuizTimer();
      return;
    }
    if (quizTimer !== null || typeof window === 'undefined') return;

    lastTick = performance.now();
    quizTimer = window.setInterval(() => {
      const cur = quizStats.value.activeSession;
      if (!cur || cur.status !== 'playing') {
        stopQuizTimer();
        return;
      }
      const nowPerf = performance.now();
      const delta = Math.min(1000, Math.max(0, Math.round(nowPerf - lastTick)));
      lastTick = nowPerf;
      if (cur.selectedOption !== null) return;

      const nextTotal = cur.totalElapsedMs + delta;
      const nextQ = cur.questionElapsedMs + delta;
      if (cur.timeLimitMs !== null && nextTotal >= cur.timeLimitMs) {
        cur.totalElapsedMs = cur.timeLimitMs;
        cur.questionElapsedMs = nextQ;
        finishQuiz();
        return;
      }
      cur.totalElapsedMs = nextTotal;
      cur.questionElapsedMs = nextQ;
    }, 250);
  }

  function stopQuizTimer(): void {
    if (quizTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(quizTimer);
      quizTimer = null;
    }
  }

  return {
    subTab,
    category,
    activeMilestoneId,
    activeComparisonId,
    selectedCardId,
    exploredIds,
    autoRotate,
    isFullscreen,
    quizMode,
    quizTier,
    quizStats,
    activeItem,
    activeMilestone,
    activeComparison,
    filteredCards,
    loadStats,
    setSubTab,
    setCategory,
    setMilestone,
    setComparison,
    selectLandmark,
    toggleAutoRotate,
    setFullscreen,
    selectQuizMode,
    selectQuizTier,
    startQuiz,
    startReviewQuiz,
    showQuizHint,
    answerQuiz,
    nextQuizQuestion,
    exitQuiz,
    finishQuiz,
    viewLandmarkOnGlobe,
    syncQuizTimer,
    stopQuizTimer,
  };
});
