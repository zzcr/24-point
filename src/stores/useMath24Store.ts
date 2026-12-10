import { defineStore } from 'pinia';
import { computed, shallowRef } from 'vue';
import { GameStore, type AppState, type ModalType, type ToastMessage } from '@/application/gameStore';
import type {
  AvatarId,
  CompetitionVariant,
  GameMode,
  ReviewPuzzleRecord,
  TrainingVariant,
  UserSettings,
} from '@/core/game/types';
import type { DifficultyId } from '@/core/math/difficulty';
import type { Operator } from '@/core/math/fraction';
import type { PuzzleItem } from '@/core/math/puzzleGenerator';
import { isLightTheme, type ThemeId } from '@/core/game/theme';
import { dueReviewCount } from '@/core/game/mistakeReview';
import { contentCatalog } from '@/application/contentCatalog';
import { sharedActivityCache, sharedGameRepo } from './index';
import { useAppStore } from './useAppStore';
import { useArcadeStore } from './useArcadeStore';
import { useCosmosStore } from './useCosmosStore';
import { useScienceStore } from './useScienceStore';
import { useWorldStore } from './useWorldStore';

/**
 * 速算 24 点与用户档案/全局设置 Pinia 仓库
 * 内部复用经过测试验证的 GameStore 核心实例
 */
