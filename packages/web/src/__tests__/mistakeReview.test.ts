import { describe, expect, it } from 'vitest';
import {
  DAY_MS,
  dueReviewCount,
  isReviewDue,
  normalizeReviewRecord,
  reviewDueLabel,
  scheduleAfterCorrectReview,
  scheduleAfterWrongReview,
  scheduleNewMistake,
  sortReviewQueue,
} from '@/core/game/mistakeReview';
import type { ReviewPuzzleRecord } from '@/core/game/types';

const NOW = new Date(2026, 11, 10, 8, 0, 0).getTime();

function makeRecord(overrides: Partial<ReviewPuzzleRecord> = {}): ReviewPuzzleRecord {
  return {
    key: 'puzzle-1',
    numbers: [2, 3, 4, 6],
    difficulty: 'starter',
    bestExpression: '(6-2)*3*2',
    requiresFraction: false,
    reason: 'skipped',
    attempts: 1,
    mastered: false,
    addedAt: NOW - 2 * DAY_MS,
    updatedAt: NOW - 2 * DAY_MS,
    nextReviewAt: NOW - DAY_MS,
    correctReviews: 0,
    ...overrides,
  };
}

describe('normalizeReviewRecord', () => {
  it('老存档缺字段时补齐：错题按 addedAt + 1 天，收藏补 null', () => {
    const legacy = makeRecord({ nextReviewAt: undefined as never, correctReviews: undefined as never });
    expect(normalizeReviewRecord(legacy)).toMatchObject({
      nextReviewAt: NOW - 2 * DAY_MS + DAY_MS,
      correctReviews: 0,
    });
    const legacyFavorite = makeRecord({
      reason: 'bookmark',
      nextReviewAt: undefined as never,
      correctReviews: undefined as never,
    });
    expect(normalizeReviewRecord(legacyFavorite)).toMatchObject({
      nextReviewAt: null,
      correctReviews: 0,
    });
  });

  it('字段齐全时返回同一对象，不多写', () => {
    const record = makeRecord();
    expect(normalizeReviewRecord(record)).toBe(record);
  });
});

describe('isReviewDue / dueReviewCount', () => {
  it('到期未掌握的错题算到期', () => {
    expect(isReviewDue(makeRecord(), NOW)).toBe(true);
    expect(isReviewDue(makeRecord({ nextReviewAt: NOW + DAY_MS }), NOW)).toBe(false);
    expect(isReviewDue(makeRecord({ nextReviewAt: NOW }), NOW)).toBe(true);
  });

  it('已掌握、收藏、未到期都不算到期', () => {
    expect(isReviewDue(makeRecord({ mastered: true }), NOW)).toBe(false);
    expect(isReviewDue(makeRecord({ reason: 'bookmark', nextReviewAt: null }), NOW)).toBe(false);
    expect(isReviewDue(makeRecord({ nextReviewAt: NOW + 1000 }), NOW)).toBe(false);
  });

  it('缺 nextReviewAt 的老错题按 addedAt + 1 天判断到期', () => {
    const legacy = makeRecord({ nextReviewAt: undefined as never });
    expect(isReviewDue(legacy, NOW)).toBe(true);
    const freshLegacy = makeRecord({ addedAt: NOW - 60 * 60 * 1000, nextReviewAt: undefined as never });
    expect(isReviewDue(freshLegacy, NOW)).toBe(false);
  });

  it('dueReviewCount 只数到期错题', () => {
    const records = [
      makeRecord({ key: 'a' }),
      makeRecord({ key: 'b', nextReviewAt: NOW + DAY_MS }),
      makeRecord({ key: 'c', reason: 'bookmark', nextReviewAt: null }),
      makeRecord({ key: 'd', mastered: true }),
    ];
    expect(dueReviewCount(records, NOW)).toBe(1);
  });

  it('当记录缺少有效题目数据或 reason/时间戳非法时不应该算到期错题', () => {
    const invalidRecords: ReviewPuzzleRecord[] = [
      makeRecord({ key: 'bad-reason', reason: 'unknown' as never }),
      makeRecord({ key: 'empty-reason', reason: undefined as never }),
      makeRecord({ key: '', numbers: [1, 2, 3, 4] }),
      makeRecord({ key: 'bad-nums', numbers: [] as never }),
      makeRecord({ key: 'zero-ts', nextReviewAt: 0 }),
      makeRecord({ key: 'neg-ts', nextReviewAt: -100 }),
      makeRecord({ key: 'nan-ts', nextReviewAt: Number.NaN }),
      makeRecord({ key: 'legacy-zero-added', addedAt: 0, nextReviewAt: undefined as never }),
    ];
    for (const rec of invalidRecords) {
      expect(isReviewDue(rec, NOW), `记录 ${rec.key} 不应算到期`).toBe(false);
    }
    expect(dueReviewCount(invalidRecords, NOW)).toBe(0);
  });
});

