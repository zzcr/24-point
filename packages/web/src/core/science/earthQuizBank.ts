import type {
  EarthDemoPreset,
  EarthQuestion,
  EarthQuizMode,
  EarthQuizTier,
  EarthQuizTierConfig,
} from '../../data/science/types';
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

export type { EarthDemoPreset, EarthQuestion, EarthQuizMode, EarthQuizTier, EarthQuizTierConfig };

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
  bank: readonly EarthQuestion[];
  tierMap: Record<EarthQuizTier, EarthQuizTierConfig>;
}): EarthQuizSession {
  return generateQuizSession({
    bank: params.bank,
    tierMap: params.tierMap,
    mode: params.mode,
    tier: params.tier,
    reviewIds: params.reviewIds,
    grade: activeGrade(),
  });
}

export function scoreEarthQuizAnswer(params: {
  tier: EarthQuizTier;
  mode: EarthQuizMode;
  isCorrect: boolean;
  elapsedMs: number;
  comboAfter: number;
  usedHint: boolean;
  tierMap: Record<EarthQuizTier, EarthQuizTierConfig>;
}): number {
  return scoreQuizAnswer(params);
}

export function gradeEarthQuiz(results: readonly EarthQuizRecord[], total: number): { stars: number; rank: RankGrade } {
  return gradeQuiz(results, total);
}
