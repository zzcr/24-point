import { describe, expect, it } from 'vitest';
import { pickTodayPick, type TodayPickInput } from '@/core/home/todayPick';
import { dailyPuzzleNumbers, isTutorialPuzzleNumbers, TUTORIAL_PUZZLE_NUMBERS } from '@/core/math/dailyPuzzle';
import { solve24 } from '@/core/math/solver';
import type { DifficultyStats } from '@/core/game/types';
import type { DifficultyId } from '@/core/math/difficulty';

function makeStats(
  overrides: Partial<Record<DifficultyId, Partial<DifficultyStats>>> = {},
): DifficultyStats[] {
  const ids: DifficultyId[] = ['starter', 'easy', 'medium', 'hard', 'pro'];
  return ids.map((difficulty) => ({
    difficulty,
    uniqueSolved: 0,
    bestCompetitionScore: 0,
    bestCompetitionRank: null,
    completedSessions: 0,
    ...(overrides[difficulty] ?? {}),
  }));
}

function baseInput(overrides: Partial<TodayPickInput> = {}): TodayPickInput {
  return {
    hasActiveSession: false,
    totalSolved: 10,
    dueReviewCount: 0,
    difficultyStats: makeStats(),
    ...overrides,
  };
}

describe('pickTodayPick', () => {
  it('有未完成对局时优先继续上次', () => {
    expect(pickTodayPick(baseInput({ hasActiveSession: true, totalSolved: 0 }))).toEqual({
      kind: 'resume',
      difficulty: null,
      reviewCount: 0,
    });
  });

  it('新用户（totalSolved 为 0）时推荐今日首战上手档', () => {
    expect(pickTodayPick(baseInput({ totalSolved: 0 }))).toEqual({
      kind: 'first',
      difficulty: 'starter',
      reviewCount: 0,
    });
  });

  it('有到期错题时推荐今日复习，最多 3 道', () => {
    expect(pickTodayPick(baseInput({ dueReviewCount: 5 })).kind).toBe('review');
    expect(pickTodayPick(baseInput({ dueReviewCount: 5 })).reviewCount).toBe(3);
    expect(pickTodayPick(baseInput({ dueReviewCount: 2 })).reviewCount).toBe(2);
  });

  it('只有未到期错题时不推复习，改推下一档', () => {
    const stats = makeStats({ starter: { uniqueSolved: 4 } });
    const pick = pickTodayPick(baseInput({ dueReviewCount: 0, difficultyStats: stats }));
    expect(pick.kind).toBe('next');
    expect(pick.difficulty).toBe('starter');
  });

  it('否则推荐已破题最少的档，平局取顺序在前的难度', () => {
    const stats = makeStats({
      starter: { uniqueSolved: 20, bestCompetitionRank: 'S' },
      easy: { uniqueSolved: 3 },
      medium: { uniqueSolved: 3 },
    });
    expect(pickTodayPick(baseInput({ difficultyStats: stats })).difficulty).toBe('easy');
  });

  it('优先推荐还没拿 S 级的档', () => {
    const stats = makeStats({
      starter: { uniqueSolved: 0, bestCompetitionRank: 'S' },
      easy: { uniqueSolved: 5 },
    });
    expect(pickTodayPick(baseInput({ difficultyStats: stats })).difficulty).toBe('easy');
  });

  it('没有难度统计时回退到上手档', () => {
    expect(pickTodayPick(baseInput({ difficultyStats: [] }))).toEqual({
      kind: 'next',
      difficulty: 'starter',
      reviewCount: 0,
    });
  });
});

describe('dailyPuzzleNumbers', () => {
  it('同一天固定同一题，换天换题，且题目可解', () => {
    const day = new Date(Date.UTC(2026, 11, 10, 8, 0, 0));
    const sameDay = new Date(Date.UTC(2026, 11, 10, 20, 30, 0));
    const nextDay = new Date(Date.UTC(2026, 11, 11, 8, 0, 0));

    expect(dailyPuzzleNumbers(day)).toEqual(dailyPuzzleNumbers(sameDay));
    expect(dailyPuzzleNumbers(day)).not.toEqual(dailyPuzzleNumbers(nextDay));
    expect(solve24(dailyPuzzleNumbers(day), 12).solutions.length).toBeGreaterThan(0);
  });
});

describe('isTutorialPuzzleNumbers', () => {
  it('演示题 [8, 8, 4, 4] 顺序无关地识别', () => {
    expect(isTutorialPuzzleNumbers([8, 8, 4, 4])).toBe(true);
    expect(isTutorialPuzzleNumbers([4, 8, 4, 8])).toBe(true);
    expect(isTutorialPuzzleNumbers([...TUTORIAL_PUZZLE_NUMBERS])).toBe(true);
    expect(isTutorialPuzzleNumbers([8, 8, 4, 3])).toBe(false);
    expect(isTutorialPuzzleNumbers([8, 8, 4])).toBe(false);
  });
});
