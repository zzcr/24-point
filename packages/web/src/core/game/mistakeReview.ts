import type { ReviewPuzzleRecord } from './types';

/**
 * 错题间隔复习（第 12 项）：纯函数，不读写存档，调用方负责持久化。
 *
 * 间隔规则（报告原文）：
 * - 首次入错题本：nextReviewAt = +1 天；
 * - 复习答对：nextReviewAt = +3 天；
 * - 复习答错（跳过/超时再入）：nextReviewAt 重置为 +1 天。
 *
 * “掌握”的界定（报告未写明，此处定为答对 2 次才算掌握）：
 * 第 1 次答对后 3 天再复习一次，第 2 次答对才标记 mastered。
 * 否则答对一次就直接掌握，+3 天的安排永远走不到，规则本身就没有意义。
 * 收藏（reason === 'bookmark'）不是错题，不参与间隔复习，nextReviewAt 为 null。
 */

export const DAY_MS = 24 * 60 * 60 * 1000;
/** 首次入错题本后首次复习的间隔。 */
export const REVIEW_FIRST_DELAY_MS = DAY_MS;
/** 复习答对后下一次复习的间隔。 */
export const REVIEW_CORRECT_DELAY_MS = 3 * DAY_MS;
/** 复习答错后重置的间隔。 */
export const REVIEW_WRONG_DELAY_MS = DAY_MS;
/** 连续答对几次算掌握。 */
export const MASTER_CORRECT_REVIEWS = 2;

export function isMistakeRecord(record: ReviewPuzzleRecord): boolean {
  return record.reason === 'skipped' || record.reason === 'timeout';
}

function isValidReviewPuzzle(record: ReviewPuzzleRecord): boolean {
  return (
    typeof record.key === 'string' &&
    record.key.length > 0 &&
    Array.isArray(record.numbers) &&
    record.numbers.length === 4
  );
}

/**
 * 老存档归一化（不改 IndexedDB 版本，只做字段加法）：
 * 缺 nextReviewAt 的错题按 addedAt + 1 天补（仅当 addedAt 有效）；
 * 缺 nextReviewAt 的收藏或无效时间戳补 null（不参与间隔复习）；缺 correctReviews 补 0。
 */
export function normalizeReviewRecord(record: ReviewPuzzleRecord): ReviewPuzzleRecord {
  const hasValidAddedAt = typeof record.addedAt === 'number' && Number.isFinite(record.addedAt) && record.addedAt > 0;
  const nextReviewAt =
    record.nextReviewAt !== undefined
      ? record.nextReviewAt
      : isMistakeRecord(record) && hasValidAddedAt
        ? record.addedAt + REVIEW_FIRST_DELAY_MS
        : null;
  const correctReviews = record.correctReviews ?? 0;
  if (record.nextReviewAt === nextReviewAt && record.correctReviews === correctReviews) {
    return record;
  }
  return { ...record, nextReviewAt, correctReviews };
}

/** 该错题今天是否到了复习时间：合法未掌握的错题且 nextReviewAt 有效并已到。 */
export function isReviewDue(record: ReviewPuzzleRecord, now = Date.now()): boolean {
  if (!isValidReviewPuzzle(record) || !isMistakeRecord(record) || record.mastered) return false;
  const normalized = normalizeReviewRecord(record);
  return (
    typeof normalized.nextReviewAt === 'number' &&
    Number.isFinite(normalized.nextReviewAt) &&
    normalized.nextReviewAt > 0 &&
    normalized.nextReviewAt <= now
  );
}

/** 到期未复习的错题数（首页主推卡与顶栏红点共用）。 */
export function dueReviewCount(records: readonly ReviewPuzzleRecord[], now = Date.now()): number {
  return records.filter((record) => isReviewDue(record, now)).length;
}

/**
 * 复习队列排序（供 startReviewSession 用）：
 * 到期错题在前（最早到期的先），再是未到期的未掌握错题（最早到期的先），
 * 最后是未掌握的收藏（保持原有“最近在前”的顺序）。
 * 已掌握的不进队列。
 */
export function sortReviewQueue(records: readonly ReviewPuzzleRecord[], now = Date.now()): ReviewPuzzleRecord[] {
  const due: ReviewPuzzleRecord[] = [];
  const upcoming: ReviewPuzzleRecord[] = [];
  const favorites: ReviewPuzzleRecord[] = [];
  for (const record of records) {
    if (record.mastered) continue;
    if (!isMistakeRecord(record)) {
      favorites.push(record);
      continue;
    }
    if (isReviewDue(record, now)) {
      due.push(record);
    } else {
      upcoming.push(record);
    }
  }
  const byNextReviewAt = (a: ReviewPuzzleRecord, b: ReviewPuzzleRecord) =>
    (normalizeReviewRecord(a).nextReviewAt ?? Number.POSITIVE_INFINITY) -
    (normalizeReviewRecord(b).nextReviewAt ?? Number.POSITIVE_INFINITY);
  due.sort(byNextReviewAt);
  upcoming.sort(byNextReviewAt);
  favorites.sort((a, b) => b.updatedAt - a.updatedAt);
  return [...due, ...upcoming, ...favorites];
}

/** 新错题入本：首次复习定在 +1 天。 */
export function scheduleNewMistake(record: ReviewPuzzleRecord, now = Date.now()): ReviewPuzzleRecord {
  return {
    ...record,
    nextReviewAt: now + REVIEW_FIRST_DELAY_MS,
    correctReviews: 0,
    mastered: false,
    updatedAt: now,
  };
}

/**
 * 复习答对：连续答对次数 +1；第 1 次答对后 3 天再复习一次，
 * 第 2 次答对才标记掌握（nextReviewAt 清空，不再排期）。
 */
export function scheduleAfterCorrectReview(record: ReviewPuzzleRecord, now = Date.now()): ReviewPuzzleRecord {
  const correctReviews = (record.correctReviews ?? 0) + 1;
  if (correctReviews >= MASTER_CORRECT_REVIEWS) {
    return { ...record, correctReviews, mastered: true, nextReviewAt: null, updatedAt: now };
  }
  return {
    ...record,
    correctReviews,
    mastered: false,
    nextReviewAt: now + REVIEW_CORRECT_DELAY_MS,
    updatedAt: now,
  };
}

/** 复习答错（跳过/超时）：间隔重置为 +1 天，连续答对次数清零。 */
export function scheduleAfterWrongReview(record: ReviewPuzzleRecord, now = Date.now()): ReviewPuzzleRecord {
  return {
    ...record,
    correctReviews: 0,
    mastered: false,
    nextReviewAt: now + REVIEW_WRONG_DELAY_MS,
    updatedAt: now,
  };
}

/**
 * 档案页每条错题的复习时间文案：
 * 已攻克 / 今天复习 / 明天复习 / N 天后复习；收藏返回空串（不展示）。
 */
export function reviewDueLabel(record: ReviewPuzzleRecord, now = Date.now()): string {
  if (!isMistakeRecord(record)) return '';
  if (record.mastered) return '已攻克';
  const normalized = normalizeReviewRecord(record);
  if (normalized.nextReviewAt === null) return '';
  if (normalized.nextReviewAt <= now) return '今天复习';
  const days = Math.ceil((normalized.nextReviewAt - now) / DAY_MS);
  return days <= 1 ? '明天复习' : `${days} 天后复习`;
}