export const useMath24Store = defineStore('math24', () => {
  const engine = new GameStore(sharedGameRepo, sharedActivityCache, contentCatalog.math24);
  const state = shallowRef<AppState>(engine.getState());

  engine.subscribe((next) => {
    state.value = next;
  });

  engine.onCelebrate((intensity) => {
    useAppStore().burstCelebrate(intensity);
  });

  const ready = computed(() => state.value.ready);
  const modal = computed(() => state.value.modal);
  const selectedMode = computed(() => state.value.selectedMode);
  const selectedDifficulty = computed(() => state.value.selectedDifficulty);
  const trainingVariant = computed(() => state.value.trainingVariant);
  const competitionVariant = computed(() => state.value.competitionVariant);
  const profile = computed(() => state.value.profile);
  const settings = computed(() => state.value.settings);
  const activeSession = computed(() => state.value.activeSession);
  const lastCompletedSession = computed(() => state.value.lastCompletedSession);
  const history = computed(() => state.value.history);
  const solvedPuzzles = computed(() => state.value.solvedPuzzles);
  const reviewBank = computed(() => state.value.reviewBank);
  const achievements = computed(() => state.value.achievements);
  const mascotMood = computed(() => state.value.mascotMood);
  const toast = computed(() => state.value.toast);
  const newlyUnlockedAchievementIds = computed(() => state.value.newlyUnlockedAchievementIds);
  const currentSolutions = computed(() => state.value.currentSolutions);
  const activeHintBanner = computed(() => state.value.activeHintBanner);
  const hintHighlight = computed(() => state.value.hintHighlight);
  const deadEndAt = computed(() => state.value.deadEndAt);
  const showAllSolutions = computed(() => state.value.showAllSolutions);
  const unmasteredReviewCount = computed(() => state.value.reviewBank.filter((r) => !r.mastered).length);
  /** 到期未复习的错题数：首页“今日复习”与顶栏红点共用；随 reviewBank 变化重算。 */
  const dueReviewCountValue = computed(() => dueReviewCount(state.value.reviewBank));
  const difficultyStats = computed(() => {
    // 依赖 solvedPuzzles 与 history 变化触发重算
    void state.value.solvedPuzzles;
    void state.value.history;
    return engine.getDifficultyStats();
  });

  async function init(): Promise<void> {
    await engine.init();
  }

  function destroy(): void {
    engine.destroy();
  }

  function showToast(text: string, tone: ToastMessage['tone'] = 'info'): void {
    engine.showToast(text, tone);
  }

  function setMode(mode: GameMode): void {
    engine.setMode(mode);
  }

  function setDifficulty(difficulty: DifficultyId): void {
    engine.setDifficulty(difficulty);
  }

  function setTrainingVariant(variant: TrainingVariant): void {
    engine.setTrainingVariant(variant);
  }

  function setCompetitionVariant(variant: CompetitionVariant): void {
    engine.setCompetitionVariant(variant);
  }

  function openModal(nextModal: ModalType): void {
    engine.openModal(nextModal);
  }

  function pauseActiveSession(): void {
    if (engine.getState().activeSession?.status === 'playing') {
      engine.navigate('math24');
    }
  }

  async function startNewSession(params?: {
    mode?: GameMode;
    difficulty?: DifficultyId;
    variant?: TrainingVariant | CompetitionVariant;
    customPuzzles?: PuzzleItem[];
    isTrial?: boolean;
  }): Promise<void> {
    await engine.startNewSession(params);
  }

  async function startTrialSession(difficulty: DifficultyId): Promise<void> {
    await engine.startTrialSession(difficulty);
  }

  async function resumeActiveSession(): Promise<void> {
    await engine.resumeActiveSession();
  }

  async function startTutorialSession(): Promise<void> {
    await engine.startTutorialSession();
  }

  async function startDailySession(date?: Date): Promise<void> {
    await engine.startDailySession(date);
  }

  async function startReviewSession(count = 3): Promise<boolean> {
    return engine.startReviewSession(count);
  }

  function pauseActiveSessionTimer(): void {
    engine.pauseActiveSessionTimer();
  }

  function resumeActiveSessionTimer(): void {
    engine.resumeActiveSessionTimer();
  }

  async function abandonActiveSession(): Promise<void> {
    await engine.abandonActiveSession();
  }

  async function practiceReviewPuzzle(record: ReviewPuzzleRecord): Promise<void> {
    await engine.practiceReviewPuzzle(record);
  }

  async function handleCardClick(cardId: string): Promise<void> {
    await engine.handleCardClick(cardId);
  }

  function handleOperatorClick(op: Operator): void {
    engine.handleOperatorClick(op);
  }

  function handleUndo(): void {
    engine.handleUndo();
  }

  function handleResetBoard(): void {
    engine.handleResetBoard();
  }

  function handleRequestHint(): void {
    engine.handleRequestHint();
  }

  function toggleAllSolutions(): void {
    engine.toggleAllSolutions();
  }

  async function handleSkipQuestion(): Promise<void> {
    await engine.handleSkipQuestion();
  }

  async function toggleBookmarkCurrentPuzzle(): Promise<void> {
    await engine.toggleBookmarkCurrentPuzzle();
  }

  async function removeReviewPuzzle(key: string): Promise<void> {
    await engine.removeReviewPuzzle(key);
  }

  async function goToNextQuestion(): Promise<void> {
    await engine.goToNextQuestion();
  }

  async function finishSession(timedOut = false): Promise<void> {
    await engine.finishSession(timedOut);
  }

  async function updateProfile(nickname: string, avatarId: AvatarId): Promise<void> {
    await engine.updateProfile(nickname, avatarId);
  }

  async function useStreakMakeup(): Promise<boolean> {
    return engine.useStreakMakeup();
  }

  async function updateSettings(partial: Partial<Omit<UserSettings, 'id'>>): Promise<void> {
    await engine.updateSettings(partial);
  }

  async function setTheme(themeId: ThemeId): Promise<void> {
    await engine.updateSettings({ themeId, eyeCareMode: isLightTheme(themeId) });
  }

  async function resetAllProgress(): Promise<void> {
    await engine.resetAllProgress();
    await Promise.all([
      useScienceStore().loadStats(),
      useWorldStore().loadStats(),
      useCosmosStore().loadStats(),
      useArcadeStore().loadStats(),
    ]);
  }

  return {
    state,
    ready,
    modal,
    selectedMode,
    selectedDifficulty,
    trainingVariant,
    competitionVariant,
    profile,
    settings,
    activeSession,
    lastCompletedSession,
    history,
    solvedPuzzles,
    reviewBank,
    achievements,
    mascotMood,
    toast,
    newlyUnlockedAchievementIds,
    setTheme,
    currentSolutions,
    activeHintBanner,
    hintHighlight,
    deadEndAt,
    showAllSolutions,
    unmasteredReviewCount,
    dueReviewCount: dueReviewCountValue,
    difficultyStats,
    init,
    destroy,
    showToast,
    setMode,
    setDifficulty,
    setTrainingVariant,
    setCompetitionVariant,
    openModal,
    pauseActiveSession,
    startNewSession,
    startTrialSession,
    resumeActiveSession,
    startTutorialSession,
    startDailySession,
    startReviewSession,
    pauseActiveSessionTimer,
    resumeActiveSessionTimer,
    abandonActiveSession,
    practiceReviewPuzzle,
    handleCardClick,
    handleOperatorClick,
    handleUndo,
    handleResetBoard,
    handleRequestHint,
    toggleAllSolutions,
    handleSkipQuestion,
    toggleBookmarkCurrentPuzzle,
    removeReviewPuzzle,
    goToNextQuestion,
    finishSession,
    updateProfile,
    useStreakMakeup,
    updateSettings,
    resetAllProgress,
  };
});
