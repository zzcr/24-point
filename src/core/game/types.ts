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
  createdAt: number;
  updatedAt: number;
}

export interface UserSettings {
  id: 'default';
  soundEnabled: boolean;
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
