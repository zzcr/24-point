import { defineStore } from 'pinia';
import { ref } from 'vue';
import type { RankGrade } from '@/core/game/types';
import {
  createDefaultEarthQuizStats,
  generateEarthQuizSession,
  gradeEarthQuiz,
  scoreEarthQuizAnswer,
  type EarthQuizMode,
  type EarthQuizRecord,
  type EarthQuizStatsRecord,
  type EarthQuizTier,
} from '@/core/science/earthQuizBank';
import { contentCatalog } from '@/application/contentCatalog';
import type { EarthLabState } from '@/infrastructure/canvas/earthLabCanvas';
import { soundEngine } from '@/infrastructure/audio/soundEngine';
import { sharedGameRepo } from './index';
import { useAppStore } from './useAppStore';
import { useMath24Store } from './useMath24Store';
import { useScienceExploreStore } from './useScienceExploreStore';

export type ScienceSubTab = 'lab' | 'arena';

/** 地球课堂（3D 实验室 + 天文赛题）状态仓库 */
export const useScienceStore = defineStore('science', () => {
  const subTab = ref<ScienceSubTab>('lab');
  const isFullscreen = ref(false);
  const labState = ref<EarthLabState>({
    mode: 'daynight',
    cityId: 'shenzhen',
    playing: true,
    speed: 1,
    hour: 8.5,
    orbitDeg: 90,
    tiltDeg: 23.5,
    showRays: true,
    showGuides: true,
  });

  const quizMode = ref<EarthQuizMode>('training');
  const quizTier = ref<EarthQuizTier>('starter');
  const quizStats = ref<EarthQuizStatsRecord>(createDefaultEarthQuizStats());

  let quizTimer: number | null = null;
  let lastTick = 0;

  async function loadStats(): Promise<void> {
    quizStats.value = await sharedGameRepo.loadEarthQuizStats();
  }

  function setSubTab(tab: ScienceSubTab): void {
    soundEngine.playSelect();
    subTab.value = tab;
  }

  function setFullscreen(next: boolean): void {
    soundEngine.playSelect();
    isFullscreen.value = next;
    if (typeof document !== 'undefined') {
      document.body.style.overflow = next ? 'hidden' : '';
    }
  }

  function setLabMode(mode: EarthLabState['mode']): void {
    soundEngine.playSelect();
    labState.value = { ...labState.value, mode, playing: true };
  }

  function setCity(cityId: string): void {
    soundEngine.playSelect();
    labState.value = { ...labState.value, cityId };
    useScienceExploreStore().explore('earth', cityId);
  }

  function togglePlay(): void {
    soundEngine.playSelect();
    labState.value = { ...labState.value, playing: !labState.value.playing };
  }

  function setSpeed(speed: number): void {
    if (!Number.isFinite(speed) || speed <= 0) return;
    soundEngine.playSelect();
    labState.value = { ...labState.value, speed };
  }

  function toggleRays(): void {
    soundEngine.playSelect();
    labState.value = { ...labState.value, showRays: !labState.value.showRays };
  }

  function toggleGuides(): void {
    soundEngine.playSelect();
    labState.value = { ...labState.value, showGuides: !labState.value.showGuides };
  }

  function setHour(hour: number, playAudio = true): void {
    if (!Number.isFinite(hour)) return;
    if (playAudio) soundEngine.playOperator('+');
    labState.value = { ...labState.value, hour, playing: false };
  }

  function setOrbit(orbitDeg: number, playAudio = true): void {
    if (!Number.isFinite(orbitDeg)) return;
    if (playAudio) soundEngine.playOperator('*');
    labState.value = { ...labState.value, orbitDeg, playing: false };
  }

  function setTilt(tiltDeg: number, playAudio = true): void {
    if (!Number.isFinite(tiltDeg)) return;
    if (playAudio) soundEngine.playMerge('+');
    labState.value = { ...labState.value, tiltDeg };
  }

  /** 由 EarthLabController 动画帧或鼠标拖拽回调更新 */
  function syncFromController(next: EarthLabState): void {
    labState.value = { ...next };
  }

  function persistStats(next: EarthQuizStatsRecord): void {
    const stamped = { ...next, updatedAt: Date.now() };
    quizStats.value = stamped;
    void sharedGameRepo.saveEarthQuizStats(stamped);
  }

  function selectQuizMode(mode: EarthQuizMode): void {
    soundEngine.playSelect();
    quizMode.value = mode;
  }

  function selectQuizTier(tier: EarthQuizTier): void {
    soundEngine.playSelect();
    quizTier.value = tier;
  }

  function startQuiz(): void {
    soundEngine.playMerge('+');
    const session = generateEarthQuizSession({
      mode: quizMode.value,
      tier: quizTier.value,
      bank: contentCatalog.science.questionBank,
      tierMap: contentCatalog.science.quizTierMap,
    });
    persistStats({ ...quizStats.value, activeSession: session });
  }

  function startReviewQuiz(questionIds?: readonly string[]): void {
    soundEngine.playMerge('+');
    const session = generateEarthQuizSession({
      mode: 'training',
      tier: quizTier.value,
      reviewIds: questionIds && questionIds.length > 0 ? questionIds : quizStats.value.wrongQuestionIds,
      bank: contentCatalog.science.questionBank,
      tierMap: contentCatalog.science.quizTierMap,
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
    const points = scoreEarthQuizAnswer({
      tier: sess.tier,
      mode: sess.mode,
      isCorrect,
      elapsedMs: sess.questionElapsedMs,
      comboAfter: nextCombo,
      usedHint: sess.showHint,
      tierMap: contentCatalog.science.quizTierMap,
    });

    const rec: EarthQuizRecord = {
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

    const { rank } = gradeEarthQuiz(sess.results, sess.questions.length);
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

  function verifyQuestionIn3D(questionId: string): boolean {
    const q = contentCatalog.science.questionBank.find((item) => item.id === questionId);
    if (!q) return false;
    soundEngine.playOperator('+');
    const p = q.demoPreset;
    labState.value = {
      ...labState.value,
      mode: p.mode,
      cityId: p.cityId ?? labState.value.cityId,
      hour: p.hour ?? labState.value.hour,
      orbitDeg: p.orbitDeg ?? labState.value.orbitDeg,
      tiltDeg: p.tiltDeg ?? 23.5,
      playing: false,
    };
    subTab.value = 'lab';
    useMath24Store().showToast('已为你定位到对应的 3D 天文实验时刻！', 'success');
    return true;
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
    isFullscreen,
    labState,
    quizMode,
    quizTier,
    quizStats,
    loadStats,
    setSubTab,
    setFullscreen,
    setLabMode,
    setCity,
    togglePlay,
    setSpeed,
    toggleRays,
    toggleGuides,
    setHour,
    setOrbit,
    setTilt,
    syncFromController,
    selectQuizMode,
    selectQuizTier,
    startQuiz,
    startReviewQuiz,
    showQuizHint,
    answerQuiz,
    nextQuizQuestion,
    exitQuiz,
    finishQuiz,
    verifyQuestionIn3D,
    syncQuizTimer,
    stopQuizTimer,
  };
});
