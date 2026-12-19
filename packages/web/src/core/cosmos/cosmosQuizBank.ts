import type { CosmosQuestion, CosmosQuizMode, CosmosQuizTier, CosmosQuizTierConfig } from '../../data/cosmos/quizTiers';
import type { DeepSpaceTopic, SolarBody } from '../../data/cosmos/solarBodies';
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

export type { CosmosQuestion, CosmosQuizMode, CosmosQuizTier, CosmosQuizTierConfig, DeepSpaceTopic, SolarBody };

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
  bank: readonly CosmosQuestion[];
  tierMap: Record<CosmosQuizTier, CosmosQuizTierConfig>;
}): CosmosQuizSession {
  return generateQuizSession({
    bank: params.bank,
    tierMap: params.tierMap,
    mode: params.mode,
    tier: params.tier,
    reviewIds: params.reviewIds,
    grade: activeGrade(),
  });
}

export function scoreCosmosQuizAnswer(params: {
  tier: CosmosQuizTier;
  mode: CosmosQuizMode;
  isCorrect: boolean;
  elapsedMs: number;
  comboAfter: number;
  usedHint: boolean;
  tierMap: Record<CosmosQuizTier, CosmosQuizTierConfig>;
}): number {
  return scoreQuizAnswer(params);
}

export function gradeCosmosQuiz(
  results: readonly CosmosQuizRecord[],
  total: number,
): { stars: number; rank: RankGrade } {
  return gradeQuiz(results, total);
}
