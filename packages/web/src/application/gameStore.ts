import { evaluateNewAchievements } from '../core/game/achievements';
import {
  calculateQuestionPoints,
  createActiveSession,
  createInitialBoard,
  evaluateSessionGrade,
  resetBoard,
  selectCard,
  selectOperator,
  undoMove,
} from '../core/game/reducer';
import type {
  ActiveSession,
  AvatarId,
  CompetitionVariant,
  DifficultyStats,
  GameMode,
  QuestionRecord,
  RankGrade,
  ReviewPuzzleRecord,
  SessionHistoryRecord,
  SolvedPuzzleRecord,
  TrainingVariant,
  UnlockedAchievement,
  UserProfile,
  UserSettings,
} from '../core/game/types';
import type { DifficultyId } from '../core/math/difficulty';
import { formatOperatorSymbol, type Operator } from '../core/math/fraction';
import { createSinglePuzzleFromNumbers, generatePuzzleBatch, type PuzzleItem } from '../core/math/puzzleGenerator';
import { dailyPuzzleNumbers, TUTORIAL_PUZZLE_NUMBERS } from '../core/math/dailyPuzzle';
import { buildProgressiveHint, solve24, solveRemainingCards, type SolutionDetail } from '../core/math/solver';
// 朗读引擎按需加载移出首屏主包；设置先行记录，模块到达后补应用。
let narrationSettings: { enabled: boolean; style: string } | null = null;
function applyNarrationSettings(enabled: boolean, style: string): void {
  narrationSettings = { enabled, style };
  void import('../infrastructure/audio/narrator').then(({ narrator }) => {
    if (narrationSettings) {
      applyNarrationSettings(narrationSettings.enabled, narrationSettings.style as Parameters<typeof narrator.setStyle>[0]);
    }
  }).catch(() => undefined);
}
import { soundEngine } from '../infrastructure/audio/soundEngine';
import { createDefaultProfile, createDefaultSettings } from '../core/game/defaults';
import { shouldPlayCountdownTick } from '../core/game/countdown';
import { recordDailySolve, useStreakMakeup as applyStreakMakeup } from '../core/game/dailyGoal';
import { clearPuzzleStats } from '../core/puzzles/puzzleStats';
import { SCIENCE_EXPLORE_KEY } from '../core/science/exploreProgress';
import { LANDSCAPE_HINT_DISMISSED_KEY } from '../core/science/landscapeHint';
import {
  isMistakeRecord,
  normalizeReviewRecord,
  scheduleAfterCorrectReview,
  scheduleAfterWrongReview,
  scheduleNewMistake,
  sortReviewQueue,
} from '../core/game/mistakeReview';
import type { Math24Content } from '../core/ports/contentRepository';
import type { ActivityCacheRepository, GameRepositoryPort } from '../core/ports/gameRepository';

/** 对局存档防抖（第三批第 16 项）：高频点按后等这么久再写库，300–500ms 区间取 400ms。 */
export const ACTIVE_SESSION_SAVE_DEBOUNCE_MS = 400;

export type AppView = 'home' | 'math24' | 'game' | 'summary' | 'archive' | 'science' | 'world' | 'cosmos';
export type MascotMood = 'idle' | 'thinking' | 'happy' | 'encourage' | 'celebrate';
export type ModalType = 'none' | 'tutorial' | 'settings';

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'info' | 'success' | 'warning';
}

export interface AppState {
  ready: boolean;
  view: AppView;
  modal: ModalType;
  selectedMode: GameMode;
  selectedDifficulty: DifficultyId;
  trainingVariant: TrainingVariant;
  competitionVariant: CompetitionVariant;
  profile: UserProfile;
  settings: UserSettings;
  activeSession: ActiveSession | null;
  lastCompletedSession: SessionHistoryRecord | null;
  history: SessionHistoryRecord[];
  solvedPuzzles: SolvedPuzzleRecord[];
  reviewBank: ReviewPuzzleRecord[];
  achievements: UnlockedAchievement[];
  mascotMood: MascotMood;
  toast: ToastMessage | null;
  newlyUnlockedAchievementIds: string[];
  currentSolutions: SolutionDetail[];
  activeHintBanner: { title: string; message: string } | null;
  /** 第 10 项：提示高亮的两张牌（解法第一步）+ 当前提示级别；棋盘一变就清空。 */
  hintHighlight: { firstCardId: string; secondCardId: string; level: 1 | 2 | 3 } | null;
  /** 第 11 项：最近一次死路检出的时间戳；view 监听它把撤回按钮脉冲高亮一次。 */
  deadEndAt: number | null;
  showAllSolutions: boolean;
}

type Listener = (state: AppState) => void;
type CelebrateListener = (intensity: 'small' | 'big') => void;

const RANK_ORDER: Record<RankGrade, number> = { S: 4, A: 3, B: 2, C: 1 };

export class GameStore {
  private state: AppState;
  private listeners = new Set<Listener>();
  private celebrateListeners = new Set<CelebrateListener>();
  private readonly repo: GameRepositoryPort;
  private readonly cache: ActivityCacheRepository;
  private readonly content: Math24Content;
  private timerHandle: number | null = null;
  private lastTickAt = 0;
  private lastPersistedTickAt = 0;
  private toastTimer: number | null = null;
  private autoAdvanceTimer: number | null = null;
  private saveDebounceTimer: number | null = null;

  constructor(repo: GameRepositoryPort, cache: ActivityCacheRepository, content: Math24Content) {
    this.repo = repo;
    this.cache = cache;
    this.content = content;
    this.state = {
      ready: false,
      view: 'home',
      modal: 'none',
      selectedMode: 'training',
      selectedDifficulty: 'starter',
      trainingVariant: 'mission',
      competitionVariant: 'standard',
      profile: createDefaultProfile(),
      settings: createDefaultSettings(),
      activeSession: null,
      lastCompletedSession: null,
      history: [],
      solvedPuzzles: [],
      reviewBank: [],
      achievements: [],
      mascotMood: 'idle',
      toast: null,
      newlyUnlockedAchievementIds: [],
      currentSolutions: [],
      activeHintBanner: null,
      hintHighlight: null,
      deadEndAt: null,
      showAllSolutions: false,
    };
  }

