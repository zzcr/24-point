import { describe, expect, it } from 'vitest';
import { CHINA_CITIES } from '../data/science/cities';
import {
  EARTH_MASTER_QUESTIONS,
  EARTH_MEDIUM_QUESTIONS,
  EARTH_QUESTION_BANK,
  EARTH_STARTER_QUESTIONS,
} from '@starsprout/content';
import { EARTH_QUIZ_TIERS, EARTH_QUIZ_TIER_MAP } from '../data/science/quizTiers';
import { WORLD_EXTREMES } from '../data/world/extremes';
import {
  WORLD_MASTER_QUESTIONS,
  WORLD_MEDIUM_QUESTIONS,
  WORLD_QUESTION_BANK,
  WORLD_STARTER_QUESTIONS,
} from '@starsprout/content';
import { WORLD_QUIZ_TIERS, WORLD_QUIZ_TIER_MAP } from '../data/world/quizTiers';
import { generateEarthQuizSession } from '../core/science/earthQuizBank';
import { generateWorldQuizSession } from '../core/world/worldQuizBank';

describe('earth and world quiz banks', () => {
  it('keeps enough questions in every tier for randomized sessions', () => {
    expect(EARTH_STARTER_QUESTIONS).toHaveLength(16);
    expect(EARTH_MEDIUM_QUESTIONS).toHaveLength(16);
    expect(EARTH_MASTER_QUESTIONS).toHaveLength(24);
    expect(EARTH_QUESTION_BANK).toHaveLength(56);

    expect(WORLD_STARTER_QUESTIONS).toHaveLength(18);
    expect(WORLD_MEDIUM_QUESTIONS).toHaveLength(18);
    expect(WORLD_MASTER_QUESTIONS).toHaveLength(24);
    expect(WORLD_QUESTION_BANK).toHaveLength(60);
  });

  it('keeps question ids, options, and correct answers valid', () => {
    for (const bank of [EARTH_QUESTION_BANK, WORLD_QUESTION_BANK]) {
      const ids = bank.map((question) => question.id);
      expect(new Set(ids).size).toBe(ids.length);

      for (const question of bank) {
        expect(question.options).toHaveLength(4);
        expect(question.correctIndex).toBeGreaterThanOrEqual(0);
        expect(question.correctIndex).toBeLessThanOrEqual(3);
      }
    }
  });

  it('references demo cities and world landmarks that exist in the atlas', () => {
    const cityIds = new Set(CHINA_CITIES.map((city) => city.id));
    const landmarkIds = new Set(WORLD_EXTREMES.map((item) => item.id));

    for (const question of EARTH_QUESTION_BANK) {
      if (question.demoPreset.cityId) {
        expect(cityIds.has(question.demoPreset.cityId)).toBe(true);
      }
    }

    for (const question of WORLD_QUESTION_BANK) {
      expect(landmarkIds.has(question.landmarkId)).toBe(true);
    }
  });

  it('generates configured session sizes; grade isolation excludes other-band tiers', () => {
    for (const tier of EARTH_QUIZ_TIERS) {
      for (const mode of ['training', 'competition'] as const) {
        const session = generateEarthQuizSession({
          mode,
          tier: tier.id,
          bank: EARTH_QUESTION_BANK,
          tierMap: EARTH_QUIZ_TIER_MAP,
        });
        const expected = mode === 'training' ? tier.trainingCount : tier.competitionCount;

        expect(session.questions).toHaveLength(expected);
        expect(session.questions.every((question) => tier.id === 'master' ? question.tier !== 'master' : question.tier === tier.id)).toBe(true);
      }
    }

    for (const tier of WORLD_QUIZ_TIERS) {
      for (const mode of ['training', 'competition'] as const) {
        const session = generateWorldQuizSession({
          mode,
          tier: tier.id,
          bank: WORLD_QUESTION_BANK,
          tierMap: WORLD_QUIZ_TIER_MAP,
        });
        const expected = mode === 'training' ? tier.trainingCount : tier.competitionCount;

        expect(session.questions).toHaveLength(expected);
        expect(session.questions.every((question) => tier.id === 'master' ? question.tier !== 'master' : question.tier === tier.id)).toBe(true);
      }
    }
  });
});
