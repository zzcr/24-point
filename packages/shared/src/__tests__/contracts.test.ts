import { describe, expect, it } from 'vitest';
import {
  BANK_TO_SUBJECT,
  BankPayloadSchema,
  QuizQuestionSchema,
  gradeBandOf,
  gradeLabel,
  ParentRegisterInputSchema,
  SemesterPlanSchema,
  StudentProfileSchema,
} from '../index';

describe('shared contracts', () => {
  it('accepts a valid quiz question and defaults extra and status', () => {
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
    expect(parsed.status).toBe('published');
  });

  it('rejects wrong option count and bad correctIndex', () => {
    const base = {
      id: 'x',
      bank: 'world',
      tier: 'medium',
      kind: 'fact',
      prompt: 'p',
      hint: 'h',
      explanation: 'e',
    };
    expect(QuizQuestionSchema.safeParse({ ...base, options: ['a', 'b'], correctIndex: 0 }).success).toBe(false);
    expect(QuizQuestionSchema.safeParse({ ...base, options: ['a', 'b', 'c', 'd'], correctIndex: 4 }).success).toBe(
      false,
    );
  });

  it('validates bank payload shape and subject mapping', () => {
    expect(BankPayloadSchema.safeParse({ bank: 'cosmos', version: 1, questions: [] }).success).toBe(true);
    expect(BankPayloadSchema.safeParse({ bank: 'chinese', version: 1, questions: [] }).success).toBe(true);
    expect(BankPayloadSchema.safeParse({ bank: 'nope', version: 1, questions: [] }).success).toBe(false);
    expect(BANK_TO_SUBJECT.earth).toBe('geography');
    expect(BANK_TO_SUBJECT.cosmos).toBe('geography');
    expect(BANK_TO_SUBJECT.chemistry).toBe('chemistry');
  });
});

describe('account contracts', () => {
  it('maps grades 1-9 to grade bands and labels', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9].map(gradeBandOf)).toEqual([
      'low',
      'low',
      'mid',
      'mid',
      'high',
      'high',
      'junior',
      'junior',
      'junior',
    ]);
    expect(gradeLabel(3)).toBe('3 年级');
    expect(gradeLabel(7)).toContain('初一');
  });

  it('profile accepts 1-9 and rejects out of range; register requires consent', () => {
    expect(
      StudentProfileSchema.safeParse({
        id: 'a',
        accountId: 'g',
        nickname: '小星芽',
        grade: 7,
        createdAt: '',
        updatedAt: '',
      }).success,
    ).toBe(true);
    expect(
      StudentProfileSchema.safeParse({
        id: 'a',
        accountId: 'g',
        nickname: '小星芽',
        grade: 10,
        createdAt: '',
        updatedAt: '',
      }).success,
    ).toBe(false);
    expect(
      ParentRegisterInputSchema.safeParse({
        email: 'a@b.co',
        password: '12345678',
        guardianConsent: false,
        consentVersion: 'v1',
        nickname: '小星芽',
        grade: 3,
      }).success,
    ).toBe(false);
  });

  it('plan validates', () => {
    expect(
      SemesterPlanSchema.safeParse({
        id: 'p',
        studentId: 's',
        termLabel: '2026 秋季',
        startDate: '2026-09-01',
        endDate: '2027-01-31',
        goals: [],
        weekly: { sessionsPerWeek: 3, minutesPerSession: 20, focusModules: [] },
        createdAt: '',
        updatedAt: '',
      }).success,
    ).toBe(true);
  });
});