  getState(): AppState {
    return this.state;
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  onCelebrate(listener: CelebrateListener): () => void {
    this.celebrateListeners.add(listener);
    return () => this.celebrateListeners.delete(listener);
  }

  private emit(): void {
    for (const listener of this.listeners) {
      listener(this.state);
    }
  }

  private triggerCelebrate(intensity: 'small' | 'big'): void {
    for (const listener of this.celebrateListeners) {
      listener(intensity);
    }
  }

  private patch(partial: Partial<AppState>): void {
    this.state = { ...this.state, ...partial };
    this.emit();
  }

  showToast(text: string, tone: ToastMessage['tone'] = 'info'): void {
    if (this.toastTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.toastTimer);
    }
    const toast: ToastMessage = { id: Date.now(), text, tone };
    this.patch({ toast });
    if (typeof window !== 'undefined') {
      this.toastTimer = window.setTimeout(() => {
        if (this.state.toast?.id === toast.id) {
          this.patch({ toast: null });
        }
      }, 3200);
    }
  }

  async init(): Promise<void> {
    const hydrated = await this.repo.hydrateAll();
    soundEngine.setEnabled(hydrated.settings.soundEnabled);
    applyNarrationSettings(hydrated.settings.narrationEnabled, hydrated.settings.narrationStyle);

    const active = hydrated.activeSession;
    let initialView: AppView = 'home';
    let currentSolutions: SolutionDetail[] = [];
    let activeHintBanner: { title: string; message: string } | null = null;

    if (active && active.status !== 'completed') {
      const currentPuzzle = active.puzzles[active.currentIndex];
      if (currentPuzzle) {
        currentSolutions = solve24(currentPuzzle.numbers, 12).solutions;
        const lvl = active.board.hintLevel;
        if (lvl !== 0 && currentSolutions[0]) {
          activeHintBanner = buildProgressiveHint(currentSolutions[0], lvl);
        }
      }
      if (active.status === 'playing') {
        initialView = 'game';
      }
    }

    this.patch({
      ready: true,
      view: initialView,
      profile: hydrated.profile,
      settings: hydrated.settings,
      activeSession: active,
      selectedMode: active?.mode ?? 'training',
      selectedDifficulty: active?.difficulty ?? 'starter',
      history: hydrated.history,
      solvedPuzzles: hydrated.solvedPuzzles,
      reviewBank: hydrated.reviewBank,
      achievements: hydrated.achievements,
      currentSolutions,
      activeHintBanner,
      mascotMood: initialView === 'game' ? 'happy' : 'idle',
    });

    if (initialView === 'game') {
      this.startTimerLoop();
      this.showToast('欢迎回来！已为你恢复上次的星际进度', 'success');
    }

    if (typeof window !== 'undefined') {
      window.addEventListener('visibilitychange', this.handleVisibilityChange);
      window.addEventListener('pagehide', this.flushActiveSessionSync);
    }
  }

  destroy(): void {
    this.stopTimerLoop();
    this.cancelPendingSave();
    if (typeof window !== 'undefined') {
      window.removeEventListener('visibilitychange', this.handleVisibilityChange);
      window.removeEventListener('pagehide', this.flushActiveSessionSync);
    }
  }

  private handleVisibilityChange = (): void => {
    if (document.visibilityState === 'hidden') {
      this.flushActiveSessionSync();
    } else if (this.state.view === 'game' && this.state.activeSession?.status === 'playing') {
      this.lastTickAt = performance.now();
    }
  };

  private flushActiveSessionSync = (): void => {
    this.cancelPendingSave();
    if (this.state.activeSession && this.state.activeSession.status !== 'completed') {
      void this.repo.saveActiveSession({
        ...this.state.activeSession,
        updatedAt: Date.now(),
      });
    }
  };

  /**
   * 第 16 项：高频点按的对局存档改为防抖写。
   * 防抖回调触发时写的是「触发时刻」的当前对局，而不是调用时刻的快照，
   * 所以即使期间已答完题 / 切了题 / 清了对局，也不会用旧快照覆盖新状态。
   */
  private scheduleSaveActiveSession(): void {
    if (typeof window === 'undefined') {
      // 非浏览器环境（单测）没有 window 定时器：直接写，避免静默丢存档。
      this.saveActiveSessionNow();
      return;
    }
    this.cancelPendingSave();
    this.saveDebounceTimer = window.setTimeout(() => {
      this.saveDebounceTimer = null;
      this.saveActiveSessionNow();
    }, ACTIVE_SESSION_SAVE_DEBOUNCE_MS);
  }

  private saveActiveSessionNow(): void {
    const session = this.state.activeSession;
    if (!session || session.status === 'completed') return;
    void this.repo.saveActiveSession({ ...session, updatedAt: Date.now() });
  }

