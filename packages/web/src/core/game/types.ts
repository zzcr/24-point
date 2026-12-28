import type { DifficultyId } from '../math/difficulty';
import type { FractionData, Operator } from '../math/fraction';
import type { PuzzleItem } from '../math/puzzleGenerator';
import type { FontSizeId } from './fontSize';
import type { NarrationStyleId } from './narrationStyle';
import type { ThemeId } from './theme';

export type { NarrationStyleId };
export type GameMode = 'training' | 'competition';
export type TrainingVariant = 'mission' | 'endless';
export type CompetitionVariant = 'standard' | 'blitz';
export type AvatarId = 'astronaut' | 'bunny' | 'cat' | 'bear';
export type RankGrade = 'S' | 'A' | 'B' | 'C';

export interface CardNode {
  id: string;
  value: FractionData;
  expr: string;
  isOriginal: boolean;
  colorIndex: number;
  justMerged?: boolean;
}

export interface BoardSnapshot {
  cards: CardNode[];
  stepsLog: string[];
}

export type QuestionStatus = 'solving' | 'solved' | 'wrong' | 'skipped';

export interface BoardState {
  cards: CardNode[];
  selectedCardId: string | null;
  selectedOp: Operator | null;
  history: BoardSnapshot[];
  stepsLog: string[];
  hintLevel: 0 | 1 | 2 | 3;
  questionStatus: QuestionStatus;
  feedbackText: string;
  lastExpression: string;
}

export interface QuestionRecord {
  puzzleKey: string;
  numbers: [number, number, number, number];
  difficulty: DifficultyId;
  outcome: 'solved' | 'skipped' | 'timeout';
  userExpression: string;
  bestExpression: string;
  elapsedMs: number;
  hintsUsed: number;
  pointsEarned: number;
  requiresFraction: boolean;
}

export interface ActiveSession {
  id: 'current';
  sessionId: string;
  mode: GameMode;
  variant: TrainingVariant | CompetitionVariant;
  difficulty: DifficultyId;
  status: 'playing' | 'paused' | 'completed';
  puzzles: PuzzleItem[];
  currentIndex: number;
  board: BoardState;
  timeLimitMs: number | null;
  totalElapsedMs: number;
  questionElapsedMs: number;
  score: number;
  combo: number;
  maxCombo: number;
  hintsUsedTotal: number;
  results: QuestionRecord[];
  startedAt: number;
  updatedAt: number;
  /**
   * 试一题单题局：不计入正式战绩（不写 profile / 错题本 / 历史战绩 / 勋章）。
   * 仅内存 + 进行中的 active_session 存档里带此标记，结算时即清掉。
   */
  isTrial?: boolean;
}

export interface SessionHistoryRecord {
  sessionId: string;
  mode: GameMode;
  variant: TrainingVariant | CompetitionVariant;
  difficulty: DifficultyId;
  completedAt: number;
  totalQuestions: number;
  solvedCount: number;
  skippedCount: number;
  score: number;
  maxCombo: number;
  totalElapsedMs: number;
  starsEarned: number;
  rank: RankGrade;
  hintsUsedTotal: number;
  results: QuestionRecord[];
  /** 试一题结算记录：只留在内存里展示 verdict，不写入历史战绩。 */
  isTrial?: boolean;
}

