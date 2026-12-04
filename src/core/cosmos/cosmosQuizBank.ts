import { COSMOS_QUESTION_BANK } from '../../data/cosmos/questions';
import {
  COSMOS_QUIZ_TIERS,
  COSMOS_QUIZ_TIER_MAP,
  type CosmosQuestion,
  type CosmosQuizMode,
  type CosmosQuizTier,
  type CosmosQuizTierConfig,
} from '../../data/cosmos/quizTiers';
import {
  DEEP_SPACE_TOPICS,
  SOLAR_BODIES,
  type DeepSpaceTopic,
  type SolarBody,
} from '../../data/cosmos/solarBodies';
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
  COSMOS_QUESTION_BANK,
  COSMOS_QUIZ_TIERS,
  COSMOS_QUIZ_TIER_MAP,
  DEEP_SPACE_TOPICS,
  SOLAR_BODIES,
  type CosmosQuestion,
  type CosmosQuizMode,
  type CosmosQuizTier,
  type CosmosQuizTierConfig,
  type DeepSpaceTopic,
  type SolarBody,
};

export type CosmosQuizRecord = QuizAnswerRecord;
export type CosmosQuizSession = QuizSession<CosmosQuestion>;
export type CosmosQuizStatsRecord = QuizStatsRecord<'cosmos_extremes', CosmosQuestion>;

export function createDefaultCosmosQuizStats(): CosmosQuizStatsRecord {
  return createDefaultQuizStats<'cosmos_extremes', CosmosQuestion>('cosmos_extremes');
}

export function generateCosmosQuizSession(params: {
  mode: CosmosQuizMode;
  tier: CosmosQuizTier;
  reviewIds?: readonly string[];
}): CosmosQuizSession {
  return generateQuizSession({
    bank: COSMOS_QUESTION_BANK,
    tierMap: COSMOS_QUIZ_TIER_MAP,
    mode: params.mode,
    tier: params.tier,
    reviewIds: params.reviewIds,
  });
}

export function scoreCosmosQuizAnswer(params: {
  tier: CosmosQuizTier;
  mode: CosmosQuizMode;
  isCorrect: boolean;
  elapsedMs: number;
  comboAfter: number;
  usedHint: boolean;
}): number {
  return scoreQuizAnswer({
    tierMap: COSMOS_QUIZ_TIER_MAP,
    ...params,
  });
}

export function gradeCosmosQuiz(
  results: readonly CosmosQuizRecord[],
  total: number,
): { stars: number; rank: RankGrade } {
  return gradeQuiz(results, total);
}
