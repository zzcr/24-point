import { describe, expect, it, vi } from 'vitest';
import { loadQuizBank, packagedToQuiz, quizToPackaged } from '@/infrastructure/data/quizBankSource';
import type { QuizQuestion } from '@starsprout/shared';

const packaged: QuizQuestion[] = [
  {
    id: 'eq_s1',
    bank: 'earth',
    tier: 'starter',
    kind: 'daynight',
    prompt: '打包题',
    options: ['a', 'b', 'c', 'd'],
    correctIndex: 1,
    hint: 'h',
    explanation: 'e',
    extra: { demoPreset: { mode: 'daynight' } },
    status: 'published',
  },
];

describe('loadQuizBank dual mode', () => {
  it('mock mode never touches network', async () => {
    const fetchFn = vi.fn();
    const result = await loadQuizBank('earth', packaged, { mode: 'mock', apiBaseUrl: '/api', fetchFn });
    expect(result).toBe(packaged);
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('api mode returns validated remote bank', async () => {
    const remote = [{ ...packaged[0], prompt: '后台改过的题' }];
    const fetchFn = vi.fn(
      async () => new Response(JSON.stringify({ bank: 'earth', version: 2, questions: remote }), { status: 200 }),
    );
    const result = await loadQuizBank('earth', packaged, { mode: 'api', apiBaseUrl: '/api', fetchFn });
    expect(result[0]?.prompt).toBe('后台改过的题');
    expect(fetchFn).toHaveBeenCalledWith('/api/banks/earth', expect.anything());
  });

  it('api failure, bad payload and empty bank all fall back to packaged', async () => {
    const failing = vi.fn(async () => {
      throw new Error('down');
    });
    expect(await loadQuizBank('earth', packaged, { mode: 'api', apiBaseUrl: '/api', fetchFn: failing })).toBe(packaged);
    const bad = vi.fn(async () => new Response(JSON.stringify({ nope: 1 }), { status: 200 }));
    expect(await loadQuizBank('earth', packaged, { mode: 'api', apiBaseUrl: '/api', fetchFn: bad })).toBe(packaged);
    const empty = vi.fn(
      async () => new Response(JSON.stringify({ bank: 'earth', version: 2, questions: [] }), { status: 200 }),
    );
    expect(await loadQuizBank('earth', packaged, { mode: 'api', apiBaseUrl: '/api', fetchFn: empty })).toBe(packaged);
  });

  it('packaged <-> quiz conversion round-trips extra fields', () => {
    const typed = {
      id: 'wq_1',
      tier: 'starter',
      kind: 'photo',
      landmarkId: 'everest',
      prompt: 'p',
      options: ['a', 'b', 'c', 'd'],
      correctIndex: 0,
      hint: 'h',
      explanation: 'e',
    };
    const quiz = packagedToQuiz('world', typed);
    expect(quiz.extra).toEqual({ landmarkId: 'everest' });
    expect(quizToPackaged(quiz)).toEqual(typed);
  });
});