describe('scheduleNewMistake / scheduleAfterCorrectReview / scheduleAfterWrongReview', () => {
  it('新错题首次复习定在 +1 天', () => {
    const scheduled = scheduleNewMistake(makeRecord({ nextReviewAt: null }), NOW);
    expect(scheduled.nextReviewAt).toBe(NOW + DAY_MS);
    expect(scheduled.correctReviews).toBe(0);
    expect(scheduled.mastered).toBe(false);
  });

  it('第 1 次答对 → +3 天再复习，还不算掌握', () => {
    const scheduled = scheduleAfterCorrectReview(makeRecord(), NOW);
    expect(scheduled.nextReviewAt).toBe(NOW + 3 * DAY_MS);
    expect(scheduled.correctReviews).toBe(1);
    expect(scheduled.mastered).toBe(false);
  });

  it('第 2 次答对 → 掌握，排期清空', () => {
    const scheduled = scheduleAfterCorrectReview(makeRecord({ correctReviews: 1 }), NOW);
    expect(scheduled.mastered).toBe(true);
    expect(scheduled.nextReviewAt).toBeNull();
    expect(scheduled.correctReviews).toBe(2);
  });

  it('答错重置为 +1 天，连续答对清零', () => {
    const scheduled = scheduleAfterWrongReview(makeRecord({ correctReviews: 1 }), NOW);
    expect(scheduled.nextReviewAt).toBe(NOW + DAY_MS);
    expect(scheduled.correctReviews).toBe(0);
    expect(scheduled.mastered).toBe(false);
  });
});

describe('sortReviewQueue', () => {
  it('到期在前、未到期居中、收藏最后；已掌握不进队列', () => {
    const records = [
      makeRecord({ key: 'fav', reason: 'bookmark', nextReviewAt: null, updatedAt: NOW }),
      makeRecord({ key: 'upcoming', nextReviewAt: NOW + 3 * DAY_MS }),
      makeRecord({ key: 'due-late', nextReviewAt: NOW - 60 * 60 * 1000 }),
      makeRecord({ key: 'due-early', nextReviewAt: NOW - 2 * DAY_MS }),
      makeRecord({ key: 'mastered', mastered: true }),
    ];
    expect(sortReviewQueue(records, NOW).map((r) => r.key)).toEqual(['due-early', 'due-late', 'upcoming', 'fav']);
  });
});

describe('reviewDueLabel', () => {
  it('今天复习 / 明天复习 / N 天后复习 / 已攻克 / 收藏为空', () => {
    expect(reviewDueLabel(makeRecord(), NOW)).toBe('今天复习');
    expect(reviewDueLabel(makeRecord({ nextReviewAt: NOW + DAY_MS }), NOW)).toBe('明天复习');
    expect(reviewDueLabel(makeRecord({ nextReviewAt: NOW + 3 * DAY_MS }), NOW)).toBe('3 天后复习');
    expect(reviewDueLabel(makeRecord({ mastered: true }), NOW)).toBe('已攻克');
    expect(reviewDueLabel(makeRecord({ reason: 'bookmark', nextReviewAt: null }), NOW)).toBe('');
  });
});
