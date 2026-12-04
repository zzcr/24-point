import { WORLD_QUESTION_BANK } from '../../data/world/questions';
import {
  WORLD_QUIZ_TIERS,
  WORLD_QUIZ_TIER_MAP,
  type WorldQuestion,
  type WorldQuizMode,
  type WorldQuizTier,
  type WorldQuizTierConfig,
} from '../../data/world/quizTiers';
import type { RankGrade } from '../game/types';
import {
  createDefaultQuizStats,
  generateQuizSession,
  gradeQuiz,
  scoreQuizAnswer,
  type QuizAnswerRecord,
  type QuizSession,
  type QuizStatsRecord,
} from '../quiz/quizEngine';

export {
  WORLD_QUESTION_BANK,
  WORLD_QUIZ_TIERS,
  WORLD_QUIZ_TIER_MAP,
  type WorldQuestion,
  type WorldQuizMode,
  type WorldQuizTier,
  type WorldQuizTierConfig,
};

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
}): WorldQuizSession {
  return generateQuizSession({
    bank: WORLD_QUESTION_BANK,
    tierMap: WORLD_QUIZ_TIER_MAP,
    mode: params.mode,
    tier: params.tier,
    reviewIds: params.reviewIds,
  });
}

export function scoreWorldQuizAnswer(params: {
  tier: WorldQuizTier;
  mode: WorldQuizMode;
  isCorrect: boolean;
  elapsedMs: number;
  comboAfter: number;
  usedHint: boolean;
}): number {
  return scoreQuizAnswer({
    tierMap: WORLD_QUIZ_TIER_MAP,
    ...params,
  });
}

export function gradeWorldQuiz(
  results: readonly WorldQuizRecord[],
  total: number,
): { stars: number; rank: RankGrade } {
  return gradeQuiz(results, total);
}