  private cancelPendingSave(): void {
    if (this.saveDebounceTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.saveDebounceTimer);
    }
    this.saveDebounceTimer = null;
  }

  /**
   * 立即把当前对局写库一次（并取消待执行的防抖写）。供里程碑路径与单测使用：
   * 刷新/切页的真实路径是 pagehide → flushActiveSessionSync；单测用此方法
   * 显式落盘，不必等 400ms 防抖。
   */
  async flushSaveActiveSession(): Promise<void> {
    this.cancelPendingSave();
    const session = this.state.activeSession;
    if (!session || session.status === 'completed') return;
    await this.repo.saveActiveSession({ ...session, updatedAt: Date.now() });
  }

  getDifficultyStats(): DifficultyStats[] {
    return this.content.difficultyList.map((cfg) => {
      const uniqueSolved = this.state.solvedPuzzles.filter((p) => p.difficulty === cfg.id).length;
      const tierHistory = this.state.history.filter((h) => h.difficulty === cfg.id);
      const compHistory = tierHistory.filter((h) => h.mode === 'competition');
      let bestScore = 0;
      let bestRank: RankGrade | null = null;
      for (const rec of compHistory) {
        if (rec.score > bestScore) bestScore = rec.score;
        if (!bestRank || RANK_ORDER[rec.rank] > RANK_ORDER[bestRank]) {
          bestRank = rec.rank;
        }
      }
      return {
        difficulty: cfg.id,
        uniqueSolved,
        bestCompetitionScore: bestScore,
        bestCompetitionRank: bestRank,
        completedSessions: tierHistory.length,
      };
    });
  }

  setMode(mode: GameMode): void {
    soundEngine.playSelect();
    this.patch({ selectedMode: mode });
  }

  setDifficulty(difficulty: DifficultyId): void {
    soundEngine.playSelect();
    this.patch({ selectedDifficulty: difficulty });
  }

  setTrainingVariant(variant: TrainingVariant): void {
    soundEngine.playSelect();
    this.patch({ trainingVariant: variant });
  }

  setCompetitionVariant(variant: CompetitionVariant): void {
    soundEngine.playSelect();
    this.patch({ competitionVariant: variant });
  }

  openModal(modal: ModalType): void {
    this.patch({ modal });
  }

  navigate(view: AppView): void {
    this.clearAutoAdvance();
    if (view !== 'game' && this.state.activeSession?.status === 'playing') {
      // Auto-pause when navigating away from game so timer pauses cleanly and resumes later
      const paused: ActiveSession = {
        ...this.state.activeSession,
        status: 'paused',
        updatedAt: Date.now(),
      };
      this.stopTimerLoop();
      this.patch({ view, activeSession: paused, modal: 'none' });
      this.cancelPendingSave();
      void this.repo.saveActiveSession(paused);
      return;
    }
    this.patch({ view, modal: 'none' });
  }

  async startNewSession(params?: {
    mode?: GameMode;
    difficulty?: DifficultyId;
    variant?: TrainingVariant | CompetitionVariant;
    customPuzzles?: PuzzleItem[];
    /** 替换生成题库的首题（新手引导演示题用），其余题目保持不变。 */
    firstPuzzle?: PuzzleItem;
    /** 试一题单题局：不计入正式战绩。 */
    isTrial?: boolean;
  }): Promise<void> {
    this.clearAutoAdvance();
    const mode = params?.mode ?? this.state.selectedMode;
    const difficulty = params?.difficulty ?? this.state.selectedDifficulty;
    const variant =
      params?.variant ?? (mode === 'training' ? this.state.trainingVariant : this.state.competitionVariant);

    const cfg = this.content.difficultyMap[difficulty];
    const solvedSet = new Set(this.state.solvedPuzzles.map((p) => p.key));
    const recentKeys = await this.cache.loadRecentPuzzleKeys();

    let puzzles: PuzzleItem[];
    if (params?.customPuzzles && params.customPuzzles.length > 0) {
      puzzles = params.customPuzzles;
    } else {
      const batchSize =
        (mode === 'training' && variant === 'endless') || (mode === 'competition' && variant === 'blitz')
          ? 20
          : cfg.defaultQuestionCount;
      puzzles = generatePuzzleBatch(
        difficulty,
        batchSize,
        [...solvedSet, ...recentKeys[difficulty]],
        this.content.fractionPuzzles,
      );
      await this.cache.rememberServedPuzzles(
        difficulty,
        puzzles.map((p) => p.key),
      );
    }

    if (params?.firstPuzzle) {
      puzzles = [params.firstPuzzle, ...puzzles.slice(1)];
    }

    const session = createActiveSession(
      { mode, variant, difficulty, puzzles, isTrial: params?.isTrial },
      this.content.difficultyMap,
    );
    const first = session.puzzles[0]!;
    const currentSolutions = solve24(first.numbers, 12).solutions;

    this.cancelPendingSave();
    await this.repo.saveActiveSession(session);
    soundEngine.playMerge();

    this.patch({
      view: 'game',
      selectedMode: mode,
      selectedDifficulty: difficulty,
      activeSession: session,
      currentSolutions,
      activeHintBanner: null,
      hintHighlight: null,
      deadEndAt: null,
      showAllSolutions: false,
      mascotMood: 'idle',
      newlyUnlockedAchievementIds: [],
    });

    this.startTimerLoop();
  }

  async resumeActiveSession(): Promise<void> {
    const active = this.state.activeSession;
    if (!active || active.status === 'completed') return;

    const resumed: ActiveSession = {
      ...active,
      status: 'playing',
      updatedAt: Date.now(),
    };
    const currentPuzzle = resumed.puzzles[resumed.currentIndex];
    const currentSolutions = currentPuzzle ? solve24(currentPuzzle.numbers, 12).solutions : [];
    const resumedHintLevel = resumed.board.hintLevel;
    const activeHintBanner =
      resumedHintLevel !== 0 && currentSolutions[0]
        ? buildProgressiveHint(currentSolutions[0], resumedHintLevel)
        : null;
    // 恢复对局时按剩余牌重算提示高亮；算不出（死路）就不亮。
    const resumedRemaining =
      resumedHintLevel !== 0
        ? solveRemainingCards(resumed.board.cards.map((c) => ({ id: c.id, value: c.value })))
        : null;
    const hintHighlight =
      resumedRemaining && resumedHintLevel !== 0
        ? {
            firstCardId: resumedRemaining.firstStep.leftCardId,
            secondCardId: resumedRemaining.firstStep.rightCardId,
            level: resumedHintLevel as 1 | 2 | 3,
          }
        : null;
    // 第 11 项：恢复的棋盘若已是死路（剩 3 张以下且无解），恢复撤回脉冲。
    const resumedDeadEnd =
      resumed.board.cards.length < 4 &&
      resumed.board.questionStatus === 'solving' &&
      resumed.board.history.length > 0 &&
      solveRemainingCards(resumed.board.cards.map((c) => ({ id: c.id, value: c.value }))) === null
        ? Date.now()
        : null;

    this.cancelPendingSave();
    await this.repo.saveActiveSession(resumed);
    soundEngine.playSelect();

    this.patch({
      view: 'game',
      activeSession: resumed,
      currentSolutions,
      activeHintBanner,
      hintHighlight,
      deadEndAt: resumedDeadEnd,
      showAllSolutions: false,
      mascotMood: 'happy',
    });

    this.startTimerLoop();
  }

  /**
   * 新手引导开局：上手训练营闯关，首题固定为演示题 [8, 8, 4, 4]，
   * 其余 24 题照常从上手题库抽取（标准局共 25 题）。
   */
  async startTutorialSession(): Promise<void> {
    await this.startNewSession({
      mode: 'training',
      difficulty: 'starter',
      variant: 'mission',
      firstPuzzle: createSinglePuzzleFromNumbers(
        [...TUTORIAL_PUZZLE_NUMBERS] as [number, number, number, number],
        'starter',
      ),
    });
  }

  /** 每日一题：按日期固定选一道上手题，单题开局。 */
  async startDailySession(date: Date = new Date()): Promise<void> {
    const numbers = dailyPuzzleNumbers(date);
    const shuffled = [...numbers].sort(() => Math.random() - 0.5) as [number, number, number, number];
    await this.startNewSession({
      mode: 'training',
      difficulty: 'starter',
      variant: 'mission',
      customPuzzles: [createSinglePuzzleFromNumbers(shuffled, 'starter')],
    });
  }

  /**
   * 试一题：指定难度开一局单题（训练营闯关、1 题），不计入正式战绩。
   * 从该难度题库随机抽 1 题，避开已破题与最近做过的题；无可用题时不做任何事。
   */
  async startTrialSession(difficulty: DifficultyId): Promise<void> {
    const solvedSet = new Set(this.state.solvedPuzzles.map((p) => p.key));
    const recentKeys = await this.cache.loadRecentPuzzleKeys();
    const [puzzle] = generatePuzzleBatch(
      difficulty,
      1,
      [...solvedSet, ...recentKeys[difficulty]],
      this.content.fractionPuzzles,
    );
    if (!puzzle) return;
    await this.startNewSession({
      mode: 'training',
      difficulty,
      variant: 'mission',
      customPuzzles: [puzzle],
      isTrial: true,
    });
  }

  /**
   * 错题复习开局：取最多 count 道未掌握错题单局开练，到期在前（最早到期的先），
   * 未到期的排后补位；收藏排最后。没有可复习的错题时返回 false，且不开启新对局。
   */
  async startReviewSession(count = 3): Promise<boolean> {
    const queue = sortReviewQueue(this.state.reviewBank).slice(0, count);
    if (queue.length === 0) return false;
    const puzzles = queue.map((record) => createSinglePuzzleFromNumbers(record.numbers, record.difficulty));
    await this.startNewSession({
      mode: 'training',
      difficulty: puzzles[0]!.difficulty,
      variant: 'mission',
      customPuzzles: puzzles,
    });
    return true;
  }

  /**
   * 只停掉计时循环，不改对局状态：新手引导期间冻结计时，
   * 但棋盘仍可正常点卡、选符号（handleCardClick 只要求 status 为 playing）。
   */
  pauseActiveSessionTimer(): void {
    this.stopTimerLoop();
  }

  /**
   * 引导结束后恢复计时。仅当仍在对局页且对局进行中才重启，
   * 避免用户已切页离开后计时偷跑。
   */
  resumeActiveSessionTimer(): void {
    if (this.state.view === 'game' && this.state.activeSession?.status === 'playing') {
      this.startTimerLoop();
    }
  }

  async abandonActiveSession(): Promise<void> {
    this.stopTimerLoop();
    this.clearAutoAdvance();
    await this.repo.clearActiveSession();
    this.patch({
      activeSession: null,
      view: 'home',
      activeHintBanner: null,
      showAllSolutions: false,
    });
    this.showToast('已清除当前未完成的任务', 'info');
  }

  async practiceReviewPuzzle(record: ReviewPuzzleRecord): Promise<void> {
    const puzzle = createSinglePuzzleFromNumbers(record.numbers, record.difficulty);
    await this.startNewSession({
      mode: 'training',
      difficulty: record.difficulty,
      variant: 'mission',
      customPuzzles: [puzzle],
    });
    this.showToast('正在专攻收藏难题，加油拿下它！', 'info');
  }

  async handleCardClick(cardId: string): Promise<void> {
    const session = this.state.activeSession;
    if (!session || session.status !== 'playing') return;

    const usedOp = session.board.selectedOp ?? undefined;
    const outcome = selectCard(session.board, cardId);
    if (outcome.event === 'noop') return;

    const now = Date.now();
    let updatedSession: ActiveSession = {
      ...session,
      board: outcome.board,
      updatedAt: now,
    };

    if (outcome.event === 'selected' || outcome.event === 'deselected') {
      soundEngine.playSelect();
      this.patch({ activeSession: updatedSession, mascotMood: 'thinking' });
      this.scheduleSaveActiveSession();
      return;
    }

    if (outcome.event === 'invalid_div_zero') {
      soundEngine.playWrong();
      this.patch({ activeSession: updatedSession, mascotMood: 'encourage' });
      this.scheduleSaveActiveSession();
      return;
    }

    if (outcome.event === 'merged') {
      soundEngine.playMerge(usedOp);
      // 第 11 项：每次融合后对剩余牌跑一次求解器；无解时立即提醒，不自动撤回。
      const remaining = solveRemainingCards(updatedSession.board.cards.map((c) => ({ id: c.id, value: c.value })));
      if (remaining === null) {
        const deadEndSession: ActiveSession = {
          ...updatedSession,
          board: { ...updatedSession.board, feedbackText: '这条路走不通，撤回一步试试' },
        };
        this.patch({
          activeSession: deadEndSession,
          hintHighlight: null,
          deadEndAt: Date.now(),
          mascotMood: 'encourage',
        });
        this.scheduleSaveActiveSession();
        return;
      }
      this.patch({
        activeSession: updatedSession,
        hintHighlight: null,
        deadEndAt: null,
        mascotMood: 'thinking',
      });
      this.scheduleSaveActiveSession();
      return;
    }

    if (outcome.event === 'wrong') {
      soundEngine.playWrong();
      // 只剩一张牌且不等于 24：同样无路可走，脉冲撤回按钮（文案本身已提示撤回）。
      this.patch({
        activeSession: updatedSession,
        hintHighlight: null,
        deadEndAt: Date.now(),
        mascotMood: 'encourage',
      });
      this.scheduleSaveActiveSession();
      return;
    }

    if (outcome.event === 'solved') {
      await this.handleQuestionSolved(updatedSession);
    }
  }

  handleOperatorClick(op: Operator): void {
    const session = this.state.activeSession;
    if (!session || session.status !== 'playing') return;

    const nextBoard = selectOperator(session.board, op);
    if (nextBoard.selectedOp === op) {
      soundEngine.playOperator(op);
    } else {
      soundEngine.playWrong();
    }
    const updated: ActiveSession = {
      ...session,
      board: nextBoard,
      updatedAt: Date.now(),
    };
    this.patch({ activeSession: updated, mascotMood: 'thinking' });
    this.scheduleSaveActiveSession();
  }

  handleUndo(): void {
    const session = this.state.activeSession;
    if (!session || session.status !== 'playing') return;
    if (session.board.history.length === 0) return;

    soundEngine.playUndo();
    const updated: ActiveSession = {
      ...session,
      board: undoMove(session.board),
      updatedAt: Date.now(),
    };
    this.patch({ activeSession: updated, hintHighlight: null, deadEndAt: null, mascotMood: 'idle' });
    this.scheduleSaveActiveSession();
  }

  handleResetBoard(): void {
    const session = this.state.activeSession;
    if (!session || session.status !== 'playing') return;
    const puzzle = session.puzzles[session.currentIndex];
    if (!puzzle) return;

    soundEngine.playUndo();
    const updated: ActiveSession = {
      ...session,
      board: resetBoard(puzzle, session.board.hintLevel),
      updatedAt: Date.now(),
    };
    this.patch({ activeSession: updated, hintHighlight: null, deadEndAt: null, mascotMood: 'idle' });
    this.scheduleSaveActiveSession();
  }

  handleRequestHint(): void {
    const session = this.state.activeSession;
    if (!session || session.status !== 'playing') return;
    if (session.board.questionStatus === 'solved' || session.board.questionStatus === 'skipped') {
      return;
    }

    const cfg = this.content.difficultyMap[session.difficulty];
    if (
      session.mode === 'competition' &&
      session.hintsUsedTotal >= cfg.competitionHintLimit &&
      session.board.hintLevel === 0
    ) {
      soundEngine.playWrong();
      this.showToast(`本场「${cfg.label}」比赛仅限使用 ${cfg.competitionHintLimit} 次紧急提示哦！`, 'warning');
      return;
    }

    const nextLevel = Math.min(3, session.board.hintLevel + 1) as 1 | 2 | 3;
    const isNewHint = nextLevel > session.board.hintLevel;

    // 第 10 项：提示按“当前剩余牌”算第一步（原题解法的第一步可能已被融掉），
    // 高亮解法第一步的两张牌：1 级只亮牌，2 级加序号徽标，3 级给第一步算式 + 高亮。
    const remaining = solveRemainingCards(session.board.cards.map((c) => ({ id: c.id, value: c.value })));
    let hint: { title: string; message: string };
    let hintHighlight: AppState['hintHighlight'];
    if (remaining) {
      const step = remaining.firstStep;
      const opSym = formatOperatorSymbol(step.op);
      if (nextLevel === 3) {
        hint = {
          title: '星际提示 · 第 1 步',
          message: `先算：${step.leftText} ${opSym} ${step.rightText} = ${step.resultText}，再继续合成 24`,
        };
      } else if (nextLevel === 2) {
        hint = {
          title: '星际提示 · 第 1 步',
          message: '按 ① → ② 的顺序，先算这两张亮起的牌',
        };
      } else {
        hint = {
          title: '星际提示 · 第 1 步',
          message: '先算这两张亮起的牌，再继续合成 24',
        };
      }
      hintHighlight = { firstCardId: step.leftCardId, secondCardId: step.rightCardId, level: nextLevel };
    } else {
      // 剩余牌已无解（死路）：沿用原题提示文案，不高亮（死路提醒由第 11 项负责）。
      const bestSolution = this.state.currentSolutions[0];
      if (!bestSolution) return;
      hint = buildProgressiveHint(bestSolution, nextLevel);
      hintHighlight = null;
    }

    soundEngine.playSelect();
    const updated: ActiveSession = {
      ...session,
      hintsUsedTotal: isNewHint ? session.hintsUsedTotal + 1 : session.hintsUsedTotal,
      board: {
        ...session.board,
        hintLevel: nextLevel,
        feedbackText: `${hint.title}：${hint.message}`,
      },
      updatedAt: Date.now(),
    };

    this.patch({
      activeSession: updated,
      activeHintBanner: hint,
      hintHighlight,
      mascotMood: 'happy',
    });
    this.scheduleSaveActiveSession();
  }

  toggleAllSolutions(): void {
    this.patch({ showAllSolutions: !this.state.showAllSolutions });
  }

  async handleSkipQuestion(): Promise<void> {
    const session = this.state.activeSession;
    if (!session || session.status !== 'playing') return;
    if (session.board.questionStatus === 'solved' || session.board.questionStatus === 'skipped') {
      return;
    }
    const puzzle = session.puzzles[session.currentIndex];
    if (!puzzle) return;

    soundEngine.playUndo();
    const now = Date.now();
    const record: QuestionRecord = {
      puzzleKey: puzzle.key,
      numbers: puzzle.numbers,
      difficulty: puzzle.difficulty,
      outcome: 'skipped',
      userExpression: '',
      bestExpression: puzzle.bestExpression,
      elapsedMs: session.questionElapsedMs,
      hintsUsed: session.board.hintLevel,
      pointsEarned: 0,
      requiresFraction: puzzle.requiresFraction,
    };

    const updated: ActiveSession = {
      ...session,
      combo: 0,
      results: [...session.results, record],
      board: {
        ...session.board,
        selectedCardId: null,
        selectedOp: null,
        questionStatus: 'skipped',
        // 试一题不进错题本：只给参考解法，不写“已加入错题本”。
        feedbackText: session.isTrial
          ? `这题先放一放，参考解法：${puzzle.bestExpression} = 24`
          : `已加入错题本！参考解法：${puzzle.bestExpression} = 24`,
      },
      updatedAt: now,
    };

    if (!session.isTrial) {
      await this.upsertReviewPuzzle(puzzle, 'skipped');
    }
    this.cancelPendingSave();
    await this.repo.saveActiveSession(updated);

    this.patch({
      activeSession: updated,
      hintHighlight: null,
      deadEndAt: null,
      mascotMood: 'encourage',
      showAllSolutions: true,
    });
  }

  async toggleBookmarkCurrentPuzzle(): Promise<void> {
    const session = this.state.activeSession;
    if (!session) return;
    const puzzle = session.puzzles[session.currentIndex];
    if (!puzzle) return;

    const existingBookmark = this.state.reviewBank.find((r) => r.key === puzzle.key && r.reason === 'bookmark');
    if (existingBookmark) {
      await this.repo.deleteReviewPuzzle(puzzle.key);
      this.patch({
        reviewBank: this.state.reviewBank.filter((r) => r.key !== puzzle.key),
      });
      this.showToast('已从我的收藏移除', 'info');
    } else {
      await this.upsertReviewPuzzle(puzzle, 'bookmark');
      this.showToast('已加入我的收藏', 'success');
    }
  }

  async removeReviewPuzzle(key: string): Promise<void> {
    await this.repo.deleteReviewPuzzle(key);
    this.patch({
      reviewBank: this.state.reviewBank.filter((r) => r.key !== key),
    });
  }

  private async upsertReviewPuzzle(puzzle: PuzzleItem, reason: ReviewPuzzleRecord['reason']): Promise<void> {
    const now = Date.now();
    const existingRaw = this.state.reviewBank.find((r) => r.key === puzzle.key);
    const existing = existingRaw ? normalizeReviewRecord(existingRaw) : null;
    let nextRecord: ReviewPuzzleRecord;
    if (!existing) {
      const base: ReviewPuzzleRecord = {
        key: puzzle.key,
        numbers: puzzle.numbers,
        difficulty: puzzle.difficulty,
        bestExpression: puzzle.bestExpression,
        requiresFraction: puzzle.requiresFraction,
        reason,
        attempts: 1,
        mastered: false,
        addedAt: now,
        updatedAt: now,
        nextReviewAt: null,
        correctReviews: 0,
      };
      // 错题首次入本：首次复习定在 +1 天；收藏不参与间隔复习。
      nextRecord = reason === 'bookmark' ? base : scheduleNewMistake(base, now);
    } else {
      const nextReason = existing.reason === 'bookmark' ? 'bookmark' : reason;
      const bumped: ReviewPuzzleRecord = {
        ...existing,
        reason: nextReason,
        attempts: existing.attempts + 1,
        updatedAt: now,
      };
      // 再次答错（跳过/超时）把间隔重置为 +1 天；收藏只改收藏态，不排期。
      nextRecord =
        nextReason === 'bookmark'
          ? { ...bumped, mastered: false, nextReviewAt: null }
          : scheduleAfterWrongReview(bumped, now);
    }

    await this.repo.saveReviewPuzzle(nextRecord);
    const nextList = [nextRecord, ...this.state.reviewBank.filter((r) => r.key !== puzzle.key)];
    this.patch({ reviewBank: nextList });
  }

  private async handleQuestionSolved(session: ActiveSession): Promise<void> {
    const puzzle = session.puzzles[session.currentIndex];
    if (!puzzle) return;

    const now = Date.now();
    const nextCombo = session.combo + 1;
    const nextMaxCombo = Math.max(session.maxCombo, nextCombo);
    const points = calculateQuestionPoints(
      {
        difficulty: session.difficulty,
        elapsedMs: session.questionElapsedMs,
        hintsUsed: session.board.hintLevel,
        comboAfterSolve: nextCombo,
        mode: session.mode,
      },
      this.content.difficultyMap,
    );

    const record: QuestionRecord = {
      puzzleKey: puzzle.key,
      numbers: puzzle.numbers,
      difficulty: puzzle.difficulty,
      outcome: 'solved',
      userExpression: session.board.lastExpression,
      bestExpression: puzzle.bestExpression,
      elapsedMs: session.questionElapsedMs,
      hintsUsed: session.board.hintLevel,
      pointsEarned: points,
      requiresFraction: puzzle.requiresFraction,
    };

    const updatedSession: ActiveSession = {
      ...session,
      score: session.score + points,
      combo: nextCombo,
      maxCombo: nextMaxCombo,
      results: [...session.results, record],
      updatedAt: now,
    };

    // 试一题不计入正式战绩：只保存本局进度（结算时即清掉），
    // 跳过 profile / 已破题 / 错题本 / 勋章的全部写入。
    if (session.isTrial) {
      this.cancelPendingSave();
      await this.repo.saveActiveSession(updatedSession);
      soundEngine.playSolved();
      this.triggerCelebrate('small');
      this.patch({ activeSession: updatedSession, mascotMood: 'celebrate' });
    } else {
      // Update profile metrics immediately and persist
      const prevProfile = this.state.profile;
      const baseProfile: UserProfile = {
        ...prevProfile,
        xp: prevProfile.xp + Math.max(10, Math.round(points / 4)),
        totalSolved: prevProfile.totalSolved + 1,
        bestCombo: Math.max(prevProfile.bestCombo, nextMaxCombo),
        fractionSolvedCount: prevProfile.fractionSolvedCount + (puzzle.requiresFraction ? 1 : 0),
        fastestSolveMs:
          prevProfile.fastestSolveMs === null
            ? session.questionElapsedMs
            : Math.min(prevProfile.fastestSolveMs, session.questionElapsedMs),
        updatedAt: now,
      };

      // 每日目标与连续打卡：今日计数 +1，连续天数按昨天是否做题推进或断签留补签。
      const daily = recordDailySolve(baseProfile);
      const updatedProfile = daily.profile;

      // Update solved puzzles set
      const existingSolved = this.state.solvedPuzzles.find((s) => s.key === puzzle.key);
      const solvedRecord: SolvedPuzzleRecord = existingSolved
        ? {
            ...existingSolved,
            solvedCount: existingSolved.solvedCount + 1,
            bestTimeMs: Math.min(existingSolved.bestTimeMs, session.questionElapsedMs),
            lastSolvedAt: now,
          }
        : {
            key: puzzle.key,
            difficulty: puzzle.difficulty,
            solvedCount: 1,
            bestTimeMs: session.questionElapsedMs,
            lastSolvedAt: now,
          };
      const nextSolvedList = [...this.state.solvedPuzzles.filter((s) => s.key !== puzzle.key), solvedRecord];

      // 错题本联动：答对错题按间隔复习排期（第 1 次答对 → 3 天后再复习一次，
      // 第 2 次答对才算掌握）；收藏答对仍直接标记已攻克。
      let nextReviewBank = this.state.reviewBank;
      let reviewToast: string | null = null;
      const reviewItem = this.state.reviewBank.find((r) => r.key === puzzle.key);
      if (reviewItem && !reviewItem.mastered) {
        const normalized = normalizeReviewRecord(reviewItem);
        const nextItem = isMistakeRecord(normalized)
          ? scheduleAfterCorrectReview(normalized, now)
          : { ...normalized, mastered: true, updatedAt: now };
        await this.repo.saveReviewPuzzle(nextItem);
        nextReviewBank = this.state.reviewBank.map((r) => (r.key === puzzle.key ? nextItem : r));
        if (isMistakeRecord(normalized)) {
          reviewToast = nextItem.mastered ? '这道错题攻克啦！' : '答对了！3 天后再复习一次';
        }
      }

      this.cancelPendingSave();
      await Promise.all([
        this.repo.saveActiveSession(updatedSession),
        this.repo.saveProfile(updatedProfile),
        this.repo.saveSolvedPuzzle(solvedRecord),
      ]);

      soundEngine.playSolved();
      this.triggerCelebrate('small');

      this.patch({
        activeSession: updatedSession,
        hintHighlight: null,
        deadEndAt: null,
        profile: updatedProfile,
        solvedPuzzles: nextSolvedList,
        reviewBank: nextReviewBank,
        mascotMood: 'celebrate',
      });

      // 做满当日目标：小庆祝已在上面触发，这里再给一句到场祝贺（只庆祝到场）。
      if (reviewToast) {
        this.showToast(reviewToast, 'success');
      }
      if (daily.goalReached) {
        this.showToast(`今日目标完成！连续打卡 ${updatedProfile.streakDays} 天`, 'success');
      }

      await this.checkAndUnlockAchievements({
        lastQuestionSolvedMs: session.questionElapsedMs,
        lastQuestionRequiresFraction: puzzle.requiresFraction,
      });
    }
    // Optional auto-advance if user enabled it in settings
    if (this.state.settings.autoAdvance && typeof window !== 'undefined') {
      this.clearAutoAdvance();
      this.autoAdvanceTimer = window.setTimeout(() => {
        void this.goToNextQuestion();
      }, 1500);
    }
  }

  async goToNextQuestion(): Promise<void> {
    this.clearAutoAdvance();
    const session = this.state.activeSession;
    if (!session || session.status !== 'playing') return;

    const isEndlessOrBlitz =
      (session.mode === 'training' && session.variant === 'endless') ||
      (session.mode === 'competition' && session.variant === 'blitz');

    const nextIndex = session.currentIndex + 1;

    if (nextIndex >= session.puzzles.length) {
      if (isEndlessOrBlitz) {
        // Append another batch seamlessly!
        const recentKeys = await this.cache.loadRecentPuzzleKeys();
        const exclude = new Set([...this.state.solvedPuzzles.map((s) => s.key), ...session.puzzles.map((p) => p.key)]);
        const more = generatePuzzleBatch(
          session.difficulty,
          15,
          [...exclude, ...recentKeys[session.difficulty]],
          this.content.fractionPuzzles,
        );
        await this.cache.rememberServedPuzzles(
          session.difficulty,
          more.map((p) => p.key),
        );
        session.puzzles = [...session.puzzles, ...more];
      } else {
        await this.finishSession();
        return;
      }
    }

    const nextPuzzle = session.puzzles[nextIndex]!;
    const nextSolutions = solve24(nextPuzzle.numbers, 12).solutions;

    const updated: ActiveSession = {
      ...session,
      currentIndex: nextIndex,
      board: createInitialBoard(nextPuzzle),
      questionElapsedMs: 0,
      updatedAt: Date.now(),
    };

    this.cancelPendingSave();
    await this.repo.saveActiveSession(updated);
    soundEngine.playSelect();

    this.patch({
      activeSession: updated,
      currentSolutions: nextSolutions,
      activeHintBanner: null,
      hintHighlight: null,
      deadEndAt: null,
      showAllSolutions: false,
      mascotMood: 'idle',
    });
  }

  async finishSession(timedOut = false): Promise<void> {
    this.stopTimerLoop();
    this.clearAutoAdvance();

    const session = this.state.activeSession;
    if (!session) return;

    const now = Date.now();
    const finalResults = [...session.results];

    // If timed out mid-question, log the current question as timeout and save to review bank
    if (timedOut && session.board.questionStatus !== 'solved' && session.board.questionStatus !== 'skipped') {
      const currentPuzzle = session.puzzles[session.currentIndex];
      if (currentPuzzle) {
        finalResults.push({
          puzzleKey: currentPuzzle.key,
          numbers: currentPuzzle.numbers,
          difficulty: currentPuzzle.difficulty,
          outcome: 'timeout',
          userExpression: '',
          bestExpression: currentPuzzle.bestExpression,
          elapsedMs: session.questionElapsedMs,
          hintsUsed: session.board.hintLevel,
          pointsEarned: 0,
          requiresFraction: currentPuzzle.requiresFraction,
        });
        await this.upsertReviewPuzzle(currentPuzzle, 'timeout');
      }
    }

    const totalQuestions =
      session.variant === 'endless' || session.variant === 'blitz'
        ? Math.max(1, finalResults.length)
        : session.puzzles.length;

    const solvedCount = finalResults.filter((r) => r.outcome === 'solved').length;
    const skippedCount = finalResults.length - solvedCount;
    const { stars, rank } = evaluateSessionGrade({
      results: finalResults,
      totalQuestions,
      hintsUsedTotal: session.hintsUsedTotal,
    });

    const historyRecord: SessionHistoryRecord = {
      sessionId: session.sessionId,
      mode: session.mode,
      variant: session.variant,
      difficulty: session.difficulty,
      completedAt: now,
      totalQuestions,
      solvedCount,
      skippedCount,
      score: session.score,
      maxCombo: session.maxCombo,
      totalElapsedMs: session.totalElapsedMs,
      starsEarned: stars,
      rank,
      hintsUsedTotal: session.hintsUsedTotal,
      results: finalResults,
    };

    // 试一题不计入正式战绩：不写历史战绩、不加星星、不解锁勋章，
    // 只清掉进行中的存档，把带 isTrial 标记的结算记录留在内存里供结算页展示 verdict。
    // 庆祝也降级为小庆祝，不放整局 fanfare。
    if (session.isTrial) {
      await this.repo.clearActiveSession();
      this.triggerCelebrate('small');
      this.patch({
        view: 'summary',
        activeSession: null,
        lastCompletedSession: { ...historyRecord, isTrial: true },
        mascotMood: 'celebrate',
        activeHintBanner: null,
        showAllSolutions: false,
      });
      return;
    }

    const updatedProfile: UserProfile = {
      ...this.state.profile,
      totalStars: this.state.profile.totalStars + stars,
      totalMatches: this.state.profile.totalMatches + (session.mode === 'competition' ? 1 : 0),
      updatedAt: now,
    };

    await Promise.all([
      this.repo.addSessionHistory(historyRecord),
      this.repo.saveProfile(updatedProfile),
      this.repo.clearActiveSession(),
    ]);

    const nextHistory = [historyRecord, ...this.state.history];

    soundEngine.playFanfare();
    this.triggerCelebrate('big');

    this.patch({
      view: 'summary',
      activeSession: null,
      lastCompletedSession: historyRecord,
      profile: updatedProfile,
      history: nextHistory,
      mascotMood: 'celebrate',
      activeHintBanner: null,
      showAllSolutions: false,
    });

    await this.checkAndUnlockAchievements({ lastSession: historyRecord });
  }

  private async checkAndUnlockAchievements(extra: {
    lastSession?: SessionHistoryRecord;
    lastQuestionSolvedMs?: number;
    lastQuestionRequiresFraction?: boolean;
  }): Promise<void> {
    const already = new Set(this.state.achievements.map((a) => a.id));
    const newly = evaluateNewAchievements({
      alreadyUnlocked: already,
      profile: this.state.profile,
      difficultyStats: this.getDifficultyStats(),
      ...extra,
    });

    if (newly.length === 0) return;

    const now = Date.now();
    const added: UnlockedAchievement[] = newly.map((id) => ({ id, unlockedAt: now }));
    await Promise.all(added.map((a) => this.repo.saveAchievement(a)));

    this.patch({
      achievements: [...this.state.achievements, ...added],
      newlyUnlockedAchievementIds: [...this.state.newlyUnlockedAchievementIds, ...newly],
    });
    this.showToast('解锁新宇宙勋章！快去成长档案看看吧', 'success');
  }

  async updateProfile(nickname: string, avatarId: AvatarId): Promise<void> {
    const trimmed = nickname.trim().slice(0, 12) || '星际小船长';
    const updated: UserProfile = {
      ...this.state.profile,
      nickname: trimmed,
      avatarId,
      updatedAt: Date.now(),
    };
    // 乐观更新：立即刷新界面并关闭弹窗，避免 IndexedDB 写入慢或异常导致按钮看似无响应
    this.patch({ profile: updated, modal: 'none' });
    this.showToast('宇航员档案已更新', 'success');
    try {
      await this.repo.saveProfile(updated);
    } catch (err) {
      console.error('Failed to persist profile:', err);
      this.showToast('档案已生效，但本地持久化失败，请检查浏览器存储权限', 'warning');
    }
  }

  /**
   * 断签补签：用掉唯一一次补签机会，把连续天数接回断签前 +1。
   * 没有可用补签机会时返回 false，不做任何改动。
   */
  async useStreakMakeup(): Promise<boolean> {
    const restored = applyStreakMakeup(this.state.profile);
    if (!restored) return false;
    // 乐观更新：立即刷新界面，避免 IndexedDB 写入慢导致按钮看似无响应
    this.patch({ profile: restored });
    this.showToast(`补签成功！连续打卡恢复到 ${restored.streakDays} 天`, 'success');
    try {
      await this.repo.saveProfile(restored);
    } catch (err) {
      console.error('Failed to persist profile:', err);
      this.showToast('补签已生效，但本地持久化失败，请检查浏览器存储权限', 'warning');
    }
    return true;
  }

  async updateSettings(partial: Partial<Omit<UserSettings, 'id'>>): Promise<void> {
    const updated: UserSettings = {
      ...this.state.settings,
      ...partial,
    };
    soundEngine.setEnabled(updated.soundEnabled);
    // 讲解语音与全局音效解绑：各自只跟随自己的开关。
    applyNarrationSettings(updated.narrationEnabled, updated.narrationStyle);
    await this.repo.saveSettings(updated);
    this.patch({ settings: updated });
  }

  async resetAllProgress(): Promise<void> {
    this.stopTimerLoop();
    this.clearAutoAdvance();
    await this.cache.clearRecentPuzzleKeys();
    // 思维动画馆听讲统计（localStorage）随全部数据一起清空。
    clearPuzzleStats();
    // 科普探索进度（localStorage）随全部数据一起清空。
    try {
      localStorage.removeItem(SCIENCE_EXPLORE_KEY);
      localStorage.removeItem(LANDSCAPE_HINT_DISMISSED_KEY);
    } catch {
      // 存储不可用时忽略。
    }
    const fresh = await this.repo.resetAllData();
    soundEngine.setEnabled(fresh.settings.soundEnabled);
    applyNarrationSettings(fresh.settings.narrationEnabled, fresh.settings.narrationStyle);
    this.patch({
      view: 'home',
      modal: 'none',
      profile: fresh.profile,
      settings: fresh.settings,
      activeSession: null,
      lastCompletedSession: null,
      history: [],
      solvedPuzzles: [],
      reviewBank: [],
      achievements: [],
      newlyUnlockedAchievementIds: [],
      activeHintBanner: null,
    });
    this.showToast('所有本地存档已清空重置', 'info');
  }

  private clearAutoAdvance(): void {
    if (this.autoAdvanceTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.autoAdvanceTimer);
      this.autoAdvanceTimer = null;
    }
  }

  private startTimerLoop(): void {
    this.stopTimerLoop();
    if (typeof window === 'undefined') return;
    this.lastTickAt = performance.now();
    this.lastPersistedTickAt = this.lastTickAt;

    this.timerHandle = window.setInterval(() => {
      const session = this.state.activeSession;
      if (!session || session.status !== 'playing' || this.state.view !== 'game') {
        return;
      }
      if (document.visibilityState === 'hidden') return;

      const nowPerf = performance.now();
      const delta = Math.min(1000, Math.max(0, Math.round(nowPerf - this.lastTickAt)));
      this.lastTickAt = nowPerf;

      // Pause clock while viewing solved/skipped celebration banner
      if (session.board.questionStatus === 'solved' || session.board.questionStatus === 'skipped') {
        return;
      }

      const nextTotal = session.totalElapsedMs + delta;
      const nextQuestion = session.questionElapsedMs + delta;

      // Competition countdown check
      if (session.timeLimitMs !== null) {
        const prevRemainingSec = Math.ceil((session.timeLimitMs - session.totalElapsedMs) / 1000);
        const nextRemainingSec = Math.ceil((session.timeLimitMs - nextTotal) / 1000);

        // 倒计时分级 tick（第 15 项）：30 秒起每 2 秒一声，10 秒起每秒一声；
        // 30 秒以上不响，避免整局滴答不停。
        if (shouldPlayCountdownTick(prevRemainingSec, nextRemainingSec)) {
          soundEngine.playTick();
        }

        if (nextTotal >= session.timeLimitMs) {
          const clamped: ActiveSession = {
            ...session,
            totalElapsedMs: session.timeLimitMs,
            questionElapsedMs: nextQuestion,
            updatedAt: Date.now(),
          };
          this.patch({ activeSession: clamped });
          void this.finishSession(true);
          return;
        }
      }

      const updated: ActiveSession = {
        ...session,
        totalElapsedMs: nextTotal,
        questionElapsedMs: nextQuestion,
      };

      this.patch({ activeSession: updated });

      // Persist elapsed clock to IndexedDB every 1.5s without hammering writes
      if (nowPerf - this.lastPersistedTickAt >= 1500) {
        this.lastPersistedTickAt = nowPerf;
        void this.repo.saveActiveSession({ ...updated, updatedAt: Date.now() });
      }
    }, 250);
  }

  private stopTimerLoop(): void {
    if (this.timerHandle !== null && typeof window !== 'undefined') {
      window.clearInterval(this.timerHandle);
      this.timerHandle = null;
    }
  }
}
