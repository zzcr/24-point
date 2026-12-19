import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import { contentCatalog } from '@/application/contentCatalog';
import {
  createDefaultCosmosQuizStats,
  generateCosmosQuizSession,
  gradeCosmosQuiz,
  scoreCosmosQuizAnswer,
  type CosmosQuizMode,
  type CosmosQuizRecord,
  type CosmosQuizStatsRecord,
  type CosmosQuizTier,
} from '@/core/cosmos/cosmosQuizBank';
import type { RankGrade } from '@/core/game/types';
import { soundEngine } from '@/infrastructure/audio/soundEngine';
import { sharedGameRepo } from './index';
import { useAppStore } from './useAppStore';
import { useScienceExploreStore } from './useScienceExploreStore';

export type CosmosSubTab = 'explore' | 'arena';

/** 宇宙科普馆（太阳系 + 深空百科 + 宇宙之最赛题）状态仓库 */
export const useCosmosStore = defineStore('cosmos', () => {
  const subTab = ref<CosmosSubTab>('explore');
  const selectedBodyId = ref('saturn');
  const playing = ref(true);
  const speed = ref(1);
  const topDown = ref(false);
  const isFullscreen = ref(false);

  const quizMode = ref<CosmosQuizMode>('training');
  const quizTier = ref<CosmosQuizTier>('starter');
  const quizStats = ref<CosmosQuizStatsRecord>(createDefaultCosmosQuizStats());

  let quizTimer: number | null = null;
  let lastTick = 0;

  const activeBody = computed(() => contentCatalog.solarBodyById(selectedBodyId.value));
  const totalQuestions = computed(() => contentCatalog.cosmos.questionBank.length);

  async function loadStats(): Promise<void> {
    quizStats.value = await sharedGameRepo.loadCosmosQuizStats();
  }

  function setSubTab(tab: CosmosSubTab): void {
    soundEngine.playSelect();
    subTab.value = tab;
  }

  function selectBody(id: string, playAudio = true): void {
    if (playAudio) soundEngine.playOperator('+');
    selectedBodyId.value = id;
    useScienceExploreStore().explore('cosmos', id);
    // 点选自动暂停：行星停下来慢慢看，点播放再继续公转。
    playing.value = false;
  }

  function togglePlay(): void {
    soundEngine.playSelect();
    playing.value = !playing.value;
  }

  function toggleView(): void {
    soundEngine.playSelect();
    topDown.value = !topDown.value;
  }

  function setSpeed(nextSpeed: number): void {
    if (!Number.isFinite(nextSpeed) || nextSpeed <= 0) return;
    soundEngine.playSelect();
    speed.value = nextSpeed;
  }

  function setFullscreen(next: boolean): void {
    soundEngine.playSelect();
    isFullscreen.value = next;
    if (typeof document !== 'undefined') {
      document.body.style.overflow = next ? 'hidden' : '';
    }
  }

  function persistStats(next: CosmosQuizStatsRecord): void {
    const stamped = { ...next, updatedAt: Date.now() };
    quizStats.value = stamped;
    void sharedGameRepo.saveCosmosQuizStats(stamped);
  }

  function selectQuizMode(mode: CosmosQuizMode): void {
    soundEngine.playSelect();
    quizMode.value = mode;
  }

  function selectQuizTier(tier: CosmosQuizTier): void {
    soundEngine.playSelect();
    quizTier.value = tier;
  }

  function startQuiz(): void {
    soundEngine.playMerge('+');
    const session = generateCosmosQuizSession({
      mode: quizMode.value,
      tier: quizTier.value,
      bank: contentCatalog.cosmos.questionBank,
      tierMap: contentCatalog.cosmos.quizTierMap,
    });
    persistStats({ ...quizStats.value, activeSession: session });
  }

  function startReviewQuiz(questionIds?: readonly string[]): void {
    soundEngine.playMerge('+');
    const session = generateCosmosQuizSession({
      mode: 'training',
      tier: quizTier.value,
      reviewIds: questionIds && questionIds.length > 0 ? questionIds : quizStats.value.wrongQuestionIds,
      bank: contentCatalog.cosmos.questionBank,
      tierMap: contentCatalog.cosmos.quizTierMap,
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
    const points = scoreCosmosQuizAnswer({
      tier: sess.tier,
      mode: sess.mode,
      isCorrect,
      elapsedMs: sess.questionElapsedMs,
      comboAfter: nextCombo,
      usedHint: sess.showHint,
      tierMap: contentCatalog.cosmos.quizTierMap,
    });

    const rec: CosmosQuizRecord = {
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

    const { rank } = gradeCosmosQuiz(sess.results, sess.questions.length);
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

  function focusSolarBody(bodyId: string): void {
    soundEngine.playOperator('+');
    selectedBodyId.value = bodyId;
    useScienceExploreStore().explore('cosmos', bodyId);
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
    selectedBodyId,
    playing,
    speed,
    topDown,
    isFullscreen,
    quizMode,
    quizTier,
    quizStats,
    activeBody,
    totalQuestions,
    loadStats,
    setSubTab,
    selectBody,
    togglePlay,
    toggleView,
    setSpeed,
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
    focusSolarBody,
    syncQuizTimer,
    stopQuizTimer,
  };
});
