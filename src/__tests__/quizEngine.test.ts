import { describe, expect, it } from 'vitest';
import { COSMOS_QUESTION_BANK } from '../data/cosmos/questions';
import { COSMOS_QUIZ_TIER_MAP } from '../data/cosmos/quizTiers';
import { EARTH_QUESTION_BANK } from '../data/science/questions';
import { EARTH_QUIZ_TIER_MAP } from '../data/science/quizTiers';
import { WORLD_QUESTION_BANK } from '../data/world/questions';
import { WORLD_QUIZ_TIER_MAP } from '../data/world/quizTiers';
import {
  generateQuizSession,
  shuffleQuestionOptions,
  type BaseQuizQuestion,
  type QuizSession,
  type QuizTier,
  type QuizTierConfig,
} from '../core/quiz/quizEngine';

const BANKS = [
  { name: 'earth', bank: EARTH_QUESTION_BANK, tierMap: EARTH_QUIZ_TIER_MAP },
  { name: 'world', bank: WORLD_QUESTION_BANK, tierMap: WORLD_QUIZ_TIER_MAP },
  { name: 'cosmos', bank: COSMOS_QUESTION_BANK, tierMap: COSMOS_QUIZ_TIER_MAP },
] as const;

const TIERS: QuizTier[] = ['starter', 'medium', 'master'];

function correctText(question: BaseQuizQuestion): string {
  return question.options[question.correctIndex];
}

describe('quizEngine option shuffle', () => {
  it('keeps the correct answer text and the option set after shuffling', () => {
    for (const { bank } of BANKS) {
      for (const question of bank) {
        for (let i = 0; i < 20; i++) {
          const shuffled = shuffleQuestionOptions(question);
          expect(correctText(shuffled)).toBe(correctText(question));
          expect([...shuffled.options].sort()).toEqual([...question.options].sort());
          expect(shuffled.id).toBe(question.id);
        }
      }
    }
  });

  it('distributes correct answers across A/B/C/D roughly evenly per bank', () => {
    for (const { name, bank, tierMap } of BANKS) {
      const counts = [0, 0, 0, 0];
      let total = 0;
      for (let round = 0; round < 300; round++) {
        for (const tier of TIERS) {
          const session = generateQuizSession({
            bank: bank as readonly BaseQuizQuestion[],
            tierMap: tierMap as Record<QuizTier, QuizTierConfig>,
            mode: 'training',
            tier,
          });
          for (const question of session.questions) {
            counts[question.correctIndex]!++;
            total++;
          }
        }
      }
      const shares = counts.map((count) => count / total);
      // 旧题库答案偏 B（地球 56%、宇宙 50% 且 D 为 0）；洗牌后每位应在 25% 附近
      for (const share of shares) {
        expect(share, `${name} share ${share.toFixed(3)}`).toBeGreaterThan(0.2);
        expect(share, `${name} share ${share.toFixed(3)}`).toBeLessThan(0.3);
      }
    }
  });
});

describe('quizEngine session dedupe', () => {
  it('never repeats prompt or correct answer within a session', () => {
    for (const { bank, tierMap } of BANKS) {
      for (let round = 0; round < 200; round++) {
        for (const tier of TIERS) {
          for (const mode of ['training', 'competition'] as const) {
            const session = generateQuizSession({
              bank: bank as readonly BaseQuizQuestion[],
              tierMap: tierMap as Record<QuizTier, QuizTierConfig>,
              mode,
              tier,
            });
            const prompts = session.questions.map((q) => q.prompt.trim());
            const answers = session.questions.map((q) => correctText(q).trim());
            expect(new Set(prompts).size).toBe(prompts.length);
            expect(new Set(answers).size).toBe(answers.length);
          }
        }
      }
    }
  });

  it('dedupes review rounds too', () => {
    const bank = WORLD_QUESTION_BANK;
    for (let round = 0; round < 100; round++) {
      const session = generateQuizSession({
        bank,
        tierMap: WORLD_QUIZ_TIER_MAP as Record<QuizTier, QuizTierConfig>,
        mode: 'training',
        tier: 'starter',
        reviewIds: bank.map((q) => q.id),
      });
      const answers = session.questions.map((q) => correctText(q).trim());
      expect(session.isReviewRound).toBe(true);
      expect(new Set(answers).size).toBe(answers.length);
    }
  });

  it('degrades gracefully when the bank cannot fill a session without repeats', () => {
    const mk = (id: string, answer: string): BaseQuizQuestion => ({
      id,
      tier: 'starter',
      kind: 'fact',
      prompt: `题目 ${id}`,
      options: [answer, '干扰一', '干扰二', '干扰三'],
      correctIndex: 0,
      hint: '提示',
      explanation: '解析',
    });
    // 只有 2 个不同正确答案，却要抽 4 题：允许答案重复，但题量不缩水
    const bank = [mk('a', '长江'), mk('b', '长江'), mk('c', '黄河'), mk('d', '黄河')];
    const tierMap = {
      starter: { trainingCount: 4, competitionCount: 4, competitionTimeSec: 60 },
      medium: { trainingCount: 4, competitionCount: 4, competitionTimeSec: 60 },
      master: { trainingCount: 4, competitionCount: 4, competitionTimeSec: 60 },
    } as unknown as Record<QuizTier, QuizTierConfig>;
    const session = generateQuizSession({ bank, tierMap, mode: 'training', tier: 'starter' });
    expect(session.questions).toHaveLength(4);
    expect(new Set(session.questions.map((q) => q.id)).size).toBe(4);
  });
});

describe('quizEngine legacy session compatibility', () => {
  it('restores an unshuffled legacy session from JSON with correct judging', () => {
    const legacyQuestion = EARTH_QUESTION_BANK[0]!;
    const legacySession: QuizSession = {
      mode: 'training',
      tier: legacyQuestion.tier,
      isReviewRound: false,
      questions: [legacyQuestion],
      currentIndex: 0,
      selectedOption: null,
      showHint: false,
      score: 0,
      combo: 0,
      maxCombo: 0,
      totalElapsedMs: 0,
      questionElapsedMs: 0,
      timeLimitMs: null,
      status: 'playing',
      results: [],
    };
    const restored = JSON.parse(JSON.stringify(legacySession)) as QuizSession;
    const question = restored.questions[0]!;
    expect(question.options).toEqual(legacyQuestion.options);
    expect(question.correctIndex).toBe(legacyQuestion.correctIndex);
    expect(correctText(question)).toBe(correctText(legacyQuestion));
  });
});
