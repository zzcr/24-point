import { EARTH_QUESTION_BANK } from '../../data/science/questions';
import { EARTH_QUIZ_TIER_MAP, EARTH_QUIZ_TIERS } from '../../data/science/quizTiers';
import type {
  EarthDemoPreset,
  EarthQuestion,
  EarthQuizMode,
  EarthQuizTier,
  EarthQuizTierConfig,
} from '../../data/science/types';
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
  EARTH_QUESTION_BANK,
  EARTH_QUIZ_TIERS,
  EARTH_QUIZ_TIER_MAP,
  type EarthDemoPreset,
  type EarthQuestion,
  type EarthQuizMode,
  type EarthQuizTier,
  type EarthQuizTierConfig,
};

export type EarthQuizRecord = QuizAnswerRecord;
export type EarthQuizSession = QuizSession<EarthQuestion>;
export type EarthQuizStatsRecord = QuizStatsRecord<'earth_science', EarthQuestion>;

export function createDefaultEarthQuizStats(): EarthQuizStatsRecord {
  return createDefaultQuizStats<'earth_science', EarthQuestion>('earth_science');
}

export function generateEarthQuizSession(params: {
  mode: EarthQuizMode;
  tier: EarthQuizTier;
  reviewIds?: readonly string[];
}): EarthQuizSession {
  return generateQuizSession({
    bank: EARTH_QUESTION_BANK,
    tierMap: EARTH_QUIZ_TIER_MAP,
    mode: params.mode,
    tier: params.tier,
    reviewIds: params.reviewIds,
  });
}

export function scoreEarthQuizAnswer(params: {
  tier: EarthQuizTier;
  mode: EarthQuizMode;
  isCorrect: boolean;
  elapsedMs: number;
  comboAfter: number;
  usedHint: boolean;
}): number {
  return scoreQuizAnswer({
    tierMap: EARTH_QUIZ_TIER_MAP,
    ...params,
  });
}

export function gradeEarthQuiz(
  results: readonly EarthQuizRecord[],
  total: number,
): { stars: number; rank: RankGrade } {
  return gradeQuiz(results, total);
}
