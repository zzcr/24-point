import { describe, expect, it } from 'vitest';
import { BankPayloadSchema, QuizQuestionSchema } from '../index';

describe('shared contracts', () => {
  it('accepts a valid quiz question and defaults extra', () => {
    const parsed = QuizQuestionSchema.parse({
      id: 'eq_s1',
      bank: 'earth',
      tier: 'starter',
      kind: 'daynight',
      prompt: '题干',
      options: ['a', 'b', 'c', 'd'],
      correctIndex: 1,
      hint: '提示',
      explanation: '解析',
    });
    expect(parsed.extra).toEqual({});
  });

  it('rejects wrong option count and bad correctIndex', () => {
    const base = {
      id: 'x', bank: 'world', tier: 'medium', kind: 'fact', prompt: 'p',
      hint: 'h', explanation: 'e',
    };
    expect(QuizQuestionSchema.safeParse({ ...base, options: ['a', 'b'], correctIndex: 0 }).success).toBe(false);
    expect(
      QuizQuestionSchema.safeParse({ ...base, options: ['a', 'b', 'c', 'd'], correctIndex: 4 }).success,
    ).toBe(false);
  });

  it('validates bank payload shape', () => {
    expect(BankPayloadSchema.safeParse({ bank: 'cosmos', version: 1, questions: [] }).success).toBe(true);
    expect(BankPayloadSchema.safeParse({ bank: 'nope', version: 1, questions: [] }).success).toBe(false);
  });
});