export interface UserProfile {
  id: 'default';
  nickname: string;
  avatarId: AvatarId;
  xp: number;
  totalStars: number;
  totalSolved: number;
  totalMatches: number;
  bestCombo: number;
  fractionSolvedCount: number;
  fastestSolveMs: number | null;
  /** 最近一次做题的本地日期（YYYY-MM-DD），用于连续打卡。 */
  lastActiveDate: string | null;
  /**
   * 最近 14 天内打卡过的本地日期（YYYY-MM-DD，升序）。
   * 打卡 = 当天至少做对 1 道 24 点题；由 recordDailySolve 维护，
   * 老存档归一化时用 lastActiveDate 补 1 条。家长报告页“本周打卡”用它算。
   */
  activeDates: string[];
  /** 连续打卡天数。 */
  streakDays: number;
  /** 每日目标题数，默认 5。 */
  dailyGoal: number;
  /** 今日已做题数的归属日期（YYYY-MM-DD）。 */
  todayDate: string | null;
  /** 今日已做题数。 */
  todaySolved: number;
  /** 断签后是否还有一次补签机会。 */
  makeupAvailable: boolean;
  /** 断签前的连续天数，补签时用于恢复。 */
  streakBeforeBreak: number;
  createdAt: number;
  updatedAt: number;
}

export interface UserSettings {
  id: 'default';
  soundEnabled: boolean;
  /**
   * 思维动画讲解语音开关，默认开。与全局音效 soundEnabled 独立：
   * 关音效不关讲解语音，关讲解语音也不关其他音效。
   * 老存档缺失该字段时归一化为 true（IndexedDB 仍为 v4，仅字段加法）。
   */
  narrationEnabled: boolean;
  reducedMotion: boolean;
  /** 当前主题，eyeCareMode 仅为旧存档兼容字段，二者必须保持同步。 */
  themeId: ThemeId;
  eyeCareMode: boolean;
  showPokerLabels: boolean;
  autoAdvance: boolean;
  /** 思维动画讲解语气风格（本机 SpeechSynthesis 预设）。 */
  narrationStyle: NarrationStyleId;
  /** 字号档位：small / medium / large，默认 medium（与改动前渲染一致）。 */
  fontSize: FontSizeId;
  /** 是否已完成 24 点新手 3 步互动引导（完成后不再自动弹出）。 */
  hasSeenMath24Guide: boolean;
  /** 星块下落落点影子开关，默认关（用户要求，有影子太简单）；想开在设置打开。老存档缺失归一化为 false（IndexedDB v4 字段加法）。 */
  fallingGhostEnabled: boolean;
  /** 星芽消消乐称赞语音开关，默认关；开启后连锁称赞用浏览器中文 TTS 播报。老存档缺失归一化为 false（IndexedDB v4 字段加法）。 */
  match3PraiseVoiceEnabled: boolean;
  /** 思维动画馆星芽陪伴（默认开、安静陪伴，可关闭）。 */
  puzzleCompanionEnabled: boolean;
  /** 场景舞台星芽陪伴（默认开、常驻场景，可在设置关闭）。老存档缺失归一化为 true。 */
  sceneCompanionEnabled: boolean;
}

export interface SolvedPuzzleRecord {
  key: string;
  difficulty: DifficultyId;
  solvedCount: number;
  bestTimeMs: number;
  lastSolvedAt: number;
}

export interface ReviewPuzzleRecord {
  key: string;
  numbers: [number, number, number, number];
  difficulty: DifficultyId;
  bestExpression: string;
  requiresFraction: boolean;
  reason: 'skipped' | 'timeout' | 'bookmark';
  attempts: number;
  mastered: boolean;
  addedAt: number;
  updatedAt: number;
  /**
   * 下次复习时间戳（毫秒）。错题：首次 +1 天，答对 +3 天，答错重置 +1 天；
   * 收藏为 null（不参与间隔复习）；掌握后清空为 null。
   * 老存档缺失时由 normalizeReviewRecord 按 addedAt + 1 天补齐。
   */
  nextReviewAt: number | null;
  /** 复习中连续答对次数；答对 2 次才算掌握（见 mistakeReview.MASTER_CORRECT_REVIEWS）。 */
  correctReviews: number;
}

export interface UnlockedAchievement {
  id: string;
  unlockedAt: number;
}

export interface DifficultyStats {
  difficulty: DifficultyId;
  uniqueSolved: number;
  bestCompetitionScore: number;
  bestCompetitionRank: RankGrade | null;
  completedSessions: number;
}
