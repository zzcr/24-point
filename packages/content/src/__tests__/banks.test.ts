import { describe, expect, it } from 'vitest';
import { QuizQuestionSchema } from '@starsprout/shared';
import {
  COSMOS_QUESTION_BANK, EARTH_QUESTION_BANK, QUIZ_BANKS, WORLD_QUESTION_BANK,
  bankMetas, quizToEarth, quizToWorld,
} from '../index';

describe('content banks', () => {
  it('keeps original question counts 48/52/48', () => {
    expect(EARTH_QUESTION_BANK).toHaveLength(48);
    expect(WORLD_QUESTION_BANK).toHaveLength(52);
    expect(COSMOS_QUESTION_BANK).toHaveLength(48);
  });

  it('every question passes the shared contract with unique ids', () => {
    for (const bank of Object.values(QUIZ_BANKS)) {
      const ids = new Set<string>();
      for (const q of bank) {
        expect(QuizQuestionSchema.safeParse(q).success).toBe(true);
        expect(ids.has(q.id)).toBe(false);
        ids.add(q.id);
      }
    }
  });

  it('round-trips bank-specific extra fields', () => {
    const earth = quizToEarth(QUIZ_BANKS.earth[0]!);
    expect(earth.demoPreset).toEqual(EARTH_QUESTION_BANK[0]!.demoPreset);
    expect(earth.prompt).toBe(EARTH_QUESTION_BANK[0]!.prompt);
    const world = quizToWorld(QUIZ_BANKS.world[0]!);
    expect(world.landmarkId).toBe(WORLD_QUESTION_BANK[0]!.landmarkId);
  });

  it('bank metas sum to bank sizes', () => {
    for (const meta of bankMetas()) {
      expect(meta.tiers.reduce((n, t) => n + t.questionCount, 0)).toBe(meta.questionCount);
    }
  });
});
