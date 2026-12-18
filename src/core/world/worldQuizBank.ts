import type { WorldQuestion, WorldQuizMode, WorldQuizTier, WorldQuizTierConfig } from '../../data/world/quizTiers';
import type { RankGrade } from '../game/types';
import { activeGrade } from '../account/guest';
import {
  createDefaultQuizStats,
  generateQuizSession,
  gradeQuiz,
  scoreQuizAnswer,
  type QuizAnswerRecord,
  type QuizSession,
  type QuizStatsRecord,
} from '../quiz/quizEngine';

export type { WorldQuestion, WorldQuizMode, WorldQuizTier, WorldQuizTierConfig };

export type WorldQuizRecord = QuizAnswerRecord;
export type WorldQuizSession = QuizSession<WorldQuestion>;
export type WorldQuizStatsRecord = QuizStatsRecord<'default', WorldQuestion>;

export function createDefaultWorldQuizStats(): WorldQuizStatsRecord {
  return createDefaultQuizStats<'default', WorldQuestion>('default');
}

export function generateWorldQuizSession(params: {
  mode: WorldQuizMode;
  tier: WorldQuizTier;
  reviewIds?: readonly string[];
  bank: readonly WorldQuestion[];
  tierMap: Record<WorldQuizTier, WorldQuizTierConfig>;
}): WorldQuizSession {
  return generateQuizSession({
    bank: params.bank,
    tierMap: params.tierMap,
    mode: params.mode,
    tier: params.tier,
    reviewIds: params.reviewIds,
    grade: activeGrade(),
  });
}

export function scoreWorldQuizAnswer(params: {
  tier: WorldQuizTier;
  mode: WorldQuizMode;
  isCorrect: boolean;
  elapsedMs: number;
  comboAfter: number;
  usedHint: boolean;
  tierMap: Record<WorldQuizTier, WorldQuizTierConfig>;
}): number {
  return scoreQuizAnswer(params);
}

export function gradeWorldQuiz(results: readonly WorldQuizRecord[], total: number): { stars: number; rank: RankGrade } {
  return gradeQuiz(results, total);
}
