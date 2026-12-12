import { describe, expect, it } from 'vitest';
import {
  COSMOS_MASTER_QUESTIONS,
  COSMOS_MEDIUM_QUESTIONS,
  COSMOS_QUESTION_BANK,
  COSMOS_STARTER_QUESTIONS,
} from '../data/cosmos/questions';
import { COSMOS_QUIZ_TIER_MAP } from '../data/cosmos/quizTiers';
import { generateQuizSession } from '../core/quiz/quizEngine';

const TIERS = [
  { tier: 'starter' as const, questions: COSMOS_STARTER_QUESTIONS },
  { tier: 'medium' as const, questions: COSMOS_MEDIUM_QUESTIONS },
  { tier: 'master' as const, questions: COSMOS_MASTER_QUESTIONS },
];

describe('cosmos quiz bank expansion', () => {
  it('has 48 questions, 16 per tier', () => {
    expect(COSMOS_QUESTION_BANK).toHaveLength(48);
    for (const { questions } of TIERS) {
      expect(questions).toHaveLength(16);
    }
  });

  it('keeps ids unique and every question complete', () => {
    const ids = COSMOS_QUESTION_BANK.map((q) => q.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const question of COSMOS_QUESTION_BANK) {
      expect(question.options).toHaveLength(4);
      expect(new Set(question.options).size).toBe(4);
      expect(question.correctIndex).toBeGreaterThanOrEqual(0);
      expect(question.correctIndex).toBeLessThanOrEqual(3);
      expect(question.hint.trim().length).toBeGreaterThan(0);
      expect(question.explanation.trim().length).toBeGreaterThan(0);
    }
  });

  it('covers galaxy and blackhole topics beyond the original bank', () => {
    const galaxy = COSMOS_QUESTION_BANK.filter((q) => q.kind === 'galaxy');
    const blackhole = COSMOS_QUESTION_BANK.filter((q) => q.kind === 'blackhole');
    expect(galaxy.length).toBeGreaterThanOrEqual(10);
    expect(blackhole.length).toBeGreaterThanOrEqual(5);
  });

  it('each tier can fill a competition session without repeated answers', () => {
    for (const { tier, questions } of TIERS) {
      const distinctAnswers = new Set(
        questions.map((q) => q.options[q.correctIndex].trim()),
      );
      expect(distinctAnswers.size).toBeGreaterThanOrEqual(
        COSMOS_QUIZ_TIER_MAP[tier].competitionCount,
      );
      for (let round = 0; round < 200; round++) {
        const session = generateQuizSession({
          bank: COSMOS_QUESTION_BANK,
          tierMap: COSMOS_QUIZ_TIER_MAP,
          mode: 'competition',
          tier,
        });
        const answers = session.questions.map((q) => q.options[q.correctIndex].trim());
        expect(new Set(answers).size).toBe(answers.length);
      }
    }
  });
});
